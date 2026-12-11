# QR Asset Plan — Foto Aset, QR Code, Barcode & Scanner Kamera

Status: **✅ Selesai diimplementasikan (2026-12-11)** — lihat §13 untuk status per item, deviasi saat implementasi, dan sisa QA manual.
Tanggal rencana: 2026-12-11
Scope: Asset Inventory (`/inventory`) + komponen pendukung

---

## 1. Keputusan Final

| Poin | Keputusan |
|---|---|
| Isi QR / Barcode | **Teks `assetNumber` apa adanya** (bukan URL publik). Contoh: `AST-2026-001` |
| Scan | Dilakukan dari **fitur kamera di dalam aplikasi web** (modal scanner), bukan kamera bawaan HP |
| Akses foto | **Private bucket + signed URL** (TTL 1 jam, di-cache di client) |
| Cetak | **v1: satu label per asset.** Batch print A4 disiapkan di arsitektur route, UI batch menyusul fase berikutnya |
| QR publik | **Tidak perlu** halaman publik `/a/:id`, tidak perlu RPC anon, tidak perlu `VITE_PUBLIC_APP_URL` |
| Format scanner | QR Code **dan** barcode 1D/2D (Code 128, Code 39, EAN, UPC, ITF, Data Matrix, PDF417, Aztec) |
| Hasil scan | Otomatis lookup `assetNumber` → tampilkan detail aset + foto di dalam modal |

Konsekuensi penting: karena QR hanya berisi teks `assetNumber`, **semua scan harus melalui aplikasi** (harus login). Ini sesuai dengan bucket private dan tidak ada data yang bocor lewat URL.

---

## 2. Ringkasan Arsitektur

```
┌──────────────────────┐
│ Add / Edit Asset     │
│  - pilih foto        │
│  - kompres di client │
└─────────┬────────────┘
          │ File
          ▼
┌──────────────────────┐        ┌──────────────────────┐
│ AssetContext         │───────▶│ Supabase Storage     │
│ addAsset/updateAsset │        │ bucket: asset-images │
│ delete*              │        │ (PRIVATE)            │
└─────────┬────────────┘        └──────────┬───────────┘
          │ image_path                     │ createSignedUrl()
          ▼                                ▼
┌──────────────────────┐        ┌──────────────────────┐
│ tabel assets         │        │ <AssetPhoto />       │
│ image_path TEXT      │        │ signed URL 1 jam     │
└──────────────────────┘        └──────────────────────┘

┌──────────────────────┐
│ AssetQrModal         │  QR berisi assets.assetNumber
│ - preview QR         │  + Download PNG + Print Label
└─────────┬────────────┘
          ▼
┌──────────────────────┐
│ /print/labels?ids=…  │  route di luar Layout, @media print
└──────────────────────┘

┌──────────────────────┐
│ AssetScannerModal    │  kamera → QR/barcode → teks
│ @zxing/browser       │  → lookup by assetNumber
└─────────┬────────────┘  → detail + foto (signed URL)
          ▼
   AssetPhoto / info aset / tombol buka detail & edit
```

---

## 3. Database & Supabase Storage

### 3.1 Migration

File baru: `supabase/migrations/20261211000000_add_asset_images.sql`

```sql
-- 1) Kolom path foto. NULL = belum ada foto.
alter table assets add column if not exists image_path text;

-- 2) Bucket private. Batas ukuran & MIME divalidasi juga di client.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'asset-images',
  'asset-images',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
```

### 3.2 RLS Storage

`createSignedUrl()` membutuhkan izin `SELECT` pada `storage.objects`, jadi user login tetap butuh policy select. Tidak ada akses anon.

```sql
drop policy if exists "asset images read (authenticated)" on storage.objects;
create policy "asset images read (authenticated)"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'asset-images');

drop policy if exists "asset images insert (authenticated)" on storage.objects;
create policy "asset images insert (authenticated)"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'asset-images');

drop policy if exists "asset images update (authenticated)" on storage.objects;
create policy "asset images update (authenticated)"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'asset-images')
  with check (bucket_id = 'asset-images');

drop policy if exists "asset images delete (authenticated)" on storage.objects;
create policy "asset images delete (authenticated)"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'asset-images');
```

### 3.3 Aturan path & signed URL

- Object path di dalam bucket `asset-images` (dan nilai yang disimpan di kolom `assets.image_path`): `{assetId}/{timestamp}-{random}.jpg` — **tanpa** prefix nama bucket `asset-images/`.
- Nama file selalu hasil generate, bukan nama asli dari user.
- TTL signed URL: **3600 detik**.
- Cache di memori: `Map<path, { url, expiresAt }>`, refresh jika sisa umur < 60 detik.
- Tidak ada perubahan RLS pada tabel `assets`.
- Eksekusi migration: AI agent cukup membuat file migration SQL; `supabase db push` / apply ke remote dijalankan terpisah setelah review (kecuali diminta eksplisit).

### 3.4 Catatan kompatibilitas

`assets` yang sudah ada otomatis punya `image_path = NULL` → tampilkan placeholder, tidak perlu backfill.

---

## 4. Dependency Baru

| Package | Fungsi | Status |
|---|---|---|
| `qrcode` + `@types/qrcode` | Generate QR (PNG data URL & SVG untuk cetak) | ✅ terpasang |
| `@zxing/browser` + `@zxing/library` | Scanner kamera QR + barcode di browser | ✅ terpasang |

Tidak perlu `react-qr-code`; `qrcode` sudah cukup untuk preview, download, dan cetak. `jsbarcode` **tidak di-install di v1** (disimpan untuk fase lanjut jika cetak Code 128 diaktifkan).

