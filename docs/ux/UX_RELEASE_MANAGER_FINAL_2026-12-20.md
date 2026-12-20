# UX Release Manager — Dokumen Final Verifikasi, Prioritisasi P0, DoD & Rencana Eksekusi

**Tanggal:** 20 Desember 2026
**Repositori:** koenbroto25/PKE-Export-Platform (branch `main`)
**HEAD yang diverifikasi langsung:** `cad9fd35f922a1b25b25505717503feb82b4f5f3` (2026-12-20 04:41 UTC)
**CI exact-HEAD terbaru:** Unit Tests #6248 = SUCCESS, Dependency Audit Evidence #4589 = SUCCESS (keduanya pada commit `cad9fd35`)
**Dokumen sumber yang diaudit:**
1. `docs/ux/UX-REVISION_EXECUTION_AUDIT_2026-12-17.md` (diperbarui berkala s.d. 18 Des 2026)
2. `docs/UX/UX-02_ROLE_ROUTE_MATRIX_SOURCE_2026-12-17.md` (s.d. bagian 12, 18 Des 2026)
3. `docs/UX/Role_Dashboard_Coverage_Export_Crosscheck_OpenSource_FieldReadiness.md` (s.d. bagian 21, 18 Des 2026)
4. `docs/UX/UX-04A_Field_Mobile_Offline_Implementation_Checkpoint.md` (koreksi 17 Des 2026)
5. Catatan status P0 terbaru pada `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md` (ditambahkan commit `cad9fd35`, 20 Des 2026)

**Status rilis UX: PARTIAL / NOT RELEASE-READY.** Judul ini tidak berubah. CI hijau pada HEAD terbaru adalah syarat minimal, bukan bukti penerimaan.

---

## 1. Ringkasan Eksekutif

Verifikasi ulang dilakukan langsung terhadap sumber kode pada HEAD `cad9fd35` (bukan hanya mengutip dokumen), dikombinasikan dengan jejak CI exact-HEAD. Temuan utama:

1. **Klaim statis pada Coverage Snapshot umumnya AKURAT dan terverifikasi di sumber** (47 route deklarasi, 26 entri navigasi, 40 role kanonik, matrix visibility 40×31). Namun **semua baris bersifat bukti sumber+CI**, dan setiap baris yang menyatakan "runtime/acceptance open" memang **belum memiliki bukti penerimaan manual sama sekali**.
2. **Risiko R-1 terkonfirmasi di kode:** IndexedDB draft Field Capture **tidak terenkripsi**, dan `signOut()` **tidak menghapus** draft/cache lokal secara otomatis. Terdapat tombol penghapusan manual (perkembangan yang belum tercatat di dokumen audit), tetapi penghapusan tetap manual, di-beli-konfirmasi, dan tidak terikat siklus logout.
3. **Risiko R-2 diperbarui secara materi (temuan baru):** skenario negatif lintas-Project/partner yang diklaim pada tambahan 18 Des 2026 (`src/integration/acceptance-api-smoke.test.ts` dengan gerbang `confirm_acceptance_database=true`) **TIDAK ADA di sumber saat ini**, dan workflow `PKE Isolated Database Acceptance` **TIDAK ADA** di `.github/workflows/` (hanya ada 3 workflow: unit-tests, dependency-audit, build-neon-auth-webhook). Yang benar-benar dieksekusi CI saat ini hanyalah **probe RLS generik** (`src/test-db/local-postgres.acceptance.test.ts`) pada PostgreSQL sekali pakai — bukan pengujian objek bisnis lintas Project. Klaim "test ditulis tetapi belum dieksekusi" kini harus dilaporkan lebih keras: **test tersebut tidak dapat direproduksi di HEAD saat ini** (hilang atau tidak pernah digabung), sehingga gerbangnya **tidak dapat dieksekusi apa pun bentuknya** sampai dipulihkan/dibuat ulang.
4. **Risiko R-3 terkonfirmasi:** matrix role×route hanya mencakup **visibility** (`hasPageAccess`/`visiblePageKeys`, test `phase-s`). Tidak ditemukan matrix **aksi-level** (approve/reject/post/reverse/export/upload/delete) terhadap endpoint aktual di suite UX.
5. **Temuan tambahan R-4 (baru):** tiga berkas uji `.js` usang masih **ikut dieksekusi** oleh suite CI (`foundation.test.js` duplikat identik dari `.ts`; `revision33.test.js` dan `runtime-security.test.js` versi lama yang lebih kecil dari pasangan `.ts`-nya). Total 14 berkas `.js` sisa di `src/`. Ini melemahkan integritas klaim "suite hijau = perilaku mutakhir".
6. Dokumen audit 17 Des sendiri sudah benar memisahkan bukti otomatis dari penerimaan manusia; disposition "PARTIAL / NOT RELEASE-READY" **didukung penuh** oleh verifikasi ini. Jangan menaikkan status berdasarkan jumlah CI hijau.

---

## 2. Metode Verifikasi dan Batas

