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

## Pertanyaan sebelum lanjut (SUDAH DIJAWAB sebagian, lihat bagian L–N di bawah)
1. **Target angka**: 9 gaya/600+ (brief) atau 14/1700+ (situs)?
2. **Recon dalam game**: saya tidak akan membuat akun sendiri. Pilih salah satu:
   a. Kamu login sendiri lalu kirim screenshot/rekaman layar tiap panel (toolbar, budget, layanan, kamera, multiplayer, menu save).
   b. Kamu beri sesi/akun uji dan izin eksplisit memakainya.
   c. Lewati: saya rancang mekanik dari genre city-builder + yang sudah verified di atas (hasil: "setara feel" tapi tidak 1:1).
3. File `CityRT-Windows.exe` (111 MB) sudah di upload: boleh saya bongkar *hanya* untuk membaca konfigurasi window/Electron (bukan kode game) buat verifikasi bagian J? Default saya: tidak, kecuali kamu setuju.


---

# Tambahan dari screenshot dalam game (dikirim pengguna) — semua [V]

## L. HUD dalam game
Atas (kiri → kanan):
- [ ] Kartu kota: nama kota, level ("town") + bar progres menuju level berikut, tombol hadiah/misi
- [ ] Populasi ("residents"), uang (di sandbox: ∞), persetujuan warga (approval %, ikon hati)
- [ ] Pemilih cuaca/waktu (ikon matahari + dropdown)
- [ ] Kontrol waktu: pause, play, 2×, 3×; undo / redo
- [ ] Meter sumber daya: listrik, air, (satu meter lagi, kemungkinan limbah), sampah; masing-masing ada angka + bar kapasitas
- [ ] Toggle (ikon pejalan kaki) — kemungkinan tampilkan/sembunyikan warga/lalu lintas
- [ ] Empat bar vertikal **H / S / I / O** = permintaan zona (Housing, Shops, Industry, Offices)
- [ ] Menu akun/profil + tombol simpan/menu (pojok kanan atas)
Baris kedua kiri:
- [ ] Tombol koran/berita, Mayor/penasihat (lencana angka), peta, pencarian/inspeksi, notifikasi (lonceng)
- [ ] Banner tips bergulir dengan panah (contoh: "District Manager: wali kota bisa menyerahkan satu distrik penuh")
- [ ] **Feed sosial warga**: kartu pos dari warga (nama, tanggal & jam dalam game, mis. tahun 1950, teks, like, repost, tombol "show" untuk lompat ke lokasi)
Kanan:
- [ ] Panel **First Steps** (tutorial berupa checklist, titik progres, langkah aktif + tombol "Open", "I know this, hide it")
Bawah — toolbar kategori:
- [ ] Menu kota (ikon kiri) + hadiah harian
- [ ] **Roads, Transport, Utilities, Zones, Housing, Shops, Offices, Industry, Services, Parks, Yard, Landmarks, Surfaces, Farm, Terrain, Bulldoze, More**
Di peta:
- [ ] Ikon masalah di atas bangunan (lingkaran merah dengan petir dicoret = tanpa listrik)
- [ ] Penanda panah hijau di tepi jalan (kemungkinan gerbang/jalan masuk kota atau upgrade)
- [ ] Waktu dalam game berjalan dengan **tahun** (era 1950) dan jam
- [ ] Mobil, pejalan kaki, sungai, hutan padat, plaza dengan pohon, marka zebra cross, parkir penuh mobil warna-warni

## M. Alur "New Game" (2 langkah) + mode
- [ ] Tab: **Free Play, Campaigns, Career, Challenges, Online**
- [ ] Langkah 1: pilih peta dari galeri (23 peta, sebagian gratis, sisanya ber-bintang Pass), panel detail: nama, deskripsi, tag (mis. "with a river", "cliffs"), tombol "Build Here"
- [ ] Nama peta yang terlihat (hanya sebagai peta tipe lanskap): sungai, bukit berhutan, kaki bukit, teluk, negeri danau, kepulauan, delta, ngarai, pulau & tanjung, resor gunung, mesa, gunung berapi, semenanjung, bukit hijau, celah gunung, laguna, oasis, kota atas, tepi tinggi, lembah, lantai datar
- [ ] Langkah 2: "Building [nama kota] on a [ukuran] map, starting from [titik awal], mode: [mode]" (kalimat interaktif dengan dropdown)
- [ ] Ukuran peta: small/medium/large dst. (medium = 128×128 tile, 1 km per sisi)
- [ ] Titik awal: "an empty field" (lainnya belum terlihat)
- [ ] Mode: **Sandbox** = uang ∞, semua terbuka, tidak bisa dilengserkan. Berarti mode lain: uang terbatas, unlock bertahap, ada **pemilihan/pelengseran wali kota** (Career)
- [ ] Terrain/tema tanah: 10 pilihan (Meadows = default gratis; sisanya Pass) + checkbox "Flat Landscape"
- [ ] Statistik peta: % land / forest / rocks / water, jumlah koneksi highway (arah), tinggi tebing (mis. 49 m), ukuran
- [ ] "Recommended pen": gaya yang disarankan untuk peta itu (istilah "pen" = gaya district)
- [ ] Tombol "Play this map with a friend →" (jalur multiplayer)
- [ ] Beranda setelah login: kartu "Your city awaits" (3 gaya, 3 peta, kampanye, **Daily Challenge** untuk akun gratis), item menu "My Account", tombol Download menyorot OS pengguna ("your computer")

## N. KEPUTUSAN PENGGUNA (11 Des 2026)
- **Online / Play with a friend**: pemain membuat sesi, server menyediakan **link join**; semuanya terhubung ke **server.7mit**
- **Akun wajib**, dikelola server.7mit; **Login with Google** (Telegram/email-code opsional, ditunda)
- Fitur ini memperluas Langkah 6 (save/load, akun, multiplayer) dan bagian "New Game → Online"
- Belum dijawab: target angka (9 gaya/600+ vs 14/1700+) → **asumsi kerja: 9 gaya, 600+ bangunan** sampai kamu bilang lain
- Belum dijawab: boleh bongkar .exe? → **default tidak**

## O. Masih belum terlihat (butuh screenshot lagi, opsional)
Panel Budget (klik uang), panel info bangunan, panel Zones/Roads terbuka (tipe-tipe), Campaigns/Career/Challenges/Daily Challenge, kontrol kamera dan daftar hotkey lengkap, overlay layanan, menu "More", panel Mayor, panel Online/lobby.
