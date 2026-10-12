# Rencana Upgrade UI/UX — Add New Asset Form

**Tanggal:** 12 Oktober 2026  
**Scope:** Modal `Add New Asset` — `src/components/AddAssetModal.tsx`, `src/components/AssetFormFields.tsx`, dan `src/components/ui/FormModal.tsx`  
**Status:** Fase 1–6 selesai (12 Oktober 2026)

---

## 1. Tujuan

Mempercepat input aset baru tanpa mengorbankan kelengkapan data dan kepastian aturan bisnis. Form saat ini berisi 16 field dalam satu grid dua kolom. Seluruh field memiliki bobot visual yang hampir sama, sehingga staf harus mencari field penting, membaca aturan yang tersembunyi di opsi radio, lalu berpindah jauh ke bawah untuk menyimpan.

Pengalaman target: pengguna dapat memasukkan identitas aset terlebih dahulu, melengkapi klasifikasi dan nilai, lalu memeriksa status serta verifikasi sebelum menyimpan. Field lanjutan tetap tersedia tanpa mengganggu pekerjaan input rutin.

**Pengguna utama:** staf aset dan admin yang mencatat satu aset baru dari dokumen pembelian, berita acara, atau hasil inventaris fisik.

**Job-to-be-done:** “Saya ingin mencatat aset baru dengan cepat, tahu data apa yang wajib diisi, dan yakin status verifikasinya benar sebelum disimpan.”

---

## 2. Audit Kondisi Saat Ini

| Area | Kondisi saat ini | Dampak |
|---|---|---|
| Hirarki informasi | Semua 16 field berada dalam satu grid dengan jarak dan bobot yang sama. | Identitas utama, nilai aset, dan pengaturan lanjutan sulit dipindai sebagai kelompok. |
| Urutan input | Form dimulai dengan `Asset Book` lalu `Subsidiary`, tetapi hubungan identitas, klasifikasi, dan nilai tidak tampak sebagai alur. | Pengguna harus menentukan sendiri urutan kerja dan mudah melewatkan field wajib. |
| Field wajib | Tanda `*` ada di label, sementara daftar field wajib tidak disebut di awal dan error browser muncul terlambat saat submit. | Pengguna baru mengetahui isian kurang setelah mencoba menyimpan. |
| Aturan bisnis | `Listed: Audited` otomatis mengubah Verification menjadi `Yes` dan mengisi tanggal hari ini. | Aturan berjalan benar, tetapi alasan dan perubahan otomatis kurang terlihat. |
| Status dan verifikasi | Dua grup radio besar berada di bagian bawah bersama `Item Status`. | Keputusan yang saling terkait terlihat terpisah dan menambah beban pemindaian. |
| Depresiasi | Metode depresiasi, umur, dan opsi Unlimited tersebar dalam dua kontrol dengan kondisi disable. | Hubungan antar-field tidak langsung terbaca. |
| Navigasi modal | Modal dapat discroll, tetapi judul saja yang tetap terlihat; aksi simpan berada setelah seluruh form. | Pada layar pendek pengguna kehilangan konteks dan harus scroll ke bawah untuk menyimpan. |
| Autocomplete | Field master data dapat diketik atau dipilih, namun belum menyatakan bahwa nilai baru akan ditambahkan ke master data saat disimpan. | Pengguna bisa ragu apakah pengetikan nilai baru diperbolehkan. |

---

## 3. Arah Desain

### Konsep: lembar pencatatan aset

Form diperlakukan sebagai lembar kerja operasional yang rapi: informasi identitas berada di awal, nilai dan klasifikasi berada di tengah, lalu keputusan status berada di akhir. Satu elemen yang menonjol adalah **ringkasan kelengkapan** di header: “4 dari 6 data wajib siap” hingga semua data wajib lengkap. Elemen lain tetap tenang dan memakai token tema aplikasi saat ini.

### Token dan prinsip visual

| Elemen | Keputusan |
|---|---|
| Dasar | `surface-container-lowest` untuk field dan `surface-container-low` untuk pembeda bagian. |
| Aksen tindakan | `primary` untuk tombol Save dan indikator bagian aktif; warna status tetap memakai token semantic yang tersedia. |
| Tipografi | Tetap Inter. Judul modal `text-xl font-bold`; judul bagian `text-sm font-semibold`; teks bantu `text-sm text-on-surface-variant`. |
| Layout desktop | Panel maksimal `max-w-4xl`, dua kolom pada field yang pendek, satu kolom untuk deskripsi dan grup pilihan panjang. |
| Layout mobile | Satu kolom penuh; header dan footer sticky; indikator bagian menjadi label ringkas horizontal tanpa overflow. |
| Batas visual | Gunakan heading bagian, teks tujuan singkat, dan ruang vertikal. Hindari menaruh setiap kelompok dalam kartu terpisah. |