- **Terverifikasi langsung di sumber pada HEAD `cad9fd35`** (grep/pembacaan berkas): klaim struktural (jumlah route/nav/role), keberadaan test matrix, isi `FieldCapturePage.tsx`, `field-offline-queue.ts`, `signOut()` di `App.tsx`, isi `.github/workflows/`, isi `src/test-db/`, pasangan `.js`/`.ts` duplikat, config vitest.
- **Dikutip dari dokumen + jejak CI publik** (tidak diulang dalam sesi ini): histori run CI sebelum #6248, penerimaan browser loopback Manual Trial, round-trip storage PUT/HEAD/GET. Jejak CI diambil dari API publik Actions untuk run terbaru.
- **Tidak dilakukan:** uji perangkat fisik, uji RLS live pada Neon, login Neon Auth nyata, deployment, mutasi database. Semua batasan proyek dipatuhi (hanya `main`, tanpa deploy Vercel, tanpa mutasi Production).
- Setiap baris penilaian di bawah diberi label jenis bukti: **[S+CI]** = bukti sumber + CI otomatis; **[MAN]** = penerimaan manual/perangkat/peran nyata; **[NONE]** = belum ada bukti penerimaan.

---

## 3. Verifikasi Coverage Snapshot (baris demi baris)

Sumber: tabel "Coverage snapshot" pada `docs/ux/UX-REVISION_EXECUTION_AUDIT_2026-12-17.md`.

| Baris klaim | Verifikasi di HEAD `cad9fd35` | Jenis bukti tersedia | Kecukupan bukti | Risiko jika dirilis tanpa bukti tambahan |
|---|---|---|---|---|
| App routes: 47 route declarations | Terverifikasi: hitungan `<Route` pada `frontend/src/App.tsx` = 47; inventory dipin oleh `src/ux/phase-s-role-route-matrix.test.ts` | [S+CI] | Cukup untuk inventaris; bukan bukti runtime | Rendah |
| Top-level navigation: 26 entri | Terverifikasi: 26 entri ber-key pada blok definisi nav `App.tsx`; difilter `visiblePageKeys` | [S+CI] | Cukup untuk struktur; bukan bukti per-peran runtime | Rendah |
| Role dashboard catalog: 40 role metadata | Terverifikasi: `expect(CANONICAL_ROLE_TEMPLATES).toHaveLength(40)` di test Phase S | [S+CI] | Cukup untuk katalog statis | Rendah |
| Role dashboard destinations (23 tujuan shortcut dicek) | Test Phase S memetakan tujuan role metadata ke peta route/halaman | [S+CI] | Static link mapping; bukan UAT per peran | Sedang |
| Permission boundary (RoleGuard, hasPageAccess, visiblePageKeys) | Ada di sumber; matrix runtime ekshaustif memang terbuka (dokumen jujur) | [S+CI] untuk visibility; **[NONE]** untuk runtime ekshaustif & aksi | Tidak cukup untuk klaim otorisasi; lihat R-3 | **Tinggi** |
| Shared UX foundation (komponen status) | Komponen ada dan dipakai lintas halaman; konsistensi adopsi masih parsial | [S+CI]; [NONE] untuk audit adopsi penuh | Cukup sebagian; perlu audit konsistensi | Sedang |
| Responsive shell (breakpoint 1180–560 px) | CSS ada; penerimaan browser otomatis (Manual Trial) lulus utk 6 permukaan × 6 lebar pada synthetic persona | [S+CI] + otomatis-browser; **[NONE]** perangkat fisik nyata | Otomatis ≠ perangkat; lihat G2 | Sedang |
| Keyboard focus | Fokus terlihat + reduced-motion dipin kontrak Phase N; pemeriksaan keyboard otomatis di browser acceptance | [S+CI] + otomatis-browser; **[NONE]** tinjauan manusia screen-reader | Tidak cukup untuk klaim aksesibilitas; lihat G3 | **Sedang–Tinggi** |

**Kesimpulan snapshot:** tidak ada baris yang klaimnya melebihi bukti. Polanya konsisten: struktur statis kuat, **bukti penerimaan manual = nol untuk semua baris**. Risiko agregat snapshot: SEDANG, dan naik menjadi TINGGI pada baris permission boundary jika dibaca seolah-olah "tercover".

---

## 4. Verifikasi UX Phase Disposition (UX-00 s.d. UX-07)