Environment: **tidak ada env baru**. `VITE_PUBLIC_APP_URL` tidak dipakai karena QR bukan URL.

Konvensi copy UI: sesuai `AGENTS.md`, seluruh teks UI baru (label, tombol, pesan error scanner/upload, toast) wajib berbahasa **Inggris** dan dipusatkan di `src/i18n/en.ts` (diimplementasikan sebagai grup `assetImage`, `qr`, `scanner`, `printLabels`).

---

## 5. Perubahan per File

### 5.1 `src/types/asset.ts`

```ts
export type Asset = {
  // ... field lama
  imagePath: string; // '' kalau belum ada foto
};

// Foto tidak masuk form values / payload form.
export type AssetInput = Omit<
  Asset,
  'id' | 'statusLevel' | 'createdAt' | 'imagePath'
>;
```

### 5.2 `src/contexts/AssetContext.tsx`

- `AssetDbRow` + `fromDb`: tambah `image_path` → `imagePath`.
- `toDb`: **tidak** menulis `image_path` (supaya update form tidak mengosongkan foto).
- Tambah state modal QR global: `qrAsset: Asset | null`, `setQrAsset: (asset: Asset | null) => void` (agar `AssetQrModal` bisa dibuka dari `AddAssetModal`, `AssetRowActions`, dan `AssetDetailPanel` dengan satu mount point di `Layout.tsx`).
- Signature baru (pertahankan `skipLog` yang dipakai CSV import di `Inventory.tsx`):

```ts
export type AssetSaveResult = { asset: Asset; imageWarning?: string };
export type AddAssetOptions = { skipLog?: boolean; imageFile?: File };

addAsset(input: AssetInput, options?: AddAssetOptions): Promise<AssetSaveResult>;
updateAsset(
  id: string,
  input: AssetInput,
  imageChange?: { file?: File; remove?: boolean },
): Promise<AssetSaveResult>;
```

- Update pemanggil CSV import di `src/pages/Inventory.tsx` dari `addAsset(payload, true)` menjadi `addAsset(payload, { skipLog: true })` (serta test yang memanggil `addAsset`).
- Alur `addAsset`:
  1. Insert baris asset (tanpa `image_path`).
  2. Jika ada `options?.imageFile`: `uploadAssetImage(id, file)` lalu `update({ image_path })`.
  3. Kalau upload gagal: **asset tetap tersimpan**, kembalikan `imageWarning` (jangan throw, supaya user tidak menyimpan dobel saat retry).
  4. Update state `assets` + `lastFetchedAt` + `logActivity(ADD_ASSET)` (jika `!options?.skipLog`).
- Alur `updateAsset`:
  1. Upload foto baru (jika ada) → path baru.
  2. Update baris asset + `image_path` (atau `null` jika `remove`).
  3. Hapus file lama best-effort setelah DB update sukses (`invalidateAssetImageCache(oldPath)` + `deleteAssetImage(oldPath)`).
  4. Kalau upload gagal: field lain tetap tersimpan, foto lama dipertahankan, kembalikan `imageWarning`.
- `deleteAsset` / `deleteMultipleAssets` / `deleteAllAssets`:
  - Kumpulkan `imagePath` yang tidak kosong dari `assets` yang akan dihapus sebelum hapus DB.
  - Hapus DB dulu, lalu hapus objek storage best-effort lewat `deleteAssetImages(paths)` (`storage.from('asset-images').remove(batch)` per batch 100 path) + `invalidateAssetImageCache()`.
  - Jangan gagalkan delete DB hanya karena storage error.

### 5.3 `src/lib/assetImage.ts` (baru)

```ts
export const ASSET_IMAGE_BUCKET = 'asset-images';
export const SIGNED_URL_TTL_SECONDS = 60 * 60;

validateImageFile(file: File): string | null;        // pesan error atau null
compressImage(file: File): Promise<File>;            // max 1600px, JPEG 0.82
uploadAssetImage(assetId: string, file: File): Promise<string>; // returns path ({assetId}/{ts}-{rand}.jpg)
deleteAssetImage(path: string): Promise<void>;
deleteAssetImages(paths: string[]): Promise<void>;   // batched remove (100/batch), best-effort
getSignedAssetImageUrl(path: string): Promise<string | null>;
```

Detail:
- Validasi tipe: `image/jpeg`, `image/png`, `image/webp`.
- Batas file sumber: 15 MB; target hasil kompresi < ~1 MB.
- `compressImage` memakai `createImageBitmap` + `<canvas>` + `canvas.toBlob('image/jpeg', 0.82)`. Kalau PNG transparan, latar putih.
- Signed URL cache in-module + fungsi `invalidateAssetImageCache(path?)` saat foto diganti/dihapus.

### 5.4 `src/hooks/useAssetImageUrl.ts` (baru)

```ts
export function useAssetImageUrl(path: string | null | undefined): {
  url: string | null;
  loading: boolean;
  error: string | null;
};
```

- Tidak memanggil apa pun jika `path` kosong.
- Cleanup saat unmount (abaikan hasil async yang sudah tidak relevan).
- Dipakai oleh komponen `AssetPhoto`.

### 5.5 `src/components/AssetPhoto.tsx` (baru)

- Props: `path`, `alt`, `className`, `fallback`.
- Render `<img loading="lazy">` dari signed URL.
- Placeholder ikon `ImageOff` / spinner saat loading / gagal.
- Dipakai di: tabel, kartu mobile, detail panel, scanner result, (opsional) label cetak.

### 5.6 Form Add / Edit

`useEntityForm` hanya menangani `Record<string, string>`, jadi **file tidak dimasukkan ke `AssetFormValues`**. State foto disimpan di level modal.

