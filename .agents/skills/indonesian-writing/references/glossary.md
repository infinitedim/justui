# Glosarium JustUI

Gunakan istilah yang cocok dengan arti pada permukaan yang sedang
dikerjakan. Cocokkan pilihan dengan kamus UI dan API sebelum mengubah
istilah yang berulang.

| Sumber           | Pilihan dalam prosa Indonesia | Pemakaian                                                                                                                 |
| ---------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| button           | tombol                        | Untuk kontrol UI. Pertahankan `Button` jika dipakai sebagai nama komponen dan `JustButton` untuk identifier API.          |
| copy / copied    | salin / tersalin              | Bedakan tindakan dan konfirmasi pada kamus situs.                                                                         |
| component        | komponen                      | Gunakan untuk komponen pustaka atau entri katalog.                                                                        |
| default value    | nilai bawaan                  | Untuk nilai yang berlaku ketika pemanggil tidak menyetel properti.                                                        |
| loading / reload | memuat / muat ulang           | `Memuat...` untuk status dan `Muat ulang` untuk tindakan. Pertahankan `isLoading` sebagai identifier.                     |
| preset           | preset                        | Istilah produk pada pemilih preset. Jelaskan sebagai pilihan konfigurasi yang sudah disiapkan jika pembaca perlu konteks. |
| design token     | token desain                  | Pertahankan nama token dan ekspresi seperti `context.justSpacing.md`.                                                     |
| screen reader    | pembaca layar                 | Gunakan dalam pembahasan aksesibilitas.                                                                                   |
| placeholder      | placeholder, teks petunjuk    | Untuk `{name}`, gunakan placeholder. Untuk petunjuk di kolom input, sebut teks petunjuk bila lebih jelas.                 |
| registry         | registri                      | Gunakan untuk katalog yang dibaca CLI. Pertahankan URL, nama file, dan key konfigurasi.                                   |

Istilah produk dan bentuk kode dapat diperiksa di
`site-translations.ts`, `landing-translations.ts`, serta halaman yang
bersangkutan di `apps/docs/content/docs/id/`. Jika dua padanan sudah
tersebar, pilih yang sesuai dengan makna dan konsisten dalam satu alur.