| Fase | Klaim status sumber | Bukti | Kecukupan | Risiko | Gate yang belum ada bukti [MAN] |
|---|---|---|---|---|---|
| UX-00 inventaris & audit navigasi | Statik selesai | Phase S test pin 40 role × 31 route; browser direct-route negatif terpilih lulus (synthetic) | [S+CI] utk statik; [NONE] utk live persona | Sedang | UAT persona nyata per route; revoked/expired; multi-role |
| UX-01 design system & shell | Implemented | Kontrak Phase N; browser otomatis (fokus, reduced-motion, drawer) | [S+CI]; [NONE] manusia | Sedang | Keyboard penuh, screen-reader, kontras penuh, 320 px semua modul |
| UX-02 Admin Control Center / People & Work | Implemented + perbaikan truthful states | Kontrak Phase L; browser otomatis lintas lebar | [S+CI]; [NONE] agregasi otoritatif E2E | Sedang | Validasi sumber data Admin nyata; permission Admin vs Project Admin di API |
| UX-03 PM Control Tower / Project 360 | Implemented | Browser otomatis (drawer lifecycle diperiksa eksplisit) | [S+CI]; [NONE] sumber otoritatif produksi/QA/lab/port | **Tinggi** | Schedule health tanpa baseline bertanggal; cross-role journey PM nyata |
| UX-04 workspaces operasional | Implemented (route ada) | Route + kontrak; Field Capture sync/review implemented | [S+CI]; **[NONE] perangkat/offline** | **Tinggi** | G6: device, offline restart, jaringan lemah, retensi cache |
| UX-05 Compliance/Finance/Accounting | Implemented + kontrak permission | Kontrak unit; maker-checker di kode | [S+CI]; [NONE] matrix aksi & expiry journey | **Tinggi** | approve/reject/post/reverse per peran vs endpoint; P07 boundary |
| UX-06 partner portals | Implemented + boundary grant | Browser direct-route negatif terpilih (Buyer/Supplier/Funder ditolak di port/maritime) | [S+CI] utk kasus terpilih; **[NONE]** IDOR menyeluruh | **Tinggi** | Negatif lintas partner, deep-link notifikasi/task, direct object-ID |
| UX-07 reporting & intelligence | Implemented | Kontrak; cross-check engine = advisory core only (disposal jujur) | [S+CI]; [NONE] provenance per KPI | Sedang | Sumber, cut-off, freshness terverifikasi per KPI |

**Catatan integritas dokumentasi:** dokumen 18 Des mengklaim file `src/integration/acceptance-api-smoke.test.ts` berisi skenario negatif lintas-Project + isolasi penerima notifikasi, menunggu workflow `PKE Isolated Database Acceptance` (`confirm_acceptance_database=true`). Pada HEAD `cad9fd35`: **file tidak ada**, **string `confirm_acceptance_database` tidak ada di sumber**, dan **workflow tersebut tidak ada** (hanya 3 berkas di `.github/workflows/`). Yang dieksekusi CI (`npm run test:integration` → `scripts/test-db/run-integration.mjs` Rev 4) hanya menjalankan `src/test-db/local-postgres.acceptance.test.ts` — probe generik (fixture `users`, resolver identitas, probe RLS forced, JWT via `/api/v1`, commit/rollback). Master plan (commit `cad9fd35`) juga mengonfirmasi: test tsb **belum diperluas ke golden workflow Admin/PM** dan tabel bisnis belum berasal dari schema clean-install tersertifikasi. Konsekuensi: klaim "ditulis, menunggu dispatch" harus direklasifikasi menjadi **"tidak dapat direproduksi di HEAD; gerbang kosong"** — lihat R-2.

---

## 5. Tiga Risiko Tertinggi (diverifikasi di kode) + Temuan Tambahan

### R-1 — KRITIS: Bukti lapangan tidak terenkripsi dan tidak dibersihkan saat logout (perangkat bersama)

**Bukti langsung di HEAD `cad9fd35`:**
- `src/components/field/field-offline-queue.ts` baris 33: `crypto.subtle` **hanya** dipakai untuk `digest("SHA-256", …)` (checksum bukti). **Tidak ada enkripsi** draft, catatan, koordinat GPS, maupun Blob foto (JPG/PNG/WebP s.d. 15 MB per berkas) yang disimpan di IndexedDB.
- `frontend/src/App.tsx` baris 247–250: `signOut()` hanya `await authClient.signOut()` lalu `navigate('/login')`. **Tidak ada pemanggilan `deleteFieldLocalDataForPrincipal` atau pembersihan IndexedDB.**
- `frontend/src/FieldCapturePage.tsx` baris 217: tersedia tombol manual "Hapus data lokal (draft + cache)" dan "Hapus semua data lokal akun" (`deleteFieldLocalDataForPrincipal`) — ini **perbaikan positif yang belum tercatat** di dokumen audit — tetapi sifatnya opsional, per-konfirmasi, dan tidak terikat logout/akun-switch.
- Cache assignment offline (`ASSIGNMENT_STORE`) juga plaintext dan bertahan lintas sesi.

**Dampak:** pada perangkat bersama (sangat umum di lapangan PKS/port), catatan operasional, foto bukti, koordinat GPS, dan daftar tugas milik pengguna sebelumnya tetap terbaca oleh pengguna berikutnya setelah logout. Ini kebocoran bukti/busi, dan berpotensi melanggar kebijakan retensi yang belum ditetapkan.

