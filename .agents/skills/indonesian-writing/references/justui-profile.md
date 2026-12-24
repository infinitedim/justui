# Bahasa Indonesia di JustUI

`apps/docs/src/lib/constants/i18n.ts` menetapkan `id` untuk rute, folder konten,
dan tag bahasa HTML. Baca halaman `apps/docs/content/docs/id/` bersama
padanan `en/` dengan path yang sama. `en` adalah locale bawaan.
Gunakan `components/button.mdx` sebagai contoh cara menemukan padanan
halaman dan konfirmasi detail dengan implementasi komponen.

UI memakai `apps/docs/src/lib/constants/*-translations.ts` dan override Fumadocs
di `layout-translations.ts`. Ambil istilah UI dari key yang benar-benar
disejajarkan, misalnya `copy` dan `copied` di `site-translations.ts`.
Override `en` untuk layout bersifat parsial. Pemeriksaan bentuk lengkap
menggunakan pasangan `id` dan `cn`. Field yang tersedia di `en` juga
harus cocok bentuk dan jumlah placeholder-nya dengan `id`.

- Gunakan ragam santai profesional dengan sapaan `kamu` dan pertahankan
  istilah teknis Inggris sesuai gaya JustUI. Jika MDX `id` yang disunting
  masih memakai `Anda`, sesuaikan ragam di seluruh file. Aturan ini
  diperiksa oleh tes MDX docs.
- Ikuti `apps/docs/test/ascii-purity.test.ts`. Tulis MDX `id` dan
  teks Indonesia di kamus dalam ASCII. Autonym Mandarin pada
  `localeNames.cn` di `site-translations.ts` merujuk pada bahasa
  Mandarin dan memakai pengecualian UTF-8 dari kontrak repo.
- Pertahankan metadata selain judul dan deskripsi, rute, perintah,
  ekspresi, dan penempatan contoh kode di tab. Cocokkan nilai `Tabs.items` dengan
  `Tab.value` dalam grup yang sama saat label tab diterjemahkan.
- Pertahankan jumlah serta nama setiap placeholder dari
  `apps/docs/src/lib/helpers/format-message.ts`. Pertahankan identitas produk
  dan identifier, seperti `Part 404`, `JustButton`, dan `justui add`.

## Pemeriksaan

Jalankan dari root repo.

```sh
bun .agents/skills/indonesian-writing/scripts/check-indonesian-copy.mts --changed
bun .agents/skills/indonesian-writing/scripts/check-indonesian-copy.mts --ref HEAD
bun .agents/skills/indonesian-writing/scripts/check-indonesian-copy.mts --changed --strict
```

`--changed` memilih pasangan berdasarkan file staged, unstaged, untracked,
dan terhapus, lalu membaca hasil di working tree. `--ref` membaca konten
dan kontrak dari snapshot Git. Parser berasal dari dependensi docs yang
sudah terpasang. Checker membatasi ukuran tiap input yang diparsing hingga
8 MiB dan memeriksa target tautan lokal lewat metadata. Snapshot memerlukan
objek Git yang sudah tersedia secara lokal.

Exit `0` berarti lulus atau hanya ada warning. Exit `1` berarti ada
pelanggaran kontrak atau cakupan tidak bisa diperiksa. Exit `2` berarti
argumen tidak valid. `--strict` menaikkan warning menjadi gagal. Tinjau
temuan editorial dan bedakan penyimpangan baseline dari perubahan yang
sedang dikerjakan. Jalankan `bun run test` dari `apps/docs` untuk
pemeriksaan resmi docs.
