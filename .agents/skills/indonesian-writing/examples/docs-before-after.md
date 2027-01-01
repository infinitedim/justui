# Contoh dokumentasi teknis

## Langkah instalasi

**Sebelum**

> Kemudian komponen dapat di-install dengan menjalankan perintah di bawah ini.

**Sesudah**

> Dari root proyek, jalankan perintah berikut untuk menambahkan komponen Button.

```sh
justui add button
```

Konteks direktori dan tujuan muncul sebelum perintah. Nama perintah
tetap sama dengan sumber.

## Kondisi pada referensi API

**Sebelum**

> `onPressed` adalah callback yang akan terpanggil dan tombol akan
> menjadi nonaktif jika diperlukan.

**Sesudah**

> `onPressed` adalah callback yang dipanggil saat tombol ditekan.
> Jika `onPressed` bernilai `null`, tombol dinonaktifkan.

Pernyataan kedua menyebut kondisi yang bisa diperiksa di kode.
Pertahankan nama properti dan nilai literal.