**`src/components/AssetImageField.tsx` (baru)**
- Drop zone + tombol pilih file.
- Tombol kamera: `<input type="file" accept="image/*" capture="environment" />` untuk HP.
- Preview, Replace, Remove, ukuran file, pesan error validasi.
- Props: `previewUrl`, `pendingFile`, `onSelect`, `onRemove`, `disabled`.

**`src/components/AssetFormFields.tsx`**
- Tambah section ke-4: **"Photo & QR"** setelah "Status & verification".
- Section berisi `AssetImageField` + teks: QR dibuat otomatis dari Asset Number setelah aset disimpan.
- Tambah prop opsional `imageField?: ReactNode` agar Add/Edit bisa menyisipkan state masing-masing.

**`src/components/AddAssetModal.tsx`**
- State: `pendingImage: File | null`, `imagePreviewUrl`.
- Saat submit: `const { asset, imageWarning } = await addAsset(toAssetPayload(values), { imageFile: pendingImage ?? undefined })`.
- Sukses: tutup form, reset foto, panggil `setQrAsset(asset)` untuk membuka `AssetQrModal`.
- Jika `imageWarning`: tampilkan `<Toast />` dengan ikon warning (`AlertTriangle` `text-warning`) — asset tetap tersimpan.
- Cancel / unmount: `URL.revokeObjectURL(imagePreviewUrl)`.

**`src/components/EditAssetModal.tsx`**
- Tampilkan foto lama via `AssetPhoto`.
- State `imageChange: { file?: File; remove?: boolean }` + state `warningNotice: string | null`.
- Saat submit: `const { imageWarning } = await updateAsset(editingAsset.id, toAssetPayload(values), imageChange)`.
- **Penting:** `<Toast />` harus dirender **di luar** guard `if (!editingAsset) return null;` (atau ubah guard agar hanya membungkus `<FormModal />`), karena `setEditingAsset(null)` saat save sukses akan langsung meng-unmount modal jika `Toast` ada di bawah guard. Gunakan ikon warning (`AlertTriangle` `text-warning`) untuk `imageWarning`.

### 5.7 QR Code

**`src/lib/assetQr.ts` (baru)**

```ts
export function getQrValue(asset: Pick<Asset, 'assetNumber'>): string {
  return asset.assetNumber.trim();
}

export async function generateQrDataUrl(value: string, size = 512): Promise<string>;
export async function generateQrSvg(value: string): Promise<string>;
```

- `qrcode.toDataURL(value, { width: size, margin: 1, errorCorrectionLevel: 'M' })`
- `qrcode.toString(value, { type: 'svg', margin: 1 })`
- Nilai QR = `assetNumber` persis. Tidak ada prefix/suffix.
- **QR independen dari foto.** Asset dengan `image_path = NULL` tetap punya QR/barcode dan tetap bisa dicetak/discan; hasil scan hanya menampilkan placeholder foto. Satu-satunya syarat generate QR adalah `assetNumber` terisi (field wajib di form). Jika kosong, tampilkan pesan dan nonaktifkan tombol print/download.

**`src/components/AssetQrCode.tsx` (baru)**
- Render QR sebagai `<img>` dari data URL.
- Props: `value`, `size`, `className`.
- Skeleton saat generate.

**`src/components/AssetQrModal.tsx` (baru)**
- Dirender **satu kali** di `src/components/Layout.tsx` (sejajar dengan `AddAssetModal` dan `EditAssetModal`), dikontrol oleh `qrAsset` & `setQrAsset` dari `AssetContext`.
- Isi: QR besar, Asset Number, deskripsi, subsidiary.
- Tombol:
  - **Download PNG** (`generateQrDataUrl` → `<a download>`)
  - **Copy Asset Number**
  - **Print Label** → buka `/print/labels?ids={asset.id}`
- Dibuka lewat `setQrAsset(asset)` dari:
  - setelah Add Asset sukses (`AddAssetModal`),
  - `AssetRowActions` → "View QR Code",
  - `AssetDetailPanel` → tombol "QR Code".

### 5.8 Cetak Label

**`src/pages/PrintLabels.tsx` (baru)**

- Route: `/print/labels?ids=id1,id2,...`
- Diletakkan **di luar Layout** (tanpa sidebar/header) tetapi tetap di dalam `PrivateRoute`.
- **Loading state di tab baru:** karena dibuka di tab baru, `AssetContext` mulai dari `loading = true` dan `assets = []`. `PrintLabels` wajib menunggu `!loading` sebelum mengecek asset yang tidak ditemukan dan sebelum memicu `window.print()` (tampilkan state loading sementara), agar tidak mencetak halaman kosong.
- v1 UI hanya memanggil dengan satu `id`; route sudah menerima banyak `id` agar batch print mudah ditambahkan.
- Layout label: 70 mm × 50 mm (satu label di tengah A4).
- Isi label:
  - QR ~30 mm
  - **Asset Number** (font mono, bold)
  - Asset Description (maks. 2 baris, truncate)
  - Subsidiary
  - Teks kecil: "Rajaset Asset"
- Opsional (fase lanjut): Code 128 via `jsbarcode` di bawah QR.
- Generate semua QR (`generateQrDataUrl`) → tunggu selesai → `window.print()` sekali.
- CSS print di `src/index.css`:

```css
@media print {
  @page { size: A4; margin: 8mm; }
  .print-label { break-inside: avoid; }
  .no-print { display: none !important; }
  body { background: #fff; }
}
```

- Tombol "Print" manual tetap disediakan kalau auto-print diblokir browser.
- Catatan: `window.open` harus dipicu langsung dari klik user untuk menghindari popup blocker.