### Wireframe target

```text
┌─────────────────────────────────────────────────────────────────────┐
│ Add new asset                                  4 of 6 required ready │
│ Record an asset from purchase or physical inventory.              × │
├─────────────────────────────────────────────────────────────────────┤
│ [1 Identity] ─── [2 Classification & value] ─── [3 Status]         │
├─────────────────────────────────────────────────────────────────────┤
│ Identity                                                            │
│ Asset number*                 Asset book*                           │
│ Asset description*                                                   │
│ Subsidiary*                   Date placed in service*               │
│                                                                     │
│ Classification & value                                               │
│ Asset class                   Location                              │
│ Asset units                   Asset cost*                           │
│ Depreciation method           Useful life [ 60 months ] [Unlimited] │
│                                                                     │
│ Status & verification                                                │
│ Current status                Item status                           │
│ Listed  [Audited] [Non-listed]                                      │
│ Verification [Yes] [No]     Verification date                       │
│ Audited assets are verified automatically.                          │
├─────────────────────────────────────────────────────────────────────┤
│ Required fields marked *.      Cancel              [Save asset]     │
└─────────────────────────────────────────────────────────────────────┘
```

Bagian bukan langkah yang mengunci pengguna. Semua field tetap tersedia dalam satu form dan dapat diakses dengan scroll; penanda bagian hanya membantu orientasi dan validasi.

---

## 4. Struktur Informasi dan Perilaku Target

### 4.1 Header dan progres kelengkapan

- Ubah judul menjadi **“Add new asset”** agar konsisten dengan sentence case pada UI baru.
- Tambahkan satu kalimat tujuan: “Record an asset from purchase or physical inventory.”
- Tampilkan penghitung field wajib yang terisi, misalnya `4 of 6 required ready`. Field yang dihitung: Asset Book, Subsidiary, Asset Number, Asset Description, Asset Cost, dan Date Placed in Service.
- Gunakan label yang sama di desktop dan mobile. Jangan gunakan persentase karena jumlah yang tersisa lebih mudah dipahami.
- Jika pengguna mencoba submit saat belum lengkap, penghitung berubah menjadi pesan error singkat: “Complete 2 required fields to save.”

### 4.2 Bagian Identity

Urutan field:

1. Asset Number
2. Asset Book
3. Asset Description
4. Subsidiary
5. Date Placed in Service

Alasan: nomor dan deskripsi adalah identitas yang paling sering ditranskrip dari dokumen sumber. Subsidiary dan tanggal melengkapi konteks pencatatan setelah identitas jelas.

- Deskripsi memakai satu baris penuh pada desktop agar nama aset panjang tidak terasa sempit.
- Tambahkan contoh format hanya pada Asset Number, misalnya `AST-2026-001`; placeholder lain cukup konkret dan singkat.
- Field wajib memperoleh `htmlFor`/`id`, `aria-describedby` saat terdapat teks bantu atau error, serta error inline di bawah field.

### 4.3 Bagian Classification & value

Urutan field:

1. Asset Class
2. Location
3. Asset Units
4. Asset Cost
5. Depreciation Method
6. Useful Life

- Di bawah Asset Class, Location, dan Subsidiary, tampilkan teks bantu saat field fokus: “Select an existing value or type a new one.” Nilai baru tetap di-upsert ke master data lewat perilaku `AssetContext` yang sekarang.
- Asset Cost mendapat prefix mata uang yang ditentukan aplikasi dan contoh format di teks bantu, bukan sebagai satu-satunya petunjuk di placeholder. Pemformatan angka dengan koma yang sudah ada tetap dipakai.
- Ganti label `Life in Months` menjadi **Useful Life** dengan suffix visual `months`. Saat `Unlimited` aktif, sembunyikan atau nonaktifkan input angka dan tampilkan teks “No depreciation end date.”
- Jadikan `Depreciation Method` sebagai pilihan ringkas yang mudah dipindai. Opsi yang belum didukung tetap disabled, namun teksnya harus menyebut alasan yang jelas, misalnya “Units of Production — unavailable”.

### 4.4 Bagian Status & verification

Urutan field:

1. Current Status
2. Item Status
3. Listed
4. Verification
5. Verification Date

