# AgentCapsule

Time Capsules untuk pemegang **Binance Agent ID** — proyek hackathon Binance Agent ID (Binance Wallet × BNB Chain).

Hanya pemegang Agent ID (`nama.ai`, 1 per pengguna, non-transferable) yang bisa membuat kapsul: sebuah pesan singkat (1–280 byte) + tanggal buka 1 hari sampai 5 tahun ke depan. Sebelum tanggal buka, kapsul hanya menampilkan pembuat + hitung mundur. Setelah tanggal buka, siapa pun bisa me-reveal kapsul dan pesannya tampil.

## Kontrak (BNB Smart Chain mainnet)

- **AgentCapsule:** [`0xC732eD9b3406773ccD27b9483e1aA2964423e106`](https://bscscan.com/address/0xC732eD9b3406773ccD27b9483e1aA2964423e106)
- **Source terverifikasi:** BscScan / Sourcify, `exact_match`, lisensi MIT
- **Agent ID (SPACE ID ERC-721):** [`0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F`](https://bscscan.com/address/0x60B9262456dE011F7d15a54CdD8c48bAaa8B022F)
- **Deploy tx:** [`0xf702ce7191f2125b4c23bc59672a6b666368ac6da78073399c81a6d58722f314`](https://bscscan.com/tx/0xf702ce7191f2125b4c23bc59672a6b666368ac6da78073399c81a6d58722f314)
- **Fungsi utama:** `createCapsule(string message, uint64 unlockTime)`, `revealCapsule(uint256 id)`, `getCapsule(uint256 id)`, `getCapsules(uint256 start, uint256 count)`, `capsuleCount()`

Kontrak: tanpa fee, tanpa owner/admin, tanpa fungsi payable, tanpa penyimpanan dana. Satu-satunya panggilan eksternal adalah `balanceOf` read-only ke kontrak Agent ID.

> **Penting — bukan enkripsi:** pesan kapsul tersimpan **plaintext** on-chain. Siapa pun yang membaca storage kontrak bisa melihat pesan sebelum tanggal buka. Segel ini bersifat seremoni, bukan rahasia. Jangan tulis rahasia.

## Website

Buka `frontend/index.html` (GitHub Pages) — hubungkan wallet EVM di BNB Smart Chain, cek kepemilikan Agent ID, segel kapsul, dan reveal kapsul yang sudah waktunya dibuka. Tanpa build step, tanpa backend.

## Pengembangan

```bash
cd ~/workspace/binance-agent-id-hackathon
forge build
forge test   # 15 test, mock Agent ID via vm.etch
```

Kontrak: `AgentCapsule.sol` (Solidity ^0.8.20, satu file, tanpa import eksternal).
Test: `test/AgentCapsule.t.sol`.

## Hackathon

- Submit: 18 Nov – 9 Des 2026 15:00 WIB
- Hadiah: 60.000 USDC (2 kategori × 29.000 USDC + Community Promotion 2.000 USDC)
- Alamat penerima hadiah: BAW `0x46f04fE34BfF4B6cfC4b0920CdADC0241f07EB23`