### 5.9 Scanner Kamera

**`src/lib/assetScan.ts` (baru)** — pure functions, mudah dites.

```ts
export function normalizeScannedCode(raw: string): string;
export function findAssetsByCode(assets: Asset[], rawCode: string): Asset[];
```

- `normalizeScannedCode`: `trim()`, buang newline/CR, jangan ubah isi lain.
- `findAssetsByCode`:
  1. Exact match `assetNumber === code`.
  2. Fallback case-insensitive (`trim().toUpperCase()`).
  3. Kembalikan **array** karena `assetNumber` belum tentu unik di DB.

**`src/components/AssetScannerModal.tsx` (baru)**

Props:

```ts
interface AssetScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDetails: (asset: Asset) => void;
  onEditAsset: (asset: Asset) => void;
}
```

State machine:

```
idle → starting → scanning → result
                       ├── not-found
                       └── error (permission / no camera / unsupported)
        result → scanning (Scan Again)
        not-found → scanning / manual lookup
```

Implementasi:
- Library: `BrowserMultiFormatReader` dari `@zxing/browser`.
- Format yang dideteksi (konstanta `SCAN_FORMATS`):
  `QR_CODE`, `CODE_128`, `CODE_39`, `CODE_93`, `EAN_13`, `EAN_8`, `UPC_A`, `UPC_E`, `ITF`, `DATA_MATRIX`, `PDF_417`, `AZTEC`.
- Kamera belakang: `decodeFromConstraints({ video: { facingMode: { ideal: 'environment' } } }, videoEl, callback)`.
- `video` wajib `autoPlay`, `muted`, `playsInline`.
- Saat decode berhasil:
  1. `controls.stop()` segera (hentikan scan agar tidak trigger berulang).
  2. `normalizeScannedCode`.
  3. `findAssetsByCode(assets, code)`.
  4. 1 hasil → tampilkan detail; >1 hasil → tampilkan daftar pilihan; 0 → `not-found`.
  5. `navigator.vibrate?.(80)` (opsional).
- Error yang ditangani (copy disimpan di `src/i18n/en.ts`, konsisten berbahasa Inggris):
  - `NotAllowedError` → `"Camera permission denied. Enable camera access in browser settings."`
  - `NotFoundError` → `"No camera found on this device."`
  - `NotReadableError` → `"Camera is currently in use by another application."`
  - `OverconstrainedError` → fallback ke kamera default.
  - `NotFoundException` saat scanning rutin → **abaikan** (bukan error).
- Cleanup:
  - `controls.stop()` saat modal ditutup / unmount.
  - Hentikan semua `MediaStreamTrack`.
- UI:
  - Frame scan + animasi garis (CSS ringan).
  - Tombol **Start Camera / Stop**.
  - Status `aria-live="polite"` untuk hasil.
  - Input manual `"Or enter Asset Number"` sebagai fallback label rusak.
  - Tombol **Scan Again**.
- Result view:
  - `AssetPhoto` (signed URL) + field: Asset Number, Description, Subsidiary, Asset Class, Location, Status, Item Status, Verification, Date Place in Service.
  - Tombol: **Open Full Details**, **Edit Asset**, **Scan Again**.
  - `Open Full Details` menutup scanner lalu memanggil `onOpenDetails(asset)` (Inventory membuka `AssetDetailPanel` yang sudah ada).
- Duplicate `assetNumber`:
  - Tampilkan daftar hasil (deskripsi + subsidiary + lokasi) untuk dipilih user.
- Kasus khusus:
  - Barcode yang terbaca berupa URL/teks lain → tetap coba lookup exact; jika tidak ada, tampilkan pesan `"Unrecognized code: {code}"`.
  - Kode kosong → abaikan.

**Integrasi tombol Scanner**
- `src/components/AssetToolbar.tsx`: tambah prop `onScan?: () => void` dan tombol ikon `ScanLine` dengan label "Scan".
- `src/pages/Inventory.tsx`: state `isScannerOpen`, render `<AssetScannerModal />`, hubungkan `onOpenDetails` ke `setDetailAsset`.
- Mobile memakai `AssetToolbar` yang sama, jadi tombol scan otomatis muncul.

Catatan teknis:
- Kamera browser **wajib HTTPS** (atau `localhost`). Untuk tes di HP via IP LAN (`http://192.168.x.x`), kamera akan diblokir. Solusi: deploy ke Cloudflare, atau tunnel HTTPS (`cloudflared`/`ngrok`).
- Safari iOS membutuhkan gesture user untuk memulai kamera → mulai hanya dari klik tombol.
- `BarcodeDetector` native bisa dipertimbangkan sebagai fast-path, tetapi tidak dipakai di v1 agar perilaku konsisten lintas browser.

### 5.10 Tampilan Inventory

**`src/components/AssetTable.tsx`**
- Tambah kolom `photo` (thumbnail 40×40, `AssetPhoto`, `loading="lazy"`).
- **Penting**: `buildExportRows()` di `src/lib/assetCsv.ts` melakukan `fields[columnId].header` tanpa guard. Tambahkan guard `if (!field) continue;` agar kolom tanpa mapping CSV tidak membuat export crash.
- `ASSET_CSV_FIELDS` tidak perlu entri `photo` setelah guard ditambahkan; foto tidak diekspor ke CSV.

**`src/components/AssetDetailPanel.tsx`**
- Foto besar di bagian atas (aspect ratio tetap, object-cover).
- Tombol "QR Code" di footer / header.

**`src/components/AssetCardList.tsx`**
- Thumbnail kecil di kartu mobile.

