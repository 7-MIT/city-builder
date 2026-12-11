# recon/FEATURES.md — referensi perilaku (clean-room)

Sumber: halaman publik cityrt.com/en/ (home, how, catalog, styles, pass, rules, changes, login) + metadata installer desktop.
Hanya fitur/alur/mekanik yang dicatat. Tidak ada kode, aset, teks, atau nama yang akan disalin.

Legenda status recon:
- [V] Verified: terlihat langsung di halaman publik
- [U] Unverified: disebut/tersirat, tapi butuh masuk ke game (login) untuk dipastikan
- Kotak `[ ]` = checklist implementasi citybuild.7mit (belum ada yang dikerjakan)

## ⚠ Selisih brief vs. situs aktual (per 11 Des 2026)
| Brief | Situs aktual |
|---|---|
| 9 gaya | **14 gaya** (3 gratis, 11 butuh Pass) |
| 600+ bangunan | **1724 entri katalog** (1640 nama unik) |
| Login Google + Telegram | Google, Telegram, **kode email** (tanpa password) |
| 13 bahasa | **13 bahasa di menu** (ru, en, uk, es-LatAm, pt-BR, de, fr, it, pl, tr, zh-CN, ja, ko) |
| Pass | **$10.99 sekali bayar, tanpa langganan**: semua gaya, 23 peta, ukuran sampai 512×512 |
| Game bisa dimainkan tanpa akun | **Wajib login** sebelum masuk game |
| Desktop = Electron shell | Installer Windows 106 MB, Mac M1+ 121 MB, Mac Intel 127 MB (saya hanya meniru perilaku yang kamu sebutkan) |

Keputusan untuk kamu: target kita angka brief (9 gaya / 600+) atau angka situs (14 / 1700+)? Saran saya: 9 gaya + 600+ bangunan di v1, arsitektur siap tumbuh.

---

## A. Situs / shell
- [V] Landing: kartu bergaya buku catatan (krem, garis tinta, aksen terakota/oranye) di atas latar render kota; CTA "Play for Free" [ ]
- [V] Menu: Styles, Building Catalog, How to Play, Pass, Sign In, Rules, Changes, Support [ ]
- [V] Panel "Download the game": Windows / Mac M1+ / Mac Intel + ukuran file [ ]
- [V] Tombol "Or play in the browser" [ ]
- [V] Panel "What's New" (changelog bertanggal, tag Pass/BETA/Graphics, badge "N new") [ ]
- [V] Panel "Join Us" (Telegram, X, TikTok, Instagram; Discord & YouTube tampil abu-abu = belum ada) [ ]
- [V] Kartu promo Pass dengan thumbnail gaya, daftar keuntungan, harga, tombol "Unlock Everything" [ ]
- [V] Pemilih bahasa (13 bahasa) [ ] — tambah Bahasa Indonesia
- [V] Sub-halaman memakai header "Back" + tombol Esc untuk kembali [ ]
- [V] Halaman Rules: Agreement, Payment & Refunds, Privacy, Code of Conduct, Support [ ] (tulis teks hukum sendiri)
- [V] Halaman Changes (di situs masih kosong: "first entries will appear here soon") [ ]

## B. Akun / login
- [V] Wajib login untuk main ("Sign in to play. It's free") [ ]
- [V] Google Sign-In (tombol GSI pill) [ ]
- [V] Telegram login (alur start via API) [ ]
- [V] Email + kode sekali pakai, tanpa password [ ]
- [V] Checkbox persetujuan Terms/Privacy/Code of Conduct sebelum login [ ]
- [V] Pass tertaut ke akun; "verified human" badge [ ]
- [U] Profil/nama pemain, avatar [ ]

## C. How to Play (5 menit pertama) — [V]
1. [ ] Jalan — tombol **T**: tarik dari jalan yang ada; "streets go down like pencil lines"
2. [ ] Zona/district — tombol **Z**: cat tile di sepanjang jalan; tempat tinggal, belanja, kerja
3. [ ] Perumahan — tombol **Y**: tarik "kartu" rumah, rumah **meregang menyesuaikan lahan** (seperti furnitur)
4. [ ] Gaya per district — **Ctrl+1…9** memilih gaya untuk tiap district; gaya bisa dicampur
5. [ ] Waktu — tombol **2 / 3** mempercepat; malam jendela menyala satu per satu; **Esc** = pause
6. [ ] Level kota: village → small town → town → … → metropolis
7. [ ] Kota "memberi tahu sisanya": kekurangan listrik/air, butuh sekolah, keluhan warga

