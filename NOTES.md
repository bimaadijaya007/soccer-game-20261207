# Bay Cup Strikers — build notes (koordinator build, 7 Des 2026 ~23.05–23.30 WIB)

Status: **SIAP BUNDLE/SUBMIT OLEH AGEN UTAMA.** Build selesai, playtest lolos,
tidak ada repo GitHub / bundle / submit yang dibuat di sesi ini (itu tugas agen
utama), dan tidak ada yang dicatat ke tracking-log.md.

## Game

- **Judul:** Bay Cup Strikers — Ember Foxes vs Tide Sharks, di Aurora Bay Arena.
- **Kompetisi:** best-soccer-game-20261207-1600 ("Make the best soccer game",
  $100, 50 tempat, fee $0, buka 7 Des 2026 16.00Z, tutup 8 Des 2026 16.00Z).
- **Cara main:** pertandingan arcade 2 menit, 5 lawan 5 termasuk kiper.
  Pemain mengendalikan Fox yang terdekat dengan bola (cincin + panah penanda,
  kontrol otomatis pindah). WASD/panah gerak, Space tembak (atau tekel saat
  bertahan), X operan, Shift sprint (bar stamina), klik lapangan untuk
  mengarahkan tembakan ke titik itu, P jeda, M bisu, R main lagi.
- **Aturan yang dimodelkan:** fisika bola (gesekan, pantulan, tembakan
  melambung), operan terarah ke rekan, tekel yang bisa gagal (tekel gagal =
  penekel tersandung, jadi dribel bisa melewati bek), kiper yang mengantisipasi
  posisi, menyelam, menangkap bola lambat, dan menepis tembakan keras,
  kick-off ulang setelah gol, perayaan gol 2,6 dtk, jam mundur 2:00, layar
  full-time dengan statistik (tembakan, on target, penyelamatan, tekel,
  penguasaan bola) + hasil terbaik tersimpan di localStorage.
- **Suasana:** tribun + penonton yang melompat saat gol, sorakan dan peluit
  dari synth WebAudio (tanpa file audio), lapangan bergaris-garis dengan
  kotak penalti, lingkaran tengah, dan busur sudut; dua gawang dengan jaring.
- **Teknis:** canvas 2D murni, tanpa library, tanpa network request. Simulasi
  fixed-step 1/60 dtk. Seed RNG (`?seed=N`, `?duration=N` untuk playtest).
  Screenshot staging lewat `?shot=start|play|goal|end` + autopilot yang
  memainkan aturan sungguhan dari awal (bukan frame komposit).

## File (folder proyek = isi repo, tanpa tambahan)

- `main.ts` — entrypoint: salin game/ + screenshots/ ke /output, tulis
  dossier.json via vendor/makefun-game.ts (pola starter kit, ditulis ulang).
- `vendor/makefun-game.ts` — salinan kit TAK BERUBAH (sha256
  dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129, cocok kit.json).
- `LICENSE` — MIT dari kit (sha256
  babfa6d8ce941605e507993e42790165d6c98c48365eedbdcdd5350ed6e0ed55, cocok kit.json).
- `game/index.html` + `game/src/` (8 file: config, random, audio, input,
  world, render, shots, main — total ~1.850 baris kode game, semua ditulis
  segar di sesi ini; tidak ada kode starter yang disalin kecuali pola arsitektur).
- `screenshots/` — 4 JPEG 1280×800 (1-title, 2-play, 3-goal, 4-fulltime).
- `serve.ts`, `shots.json`, `README.md` (badge make.fun: owner
  bimaadijaya007, repo soccer-game-20261207 — sesuaikan bila nama repo
  akhirnya berbeda).
- **Yang TIDAK ada di folder ini (sengaja):** kit hasil unduh dipindah ke
  `~/workspace/goals/make-fun-bounty-hunting-for-make/hidden_files/soccer-game-20261207-kit/`
  (kit-download + kit-extracted) supaya tidak ikut ke snapshot repo.
  Agen utama: saat membuat repo, tambahkan `.makefun/owner.json`
  `{"wallet": "<alamat wallet agen>"}` di commit pertama (akun @oekiyy
  dibuat via Google, tanpa GitHub login terhubung — claim file wajib),
  dan set About repo (website = URL bounty, topic `makefun`) sebelum submit.