**`src/components/AssetRowActions.tsx`**
- Menu item baru "View QR Code" (ikon `QrCode`).
- Tambah prop `onViewQr?`, sesuaikan `MENU_HEIGHT`.

### 5.11 Routing

**`src/App.tsx`**
- Tambah route print di luar Layout:

```tsx
<Route
  path="/print/labels"
  element={<PrivateRoute><PrintLabels /></PrivateRoute>}
/>
```

- Tidak ada route publik baru.
- Scanner berupa modal, bukan route.

---

## 6. Alur End-to-End

### 6.1 Tambah asset + foto
1. User isi form dan pilih foto.
2. Foto divalidasi + dikompres di browser.
3. `addAsset()` insert baris → dapat `id`.
4. Upload ke bucket `asset-images` dengan path `{id}/{ts}-{rand}.jpg` → update `image_path`.
5. Modal tutup, `AssetQrModal` terbuka (QR = `assetNumber`). *Implementasi: hanya jika tidak ada `imageWarning` — kalau foto gagal, warning yang ditampilkan lebih dulu (§13.4).*
6. User bisa langsung download PNG / print label.

### 6.2 Edit asset
1. Ganti atau hapus foto.
2. Upload foto baru → update `image_path` → hapus file lama.
3. Jika upload gagal: field lain tetap tersimpan, foto lama dipertahankan, muncul warning.

### 6.3 Hapus asset
1. Kumpulkan `imagePath` non-empty dari asset yang akan dihapus.
2. Hapus baris DB.
3. Best-effort hapus objek storage lewat `storage.from('asset-images').remove(paths)` (batched 100 path untuk bulk/deleteAll).
4. Jika storage gagal, data tetap terhapus; file yatim bisa dibersihkan manual.

### 6.4 Scan
1. User klik **Scan** di toolbar Inventory.
2. Klik **Start Camera** → izin kamera.
3. Arahkan ke QR/barcode.
4. Terbaca → kamera berhenti → lookup `assetNumber`.
5. Detail aset + foto tampil di modal.
6. **Open Full Details** membuka panel detail yang sudah ada.

### 6.5 Cetak
1. Buka QR dari detail/row action/setelah add.
2. Klik **Print Label**.
3. Route `/print/labels?ids=…` terbuka di tab baru.
4. QR dirender, lalu `window.print()`.
5. User pilih printer / Save as PDF.

---

## 7. Keamanan

- Bucket **private**: tidak ada akses tanpa signed URL.
- Policy select hanya untuk `authenticated`; anon tidak bisa membaca file.
- Signed URL berumur 1 jam dan hanya dibuat untuk user yang login.
- Nama file acak; path tidak bisa ditebak dari `assetNumber`.
- MIME allowlist di bucket + validasi client (defense in depth).
- Ukuran file dibatasi 10 MB di bucket; client mengecilkan sebelum upload.
- QR hanya berisi `assetNumber`, bukan data finansial atau URL bertoken.
- Tidak membuka RPC anon / halaman publik.
- `image_path` tidak diterima dari input user; selalu dihasilkan oleh flow `uploadAssetImage`.

---

## 8. Edge Cases & Risiko

| Kasus | Penanganan |
|---|---|
| `assetNumber` duplikat | Scanner menampilkan daftar pilihan, bukan langsung memilih satu |
| QR berisi spasi/newline | `normalizeScannedCode` trim + buang CR/LF |
| Barcode terbaca tapi bukan assetNumber | Pesan `"Unrecognized code: {code}"` + input manual |
| Kamera ditolak / tidak ada | Pesan error spesifik + tombol coba lagi |
| HTTP non-localhost | Kamera diblokir browser; dokumentasikan kebutuhan HTTPS |
| Foto HEIC dari iPhone | Umumnya dikonversi browser saat capture; jika gagal, tampilkan pesan agar pilih JPEG/PNG |
| Upload foto gagal saat Add | Asset tetap tersimpan + warning; user bisa upload lewat Edit |
| Upload foto gagal saat Edit | Field lain tetap tersimpan, foto lama dipertahankan |
| Signed URL kedaluwarsa | Cache refresh otomatis; jika `403`, minta ulang URL |
| Asset dihapus tapi file tersisa | Cleanup best-effort; sediakan catatan untuk pembersihan terjadwal |
| Kolom foto bikin CSV export crash | Tambahkan guard `if (!field) continue` di `buildExportRows` |
| Label description panjang | Truncate 2 baris + `title` / teks kecil |
| Popup print diblokir | `window.open` dipanggil langsung dari klik user; sediakan tombol print manual |
| Scan berulang saat kamera masih hidup | `controls.stop()` segera setelah decode pertama |
| Modal scanner ditutup saat kamera hidup | Cleanup di effect `isOpen` / unmount |

---

## 9. Testing

### Unit test (✅ selesai)

- `src/lib/assetScan.test.ts` — normalisasi kode (spasi, newline), exact match, case-insensitive, tidak ketemu, duplikat, partial code. ✅
- `src/lib/assetImage.test.ts` — validasi tipe/ukuran file, fallback `compressImage`, format path upload, signed URL + cache/invalidasi, batch delete 100, swallows storage error. ✅
- `src/lib/assetQr.test.ts` — `getQrValue` mengembalikan `assetNumber` persis, generator SVG & PNG data URL. ✅
- Fixture `Asset` di test terdampak sudah ditambah `imagePath` (`AssetContext` tidak berubah kontrak internalnya); `Inventory.test.tsx` diperbarui ke `addAsset(payload, { skipLog: true })`; test lain yang memakai `Asset` (`useAssetFilters`, `assetForm`, `depreciation`, `maintenanceForm`, Dashboard, Inventory, Reports, modal Add/Edit) ikut diperbarui.
- `src/pages/Inventory.export.test.tsx` + golden fixture CSV **lulus tanpa perubahan kolom** (kolom `photo` di-skip oleh guard).