## D. Fitur dari changelog (sinyal mekanik nyata) — [V] judulnya, [U] detailnya
- [ ] Jalan jalan: jalan di sudut berapa pun, bundaran, viaduk, jembatan, terowongan
- [ ] Jalan besar/highway, jalur taman, **parallel mode**, marka jalan dinamis
- [ ] Mengemudi sendiri di kota (mobil, "cruise your city")
- [ ] Transportasi publik: bus, metro, pusat kontrol; stasiun & halte, beli kereta/bus
- [ ] Bandara dirakit dari modul, penerbangan datang
- [ ] Pertanian: gambar ladang, tabur, panen
- [ ] **Zone Planner**: cat sel-sel lot, seluruh blok otomatis dibangun
- [ ] Terrain editing: bukit, danau, kanal (BETA); 10 jenis terrain
- [ ] Peta: 23 peta, sampai 512×512 (PC) / 256×256 (HP); pantai, sungai, gunung, gunung berapi, laguna
- [ ] Musim dingin: salju (4 jenis), badai salju
- [ ] Garasi bawah tanah per gaya (sampai 3.600 slot)
- [ ] Mode FPS hemat (30 fps saat kamera diam) — BETA
- [ ] Mode "walks and zombies" (Pass)
- [ ] Banyak kota per akun ("as many cities as you like")
- [ ] Multiplayer online bersama teman (disebut di judul halaman utama)

## E. Kamera & kontrol — [U] (butuh masuk game)
- [ ] Pan / rotate / zoom (mouse, keyboard, touch)
- [ ] Hotkey yang terkonfirmasi: T roads, Z zones, Y housing, Ctrl+1…9 style, 2/3 speed, Esc pause
- [ ] Hotkey lain, tombol kamera, toolbar lengkap: BELUM DIKETAHUI

## F. Simulasi & ekonomi — [U]
- [ ] Budget kota, pajak, upkeep, grafik, peringatan bangkrut
- [ ] Listrik, air (kekurangan diumumkan kota)
- [ ] Sekolah, rumah sakit, polisi, pemadam + radius layanan
- [ ] Populasi, kepuasan, keluhan, migrasi
- [ ] Unlock berdasarkan level kota/populasi
- [ ] Save/load, cloud save
Angka (pajak, upkeep, radius, kurva pertumbuhan): BELUM DIKETAHUI → akan kita rancang sendiri.

## G. Visual — [V] dari screenshot
- [ ] Low-poly "diorama" hangat, bayangan lembut, kota malam dengan jendela & lampu jalan menyala
- [ ] Bangunan detail: atap bergenting, cerobong, kanopi, balkon, sepeda kecil — setara kepadatan detail
- [ ] Thumbnail katalog dirender 3D di atas piringan bulat krem
- [ ] UI "kertas bergaris" dengan border tinta tangan, font hand-drawn
- [ ] Pohon, mobil, pejalan kaki, asap, konstruksi bertahap

## H. 14 gaya (ringkasan, ditulis ulang dengan kata sendiri) — [V]
Free: European, Slavic, American. Pass: Japanese, Arabian, Italian, Scandinavian, Futuristic, Cyberpunk, Fantasy, Medieval, Metropolis, Britain, Brazil. Detail di CATALOG.md.

## I. Pass — [V]
- [ ] Sekali bayar $10.99, tanpa langganan; membuka semua gaya, semua 23 peta, peta besar, banyak kota, mode zombie
- [ ] Item berlabel "Pass" di changelog
- [ ] Pembayaran (penyedia belum diketahui) — di build kita: dimatikan dulu, sesuai brief

## J. Aplikasi desktop (sesuai brief, dari kamu) — belum dibongkar
- [ ] Window 1600×900 (min 1024×640), maximize, bg `#F3EDE0`, menu bar tersembunyi, judul dikunci
- [ ] GPU performa tinggi, ignore-gpu-blocklist, tanpa background throttling
- [ ] Login Google via browser sistem (verifier SHA-256 + polling 2 dtk)
- [ ] Link luar → browser sistem; tab baru situs sendiri → window baru
- [ ] Halaman offline + retry; F11, Alt+←, Ctrl+Shift+I; single-instance lock
- [ ] Installer NSIS

## K. Yang TIDAK bisa saya recon tanpa kamu
Seluruh isi dalam game (toolbar, kamera, budget UI, layanan, multiplayer) ada di balik login. Detail:
lihat "Pertanyaan" di bawah.

## Pertanyaan sebelum lanjut
1. **Target angka**: 9 gaya/600+ (brief) atau 14/1700+ (situs)?
2. **Recon dalam game**: saya tidak akan membuat akun sendiri. Pilih salah satu:
   a. Kamu login sendiri lalu kirim screenshot/rekaman layar tiap panel (toolbar, budget, layanan, kamera, multiplayer, menu save).
   b. Kamu beri sesi/akun uji dan izin eksplisit memakainya.
   c. Lewati: saya rancang mekanik dari genre city-builder + yang sudah verified di atas (hasil: "setara feel" tapi tidak 1:1).
3. File `CityRT-Windows.exe` (111 MB) sudah di upload: boleh saya bongkar *hanya* untuk membaca konfigurasi window/Electron (bukan kode game) buat verifikasi bagian J? Default saya: tidak, kecuali kamu setuju.