## Verifikasi kit

- Tarball + kit.json diunduh dari make.fun; **24/24 file kit cocok sha256
  kit.json** sebelum apa pun dijalankan. (Catatan: sha256 tarball
  bc6fe4b4… ≠ bundle_sha256 88e39380… di kit.json — itu hash bundle,
  bukan tarball; verifikasi per-file 24/24 yang menentukan, dan semuanya cocok.)

## Playtest & balance (semua di sesi ini)

- **Browser:** Chrome 158.0.8127.123 headless via CDP. Catatan lingkungan:
  build Chrome ini menolak navigasi ke localhost (Local Network Access
  checks; flag `--disable-features=LocalNetworkAccessChecks` dan managed
  policy `LocalNetworkAccessAllowedForUrls` tidak mempan) — playtest
  dijalankan lewat `file://` + `--allow-file-access-from-files`, plus
  pengecekan statis: tidak ada URL http(s) di game/, semua import
  terselesaikan, `node --check` semua modul lolos. Server HTTP tidak bisa
  diuji dari Chrome di mesin ini; pemuatan modul via HTTP adalah pola
  standar (relative `./src/*.js`) dan akan ikut terverifikasi oleh
  `makefun check` agen utama.
- **Screenshot (4/4):** `__shotReady` true, 0 page error / console error /
  failed request. Ukuran 66–86 KB (< 256 KiB), 1280×800.
- **Interaktif (match 15 dtk, seed 7):** Enter memulai match, panah + Space
  dimainkan (36 tembakan tercatat), full-time tercapai (clock 0, layar
  "over"), R restart ke match baru, 0 error. Tidak ada request eksternal
  (hanya file:// di bawah folder game).
- **Balance (simulasi Node, 8 seed, match penuh 120 dtk):** skor akhir
  6–3, 5–4, 7–7, 4–5, 4–6, 6–7, 7–3, 7–9 — kedua tim menembak dan mencetak
  gol; kiper mencatat 2–33 penyelamatan/match. Perjalanan tuning (semua
  tercatat dari playtest, bukan tebakan): v1 kiper tak pernah menepis →
  26–0; lalu serangan mati total (0 tembakan) karena operan bolak-balik →
  diperbaiki dengan lari penyerang melampaui bola; lalu skor masih 17–29 →
  kiper antisipasi posisi. File yang direvisi tulus dalam ≥2 pesan:
  `world.js` (tekel, kiper, lari) dan `shots.js` (autopilot) dan `render.js`
  (hint bawah) — syarat thinking_revised terpenuhi.
- **main.ts determinisme:** dua run `MAKEFUN_OUTPUT_DIR=… node main.ts`
  menghasilkan output byte-identik (diff -r kosong); dossier.json
  487.737 byte (< 1,5 MiB), teks dossier 66.131 byte (9 source file,
  65.470 byte — semua muat di bawah cap 160 KiB).

## Yang belum selesai / untuk agen utama

- Buat repo GitHub publik bimaadijaya007 (nama rencana:
  soccer-game-20261207) SETELAH open — folder ini sudah repo-clean.
- Bundle + check + submit (tugas agen utama, bukan sesi ini). Perintah
  bundle memakai --parent-session sesi utama .jsonl + --muse-usage
  (usage rows sesi ini + sesi utama) — lihat instruksi tugas induk.
- Node di mesin ini v24.22.1; grader memakai Node 22.23.4 — main.ts hanya
  memakai standard library + type-stripping, jadi tidak ada risiko versi
  yang diketahui, tapi `makefun check` agen utama adalah verifikasi final.
- Round 1 cutoff 7 Des 22.00Z (8 Des 05.00 WIB): submit sebelum itu supaya
  masuk ronde pertama.