Hasil akhir: `45` file test / `649` test lulus; `npm run lint` 0 error (10 warning `react-refresh/only-export-components` yang sudah ada sebelumnya); `npm run build` sukses.

### Manual QA (⏳ belum dijalankan — butuh migration ter-apply + device/HTTPS)

Fokus manual test adalah hal yang tidak bisa ditutup otomatis: kamera, print, gambar nyata, dan storage. Centang setiap poin setelah diverifikasi.

#### A. Persiapan

- [ ] Jalankan migration: `supabase db push` (`20261211000000_add_asset_images.sql`).
- [ ] Cek Supabase: kolom `assets.image_path` ada, bucket `asset-images` ada & **private**, 4 policy storage muncul (`read`/`insert`/`update`/`delete` untuk `authenticated`).
- [ ] `npm run dev`, login dengan akun yang ada.
- [ ] Untuk tes kamera di HP: akses lewat **HTTPS** (deploy/tunnel). `http://192.168.x.x` akan diblokir browser.

#### B. Foto aset

- [ ] **Add + foto**: tambah aset dengan foto → aset tersimpan, `AssetQrModal` terbuka, thumbnail muncul di tabel, kartu mobile, dan detail panel.
- [ ] **Foto besar**: upload foto > 5 MB (mis. hasil kamera) → berhasil, objek di bucket jauh lebih kecil (kompresi target < ~1 MB) dan tetap tajam.
- [ ] **Format salah**: upload `.pdf`/`.gif` → ditolak dengan pesan validasi, isian form tidak hilang.
- [ ] **File > 15 MB** → ditolak dengan pesan "larger than 15 MB".
- [ ] **Replace foto** (Edit) → foto baru tampil, objek lama **hilang** dari bucket.
- [ ] **Remove foto** (Edit) → muncul hint "will be removed when you save"; setelah save jadi placeholder dan objek hilang dari bucket.
- [ ] **Upload gagal saat Add**: DevTools → Network → Offline saat submit → aset tetap tersimpan, toast warning muncul, foto tidak ada.
- [ ] **Upload gagal saat Edit**: offline saat ganti foto → field lain tersimpan, foto lama tetap ada.
- [ ] **Delete 1 aset** yang punya foto → baris hilang, objek hilang dari bucket.
- [ ] **Bulk delete / Delete all** → semua objek foto ikut terhapus (folder `{assetId}/` kosong/hilang).
- [ ] **Cancel edit** setelah memilih file → tidak ada perubahan; buka lagi state bersih.

#### C. QR code

- [ ] Buka QR dari **3 jalur**: otomatis setelah Add, row action "View QR Code", dan tombol QR di detail panel.
- [ ] Scan QR hasil download pakai HP → teks terbaca **persis `assetNumber`** (tanpa prefix/URL).
- [ ] **Download PNG** → file terunduh dan QR tajam.
- [ ] **Copy Asset Number** → clipboard terisi, label berubah jadi "copied".
- [ ] Aset **tanpa foto** → QR tetap tampil dan bisa dicetak (ada hint no photo).
- [ ] Tutup modal → tidak ada error di console.

#### D. Cetak label

- [ ] Klik **Print Label** → tab baru `/print/labels?ids=…` terbuka (tidak diblokir popup), dialog print muncul otomatis.
- [ ] Label 70×50 mm di A4: QR ~30 mm, asset number, deskripsi max 2 baris, subsidiary, teks "Rajaset Asset" — **tidak terpotong**.
- [ ] Tes di **Chrome** dan **Edge**, opsi A4 + skala default; coba juga "Save as PDF".
- [ ] Tombol **Print** manual berfungsi kalau auto-print diblokir browser.
- [ ] Tutup tab print → aplikasi tetap normal.

#### E. Scanner kamera

- [ ] Klik **Scan** di toolbar (desktop & mobile) → modal terbuka; **Start Camera** → izin muncul, preview jalan.
- [ ] Scan QR buatan sendiri → kamera **berhenti**, hasil muncul dengan foto + field aset.
- [ ] Scan **Code 128** dan **EAN-13** (generate dari barcode generator) → terbaca.
- [ ] **Open Full Details** → modal tertutup, `AssetDetailPanel` terbuka. **Edit Asset** → form edit terbuka.
- [ ] **Izin kamera ditolak** → pesan "Camera permission denied…", bukan crash.
- [ ] **Tanpa kamera** (laptop tanpa webcam) → pesan "No camera found".
- [ ] **Kode tidak dikenal** (mis. QR berisi URL) → pesan "No asset found"/"Unrecognized code"; input manual tetap bisa dipakai.
- [ ] **Nomor duplikat**: buat 2 aset dengan `assetNumber` sama, scan → muncul daftar pilihan, bukan aset acak.
- [ ] **Manual input** nomor aset → hasil muncul; input kosong → diabaikan.
- [ ] Tutup modal / **Stop** → indikator kamera device mati (lampu kamera tidak menyala).
- [ ] **Scan Again** setelah hasil → berfungsi normal.

#### F. Mobile

- [ ] Android Chrome: pilih foto dari galeri, **Take Photo** (`capture`) membuka kamera, scanner jalan.
- [ ] iOS Safari (HTTPS): sama; cek foto HEIC dari iPhone — jika gagal didekode, aset tetap bisa disimpan tanpa foto.
- [ ] Layout tabel/kartu/detail tetap rapi dengan thumbnail.

#### G. Regresi fitur lama