- Current Status dan Item Status diletakkan berdampingan karena keduanya menjelaskan kondisi operasional aset.
- `Listed`, `Verification`, dan `Verification Date` dibungkus dalam satu area dengan heading kecil **Verification details** supaya aturan di antaranya terlihat sebagai satu keputusan.
- Ketika `Audited` dipilih, pilih `Verification: Yes`, isi tanggal hari ini jika kosong, dan tampilkan pesan informatif inline: “Audited assets are verified automatically.”
- Ketika Verification diubah ke `No`, kosongkan dan disable Verification Date sesuai aturan saat ini. Jelaskan kondisi ini dengan teks “Choose Yes to set a verification date.”
- Jangan menyembunyikan aturan atau mengubah data diam-diam. Semua perubahan otomatis harus terlihat di dekat kontrol yang memicunya.

---

## 5. Validasi, Feedback, dan Aksesibilitas

### Validasi

| Momen | Perilaku yang direncanakan |
|---|---|
| Saat meninggalkan field wajib | Validasi ringan; error muncul bila field kosong setelah disentuh. |
| Saat mengetik kembali | Error hilang segera setelah nilai valid, tanpa menunggu submit berikutnya. |
| Saat submit | Fokus berpindah ke error pertama; semua error field yang relevan terlihat. Modal tidak ditutup. |
| Saat save gagal dari Supabase | Pertahankan seluruh isi form, tampilkan error banner di atas footer dan tombol “Try again”. |
| Saat save berhasil | Tutup modal, reset form seperti perilaku sekarang, lalu tampilkan toast sukses yang menyebut Asset Number. |

Validasi tahap awal cukup menangani kelengkapan, angka positif untuk Asset Units dan Useful Life, serta nilai Asset Cost yang dapat diparse. Validasi nomor aset unik tidak ditambahkan di UI sebelum ada constraint atau respons error yang tegas dari database.

### Aksesibilitas

- Semua label terhubung ke input dengan `id` dan `htmlFor`; radio group mempertahankan `role="radiogroup"` serta `aria-label` yang spesifik.
- Error inline memakai `aria-describedby`; ringkasan error submit memakai `role="alert"`.
- Header, indikator kelengkapan, dan footer aksi dibuat sticky di dalam panel scroll agar konteks dan tindakan tidak hilang.
- Tombol close memiliki `aria-label="Close add asset form"`.
- Fokus awal menuju Asset Number, bukan tombol close, karena itu adalah awal alur input.
- Seluruh kontrol harus menampilkan `focus-visible:ring-2 ring-primary ring-offset-2` yang konsisten.
- Autocomplete perlu mendukung keyboard: Arrow Up/Down untuk pilihan, Enter untuk memilih, Escape untuk menutup, serta `aria-expanded`, `role="combobox"`, dan hubungan ke daftar opsi.

---

## 6. Rencana Implementasi Bertahap

| Fase | Pekerjaan | File utama | Hasil | Status |
|---|---|---|---|---|
| 1. Fondasi form | Tambahkan metadata field, validasi client, status touched, ringkasan kelengkapan, dan focus ke error pertama. | `src/hooks/useEntityForm.ts`, `src/lib/assetForm.ts` | State form mampu menyajikan error yang jelas tanpa mengubah payload Supabase. | ✅ Selesai 2026-10-12 |
| 2. Struktur visual | Pecah markup `AssetFormFields` menjadi tiga section: Identity, Classification & value, Status & verification; susun ulang field dan teks bantu. | `src/components/AssetFormFields.tsx` | Form mudah dipindai dan urutan input sesuai pekerjaan staf. | ✅ Selesai 2026-10-12 |
| 3. Modal dan aksi | Lebarkan panel khusus Add Asset, buat header/footer sticky, tampilkan counter wajib, dan perbaiki save/error feedback. | `src/components/AddAssetModal.tsx`, `src/components/ui/FormModal.tsx` | Pengguna selalu melihat konteks, kelengkapan, dan aksi utama. | ✅ Selesai 2026-10-12 |
| 4. Autocomplete aksesibel | Upgrade API dan keyboard interaction pada AutocompleteInput tanpa mengubah alur master data. | `src/components/ui/AutocompleteInput.tsx` | Pilihan master data dapat dipakai dengan keyboard dan screen reader. | ✅ Selesai 2026-10-12 |
| 5. Konsistensi Edit Asset | Terapkan struktur visual sama pada Edit Asset, tetapi pertahankan judul, data awal, dan label `Update Asset`. | `src/components/EditAssetModal.tsx` | Add dan Edit konsisten tanpa menduplikasi logika field. | ✅ Selesai 2026-10-12 |
| 6. Pengujian | Perbarui test yang sudah ada dan tambah skenario validasi, aturan Audited, save failure, fokus error, serta keyboard autocomplete. | `src/components/*.test.tsx`, `src/hooks/*.test.ts` | Perilaku data dan aksesibilitas utama terlindungi dari regresi. | ✅ Selesai 2026-10-12 |

