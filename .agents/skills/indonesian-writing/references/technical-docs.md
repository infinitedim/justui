# Dokumentasi teknis

## Pilih susunan sesuai kebutuhan pembaca

| Bentuk     | Urutan informasi                                                      |
| ---------- | --------------------------------------------------------------------- |
| Tutorial   | Hasil yang akan dibuat, prasyarat, langkah, dan cara memeriksa hasil  |
| Panduan    | Tujuan, kondisi sebelum bertindak, tindakan, dan pemulihan jika gagal |
| Referensi  | Nama dan tipe API, nilai bawaan, kondisi, hasil, dan batasan          |
| Penjelasan | Perilaku yang diamati, mekanisme, serta alasan pilihan desain         |

Mulai langkah dengan verba tindakan seperti `Jalankan`, `Tambahkan`, atau
`Pilih`. Sebut lokasi tindakan ketika hasilnya bergantung pada direktori,
file, atau platform. Tempatkan prasyarat sebelum perintah. Tulis hasil
sebagai kalimat terpisah jika pembaca perlu memeriksanya.

## Jelaskan kontrak API

- Pertahankan identifier dan tipe persis seperti di kode, termasuk huruf
  kapital, tanda tanya pada tipe nullable, dan nama varian.
- Sebut kondisi sebelum hasil jika hanya cabang itu yang berlaku. Bedakan
  nilai bawaan, nilai yang perlu diberikan, dan perilaku saat nilainya `null`.
- Gunakan kala kini untuk perilaku tetap. Jelaskan urutan atau waktu hanya
  jika berpengaruh, misalnya langkah setelah proses pemuatan selesai.
- Gunakan judul ringkas dan konsisten. Pada MDX JustUI, judul dari
  frontmatter sudah dirender, sehingga isi bisa dimulai dengan paragraf
  pengantar atau judul tingkat dua.
- Ambil struktur dan literal dari halaman sumber. Cocokkan perintah dan
  contoh API dengan kode jika terjemahan atau sumber tampak tertinggal.

Lihat [contoh docs](../examples/docs-before-after.md) dan
[profil JustUI](justui-profile.md).