**Mitigasi cepat yang disarankan (prilaku, bukan enkripsi penuh):**
1. Panggil `deleteFieldLocalDataForPrincipal(activeUserId)` (atau setidaknya hapus `ASSIGNMENT_STORE` + draft berstatus `synced`/`failed`/`conflict`) di alur `signOut()`; **jangan** hapus draft `queued` yang belum tersinkron tanpa kebijakan owner (risiko kehilangan bukti lapangan).
2. Enkripsi at-rest per-principal: kunci dihasilkan dari kredensial sesi (disimpan di sessionStorage, bukan localStorage), terapkan pada Blob dan metadata; dokumentasikan batasnya (kunci hilang saat tab ditutup → draft tak terbaca lagi, harus tercantum di kebijakan retensi).
3. Sambil menunggu: peringatan eksplisit di UI perangkat bersama + kandidat mitigasi teknis di P1 (Sprint 01D kebijakan retensi).

**Status:** belum ada kebijakan owner untuk retensi/kehilangan data → bloker keputusan (lihat bagian 8, OQ-3).

### R-2 — KRITIS: Negatif API/RLS lintas-Project/partner tidak pernah dieksekusi; skenario yang diklaim tidak ada di HEAD; gerbang `confirm_acceptance_database` tidak dapat dieksekusi

**Bukti:**
- `.github/workflows/` hanya berisi `unit-tests.yml`, `dependency-audit.yml`, `build-neon-auth-webhook.yml`. Tidak ada workflow bernama `PKE Isolated Database Acceptance`; `unit-tests.yml` memiliki `workflow_dispatch` **tanpa input** — tidak ada mekanisme `confirm_acceptance_database`.
- `src/integration/` hanya berisi `integration.test.ts` dan `sd176-neon-readonly.test.ts`. Tidak ada `acceptance-api-smoke.test.ts`.
- Yang berjalan di CI (`Run isolated disposable PostgreSQL API/RLS acceptance`) = `src/test-db/local-postgres.acceptance.test.ts` (3 test: least-privilege + forced RLS; JWT via middleware `/api/v1`; commit/rollback). **Cakupan generik — bukan objek bisnis.**
- Master plan (catatan 20 Des, commit `cad9fd35`): "…has not been expanded into live PKE Admin/PM golden workflows… business Project/role/task tables do not yet come from a certified clean-install PKE schema."

**Interpretasi untuk dokumen rilis:** klaim 18 Des ("test implemented, not yet executed; butuh workflow terpisah") **tidak valid lagi sebagai deskripsi HEAD**. Pilihan yang benar bagi Owner:
- **Opsi A (disarankan):** rekonstruksi skenario negatif objek bisnis (lintas-Project work-item read/event/mutation, viewer tak ditugaskan, isolasi penerima notifikasi, cross-Buyer/Supplier, direct object-ID, deep-link) sebagai bagian dari suite PostgreSQL sekali pakai di CI (seed sintetis per-test, tanpa data Neon). Menghilangkan gerbang manual dan memindahkan bukti ke CI reproducible. Perlu keputusan bahwa "disposable CI" diterima sebagai target bukti negatif.
- **Opsi B:** buat workflow terpisah dengan input `confirm_acceptance_database` seperti didokumentasikan, target `pke_acceptance`. Sesuai batasan proyek, pembuatan/aktivasi branch `pke_acceptance` adalah tindakan Owner (tidak boleh dilakukan agen).
- **Opsi C (tidak disarankan):** membiarkan klaim apa adanya — dokumen akan terus mengklaim bukti yang tidak ada.

**Status eksekusi:** apa pun opsinya, **sampai hari ini tidak ada satu pun eksekusi negatif lintas-Project/partner pada API nyata yang terdokumentasi**. Klaim keamanan server-side untuk penulisan konsekuensial tetap tanpa bukti.

### R-3 — TINGGI: Matrix role×route hanya visibility; aksi-level (approve/reject/post/reverse/…) tanpa matrix maupun bukti

**Bukti:**
- `src/ux/phase-s-role-route-matrix.test.ts`: seluruh assertion bertema **visibilitas halaman** (`hasPageAccess`, `visiblePageKeys`, `allowedKeys` pada `<Route>`), 40 role × 31 route; tidak ada assertion endpoint.
- Tidak ditemukan test matrix aksi-level di `src/ux/` (`phase-o` hanya 2 test: pelabelan Field Capture dan klasifikasi eksekusi bank; `phase-r`, `phase-u`, `phase-n`, `phase-l` bukan matrix aksi).
- Browser acceptance journey (Transporter departure, Driver arrival, Checker verification, dsb.) adalah **journey happy-path sintetis**, bukan negatif-otorisasi per aksi.

**Dampak:** risiko eskalasi pada level operasi — mis. pengguna dengan visibility halaman Finance tetap saja harus ditolak server saat POST/Reverse jurnal di luar wewenangnya; saat ini tidak ada bukti otomatis maupun manual bahwa tolakan itu benar-benar terjadi per role. UX-02 sendiri menetapkan prinsip "UI route visibility is never treated as the security boundary" — prinsip itu belum dibuktikan.

**Langkah minimal sebelum rilis:** matrix aksi×endpoint×role untuk aksi konsekuensial (create/update/assign/review/approve/reject/post/reverse/export/upload/delete) pada modul P0 (Finance, Work Items, Field Capture review, Shipment, Warehouse receipt), dieksekusi sebagai negatif API (menggabungkan infrastruktur R-2 Opsi A).