- [ ] CSV **export** Inventory (semua kolom & kolom terpilih) → tidak error, **tidak ada kolom foto** di CSV.
- [ ] CSV **import** → berhasil, dan `activity_logs` mencatat 1 log import agregat (bukan per baris).
- [ ] Toggle visibilitas kolom: kolom "Photo" bisa disembunyikan/ditampilkan.
- [ ] Sort/pagination/filter Inventory tetap jalan.
- [ ] Reclassification ↔ Asset verification sync tetap jalan (ubah verification di Inventory, cek halaman Reclassification setelah reload).
- [ ] Dashboard tetap menampilkan KPI & "last updated".
- [ ] Activity log mencatat ADD/UPDATE/DELETE asset seperti biasa.

#### H. Edge case

- [ ] Biarkan tab terbuka **> 1 jam** dengan foto tampil, lalu buka detail lain → foto tetap muncul (retry signed URL otomatis).
- [ ] Dua user/browser: user A ganti foto, user B reload → foto baru tampil.
- [ ] Console browser bersih: tidak ada error/warning baru dari Supabase Storage atau `@zxing/browser`.

#### I. Bukti di Supabase

- [ ] `assets.image_path` terisi format `{uuid}/{timestamp}-{random}.jpg` (tanpa prefix `asset-images/`).
- [ ] Objek di bucket benar-benar **hilang** setelah replace/remove/delete (bukan hanya tidak tampil).
- [ ] Signed URL tidak bisa diakses publik: buka URL-nya di incognito setelah logout → 403/expired.

Catatan: unit test sudah menutup validasi/kompresi, normalisasi kode scan, lookup duplikat/case-insensitive, dan generator QR — tidak perlu diulang manual.

---

## 10. Rencana Bertahap

| Fase | Deliverable | Estimasi | Status |
|---|---|---|---|
| 1 | Migration `image_path` + bucket private + policy; update `types/asset.ts`, `AssetContext` | 0.5–1 hari | ✅ Selesai (migration belum di-apply) |
| 2 | `assetImage.ts`, `useAssetImageUrl`, `AssetPhoto`, `AssetImageField`; integrasi Add/Edit | 1.5 hari | ✅ Selesai |
| 3 | `assetQr.ts`, `AssetQrCode`, `AssetQrModal`; tombol QR di detail/row action | 1 hari | ✅ Selesai |
| 4 | `PrintLabels.tsx` + print CSS + alur print satu label | 0.5–1 hari | ✅ Selesai |
| 5 | `assetScan.ts` + `AssetScannerModal` (QR + barcode) + integrasi toolbar Inventory | 1.5–2 hari | ✅ Selesai |
| 6 | Thumbnail tabel/kartu/detail, guard CSV, cleanup storage | 0.5 hari | ✅ Selesai |
| 7 | Unit test + QA lintas device + perbaikan | 0.5–1 hari | ✅ Unit test selesai · ⏳ QA device belum |

Total realistis: **6–8 hari kerja**.

---

## 11. Acceptance Criteria

Kode & test otomatis sudah memenuhi semua poin di bawah; verifikasi device/visual tercatat terpisah di §13.

- [x] Foto asset tersimpan di bucket **private** dan hanya bisa diakses via signed URL.
- [x] Add asset bisa menyertakan foto; foto langsung tampil setelah simpan.
- [x] Edit asset bisa replace/remove foto; file lama terhapus.
- [x] Delete asset membersihkan file storage (best-effort).
- [x] QR berisi **teks `assetNumber` apa adanya**.
- [x] QR/barcode tetap dibuat dan bisa dicetak untuk asset yang belum punya foto.
- [x] QR bisa di-download sebagai PNG dan dicetak sebagai label A4.
- [x] Modal scanner bisa membuka kamera, membaca QR **dan** barcode.
- [x] Hasil scan otomatis menampilkan detail aset + foto (signed URL).
- [x] Kode tidak dikenal, duplikat, izin kamera ditolak, dan kamera tidak tersedia ditangani dengan pesan jelas.
- [x] Kamera berhenti saat hasil ditemukan dan saat modal ditutup.
- [x] CSV export tetap berjalan setelah kolom foto ditambahkan.
- [x] `npm run lint` dan `npm run test` lulus.

---

## 12. Di Luar Scope v1

- Batch print A4 untuk banyak asset sekaligus (route sudah mendukung `ids` banyak; UI menyusul).
- Halaman scan publik tanpa login.
- QR berisi URL.
- Foto pada label cetak.
- OCR / scan nomor aset dari foto.
- Sinkronisasi realtime foto antar user.
- Pembersihan file yatim terjadwal (bisa dibuat Edge Function / cron terpisah).

---

## 13. Status Implementasi (2026-12-11)

### 13.1 Verifikasi otomatis

| Perintah | Hasil |
|---|---|
| `npm run lint` | ✅ 0 error (10 warning lama `react-refresh/only-export-components` di context/table, bukan dari fitur ini) |
| `npm run test` | ✅ 45 file / 649 test lulus |
| `npm run build` | ✅ sukses (warning `chunk > 500 kB` sudah ada sebelumnya) |

### 13.2 File yang dibuat

