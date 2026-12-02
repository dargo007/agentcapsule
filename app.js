// AgentCapsule frontend — static, no build step.
// Reads via public BSC RPC; writes via the user's injected EVM wallet.
(function () {
  "use strict";

  var CONTRACT_ADDRESS = "0xC732eD9b3406773ccD27b9483e1aA2964423e106";
  var AGENT_ID_ADDRESS = "0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F";
  var RPC_URL = "https://bsc-dataseed.binance.org/";
  var CHAIN_ID = 56;

  var ABI = [
    "function createCapsule(string calldata message, uint64 unlockTime) external returns (uint256 id)",
    "function revealCapsule(uint256 id) external",
    "function getCapsule(uint256 id) external view returns (address creator, string message, uint64 unlockTime, bool revealed)",
    "function capsuleCount() external view returns (uint256)",
    "function getCapsules(uint256 start, uint256 count) external view returns (tuple(address creator, string message, uint64 unlockTime, bool revealed)[] capsules)",
    "function capsulesCreatedBy(address) external view returns (uint256)",
    "function balanceOf(address owner) external view returns (uint256)"
  ];

  var provider = new ethers.providers.JsonRpcProvider(RPC_URL);
  var contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
  var agentId = new ethers.Contract(AGENT_ID_ADDRESS, ABI, provider);
  var signer = null;
  var userAddress = null;

  var $ = function (id) { return document.getElementById(id); };
  var statusEl = $("status");

  function setStatus(msg, cls) {
    statusEl.textContent = msg;
    statusEl.className = cls || "";
  }

  function shortAddr(a) {
    return a ? a.slice(0, 6) + "..." + a.slice(-4) : "";
  }

  function fmtTime(ts) {
    var d = new Date(ts * 1000);
    return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
  }

  function countdown(ts) {
    var diff = ts * 1000 - Date.now();
    if (diff <= 0) return "sudah bisa dibuka";
    var days = Math.floor(diff / 86400000);
    var hours = Math.floor((diff % 86400000) / 3600000);
    if (days > 0) return "terkunci — buka dalam " + days + " hari " + hours + " jam";
    var mins = Math.floor((diff % 3600000) / 60000);
    if (hours > 0) return "terkunci — buka dalam " + hours + " jam " + mins + " mnt";
    return "terkunci — buka dalam " + mins + " mnt";
  }

  function byteLen(s) {
    return new TextEncoder().encode(s).length;
  }

  async function refreshHolderStatus() {
    if (!userAddress) return;
    try {
      var bal = await agentId.balanceOf(userAddress);
      var created = await contract.capsulesCreatedBy(userAddress);
      if (bal.gt(0)) {
        $("agentIdStatus").innerHTML = '<span class="ok">Kamu pemegang Agent ID — bisa membuat kapsul.</span> <span class="muted">(' + created.toString() + '/10 kapsul dipakai)</span>';
        $("createBtn").disabled = false;
      } else {
        $("agentIdStatus").innerHTML = '<span class="bad">Alamat ini bukan pemegang Agent ID — tidak bisa membuat kapsul.</span>';
        $("createBtn").disabled = true;
      }
    } catch (e) {
      $("agentIdStatus").textContent = "Gagal memeriksa Agent ID: " + (e && e.message ? e.message : e);
    }
  }

  async function loadCapsules() {
    var list = $("capsuleList");
    try {
      var total = await contract.capsuleCount();
      $("countInfo").textContent = "Total " + total.toString() + " kapsul.";
      if (total.eq(0)) {
        list.innerHTML = '<p class="muted">Belum ada kapsul. Jadilah yang pertama menyegel pesan.</p>';
        return;
      }
      var n = Math.min(total.toNumber(), 50);
      var start = Math.max(total.toNumber() - n, 0);
      var caps = await contract.getCapsules(start, n);
      list.innerHTML = "";
      for (var i = caps.length - 1; i >= 0; i--) {
        var c = caps[i];
        var id = start + i;
        var div = document.createElement("div");
        div.className = "capsule";
        var locked = !c.revealed && c.unlockTime * 1000 > Date.now();
        var msgHtml;
        if (c.revealed || c.unlockTime * 1000 <= Date.now()) {
          msgHtml = '<div class="msg"></div>';
        } else {
          msgHtml = '<div class="msg locked">Kapsul masih tersegel.</div>';
        }
        div.innerHTML =
          '<div class="meta">#' + id + " · oleh " + shortAddr(c.creator) +
          " · buka: " + fmtTime(c.unlockTime.toNumber()) +
          " · " + (c.revealed ? "sudah di-reveal" : countdown(c.unlockTime.toNumber())) + "</div>" +
          msgHtml;
        div.querySelector(".msg").textContent = (c.revealed || c.unlockTime * 1000 <= Date.now())
          ? c.message
          : "Kapsul masih tersegel.";
        if (!c.revealed && c.unlockTime * 1000 <= Date.now()) {
          (function (capsuleId, btnHost) {
            var b = document.createElement("button");
            b.className = "ghost";
            b.textContent = "Reveal kapsul #" + capsuleId;
            b.onclick = function () { revealCapsule(capsuleId); };
            btnHost.appendChild(b);
          })(id, div);
        }
        list.appendChild(div);
      }
    } catch (e) {
      list.innerHTML = '<p class="bad">Gagal memuat kapsul: ' + (e && e.message ? e.message : e) + "</p>";
    }
  }

  async function revealCapsule(id) {
    if (!signer) { setStatus("Hubungkan wallet dulu.", "bad"); return; }
    try {
      setStatus("Mengirim reveal kapsul #" + id + "...");
      var c = contract.connect(signer);
      var tx = await c.revealCapsule(id);
      setStatus("Transaksi terkirim, menunggu konfirmasi... " + tx.hash);
      await tx.wait();
      setStatus("Kapsul #" + id + " berhasil di-reveal.", "ok");
      loadCapsules();
    } catch (e) {
      setStatus("Reveal gagal: " + (e && e.message ? e.message : e), "bad");
    }
  }

  $("connectBtn").onclick = async function () {
    if (!window.ethereum) {
      setStatus("Tidak ada wallet EVM terdeteksi di browser ini. Pasang MetaMask atau wallet EVM lain.", "bad");
      return;
    }
    try {
      var web3 = new ethers.providers.Web3Provider(window.ethereum);
      await web3.send("eth_requestAccounts", []);
      var net = await web3.getNetwork();
      if (net.chainId !== CHAIN_ID) {
        try {
          await window.ethereum.request({
            method: "wallet_switchEthereumChain",
            params: [{ chainId: "0x38" }]
          });
        } catch (switchErr) {
          setStatus("Gagal pindah ke BNB Smart Chain (chain 56). Pindah manual di wallet kamu.", "bad");
          return;
        }
        web3 = new ethers.providers.Web3Provider(window.ethereum);
      }
      signer = web3.getSigner();
      userAddress = await signer.getAddress();
      $("walletInfo").innerHTML = 'Terhubung: <span class="mono">' + userAddress + "</span>";
      $("connectBtn").textContent = "Terhubung";
      setStatus("Wallet terhubung.", "ok");
      refreshHolderStatus();
    } catch (e) {
      setStatus("Gagal menghubungkan wallet: " + (e && e.message ? e.message : e), "bad");
    }
  };

  var msgEl = $("msg");
  msgEl.addEventListener("input", function () {
    $("charCount").textContent = byteLen(msgEl.value);
  });

  $("createBtn").onclick = async function () {
    if (!signer) { setStatus("Hubungkan wallet dulu.", "bad"); return; }
    var message = msgEl.value;
    var bytes = byteLen(message);
    if (bytes < 1 || bytes > 280) { setStatus("Pesan harus 1–280 byte (saat ini " + bytes + ").", "bad"); return; }
    var unlockVal = $("unlock").value;
    if (!unlockVal) { setStatus("Pilih tanggal buka.", "bad"); return; }
    var unlockTime = Math.floor(new Date(unlockVal).getTime() / 1000);
    var now = Math.floor(Date.now() / 1000);
    if (unlockTime < now + 86400 || unlockTime > now + 5 * 365 * 86400) {
      setStatus("Tanggal buka harus antara besok dan 5 tahun ke depan.", "bad");
      return;
    }
    try {
      setStatus("Mengirim transaksi segel kapsul...");
      var c = contract.connect(signer);
      var tx = await c.createCapsule(message, unlockTime);
      setStatus("Transaksi terkirim, menunggu konfirmasi... " + tx.hash);
      var receipt = await tx.wait();
      setStatus("Kapsul tersegel. Tx: " + receipt.transactionHash, "ok");
      msgEl.value = "";
      $("charCount").textContent = "0";
      refreshHolderStatus();
      loadCapsules();
    } catch (e) {
      setStatus("Gagal membuat kapsul: " + (e && e.message ? e.message : e), "bad");
    }
  };

  $("refreshBtn").onclick = loadCapsules;

  // Default tanggal buka: 30 hari dari sekarang.
  (function () {
    var d = new Date(Date.now() + 30 * 86400 * 1000);
    var pad = function (n) { return String(n).padStart(2, "0"); };
    $("unlock").value = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
  })();

  loadCapsules();
})();