### R-4 — SEDANG (temuan baru): Suite CI masih mengeksekusi berkas uji `.js` usang

**Bukti di HEAD `cad9fd35`:**
- `vitest.config.ts` include: `src/**/*.{test,spec}.{js,…,ts,…}` → berkas `.js` uji ikut dijalankan.
- Pasangan duplikat yang masih hidup: `src/foundation.test.js` (identik dgn `.ts`, 71 baris — duplikasi hitungan), `src/revision33.test.js` (6 baris vs `.ts` 7 baris — versi lama), `src/runtime-security.test.js` (34 baris vs `.ts` 127 baris — **versi lama dengan cakupan jauh lebih kecil**).
- Total 14 berkas `.js` sisa di `src/` (11 non-test; termasuk `src/auth-context.js` 92 baris yang hanya diimpor oleh `src/components/field/workspace.tsx` — prototype yang tidak ter-wire ke frontend aktif), plus twin konfigurasi `vitest.config.js` & `vitest.config.integration.js` di root.
- Lima berkas kritis yang dihapus sesi sebelumnya (`index.js`, `schema.js`, `auth.js`, `runtime-security.js`, `db.js`) **tetap terhapus**; probe resolusi `src/test/resolution-probe.test.ts` masih hidup.

**Dampak:** hitungan "146 file / 1.295 tests PASS" mencampur versi mutakhir dan versi usang; test lama yang kebetulan lulus memberi rasa aman palsu, dan bisa jadi menutupi regresi pada versi `.ts`. Risiko integritas, bukan keamanan.

**Tindakan:** hapus 3 berkas uji `.js` duplikat + konfirmasi tidak ada perilaku unik di dalamnya; jadwalkan pembersihan 11 berkas non-test (sisanya tergolong dead code; pastikan `service-worker.js` tidak dirujuk PWA aktif sebelum menghapus).

---

## 6. Prioritisasi 7 Gerbang P0

Skala effort: S < 1 hari-orang; M = 1–3 hari-orang; L = 3–8 hari-orang; XL > 8 hari-orang. "Blokir-owner" = tidak bisa mulai sebelum keputusan/prasyarat Owner.