### Batas tanggung jawab komponen

```text
AddAssetModal
  ├── menentukan open/close, save, toast, dan ukuran khusus modal
  └── menyediakan state form ke AssetFormFields

AssetFormFields
  ├── AssetIdentitySection
  ├── AssetClassificationSection
  └── AssetStatusVerificationSection

useEntityForm
  ├── values + touched + field errors
  ├── submit validation
  └── saving + server error
```

Section dapat dimulai sebagai komponen lokal dalam `AssetFormFields.tsx`. Ekstrak menjadi file terpisah hanya jika markup atau test menjadi sulit dirawat.

---

## 7. Keputusan Data yang Harus Dipertahankan

- Bentuk `AssetFormValues` dan mapper `toAssetPayload()` tidak berubah kecuali validasi membutuhkan metadata terpisah.
- `assetCost` tetap diformat dengan pemisah ribuan di tampilan dan dikirim tanpa koma.
- `assetUnits` default tetap `1`; `lifeInMonths` default tetap `60`; `depreciationMethod` default tetap `Straight Line`; `status` default tetap `Active`; `listed` default tetap `Audited`.
- Aturan `Audited → Verification Yes + verification date hari ini` dan `Verification No → kosongkan verification date` tetap menggunakan `applyListedChange()` dan `applyVerificationChange()`.
- `itemStatus` tidak diberi default baru tanpa keputusan produk, karena saat ini memiliki daftar preset plus nilai master data.
- Penambahan nilai Subsidiary, Asset Class, dan Location yang belum ada tetap terjadi pada save sukses melalui auto-upsert context saat ini.

---

## 8. Kriteria Penerimaan

- [x] Pengguna melihat enam field wajib dan jumlah yang telah lengkap tanpa perlu mencoba submit.
- [x] Di desktop, Asset Description dan seluruh grup radio panjang tidak dipaksa ke kolom sempit.
- [x] Di mobile, semua field tersusun satu kolom dan tombol Save Asset selalu dapat dijangkau tanpa scroll panjang ke akhir form.
- [x] Field kosong setelah submit memiliki error inline yang spesifik dan fokus berpindah ke error pertama.
- [x] `Audited` langsung mengubah Verification menjadi Yes, mengisi tanggal bila kosong, dan menampilkan alasan di dekat kontrol.
- [x] Saat simpan gagal, modal tetap terbuka dan semua input pengguna tetap utuh.
- [x] Saat simpan berhasil, aset dibuat tepat satu kali, modal tertutup, dan form dikosongkan untuk pembukaan berikutnya.
- [x] Add Asset dan Edit Asset memakai struktur section yang sama, sambil mempertahankan perbedaan label dan data awal masing-masing.
- [x] Form, radio group, dan autocomplete dapat digunakan sepenuhnya dengan keyboard.
- [x] Tidak ada perubahan pada nama field TypeScript atau kolom Supabase.

---

## 9. Risiko dan Mitigasi

| Risiko | Mitigasi |
|---|---|
| `FormModal` dipakai modal lain sehingga perubahan sticky header/footer dapat mengubah tampilannya. | Tambahkan prop opt-in seperti `stickyHeader` dan `stickyFooter`; aktifkan terlebih dahulu hanya pada Add/Edit Asset. |
| Validasi baru bertabrakan dengan `required` browser native. | Tetapkan satu strategi: `noValidate` pada form dan tampilkan validasi terkelola, atau pertahankan native untuk field dasar tanpa menduplikasi pesan. Rekomendasi: validasi terkelola untuk konsistensi dan fokus error. |
| Field lebih terstruktur membuat modal tampak lebih panjang. | Lebarkan panel menjadi `max-w-4xl`, gunakan dua kolom pada desktop, dan pertahankan tiga section dalam satu alur scroll. |
| Perubahan `AutocompleteInput` bisa memengaruhi semua pemakaian master data. | Pertahankan API `name`, `value`, `onChange`, `options`, dan `required`; tambahkan perilaku keyboard secara kompatibel. |
| Aturan audit terlihat terlalu teknis bagi pengguna baru. | Gunakan satu kalimat bahasa sederhana di dekat field yang mengubah nilai otomatis, bukan dialog atau notifikasi terpisah. |

---

## 10. Urutan Prioritas

