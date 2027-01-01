# Teks antarmuka

| Permukaan      | Pola                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------- |
| Tombol         | Mulai dengan tindakan, misalnya `Salin perintah`                                               |
| Status         | Nyatakan keadaan yang sudah atau sedang terjadi, misalnya `Tersalin` atau `Memuat komponen...` |
| Pesan galat    | Sebut apa yang gagal, lalu berikan langkah yang tersedia                                       |
| Keadaan kosong | Sebut apa yang belum ada dan arahkan ke tindakan yang relevan jika tersedia                    |
| Nama aksesibel | Sebut tindakan atau tujuan ikon, misalnya `Tutup menu`                                         |

Gunakan istilah yang sama untuk tindakan yang sama di satu alur. Bedakan
label tindakan `Salin` dari konfirmasi `Tersalin`. Gunakan `Pilih` untuk
interaksi lintas perangkat dan `Ketuk` saat instruksi khusus layar sentuh.

Buat nama aksesibel yang bisa dipahami tanpa melihat ikon atau posisinya.
Jika kontrol juga punya label terlihat, pertahankan frasa inti label itu
dalam nama aksesibel. Sertakan pembeda yang bermakna untuk tindakan berulang,
seperti objek yang akan disalin atau dihapus.

Jika ada placeholder seperti `{name}`, pindahkan sesuai susunan bahasa
Indonesia dan pertahankan nama serta jumlah kemunculannya. Tinjau kalimat
dengan nilai pendek, nilai panjang, dan keadaan kosong yang didukung
produk. Beri saran pemulihan hanya jika tindakan itu tersedia dan sesuai
dengan penyebab yang diketahui.

Lihat [contoh UI](../examples/ui-before-after.md) dan
[kontrak JustUI](justui-profile.md).