| # | Gerbang (dari audit 17 Des) | Risiko yang ditutup | Effort | Peran | Dependensi | Bisa paralel? | Status infrastruktur saat ini |
|---|---|---|---|---|---|---|---|
| G7 | Negatif API/RLS utk semua tulisan/pembacaan kritis (lintas-Project, lintas-Buyer/Supplier, direct object-ID, deep-link) | R-2, R-3 (server-side) | **M** (rekonstruksi skenario + seed sintetis) | BE (utama) + QA | OQ-4 (keputusan target: CI sekali pakai vs `pke_acceptance`); memakai infra CI yang sudah hijau | Ya — mulai hari 1 | Infra CI sekali pakai ADA & hijau; skenario objek bisnis HILANG (harus ditulis ulang) |
| G1 | Matrix lengkap role × route × aksi (persona live: direct URL, wrong-Project, revoked/expired, multi-role) | R-3 (operasional) | **XL** (aksi-level perlu peta endpoint dulu; visibility sudah otomatis) | FE (state browser) + BE (peta aksi→endpoint) + QA (eksekusi) | Bagian aksi bergantung G7; bagian visibility siap | Ya — visibility lane paralel sejak hari 1; aksi-level setelah peta endpoint siap (± hari 4) | Visibility: test pin ada; aksi: belum ada artefak apa pun |
| G6 | Field Capture: device/offline-restart/weak-network/duplicate-retry + retensi data lokal | R-1, UX-04 | **M** (2 hari lab perangkat + fault injection) + kebijakan | FE (perbaikan) + QA (lab) | OQ-3 (kebijakan retensi — blokir-owner utk bagian penghapusan otomatis); perangkat fisik | Ya — lab mulai hari 3; bagian logout-clear setelah OQ-3 | Sinkron/retry/idempotensi implemented (sumber); 6 celah acceptance masih [NONE]; tombol hapus manual ada |
| G5 | Journey kritis Admin & PM dgn identitas UAT nyata (appointment PM, assign, accept/reject evidence, blocker, switch Project, audit trail) | UX-02/UX-03 disposition | **L** (butuh identitas Neon Auth nyata) | QA (utama) + BE (fixture) | **Blokir-owner:** verifikasi interaktif Neon Auth; OQ-5 (baseline schema clean-install untuk mengklaim golden journey) | Sebagian — skenario & data uji bisa disiapkan; eksekusi menunggu identitas | Manual Trial = synthetic; identitas nyata belum pernah diverifikasi |
| G4 | Freshness/provenance & state unknown/partial/stale/error/zero untuk tiap metrik dashboard | UX-07, "false zero" | **M** | FE (render state) + BE (metadata sumber) | Daftar metrik per role (dari katalog 40 role) | Ya — mulai hari 2 | Kontrak Phase L menutup subset; sisa metrik belum diaudit |
| G2 | Viewport nyata 320–1440 px utk 6 permukaan + modul lain di semua lebar | UX-01 responsive | **S–M** (otomatis sudah menutup 6 permukaan × 6 lebar; sisanya ekstensi + 1 hari perangkat fisik) | FE + QA | Perangkat fisik utk bagian fisik | Ya — mulai hari 2 | Otomatis-browser PASS (#5863/#5981/#6248); fisik [NONE] |
| G3 | Keyboard-only, focus order, screen-reader, high-contrast | UX-01 aksesibilitas | **M** (audit) + buffer perbaikan | QA (koordinator) + FE (perbaikan) | Idealnya reviewer AH; bisa internal dulu | Ya — jadwalkan minggu ke-2 | Fokus/reduced-motion otomatis PASS; tinjauan manusia [NONE] |

**Urutan eksekusi disarankan:** G7 → G1 (aksi) → G6 → G5 → G4 → G2 → G3 sebagai urutan *penutupan bukti*, sementara *waktu* paralel sesuai kolom di atas. G7 diprioritaskan karena infrastrukturnya paling siap dan menutup risiko server-side terbesar; G1 aksi-level adalah konsumen alami hasil G7; G6 menutup risiko KRITIS R-1 yang paling ekspos ke dunia nyata.

---

## 7. Definition of Done (DoD) Rilis UX — draf berbasis gap

Prinsip: **setiap DoD item mensyaratkan artefak bukti yang dapat diaudit** (ID run CI, log perangkat, tangkapan layar/segmen layar, checklist bertanda tangan, keputusan Owner tercatat). Jumlah CI hijau **bukan** bukti penerimaan.

**DoD umum (berlaku untuk semua gerbang):**
- Dieksekusi pada commit terakhir yang akan dirilis (exact-HEAD), dan run CI exact-HEAD tersebut SUCCESS.
- Setiap skenario gagal diperbaiki lalu dieksekusi ulang; tidak ada pengecualian "diketahui-gagal" tanpa keputusan Owner tercatat di `docs/DECISION_LOG.md`.
- Hasil dicatat pada satu berkas bukti per gerbang di `docs/ux/evidence/` (nama, tanggal, pelaksana, ID run/tautan, perangkat/lebar, hasil per skenario).

**DoD per gerbang:**
- **G7 (Negatif API/RLS):** suite negatif objek-bisnis berjalan di CI pada PostgreSQL sekali pakai (atau workflow `pke_acceptance` bila Opsi B dipilih) dengan ≥ skenario: lintas-Project read/event/mutation, viewer tak ditugaskan, cross-Buyer/Supplier, direct object-ID, deep-link notifikasi/task; semua skenario negatif harus terbukti **ditolak server** (403/404/empty), dan laporan menyebut endpoint + role yang diuji. Target: setiap aksi konsekuensial P0 minimal 1 negatif per role non-berwenang.
- **G1 (Matrix aksi):** artefak matrix aksi×endpoint×role (spreadsheet/JSON ter-generate) tercantum di `docs/UX/`; status tiap sel = diizinkan/ditolak + ID bukti eksekusi; selisih antara UI-visibility dan penolakan server = nol, atau dicatat sebagai defect dengan keputusan.
- **G6 (Field Capture):** sesi perangkat nyata (minimal Android + 1 iOS/alternatif) mencakup: capture offline → tutup/buka browser → pulih → retry dengan capture ID sama → tepat 1 record server + 1 receipt; injeksi timeout di upload & submit; revoke assignment sebelum retry; konflik 403/409/422 tampil dengan alasan server; **kebijakan retensi perangkat bersama ditandatangani Owner** sebelum penghapusan otomatis diterapkan; bukti logout-clear (jika diimplementasikan) terekam.
- **G5 (Golden journey identitas nyata):** identitas Neon Auth nyata per persona kunci (Platform Admin, Project Admin, PM, Finance, Field, Checker, 1 partner) dibuat & diverifikasi OTP; journey Admin dan PM dieksekusi penuh dengan bukti sesi; audit trail berisi actor/project scope yang benar.
- **G4 (Freshness/provenance):** daftar metrik P0 per role ditutup: tiap metrik punya sumber + cut-off + status (verified/unknown/stale/error) yang diuji untuk payload gagal/malformed/kosong; tidak ada false zero pada sampel payload buruk yang terdokumentasi.
- **G2 (Responsive):** penerimaan otomatis diperluas ke seluruh modul navigasi level-2 di 320/360/375/390/414/768 px + 1 sesi perangkat fisik per persona lapangan; hasil per lebar terekam.
- **G3 (Aksesibilitas):** walkthrough keyboard penuh pada 5 alur P0; screen-reader (NVDA/VoiceOver minimal 1) pada alur yang sama; laporan kontras pada palet final; daftar temuan dengan klasifikasi blocker/non-blocker dan keputusan.

**Syarat kelulusan status rilis (dari PARTIAL → READY untuk UX):**
1. Ketujuh gerbang memenuhi DoD di atas dengan artefak bukti; tidak ada P0 yang gagal terbuka.
2. R-1 ditutup: logout-clear aktif (atau kebijakan retensi memilih alternatif eksplisit) + keputusan enkripsi at-rest tercatat.
3. R-2 ditutup: klaim dokumen 18 Des dikoreksi (file/workflow hilang) dan digantikan bukti nyata (Opsi A atau B).
4. R-4 ditangani: uji `.js` duplikat dihapus; sisa `.js` diberi tiket pembersihan P1.
5. Owner menandatangani disposition di `docs/ux/UX-REVISION_EXECUTION_AUDIT_*.md` bagian baru "Release sign-off" dengan tanggal, commit, dan daftar bukti.

---

## 8. Rencana Eksekusi 2 Minggu (tim: 2 FE, 1 BE, 1 QA; 10 hari kerja)

**Asumsi:** keputusan Owner untuk OQ-1..OQ-5 diperoleh paling lambat hari 2; identitas UAT Neon Auth disiapkan Owner paling lambat akhir minggu 1; tanpa deployment Production selama sprint; semua pekerjaan di `main` lewat PR.

**Minggu 1**

| Hari | FE-1 | FE-2 | BE | QA |
|---|---|---|---|---|
| 1 | Kumpulkan peta aksi→endpoint untuk modul P0 (Finance, Work Items, Field review, Shipment, Warehouse) dari sumber | Perbaikan R-1 tahap A: logout-clear draft `synced/failed/conflict` + cache assignment (guard: jangan hapus `queued` tanpa kebijakan) | Rekonstruksi skenario negatif objek-bisnis (seed sintetis, CI sekali pakai) — G7 | Susun skrip eksekusi G1-visibility (persona matrix dari Phase S) + template artefak bukti |
| 2 | Dukung G7: verifikasi payload/status negatif per endpoint; catat sel matrix | R-1 tahap B (setelah OQ-3): enkripsi at-rest per-sesi atau kebijakan retensi diterapkan di UI | G7: tulis ulang test + hubungkan ke `npm run test:integration` | G4: inventarisasi metrik P0 per role + payload buruk sintetis |
| 3 | G1-visibility: eksekusi persona × route live (loading/error/no-Project, revoked/expired, multi-role) — mulai | Ekstensi G2: otomatis viewport utk modul level-2 | G7 selesai → PR + CI | G4: audit render state utk payload gagal (kolaborasi FE-1) |
| 4 | G1-aksi: mulai sel matrix utk Finance & Work Items (bergantung peta endpoint) | G2 selesai; mulai perbaikan temuan G3 awal | Dukung G1: koreksi penolakan server yang tidak konsisten (defect) | Eksekusi negatif G1 di browser + dokumentasi bukti |
| 5 | **Milestone M1:** G7 merge & hijau; G1-visibility selesai | idem | idem | Rekap bukti minggu-1; laporkan defect P0 |

**Minggu 2**

| Hari | FE-1 | FE-2 | BE | QA |
|---|---|---|---|---|
| 6 | G1-aksi: Field review + Shipment | Perbaikan temuan G3/G4 | Fixture identitas UAT (bekerja-sama Owner, data uji non-Production) | **G6 lab perangkat**: offline restart, weak-network, duplicate retry, konflik |
| 7 | G1-aksi: Warehouse receipt; tutup sel matrix tersisa | G6: terapkan perbaikan perangkat dari temuan lab | Koreksi defect server G1/G6 | G6 lanjutan + bukti |
| 8 | **G3**: sesi walkthrough keyboard/screen-reader internal (peran QA memimpin, FE mencatat) | idem | Koreksi defect | **G5** (jika identitas siap): golden journey Admin & PM identitas nyata |
| 9 | Perbaikan blocker aksesibilitas/aksi tersisa | idem | Verifikasi akhir negatif exact-HEAD | G5 selesai; kompilasi artefak semua gerbang |
| 10 | **Milestone M2:** bekukan kode; run CI exact-HEAD final | idem | idem | Susun paket sign-off: tabel bukti per gerbang → Owner review |

**Milestone:**
- M1 (hari 5): G7 terbukti di CI (negatif lintas-Project/partner berjalan dan lulus), R-1 tahap A ter-deploy di CI, G1-visibility selesai.
- M2 (hari 10): seluruh gerbang punya artefak; status masih PARTIAL hingga Owner menandatangani; paket sign-off siap review.

**Buffer risiko:** G5 adalah yang paling rentan (dependensi identitas Owner) — jika identitas tidak siap hari 6, geser G5 penuh ke minggu berikutnya dan pakai slotnya untuk memperluas G4/G2; jangan menurunkan kualitas DoD untuk mengejar tanggal.

---

## 9. Pertanyaan Terbuka untuk Owner (bloker keputusan)

| ID | Pertanyaan | Mengapa penting | Dampak bila tidak diputuskan |
|---|---|---|---|
| OQ-1 | **Definisi "canonical role" untuk sign-off:** katalog kanonik `src/role-catalogue.ts` (40 role, 3 assignmentMode) vs persona browser (42 render) vs tabel legacy `role_catalog` — mana yang menjadi basis penerimaan per peran? | Semua matrix/UAT merujuk "role"; tanpa definisi tunggal, bukti tidak dapat dipetakan satu-ke-satu | Bukti gerbang dapat ditolak saat audit; sel matrix ambigu |
| OQ-2 | **Definisi "partner identity" terverifikasi:** syarat `buyerPortalEnabled` + mapping identitas + normalisasi partner-only legacy — apakah persona uji partner harus melalui identitas nyata seperti internal? | Negatif cross-Buyer/Supplier (G7/G1) butuh kriteria identitas yang diuji | IDOR partner tetap tanpa bukti yang dapat direproduksi |
| OQ-3 | **Kebijakan retensi draft lapangan di perangkat bersama:** apakah logout boleh menghapus draft `queued` (belum tersinkron)? Pilihan: (a) hapus semua saat logout, (b) hapus kecuali `queued`, (c) tidak menghapus + peringatan. Terkait semantik kehilangan data yang disetujui. | Menutup R-1 tanpa risiko kehilangan bukti lapangan | Logout-clear tidak boleh diimplementasikan; R-1 terbuka |
| OQ-4 | **Target bukti negatif API/RLS:** Opsi A (CI sekali pakai, seed sintetis — disarankan) vs Opsi B (workflow terpisah `confirm_acceptance_database` ke `pke_acceptance`, aktivasi oleh Owner) | Menentukan bentuk bukti G7 dan koreksi dokumen 18 Des | G7 tidak dapat dieksekusi; klaim R-2 terus tanpa bukti |
| OQ-5 | **Baseline schema clean-install:** migrasi 034/035 tanpa sumber autentik; chain 001→sekarang belum tersertifikasi untuk clean-install. Apakah golden journey (G5) boleh dijalankan di database UAT non-clean-install dengan disclaimer, atau ditunda sampai baseline tersertifikasi? | Menentukan klaim yang boleh dibuat dari G5 | Klaim "golden journey PASS" bisa tergolong overclaim |
| OQ-6 | **Status deployment:** `vercel.json` masih `deploymentEnabled.main=false`; Production deployment ditahan per instruksi. Kapan gerbang deploy dibuka relatif terhadap DoD di atas? | Menghindari rilis sebelum bukti lengkap | Risiko deploy manual di luar gerbang DoD |

---

## 10. Lampiran — Register Bukti (dipakai di dokumen ini)

**Sumber (di HEAD `cad9fd35`):**
- `frontend/src/App.tsx` — 47 `<Route>`, 26 entri nav, `signOut()` baris 247–250 (tanpa pembersihan IndexedDB).
- `frontend/src/FieldCapturePage.tsx` — alur draft/sync/review; tombol hapus manual baris 217.
- `src/components/field/field-offline-queue.ts` — SHA-256 saja (baris 33); IndexedDB plaintext.
- `src/ux/phase-s-role-route-matrix.test.ts` — pin 40 role × 31 route (visibility).
- `src/ux/phase-o-operational-readiness-matrix.test.ts` — 2 test saja.
- `src/test-db/local-postgres.acceptance.test.ts` + `scripts/test-db/run-integration.mjs` (Rev 4) — probe generik; hanya file ini yang dieksekusi `test:integration`.
- `.github/workflows/` — hanya 3 workflow; `unit-tests.yml` tanpa input dispatch; langkah "Run isolated disposable PostgreSQL API/RLS acceptance" berjalan di CI.
- `vitest.config.ts` — include menangkap `.test.js`; `resolve.extensions` .ts diutamakan untuk import tanpa ekstensi.
- Duplikat uji: `src/foundation.test.js` (=.ts), `src/revision33.test.js` (versi lama), `src/runtime-security.test.js` (34 vs 127 baris).
- `src/role-catalogue.ts` — kanonik: template, domain, scope, assignmentMode.

**CI (exact-HEAD):**
- Unit Tests #6248 — SUCCESS pada `cad9fd35` (2026-12-20). Dependency Audit Evidence #4589 — SUCCESS pada commit yang sama.
- Unit Tests #6247 — SUCCESS pada `39cb7dfb` (2026-12-20).
- Histori sebelumnya (dikutip dari dokumen, tidak diulang): #5855/#5863/#5868/#5948/#5959/#5967/#5975/#5981 dsb.

**Dokumen sumber:** tiga berkas audit di `docs/UX/`, audit eksekusi di `docs/ux/`, catatan status P0 pada master plan (commit `cad9fd35`, blok "P0 live status correction — 20 December 2026").

**Batas klaim:** penulis tidak melakukan uji perangkat, uji identitas nyata, uji RLS live Neon, maupun deployment. Semua pernyataan [MAN] pada tabel di atas tetap harus dibuktikan oleh eksekusi penerimaan yang sesuai sebelum sign-off rilis.