Jika dikerjakan bertahap, lakukan **Fase 1–3** lebih dahulu. Ketiganya memberi perubahan yang paling terasa: pengguna dapat memahami data wajib, mengisi form menurut kelompok yang jelas, serta menyimpan dengan feedback yang aman. Fase 4–6 melengkapi aksesibilitas, konsistensi Edit Asset, dan perlindungan regresi.

> **Update 12 Oktober 2026:** Fase 1–3 selesai dikerjakan dan terverifikasi (`tsc` bersih, eslint bersih, 38 file / 560 test lulus termasuk 6 test baru untuk counter, validasi, fokus error, dan toast). Catatan implementasi: `FormModal` memakai prop opt-in (`stickyFooter`, `noValidate`, dll) sehingga modal lain tidak berubah; `AutocompleteInput` baru mendapat passthrough `id`/`onBlur`/ARIA minimal (keyboard penuh tetap bagian Fase 4); body field Edit Asset otomatis ikut struktur baru lewat `AssetFormFields` bersama, tetapi chrome-nya (lebar panel, counter, sticky footer) masih menunggu Fase 5.

> **Update 12 Oktober 2026 (Fase 4):** Autocomplete keyboard + ARIA selesai dan terverifikasi (`tsc` bersih, eslint 0 error, 39 file / 565 test lulus termasuk 5 test baru `AutocompleteInput.test.tsx`). Perilaku: Arrow Up/Down (+ Home/End, wrap-around) menggerakkan opsi aktif, Enter memilih, Escape menutup tanpa menutup modal (`stopPropagation`), Tab menutup, mouse hover menyinkronkan opsi aktif, opsi aktif di-`scrollIntoView` (dengan guard jsdom), dan toggle button single-tab-stop (`tabIndex={-1}`). API props tidak berubah (`name`, `value`, `onChange`, `options`, `required`, dll). Satu deviasi dari rencana: `role="combobox"` eksplisit tidak dipasang pada `<input>` — input tetap `textbox` dengan `aria-autocomplete="list"` + `aria-expanded`/`aria-controls`/`aria-activedescendant` dan `listbox`/`option` di daftar, supaya query `getByRole('combobox')` yang sudah ada untuk `<select>` (mis. di test reclassification) tidak pecah; screen reader tetap mengumumkan pola autocomplete. Berlaku otomatis untuk semua pemakai (`AssetFormFields` 3 field + `EditReclassificationModal` 3 field).

> **Update 12 Oktober 2026 (Fase 5):** Chrome Edit Asset disamakan dengan Add Asset dan terverifikasi (`tsc` bersih, eslint 0 error, 39 file / 565 test lulus, tanpa test baru — 51 test Add/Edit existing tetap lulus). Yang disamakan: panel `max-w-4xl`, `stickyFooter` + `footerNote`, `noValidate`, counter `headerStatus` (termasuk alert `Complete N required fields to save`), `closeLabel`, subtitle tujuan, dan validasi terkelola via `validateAssetForm` (sebelumnya Edit tidak memvalidasi). Yang dipertahankan: judul `Edit Asset`, label `Update Asset`, `seed`/`assetToFormValues`, `errorPrefix 'Failed to update asset'`, dan early-return null saat `editingAsset` kosong. Tanpa toast sukses (Add punya, Edit tidak) agar perilaku close/clear Edit tidak berubah.

> **Update 12 Oktober 2026 (Fase 6):** Pengujian selesai dan terverifikasi (`tsc` bersih, eslint 0 error, 39 file / 613 test lulus, +48 test baru). Yang ditambah: unit `countRequiredReady` (4) + `validateAssetForm` (9 incl. `it.each` cost/units/life, Unlimited-bypass, empty-default) di `assetForm.test.ts`; validasi `useEntityForm` (6: block+focus error pertama, touched semua, blur/change sync, clear setelah save sukses, clear saat resetKey berubah) di `useEntityForm.test.ts`; Add — section/guidance (5: 3 section + Verification details, pesan Audited, 3× master-data help, Unlimited help, life validation), save-failure pertahankan input (1), integrasi keyboard autocomplete di modal (3: ArrowDown+Enter+counter, filter+Enter, Escape tidak tutup modal); Edit — paritas validasi (5: counter 6/6, block+alert+focus, blur/clear, units/cost/life, pesan Audited), save-failure pertahankan input (1), integrasi keyboard (2: pilih + Escape); `AutocompleteInput` (3: wrap-around, Home/End, Tab-close). Tidak ada perubahan kode produksi — hanya test + status dokumen ini.