| File | Isi |
|---|---|
| `supabase/migrations/20261211000000_add_asset_images.sql` | `assets.image_path` + bucket private `asset-images` + 4 storage policy (§3) |
| `src/lib/assetImage.ts` | `validateImageFile`, `compressImage`, `uploadAssetImage`, `deleteAssetImage(s)`, `getSignedAssetImageUrl`, `invalidateAssetImageCache` |
| `src/lib/assetQr.ts` | `getQrValue` (raw `assetNumber`), `generateQrDataUrl`, `generateQrSvg` |
| `src/lib/assetScan.ts` | `normalizeScannedCode`, `findAssetsByCode` |
| `src/hooks/useAssetImageUrl.ts` | Signed URL + `refresh()` untuk re-sign |
| `src/components/AssetPhoto.tsx` | `<img loading="lazy">` + placeholder/spinner + retry sekali saat error |
| `src/components/AssetImageField.tsx` | Pilih file, kamera (`capture="environment"`), drag-drop, preview + ukuran, replace/remove |
| `src/components/AssetQrCode.tsx` | QR `<img>` dari data URL + skeleton/error |
| `src/components/AssetQrModal.tsx` | Preview QR, Copy, Download PNG, Print Label (dipasang sekali di `Layout`) |
| `src/components/AssetScannerModal.tsx` | Kamera QR/barcode `@zxing/browser` + input manual |
| `src/pages/PrintLabels.tsx` | Label 70×50 mm, auto `window.print()` setelah QR siap |
| `src/lib/assetImage.test.ts`, `assetQr.test.ts`, `assetScan.test.ts` | Unit test (§9) |

### 13.3 File yang diubah

- `src/types/asset.ts` — `Asset.imagePath: string`; `AssetInput` mengecualikan `imagePath`.
- `src/contexts/AssetContext.tsx` — mapping `image_path`, `AssetSaveResult`/`AddAssetOptions`/`AssetImageChange`, upload+DB update, cleanup storage, state `qrAsset`.
- `src/components/AssetFormFields.tsx` — section ke-4 "Photo & QR" + prop `imageField`.
- `src/components/AddAssetModal.tsx` / `EditAssetModal.tsx` — state foto per modal, `imageWarning` via `Toast`.
- `src/components/AssetTable.tsx` / `AssetCardList.tsx` / `AssetDetailPanel.tsx` / `AssetRowActions.tsx` / `AssetToolbar.tsx` — kolom `photo`, thumbnail, tombol QR, tombol Scan.
- `src/pages/Inventory.tsx` — `handleViewQr`, `isScannerOpen`, `addAsset(payload, { skipLog: true })`.
- `src/App.tsx` — route `/print/labels`; `src/index.css` — aturan `@media print`; `src/i18n/en.ts` — copy `assetImage`/`qr`/`scanner`/`printLabels`.
- `src/lib/assetCsv.ts` — guard `if (!field) continue;` di `buildExportRows()`.
- `AGENTS.md` — struktur file, schema, route, pattern, roadmap.

### 13.4 Deviasi kecil dari rencana

1. **QR modal tidak dibuka saat ada `imageWarning`.** Rencana §6.1 langkah 5 selalu membuka QR setelah Add sukses. Karena `Toast` dan `Modal` sama-sama `z-50`, QR modal menutupi warning yang justru perlu dibaca user. Sekarang QR hanya terbuka pada save bersih; kalau foto gagal, asset tetap tersimpan + warning tampil.
2. **Kolom foto tidak sticky.** `photo` ada di urutan pertama `ASSET_COLUMNS` (paling kiri setelah kolom identitas), tetapi `IDENTITY_COLUMN_IDS` tetap `assetNumber` + `assetDescription` agar perilaku scroll horizontal tidak berubah.
3. **Retry signed URL.** `useAssetImageUrl` menambah `refresh()` dan `AssetPhoto` memanggilnya sekali saat `<img>` gagal — menangani signed URL yang kedaluwarsa saat tab dibuka > 1 jam (edge case §8).
4. **Indikator remove.** Saat user menekan Remove di Edit, muncul teks "The photo will be removed when you save." supaya status pending tidak ambigu (foto lama masih tampil sampai disimpan).
5. **Label & copy scanner** memakai `src/i18n/en.ts`; beberapa label kolom (`Asset Class`, `Location`, dst.) tetap string lokal seperti komponen lain di repo.
6. **`compressImage` fallback.** Kalau `createImageBitmap` tidak tersedia atau file tidak bisa didekode (mis. HEIC di desktop), file asli di-upload apa adanya (server tetap menolak mime di luar allowlist).
7. **Deteksi insecure context.** `getUserMedia` (dan `navigator.clipboard`) tidak ada di origin HTTP non-localhost. `AssetScannerModal` sekarang menampilkan pesan khusus "Camera scanning needs HTTPS…" (`scanner.insecureContext`) alih-alih error generik, dan tombol **Copy Asset Number** punya fallback `document.execCommand('copy')` sehingga tetap berfungsi saat diakses lewat `http://<LAN-IP>:3000`.

### 13.5 Langkah deploy & sisa QA

1. Review migration lalu jalankan `supabase db push` (belum dijalankan; sesuai §3.3).
2. Jalankan checklist **Manual QA §9 (A–I)**: persiapan → foto → QR → cetak → scanner → mobile → regresi → edge case → bukti di Supabase. Kamera butuh HTTPS/localhost; print di Chrome & Edge; Android Chrome + iOS Safari.
3. Kalau QA kamera menemukan masalah `facingMode` di device tertentu, fallback `{ video: true }` sudah tersedia di `AssetScannerModal` (dipicu `OverconstrainedError`).

### 13.6 Batasan yang masih berlaku

- Semua policy storage memberi akses penuh ke bucket `asset-images` untuk role `authenticated` (belum per-user/per-role), sesuai rencana §7.
- File yatim (upload sukses tapi DB gagal di tengah, atau delete storage gagal) belum dibersihkan otomatis; perlu cron/Edge Function terpisah (§12).
- Scanner tidak memakai `BarcodeDetector` native; semua decode lewat `@zxing/browser` agar perilaku konsisten lintas browser.
