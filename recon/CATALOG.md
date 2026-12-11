# recon/CATALOG.md

Sumber: cityrt.com/en/catalog (publik, tanpa login). Total terlihat: **1724 entri / 1640 nama unik**.

## Yang terlihat vs. tidak
| Data | Status |
|---|---|
| Nama, gaya, kategori, thumbnail 3D | [V] terlihat (klik kartu → modal besar dengan model + tag gaya & kategori) |
| Ukuran tile (footprint) | [U] tidak ditampilkan di katalog publik; butuh masuk game |
| Biaya, upkeep | [U] sama |
| Efek (kapasitas warga, radius layanan, kebisingan, dll.) | [U] sama |
| Syarat unlock (level kota/populasi) | [U] sama |
| Gratis vs Pass per gaya | [V] lihat tabel gaya |

Rancangan angka-angka yang [U] akan kita buat sendiri (tabel data JSON di `src/data/`), BUKAN disalin.

## Kategori bangunan (filter) [V]
Housing · Shops · Offices · Industry · Services · Parks · Landmarks · Utilities · Transport

## Gaya (filter) [V] — jumlah entri per gaya
| Gaya | Entri |
|---|---|
| Britain | 172 |
| Brazil | 172 |
| American | 166 |
| European | 165 |
| Metropolis | 165 |
| Slavic | 140 |
| Scandinavian | 111 |
| Futuristic | 103 |
| Italian | 101 |
| Cyberpunk | 101 |
| Japanese | 85 |
| Arabian | 79 |
| Medieval | 70 |
| Fantasy | 56 |
| any style | 38 |

(`any style` = bangunan netral yang dipakai semua gaya: bengkel, pabrik, gudang, taman kecil, menara air, turbin angin, TPA, insinerator, dsb.)

## 14 gaya — status & ciri umum (ringkasan sendiri) [V]
| Gaya | Akses | Ciri visual umum |
|---|---|---|
| European | Gratis | boulevard, atap mansard, balkon besi tempa, rumah kanal, half-timber |
| Slavic | Gratis | rumah kayu berukir, blok bata/panel mengitari halaman |
| American | Gratis | suburb dengan teras, jalan utama bata, diner, art deco, gedung kaca |
| Japanese | Pass | machiya berkisi, atap genting melengkung, lentera, pagoda |
| Arabian | Pass | dinding putih/oker, lengkung, kubah, menara angin, bazar |
| Italian | Pass | palazzo berjendela daun, atap terakota, loggia, piazza, campanile |
| Scandinavian | Pass | rumah kayu warna-warni, atap curam/rumput, kayu pucat |
| Futuristic | Pass | menara putih, cincin & cakram, taman gantung, monorail |
| Cyberpunk | Pass | blok neon, kabel & pipa, hotel kapsul, beton gelap, hujan |
| Fantasy | Pass | rumah miring, atap topi penyihir, kristal bercahaya |
| Medieval | Pass | kota bertembok, gable tinggi, balai kota berlonceng, katedral |
| Metropolis | Pass | pencakar langit kaca bermahkota cahaya, skybridge, helipad |
| Britain | Pass | teras bata merah/kuning, cerobong, pub sudut, stasiun Victoria |
| Brazil | Pass | kolonial pastel, ubin azulejo, beton modernis, palem |

## Contoh jenis bangunan per kategori (hanya sebagai peta tipe; tanpa menyalin nama persis untuk build) [V]
- Housing: pondok, rumah deret, walk-up, blok halaman, menara hunian
- Shops: toko roti, kafe, apotek, toko kelontong, toko buku, supermarket, mal, hotel
- Offices: kantor kecil, kantor studio, menara kaca, kantor pusat
- Industry: bengkel, pabrik makanan, gudang, silo biji-bijian, pabrik kimia, daur ulang, pabrik ban, penggergajian
- Services: stasiun pemadam, rumah sakit, (sekolah, polisi: tersirat dari How to Play)
- Parks: taman saku, taman, plaza
- Utilities: menara air, turbin angin, TPA, insinerator, pusat daur ulang
- Landmarks: kincir angin, gereja, hotel besar, balai pasar
- Transport: stasiun metro (11 entri), stasiun kereta, bandara, halte

## Rencana katalog citybuild.7mit
Katalog dihasilkan prosedural: (tipe bangunan × gaya × varian parameter). Target v1 = 600+ entri (atau sesuai keputusanmu), nama dan model orisinal.
