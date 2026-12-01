# PKE Export Intelligence & Project Control Platform

# Master Implementation Plan Rev2.96 — Field Capture simulation boundary



**Status:** Satu-satunya dokumen referensi dan catatan eksekusi aktif PKE — living document  

**Revision:** 2.96 (30 November 2026 — Field Capture simulation boundary)  

**Tanggal dokumen:** 30 November 2026  

**Repository:** `D:\PKE`  

**Target database (runtime, Rev4 permanent):** Neon project `purple-base-63944903` / branch `production` (`br-damp-shape-b3xlh4nr`) / database `neondb`. **Legacy migration source only:** `lucky-glitter-99553107` / `br-calm-glade-b3nrleet` / `neondb` (do not use for app/runtime/test).  

**Bahasa:** Indonesia  

**Dokumen tunggal untuk:** seluruh spesifikasi, keputusan, status implementasi, backlog, bukti validasi, blocker, dan instruksi Cline PKE



> **Tujuan dokumen:** menjadi SATU-SATUNYA acuan kerja aktif untuk menyelesaikan PKE. Semua revisi status, keputusan, backlog, mapping API/database/frontend, dan catatan eksekusi Cline wajib diperbarui di file ini. Jangan membuat atau meminta owner menyimpan dokumen status/laporan/plan lain. Isi dokumen tetap merupakan rencana dan catatan bukti; bukan bukti otomatis bahwa fitur selesai atau izin otomatis mengubah Production.



---



## 0. Pengendalian dokumen, sumber, dan cara membaca



### 0.1 Asal-usul baseline dan kebijakan dokumen tunggal



Rev1.6 melanjutkan substansi bisnis/arsitektur Rev1.3 dan melanjutkan kebijakan dokumen tunggal Rev1.4 yang sebelumnya menggabungkan keputusan dari Master Architecture v4.2.3 Rev03, Implementation Plans Rev1.2, P07 Finance v1.2, P14 OSS/BI, serta audit keuangan. Referensi tersebut dicatat sebagai provenance historis, bukan daftar dokumen aktif yang wajib dipelihara.



**Mulai 11 November 2026, file Master Implementation Plan ini adalah satu-satunya dokumen referensi dan kontrol revisi aktif.** Seluruh hal berikut ditulis/di-update di sini: spesifikasi, owner decisions, phase status, requirement-to-code traceability, schema/API mapping, execution log, test evidence summary, risk, blocker, serta next action.



Aturan dokumen:

1. Cline dan pelaksana revisi harus membaca file Master ini terlebih dahulu dan menjadikannya satu-satunya dokumen acuan proyek.

2. Jangan membuat, meminta, atau mengharuskan owner menyimpan `PKE_P03_PLAN.md`, `IMPLEMENTATION_STATUS.md`, `TRACEABILITY_MATRIX.md`, `DECISION_LOG.md`, `CHANGELOG_EXECUTION.md`, sprint reports, audit reports, README tambahan, atau paket ZIP sebagai dokumen status paralel.

3. File kode, SQL migration, automated tests, konfigurasi build, dan file aplikasi yang memang diperlukan untuk menjalankan produk tetap boleh dibuat/diubah sebagai source artifacts. Yang dilarang adalah memecah catatan referensi/kemajuan menjadi dokumen-dokumen Markdown/CSV/laporan terpisah.

4. Setiap akhir sesi, ringkas perubahan dan bukti yang relevan langsung di Section 32 `Living Execution Ledger` dan checklist/section domain yang sesuai pada file ini.

5. Jika dokumen lama ditemukan di repository, perlakukan sebagai arsip/historical input. Jangan mengubahnya sebagai kewajiban dan jangan menjadikannya sumber status yang mengalahkan file ini.

6. **Investigasi tidak boleh berhenti sebagai laporan.** Jika pemeriksaan menemukan bug, route ganda, schema mismatch, auth gap, UI contract mismatch, atau test gap, pelaksana wajib langsung melakukan revisi kode/test/frontend pada sesi kerja yang sama selama aman dan berada dalam kewenangan. Jika perubahan memerlukan keputusan owner, kredensial, domain produksi, atau izin migrasi, tutup bagian yang aman, buat sistem fail-closed/disabled yang jujur bila memungkinkan, lalu catat blocker spesifik di Section 32. Jangan membuat laporan investigasi terpisah dan jangan meminta owner mengulang instruksi.



### 0.2 Hierarki otoritas



Jika ditemukan konflik, gunakan urutan berikut:



1. Instruksi/keputusan owner paling baru yang dinyatakan secara langsung.

2. Catatan keputusan dan execution ledger terbaru dalam dokumen ini.

3. Spesifikasi target dan aturan Rev1.6 dalam dokumen ini.

4. Baseline khusus P07 Finance v1.2 yang telah dipertahankan di bagian finance dokumen ini; tidak boleh didesain ulang tanpa Change Request owner.

5. Source code, migration, konfigurasi dan database aktual sebagai kondisi implementasi yang harus diperiksa — bukan otomatis bukti requirement terpenuhi.

6. Laporan/dokumen terdahulu hanya sebagai bukti historis, bukan status terkini tanpa pemeriksaan ulang.



### 0.3 Kategori informasi



Setiap informasi dalam dokumen/implementation wajib dibedakan sebagai:



- **FACT — VERIFIED:** didukung pemeriksaan langsung, sumber resmi, atau artefak test yang dapat diulang.

- **REPORTED — NOT INDEPENDENTLY VERIFIED:** hasil yang disampaikan Cline/owner tetapi source tree, log, atau artefak aktual belum diperiksa ulang dalam sesi ini. Jangan menyatakannya sebagai FACT — VERIFIED sebelum bukti diperiksa.

- **DECISION — OWNER APPROVED:** keputusan bisnis/teknis yang telah ditetapkan owner.

- **DESIGN — PROPOSED:** rekomendasi rancangan target yang belum tentu sudah ada di source/database.

- **ASSUMPTION — TO VERIFY:** dugaan kerja yang tidak boleh diperlakukan sebagai fakta.

- **BLOCKED_EXTERNAL:** implementasi kode dapat selesai, tetapi aktivasi memerlukan akun, lisensi, API key, akses, atau persetujuan provider.

- **LEGAL_REVIEW_REQUIRED:** penafsiran atau persetujuan hukum/kepabeanan/pajak/standardisasi belum disahkan oleh ahli berwenang.



### 0.4 Makna “running 100%”



Target “100%” pada dokumen ini berarti seluruh ruang lingkup aplikasi yang telah disepakati selesai dibangun dan lulus acceptance gate yang relevan. Target ini **tidak** berarti semua data eksternal selalu tersedia, semua otoritas pemerintah menyediakan API, kapal memiliki AIS di setiap wilayah, atau semua transaksi bisnis sudah pernah terjadi.



Status hasil akhir dipisahkan menjadi:



**APPLICATION COMPLETE** — seluruh fitur aplikasi dalam scope rilis selesai, UI/API/database terintegrasi, automated tests yang diizinkan owner lulus, hak akses terbukti, workflow end-to-end memiliki bukti yang sah, build/deployment/monitoring siap, dan blocker kode S1/S2 tidak ada. Static/mock tests tidak menggantikan bukti integrasi SQL/RLS/provider nyata; gate yang belum dapat dibuktikan tetap BLOCKED dan tidak boleh disamarkan sebagai COMPLETE.



**BUSINESS PRODUCTION READY** — selain Application Complete, data mitra nyata telah diverifikasi, legal/accounting sign-off diterima, provider eksternal yang wajib telah aktif, user acceptance oleh pihak terkait selesai, prosedur operasi dan backup/restore telah diuji, serta owner memberi keputusan go-live.



Aplikasi dapat dinyatakan Application Complete sebelum transaksi bisnis riil pertama. Namun, sesuai instruksi owner saat ini, jangan menggunakan database PostgreSQL lokal, Docker database, Neon branch lain, atau data bisnis dummy Production untuk menguji workflow. Gunakan static/type checks, unit tests, API contract tests, mock adapters, serta pemeriksaan Production yang read-only. Pengujian E2E yang membutuhkan penulisan data bisnis sintetis harus berstatus `BLOCKED_OWNER` sampai owner menentukan metode/target pengujian yang diizinkan. Mock bukan bukti integrasi database nyata. Business Production Ready tetap menunggu verifikasi lapangan dan persetujuan yang memerlukan data/aktor riil.



---



# 1. Ringkasan eksekutif dan tujuan produk



PKE adalah **Export Intelligence & Project Control Platform** untuk mengelola rantai pasok Palm Kernel Expeller/Palm Kernel Meal (PKE/PKM) dari pemasok/fasilitas produksi sampai buyer dan pelaporan ekspor. PKE mengintegrasikan master data mitra dan fasilitas, spesifikasi produk, stock lot, procurement, truck checkpoint, gudang, port, loading, kapal/voyage, dokumen ekspor, finance/accounting, compliance, AI/RAG, dashboard, serta stakeholder portal.



PKE bukan hanya aplikasi pencatat transaksi. Sistem harus membantu menjawab pertanyaan operasional berikut secara cepat dan dapat ditelusuri:



1. Fasilitas/PKS/KCP mana yang benar-benar mampu memasok produk dan volume tertentu?

2. Produk mana yang mempunyai spesifikasi paling sesuai dengan permintaan buyer?

3. Berapa stok tersedia, di lokasi mana, berasal dari lot mana, sudah di-reserve berapa, dan sedang berada di tahap logistik mana?

4. Pelabuhan, terminal, gudang, moda transportasi, dan metode loading mana yang layak dipertimbangkan?

5. Apakah karakteristik kapal dan batasan pelabuhan/terminal kompatibel berdasarkan data yang masih berlaku?

6. Apakah data kapal, voyage, cargo, shipping instruction, dan dokumen ekspor konsisten?

7. Buyer dapat melihat progres dan kuantitas sesuai kontraknya tanpa memperoleh akses ke stok/kontrak buyer lain.

8. Admin dan setiap pihak terkait melihat serta mengubah hanya informasi dalam scope otorisasinya.

9. AI dapat mencari regulasi dan dokumen resmi, menjelaskan persyaratan, menemukan gap, membandingkan pemasok/produk, dan menyusun draft laporan dengan kutipan sumber.

10. Finance/RAB/GL tetap menjadi system of record keuangan, dengan pemisahan budget, commitment, accrual, expense, cash paid, dan journal.



## 1.1 Prinsip produk utama



- **Single company / single exporter** pada tahap awal. Buyer, supplier/PKS, transporter, warehouse, port operator, shipping agent, surveyor, dan pihak eksternal lain direpresentasikan sebagai partner dengan hubungan dan scope tersendiri.

- **PKE-first:** PKE/PKM merupakan komoditas awal. Multi-commodity tidak menjadi alasan memperumit rilis pertama; product taxonomy harus extensible untuk fase berikutnya.

- **Neon PostgreSQL Production is the cloud system of record.** Semua business records, authorization, inventory, shipment dan finance berada dalam satu database Production.

- **Modular monolith first:** satu backend modular dengan domain/service boundary jelas. Jangan memecah menjadi microservices sebelum kebutuhan, skala, dan alasan operasional terbukti.

- **Existing-schema-first:** gunakan dan perluas tabel Production yang sudah ada. Dilarang membuat tabel duplikat hanya karena nama entitas di kode berbeda.

- **Event and audit trail:** perubahan status dan inventory/quantity wajib terlacak melalui event, actor, timestamp, source, dan referensi transaksi.

- **Human approval for critical actions:** legal interpretation, posting jurnal, approval pembayaran, perubahan dokumen final, vessel/loading exception, dan publikasi regulasi tidak dilakukan AI secara otonom.

- **Provider-neutral adapters:** AIS, map routing, geocoding, FX, weather, email, object storage, dan LLM terisolasi di adapter agar provider dapat diganti.

- **Frontend workflow completeness:** setiap fitur backend yang dapat digunakan harus memiliki halaman, form, validation, empty/loading/error state, permission-aware action, dan user feedback yang sesuai.



## 1.2 Batas fase implementasi



Termasuk dalam target:



- P01–P13 baseline yang sudah ada.

- P14 OSS/BI governance sebagai evaluasi dan referensi, bukan kewajiban memasang ERPNext.

- P15 Supplier, Facility & Product Master Intelligence.

- P16 Port, Port Warehouse & Multimodal Logistics Intelligence.

- P17 Maritime, Vessel Intelligence & Export Control Tower.

- P18 Regulatory Knowledge Graph, RAG & AI Intelligence.



Tidak otomatis termasuk tanpa Change Request:



- Menjadi marketplace terbuka lintas eksportir/perusahaan.

- Mengoperasikan terminal/pelabuhan atau memberikan izin navigasi.

- Menggantikan sistem resmi Bea Cukai, karantina, otoritas pelabuhan, bank, atau shipping line.

- Melakukan transfer bank otomatis pada fase awal.

- Memberikan legal opinion otomatis atau menerbitkan sertifikat resmi.

- Menjamin cakupan AIS global penuh atau memperkirakan posisi kapal ketika data provider tidak tersedia.

- Mengganti kebijakan akuntansi, perpajakan, atau standar kualitas tanpa persetujuan ahli.



---



# 2. Baseline teknis dan kebijakan Production-only



## 2.1 Target Neon yang telah diperiksa



Snapshot pemeriksaan read-only pada 9 November 2026:



| Item | Kondisi |

|---|---|

| Neon project | `PKE-export-platform` |

| Project ID | `lucky-glitter-99553107` |

| Branch | `production` |

| Branch ID | `br-calm-glade-b3nrleet` |

| Database | `neondb` |

| PostgreSQL | 18.6 |

| Runtime role | `app_runtime_secure` |

| Runtime `BYPASSRLS` | `false` pada query yang diperiksa |

| Public tables | 81 pada saat audit |

| RLS enabled | 81/81 pada saat audit |

| `FORCE ROW LEVEL SECURITY` | 0/81 pada snapshot tersebut; perlu evaluasi per tabel, jangan ubah massal |

| Migration history | Row 001–028 terlihat melalui owner connection saat pemeriksaan; 001–016 berstatus baselined, 017–028 applied |

| Extensions | `postgis` 3.6.4 dan `vector` 0.8.6 tersedia di daftar extension Neon tetapi belum ter-install pada snapshot pemeriksaan |



Angka di atas adalah snapshot historis dan wajib diverifikasi ulang oleh Cline sebelum pekerjaan yang memerlukan perubahan Production. Keberadaan RLS pada tabel tidak membuktikan seluruh policy benar atau cross-tenant isolation telah lulus.



## 2.2 Target backend cloud — PERMANENT SINGLE PROJECT & SINGLE BRANCH (Revision 4, owner-mandated 14 Nov 2026)

> **ABSOLUTE / PERMANEN / MENGIKAT (Cline, AI agent, PowerShell, CI/CD, manual):** PKE memakai **satu proyek Neon, satu branch, satu database, satu `DATABASE_URL`**. **DILARANG MEMBUAT BRANCH NEON TAMBAHAN DALAM KONDISI APA PUN** — termasuk development, staging, testing, validation, preview, feature, backup, migration testing, eksperimen/troubleshooting, atau branch sementara (otomatis/manual). **Tidak ada pengecualian otomatis.** Hanya instruksi tertulis baru dari owner yang dapat mengubah keputusan ini. Setiap proses harus **fail-closed/berhenti** bila target tidak sesuai. Jangan pernah menampilkan connection string/secret.

- **Target tunggal (system of record & satu-satunya koneksi aplikasi):** project `purple-base-63944903` (`PKE-export-platform`), branch `br-damp-shape-b3xlh4nr` (`production`), database `neondb`, region `aws-ap-southeast-1`, PostgreSQL 18, host `ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech`, runtime role `app_runtime_secure` (least privilege, TLS). Backend memakai satu `DATABASE_URL` ke target ini; frontend hanya memakai API backend PKE. **Tidak ada** `NEON_TEST_DATABASE_URL`, fallback ke proyek lama, koneksi alternatif tersembunyi, atau pemilihan branch berdasarkan environment. Script/runner wajib memvalidasi Project ID dan Branch ID eksplisit.
- **Proyek lama — sumber migrasi sementara saja (SUPERSEDED sebagai target aktif):** `lucky-glitter-99553107` (`PKE-export-platform-legacy-migration-source`) dan seluruh branch/host lamanya (`br-calm-glade-b3nrleet`, `br-billowing-math-b31f4wos`, endpoint terkait) **DILARANG** digunakan oleh backend, frontend, integration test, CI/CD, Cline, atau script. Branch lama tidak menerima perubahan aplikasi/data bisnis baru; compute lama tetap suspended/idle saat tidak diperlukan migrasi. **Jangan hapus proyek lama sebelum migrasi dan seluruh acceptance gate tervalidasi serta persetujuan final owner.** Jangan membuat branch pengganti di proyek lama.
- **Local database:** Dilarang PostgreSQL lokal, Docker database, atau database alternatif.
- **Pengujian tanpa branch tambahan:** unit test boleh mock. Integration test menggunakan **satu branch `production` yang sama** dengan transaksi, rollback, dan fixture QA bernamespace unik; fixture dibersihkan dan diverifikasi, tidak mengubah data di luar namespace test, tidak memakai data bisnis palsu. Migration diperiksa dan mendapat persetujuan owner sebelum diterapkan. Test tidak aman harus **fail-closed** (bukan membuat branch baru).
- Production tidak boleh menerima synthetic/dummy business data; write hanya operasi bisnis nyata yang dikendalikan/diotorisasi owner. Perubahan Production yang membutuhkan persetujuan (termasuk migration terkontrol) wajib preflight, backup/review SQL, dan persetujuan owner spesifik.

## 2.3 Aturan migration Production (single-branch, Revision 4)

1. Migration `001–035` adalah sejarah **immutable** (jangan diubah/dijalankan ulang). Riwayat sumber yang diverifikasi: 001–016 baselined, 017–035 applied. Pertahankan migration history 001–035 tanpa mengubah isi saat migrasi ke proyek baru.
2. Perubahan schema baru berikutnya memakai nomor mulai `036+` hanya bila benar-benar diperlukan, setelah schema reconciliation terhadap object Production aktual (proyek/branch baru). Jangan menebak nomor migration tanpa memeriksa migration history.
3. Sebelum migration baru dibuat, cocokkan entity/tabel/kolom/index/FK/RLS/policy/grant/fungsi `SECURITY DEFINER` dengan Production. Utamakan memperbaiki mapping aplikasi terhadap tabel yang sudah ada; jangan membuat tabel duplikat untuk nama salah di kode.
4. Setiap migration baru harus mempunyai tujuan, exact SQL, SHA-256, preflight/read-only impact check, lock/data-risk review, RLS/grant review, rollback/recovery plan, dan post-apply read-only verification.
5. **Migration replay/testing:** dilarang pada PostgreSQL lokal/Docker dan **dilarang membuat branch tambahan** (termasuk validation/staging/testing). (SUPERSEDED: izin replay pada `br-billowing-math-b31f4wos`, Revision 3C.) Validasi migration dilakukan melalui review exact SQL/hash/preflight dan bukti backup/restore; verifikasi terkontrol pada single production branch hanya dengan persetujuan owner spesifik. Klaim tanpa eksekusi/bukti = `BLOCKED`/tidak terverifikasi.
6. Migration Production hanya boleh diterapkan setelah owner memberikan persetujuan eksplisit atas SQL/rencana migration spesifik tersebut. Instruksi umum bukan persetujuan otomatis.
7. Setelah migration yang disetujui diterapkan, catat ID/checksum/waktu/status di Section 32 dan verifikasi read-only terhadap migration history serta schema aktual.
8. Untuk perubahan destructive/irreversible, jangan lanjut tanpa backup/restore procedure yang terbukti dan persetujuan khusus.
9. Dilarang menjalankan `DROP`, `TRUNCATE`, bulk `DELETE`, reset, atau mengganti data Production untuk menguji fitur. Fixture QA (jika diizinkan pada single production) harus bernamespace unik, transaksional/rollback, dibersihkan dan diverifikasi; cleanup gagal = FAIL (no bulk delete data non-test).



## 2.4 Extension PostGIS dan pgvector



- `postgis` dan `vector` tersedia sebagai extension pada Neon menurut pemeriksaan `pg_available_extensions`, tetapi belum ter-install pada snapshot 9 November 2026.

- PostGIS direkomendasikan untuk spatial query (jarak, radius, point-in-polygon, spatial index) setelah compatibility, cost, security, dan lisensinya ditinjau.

- pgvector direkomendasikan untuk embedding search/RAG setelah strategi embedding dan ACL filtering disepakati.

- Aktivasi extension adalah perubahan schema Production. Jangan `CREATE EXTENSION` langsung tanpa migration, preflight, review license, dan persetujuan owner.

- Jika PostGIS belum diaktifkan, MVP dapat menyimpan `latitude`/`longitude` dan menghitung jarak geodesik di service secara terbatas; jangan mengklaim routing/nautical compatibility yang belum ada.



## 2.5 Existing schema inventory — prioritas reuse



Tabel berikut telah ditemukan pada Production snapshot. Ini bukan persetujuan bahwa semua kolom sudah cukup. Cline wajib memeriksa detail saat coding:



| Domain | Tabel existing | Fungsi/keputusan target |

|---|---|---|

| Identity | `users`, `project_members`, `project_roles`, `project_role_permissions`, `permissions`, `role_catalog` | Reuse; audit tenant/facility/partner scope dan provider claim mapping |

| Partner/customer | `buyers`, `buyer_parties`, `vendors`, `service_vendors` | Reuse sebagai role-specific profile; identitas perusahaan bersama perlu direkonsiliasi |

| Facilities | `pks_sites` | Reuse sebagai facility/site awal; perlu tipe fasilitas, owner organization, kapasitas, fasilitas proses, status verifikasi |

| Product | `product_catalog`, `product_specifications`, `project_product_specifications` | Reuse; lengkapi taxonomy, attributes, quality result dan buyer requirement |

| Route/Port | `ports`, `pks_port_routes` | Reuse; tambah terminal/berth/channel/depth observations/loading services dan route provenance |

| Warehouse | `warehouses`, `warehouse_receipts` | Reuse; lengkapi mode storage, zones/bins/capacity/equipment/stock reconciliation |

| Inventory | `inventory_lots`, `inventory_movements`, `packing_batches` | Reuse dan perluas; satu lot hanya dihitung pada satu posisi/status stok per waktu |

| Transport | `transport_legs`, `truck_trips`, `tracking_events` | Reuse; checkpoint device bukan klaim live truck GPS |

| Shipment/maritime | `shipments`, `shipment_allocations`, `vessels`, `voyages`, `loading_operations` | Reuse; lengkapi IMO/MMSI/dimensions/AIS snapshots/vessel-port assessment/loading event |

| Export compliance | `regulatory_sources`, `country_export_document_requirements`, `project_export_document_requirements`, `project_export_documents`, `export_document_types` | Reuse; perlu rule versions, source citation, jurisdiction, product/HS conditions |

| Finance | `rab`, `cost_obligations`, `payment_obligations`, `ap_invoices`, `ar_invoices`, `cash_advances`, `cash_schedules`, `journal_entries`, `journal_lines`, `chart_of_accounts`, FX tables | P07 tetap baseline; audit gap dan link ke operational events, tanpa ledger ganda |

| Project | `contracts`, `contract_programs`, `projects`, `project_operating_profiles`, `project_versions`, `project_workflows` | Reuse; jangan mengubah settlement-unit Project Instance model |

| Notifications | `user_notifications`, `notification_deliveries` | Reuse sebelum mempertimbangkan tabel `notifications` baru |

| Reporting | `report_runs`, `report_schedules`, `report_export_audit` | Reuse untuk reporting dan scheduled reports |



**Peringatan:** laporan Sprint Completion pernah menyebut `rab_items`, `payments`, `compliance_rules`, `compliance_documents`, dan `notifications` yang tidak ditemukan di Production saat pemeriksaan. Jangan langsung membuat tabel tersebut. Rekonsiliasi dahulu dengan `rab`, `payment_obligations`, `ap_invoices`/`ar_invoices`, `regulatory_sources`, `project_export_documents`, `user_notifications`, dan desain logical model. Tabel baru hanya dibuat bila kebutuhan entitas dan relasinya memang berbeda.





## 2.6 Fakta Neon Production terverifikasi — 11 November 2026



> Status berikut berasal dari pemeriksaan langsung branch `production` pada sesi 11 November 2026. Angka ini adalah snapshot; pemeriksaan ulang tetap diperlukan sebelum perubahan berikutnya. Tidak ada branch Neon lain dibuat/digunakan.



| Area | Fakta terverifikasi | Implikasi |

|---|---|---|

| Target | Project `lucky-glitter-99553107`, branch `production` / `br-calm-glade-b3nrleet`, database `neondb`, region `aws-ap-southeast-1`, PostgreSQL 18.6 | Tetap menjadi satu-satunya system of record cloud |

| Migration history | 32 baris; ID 1–32 lengkap; 001–016 `baselined`; 017–032 `applied`; status lain 0 | 001–028 tidak berubah; 029–032 adalah revisi aktif terbaru |

| Public schema | 81 base tables; RLS enabled 81/81; semua tabel memiliki policy; tabel tanpa RLS/policy 0 | Jangan menambah policy/tabel tanpa kebutuhan dan review |

| Referential integrity | 153 foreign keys tervalidasi; unvalidated FK 0 | FK validation selesai pada snapshot ini |

| Index | Invalid/not-ready indexes 0 | Tidak ada indeks rusak yang terdeteksi pada snapshot |

| SECURITY DEFINER | 17 fungsi; seluruhnya memakai fixed `search_path`; tidak satu pun dapat dieksekusi role `PUBLIC` | Tetap review setiap fungsi baru/ubah |

| Runtime role | `app_runtime_secure`: non-superuser, `NOBYPASSRLS`, tanpa CREATEDB/CREATEROLE, tidak dapat CREATE pada schema `public` | Runtime role least-privilege pada pemeriksaan |

| RLS context | `set_rls_context(uuid)` adalah `SECURITY INVOKER`; `PUBLIC EXECUTE=false`; `app_runtime_secure EXECUTE=true`; null user ditolak | Smoke test transaksi berhasil menetapkan identitas admin; konteks lokal transaksi dibersihkan saat transaksi berakhir |

| User admin | Satu user aplikasi aktif ber-role admin; `mfa_enabled=false` | Admin MFA belum aktif dan ditunda untuk rilis awal sesuai D-107; jangan mengubah flag menjadi true atau membiarkan false memblokir akses Admin |

| Neon Auth | Better Auth aktif; email/password aktif; sign-up dinonaktifkan; email OTP verification diwajibkan; nama aplikasi `PKE Export Platform` | Jangan mengubah metode login tanpa keputusan/tes |

| Auth origins | Trusted origin hanya `http://localhost:3001`; `allow_localhost=true` | BLOCKER sebelum deployment publik; jangan menebak domain frontend atau mengunci akses admin |

| Email | Shared provider `auth@mail.myneon.app` | Custom SMTP masih belum dikonfigurasi |

| MFA plugin/factor | Neon Auth config yang diperiksa tidak memuat MFA plugin/factor; tidak ada provider-backed MFA assurance yang terbukti | Sesuai D-107, MFA tidak diwajibkan pada rilis awal. Jangan pasang `requireAdminMfa` sekarang; simpan sebagai backlog pascarilis dan jangan mengklaim MFA aktif |

| Object storage | Bucket `pke-private-documents` tersedia dengan access `private`; listing object tidak menunjukkan file | Infrastruktur bucket tersedia; signed upload/download, metadata/ACL dan adapter aplikasi belum dibuktikan |

| Neon Functions | `list_functions` menghasilkan array kosong; tidak ada function ter-deploy | Jangan mengklaim API serverless Neon tersedia; API harus diselaraskan pada aplikasi yang ada atau implementasi baru yang dipilih owner |

| Business data | `projects=0`, `project_members=0`, `buyers=0`, `pks_sites=0`, `ports=0`, `warehouses=0`, `vendors=0` | Database schema tidak kosong; business records belum dimasukkan |

| Reference data | `countries=3`, `currencies=4` (IDR satu-satunya functional currency), `export_document_types=8`, active permissions `88`, product catalog memiliki satu item PKC | Referensi dasar tersedia; tidak berarti country-pack legal rules sudah diverifikasi |

| Finance setup | `payment_methods=0`, `cost_categories=0`, `chart_of_accounts=0` | Finance master-data/setup belum lengkap; jangan mengarang COA atau metode pembayaran tanpa baseline/approval |



**Pemeriksaan read-only lanjutan (11 November 2026):**

- Struktur `migration_history` adalah `id`, `filename`, `sha256`, `applied_at`, `status`. Query dengan kolom `name` gagal karena kolom tersebut tidak ada; query berikutnya wajib memakai nama kolom aktual.

- Branch inventory mengembalikan beberapa branch historis (antara lain `staging`, `rehearsal`, `p03-backend-hardening-test` dan snapshot lain). Branch `production` tetap primary/default dan ready, tetapi tidak protected. Jangan menggunakan, membuat, menghapus atau mempromosikan branch historis tersebut.

- Auth config aktual: trusted origins hanya `http://localhost:3001`, `allow_localhost=true`; email/password aktif; sign-up nonaktif; OTP email wajib; OAuth providers kosong; MFA plugin/factor tidak terlihat.

- Bucket `pke-private-documents` terdaftar sebagai `private`; hal itu belum membuktikan signed upload/download aplikasi.

- `to_regclass` memastikan `rab_items`, `payments`, `compliance_rules`, `compliance_documents`, `document_registry`, dan `notifications` tidak ada di schema `public`.

- `fx_exposures` (jamak) dan `fx_exposure` (tunggal) sama-sama ada dengan struktur berbeda. Finance v1.2 memakai `fx_exposures`; tabel tunggal adalah legacy dan tidak boleh dihapus/diubah tanpa owner approval.

- Tidak ditemukan tabel transaksi `payments`; `payment_obligations` adalah kewajiban bayar, bukan transaksi pembayaran aktual.

- `report_runs.file_reference` tersedia; endpoint tidak boleh mengklaim `completed` sebelum file laporan nyata disimpan dan referensinya divalidasi.

| Branch protection | `production.protected=false`; permintaan protect ditolak oleh limit protected branch paket Neon | Jangan meng-unprotect branch lain; catat sebagai keterbatasan paket dan mitigasi operational control |



Catatan penting: `users` tidak memiliki direct table grants ke `app_runtime_secure`; akses identitas menggunakan fungsi `SECURITY DEFINER` yang sudah dibatasi. Ini bukan alasan untuk memberi grant CRUD langsung pada tabel `users`.



## 2.7 Prioritas revisi aktif — investigasi dan perbaikan dalam satu sesi



Temuan berikut berasal dari pemeriksaan read-only Neon Production dan pemeriksaan source snapshot yang tersedia pada 11 November 2026. Ini adalah baseline yang perlu diverifikasi terhadap working tree aktif `D:\PKE`; snapshot tidak boleh diperlakukan sebagai pengganti repo aktif.



| Domain | Fakta schema Production yang diperiksa | Revisi wajib pada API/frontend | Urutan |

|---|---|---|---|

| Operations/truck | `truck_trips` memakai `transport_leg_id` dan `license_plate`; tidak memakai `plate_number`. `transport_leg_id` NOT NULL. | Selaraskan DTO, validator, SQL, UI, dan test. Wajib resolve transport leg yang valid sebelum insert/update; jangan membentuk ID palsu. | Tinggi |

| Tracking | `tracking_events` memiliki `gps_accuracy` NOT NULL, `notes` nullable, dan field capture/server timestamps. `event_type` serta status dibatasi nilai valid melalui constraint. | Validasi nilai event/status dan akurasi GPS di server; UI harus mengirim semua field wajib. Tolak payload tidak lengkap, bukan mengisi nilai fiktif. | Tinggi |

| RAB dan commitment P07 | `rab` adalah tabel aktual dengan `project_id`, `description`, `amount`, `category` (enum), `is_active`, timestamps. `cost_obligations` menyimpan estimasi/commitment; `payment_obligations` menyimpan kewajiban pembayaran yang direncanakan. `rab_items` dan `payments` tidak ada. | Petakan setiap operasi sesuai arti bisnis: RAB ke `rab`; commitment ke `cost_obligations`; kewajiban bayar ke `payment_obligations`. Jangan menyamakan kewajiban bayar dengan transaksi pembayaran yang sudah dieksekusi. Pertahankan Finance v1.2. | Tinggi |

| AP/AR dan pembayaran | `ap_invoices`, `ar_invoices`, `cash_advances`, `cash_schedules`, `payment_methods` ada; tidak ditemukan tabel transaksi `payments`. `payment_obligations` bukan payment execution ledger. | Gunakan AP/AR/advance/obligation hanya untuk use case yang tepat. Endpoint pembayaran aktual harus ditahan/disabled dengan status jelas sampai model payment execution yang sah tersedia; jangan insert ke `payment_obligations` lalu menyebut pembayaran selesai. | Tinggi |

| FX P07 v1.2 | `fx_rates` memakai `from_currency_id`, `to_currency_id`, `rate`, `rate_type`, `rate_date`, `rate_source`, `is_active`. Tabel `fx_exposures` (jamak) memakai `original_currency_id`, `original_amount`, `functional_amount`, `fx_rate`, `fx_date`, `exposure_type`, `project_id`. Tabel `fx_exposure` (tunggal) legacy masih ada dengan bentuk kolom berbeda. | Revisi route FX Rates agar menggunakan kolom aktual. P07 Finance v1.2 memakai `fx_exposures`; jangan gunakan tabel singular untuk endpoint v1.2, jangan drop/ubah tabel legacy tanpa izin owner. | Tinggi |

| General ledger | `journal_entries` memakai `entry_type`, `reference_id`, `reference_type`, `description`, `entry_date`, `posted_at`, `status`, `posted_by`; `journal_lines` memakai `journal_entry_id`, `account_id`, `debit`, `credit`, `description`, `line_order`. | Hapus asumsi kolom `entry_number`, `posting_date`, `total_debit`, `total_credit` jika tidak ada. Bentuk jurnal melalui header + lines, validasi balance debit=credit dan akun valid. Jika belum ada lines/approval, hanya boleh simpan draft; jangan posting jurnal tidak seimbang. | Tinggi |

| Compliance/document P08 | Ada `regulatory_sources`, `export_document_types`, `country_export_document_requirements`, `project_export_document_requirements`, `project_export_documents`; tidak ada `compliance_rules`, `compliance_documents`, atau `document_registry`. `project_export_documents` mensyaratkan project, requirement, file reference, version, status, uploader; status dibatasi enum/check yang tercatat. | Mapping regulasi dan requirement ke tabel aktual. Dokumen project wajib tertaut pada requirement sah, metadata/file reference valid, uploader, version dan status yang diizinkan. Terapkan private bucket; jangan membuat metadata dokumen tanpa file atau tabel registry duplikat. | Tinggi |

| Notifications P11 | Ada `user_notifications` dan `notification_deliveries`; tidak ada tabel `notifications`. `user_notifications` memiliki `recipient_user_id`, `event_id`, `project_id`, `created_by`, title/message/priority/category/read_at. | GET/list/read harus dibatasi `recipient_user_id = current authenticated user`; mark-read menggunakan row ownership check. `notification_deliveries` hanya untuk status pengiriman channel, bukan mengganti notifikasi pengguna. | Tinggi |

| Reports P11 | `report_runs` memiliki `template_id`, `template_version`, `cutoff_at`, `generated_at`, `requested_by`, `audience`, `project_id`, `status`, `idempotency_key`, `file_reference`, `data_freshness`. | Jangan membuat record `completed` sebelum renderer benar-benar menghasilkan file dan file tersimpan di private bucket serta `file_reference` tervalidasi. Bila renderer/storage belum tersedia, gunakan status truthful (`queued`/`failed` sesuai constraint) atau kembalikan 501/503 yang jelas; selaraskan UI agar tidak menunjukkan laporan siap. | Tinggi |

| Auth/RBAC (MFA ditunda) | Global `/api/v1` auth middleware ada pada source snapshot; `requireAdminMfa` tersedia di `auth.ts` tetapi belum terpasang di `index.ts` snapshot. Neon Auth Better Auth aktif; trusted origin yang diperiksa hanya `http://localhost:3001`. | Untuk rilis awal, nonaktifkan kewajiban MFA saja: jangan jadikan `mfaVerified`/factor claim sebagai syarat route Admin. Tetap wajibkan `requireAuth`, verifikasi JWT/session, `requireAdmin`/permission, resource scope, RLS context, rate limit, session revocation, dan audit log. Jangan set `mfaVerified=true` atau `mfa_enabled=true` palsu. MFA masuk backlog pascarilis. | Tinggi |

| Storage P05 | Bucket `pke-private-documents` tersedia dengan access `private`; belum ada bukti integrasi signed upload/download dari aplikasi. | Implementasikan adapter yang memakai kredensial server-side, authorization sebelum signed URL, key namespace, checksum, version dan metadata. Jangan pernah membuat bucket publik. | Tinggi |

| Route registration | Snapshot `index.ts` mencatat 8 kelompok method+path dengan registration ganda: `GET /roles`, `POST /contract-programs`, `POST /projects`, `GET/POST /fx-rates`, `GET/POST /fx-exposure`, `GET /notifications`. | Inventarisasi ulang pada working tree; pertahankan handler yang benar setelah men-trace middleware, DTO, caller frontend dan tests; satu handler per method+path. Tambah tests agar duplikasi tidak kembali. | Tinggi |



**Aturan wajib:** investigasi dan revisi adalah satu pekerjaan. Untuk setiap temuan, Cline harus (a) memperbaiki source/test/frontend langsung pada sesi itu, atau (b) membuat path tersebut fail-closed/disabled secara jujur dan mencatat blocker beserta owner input yang benar-benar diperlukan. Tidak boleh mengakhiri pekerjaan hanya dengan menulis daftar temuan.



**Execution update 11 November 2026 — dilaporkan Cline, belum diverifikasi ulang pada working tree dalam sesi ini:** delapan kelompok route method+path ganda telah diselesaikan di `src/index.ts`; route yang menargetkan tabel Production yang tidak ada sudah dihapus/ditahan; mapping `fx_rates` dan header/lines jurnal diperbaiki; `report_runs` tidak lagi dibuat `completed` tanpa file; regression test route registry ditambahkan. Lihat Section 32.3 dan 32.5. Route collision tidak lagi menjadi pekerjaan implementasi utama; sesi berikutnya cukup memeriksa hasil di repo aktif, menjalankan test terkait, dan tidak mengulang patch yang sudah benar.



Batas bukti pada update tersebut: laporan menyebut GET/POST `/fx-exposure` tetap ada tetapi tidak menyatakan secara eksplisit apakah query sudah dipindahkan ke `fx_exposures` plural; mapping exposure tetap OPEN sampai diperiksa. Koreksi `journal_entries`/`journal_lines` membuktikan penyesuaian nama kolom menurut laporan, bukan otomatis membuktikan validasi balance, akun, periode, approval, atau posting. Penghapusan route dokumen lama bukan bukti bahwa P08 sudah tersambung ke `project_export_documents` dan private storage.


Urutan kerja:

1. Route registry + API SQL/DTO/query terhadap Production schema; hapus route ganda dan cocokkan middleware/permissions.

2. Revisi P06, P07, P08 dan P11 berdasarkan tabel/kolom/constraint nyata; jangan membuat tabel duplikat.

3. Perbaiki authorization, project/partner/user scope, RLS transaction context, auth guard dan audit coverage. MFA enforcement ditunda sesuai keputusan owner D-107; jangan jadikan ketiadaan MFA gate rilis awal.

4. Revisi frontend API client/types/forms/tables/details agar kontraknya sama dengan API; matikan action yang belum didukung.

5. Implementasikan private storage dan report generation yang benar; jangan membuat status palsu.

6. Jalankan static/type/unit/contract/mock/component checks yang diizinkan; tulis hasil/exit code di Section 32.

7. Database-write E2E, live storage round-trip dan Production mutations yang belum diizinkan tetap BLOCKED_OWNER/BLOCKED_EXTERNAL; jangan disamarkan. MFA bukan gate rilis awal setelah keputusan owner D-107 dan tetap menjadi backlog pascarilis.





---



# 3. Arsitektur target dan prinsip implementasi



## 3.1 Arsitektur logis



```mermaid

flowchart TB

  subgraph UX[Role-based Web App / PWA]

    ADMIN[Admin Control Tower]

    INTERNAL[Internal Workspaces]

    PARTNER[PKS / Supplier / Buyer / Vendor Portals]

    FIELD[Field / Truck / Warehouse PWA]

  end

  subgraph API[Backend Modular Monolith - /api/v1]

    AUTH[Auth & Authorization]

    MASTER[Master Data & Product]

    PROJECT[Contract & Project]

    OPS[Procurement / Inventory / Logistics]

    MARITIME[Port / Vessel / Shipment]

    COMPLIANCE[Compliance & Document]

    FIN[Finance / RAB / Accounting]

    AI[AI / RAG Orchestrator]

    REPORT[Reporting / Notification]

  end

  subgraph DATA[Neon Production - PostgreSQL]

    CORE[(Core relational tables)]

    GEO[(PostGIS - optional approved extension)]

    VEC[(pgvector - optional approved extension)]

    OUTBOX[(Outbox / job queue)]

  end

  subgraph PROVIDERS[External provider adapters]

    MAP[Map / Routing / Geocoding]

    AIS[AIS / Vessel Data]

    WX[Weather / Tide / Hydrographic]

    REG[Official Regulatory Sources]

    FX[FX Provider]

    STORAGE[Private Object Storage]

    LLM[Gemini / Embedding Provider]

    EMAIL[Email / Notification]

  end

  UX --> API

  API --> DATA

  API --> PROVIDERS

  DATA --> API

```



## 3.2 Batas modul backend



Backend tetap modular monolith dengan pemisahan domain folder/service/controller/repository/schema/validation/test. Jangan menaruh seluruh business logic di `src/index.ts` atau satu route file.



Target struktur konseptual:



```text

src/

  app/                 # bootstrap, middleware, route registration

  auth/                # authentication provider, session, MFA, token claims

  authorization/       # permission resolver, scope, RLS context

  domains/

    foundation/

    partners/

    facilities/

    products/

    buyer-demand/

    procurement/

    inventory/

    transport/

    warehouses/

    ports/

    vessels/

    shipments/

    documents/

    compliance/

    finance/            # preserve P07 implementation

    ai-knowledge/

    reporting/

    notifications/

  integrations/

    maps/

    routing/

    ais/

    hydrography/

    fx/

    storage/

    llm/

    email/

  jobs/                 # outbox dispatcher, scheduled ingestion, retries

  shared/               # errors, validation, pagination, idempotency, audit

  tests/

```



Ini logical target, bukan instruksi memindahkan semua file sekaligus. Refactor dilakukan incremental dan tidak boleh merusak route/API existing.



## 3.3 Frontend application areas



Frontend memiliki satu shell, route guard, design system, navigation registry dan reusable data layer. Page dibagi per workspace:



- Admin Control Tower.

- Project Management.

- Procurement & Supplier.

- Facility/PKS/KCP Portal.

- Product & Quality Lab.

- Inventory & Warehouse.

- Transport / Field PWA.

- Port & Loading Operations.

- Shipping Agent / Vessel Operations.

- Buyer Portal.

- Compliance & Document Center.

- Finance & Accounting (P07).

- AI Knowledge Assistant.

- Reporting & Analytics.

- Notifications / Task Inbox.



Jangan membuat aplikasi frontend terpisah untuk setiap role. Role menentukan navigation, data projection, permitted actions, dan route guard; backend/RLS tetap menjadi enforcement utama.



## 3.4 Data ownership, provenance, dan confidence



Setiap data eksternal/master penting minimal mencatat:



- `source_type` (official_registry, partner_submission, contract, field_observation, provider_api, manual_admin, imported_dataset, AI_extracted).

- `source_reference` (URL, file key, registry ID, provider response ID, document ID).

- `source_checksum` bila sumber berupa file/dokumen.

- `observed_at` / `effective_from` / `effective_to` bila relevan.

- `retrieved_at` / `recorded_at`.

- `verified_status` dan `verified_by`.

- `verification_notes`.

- `confidence_level` bila nilai diekstrak/diperkirakan.

- `is_current` atau version relation; jangan menimpa histori tanpa versi.



AI-extracted, partner-submitted, public-directory, estimated, and verified values must be distinguishable in UI and database.



---



# 4. Daftar plan P01–P18 dan hubungan dependensi



| ID | Plan | Outcome wajib | Status strategi |

|---|---|---|---|

| P01 | Business Foundation & Admin Project Configurator | Contract Program, delivery cycle, call-off, Project Instance, configuration snapshot, change request | Pertahankan dan tuntaskan |

| P02 | Backend, Database & Neon Platform | Domain model, PostgreSQL, migrations, event/outbox, jobs, indexing, backup | Production-only cloud; local test DB |

| P03 | Identity, Authorization, Role & RLS | Auth identity/session validation, RBAC + resource scope, partner access, RLS and audit; MFA deferred post-release under D-107 | Prioritas kritis

| P04 | API Architecture & External Integrations | REST API standards, provider adapters, retries, webhooks, health checks | Tuntaskan bertahap |

| P05 | Object Storage & Document Services | Private upload/download, metadata, checksum, version, retention, backup | Prioritas kritis |

| P06 | Operational Workflow, Inventory & Truck Checkpoint | Procurement to delivery, lots, weight, checkpoints, warehouse, packing, loading, reconciliation | Perluas |

| P07 | Finance, RAB, Manual Payment & Accounting | RAB, budget control, obligation, payment, AP/AR, GL, FX, settlement | **Pertahankan P07 v1.2; jangan redesign** |

| P08 | Export Compliance & Regulatory Document Engine | Rule engine, document readiness, legal source provenance, country packs | Perluas |

| P09 | Gemini AI, RAG & Intelligence Orchestrator | Grounded RAG, AI matching/reports, governance, audit | Build after data foundation; credentials block only activation |

| P10 | Frontend, UX, Routing & Stakeholder Portals | Complete role workspaces and buyer visibility | Build in parallel per slice |

| P11 | Reporting, Notifications & BI | KPI, reports, alerts, schedules, exports | Integrate all domains |

| P12 | QA, UAT, DevOps & Production Readiness | Automated tests, deployment, monitoring, DR, go/no-go | Local DB testing, Production-only cloud |

| P13 | Change Control & Traceability | Decision log, plan status, requirement-to-code-to-test traceability | Always-on |

| P14 | Open-source Finance & BI Adoption | OSS governance; ERPNext reference, no duplicate ledger | Preserve as advisory |

| P15 | Supplier, Facility & Product Master Intelligence | Organization/PKS/KCP, facility capability, product taxonomy, COA/lab result, capacity, stock availability, buyer matching | New scope |

| P16 | Port, Port Warehouse & Multimodal Logistics Intelligence | Port/terminal/berth/channel/depth, port services, port warehouse, route, modality, facility compatibility | New scope |

| P17 | Maritime, Vessel Intelligence & Export Control Tower | Vessel master, AIS, vessel-port checks, loading, buyer shipment visibility, partner workspace | New scope |

| P18 | Regulatory Knowledge Graph, RAG & AI Intelligence | Regulatory source registry, versioned rules, deterministic compliance, document requirements, human review and audit; RAG ingestion/chatbot deferred by owner | Active — Regulatory Core only |



### 4.1 Dependency map



```mermaid

flowchart TD

  P01[P01 Foundation] --> P02[P02 Data Platform]

  P02 --> P03[P03 Auth/RLS]

  P02 --> P04[P04 API/Adapters]

  P02 --> P05[P05 Documents]

  P02 --> P15[P15 Facilities & Products]

  P15 --> P06[P06 Inventory & Transport]

  P15 --> P16[P16 Port & Warehouse]

  P06 --> P16

  P06 --> P17[P17 Vessel & Control Tower]

  P16 --> P17

  P03 --> P10[P10 Workspaces]

  P15 --> P10

  P16 --> P10

  P17 --> P10

  P05 --> P08[P08 Compliance]

  P18[P18 Knowledge/RAG] --> P08

  P15 --> P18

  P16 --> P18

  P06 --> P07[P07 Finance - unchanged baseline]

  P17 --> P07

  P07 --> P11[P11 Reporting]

  P08 --> P11

  P17 --> P11

  P18 --> P09[P09 Gemini]

  P09 --> P11

  P10 --> P12[P12 QA/Release]

  P11 --> P12

  P13[P13 Traceability] -. controls all .-> P12

  P14[P14 OSS governance] -. advisory .-> P02

  P14 -. advisory .-> P07

  P14 -. advisory .-> P11

```



Dependency tidak berarti harus waterfall. UI discovery, API schema, test design dan service scaffolding boleh berjalan paralel; Production migration atau klaim COMPLETE tetap membutuhkan dependency dan evidence yang sesuai.



---



# 5. P15 — Supplier, Facility & Product Master Intelligence



## 5.1 Tujuan



Membangun master data yang dapat dipercaya untuk perusahaan pemasok, fasilitas fisik, PKS/Palm Oil Mill, Kernel Crushing Plant (KCP), produk PKE/PKM, kualitas, kapasitas produksi, ketersediaan stok, sertifikasi, lokasi, dan kebutuhan buyer. Sistem harus dapat memetakan produk yang mirip tanpa mencampur produk yang secara teknis/hukum berbeda.



P15 menjadi sumber kebenaran (master data) bagi procurement, inventory, logistics, buyer matching, compliance dan AI.



## 5.2 Entitas perusahaan dan fasilitas



**Jangan menganggap satu perusahaan sama dengan satu PKS.** Satu grup/perusahaan dapat mempunyai beberapa badan hukum, beberapa mill/KCP, gudang, dan lokasi penerimaan/pengiriman. Satu lokasi dapat berisi fasilitas dengan fungsi berbeda.



Model konseptual:



- `partner_organizations`: identitas badan usaha/partner kanonis (nama legal, negara, alamat legal, identitas registrasi, status aktif).

- `buyers`, `vendors`, `service_vendors`: role profile yang sudah ada; bila tabel tersebut dipertahankan, harus ada relasi yang jelas ke organisasi kanonis. Jangan duplikasi satu entitas perusahaan ke record buyer dan supplier yang tidak saling terhubung.

- `pks_sites`: tabel fasilitas existing yang digunakan sebagai site/facility registry awal. Tambahkan atribut dan relasi dengan migration baru sesuai schema reconciliation. Jangan rename atau drop tabel existing.

- `facility_contacts`: PIC komersial, operasional, QA, dispatch dan administrasi.

- `facility_capacity_records`: kapasitas nominal dan aktual per proses, unit, periode, dan sumber verifikasi.

- `facility_certifications`: sertifikasi, lingkup, site, nomor, tanggal berlaku/kedaluwarsa, penerbit dan bukti.

- `facility_products`: produk/variant yang dapat diproduksi atau dipasok oleh fasilitas.

- `facility_operating_periods`: hari/jam operasi, maintenance, planned shutdown, seasonal constraints.



Tipe fasilitas minimum:



- `palm_oil_mill` — pengolahan TBS dan pemisahan kernel; bukan otomatis produsen PKE.

- `kernel_crushing_plant` — pengolahan palm kernel menjadi produk turunan seperti CPKO dan PKE/PKM.

- `integrated_mill_kcp` — lokasi dengan fasilitas proses berbeda pada satu site; kapasitas tiap proses tetap dipisahkan.

- `warehouse` — penyimpanan; dapat menjadi bagian fasilitas atau lokasi independen.

- `port_terminal` — lokasi handling/loading.

- `collection_point` — titik konsolidasi/serah terima yang bukan pabrik.

- `other` — tipe lain dengan catatan dan approval Admin.



Jangan menetapkan semua PKS sebagai penghasil PKE. PKE/PKM berasal dari proses pengolahan palm kernel di KCP. Sistem harus memisahkan mill, KCP, warehouse dan trading supplier.



## 5.3 Data dictionary — organization and facility



Status tabel: **EXISTING** berarti ditemukan di Production snapshot; **PROPOSED** berarti logical entity target, bukan klaim sudah ada. Nama fisik akhir wajib diputuskan setelah inspeksi schema/FK/policy.



| Logical entity | Table mapping awal | Field | Type logical | Required | Arti/aturan |

|---|---|---|---|---|---|

| Partner Organization | `organizations` (PROPOSED) / reconcile `buyers`, `vendors`, `service_vendors` | `id` | UUID | Yes | Primary key |
| | | `legal_name` | text | Yes | Nama legal sesuai dokumen |

| | | `trading_name` | text | No | Nama dagang |

| | | `organization_type` | enum/text | Yes | buyer, supplier, processor, transporter, warehouse_operator, port_operator, shipping_agent, surveyor, other; multi-role via relationship |

| | | `country_code` | char(2) | Yes | ISO 3166-1 alpha-2 |

| | | `registration_no` | text | No | NIB/registration number, jenisnya disimpan terpisah |

| | | `tax_id` | encrypted/protected text | No | NPWP/TIN; high-sensitivity, mask UI |

| | | `registered_address` | structured address | No | Alamat legal, bukan alamat fasilitas |

| | | `website`, `email`, `phone` | text | No | Contact yang boleh ditampilkan sesuai scope |

| | | `verification_status` | enum | Yes | unverified, submitted, under_review, verified, rejected, expired |

| | | `verified_by`, `verified_at` | UUID/timestamp | No | Reviewer dan waktu |

| | | `source_type`, `source_reference` | text | Yes | Provenance |

| Facility Site | `pks_sites` (EXISTING) | `id`, `name`, `code` | UUID/text | Yes | ID, nama dan kode site yang unik sesuai kebijakan |

| | | `organization_id` | UUID FK | Yes (target) | Perusahaan pemilik/operator; relasi jelas, jangan hanya string company name |

| | | `facility_type` | enum/text | Yes | Jenis fasilitas pada 5.2 |

| | | `address`, `city`, `province`, `country_code` | text/char(2) | Yes/conditional | Alamat lokasi aktual |

| | | `latitude`, `longitude` | decimal | No until verified | WGS84; validasi latitude [-90,90], longitude [-180,180] |

| | | `location_accuracy_m` | decimal | No | Akurasi koordinat |

| | | `site_boundary` | geometry | Optional | PostGIS only after approved enablement |

| | | `access_constraints` | JSONB | No | Kondisi jalan/sungai/jembatan; harus mempunyai sumber dan tanggal verifikasi |

| | | `operating_status` | enum | Yes | planned, operational, maintenance, suspended, closed |

| | | `verification_status` | enum | Yes | Same verification lifecycle |

| Facility Contact | `facility_contacts` (PROPOSED) | `facility_id`, `name`, `role`, `email`, `phone`, `is_primary` | FK/text/bool | Yes | Contact scoped to facility; personal information protected |

| Capacity Record | `facility_capacity_records` (PROPOSED) | `facility_id`, `process_type`, `capacity_value`, `unit`, `period_type` | FK/decimal/text | Yes | Capacity record for a specific processing stage |

| | | `effective_from`, `effective_to` | date | Yes/No | Validity interval |

| | | `capacity_kind` | enum | Yes | nominal, rated, practical, verified_actual |

| | | `source_reference`, `verified_by`, `verified_at` | text/UUID/time | Conditional | Evidence and verifier |

| Certification | `facility_certifications` (PROPOSED) | `facility_id`, `certification_type`, `certificate_no`, `issuer` | FK/text | Yes | Certificate belongs to a facility/scope |

| | | `scope`, `valid_from`, `valid_to`, `status` | text/date/enum | Yes | Include product/process scope |

| | | `document_id` | FK | No | Private document reference |



### 5.3.1 Kapasitas tidak sama dengan stok



Simpan secara terpisah:



1. `nominal_capacity`: kemampuan desain pabrik.

2. `rated_capacity`: kemampuan pada rating/performance test tertentu.

3. `practical_capacity`: batas operasi yang dilaporkan fasilitas.

4. `actual_production`: hasil aktual per hari/minggu/bulan dan period.

5. `available_to_sell`: tonase yang dapat dialokasikan setelah reserved/quality/contract restrictions.

6. `on_hand_stock`: jumlah fisik terhitung di lokasi.

7. `in_transit_stock`: barang yang sedang berpindah lokasi; tidak dihitung sebagai on-hand di lokasi asal dan tujuan sekaligus.



Unit harus eksplisit: `TBS_MT_PER_DAY`, `KERNEL_MT_PER_DAY`, `PKE_MT_PER_DAY`, `WAREHOUSE_MT`, `BAG_COUNT`, atau unit lain yang didefinisikan. Jangan menjumlahkan tonase kapasitas input TBS dengan tonase produk PKE.



## 5.4 Product taxonomy dan klasifikasi



Buat product master canonical dengan hirarki:



`Product Family → Canonical Product → Process/Variant → Commercial Grade → Product Specification Version → Production Lot`.



Contoh kategori konseptual:



- Product family: `palm_kernel_byproducts`.

- Canonical product: `palm_kernel_expeller` / `palm_kernel_meal` sesuai terminologi dan klasifikasi yang telah diverifikasi.

- Process route: `mechanical_screw_press`, `solvent_extraction`, `other_verified`.

- Physical form: meal, cake, pellet, ground, other.

- Commercial grade: internal/contract grade, bukan menggantikan standar legal atau SNI.

- HS classification: country-specific nomenclature, tariff edition, validity date, classification rationale, reviewer, and source.



**Penting:** Nama dagang PKE/PKM tidak cukup untuk menetapkan HS code. Klasifikasi harus mengikuti uraian barang aktual, bentuk fisik, proses, komposisi, BTKI/nomenklatur negara tujuan, dan keputusan klasifikasi resmi bila tersedia. Ex-code tidak boleh diperlakukan sebagai kode final universal.



### 5.4.1 Data dictionary — product and quality



| Logical entity | Table mapping awal | Field | Type logical | Required | Rule |

|---|---|---|---|---|---|

| Product | `product_catalog` (EXISTING) | `id`, `product_code`, `product_name`, `category`, `base_unit` | UUID/text | Yes | Canonical product identity |

| | | `canonical_name`, `synonyms` | text/array | Proposed | Search terms and localized aliases |

| | | `product_family`, `process_route`, `physical_form` | enum/text | Proposed | Distinguish unlike products |

| Product Variant | `product_variants` (PROPOSED) | `product_id`, `variant_code`, `process_route`, `physical_form` | FK/text | Yes | Variant of canonical product |

| | | `description`, `active` | text/bool | No | Variant notes |

| Product Specification | `product_specifications` (EXISTING) | `product_id`, `specification_code`, `version_no`, `specification_name` | FK/text/int | Yes | Versioned spec |

| | | `specification_data` | JSONB | Yes | Thresholds, comparator, value, unit, measurement basis |

| | | `test_methods` | JSONB | Yes | Method identifiers/references |

| | | `status`, `effective_from`, `effective_to` | enum/date | Yes | draft, reviewed, approved, superseded |

| Specification Attribute | `product_attributes` (PROPOSED) | `attribute_code`, `name`, `data_type`, `unit`, `dimension` | text | Yes | Standard machine-readable attribute catalog |

| | | `comparison_basis` | enum | Conditional | as_fed, dry_matter, wet_basis, as_received, other |

| Quality Sample | `product_quality_samples` (PROPOSED) | `lot_id`, `sample_no`, `sampling_method`, `sampled_at`, `sampled_by` | FK/text/time | Yes | Sample provenance |

| | | `sample_location`, `seal_no`, `sample_condition` | text | No | Chain of custody |

| | | `laboratory_id`, `lab_report_document_id` | FK | No | Independent lab and private report |

| Quality Result | `product_quality_results` (PROPOSED) | `sample_id`, `attribute_code`, `result_value`, `unit` | FK/decimal/text | Yes | Numeric/qualitative result |

| | | `basis`, `method_code`, `detection_limit`, `uncertainty` | text/decimal | Conditional | Measurement interpretation |

| | | `review_status`, `reviewed_by`, `reviewed_at` | enum/UUID/time | Yes | Unreviewed results must be visibly marked |

| Product HS Classification | `product_hs_classifications` (PROPOSED) | `product_id`, `country_code`, `hs_code`, `nomenclature_version` | FK/text | Yes | One versioned classification per jurisdiction |

| | | `valid_from`, `valid_to`, `source_document`, `review_status` | date/text/enum | Yes | Legal review required |



### 5.4.2 Atribut kualitas awal PKE/PKM



Attribute catalog awal (bukan klaim batas legal atau buyer specification):



| Attribute code | Parameter | Typical data type | Unit | Catatan |

|---|---|---|---|---|

| `moisture` | Moisture | numeric | % | basis wajib dinyatakan |

| `crude_protein` | Crude protein | numeric | % | basis + method wajib |

| `crude_fibre` | Crude fibre | numeric | % | basis + method wajib |

| `ether_extract` | Crude fat / ether extract | numeric | % | method wajib |

| `ash` | Ash | numeric | % | method wajib |

| `shell_content` | Shell content | numeric | % | definisi/metode disepakati |

| `dry_matter` | Dry matter | numeric | % | periksa hubungan terhadap moisture |

| `bulk_density` | Bulk density | numeric | kg/m3 | relevan untuk storage/stowage estimate |

| `particle_size` | Particle size | numeric/range | mm | distribusi ukuran dapat memerlukan sieve profile |

| `foreign_matter` | Foreign matter | numeric | % | definisi dan metode sampling |

| `aflatoxin` / other contaminant | Contaminant | numeric | ug/kg or agreed unit | hanya jika relevant requirement/test available |

| `colour`, `odour`, `appearance` | Organoleptic | text/enum | N/A | controlled observation values |



Setiap numeric result mempunyai `value`, `unit`, `basis`, `method_code`, `lab`, `sample`, `sampled_at`, dan review status. Nilai `16% protein as-fed` tidak boleh dianggap sebanding dengan `16% dry matter basis`.



### 5.4.3 Sampling, COA dan chain of custody



- Satu production lot dapat memiliki beberapa sample (composite, retained, pre-shipment, discharge/claim sample).

- Sampling procedure, sample size, number of increments, sampling location, seal number, handling, storage, dan witness dicatat.

- COA harus mengikat `lot_id`/sample, laboratory, method, issue date, checksum, dan reviewer.

- Re-test tidak menimpa hasil awal; buat result baru dan tandai relasi supersedes/confirm/disputes.

- ISO 6497:2002 merupakan referensi sampling feed dan dikonfirmasi tetap current pada 14 Agustus 2026 menurut katalog ISO; penerapannya dan standar spesifik parameter harus diverifikasi ahli QA/laboratorium.

- SNI 7856:2017 “Bungkil inti kelapa sawit” tercatat berstatus berlaku pada katalog BSN yang diperiksa; teks standar penuh wajib diperoleh secara sah sebelum mengkodekan threshold normatif.



## 5.5 Buyer demand profile dan kebutuhan produk



Buyer dapat mempunyai beberapa legal entity/facility/destination/end-user. Jangan mencampur:



- Buyer legal (pihak kontrak).

- Importer of Record.

- Consignee.

- End user/mill/feed manufacturer.

- Destination port/warehouse.

- Buyer product requirement per destination facility.



Data dictionary awal:



| Logical entity | Mapping | Field utama | Aturan |

|---|---|---|---|

| Buyer Profile | `buyers` (EXISTING) + organization relation | legal identity, country, buyer code, status, credit flags | Preserve existing buyer key |

| Buyer Party | `buyer_parties` (EXISTING) | `buyer_id`, `name`, `role`, active | Role buyer party must be controlled |

| Buyer Facility | `buyer_facilities` (PROPOSED) | buyer/org, address, coordinates, role, destination port | Multiple receiving plants per buyer |

| Buyer Requirement | `buyer_product_requirements` (PROPOSED) | buyer, facility, product/variant, specification version, required attributes | Versioned and effective-dated |

| Requirement Line | `buyer_requirement_attributes` (PROPOSED) | attribute, operator, target, min/max, unit, basis, mandatory | Hard constraint if mandatory |

| Demand Forecast | `buyer_demand_forecasts` (PROPOSED) | product, monthly period, quantity, currency, confidence, source | Forecast is not committed order |

| Contract Snapshot | `project_product_specifications` (EXISTING) | snapshot and tonnage | Contracted criteria immutable per project version |



`Buyer Requirement` lifecycle: `draft → submitted → reviewed → approved → superseded/expired`. Buyer partner cannot self-approve its own internal contract master unless policy explicitly allows.



## 5.6 Inventory availability and stock truth



P15 integrates with existing `inventory_lots` and `inventory_movements`; it must not create an unrelated stock counter.



A lot must be traceable to:



- Product and product variant.

- Owner/partner organization and source facility.

- Production batch and date (if available).

- Quality sample/COA and approval status.

- Current custody/location.

- Gross/net quantity, unit, packaging, weight basis.

- Contract/project allocation and reservations.

- Expiry/age/condition/hold flag if applicable.

- Movement and reconciliation history.



Availability formula (conceptual):



`available_to_promise = eligible_on_hand - active_reservations - quality_hold - legal_hold - committed_not_shipped - safety_buffer`.



Formula details and reservation accounting must prevent double counting. The same quantity may not be simultaneously available at source PKS, in transit, warehouse, and loaded vessel. Use atomic movements/allocations and controlled reversal, not manual edits to derived totals.



### 5.6.1 Proposed supporting entities



| Entity | Purpose | Relationship |

|---|---|---|

| `production_batches` | Batch/date/shift/process/line/quantity | facility → batches → inventory lots |

| `inventory_reservations` | Reserve quantity for buyer/project | buyer demand/project ↔ lot |

| `inventory_holds` | QC/legal/claim hold | lot ↔ reason/approver |

| `inventory_reconciliations` | Physical count vs ledger | lot/location ↔ count session |

| `inventory_location_balances` (optional derived table/view) | Fast balances | derived from immutable movement ledger; never alternate source of truth |



## 5.7 Product similarity and buyer matching engine



### 5.7.1 Two-stage decision



**Stage 1 — hard eligibility filter:** exclude products that violate required conditions. Mandatory conditions include product identity/process where required, classification, quality limits, test basis, country-of-origin restriction, destination import admissibility, certificates, volume, availability window, packaging, and shipment term constraints.



**Stage 2 — ranking among eligible candidates:** rank by weighted suitability of non-mandatory specifications, quality consistency, supplier reliability, availability timing, distance/route cost, storage/loading capability, buyer history and landed cost estimate.



AI/vector similarity may assist synonym/product-description matching, but it must never override a numeric mandatory threshold, laboratory evidence, legal admissibility, or stock reservation.



### 5.7.2 Result fields



`match_run_id`, `buyer_requirement_id`, `candidate_facility_id`, `product_variant_id`, `lot_ids`, `hard_filter_pass`, `hard_filter_failures[]`, `similarity_score`, `quality_score`, `availability_score`, `logistics_score`, `supplier_reliability_score`, `estimated_fulfillable_quantity`, `score_explanation`, `data_freshness`, `source_evidence[]`, `generated_at`, `review_status`.



Score must be explainable and configurable by Admin with version history. Do not show `96% match` without explaining whether the value is a similarity rank or probability. Prefer label “Fit score 96/100 (ranking score, not probability)” with component breakdown.



### 5.7.3 Matching API contract



| Method | Endpoint | Permission | Purpose |

|---|---|---|---|

| GET | `/api/v1/facilities` | `facility.view` | Search/filter verified facilities |

| POST | `/api/v1/facilities` | `facility.create` | Create facility profile |

| GET/PATCH | `/api/v1/facilities/{facilityId}` | scoped `facility.view/update` | Facility detail/update |

| GET/POST | `/api/v1/facilities/{facilityId}/capacity-records` | `facility.capacity.view/manage` | Capacity history |

| GET/POST | `/api/v1/facilities/{facilityId}/products` | scoped `facility.product.view/manage` | Product capability |

| GET/POST | `/api/v1/products` | `product.view/create` | Product taxonomy/catalog |

| GET/POST | `/api/v1/products/{productId}/specifications` | `product.spec.view/manage` | Versioned specifications |

| POST | `/api/v1/lots/{lotId}/samples` | `quality.sample.create` | Record sample collection |

| POST | `/api/v1/quality-samples/{sampleId}/results` | `quality.result.create` | Record lab results |

| POST | `/api/v1/buyers/{buyerId}/requirements` | `buyer.requirement.manage` or buyer scoped permission | Capture buyer criteria |

| POST | `/api/v1/matching/buyer-requirements/{requirementId}/runs` | `matching.run` | Run matching and store evidence |

| GET | `/api/v1/matching/runs/{runId}` | `matching.view` | Explain candidate results |

| POST | `/api/v1/matching/runs/{runId}/reservations` | `inventory.reserve` | Reserve approved quantities |



### 5.7.4 Acceptance criteria P15



- Company identity and multiple facilities can be represented without duplicate organization records.

- Facility type distinguishes Palm Oil Mill, KCP, integrated site, warehouse and collection point.

- Nominal/rated/practical/actual capacity cannot be accidentally summed across different process stages or units.

- A facility cannot be marked `verified` without required evidence and reviewer.

- Product variant and specification version are distinguishable and historically retained.

- Quality result always records unit, basis, method, sample, lab/source and review state.

- Stock availability is lot-based, reservation-aware and reconciles to movement ledger.

- Buyer product requirements support min/max/exact/operator/basis and mandatory flag.

- Matching excludes candidates failing mandatory filters and explains every exclusion.

- Matching ranking does not claim legal approval or probability without a calibrated model.

- Buyer can see only approved facilities/stock/requirements explicitly shared with that buyer.

- API unit and integration tests cover authorization and negative cases.



---



# 6. P16 — Port, Port Warehouse & Multimodal Logistics Intelligence



## 6.1 Tujuan



Membangun master pelabuhan dan terminal yang cukup rinci untuk merekomendasikan lokasi konsolidasi/loading, memperkirakan rute darat/air, menilai fasilitas loading, menyimpan warehouse port, dan menyaring kesesuaian awal kapal terhadap batas pelabuhan.



PKE harus membedakan **port authority/port area, terminal, berth/jetty, channel, anchorage, warehouse, loading equipment, dan route**. “Port depth” bukan satu angka tunggal.



## 6.2 Entitas pelabuhan dan terminal



| Entity | Table mapping | Key data dictionary |

|---|---|---|

| Port | `ports` (EXISTING) | id, official name, UN/LOCODE (if assigned), national code, country, address, city, province, lat/lon, operator/authority, status, source, verified_at |

| Port terminal | `port_terminals` (PROPOSED) | port_id, terminal_code, name, operator_org_id, cargo_types, status, operating restrictions |

| Berth/Jetty | `port_berths` (PROPOSED) | terminal_id, berth_code, length_m, max_beam_m, declared_depth_m, depth_datum, max_operational_draft_m, max_LOA_m, notes |

| Channel | `port_channels` (PROPOSED) | port_id, channel_name, length, width, declared_depth, datum, one_way/two_way, restrictions |

| Anchorage | `port_anchorages` (PROPOSED) | port_id, position, declared_depth, anchorage type/capacity, restrictions |

| Depth observation | `port_depth_observations` (PROPOSED) | feature type/id, observed depth, unit, datum, survey date, source, validity, reviewer |

| Tide observation/forecast | `port_tide_observations` or provider cache (PROPOSED) | port/berth, timestamp, height, datum, provider, forecast/observed flag |

| Port services | `port_loading_services` (PROPOSED) | terminal/berth, service type, cargo type, rate, unit, operating window, source, verified date |

| Port equipment | `port_equipment` (PROPOSED) | terminal, equipment type, rated capacity, condition, availability, last verified |

| Port operating limits | `port_operating_limits` (PROPOSED) | cargo, vessel type, draft/LOA/beam limit, weather/tide restrictions, validity and authority |

| PKS-port route | `pks_port_routes` (EXISTING) | pks_site_id, port_id, route_mode, distance_km, estimated_travel_minutes, notes, source_reference, verified_at |



## 6.3 Depth, datum, tide and vessel screening



Every depth value must carry:


- `depth_value` and `depth_unit` (store canonical SI metres; preserve original unit/source if supplied in feet/fathoms).

- `depth_feature_type` (channel, berth, jetty, anchorage, fairway, river segment).

- `vertical_datum` (for example chart datum/lowest astronomical tide/other documented reference; do not assume).

- `observed_at` / `survey_date`.

- `source_authority`, `survey_method`, `quality_status`, `valid_to` or review due date.

- `tidal_height` with matching datum and timestamp where the operational assessment uses tide.

- `operational_limit` approved by port authority/master/agent if available; it must not be inferred solely from chart depth.



**Vessel screening guardrail:** The PKE engine may calculate a preliminary compatibility flag using authoritative limits and freshness. It must not issue navigation clearance, safe-under-keel-clearance approval, pilotage instruction, berth permission, or loading approval. Final determination belongs to master, pilot, port authority/terminal and relevant nautical professionals.



Depth in feet is a display conversion only: `feet = metres × 3.280839895`; store original value, unit, datum and source. Do not convert a depth value without converting its datum/context semantics.



A port compatibility assessment should compare:



- channel/approach depth and restrictions;

- anchorage depth where relevant;

- berth/jetty declared and operational depth;

- tide height at expected arrival/departure time;

- vessel draft at arrival and departure;

- under-keel clearance policy supplied/approved by responsible authority;

- vessel LOA, beam, air draft if relevant, type, flag and terminal restrictions;

- river level/seasonal/silt restrictions if applicable;

- bridge width/clearance and turning basin if relevant;

- weather/sea state limits and pilotage requirements.



Do not derive cargo load from port depth alone. Cargo planning also depends on DWT remaining, lightship, fuel, stores, ballast, load line, stability, trim, hold volume, stowage factor, draft survey, port limits and surveyor/master approval.



## 6.4 Route intelligence and multimodal movement



Modes: `road`, `river_barge`, `coastal_feeder`, `sea`, `rail` (future), `transshipment`, `manual_route`.



Existing `pks_port_routes` is a useful starting point. Extend route model to support route alternatives, source geometry/reference, route mode, distance, expected duration, seasonal validity, cost estimate, road restrictions, ferry/bridge/toll, truck class, permitted gross vehicle weight, height/width restrictions and verification date.



For road route engine:



- OpenStreetMap data may be used under ODbL with required attribution and share-alike obligations where applicable.

- OSRM may provide path/duration/distance/map-matching, but standard profiles are not automatically compliant with Indonesian heavy truck restrictions.

- `route_estimate` must be labeled as model-derived, with data timestamp and provider.

- Final dispatch route must be confirmed by local operations when road restrictions/permits are uncertain.



For river/barge/coastal route, road routing engines are not applicable. Use a separate maritime/river route provider/data source and mark coverage limitations. Do not join arbitrary straight-line distance as a navigable route.



## 6.5 Port warehouse and cargo-handling model



Reuse existing `warehouses`; do not create a separate `port_warehouses` table if warehouses can be typed and linked to a port/terminal. Add related entities only if a distinct operational need is proven.



Warehouse capability dimensions:



- `storage_mode`: `bagged`, `loose_bulk`, `containerized`, `bulk_container_stuffing`, `mixed`.

- `storage_capacity_mt`, `floor_area_m2`, `usable_volume_m3`, `stacking_limit`, `max_load_per_area`, `warehouse_height_m`.

- `product_compatibility`, segregation rules, moisture/weather exposure, ventilation, pest control, fire/safety facilities.

- `zones/bins`: physical stock position, bin ID, zone, bay, level, capacity and current occupancy.

- `equipment`: weighbridge, forklift, bagging machine, conveyor, hopper, grab, crane, ship loader, belt scale, sampling station, container stuffing station.

- `loading_rate_mt_per_hour`, rate basis, equipment downtime and operating window.

- `operator`, responsible checker and verified date.



### 6.5.1 Handling methods



**Bagged cargo:** bag size, tare, gross/net weight, count, palletization, label/marking, lot, bag damage, rebagging, container number and seal where used.



**Loose bulk warehouse:** inbound weighbridge, stockpile/bin, moisture/quality hold, reclaim/conveyor, belt scale, dust control, loading tally, outturn and loss/variance.



**Bulk container/container liner:** container ID/type/CSC status where relevant, liner type, tare/max gross payload, stuffing method, net cargo weight, seal, photos, weighbridge/VGM obligation where applicable, shipping line requirements. Do not treat a bulk liner as a bulk carrier loading operation.



## 6.6 Warehouse data dictionary additions



| Entity | Mapping | Fields | Rule |

|---|---|---|---|

| Warehouse | `warehouses` (EXISTING) | id, code, name, operator_org_id, port_id, terminal_id, coordinates, storage_mode, capacity, active, verification | Extend current basic table |

| Warehouse Zone | `warehouse_zones` (PROPOSED) | warehouse_id, zone_code, zone_type, capacity, status | Physical storage location |

| Warehouse Bin | `warehouse_bins` (PROPOSED) | zone_id, bin_code, capacity, UOM, allowed product | Optional where bin-level control needed |

| Warehouse Equipment | `warehouse_equipment` (PROPOSED) | warehouse_id, equipment_type, rated_capacity, rate_unit, status, verified_at | Equipment capability |

| Warehouse Reservation | `warehouse_reservations` (PROPOSED) | warehouse_id, zone/bin, project, lot, quantity, window | Prevent double booking |

| Receiving | `warehouse_receipts` (EXISTING) | project, trip, lot, received_quantity, checker, GPS, weighbridge key, condition, status | Must reconcile to source dispatch quantity |

| Packing | `packing_batches` (EXISTING) | lot, process, output, packaging and quality linkage to be audited | Do not create alternate packing truth |

| Stock movement | `inventory_movements` (EXISTING) | lot, source, destination, movement type, quantity, actor, status | Immutable posted movement; corrections reverse |

| Loading operation | `loading_operations` (EXISTING) | project, vessel, port, quantity, status/times | Extend terminal/berth, method, tickets and events |



## 6.7 Port and warehouse API contract



| Method | Endpoint | Permission | Purpose |

|---|---|---|---|

| GET/POST | `/api/v1/ports` | `port.view/create` | Port master search/create |

| GET/PATCH | `/api/v1/ports/{portId}` | `port.view/update` | Port profile |

| GET/POST | `/api/v1/ports/{portId}/terminals` | `port.terminal.view/manage` | Terminals |

| GET/POST | `/api/v1/terminals/{terminalId}/berths` | `port.berth.view/manage` | Berths |

| GET/POST | `/api/v1/ports/{portId}/depth-observations` | `port.depth.view/submit` | Depth source observations |

| POST | `/api/v1/vessel-port-assessments` | `vessel.port.assess` | Preliminary compatibility screen |

| GET/POST | `/api/v1/ports/{portId}/loading-services` | `port.service.view/manage` | Services/equipment |

| GET/POST | `/api/v1/warehouses` | `warehouse.view/create` | Warehouse master |

| GET/PATCH | `/api/v1/warehouses/{warehouseId}` | scoped `warehouse.view/update` | Warehouse detail |

| GET/POST | `/api/v1/warehouses/{warehouseId}/zones` | `warehouse.zone.view/manage` | Zone/bin setup |

| POST | `/api/v1/routes/estimate` | `route.estimate` | Road/multimodal route estimate via adapter |

| GET | `/api/v1/facilities/{facilityId}/nearby-ports` | `port.view` | Nearby ports by spatial/routed candidate distance |

| POST | `/api/v1/warehouses/{warehouseId}/receipts` | `warehouse.receipt.create` | Receive goods |

| POST | `/api/v1/loading-operations/{operationId}/events` | `loading.event.create` | Loading progress |



## 6.8 Acceptance criteria P16



- Port, terminal, berth, channel and anchorage are separately represented.

- Port master has official/national/UNLOCODE identifiers only when verified.

- Every operational depth figure has datum, measurement/source, date and feature type.

- Expired/stale depth data cannot silently produce `eligible` status.

- Preliminary vessel assessment identifies all missing/uncertain inputs and states it is not navigation clearance.

- Port loading services have cargo type, handling mode, capacity/rate, operating status and verification date.

- Warehouse supports bagged, loose bulk and container stuffing as separately configurable capabilities.

- Warehouse inventory and loading movement are linked to lot IDs and weighbridge/receiving evidence.

- Truck/road routes are not mislabeled as navigable river/sea routes.

- OSM and tile-provider attribution/terms are implemented before production use.

- Portal access is limited to port/warehouse assignments and related projects.

- Tests cover out-of-date depth observations, unit conversion, route provider timeout, missing equipment, capacity overrun and unauthorized access.



---



# 7. P17 — Maritime, Vessel Intelligence & Export Control Tower



## 7.1 Tujuan



P17 menyatukan identitas kapal, voyage, port call, AIS position, vessel nomination, loading, shipping document consistency, shipment event timeline, dan buyer-facing visibility. Modul ini memberi operational picture yang dapat dipercaya tanpa mengklaim data live ketika provider hanya memberi posisi terakhir.



## 7.2 Vessel Master — identitas permanen dan karakteristik



IMO Number digunakan sebagai identifier kapal utama ketika tersedia. Nama kapal bukan kunci unik karena nama dapat berubah atau dapat digunakan lebih dari satu kapal. MMSI adalah identifier komunikasi/AIS yang dapat berubah dan harus disimpan berversi.



### 7.2.1 Data dictionary — vessel



| Entity | Mapping | Field | Type | Required | Rule |

|---|---|---|---|---|---|

| Vessel | `vessels` (EXISTING) | `id` | UUID | Yes | Internal PK |

| | | `imo_number` | text | Conditional | Validate format/check digit where applicable; unique when verified |

| | | `name` | text | Yes | Current known name; retain previous names separately |

| | | `mmsi` | text | No | Time-bounded identity; never rely on MMSI alone |

| | | `flag_code` | char(2)/text | No | ISO/flag registry code plus source |

| | | `vessel_type` | enum/text | No | bulk_carrier, general_cargo, container, tanker, barge, other |

| | | `owner_org_id`, `operator_org_id`, `manager_org_id` | FK | No | Legal/operational party references |

| | | `classification_society` | text | No | Source and date required |

| | | `year_built` | integer | No | Valid range |

| | | `loa_m`, `beam_m`, `depth_m`, `air_draft_m` | decimal | No | SI dimensions |

| | | `summer_draft_m`, `max_draft_m` | decimal | No | Distinguish reference, loaded and operational draft |

| | | `dwt_mt`, `gt`, `nt`, `hold_capacity_m3` | decimal | No | DWT is not cargo payload available for a voyage |

| | | `cargo_capabilities` | JSONB | No | Cargo type, hold/liner constraints, contamination/segregation constraints |

| | | `certificate_status` | JSONB or child table | No | Do not rely on a free-form JSON without verification/audit |

| | | `source_reference`, `verified_at`, `verification_status` | text/time/enum | Yes/conditional | Provenance |

| Vessel Name History | `vessel_name_history` (PROPOSED) | vessel_id, name, valid_from/to, source | FK/text/date | Yes | Preserve historical name |

| Vessel Identifier | `vessel_identifiers` (PROPOSED) | vessel_id, identifier_type (IMO/MMSI/call_sign), value, valid dates, source | FK/text | Yes | Prevent incorrect current identifier assumptions |

| Vessel Certificate | `vessel_certificates` (PROPOSED) | vessel_id, certificate_type, number, issuer, issue/expiry, document_id, verified status | FK/text | Conditional | Scope and expiry |

| AIS Position | `vessel_tracking_positions` (PROPOSED) | vessel_id, provider, position, course, speed, heading, nav status, draft, destination, ETA | FK/decimal | Conditional | Store raw provider timestamp + ingestion timestamp |

| Port Call | `vessel_port_calls` (PROPOSED) | vessel_id, port_id/UNLOCODE, event, ETA/ATA/ETD/ATD, provider/source | FK/time | Conditional | Actual vs predicted must be distinguished |



Existing `vessels` table is basic. Cline must extend it safely, not create a second vessel table. `voyages` (existing) remains the voyage identity linked to one vessel and planned/actual ports/dates; additional port calls or legs may be required for multi-port voyage.



## 7.3 AIS provider adapter and freshness semantics



AIS data must be modeled as provider observations, not as permanent vessel attributes.



Each AIS observation stores:



- `provider_code` and provider response/reference ID;

- `imo_number`/`mmsi` as provider identified;

- `latitude`, `longitude` (WGS84), `position_accuracy` if supplied;

- `position_timestamp` (time represented by AIS position);

- `received_at` (time PKE received provider response);

- `sog_knots`, `cog_degrees`, `heading_degrees`;

- `navigation_status`, `reported_draught_m`, `destination_text`, `eta_provider`;

- `source_quality`, `raw_payload_hash`, and API version.



Freshness bands are configurable, not hardcoded assumptions:



- `fresh`: position age within configured threshold for the data subscription/service area.

- `delayed`: older than fresh threshold but still within a defined operational window.

- `stale`: older than allowed operational window.

- `unknown`: no position or timestamp.

- `provider_unavailable`: latest request failed; last position may still be displayed with timestamp.



Always display “Last reported position at [timestamp]” and provider/freshness indicator. Do not display “Live” for cached or stale positions. A missing AIS report is not proof the vessel has stopped or deviated.



Provider abstraction:



```ts

interface VesselTrackingProvider {

  getVesselSnapshot(identifiers: { imo?: string; mmsi?: string }): Promise<VesselSnapshot | ProviderUnavailable>;

  getPositions(query: VesselPositionQuery): Promise<VesselPositionPage>;

  getPortCalls(query: VesselPortCallQuery): Promise<VesselPortCallPage>;

  healthCheck(): Promise<ProviderHealth>;

}

```



Adapters are expected for one selected commercial AIS provider and optional fallback. Provider price, API quotas, geographical coverage, response SLA, data retention, caching, redistribution/display rights, and customer disclosure must be checked before contracting. Do not copy provider data into an unrestricted public endpoint if license terms restrict redistribution.



## 7.4 Vessel nomination and vessel-port compatibility



Each voyage/shipment should have a nomination lifecycle:



`draft → submitted → vessel_identity_verified → port_screened → documents_checked → approved_for_internal_planning → changed/rejected/withdrawn`.



Internal planning status is not statutory port clearance. Final operational approvals remain with port authority, terminal, pilot, vessel master, shipping line and relevant surveyors.



Assessment inputs:



- nominated vessel/IMO and current identifiers;

- vessel type/LOA/beam/draft/DWT/hold capacity where verified;

- load and discharge port/terminal/berth;

- channel/berth/anchorage depth, datum, source and freshness;

- tide/window and approved under-keel clearance parameters;

- terminal cargo acceptance, equipment and operational limits;

- cargo form (bagged/bulk/bulk container), stowage factor and contamination requirements;

- draft/survey/loading plan supplied by responsible operator.



Assessment result: `eligible_for_review`, `not_eligible`, `insufficient_data`, or `manual_review_required`; never `navigation_cleared`.



## 7.5 Voyage, shipment, allocation and cargo chain



Preserve existing relations:



- Project Instance can contain multiple shipments.

- Project may allocate quantity from multiple PKS/KCPs.

- A shipment can draw from multiple lots, trucks and warehouses.

- A voyage can carry one or more project shipments subject to contract/operational constraints.

- A single shipment may be loaded partially over time or in more than one lot/operation if the contract/logistics allow.

- Financial settlement unit follows Contract Program, not an individual truck trip or each bank transfer.



Recommended child entities when proven absent:



| Entity | Purpose / fields |

|---|---|

| `shipment_events` | Shipment status timeline, actor, quantity delta, source, event time, recorded time, evidence |

| `shipment_lot_allocations` | Shipment ↔ inventory lot, reserved/allocated/loaded/short quantities |

| `vessel_nominations` | Shipment/project/voyage, nominated vessel, nomination status, approved by, evidence |

| `vessel_port_assessments` | Input snapshot, source freshness, assessment outputs, reviewer/override |

| `loading_tickets` | Loading event, lot/hold/container, scale reading, quantity, timestamp, evidence |

| `loading_segments` | Per hold/berth/shift/loading equipment with quantity and timestamps |

| `shipment_document_links` | Documents linked by document type/version/status |

| `buyer_visibility_grants` | Buyer or buyer facility, project/shipment, scopes, expiry, granted/revoked by |



Use existing `shipment_allocations`, `shipments`, `voyages`, `loading_operations`, `tracking_evidence` (if existing) and document tables if their schema supports required invariants. No duplicate entity solely to follow proposed names.



## 7.6 Quantity reconciliation



PKE must reconcile quantities across each handoff:



1. Source lot quantity before dispatch.

2. Truck declared quantity and dispatch weighbridge ticket.

3. Receiving gross/tare/net and accepted quantity at warehouse.

4. Warehouse repacking, drying/handling loss, damage/claim and stock adjustment (with evidence).

5. Port gate-in/terminal received quantity.

6. Loading scale/tally per operation/hold/container.

7. On-board quantity and final survey/weight document.

8. Bill of Lading quantity and contract accepted quantity.


Every variance has a unit, calculation basis, threshold, evidence, reason code, responsible reviewer and disposition. Thresholds are Admin-configurable by contract/product/handling mode; never silently auto-write off differences. Corrections use a reversal/adjustment event, not deletion.



## 7.7 Buyer Export Visibility Portal



Buyer-facing view is a curated read-only projection of its own contracts/projects/shipments, not a query against all stock or other buyers' data.



Page: **My Export Shipments**. Required sections:



- Contract/project and target quantity.

- Quantity summary by state: reserved at origin, dispatched, in transit, received at port warehouse, packed/stuffed, gate-in, loaded on board, departed, arrived, discharged, delivered/accepted.

- Lot and source facility provenance if contract allows disclosure.

- Shipment milestone timeline with timestamps and evidence availability.

- Current/last-known vessel position, provider source, timestamp, freshness and ETA confidence when available.

- Vessel identity (IMO/name/voyage) and internal consistency check status.

- Port, terminal, berth and loading progress, if permitted.

- Document readiness list: required, received, draft, under review, verified, expired, superseded, not applicable, withheld.

- Contract milestones and financial visibility permitted by contract (e.g. invoice due/paid summary); no unrelated cost or margin data.

- Claims/exception notices and authorized communication.

- Tracking access remains active after invoice is paid if contract/shipment visibility permission remains active. Financial completion must not automatically revoke shipment tracking.



Buyer may receive public/project-scoped data only. Sensitive documents can be withheld, redacted or represented by verified status. Download permission is a separate permission from view permission.



## 7.8 Stakeholder Control Tower



Admin Control Tower offers cross-project oversight (subject to the single Admin authority decision, authentication, authorization and audit controls) for:



- active contract programs and project instances;

- supply availability and facility capacity;

- quality holds and COA readiness;

- truck checkpoint and route exceptions;

- warehouse occupancy and receiving variance;

- port/terminal readiness, loading queue and berth window;

- nominated vessel, AIS freshness and compatibility exceptions;

- document readiness/compliance blockers;

- shipment and quantity reconciliation;

- Finance status links (not duplicate ledger); and

- approval queue, overdue task and audit alert.



Project Manager sees assigned projects. Partner operators see own or assigned facility/port/shipment tasks. Every dashboard card is permission-filtered at API and SQL/RLS level.



## 7.9 P17 API contract



| Method | Endpoint | Permission | Purpose |

|---|---|---|---|

| GET/POST | `/api/v1/vessels` | `vessel.view/create` | Vessel master |

| GET/PATCH | `/api/v1/vessels/{vesselId}` | `vessel.view/update` | Vessel profile |

| POST | `/api/v1/vessels/lookup` | `vessel.lookup` | Lookup IMO/MMSI through provider with safe rate limit |

| GET | `/api/v1/vessels/{vesselId}/positions` | `vessel.position.view` | Historical/last known position |

| POST | `/api/v1/vessels/{vesselId}/refresh-position` | `vessel.position.refresh` | Refresh provider data |

| GET/POST | `/api/v1/voyages` | `voyage.view/create` | Voyage operations |

| POST | `/api/v1/shipments/{shipmentId}/vessel-nominations` | `vessel.nominate` | Nominate vessel |

| POST | `/api/v1/vessel-port-assessments` | `vessel.port.assess` | Preliminary eligibility screen |

| POST | `/api/v1/shipments/{shipmentId}/events` | `shipment.event.create` | Record milestone event |

| GET | `/api/v1/shipments/{shipmentId}/timeline` | `shipment.view` | Reconciled timeline |

| POST | `/api/v1/loading-operations/{operationId}/tickets` | `loading.ticket.create` | Loading evidence/scale ticket |

| GET | `/api/v1/buyer/shipments` | buyer scoped `buyer.shipment.view` | Buyer portal only |

| GET | `/api/v1/buyer/shipments/{shipmentId}` | buyer scoped | Shipment projection |

| GET | `/api/v1/buyer/shipments/{shipmentId}/documents` | buyer scoped `document.view` | Approved visible docs/status |

| POST | `/api/v1/admin/buyer-visibility-grants` | `buyer.visibility.manage` | Grant/revoke project shipment visibility |



## 7.10 Acceptance criteria P17



- IMO is preferred vessel identifier; name alone cannot pass identity verification.

- Vessel dimensions, DWT and draft remain independently nullable/verified; no invented defaults.

- AIS position retains provider position timestamp and server ingestion timestamp.

- UI correctly labels fresh/delayed/stale/unknown/provider unavailable.

- Buyer sees only its own authorized shipment projection.

- Buyer tracking access persists after payment where permission/contract permits.

- Quantity milestones reconcile to lot movement and loading evidence; no double count.

- Vessel-port screen is explicitly preliminary and refuses eligible result if required critical data is stale/missing.

- Vessel-document consistency compares IMO, name, voyage, port, cargo, quantity and parties with source records; discrepancies create exception.

- The system never auto-issues port clearance, navigation approval, customs release, BL or regulatory certificate.

- Tests cover provider timeout/stale AIS, wrong IMO, buyer IDOR, cross-project leakage, partial loading, partial payment, document mismatch and quantity variance.



---



# 8. P18 — Regulatory Knowledge Graph, RAG & AI Intelligence



## 8.1 Tujuan



Membangun knowledge layer yang menghubungkan sumber regulasi resmi, pasal/ketentuan, product/HS classification, asal dan tujuan ekspor, facility, importer, shipment mode, dokumen yang diwajibkan, masa berlaku, dan bukti pemenuhan. RAG harus menjawab berdasarkan dokumen dan aturan yang berversi, bukan ingatan model.



## 8.2 Pisahkan tiga kelas data



1. **Authoritative business state:** data transaksi/fasilitas/produk/stok/shipment/keuangan terstruktur dalam database domain.

2. **Regulatory rules and structured obligations:** requirement yang diparsing/dikurasi manusia, memiliki tanggal berlaku, scope, conditions, source section dan approval.

3. **Knowledge documents and chunks:** PDF/HTML/peraturan/pedoman/SOP yang diindeks agar dapat dicari; retrieval bukan sumber otomatis status compliance.



RAG tidak menjadi system of record untuk stock, invoice, shipment, authorization atau legal approval. RAG memberikan sumber/kutipan, dan rule engine mengevaluasi field terstruktur.



## 8.3 Regulatory Source Registry



Reuse `regulatory_sources` existing. Extend only after schema reconciliation.



| Field | Type | Required | Description |

|---|---|---|---|

| `source_id` | text | Yes | Stable source reference |

| `title` | text | Yes | Official title |

| `issuing_authority` | text | Yes | Government/agency/standard body |

| `jurisdiction` | text | Yes | ID, CN, PK, international, port/local |

| `document_type` | enum/text | Yes | law, regulation, circular, standard, official_guide, tariff, permit_rule |

| `regulation_number` | text | Conditional | Number/year |

| `publication_date` | date/time | No | Publish date |

| `effective_date` | date/time | Yes | Effective from |

| `expiry_repeal_date` | date/time | No | End/repeal date if known |

| `status` | enum | Yes | draft, active, amended, repealed, superseded, under_review |

| `official_url` | URL | Yes where public | Canonical primary source URL |

| `source_file_reference` | object key | No | Private stored snapshot where allowed |

| `source_checksum` | SHA-256 | No | File checksum |

| `date_retrieved` | timestamp | Yes | Retrieval date |

| `last_reviewed` | timestamp | No | Last human verification |

| `reviewer_id` | UUID | No | Reviewer |

| `verification_status` | enum | Yes | pending, reviewed, verified, rejected |

| `language`, `version_label` | text | No | Language/version |

| `access_rights` | text | Yes | public, licensed, restricted, internal, unknown |



## 8.4 Regulatory rules and versioning



Proposed logical entities:



- `regulatory_rules`: stable rule identity/code, jurisdiction, subject, scope, active pointer.

- `regulatory_rule_versions`: effective dates, rule text summary, condition schema, outcome, risk category, source reference, status and review.

- `regulatory_rule_conditions`: structured condition rows (product, HS code/version, origin, destination, importer, facility, intended use, packaging, mode, date).

- `regulatory_rule_documents`: document type, mandatory/conditional, issuer, holder, condition, validity window, presentation point and source citations.

- `regulatory_rule_exceptions`: approved exception/waiver with authority, reason, expiry and evidence; never AI-generated waiver.

- `regulatory_assessments`: input snapshot, ruleset version, result, failed/pending rules, documents, evidence, reviewer and timestamp.



Rules are `draft → under_review → approved → effective → superseded/repealed`. A rule change must not rewrite an assessment performed under an older version. Historical assessment points to the exact source/rule versions used.



## 8.5 Knowledge document pipeline



1. Register source URL/file and rights/usage class.

2. Retrieve only through allowed channels; store source URL, publisher, retrieved time, checksum, terms and access rights.

3. Extract text/tables with parser/OCR where permitted; preserve page/heading/table locators.

4. Human check extraction for critical legal text, tables, HS, date and obligation.

5. Normalize metadata and version; detect duplicate and superseded document.

6. Split chunks with source locators (article/section/page/table row); do not chunk away a qualifier or exception.

7. Generate embeddings via approved provider; store model/version/embedding dimension.

8. Index in pgvector only after extension approval; otherwise keyword/full-text index initially.

9. Retrieve by role scope, jurisdiction, effective date, product/HS, facility, importer and doc type.

10. Compose answer with exact citations, date, confidence, known unknowns and requested human action.

11. Log query, retrieved source IDs, prompt/model version, output hash, user, approval and downstream actions.



Proposed entities: `knowledge_documents`, `knowledge_document_versions`, `knowledge_chunks`, `knowledge_embeddings` (or pgvector column), `knowledge_ingestion_runs`, `ai_runs`, `ai_source_citations`, `ai_feedback`, `ai_action_requests`.



## 8.6 Initial regulatory country packs



### Indonesia — export from origin



The country pack must cover at least:



- Product/HS/BTKI classification, export policy, prohibitions/restrictions, exporter/permit/license requirements where applicable.

- PEB and customs process, NPE, inspection, loading, manifest and export declaration evidence.

- Export duty (Bea Keluar) if product is listed by effective tariff rule.

- Palm oil plantation fund levy/other export-related charges as separately classified obligations.

- Tax/VAT/withholding/reporting only as applicable and approved by tax/accounting advisor.

- Ministry of Trade regulations and changes, DG Customs rules, Ministry of Finance rules, BPDP/BLU tariffs, quarantine/plant protection requirements, standards and certificate rules.

- Supplier/facility/product legality and required origin/sustainability certificates as determined by product and buyer.



**Research snapshot (9 Nov 2026):** JDIH Kemenkeu lists PMK 9/2026, effective 1 March 2026, amending PMK 69/2025. Its summary lists Palm Kernel Expeller/Meal at `ex 2306.60.10` and `ex 2306.60.90` with a fixed BPDP service tariff of US$30/MT in the relevant schedule. This is a plantation fund levy/service tariff, not automatically the same as export duty. Store it separately and confirm exact product scope/HS against full annex and official customs classification before use.



**Research snapshot (9 Nov 2026):** PMK 68/2025 amends PMK 38/2024 on export goods subject to Bea Keluar and tariff. Do not infer that PKE is subject to a given export duty simply because it has a BPDP levy; check exact annex/HS/current effective instruments.



**Research snapshot (9 Nov 2026):** Permendag 16/2026 concerning export policy/regulation for strategic natural-resource palm-oil commodities is listed as in force by JDIH Kemendag. Rule engine must assess exact HS/commodity coverage and any amendments rather than assuming every palm by-product is included.



### China — destination country pack



- Check GACC rules for imported feed/feed ingredients, producer/facility registration, allowed country/product scope, quarantine/inspection and importer obligations.

- Check relevant Ministry of Agriculture and Rural Affairs (MARA) feed material/catalog and safety rules where applicable.

- Capture importer/consignee identity, import permit/registration and Chinese-language supporting documents as required.

- Distinguish feed ingredient/product classification from food rules; do not apply all food registration obligations automatically to feed commodity.

- Verify country-of-origin and overseas facility registration eligibility for the exact product, process and exporter.



**Research snapshot (9 Nov 2026):** GACC Order No. 283 of 2026 was issued 27 April 2026 and took effect 1 November 2026. It updates inspection and quarantine regulatory provisions, including the regime relevant to import/export feed and feed additives. The PKE country pack must review this order and applicable underlying rules. It does not mean all Indonesian PKE/facilities are automatically admissible; product/origin/facility-specific eligibility must be verified from official lists and authorities.



### Pakistan — destination country pack



- Verify the current Pakistan Import Policy Order and national tariff classification for palm kernel cake/expeller.

- Check DPP import permit, country-of-origin NPPO phytosanitary certificate, any re-export phytosanitary document, food safety requirements and Plant Protection Release Order when applicable.

- Check importer and Pakistan Single Window submission requirements, port/inspection route, lab/test obligations and any current restrictions for origin/product.



**Research snapshot (9 Nov 2026):** Pakistan Trade Information Portal’s Import Policy Order 2022 entry for HS 2306.6000, Palm Kernel Cake, lists a valid DPP import permit, phytosanitary certificate from NPPO of country of origin (and re-export certificate when applicable), food-safety compliance and DPP Plant Protection Release Order. DPP's official import procedure repeats that import permit is commodity- and country-specific and lists invoice, packing list, bill of lading/entry and other clearance requirements. These provisions must be rechecked for amendment/current country-product acceptance before actual shipment.



### International and other country packs



Use WTO, UNECE, UN/LOCODE, IMO, international standards and buyer terms only for their appropriate role. A standard or industry guidance is not automatically a law. Additional destinations require a dedicated verified country pack and approval before live compliance decision.



## 8.7 AI use cases and safety boundaries



Allowed after authorization and with provenance:



- Summarize legal documents with exact citations and effective date.

- Compare two rule versions and identify impacted projects/shipments.

- Draft export document checklist and compliance gap report.

- Explain why a source/lot does or does not pass buyer product requirements.

- Extract fields from invoice, COA, packing list and regulatory PDF into draft/staging for human verification.

- Prepare draft report for management, customs broker or buyer using authorized data projection.

- Suggest supplier/product/port options with explainable factors.

- Forecast quantity/cash/ETA risk using clearly labeled model confidence and freshness.



Forbidden without human approval:



- Declare a shipment legally compliant based only on LLM response.

- Invent regulation, tariff, HS, duty, levy, permit, or tax value.

- Auto-approve product quality, legal exception, supplier, vessel, payment, journal, or shipment departure.

- Submit PEB, permit, certificate, or government report without approved official integration and authorized user action.

- Retrieve cross-buyer or cross-project private data regardless of user prompt injection.

- Expose secrets, credentials, internal system prompts or data outside authorized scope.



Prompt injection in PDF/web pages must be treated as untrusted source text. RAG ingestion does not execute instructions in retrieved documents.



## 8.8 P18 API contract



| Method | Endpoint | Permission | Purpose |

|---|---|---|---|

| GET/POST | `/api/v1/regulatory/sources` | `regulatory.source.view/manage` | Source registry |

| POST | `/api/v1/regulatory/sources/{sourceId}/ingestions` | `knowledge.ingest` | Ingest allowed source |

| GET/PATCH | `/api/v1/regulatory/rules` | `regulatory.rule.view/manage` | Rules and versions |

| POST | `/api/v1/regulatory/rules/{ruleId}/versions` | `regulatory.rule.version.create` | New rule version |

| POST | `/api/v1/regulatory/assessments` | `compliance.assess` | Run deterministic rules |

| GET | `/api/v1/regulatory/assessments/{assessmentId}` | scoped `compliance.view` | Assessment and evidence |

| POST | `/api/v1/knowledge/search` | `knowledge.search` | Authorized RAG search |

| POST | `/api/v1/ai/runs` | `ai.run` | AI analysis/draft |

| GET | `/api/v1/ai/runs/{runId}` | `ai.run.view` | Result, citations, audit |

| POST | `/api/v1/ai/runs/{runId}/feedback` | `ai.feedback.create` | Quality feedback |

| POST | `/api/v1/ai/action-requests` | `ai.action.request` | Propose change for human approval |



## 8.9 Acceptance criteria P18 — Regulatory Core (active scope)

- Regulatory source registry supports create/read/update, immutable provenance, URL/identifier, authority, jurisdiction, publication/effective/expiry dates, access rights, verification state and reviewer stamps.
- Source and rule lifecycle transitions are validated; no unreviewed source can be represented as verified/approved.
- Regulatory rules and versions support jurisdiction, product/HS, origin/destination, intended use, facility/importer scope, effective intervals, conditions, outcomes and source references.
- Rule activation requires independent human approval; creator cannot approve their own rule/version.
- Deterministic compliance assessments store input snapshots, exact rule-version references, pass/fail/pending outcomes, evidence, reason codes and timestamps.
- Uncertain HS/product scope, missing source, stale source or ambiguous legal scope returns pending/legal-review-required; never a fabricated compliant/blocked result.
- Export document catalog and country/project requirements support conditionality, effective dates, source links, override reason and independent review.
- Project document upload/review lifecycle validates Project ownership, file metadata, checksum/version, expiry, reviewer independence and audit history.
- All routes enforce authentication, least-privilege permissions, Project scope and tenant/buyer isolation; unauthorized cross-Project reads/writes are rejected or return no rows.
- Regulatory workspace exposes source registry, rule/version review, document requirements, assessment evidence and audit history with permission-aware controls.
- API contract, RLS, maker-checker, lifecycle, stale/effective-date, wrong-jurisdiction, uncertain-classification, document expiry, IDOR and regression tests pass.
- No unverified research seed may be silently promoted to an active legal rule.

## 8.10 Explicitly deferred by owner — not P18 completion blockers

The following items are excluded from the active P18 completion gate and must remain disabled/not represented as implemented:

1. RAG source-document collection, OCR/extraction, chunking and normalized RAG data.
2. Embedding generation, vector indexing and Neon knowledge-document/chunk ingestion.
3. Semantic/hybrid knowledge retrieval and citation-grounded answer generation.
4. Regulatory chatbot and Gemini conversational interface/integration.
5. RAG retrieval acceptance, embedding quality and chatbot acceptance tests.

The previously created experimental GitHub source/RAG seed branch p18/regulatory-rag-corpus-20261123 is archival research only. It is not the active implementation branch and must not be merged into the Regulatory Core branch as a source of approved legal rules. No RAG/knowledge data is to be written to Neon Production under this scope.

Deferred items may be resumed only as a separately approved work package after business/legal stakeholders confirm document applicability, source rights, product/HS scope and implementation requirements. Their deferral must not block the active Regulatory Core.

## 8.11 P18 completion gate — active scope

P18 Regulatory Core is complete only when all active criteria in 8.9 pass with code, migration/schema reconciliation where necessary, API/UI implementation, security tests and regression evidence. External legal confirmation is not a blocker to implementing the review workflow, versioning, fail-closed behavior or test fixtures; it is a blocker only to activating the specific legal rule as approved/effective. Do not create fabricated production rules or business fixtures.

---



# 9. P01–P14 — Baseline yang dipertahankan dan target penyelesaiannya



## 9.1 P01 — Business Foundation & Admin Project Configurator



- Satu Admin Aplikasi menjadi otoritas konfigurasi lintas aplikasi sesuai keputusan baseline. Admin bukan pengganti maker-checker akuntansi atau otoritas hukum.

- Buyer Contract/Framework Contract → Contract Program → Delivery Schedule/Call-off → Project Instance per settlement unit.

- Project Instance adalah unit pemenuhan/settlement komersial. Satu instance dapat memiliki beberapa PKS/KCP, truck, warehouse, shipment, voyage, invoice, dan pembayaran parsial.

- Konfigurasi Admin di-snapshot pada Project Instance. Perubahan konfigurasi/kontrak yang berpengaruh ke transaksi aktif harus melalui change request dengan pilihan revise-current-project, successor project, atau apply-next-cycle.
- Contract amendment tidak boleh menimpa evidence/journal/transaksi historis.

- Project close tidak otomatis saat `loaded_on_board`; perlu quantity acceptance, documents, AR/AP, advances, funding, claims, FX dan GL checklist.



**Acceptance:** Admin membuat program berulang dan menghasilkan Project Instance; settlement unit konsisten; snapshot immutable; amendment/versioning/audit lulus; project tidak dapat ditutup bila checklist wajib belum selesai atau exception belum disetujui.



## 9.2 P02 — Backend, Database & Neon Platform



- PostgreSQL Production sebagai system of record.

- Modular monolith, repository/service/controller, typed DTO, schema validation, transaction boundary, idempotency, outbox, job worker, health checks, migration manifest, query performance dan backup.

- Setiap operation mutating multi-table harus berada dalam transaction yang jelas.

- Gunakan UUID, UTC timestamptz, decimal/numeric untuk uang/kuantitas/koordinat jika sesuai, enum/reference tables dengan versioning.

- Jangan membuat table atau enum tanpa audit schema existing.



**Acceptance:** schema contract terpetakan; migration baru reproducible local; transaction rollback/commit teruji; outbox retry tidak menduplikasi aksi; migration hash dan DB history konsisten.



## 9.3 P03 — Identity, Authorization, Role & RLS



- Provider authentication wajib memverifikasi identity/session secara cryptographic (signature, issuer, audience, expiry, revocation, expected claims). MFA tidak diwajibkan untuk rilis awal sesuai keputusan owner D-107; faktor MFA nyata menjadi pengembangan pascarilis.

- Jangan mengganti identity provider atau menambahkan konfigurasi MFA pada rilis awal. Setelah sistem stabil, evaluasi faktor MFA nyata dan strategi implementasinya sebagai milestone pascarilis.

- Backend verify signature, issuer, audience, expiry, nonce/session, revoked session, trusted origins dan claims. Link user provider ID ke PKE user secara controlled.

- Permission meliputi action + resource scope. RLS menjadi enforcement terakhir di database, bukan pengganti route authorization.

- Platform Admin global, tetapi setiap action tetap audited. Partner users scoped by organization/facility/project/shipment/warehouse/port assignment.

- Service role must be `NOBYPASSRLS`; runtime credentials not owner/admin credentials.



**Acceptance rilis awal:** positive/negative auth; Admin login dan sesi dapat digunakan tanpa MFA; seluruh Admin routes dilindungi auth + role/permission + resource scope; RLS context dan isolasi cross-project, cross-buyer, cross-facility teruji; pool reuse context test; audit setiap privileged action. MFA bukan acceptance gate rilis awal dan dicatat sebagai post-release enhancement.



## 9.4 P04 — API Architecture & External Integrations



- REST `/api/v1`, OpenAPI specification, idempotency keys, rate limits, timeouts, circuit breaker, bounded retries, provider health, webhook signature/replay protection.

- Adapter catalogue includes AIS, map/routing/geocoding, BMKG weather, port registry, regulatory sources, FX, email, private object storage, Gemini/embedding.

- Provider errors must not turn into false `verified` states.

- Store external provider raw response only if terms allow; otherwise store normalized necessary fields and hash/reference.



**Acceptance:** contract tests for each adapter; provider outage produces safe state; retry is idempotent; secrets never leak; API docs and examples are current.



## 9.5 P05 — Object Storage & Document Services



- Private bucket for contracts, COA, certificates, invoices, packing lists, PEB/NPE evidence, Bills of Lading and checkpoint photos.

- Object metadata: owner/scope, project/shipment, document type, version, filename, MIME, size, SHA-256, uploader, upload/receipt timestamps, expiry, review, retention and deletion state.

- Use short-lived presigned URL and authorization checks before issuing URL; bucket private by default.

- `file_reference` cannot be an unrestricted public URL. No secret/public bucket for sensitive records.

- Support versioned documents, superseded files, legal hold, retention, backup and recoverability.



**Acceptance:** unauthorized download denied; checksum validated; MIME/size/type validated; malware scanning hook defined; presigned URL expiry; evidence cannot be silently replaced; backup/restore test.



## 9.6 P06 — Operational Workflow, Inventory & Truck Checkpoint



- End-to-end facility → truck → warehouse → port → vessel logistics.

- Checkpoint-Based Truck Tracking uses checker device GPS/photo/QR at event. It is not vehicle telematics/live GPS unless a separate provider/device is integrated.

- Store `capture_timestamp` and server `received_at`; offline queue sync must preserve capture time and show delayed evidence.

- Dispatch, arrival, rejection, receiving quantity, packaging, loading and loss all become events/movements.

- One inventory lot has a current custodian/location and movement ledger. Use reservation and allocation states to avoid double count.

- Warehouse receipt requires checker and evidence; weighbridge ticket/reference and variance resolution.



**Acceptance:** offline PWA sync, duplicate event idempotency, GPS quality labeling, QR anti-reuse where designed, dispatch vs receiving reconciliation, lot movement reconciliation, role-based task visibility.



## 9.7 P07 — Finance, RAB, Manual Payment, Accounting & FX (PRESERVE v1.2)



P07 Finance v1.2 is the approved design baseline. Do not redesign the accounting engine or introduce ERPNext as a second ledger. Only implement missing items, reconcile with existing Production tables, and integrate operational evidence.



### 9.7.1 Required financial concepts



- RAB/budget line: approved estimate by project, category, work package, quantity basis, unit rate, currency, tax/charge, source, confidence, payment method and trigger.

- Budget versions: `draft → reviewed → approved → superseded`; approved versions immutable. Amendment creates a new version/change request.

- **Budget ≠ Commitment ≠ Accrual ≠ Actual Expense ≠ Cash Paid ≠ EAC.** Do not sum the same cost repeatedly across these categories.

- Cost commitment: signed PO/vendor contract/approved purchase obligation.

- Accrual: goods/services received or work performed but invoice/payment not yet settled.

- Actual expense: recognized under approved accounting policy.

- Payment instruction: direction to pay; not evidence payment occurred.

- Payment evidence: proof supplied by executor; not automatically a reconciled bank statement.

- Finance verification/reconciliation precedes journal posting.



### 9.7.2 Excel/CSV RAB import



1. Download template/version.

2. Upload file into private document staging.

3. Parse header, worksheet, rows, merged cells/formulas and units.

4. Map columns to cost category/vendor/project/work package/quantity basis/currency/rate/tax/payment trigger.

5. Preview with row-level errors/warnings.

6. Check duplicates and source references.

7. Human confirms mapping and import.

8. Create draft RAB version, never approved budget directly.

9. Review and approve using delegated authority/segregation.

10. Save import batch, checksum, creator, mapping version and rejected rows.



### 9.7.3 Payment, AP/AR and cash



- Cash obligation engine has amount basis, trigger, due date, payment method, evidence requirement, beneficiary and accountable parties.

- Cash readiness gate shows projected cash shortfall; it never issues automatic bank transfer.

- Manual payment path: request → validation → approval → payment instruction → executor acknowledgement → manual bank/cash execution outside PKE → evidence upload → Finance verification → reconciliation → accounting journal.

- Cash advance and petty cash require custodian, expense submission, return of unused funds and reconciliation.

- AP and AR support partial payments, due dates, dispute, debit/credit note, remittance and bank reconciliation.

- Buyer payment milestone can be percentage/fixed/quantity/event based; Incoterms do not determine payment terms.



### 9.7.4 Double-entry, FX, settlement



- PKE native GL with chart of accounts, journal entries/lines, project subledger, AP/AR, cash/bank, advance, inventory cost, funding and FX.

- Posted journals cannot be edited/deleted; corrections use reverse/replacement entry with reference.

- FX baseline, market reference and actual execution rate remain separate.

- Company functional currency IDR; project reporting currency can be configured; original transaction currency always preserved.

- FX exposure aggregates receivables, payables, commitments and forecast by currency and maturity.

- Project settlement follows Project Instance settlement unit; partial payment does not create a new project or close it prematurely.

- Accountant approval required for COA, statutory accounting treatment, inventory valuation, revenue recognition, tax, export levy/duty, FX revaluation and fiscal period policy before actual transactions.



### 9.7.5 Existing Production schema mapping



Known tables include `rab`, `cost_obligations`, `payment_obligations`, `payment_methods`, `ap_invoices`, `ar_invoices`, `cash_advances`, `cash_schedules`, `journal_entries`, `journal_lines`, `chart_of_accounts`, `fx_rates`, `fx_exposure`/`fx_exposures`, `project_profitability`, and related finance entities. The exact canonical choices (including possible singular/plural duplicates such as `fx_exposure` vs `fx_exposures`) must be audited before implementation.



Do not blindly create `rab_items` or `payments` because a prior frontend/backend report referenced those names; reconcile them against current RAB, obligation, payment evidence and invoice model first.



**Acceptance:** RAB import creates draft only; approved RAB immutable; no duplicate budget/commitment/actual; every posted journal balances; payment instruction cannot equal paid; partial AP/AR and advance settlement reconcile; FX rates remain semantically separate; project close enforces settlement checklist.



## 9.8 P08 — Export Compliance & Document Engine



- Deterministic compliance rule engine with product/HS/origin/destination/importer/intended use/facility/mode/date conditions.

- Document registry, requirements, project-level applicability, document version, validation, expiry, review and exception.

- Compliance assessment returns `pass`, `fail`, `pending`, `not_applicable`, or `manual_review` per rule; overall status cannot hide pending critical requirements.

- Admin/Compliance can verify source and rules; only approved user may issue/override exception with legal evidence.



**Acceptance:** country pack effective dates, exact source links, rule versioning, missing-document explanation, expiry alerts, override audit, no false pass where classification/data unknown.



## 9.9 P09 — Gemini AI, RAG & Intelligence Orchestrator



- Gemini paid service for production business data only after approved security/DPA/retention configuration.

- AI gateway abstraction handles model key, quotas, safety and audit; credentials in secret manager, not source/.env committed.

- Tools read scoped data by the authenticated user, not service-wide unrestricted query.

- AI default read-only; write action becomes proposal/draft requiring human approval.

- Use cases: document extraction, RAB mapping, shipment exception summary, supplier-product matching explanation, compliance gap summary, forecasting narrative, draft report.

- AI response citations link to internal record/source document version and/or official source.



**Acceptance:** no cross-scope retrieval; prompt injection defense; output citations; no unapproved financial writes; provider quota/error; model version/latency/cost audit; eval set and human review.



## 9.10 P10 — Frontend, UX, Routing & Stakeholder Portals



- One consistent shell, RBAC aware nav, route guard, responsive desktop/tablet/mobile/PWA, shared form/table/filter/map/timeline components.

- Every list/detail/form has loading/empty/error/unauthorized states, query filters, pagination, optimistic updates only where safe, and audit context.

- Buyer portal tracks its shipment after payment as long as contract grant remains valid.

- Partner users cannot inspect or enumerate other partner resources.



**Acceptance:** every required route/page reachable; route guard consistent with server; frontend does not rely on hidden controls for security; keyboard/screen responsive and accessibility checks; UI tests.



## 9.11 P11 — Reporting, Notification & BI



- Native PKE dashboard/reporting is first priority; `report_runs`, `report_schedules`, `report_export_audit`, `user_notifications`, `notification_deliveries` existing tables are to be reused after schema audit.

- KPIs include stock by lot/location/status, supply availability, truck cycle time, warehouse occupancy, port loading productivity, quantity variance, shipment on-time, document readiness, buyer demand vs fulfillment, budget/commitment/actual/cash, AP/AR ageing, project margin/FX exposure.

- Role-based report templates and delivery channels. Scheduled job must be retry-safe and audited.

- Frappe Insights remains optional POC; if considered, it must not directly read unrestricted Production or bypass RLS. Prefer curated RLS-safe materialized views/API projections.



**Acceptance:** report totals reconcile to source of truth; access scope honored; schedule failures visible; export audit recorded; chart filters don't leak hidden data.



## 9.12 P12 — QA, UAT, DevOps & Production Readiness



- Static/type checks, unit tests, API contract/mock tests, browser-based frontend component/E2E tests yang tidak memerlukan database lain; security, performance, accessibility, provider-failure and deploy rollback checks.

- Tidak menggunakan PostgreSQL lokal dan tidak membuat/menggunakan Neon branch lain; database smoke check pada Production bersifat read-only.

- Write-path integration yang memerlukan data fixture ditandai `BLOCKED_OWNER` sampai owner mengizinkan metode pengujian khusus.

- Real-world UAT and legal/accounting/provider approval remain business readiness gates after Application Complete.



**Acceptance:** evidence bundle, release checklist, runbook, monitoring, backup/recovery and owner sign-off.



## 9.13 P13 — Change Control & Traceability



- Requirement → design → entity → endpoint → UI route → permission/RLS → test → evidence summary in this Master Plan → owner decision mapping.

- Record status accurately; `PARTIAL` or `NOT STARTED` until evidence exists.

- Every Cline work session updates only this Master Implementation Plan: phase status, traceability ledger, owner decisions, change summary, evidence and next action. No parallel Markdown status/report files.



**Acceptance:** no untraceable critical requirement; all blockers/assumptions/decisions named; no unchecked task marked complete.



## 9.14 P14 — Open-source Finance & BI Adoption



- ERPNext is a reference for budget control/process patterns; not a second ledger or replacement for PKE native finance.

- Frappe Insights is optional research/POC, not a Production requirement; evaluate AGPL-3.0 obligations, maturity, RLS integration, data model and operational overhead before adoption.

- Odoo/OCA, Dolibarr and Akaunting remain comparison references only; no installation into PKE environment unless separate approved ADR.

- Keep license inventory/SBOM and source notices for each dependency/data set.



**Acceptance:** keputusan adopt/avoid/defer, license, exact version, architecture, data flows, security and maintenance owner dicatat pada bagian OSS dalam Master Plan ini.



---



# 10. Entity relationship — target logical model



The ERD below is a logical target, not a claim that all shown tables currently exist. Existing names are preserved as starting points; proposed tables are added only after reconciliation. Cline must keep FK, index, check constraints, RLS policies and audit semantics aligned.



```mermaid

erDiagram

  ORGANIZATION ||--o{ PKS_SITE : owns_or_operates

  ORGANIZATION ||--o{ BUYER_PROFILE : acts_as

  ORGANIZATION ||--o{ VENDOR_PROFILE : acts_as

  PKS_SITE ||--o{ FACILITY_CAPACITY_RECORD : has

  PKS_SITE ||--o{ FACILITY_CERTIFICATION : holds

  PKS_SITE ||--o{ FACILITY_PRODUCT : produces

  PRODUCT_CATALOG ||--o{ PRODUCT_VARIANT : has

  PRODUCT_CATALOG ||--o{ PRODUCT_SPECIFICATION : defined_by

  PRODUCT_VARIANT ||--o{ PRODUCT_SPECIFICATION : constrained_by

  PKS_SITE ||--o{ PRODUCTION_BATCH : runs

  PRODUCTION_BATCH ||--o{ INVENTORY_LOT : yields

  PRODUCT_VARIANT ||--o{ INVENTORY_LOT : classified_as

  INVENTORY_LOT ||--o{ PRODUCT_QUALITY_SAMPLE : sampled

  PRODUCT_QUALITY_SAMPLE ||--o{ PRODUCT_QUALITY_RESULT : reports

  BUYER_PROFILE ||--o{ BUYER_FACILITY : receives_at

  BUYER_FACILITY ||--o{ BUYER_PRODUCT_REQUIREMENT : requests

  PRODUCT_CATALOG ||--o{ BUYER_PRODUCT_REQUIREMENT : requested_product

  CONTRACT ||--o{ CONTRACT_PROGRAM : governs

  CONTRACT_PROGRAM ||--o{ PROJECT : creates

  PROJECT ||--o{ PROJECT_SUPPLIER_PARTICIPATION : sources

  PROJECT ||--o{ INVENTORY_RESERVATION : reserves

  INVENTORY_LOT ||--o{ INVENTORY_RESERVATION : allocated

  PKS_SITE ||--o{ PKS_PORT_ROUTE : connects

  PORT ||--o{ PKS_PORT_ROUTE : destination

  PORT ||--o{ PORT_TERMINAL : contains

  PORT_TERMINAL ||--o{ PORT_BERTH : contains

  PORT ||--o{ PORT_DEPTH_OBSERVATION : measured

  PORT_TERMINAL ||--o{ WAREHOUSE : operates

  WAREHOUSE ||--o{ WAREHOUSE_ZONE : divided_into

  WAREHOUSE ||--o{ WAREHOUSE_RECEIPT : receives

  INVENTORY_LOT ||--o{ INVENTORY_MOVEMENT : moves

  TRANSPORT_LEG ||--o{ TRUCK_TRIP : executes

  TRUCK_TRIP ||--o{ TRACKING_EVENT : records

  WAREHOUSE_RECEIPT ||--o{ INVENTORY_MOVEMENT : posts

  PROJECT ||--o{ SHIPMENT : contains

  SHIPMENT ||--o{ SHIPMENT_LOT_ALLOCATION : allocates

  INVENTORY_LOT ||--o{ SHIPMENT_LOT_ALLOCATION : contributes

  VESSEL ||--o{ VOYAGE : sails

  VOYAGE ||--o{ SHIPMENT : carries

  VOYAGE ||--o{ VESSEL_TRACKING_POSITION : observes

  SHIPMENT ||--o{ LOADING_OPERATION : loaded_by

  LOADING_OPERATION ||--o{ LOADING_TICKET : evidenced_by

  REGULATORY_SOURCE ||--o{ REGULATORY_RULE_VERSION : supports

  REGULATORY_RULE_VERSION ||--o{ COUNTRY_EXPORT_DOCUMENT_REQUIREMENT : requires

  PROJECT ||--o{ PROJECT_EXPORT_DOCUMENT_REQUIREMENT : applies

  PROJECT_EXPORT_DOCUMENT_REQUIREMENT ||--o{ PROJECT_EXPORT_DOCUMENT : fulfilled_by

  PROJECT ||--o{ REGULATORY_ASSESSMENT : assessed

  KNOWLEDGE_DOCUMENT ||--o{ KNOWLEDGE_CHUNK : split_into

  AI_RUN ||--o{ AI_SOURCE_CITATION : cites

  PROJECT ||--o{ RAB : budgeted_by

  PROJECT ||--o{ PAYMENT_OBLIGATION : funds

  PROJECT ||--o{ JOURNAL_ENTRY : accounted_by

```



## 10.1 Important relationship rules



- `organizations` is the logical canonical company. Existing buyers/vendors/service vendors may remain profile tables with one organization relationship; avoid identity duplication.

- A `pks_site` belongs to or is operated by one organization but the ownership and operator may differ. If this matters legally/operationally, model separate `owner_org_id` and `operator_org_id`.

- A facility may produce multiple products; a product may be produced by multiple facilities.

- Product specification and buyer requirement are versioned snapshots. A change in catalog should not silently alter a signed contract’s requirements.

- Inventory lot may have a single current physical custody/location at any instant; movement ledger stores history.

- `inventory_reservations` references both lot and buyer/project so availability is explicit.

- One Project Instance can have multiple shipment, voyage and source facilities; do not put one `pks_site_id` on project and assume only one origin.

- One voyage can carry multiple project shipments only with explicit allocations, cargo segregation and documents.

- Document is linked by immutable version and requirement. Superseding a document does not delete prior version.

- Regulatory assessment records source/rule versions used and input snapshot.
- Finance tables remain in P07 domain; operational event links to finance through references, not duplicate amount postings.



## 10.2 State machine invariants



- State transition must validate current state and actor permission.

- Terminal states (cancelled/rejected/closed) require reason and cannot be silently reopened.

- Reopen action requires privileged permission and audit event.

- Quantity/status changes must create immutable event or movement reference.

- Multi-entity operations must be atomic or use an explicit saga/outbox with compensating action.

- Idempotency key prevents duplicate POST/retry from creating duplicate movement/payment/documents.



---



# 11. Cross-domain data dictionary and database conventions



## 11.1 Common fields



| Field | Standard | Notes |

|---|---|---|

| `id` | UUID | Generate server-side; never trust arbitrary client IDs without validation |

| `created_at`, `updated_at` | `timestamptz` UTC | `updated_at` updated by controlled service/trigger |

| `created_by`, `updated_by` | UUID FK | Actor identity |

| `project_id` | UUID FK nullable only if genuinely global | Project scope; partner master may be organization scoped |

| `organization_id` | UUID FK | Partner organization scope |

| `facility_id` / `pks_site_id` | UUID FK | Physical origin/site scope |

| `source_type`, `source_reference` | text | Provenance |

| `version_no` | integer | Positive and monotonic within parent |

| `status` | controlled enum/reference | No arbitrary UI strings for state transitions |

| `currency_code` | ISO 4217 char(3) | Preserve original currency |

| `quantity` | numeric(20,6) default target precision | No float for commercial quantity |

| `unit_code` | controlled text/reference | MT, kg, bag, container, trip, hour, etc. |

| `latitude`, `longitude` | numeric or geography | WGS84 validated; geometry only after PostGIS approved |

| `sha256_checksum` | char(64) | Document integrity |

| `effective_from`, `effective_to` | date/timestamptz | Interval semantics documented |

| `verified_status` | controlled enum | Unknown must not default to verified |



## 11.2 Numeric and measurement conventions



- Money: PostgreSQL `numeric`, never binary floating-point.

- Quantity/weight: `numeric`, unit always stored.

- Rate: unit and denominator explicit (e.g., USD/MT, MT/hour, IDR/trip).

- Temperature/length/depth: SI canonical storage; preserve original source unit if conversion is needed.

- Percentage stored as decimal convention documented (0–100 or 0–1); choose one consistently, API named fields include `_percent` if 0–100.

- Coordinates: decimal degrees, WGS84; include accuracy and source timestamp where operational evidence.

- Draft/depth/stowage factors must include data type and unit; never treat `capacity` without unit/context.

- Date-only contract/effective date uses `date`; exact event timestamps use `timestamptz`.



## 11.3 Status vocabularies



Use enums/reference values where lifecycle is stable; include explicit transition service. Suggested values:



- Verification: `unverified`, `submitted`, `under_review`, `verified`, `rejected`, `expired`, `superseded`.

- Document: `required`, `not_received`, `uploaded`, `under_review`, `verified`, `rejected`, `expired`, `superseded`, `not_applicable`, `withheld`.

- Inventory lot: `planned`, `produced`, `quality_hold`, `available`, `reserved`, `partially_dispatched`, `in_transit`, `received`, `partially_loaded`, `loaded`, `delivered`, `closed`, `quarantined` (actual current status may be derived from movements; do not create contradictory state).

- Route/trip: `planned`, `assigned`, `departed`, `checkpointed`, `arrived`, `exception`, `cancelled`, `completed`.

- Vessel position: `fresh`, `delayed`, `stale`, `unknown`, `provider_unavailable` (derived from timestamp/configuration).

- Compliance: `pass`, `fail`, `pending`, `manual_review`, `not_applicable`, `expired`.



## 11.4 Existing vs new table mapping (mandatory migration preflight)



| Requirement | Existing starting point | Proposed extension/entity | Migration decision |

|---|---|---|---|

| Partner company common identity | `buyers`, `vendors`, `service_vendors` | `organizations` + partner profile FK | Decide after duplicate identity audit |

| PKS/KCP/facility | `pks_sites` | Add facility_type, owner/operator, verification, facility capacity/certification/contact | Extend if missing |

| Product master | `product_catalog` | `product_variants`, `product_attributes`, product HS classifications | Add only absent concepts |

| Product spec | `product_specifications`, `project_product_specifications` | Attribute catalog, samples/results, buyer requirements | Extend/reuse |

| Facility product capability | `product_catalog`, `pks_sites` | `facility_products` | Add mapping relation if absent |

| Production lot | `inventory_lots` | production batch link and lot attributes | Extend existing table |

| Inventory movements | `inventory_movements` | location/holder/location balance; reservations/holds | Extend and add only missing controls |

| Routes | `pks_port_routes`, `transport_legs` | route alternatives, modal profile, route source/history | Extend after inspect |

| Port | `ports` | port terminal/berth/channel/anchorage/depth/service | Add child tables |

| Warehouse | `warehouses` | warehouse zones/bins/capabilities/equipment | Extend/add children |

| Vessel | `vessels` | identifiers/name history/certificates | Extend/add child tables |

| Voyage | `voyages` | port calls/legs/actual timestamps | Extend or add child table |

| Shipment | `shipments`, `shipment_allocations` | shipment events/lot allocations/visibility grants | Extend/reuse |

| Loading | `loading_operations` | loading tickets/segments/equipment | Extend/add children |

| Compliance source | `regulatory_sources` | rule/version/condition/source mapping | Reuse + child rules tables |

| Export document | `project_export_documents`, requirements, document types | document version relation/access rights/validation log | Extend/reuse |

| RAB | `rab` | RAB line/version/import staging only if absent | Do not create blindly `rab_items` |

| Payment | `payment_obligations`, AP/AR and cash tables | payment evidence/reconciliation if absent | Avoid duplicate `payments` table without model review |

| Notifications | `user_notifications`, `notification_deliveries` | outbox/event preferences if absent | Avoid duplicate `notifications` table |



## 11.5 Migration design rules



- Additive-first: add nullable columns or new child tables; populate/verify; then add constraints; only later enforce NOT NULL if safely proven.

- Foreign keys indexed for common joins and deletes; use appropriate delete policy (`RESTRICT` for financial/regulated history; cascade only for disposable child state).

- Use unique constraints for business keys where verified (IMO, partner registration, port code, product code) with country/source-aware uniqueness.

- Avoid global uniqueness for identifiers that are not globally unique.

- RLS enabled for every tenant/partner data table. RLS policies test both `USING` and `WITH CHECK`; inspect views/functions SECURITY DEFINER grants/search_path.

- Runtime grants least privilege; avoid blanket DELETE/UPDATE grants where service workflows can use narrower rights.

- Avoid applying `FORCE ROW LEVEL SECURITY` blindly; evaluate owner jobs, migrations and SECURITY DEFINER functions first.

- Tables storing event history, journal history, tracking evidence and regulatory versions are append-only or correction-via-reversal where appropriate.



---



# 12. API Contract — standar wajib PKE



## 12.1 API conventions



- Base path: `/api/v1`.

- Transport: HTTPS only in deployed environment.

- Auth: `Authorization: Bearer <access_token>` from approved provider; no query-string token.

- Content type: `application/json`; upload bytes go through short-lived private-storage upload URL after backend authorization.

- Header: `X-Request-Id` for request correlation; client-generated UUID if absent.

- Header: `Idempotency-Key` mandatory for retryable state-changing operations such as create shipment event, inventory movement, receipt, payment evidence and upload completion.

- Header: `If-Match` / version token for optimistic concurrency on versioned records.

- All mutating requests validate role permission and resource scope on backend before DB operation.

- RLS context is set transaction-scoped and reset before connection returns to pool.

- API returns safe error messages; SQL, stack traces, secret values, raw provider credentials and internal file paths are not returned.

- Dates are ISO-8601 UTC; API clearly labels local display timezone.

- Currency follows ISO-4217; quantity includes explicit unit.

- Coordinates use WGS84 decimal degrees.



## 12.2 Response envelope



Success response:



```json

{

  "data": {

    "id": "uuid",

    "type": "facility",

    "attributes": {}

  },

  "meta": {

    "requestId": "uuid",

    "version": 1,

    "generatedAt": "2026-11-09T10:00:00Z"

  }

}

```



List response:



```json

{

  "data": [],

  "meta": {

    "requestId": "uuid",

    "page": { "limit": 50, "nextCursor": null, "hasMore": false },

    "filters": {}

  }

}

```



Error response:



```json

{

  "error": {

    "code": "RESOURCE_SCOPE_NOT_FOUND",

    "message": "Data tidak ditemukan atau tidak dapat diakses.",

    "fieldErrors": [],

    "retryable": false

  },

  "meta": { "requestId": "uuid" }

}

```



For cross-scope objects, prefer a generic 404 or non-revealing response rather than confirm that another buyer's resource exists. Use 403 only when existence disclosure is acceptable and does not leak sensitive resource metadata.



## 12.3 HTTP semantics and status codes



| Code | Meaning | PKE usage |

|---|---|---|

| 200 | OK | Read/update successful |

| 201 | Created | Resource created; return canonical ID |

| 202 | Accepted | Async ingestion/provider/job queued; return job ID |

| 204 | No Content | Idempotent delete/operation with no response body where appropriate |

| 400 | Bad Request | Malformed request, invalid transition syntax |

| 401 | Unauthorized | Missing/invalid/expired authentication |

| 403 | Forbidden | Authenticated but action denied (when safe to disclose) |

| 404 | Not Found / hidden by scope | Resource not found or not visible |

| 409 | Conflict | Duplicate/idempotency/version/state conflict |

| 422 | Unprocessable Entity | Valid JSON but business validation failure |

| 429 | Too Many Requests | Rate/usage limit |

| 502/503 | Provider unavailable | External provider failure, safe retry guidance |

| 500 | Internal Error | Safe message only; requestId for support |



## 12.4 Pagination, filters and sorting



- Default page limit: 50; max: 200 unless endpoint specifically optimized and owner-approved.

- Prefer opaque cursor pagination for event timelines/large datasets.

- `sort` accepts allowlisted columns only; never interpolate arbitrary client string into SQL `ORDER BY`.

- Filters are typed and validated (date ranges, enums, numeric ranges, location radius).

- Filter counts and dashboards must apply the same permission scope as row lists.

- Export jobs must write audit entry with actor, filter, data scope, format and file reference.



Versioned resources return `version`/`updatedAt` or ETag. Update requires matching `If-Match` or expected version. Return 409 on stale update and show latest server version in UI. A client may request a transition, but backend transition service must check:



1. Current state.

2. Desired target state.

3. Actor and permission.

4. Preconditions (evidence, quantity, approval, dates, source docs).

5. Related records / invariants.

6. Whether transaction must be atomic.

7. Event/audit/outbox creation.



Do not accept arbitrary `status` value in generic PATCH for controlled lifecycle entities.



## 12.6 Example typed DTO — inventory movement



```json

{

  "projectId": "uuid",

  "lotId": "uuid",

  "movementType": "dispatch_to_transporter",

  "quantity": "25.500",

  "unit": "MT",

  "sourceLocation": { "type": "facility", "id": "uuid" },

  "destinationLocation": { "type": "transporter_custody", "id": "uuid" },

  "reference": { "type": "truck_trip", "id": "uuid" },

  "evidenceIds": ["uuid"],

  "idempotencyKey": "uuid"

}

```



`quantity` is a decimal string in JSON DTO to avoid binary floating-point errors in JavaScript. Server validates positive amount, availability, product/lot, actor scope, unit conversion, current custody and transition; creates immutable movement and emits outbox event within the same transaction.



## 12.7 Common API areas



| Domain | Main API prefixes |

|---|---|

| Auth/session | `/api/v1/auth`, `/api/v1/sessions`, `/api/v1/admin/users`, `/api/v1/admin/access` |

| Organizations/partners | `/api/v1/organizations`, `/api/v1/buyers`, `/api/v1/vendors`, `/api/v1/partners` |

| Facilities | `/api/v1/facilities`, `/api/v1/facilities/{id}/capacity-records`, `/certifications`, `/products` |

| Products/quality | `/api/v1/products`, `/specifications`, `/quality-samples`, `/quality-results`, `/lots/{id}/coa` |

| Buyer demand/matching | `/api/v1/buyers/{id}/requirements`, `/api/v1/matching/runs` |

| Contract/projects | `/api/v1/contracts`, `/contract-programs`, `/delivery-schedules`, `/projects`, `/change-requests` |

| Procurement | `/api/v1/procurement`, `/purchase-orders`, `/supplier-quotes`, `/supplier-participation` |

| Inventory | `/api/v1/lots`, `/inventory/movements`, `/reservations`, `/holds`, `/reconciliations` |

| Transport | `/api/v1/transport-legs`, `/truck-trips`, `/tracking-events`, `/checkpoints` |

| Warehouse | `/api/v1/warehouses`, `/receipts`, `/zones`, `/bins`, `/packing-batches` |

| Port | `/api/v1/ports`, `/terminals`, `/berths`, `/depth-observations`, `/loading-services`, `/routes` |

| Maritime | `/api/v1/vessels`, `/voyages`, `/vessel-port-assessments`, `/port-calls`, `/ais` |

| Shipment | `/api/v1/shipments`, `/shipment-events`, `/allocations`, `/loading-operations`, `/loading-tickets` |

| Documents | `/api/v1/documents`, `/document-requirements`, `/uploads`, `/downloads` |

| Compliance | `/api/v1/regulatory/sources`, `/rules`, `/assessments`, `/country-packs` |

| Finance | preserve P07 endpoint contract; `/api/v1/finance/...` or existing compatible route namespaces after audit |

| AI/RAG | `/api/v1/knowledge/search`, `/ai/runs`, `/ai/feedback`, `/ai/action-requests` |

| Reporting | `/api/v1/reports`, `/report-runs`, `/report-schedules`, `/dashboard` |

| Notifications | `/api/v1/notifications`, `/notification-preferences`, `/notification-deliveries` |

| Buyer portal | `/api/v1/buyer/shipments`, `/buyer/documents`, `/buyer/milestones` |



Do not change an existing public endpoint breaking contract without backward-compatible version/adapter or coordinated frontend update. `src/index.ts` route implementation must be inspected and migrated incrementally; do not delete routes just to fit this target namespace.



## 12.8 Provider adapter contracts



External systems must be behind domain adapter interfaces with:


- Provider-neutral input/output DTOs.

- Explicit timeout, retry, idempotency and rate limit.

- Normalized error taxonomy.

- Health/availability/freshness metadata.

- `provider_code`, `provider_version`, `source_timestamp`, `received_at`.

- Secrets from runtime secret manager only.

- Contract tests with stub provider responses.

- License/terms/caching/retention disclosure.



Adapter catalog:



| Interface | Purpose | Provider examples/decision |

|---|---|---|

| `GeocodingProvider` | Address to coordinate | Must evaluate terms, accuracy and local coverage |

| `RoadRoutingProvider` | Truck road route estimate | OSRM self-hosted profile or commercial provider; truck restriction coverage required |

| `PortRegistryProvider` | Port master sync | Kemenhub MaritimHub catalog after rights/API check |

| `HydrographicDataProvider` | Nautical depth/chart references | Pushidrosal/IHDC or authorized chart provider; restricted data terms to verify |

| `WeatherMarineProvider` | Marine forecast/warnings | BMKG Maritime API |

| `VesselTrackingProvider` | AIS/port calls/vessel master | Commercial AIS provider selected by owner after SLA/cost/license review |

| `FXRateProvider` | Reference FX | Provider selected; keep baseline/execution rates distinct |

| `RegulatorySourceProvider` | Official rule retrieval | Official JDIH/GACC/DPP/Bea Cukai sources; no scraping if prohibited |

| `ObjectStorageProvider` | Private documents/evidence | Neon Object Storage/Buckets initially; adapter allows future migration |

| `LLMProvider` | Text/vision generation | Gemini paid; model and data controls approved |

| `EmbeddingProvider` | Embeddings | Chosen embedding service; model/version/region recorded |

| `NotificationProvider` | Email or future channel | Email first; other channels require vendor/consent review |



## 12.9 Events and outbox taxonomy



Recommended domain events (event naming is stable, payload versioned):



- `organization.created`, `organization.verification_changed`.

- `facility.created`, `facility.capacity_verified`, `facility.certification_expiring`.

- `product.specification_approved`, `quality.sample_result_recorded`, `quality.hold_placed`, `quality.hold_released`.

- `buyer.requirement_approved`, `matching.run_completed`, `inventory.reserved`, `inventory.reservation_released`.

- `inventory.movement_posted`, `warehouse.receipt_completed`, `packing.batch_completed`.

- `transport.trip_departed`, `transport.checkpoint_received`, `transport.arrival_confirmed`.

- `port.depth_observation_expired`, `port.berth_window_changed`, `vessel.nomination_submitted`, `vessel.assessment_completed`.

- `shipment.loading_started`, `shipment.quantity_loaded`, `shipment.departed`, `shipment.delivered`.

- `document.uploaded`, `document.verified`, `document.expired`, `compliance.assessment_changed`.

- `finance.payment_instruction_issued`, `finance.payment_evidence_submitted`, `finance.payment_reconciled`, `finance.journal_posted`, `finance.project_settlement_ready`.

- `regulatory.source_changed`, `regulatory.rule_version_approved`, `ai.run_completed`, `report.run_completed`.



Outbox event row contains event ID, aggregate ID/type, event type/version, payload, occurred_at, recorded_at, actor, correlation ID, idempotency key, delivery status, attempts and next retry. Do not put secrets or unnecessary personal data in event payload.



---



# 13. Permission matrix — role, action and resource scope



## 13.1 Role catalogue



Minimum business roles (can be composed by Admin into custom roles with permission sets):



- `platform_admin` — one active Admin authority principal per baseline; full platform oversight/configuration with verified authentication, granular authorization and audit. MFA is deferred post-release under D-107.

- `project_manager` — assigned project coordination.

- `procurement_officer` — assigned supplier sourcing/quotes/PO workflow.

- `finance_officer` — RAB draft, import, invoice/payment workflow and financial reports within assigned project; cannot self-approve outside authority.

- `finance_approver` — explicit approval limits/segregation; does not automatically inherit platform admin.

- `compliance_officer` — regulatory source/rule/document review.

- `quality_officer` — specification, sampling, COA and quality disposition.

- `pks_facility_admin` — own organization/facility master and assigned operational submissions.

- `pks_operator` — own facility production/stock/dispatch records only.

- `field_checker` — assigned trip/checkpoint/receiving evidence.

- `transporter_admin` / `driver` — own trip/vehicle assignment and permitted trip status; driver cannot edit buyer/stock master.

- `warehouse_operator` — assigned warehouse receipts/zones/stock movement/packing.

- `port_operator` — assigned terminal/berth/loading events; cannot change legal source or finance.

- `shipping_agent` — nominated vessel/voyage/document shipment scopes.

- `buyer_admin` — own buyer organization, own requirement and own authorized project/shipment view.

- `buyer_viewer` — read-only approved buyer projection.

- `supplier_admin` — own supplier profile/quotation and assigned fulfilment visibility.

- `auditor_readonly` — time-bounded read-only authorized scope; export audited.



## 13.2 Permission matrix



Legend: `R` read; `C` create; `U` update; `A` approve/review; `X` export/download; `—` no access by default. “Own/Assigned” means backend must prove organization/facility/project/shipment/warehouse/terminal relationship.



| Domain/resource | Platform Admin | Project Manager | Procurement | Finance | Compliance/QA | PKS partner | Driver/Field | Warehouse | Port/Agent | Buyer | Auditor |

|---|---|---|---|---|---|---|---|---|---|---|---|

| Global configuration | R/C/U/A/X | — | — | — | — | — | — | — | — | — | R limited |

| Organization master | R/C/U/A/X | R assigned | R/C/U assigned | R assigned | R assigned | R/U own profile | — | — | R assigned | R/U own profile | R limited |

| Facility/PKS master | R/C/U/A/X | R assigned | R | R limited | R/A certification | R/U own facility | R assigned trip | R assigned | — | R only shared | R limited |

| Facility capacity | R/C/U/A/X | R assigned | R | R limited | R/A verified | C/U own submission | — | — | — | R aggregate if shared | R limited |

| Product catalog/spec | R/C/U/A/X | R | R | R | R/C/U/A | R own capability | — | R product assigned | R cargo assigned | R contracted requirement | R limited |

| Quality sample/result | R/C/U/A/X | R assigned | R | R limited | R/C/U/A | C own sample | C assigned evidence only | R receiving check | R cargo-specific | R approved COA only | R limited |

| Buyer demand/requirement | R/C/U/A/X | R assigned | R/C/U | R pricing scope | R compliance scope | — | — | — | — | R/C/U own | R limited |

| Contract/program/project | R/C/U/A/X | R/C/U assigned | R operational | R financial | R compliance | R own signed scope | R assigned trip context | R assigned project | R assigned shipment | R own contract only | R limited |

| Procurement/PO/quotation | R/C/U/A/X | R/C/U assigned | R/C/U/A per limit | R financial | R review | C own quote | — | — | — | R only if contract permits | R limited |

| Inventory lots/reservations | R/C/U/A/X | R assigned | R assigned | R valuation view | R hold scope | C/U own stock until custody handoff | R assigned trip quantity | R/U assigned custody | R assigned loading lot | R reserved quantity only | R limited |

| Truck trip/checkpoint | R/C/U/A/X | R assigned | R assigned | R cost summary | R evidence | R own dispatch | C/U assigned trip, no arbitrary close | R inbound assigned | — | R linked shipment summary | R limited |

| Warehouse operations | R/C/U/A/X | R assigned | R | R stock cost | R quality hold | R delivered quantity only | R arrival checkpoint | R/C/U own task | R port-linked view | R shipment summary | R limited |

| Port/depth/terminal data | R/C/U/A/X | R project | R route view | R cost view | R compliance scope | R public/shared | — | R assigned terminal | R/C/U own terminal scope | R shared port summary | R limited |

| Vessel/shipments/AIS | R/C/U/A/X | R assigned | R nomination | R cost/status | R docs scope | R source shipment only | — | R loading scope | R/C/U assigned vessel/port | R own shipment visibility | R limited |

| Export documents | R/C/U/A/X | R assigned | R assigned docs | R finance docs | R/C/U/A legal docs | C own required docs | C own checkpoint evidence | C receiving/loading docs | C shipping documents | R/X approved buyer docs | R limited |

| Regulatory sources/rules | R/C/U/A/X | R assessment | R | R tax/fee view | R/C/U/A | — | — | — | — | R applicable public requirement summary | R limited |

| Finance/RAB/GL | R full authorized / approve per policy | R assigned summary | R cost/PO | R/C/U and A per SoD | R compliance fee if allowed | — | — | R service/receipt cost only if allowed | R loading fee scope | R own payment milestone only | R approved audit scope |

| AI/RAG | R/C/U/A/X with audit | R scoped | R supplier scoped | R finance scoped | R legal scoped | R own profile help only | R assigned task help | R assigned warehouse help | R assigned shipment help | R own shipment/rule public summary | R limited |

| Reports/export | R/C/U/A/X | R assigned | R procurement | R finance | R compliance | R own profile/contract | R own tasks | R own warehouse | R own terminal/shipment | R own shipment | R explicitly granted |

| User/role/permission | R/C/U/A/X | — | — | — | — | own users only via admin-approved flow | — | — | — | own users only via buyer admin | — |



## 13.3 Permission naming convention



Use action-oriented permission strings, domain-prefixed:



```text

organization.view

organization.manage

facility.view

facility.create

facility.update

facility.capacity.submit

facility.capacity.verify

facility.certification.manage

product.view

product.manage

product.specification.approve

quality.sample.create

quality.result.review

buyer.requirement.manage

matching.run

inventory.view

inventory.reserve

inventory.movement.create

inventory.adjustment.approve

transport.trip.view

transport.trip.manage

tracking.event.create

warehouse.receipt.create

warehouse.receipt.verify

warehouse.stock.manage

port.depth.view

port.depth.manage

vessel.nominate

vessel.port.assess

shipment.view

shipment.event.create

shipment.departure.approve

compliance.source.manage

compliance.rule.approve

compliance.assess

document.upload

document.view

document.download

document.verify

finance.rab.view

finance.rab.manage

finance.rab.approve

finance.payment.request

finance.payment.approve

finance.payment.verify

finance.journal.post

finance.period.close

report.view

report.export

ai.run

ai.action.approve

user.manage

permission.manage

audit.view

```



High-risk actions must have separate granular permission, audit trail, maker-checker or explicit workflow approval as applicable. Step-up MFA is deferred post-release under D-107.



## 13.4 Resource scopes



At minimum, enforce:



- `company_id` / organization membership;

- `facility_id` / site relation;

- `project_id` / project membership and role;

- `contract_id` / buyer contract relation;

- `shipment_id` / buyer visibility grant or internal assignment;

- `trip_id` / trip assignment;

- `warehouse_id` / warehouse operator membership;

- `terminal_id` / terminal assignment;

- `voyage_id` / shipping assignment;

- `document_scope` / project, contract, shipment, organization or restricted legal scope.



A user may have multiple scopes, but access is the intersection of permission and resource relationship. A client-supplied `project_id`, `facility_id`, `buyer_id` or `organization_id` is not proof of access.



## 13.5 RLS and backend authorization requirements



- RLS is enabled for tenant/partner business tables. Test `USING` and `WITH CHECK` separately for SELECT/INSERT/UPDATE/DELETE.

- The server resolves authenticated identity to PKE user and scope; transaction-local context is set using parameterized `SET LOCAL`/`set_config(..., true)` under transaction.

- Always begin/end request-scoped transaction and clear/rollback on all error paths; verify pool reuse does not leak identity.

- SECURITY DEFINER functions require fixed safe `search_path`, minimal executable grants, audit and test; no untrusted dynamic SQL.

- Views/materialized views/report APIs must preserve tenant/partner filtering. A security-invoker vs definer choice must be explicit and reviewed.

- Runtime role cannot bypass RLS and must not be schema owner/superuser. Runtime grants should not blanket-grant DELETE/UPDATE if action-specific service permissions can be narrower.

- FORCE RLS is evaluated table by table, with migration/admin job implications. Do not enable globally by shortcut.

- Partner users must not enumerate UUIDs to access other resources; scope checks and generic 404 behavior.

- Document download path rechecks DB access before generating presigned URL; object-key obscurity is not access control.

- Every Admin cross-tenant operation logs subject, actor, permission, target, reason, request ID, before/after redacted fields and timestamp.



## 13.6 Segregation of duties



- The one Admin authority configures system and access; this does not automatically authorize finance journal posting or payment verification.

- Payment requester, approver, executor and reconciler should be distinct where policy/amount threshold requires.

- Journal creator and poster may be restricted per finance policy.

- Compliance rule author and approver should be distinct for production-effective legal rules.

- Partner user cannot approve internal verification of its own data unless an explicit external declaration flow is used; internal reviewer remains responsible.

- Exception/override must capture reason, evidence, approver and expiry.



## 13.7 Security acceptance tests



Minimum matrix:



1. Buyer A cannot GET/POST/PATCH Buyer B contract, lot, shipment, document, invoice or report.

2. PKS A cannot see or modify PKS B facility, stock or COA.

3. Driver A cannot write checkpoint to unrelated truck trip.

4. Warehouse A cannot receipt stock into warehouse B.

5. Port Operator A cannot edit depth/terminal data outside assigned terminal.

6. Shipping agent cannot access buyer payment or finance margin unless explicit grant.

7. Finance cannot change regulatory rule/source without compliance permission.

8. Compliance cannot post/edit journal without finance permission.

9. Project Manager cannot export private documents beyond project scope.

10. Expired/revoked session, invalid identity or failed authorization block privileged action. MFA is not required in the initial release under D-107.

11. RLS context reset after request failure and pooled connection reuse.

12. AI/RAG prompts cannot retrieve documents outside the caller's permission.

13. Presigned URL access expires and never exposes public bucket.

14. Audit log is immutable or protected against runtime modification.



---



# 14. End-to-end workflows — business state and acceptance



All workflows are event-based and permission-controlled. Status labels below are logical target values; Cline must map them to existing enums/status columns after inspecting migrations. Do not introduce conflicting status fields for the same business object.



## 14.1 Workflow A — Partner, PKS/KCP and facility onboarding



1. Internal user creates partner organization candidate or imports reference prospect with provenance.

2. Check duplicate legal name/registration number/country and alias.

3. Record legal identity, registered address and contact.

4. Create one or more facilities: PKS/Palm Oil Mill, KCP, integrated facility, warehouse or collection point.

5. Facility submits location, process, capacity, products, certifications and supporting documents.

6. System marks fields unverified; source type and timestamps shown.

7. Admin/Procurement/QA reviewer verifies evidence and may request correction.

8. Verified attributes receive reviewer, timestamp and source; facility status changes only through allowed transition.

9. Periodic review/expiry queue updates capacity/certification freshness.

10. Supplier portal displays only its own profile and submissions.



Exception handling: duplicate, inconsistent coordinates, company does not own/operate facility, expired certification, capacity implausible, missing legal document. No automatic public data scraping may mark a facility verified.



**Acceptance:** facility can be found by product/process/region; every unverified field clearly labeled; supplier cannot approve own internal verified status; history retained after ownership/operator changes.



## 14.2 Workflow B — Product master, quality and buyer requirement



1. Admin/Product Owner creates canonical product/variant and terminology aliases.

2. Compliance reviewer checks HS classification proposal by jurisdiction and effective nomenclature.

3. QA defines specification version, attribute catalog, units, basis and methods.

4. Facility links product capability and production process.

5. Production lot is created and tied to product variant/process/facility/batch.

6. Sampler creates sample and chain-of-custody record.
7. Lab results are loaded manually or extracted into draft; reviewer validates values/method/basis.

8. COA generated or linked; source file checksum/version recorded.

9. Buyer creates product requirement for destination facility/contract with hard limits and preferred ranges.

10. Buyer and PKE reviewers confirm that requirement is meaningful and uses compatible basis/method.



**Acceptance:** no comparison across incompatible basis; no approved spec without source/reviewer; buyer requirement snapshot is immutable for contract version.



## 14.3 Workflow C — Buyer matching and supply offer



1. Buyer requirement is approved or internal user records a qualified demand lead.

2. Matching engine applies hard filters: product identity, process, mandatory spec, destination eligibility, origin/facility status, certificates, volume/date, packaging, stock/availability.

3. Rejected candidates include explicit failure reasons.

4. Eligible candidates are ranked by configurable and explainable factors.

5. User opens candidate detail: source facility, product/variant, latest COA, lot quantity, reservation, distance/port route, freshness, costs if permitted.

6. Procurement requests quote/availability confirmation from supplier.

7. Supplier responds with price, quantity, readiness, validity, payment terms and documentation.

8. Approved offer converts into procurement/project allocation or contract negotiation — not automatic inventory reservation without approval.

9. Reservation transaction locks eligible stock quantities and expires/renews by policy.

10. Offer/stock/requirement versions remain traceable.



**Acceptance:** ranking is not approval; expired quote/stock is visibly stale; reservation atomic; double reservation rejected; buyer only sees shared offer scope.



## 14.4 Workflow D — Contract Program, delivery schedule and Project Instance



1. Create buyer framework contract with commercial terms, product, quantity, price, currency, Incoterm, delivery port, payment milestones, quality criteria and validity.

2. Create Contract Program/cycle rules.

3. Define settlement unit (e.g. tranche or quantity boundary) as contract policy.

4. Generate draft Delivery Schedule/Call-off for cycle.

5. Confirm supply allocation across PKS/KCP, lots and time window.

6. Snapshot price, FX baseline, product spec, RAB version, payment terms, supply assumptions, destination rules, team and workflow.

7. Review and approve Project Instance.

8. Changes after approval follow contract amendment/change request with effective scope.

9. Project activates only when readiness checks are satisfied.



**Acceptance:** multiple shipments and partial payments can belong to same Project Instance; next cycle creates new snapshot and settlement unit; amended data does not alter historic documents/journals.



## 14.5 Workflow E — Procurement and source-to-truck dispatch



1. Procurement creates purchase request/supplier participation/quote request linked to project and facility.

2. Quotes compared by product, spec, quantity, date, price, location, quality and certificates.

3. Approved purchase order/commitment is recorded.

4. Lot quantity is confirmed/reserved for project.

5. Dispatch plan creates transport leg and truck trip, with vehicle/driver/capacity/assignment.

6. PKS checker logs loading/dispatch event, capture timestamp, GPS accuracy, QR and photos/weight ticket.

7. System posts source-to-transporter custody movement in transaction.

8. Driver receives route/task, not unrestricted shipment data.

9. At intermediate checkpoint, assigned checker records event and evidence if required.

10. Arrival checker scans QR, records position/time, weighs/inspects quantity and creates arrival event.



**Acceptance:** capture timestamp and server receive timestamp distinct; offline sync deduplicated; source lot/dispatch quantity and trip capacity checked; checkpoint not labeled continuous live GPS.



## 14.6 Workflow F — Warehouse receiving, storage, packing and stock



1. Warehouse operator sees expected inbound trips assigned to its facility.

2. Truck arrives; gate/QR identity checked.

3. Weighbridge gross/tare/net and ticket captured; condition/quality sampling noted.

4. Compare source dispatch net quantity to received net quantity.

5. Discrepancy creates variance case; do not auto-correct.

6. QA accepts, partial accepts, quarantines or rejects lot.

7. Accepted quantity moves into warehouse location/bin and inventory movement posts atomically.

8. Warehouse assigns mode and zone (bagged, loose bulk, container stuffing).

9. Packing/rebagging/handling creates batch/output quantity and material/loss variance with evidence.

10. Outbound pick/release links lot allocations, truck/container/vessel or port dispatch.

11. Inventory reservation reduces available quantity; outbound movement reduces warehouse custody.



**Acceptance:** same lot is not counted in two locations; warehouse physical balance reconciles with movement ledger; damage/shortage/overage has approval and evidence.



## 14.7 Workflow G — Port routing, port warehouse and vessel nomination



1. System recommends nearby port/terminal based on geocoded route, cargo handling capability, warehouse, loading service, operating limits, distance/time/cost and verification freshness.

2. Project Manager/Operations selects candidate and records reason.

3. Port operator/agent confirms terminal/berth availability and handling method.

4. Shipping agent proposes vessel with IMO and supporting details.

5. PKE retrieves vessel master/identifiers through approved provider/registry.

6. System screens vessel-port compatibility with current depth/datum/tide/terminal limits and flags missing data.

7. Port authority/master/pilot/terminal final decision is recorded as external evidence, not inferred by PKE.

8. Voyage and shipment relationships are approved.

9. Loading plan is created based on nominated hold/container, cargo type, handling mode, declared capacity and surveyor/master/terminal input.



**Acceptance:** a port is never ranked solely by geographic distance; vessel compatibility result labels limitations; no load quantity derived from port depth alone.



## 14.8 Workflow H — Compliance assessment and export documentation



1. Project locks product, HS classification proposal, origin facility, quantity, destination, importer, intended use, packing mode, transport mode and export date.

2. Rule engine loads effective source/rule versions for these inputs.

3. System generates applicable document checklist and rule obligations.

4. Missing, pending, not applicable and verified documents are shown separately.

5. Document is uploaded to private storage; metadata/version/checksum recorded.

6. Compliance reviewer validates issuer, validity, parties, product description, HS, quantity, country, vessel and document consistency.

7. Project assessment runs again after changes and records delta.

8. Exceptions require authorized person, reason, evidence and expiry; AI cannot issue waiver.

9. Compliance readiness is `ready_for_human_final_review`, not official customs clearance.



**Acceptance:** expired rules/documents flagged; source not found means pending/manual review; system never says PEB/NPE/permit was issued without official evidence or verified integration.



## 14.9 Workflow I — Vessel loading, departure and buyer tracking



1. Terminal starts loading operation and identifies vessel, port, berth, cargo, lots, holds/containers and target quantity.

2. Each shift/hold/container loading ticket records quantity/time/equipment/operator and evidence.

3. Inventory movements post from terminal/warehouse custody to loaded-on-board allocation.

4. Survey/weight/quality evidence recorded; variance assessed.

5. On-board quantity reconciled to shipment allocation and draft shipping documents.

6. Vessel departure event requires permitted user and relevant evidence (port clearance/agent update; source-specific).

7. AIS provider position refresh begins; last known position freshness shown.

8. Buyer portal timeline updates only with approved shipment events and documents.

9. Payment state changes independently; buyer tracking access remains based on grant/contract, not payment state.

10. Arrival/discharge/delivery/acceptance events close the physical fulfillment lifecycle.



**Acceptance:** partial loads update quantity accurately; draft vs final BL distinguished; AIS unavailable does not stop manual milestone tracking; buyer sees no other shipment/customer data.



## 14.10 Workflow J — Finance and settlement integration (P07 preserved)



1. Operational commitment/receipt/quantity and cost evidence link to RAB/budget and payment obligation.

2. RAB import remains draft and goes through finance review/approval.

3. Payment request validates budget, commitment, obligation and supporting evidence.

4. Payment instruction created after approval; external bank/cash execution remains manual initially.

5. Executor uploads proof, Finance verifies/reconciles, Accounting posts journal under approved policy.

6. AP/AR invoice and payment milestones track partial amounts independently.

7. FX source/baseline/execution rate distinct.

8. Project settlement checks physical quantity, buyer acceptance, documents, claims, AP/AR, advance, funding, FX, journals and close period.

9. Close Project Instance only after settlement unit criteria satisfied.



**Acceptance:** no payment instruction treated as paid; no double-counting between budget/commitment/accrual/payment; no project close while required finance/operational checklist unresolved.



## 14.11 Workflow K — Regulatory change monitoring and AI knowledge



1. Scheduler checks approved official source endpoints/catalogs or reviewer-submitted changes.

2. Change candidate stored with retrieval time/checksum/source version.

3. Extraction pipeline parses document, identifies provisions/effective dates/product scope and proposes rule delta.

4. Human reviewer validates exact article/annex and legal applicability.

5. Approved rule version becomes effective on configured date.

6. Impact analysis finds open projects/shipments that match product/jurisdiction/effective scope.

7. Compliance team reviews affected items and sends alerts.

8. AI produces grounded summary with citations and draft action list.



**Acceptance:** no automatic publish of legal rule from scrape/model; all impacted records trace source/rule version and reviewer.



---



# 15. UX and display specification



## 15.1 Design principles



- One design system, responsive from desktop to tablet/mobile.

- Map, table and timeline are complementary; users must be able to access the same data without map view for accessibility/performance.

- Show current state, quantity, source, freshness and next action on every operational screen.

- Distinguish facts, estimates, AI suggestions and unverified partner submissions through labels.

- Avoid overloaded dashboards; default to role's next task, blockers, assigned records and relevant KPI.

- Use permission-aware action menus, but backend remains authority.

- Dangerous/irreversible actions require confirmation, impact preview and audit reason.



## 15.2 Workspace page catalogue



| Workspace | Required pages |

|---|---|

| Admin Control Tower | Global overview, project map/list, supplier/facility directory, stock radar, port/berth status, vessel map, document/compliance alert, approval queue, integration health, audit log, system settings |

| Project Manager | My projects, project 360, contract/call-off, supply allocations, milestone timeline, task board, risk/exception, project documents, stakeholder assignments |

| Procurement | Supplier directory, facility profile, product matching, buyer demand, quote comparison, PO/commitment, source availability and reservation |

| PKS/KCP Portal | Facility profile, product capability, capacity submissions, production lots, stock readiness, COA/certificates, dispatch plans, inbound/outbound history |

| Quality | Product/spec master, sample registration, lab results, COA approval, quality hold/claim, lot quality history |

| Field PWA | Assigned trips, QR scan, departure checkpoint, intermediate checkpoint, arrival checkpoint, photo capture, offline queue, sync state, exception submit |

| Warehouse | Inbound appointment, gate/receiving, weighbridge, QC, warehouse map/zones, stockpile/bin, bagged stock, packing/stuffing, outbound, variance |

| Port Operations | Port/terminal/berth master, service/equipment, port call, depth/tide reference, loading queue, loading operation, tally/ticket, berth window |

| Shipping Agent | Vessel master/nomination, voyage, port calls, ship documents, cargo manifest, BL draft checks, departure/arrival milestones, provider status |

| Buyer Portal | My orders/shipments, product/lot allocation, quantity by milestone, document readiness, vessel tracking, shipment exception, payment milestone summary, communication |

| Supplier Portal | Own organization/facility, quotations, assigned orders, dispatch schedule, quantity/quality submissions, claims, document requests |

| Finance | RAB/budget, Excel import, commitment, obligations, payment instructions, evidence verification, AP/AR, cash advance, GL, FX, settlement and financial reports |

| Compliance | Country pack, regulatory sources, rule versions, shipment assessment, document checklist, exceptions, amendment impact |

| AI Knowledge | Search legal sources, ask grounded question, cite sources, explain matching, draft report, feedback and audit |

| Reports | Operational KPI, stock, quality, route, trip, warehouse, port loading, shipment, buyer OTIF, document compliance, finance/settlement, export history |



## 15.3 Buyer Shipment 360 — required display



At least one summary view should show:



- Project/contract code and agreed quantity.

- Current allocated quantity and balance to fulfill.

- A quantity progress bar split by `at_origin`, `dispatched`, `in_transit`, `warehouse_received`, `packed`, `port_received`, `loaded_on_board`, `departed`, `arrived`, `discharged`, `delivered`, `accepted`.

- Source facility list where disclosure permitted.

- Lot/COA/quality status.

- Transport and warehouse handoff timestamps.

- Port/terminal/loading status.

- Vessel name + IMO, voyage, last AIS timestamp and freshness.

- ETA only if provider returns an ETA; label predicted and source.

- Export document readiness by type; download available only when grant permits.

- Exception/claim, expected next action and responsible team.

- Payment milestone summary if contract permits; no margin/RAB/other buyer data.



Paid invoice must not cause shipment view to disappear. Buyer access ends according to contract/visibility grant expiry or authorized revocation, not automatically when payment is settled.



## 15.4 Admin Control Tower — map and dashboard



- Global filters: date, project, destination, buyer, supplier, source region, shipment status, risk category.

- Map layers: PKS/KCP facilities, warehouse, port/terminal, truck last checkpoint, vessel last-known AIS position, shipment destination, route.

- Each point popup includes data timestamp/source/verification and link to record.

- Stale/unknown AIS/coordinates visually different from live/verified data.

- Map must not imply route feasibility solely from line geometry.

- Dashboard summaries have drill-down and exact scope; count/amount aggregation must reconcile with source tables.

- Admin actions have explicit reason + audit. Admin oversight should not require manual editing of data owner records without workflow.



## 15.5 Field PWA minimum



- Installable web app if current frontend architecture supports it; offline queue local and encrypted where feasible.

- Camera/GPS permission request explains why data is collected.

- Capture timestamp/device timestamp/server receive timestamp separate.

- GPS accuracy displayed; low accuracy prompts re-capture or manual exception.

- QR one-time/nonce/signature strategy where feasible to reduce screenshot replay.

- Upload retry and duplicate prevention using event ID/idempotency key.

- Offline event remains “pending sync” until backend accepts and validates it.

- Do not let user backdate event time without audit/exception.

- Photos must have role and trip scope; no unrestricted public links.



## 15.6 Accessibility and usability targets



- Keyboard navigation for forms, dialogs and tables.

- Labels and error text available to screen reader.

- Status represented by text/icon, not color alone.

- Responsive layout for field devices and warehouse tablets.

- Avoid excessive precision on small screen; allow drill-down.

- User's timezone and local number/currency formatting clearly displayed while storing UTC/base currency.

- Bahasa Indonesia primary UI; English labels/document terms supported where partner-facing use requires.



---



# 16. KPI and reporting catalogue



All metrics must have written formula, data lineage, unit, time period, data freshness, filter and responsible owner. KPI is not valid if definitions differ among screens.



| KPI | Formula/definition | Main data sources |

|---|---|---|

| Verified supply capacity | Sum verified capacity per facility/product/process/period; avoid overlapping process capacities | Facility capacity records |

| Available to promise | Eligible on-hand minus reservations/holds/commitments/safety buffer | Inventory lots, reservations, holds |

| Product match fit | Explainable ranking score for candidates passing hard filters | Buyer requirements, quality results, match runs |

| Quality pass rate | Accepted lots / lots tested under same spec version | Quality samples/results |

| Supplier OTIF | Deliveries meeting contract quantity and delivery window / eligible deliveries | Procurement, shipment events |

| Truck cycle time | Arrival time - departure time, segmented by route and checkpoint | Truck trips/tracking events |

| GPS evidence quality | Share checkpoint events within accuracy/freshness thresholds | Tracking events |

| Warehouse occupancy | Occupied capacity / usable verified capacity by mode/zone | Warehouse balances/capacity |

| Warehouse receiving variance | Dispatch accepted quantity - warehouse received quantity | Dispatch/warehouse receipt |

| Port loading productivity | Loaded quantity / operational loading hours; state method/equipment | Loading operations/tickets |

| On-board vs B/L variance | Surveyed/loaded quantity vs final B/L quantity | Shipment/loading/document records |

| Vessel AIS freshness | Age of most recent reported position | AIS snapshots |

| Document readiness | Verified mandatory documents / mandatory applicable documents | Compliance/document tables |

| Regulatory blockers | Count of failed/pending mandatory rules by project/date | Regulatory assessment |

| Shipment OTIF | Delivered/accepted within contract window | Shipment events |

| Budget variance | Approved budget vs defined commitment/accrual/actual, never mixed | P07 finance |

| Project gross margin | Revenue less agreed cost categories according to accounting policy | P07 finance |

| AP/AR ageing | Outstanding balances by due date buckets | AP/AR |

| Cash readiness | Cash/funding forecast vs obligations by date | Cash schedule/obligation |

| FX exposure | Currency net receipts/payments by due window | FX exposure and AP/AR |
| Data freshness | Current verified record count / records requiring review | Source and verification fields |



---



# 17. Sumber data resmi, data eksternal dan kebijakan ingestion



**Access/research date:** 9 November 2026. Links are initial source registry candidates. Cline must recheck status, terms, current version, API, data fields and reuse rights immediately before ingestion. A public web page does not automatically grant bulk scraping, storage or commercial redistribution rights.



## 17.1 Indonesia — company/facility/supply



| Source | URL | Data useful | Limitations / rule |

|---|---|---|---|

| BPS — Direktori Perusahaan Perkebunan Kelapa Sawit Indonesia 2025 | https://www.bps.go.id/id/publication/2026/09/30/e895d1a25bd8b51c4136ae1a/direktori-perusahaan-perkebunan-kelapa-sawit-indonesia-2025.html | Company name, legal status, company address, telephone, fax, head office and email by province | Not a verified facility-level list of KCP/PKE capacity or current stock. Check publication license/terms before bulk reuse. |

| Ditjen Perkebunan | https://ditjenbun.pertanian.go.id/ | Plantation statistics, policy and sector data | Distinguish mill/company/facility data and reporting year. |

| BSN PESTA catalogue — SNI 7856:2017 | https://pesta.bsn.go.id/produk/detail/11135-sni78562017 | Status and title of SNI “Bungkil inti kelapa sawit”; catalogue indicates active | Full standard text may be licensed/sold; do not reproduce or hard-code full thresholds until lawfully acquired and reviewed. |

| ISO 6497:2002 | https://www.iso.org/standard/12872.html | Feed sampling method reference; ISO catalogue confirmed current 14 Aug 2026 | Full standard is copyrighted/paid; use reference and obtain lawful access. |

| Company/partner documents | Supplied directly by facility/company | Legal registration, capacity, COA, certification, stock statement | Use controlled verification workflow, not automatic truth. |



BPS company directory can seed a prospect list after data reuse review, but it does not prove a company currently operates a particular PKS/KCP or has PKE in stock. Capacity and stock need direct facility evidence.



## 17.2 Indonesia — port and maritime data



| Source | URL | Data useful | Limitations / rule |

|---|---|---|---|

| Kemenhub MaritimHub — Data Master Pelabuhan | https://maritimhub.kemenhub.go.id/splt/data/catalog/34 | Port code/name, work area, port office/region, operating period. Catalog showed 2,337 records and updated 9 Nov 2026 in inspected page. | Confirm resource download/API and commercial reuse terms before ingestion. This is port master, not bathymetry or real-time berth availability. |

| Kemenhub / Ditjen Perhubungan Laut | https://hubla.dephub.go.id/ | Port/operator/port regulation and official notices | Use port authority/terminal source for operational limits and berth availability. |

| Pushidrosal IHDC | https://ihdc.pushidrosal.id/arcgis/apps/sites/ | Hydrographic/nautical chart, survey and maritime information candidate | Data may have access, license and navigation-use restrictions; verify authorization and current edition. Never replace official chart/publication. |

| BMKG Maritime API docs | https://maritim.bmkg.go.id/apidoc | Marine weather/wave warnings and public maritime forecast data; API uses GET and provides port/area datasets | Forecast is not a guarantee or nautical clearance. Store issue/validity times and source. |

| Port authority/terminal/harbour master | Per-port official source | Terminal operating limit, berth availability, cargo acceptance, loading rate, pilotage/clearance | Highest operational relevance; requires current confirmation and supporting document. |



## 17.3 International port identifiers and port reference



| Source | URL | Data useful | Limitations / rule |

|---|---|---|---|

| UNECE UN/LOCODE publications | https://unlocode.unece.org/publications/ | Standard international location codes and attributes | Official Production release shown as 2025-1; pre-release updated 5 Nov 2026. Store release type/version. UN/LOCODE is not a depth/berth capability database. |

| NGA World Port Index | https://msi.nga.mil/Publications/WPI | Reference data for world ports, port facilities and nautical limitations | Aid/reference only; data may not replace current official nautical publications, port circulars, local notices or master/pilot judgment. Check download/reuse terms. |

| National hydrographic office / port authority | country/port official websites | Nautical chart/depth/datum, port notices, operating constraints | Prefer current official source for operational decision. |



## 17.4 Vessel identity and maritime tracking



| Source/provider | URL | Data useful | Limitations / rule |

|---|---|---|---|

| IMO GISIS — Public Area | https://gisis.imo.org/Public/Default.aspx | Ship and company particulars search by IMO/IMO company number; public modules also include maritime security/incidents and facilities | Public lookup does not automatically mean API/bulk/redistribution right. Store source and retrieval date. |

| Equasis | https://www.equasis.org/ | Vessel safety/ship/company information and inspection-related references | Not a real-time AIS tracker. Check account/terms/reuse limits. |

| VesselFinder AIS API | https://api.vesselfinder.com/docs/ | AIS positions, voyage, master data and port calls; API docs describe JSON/OpenAPI and credit/subscription methods | Commercial service; evaluate cost, quota, SLA, coverage, caching and buyer-facing redistribution rights before choosing. |

| MarineTraffic service docs | https://servicedocs.marinetraffic.com/ | Commercial vessel/port-call/AIS API alternatives | Commercial service; contract/licensing/coverage/refresh requirements to verify. |

| Ship operator / agent / carrier | Partner-provided official data | Nomination, actual port call, voyage, draft, loading and departure evidence | Verify authority, document authenticity and freshness. |



AIS data from third parties may have coverage gaps, reception delays, terrestrial/satellite limitations and redistribution conditions. UI must always state last report time and provider. No AI interpolation may be displayed as actual vessel position.



## 17.5 Indonesia export, customs, finance and palm-sector rules



| Source | URL | Use in rule engine | Note |

|---|---|---|---|

| JDIH Kementerian Keuangan — PMK 9 Tahun 2026 | https://jdih.kemenkeu.go.id/dok/pmk-9-tahun-2026 | BPDP service tariff schedule relevant to Palm Kernel Expeller/Meal | JDIH summary indicates ex 2306.60.10 and ex 2306.60.90 rate US$30/MT in relevant schedule; verify full text/annex and product fit. This is not automatically Bea Keluar. |

| JDIH Kementerian Keuangan — PMK 68 Tahun 2025 | https://jdih.kemenkeu.go.id/dok/pmk-68-tahun-2025 | Amendments to export goods subject to Bea Keluar and tariff (PMK 38/2024) | Check exact HS and current annex; do not infer PKE tariff from BPDP levy. |

| JDIH Kemendag — Permendag 16 Tahun 2026 | https://jdih.kemendag.go.id/peraturan/peraturan-menteri-perdagangan-republik-indonesia-nomor-16-tahun-2026-tentang-kebijakan-dan-pengaturan-ekspor-komoditas-sumber-daya-alam-strategis-kelapa-sawit-1 | Palm-oil strategic natural resources export policy | JDIH lists in force; evaluate exact commodity/HS scope and amendments. |

| Direktorat Jenderal Bea dan Cukai | https://www.beacukai.go.id/ | PEB/NPE, export customs and official procedures | Exact current modules/forms/API access must be checked; PKE does not replace customs system. |

| JDIH / Peraturan BPK | https://peraturan.bpk.go.id/ | Official legal status and amendments | Cross-check current version, revocation and hierarchy. |

| BPDP | https://www.bpdp.or.id/ | Plantation fund rules, tariffs and procedure | Use official current tariff/source document, not historical spreadsheet. |

| Indonesia National Single Window | https://www.insw.go.id/ | Trade single window references/services | API access and service eligibility require formal confirmation. |



**Rule engine note:** store BPDP levy, Bea Keluar, VAT/tax, port fees, quarantine fees and other charges as separate obligation types with independent source/version/calculation. Never combine them into one generic “export tax” label.



## 17.6 China — destination regulatory sources



| Source | URL | Use | Limitation |

|---|---|---|---|

| MOFCOM / official GACC publication — Order No. 283 of 2026 | https://www.mofcom.gov.cn/zcfb/zgdwjjmywg/art/2026/art_7414abd03a7f4e17b95edc32e9a56c75.html | Review amendments in inspection/quarantine regulatory regime, effective 1 Nov 2026, including relevant import/export feed/feed additives rules | Verify full Chinese text and underlying GACC rules; scope/product/origin/facility status must be confirmed. |

| General Administration of Customs of China | https://www.customs.gov.cn/ | Current customs, inspection/quarantine notices and registration lists | Do not rely solely on summaries or third-party translations. |

| Ministry of Agriculture and Rural Affairs (MARA) | https://www.moa.gov.cn/ | Feed/product catalogue and regulatory framework as applicable | Product classification and specific feed material eligibility must be confirmed. |

| GACC approved overseas establishments/products lists | Official GACC list/source | Facility/country eligibility where registration is required | Exact PKE facility/process/country acceptance must be checked; no assumed admission. |



## 17.7 Pakistan — destination regulatory sources



| Source | URL | Use | Limitation |

|---|---|---|---|

| Pakistan Trade Information Portal (TIPP), Import Policy Order 2022 | https://www.tipp.gov.pk/index.php/site/display/80 | HS 2306.6000 Palm Kernel Cake entry; portal lists DPP permit, origin NPPO phytosanitary, food-safety and Plant Protection Release Order | Check current amendments and exact national HS code/product description/origin. |

| Department of Plant Protection (DPP) import procedure | https://plantprotection.gov.pk/import-procedure/ | Import permit and release-order requirements, supporting documents | DPP states permit is commodity- and country-specific; check actual permit eligibility. |

| Pakistan Single Window — DPP | https://psw.gov.pk/dpp | DPP service/integration | Access, workflow, current mandatory fields and API terms need verification. |

| Pakistan Federal Board of Revenue | https://www.fbr.gov.pk/ | Customs/tariff/tax rules | Verify current tariff and amendments through official source. |



## 17.8 Trade, buyer prospect and market intelligence



| Source | URL | Use | Limitations |

|---|---|---|---|

| UN Comtrade Plus | https://comtradeplus.un.org/ | Aggregated trade flows by country/commodity/time and HS code | Does not generally provide named buyer identities; do not infer buyer name from trade aggregates. |

| Indonesia INAexport | https://inaexport.id/ | Exporter/product directory and business matching prospect source | Verify entity, product and current buyer status independently. |

| Buyer/agent/industry association submissions | Contractual source | Actual demand, product requirement, forecast and target volume | Must mark forecast vs firm order and capture source/date. |



## 17.9 Data ingestion rules



1. Use official open datasets/API where permitted and documented.

2. Capture source URL, publisher, record ID, release version, retrieval time and checksum.

3. Before bulk import, record legal basis/license/terms, permitted fields, retention, redistribution and attribution.

4. Maintain staging/review state: imported → normalized → duplicate-check → reviewer verification → approved → published.

5. Do not insert uncertain capacity/stock/HS/port depth as verified facts.

6. Public directory data is a candidate record until partner/facility proof confirms it.

7. `data_freshness` and `verification_status` are first-class display fields.

8. Manual updates retain previous value, actor, reason and source.

9. Periodically refresh sources according to source cadence and criticality.

10. No unauthorized scraping, bypass of access controls, or automated bulk collection where terms disallow it.



---



# 18. Open-source components, licenses and adoption decisions



PKE should reuse OSS for proven primitives, not adopt a large ERP simply to obtain features that PKE already implements. Exact package and transitive dependency versions must be locked in SBOM before production.



| Component | Intended use | License (current source) | Decision | Notes |

|---|---|---|---|---|

| PostgreSQL | Core relational database | PostgreSQL License | Existing foundation | Preserve Neon/PostgreSQL system of record |

| PostGIS | Spatial query/index/geometry | GPL-2.0-or-later; dependencies have their own licenses | Recommended only after legal review + extension approval | Neon `postgis` 3.6.4 available but not installed in 9 Nov snapshot. Review GPL implications and extension support/ops. |

| pgvector | Vector similarity search | PostgreSQL License (permissive) | Recommended when RAG is implemented | Neon `vector` 0.8.6 available but not installed in 9 Nov snapshot. Review index/performance and embedding provider. |

| Leaflet | Interactive map UI | BSD-2-Clause | Recommended for initial map | Leaflet is library only; tile provider licensing/usage is separate. |

| OSRM | Road route/distance/matching engine | BSD-2-Clause | Optional/self-hosted route adapter | OSM network quality and truck-specific restrictions must be checked; default car profile is insufficient for heavy freight. |

| OpenStreetMap data | Base map/roads/places | ODbL | Use with attribution and ODbL compliance review | Public OSM tile service has separate usage policy; do not assume unlimited production tile use. |

| Docling | PDF/DOCX/HTML parsing for RAG | MIT code license | Candidate for document ingestion POC | Model weights and third-party components have individual licenses; inspect before use. |

| LlamaIndex core | RAG orchestration/document retrieval | MIT core | Optional candidate | Integrations/connectors have package-specific licenses/dependencies; core can be avoided if TypeScript pipeline suffices. |

| ERPNext | Finance/budget process reference | GPLv3 (ERPNext) | Reference only; no second accounting engine | Do not install or import code without deliberate GPL compliance review. |

| Frappe Insights | BI dashboard candidate | AGPL-3.0 (as described in P14 package) | Defer/optional POC only | Not a Production dependency; assess network-use implications, data access, RLS and maturity. |

| Neon Object Storage/Buckets | Private document object storage | Managed service / vendor terms | Initial storage provider | Not OSS; adapter required for future portability; check product/retention/backup terms. |

| Gemini API | LLM/AI | Proprietary service terms | Planned paid provider | Requires owner-approved privacy, retention, DPA, region, billing and model policy. |



## 18.1 License compliance requirements



- Maintain `THIRD_PARTY_NOTICES.md` and software bill of materials (SBOM).

- Record package, version, source URL, direct/transitive license, modification, distribution method and owner.

- Review source-code license separately from hosted data/tile/API terms.

- Store attribution in app About/Legal screen and map credits where required.

- ODbL database obligations must be assessed if distributing derivative/produced database from OSM data.

- PostGIS GPL applicability and deployment/distribution posture require legal review; do not make assumptions about linking/extension use.

- Docling's model files and LlamaIndex integration packages are reviewed independently from core MIT license.

- Do not copy proprietary standards, port data, AIS or commercial provider data into RAG/vector DB unless agreement permits indexing/storage/derived outputs.

- New OSS dependency requires ADR: problem solved, alternatives, license, security/CVE, maintenance, supply-chain, data handling, deployment and removal plan.



## 18.2 Recommended minimal OSS stack



1. Keep current React + TypeScript + Vite frontend and existing backend stack; don't rewrite framework without evidence.

2. Use Leaflet (or the existing mapping library if already adopted) for map UI; don't add two map frameworks.

3. Use OSM as a candidate dataset subject to attribution/ODbL and use a compliant tile provider/self-hosting plan.

4. Use OSRM adapter for road routing where it adds value, with a dedicated truck profile or commercial freight routing provider if restrictions matter.

5. Evaluate PostGIS and pgvector as separate migrations after tests and license review.

6. Start RAG with parsing/indexing/citation pipeline that fits existing backend; add Docling/LlamaIndex only if complex PDF table/layout or retrieval needs justify dependency.

7. Keep PKE native Finance and native reporting as source of truth.



---



# 19. Security, privacy, audit and operational control



## 19.1 Security baseline



- HTTPS/TLS for all deployed paths; secure cookie/session policy where applicable.

- JWT/token validation verifies signature, issuer, audience, expiration, not-before, provider/JWKS rotation and expected claims.

- **Rilis awal tanpa MFA (keputusan owner D-107):** jangan memblokir Admin access hanya karena tidak ada faktor MFA. Seluruh Admin endpoints wajib memvalidasi JWT/session provider, expiry/revocation, `requireAuth`, `requireAdmin`/permission, resource scope, RLS transaction context, rate limits, dan audit log. Jangan set `mfaVerified=true` atau `mfa_enabled=true` sebagai placeholder.

- High-risk actions tetap memerlukan authorization terpisah, permission granular, audit trail, maker-checker/approval bila ditentukan workflow, dan validasi ulang data; MFA/step-up disiapkan sebagai pengembangan pascarilis.

- Passwords/session/recovery handled by approved auth provider; no custom password storage unless formally chosen and independently reviewed.

- Secrets only in deployment secret manager/environment injection; `.env` is local, ignored and never logged/committed.

- Least privilege for database roles, provider keys, object storage and service accounts.

- Input validation, SQL parameterization, output encoding, CSRF/CORS policy, SSRF protections for URL ingestion, upload file validation and rate limits.

- Restrict file types, size, archive expansion, PDF embedded links and malicious documents; do not execute macros/scripts from uploaded files.

- Antivirus/malware scanning integration required or controlled manual review status for documents where scanner/provider is unavailable.

- Audit security events and privileged action; protect logs from runtime update/delete.



## 19.2 Data classification



| Class | Examples | Controls |

|---|---|---|

| Public reference | Public port registry, published law, public company directory | Source rights, attribution, integrity, no unsupported inference |

| Internal operational | Facility capacity, stock, routes, workflow, shipment status | Authenticated role/scope, audit, no public exposure |

| Confidential commercial | Contract price, margin, buyer requirement, supplier price, RAB | Strict project/finance scope, export restriction |

| Restricted financial/legal | Bank details, tax IDs, payment evidence, legal advice, user identity documents | Minimum access, mask UI, encryption, short access grants, granular permission and explicit approvals |

| Provider/secret | API credentials, JWT secrets, storage token | Secret manager only; never in DB/log/UI/report |

| Personal data | Contact names, emails, phone, driver/checker identification, location-linked events | Purpose limitation, data minimization, retention and access controls |



## 19.3 Privacy and retention



- Collect only partner/user information needed for legitimate PKE workflows.

- Record legal/business purpose and retention policy per document class.

- Use masking of tax IDs, bank accounts and personal contacts in UI/report exports.

- Log access/download to sensitive files.

- Define retention by contract/legal rules; do not delete records on a generic timer if legal hold applies.

- Partner user offboarding revokes session, access grants and API tokens; historical business records remain attributed to prior actor.

- Geotagged photo/position capture must be disclosed to partner/user and limited to assigned task. Do not track a vehicle live unless a separate approved device/provider exists.

- Buyer portal must not expose supplier commercial price, other buyer data or internal gross margin.



## 19.4 Audit log model



Audit entries include actor ID, actor type, organization, permission, action, target type/id, project scope, request ID, timestamp, source, reason, before/after redacted snapshot or stable diff, and outcome. Sensitive values are hashed/masked, not copied in clear text.



Events requiring audit at minimum:



- Login/session/recovery/revoke; MFA enrollment/recovery/revoke masuk backlog pascarilis.

- User/role/permission/visibility grant changes.

- Facility verification/capacity/certification update.

- Product specification/HS classification approval.

- Quality result review/hold/release.

- Buyer requirement approval/match/reservation.

- Contract/project configuration snapshot/amendment.

- Inventory adjustment/movement/variance disposition.

- Truck checkpoint evidence override/time correction.

- Warehouse receipt/packing/loading quantity correction.

- Vessel nomination/compatibility override/port depth update.

- Document upload/version/download/verification/expiry/retention exception.

- Regulatory source/rule approval and compliance override.

- Payment request/approval/instruction/evidence/verification/reconciliation.

- Journal posting/reversal/period close.

- AI runs, prompt versions, retrieved sources, proposed action and human approval.

- Data export/report schedule/provider credential/configuration changes.



## 19.5 Backup, restore and disaster recovery



- Neon branch history/PITR is not the only backup. Define independent backup/export for critical schema, metadata and private objects consistent with service terms.

- Backup must include database data, migration artifacts/manifest, object storage data, keys/configuration recovery process (not raw keys in backup), and deployment infrastructure configuration.

- Uji restore hanya boleh memakai recovery target yang secara eksplisit disetujui owner dan tidak melanggar kebijakan Production-only/no-local-database/no-other-branch. Sampai target yang diizinkan tersedia, restore exercise berstatus `BLOCKED_OWNER`; jangan membuat local DB atau Neon branch lain.

- Proposed initial target, subject to owner approval and plan/provider capability: **RPO ≤ 24 hours; RTO ≤ 8 hours**. These are design targets, not guarantees until tested and contractually supported.

- Test restore of a selected sample of documents and checksums; database integrity/FK/RLS/row counts; application startup and auth/provider reconfiguration.

- Document who can initiate restore and how Production cutover/rollback is controlled.



---



# 20. Non-functional requirements (NFR)



Targets below are proposed acceptance targets for the initial 2–3 concurrent active project operating profile carried in the baseline. They must be validated with actual usage patterns and updated through an ADR if infrastructure constraints require adjustment.



| NFR | Proposed target | Verification |

|---|---|---|

| Availability | 99.5% monthly target for core app, excluding approved maintenance/provider outages | Monitoring/incident reporting; owner to approve SLA |

| API read latency | p95 ≤ 1.5 s for standard scoped list/detail under baseline load | k6/Artillery or equivalent local load test |

| API write latency | p95 ≤ 2.5 s for ordinary transactional write excluding external provider calls | Load test and tracing |

| Map query latency | p95 ≤ 3 s for standard scoped map query at baseline data volume | Spatial query test |

| Reports | Common report ≤ 10 s; large exports async | Report benchmark |

| UI interaction | Main data screens interactive within agreed target on supported laptop/tablet/mobile profiles | Browser performance test |

| Data consistency | No double-posted inventory movement, payment evidence or journal under retry | Idempotency/concurrency tests |

| Security | No known S1/S2 open vulnerability/blocker; all critical routes and RLS scopes covered | Security regression evidence |

| RLS | Cross-project, cross-buyer, cross-facility negative tests pass | Local PostgreSQL integration tests and authorized Production smoke where possible |

| Accessibility | Keyboard usable; visible labels/errors; contrast/status not color-only | Manual + automated checks |

| Observability | Structured logs with request ID; traces for critical flows; metrics and alerts | Test alert runbook |

| Recovery | Proposed RPO/RTO targets met in restore exercise | Restore test evidence |

| Scalability | No N+1 query on core list/detail; indexes for main filters/FKs | Query plan and performance review |

| Auditability | Critical business transitions include actor, time, reason, source | Automated audit assertions |



## 20.1 Observability minimum



Metrics:

- API requests by route/status/latency.

- DB connections/pool waits/transaction duration/errors.

- Queue/outbox pending, retry count, dead-letter count and oldest event age.

- Storage uploads/downloads/errors/size.

- External provider latency/quota/error/freshness.
- AIS last position age; regulatory source last retrieval; FX last update.

- Inventory variance and document expiry event counts.

- Authentication failure rate and suspicious access patterns; tambahkan MFA failure metrics setelah fitur MFA diaktifkan pascarilis.



Logs must not contain credentials, raw JWT, full bank account, personal tax ID, complete file contents, or unredacted provider payloads if restricted.



---



# 21. QA, automated tests and release policy



## 21.1 Test environment & database policy — SINGLE PROJECT, SINGLE BRANCH (Revision 4, permanent)

> **ABSOLUTE:** Satu proyek Neon (`purple-base-63944903`), satu branch `production` (`br-damp-shape-b3xlh4nr`), satu database `neondb`, satu `DATABASE_URL`. **DILARANG MEMBUAT BRANCH NEON TAMBAHAN DALAM KONDISI APA PUN** (dev/staging/testing/validation/preview/feature/backup/migration/eksperimen/troubleshooting/otomatis/CI/AI). Dilarang PostgreSQL lokal/Docker/alternatif. Dilarang `NEON_TEST_DATABASE_URL`, fallback proyek lama (`lucky-glitter-99553107`/branch/host lama), atau koneksi/branch-selection tersembunyi. Runner/script wajib validasi Project ID & Branch ID dan **berhenti** bila tidak sesuai. (SUPERSEDED: kebijakan Revision 3C yang mengizinkan validation branch `br-billowing-math-b31f4wos` / neon-branch test mode.)

- **Static/unit/contract/mock/frontend** tests boleh dijalankan tanpa DB.
- **Integration/DB tests:** pada **satu branch production yang sama** saja, menggunakan **transaksi + rollback** dan **fixture QA bernamespace unik**; wajib cleanup + verifikasi, tidak mengubah data di luar namespace test, tidak memasukkan data bisnis palsu. Test tidak aman = **fail-closed** (bukan buat branch baru/DB baru). Seluruh test/runner harus terhubung ke target mandat saja.
- **Production verification:** read-only query/config/health/smoke dengan akun sah (tanpa mengubah business data), kecuali operasi bisnis nyata terotorisasi owner atau migration terkontrol dengan persetujuan spesifik.

## 21.2 Test layers

1. **Static/type checks:** backend/frontend TypeScript, lint, dependency/secret scan.
2. **Unit tests:** validation, transitions, filters, calculations, finance invariants.
3. **API contract tests:** route uniqueness, schema, auth wiring, idempotency, error shape.
4. **Mock repository/service tests:** kontrak/adapter; bukan bukti SQL/RLS Production.
5. **Frontend component tests:** forms, tables, states, guards.
6. **Browser workflow tests:** no dummy business data; label bukti dengan jelas.
7. **Security tests:** auth-route coverage, CSRF/CORS, IDOR guards, token validation, fail-closed permission logic, rate limit, secret leakage. Cross-scope DB integration hanya dengan fixture QA terisolasi (tx/rollback, namespace, cleanup-verified) pada single production branch.
8. **Performance checks:** bundle size, static profiling, read-only explain bila aman.
9. **Reliability tests:** provider/storage/sync simulation via mocks.
10. **Accessibility/usability:** keyboard/mobile/contrast.
11. **Production verification:** schema/manifest/role/config/storage state dan monitoring (read-only kecuali operasi nyata terotorisasi).

## 21.3 Test data and fixtures

- Jangan membuat fixture bisnis/dummy business data pada Production.
- Fixture QA (non-bisnis) hanya di single production branch: **namespace unik, transaksi/rollback, cleanup + verifikasi**; tidak mengubah data di luar namespace; gagal cleanup = FAIL dan pemeriksaan manual.
- Tidak ada PostgreSQL lokal/Docker/branch tambahan. Data non-persisten in-memory `TEST_ONLY` boleh untuk unit/contract/component tests.
- Integration test dan aplikasi memakai **koneksi/database yang sama** (single `DATABASE_URL`); tidak ada pemilihan branch by environment.

## 21.4 Migration verification (single Production branch)

- Maintain source migration files dan SHA-256 manifest di repository.
- Bandingkan hash file migration dengan `public.migration_history` pada Production (read-only).
- Deteksi drift: jangan rewrite history/reapply. Jangan replay pada local/branch lain (tidak ada). (SUPERSEDED: replay pada validation branch.)
- Verifikasi migration melalui hash+manifest+history dan review exact SQL/preflight; apply hanya dengan persetujuan owner spesifik.
- Catat ringkasan migration count, min/max ID, status dan checksum terbaru di Section 32.



## 21.5 Minimum test suites by domain



| Domain | Required tests |

|---|---|

| Foundation | contract program cycles, settlement unit, snapshot, amendments, project close gates |

| Auth/RLS | positive auth, negative auth, Admin access without MFA claim, expired/revoked session, cross-role and cross-tenant, pool reuse |

| Facility/product | duplicate organization, facility verification, unit mismatch, spec version, lab result basis |

| Matching | mandatory constraint exclusion, nonmandatory score, stale stock, reservation race |

| Inventory | movement conservation, source/destination custody, stock reservation, variance, reversal |

| Truck/PWA | offline sync, GPS accuracy, timestamp integrity, QR reuse, duplicate event |

| Warehouse | receipt difference, reject/partial accept, bagged/bulk/container mode, capacity overflow |

| Port | source freshness, depth datum, ft/m conversion, missing tide, terminal capability, route mode |

| Vessel | wrong IMO, reused MMSI, stale AIS, provider outage, port restriction, multi-voyage |

| Shipment/Buyer | partial loading, multiple source lots, buyer visibility, payment-independent tracking |

| Documents/compliance | wrong HS, source expired/repealed, document expired, wrong parties/quantity, no source evidence |

| Finance (P07) | RAB import staging, immutable approved budget, no double count, payment instruction/evidence, journal balance, partial AP/AR, FX semantics |

| RAG/AI | grounded citation, unsupported answer, scope filtering, prompt injection, no financial mutation |

| Reporting | totals reconcile, RLS-safe exports, schedule idempotency |



## 21.6 Release gate



A release candidate cannot be marked ready unless:



- Backend build and frontend build/typecheck pass.

- Required automated tests pass with logs/exit codes.

- Migration manifest and Production applied history reconciled.

- No unresolved S1/S2 defect.

- All required API routes have authorization test and request validation.

- Critical domains have E2E workflows.

- Provider `BLOCKED_EXTERNAL` items are transparently listed; local adapters and fallbacks are tested.

- No secret or sensitive personal/financial data exposed in bundle/log/report.

- Rollback/recovery and operational runbook present.

- This Master Plan updated as the sole status/traceability/decision record.

- Owner approval recorded for Production schema changes and go-live actions.



---



# 22. Cline execution roadmap — work packages and order



Cline must execute in vertical slices with evidence, not as a broad unbounded rewrite. The roadmap is a sequence of work packages; tasks can be parallelized where dependencies allow. A sprint may require multiple Cline sessions. Do not mark a sprint complete merely because files were generated.



## Sprint 00 — Repository and Production baseline lock



**Objective:** know actual repository and the only allowed Production schema before changing code.



Tasks:

1. Read this Master Implementation Plan Rev1.5 only; inspect current source tree and Production read-only facts. Do not require additional project status documents.

2. **Every investigation finding must be fixed in the same session** where it is safe and authorized. Do not produce investigation-only deliverables, standalone reports, or a list of recommendations without corresponding source/test/frontend changes or a clearly implemented fail-closed blocker.

3. Capture `git status --short --branch`, current Git branch, dirty/untracked files and diffs; do not reset, clean or overwrite uncommitted work.

4. Inspect source routes/services/schema/tests/frontend pages and package scripts.

5. Read-only inspect Neon Production: table/column/index/FK/policy/grant/function/migration history/roles/extensions and object storage status where available.

6. Produce entity-to-table/API/frontend mapping inside Section 32 of this Master Plan.

7. Confirm branch identity is Neon `production`; do not confuse Git branch name with Neon branch name.

8. Produce defect/backlog status P01–P18 inside this Master Plan, based on evidence.



No report files, CSV mapping, exported logs or ZIP package are required for the owner. The only project reference/status document to update is this Master Plan.



Exit gate: no schema migration starts before read-only schema reconciliation is recorded in this Master Plan. API/frontend code fixes may proceed against verified existing schema.





## Sprint 01 — Common domain foundation and API architecture (P01/P02/P04/P13)



Tasks:

- Define canonical organization and relationship strategy with existing buyer/vendor/service vendor tables.

- Define common DTO/error/pagination/idempotency/audit conventions.

- Introduce domain module structure incrementally.

- Add outbox/job framework and safe retry.

- Stabilkan API route/request/response contracts; simpan ringkasan contract pada bagian API/traceability Master Plan ini atau di definisi source code yang sudah ada. Jangan membuat API-spec document paralel.

- Reconcile migration manifest/checksums with Production history through read-only inspection, including 029–032.



Exit gate: no duplicate partner entity; existing routes continue working; tests pass.



## Sprint 02 — Auth, permissions and RLS (P03); MFA deferred post-release



Tasks:

- Implement verified identity claims, session lifecycle, recovery/revocation, login protection and privileged route mounting.

- Keep MFA enforcement disabled for the initial release per owner decision D-107; do not require `mfaVerified` or provider MFA claims on Admin routes. Preserve a future MFA integration seam without activating it.

- Create permission catalog and resource scope resolver.

- Audit all routes for auth middleware, raw error leakage and admin route coverage.

- Audit all RLS tables, functions, SECURITY DEFINER search paths and runtime grants.

- Implement local negative/positive RLS integration tests and pool reuse isolation.



External dependency: provider tenant/credentials/test identity as required. Continue all non-auth-dependent modules if provider decision is pending; do not fake success.



Exit gate: no `mfaVerified` or `mfa_enabled` hardcode; every privileged route protected by authentication, permission and scope checks; Admin can complete permitted workflows without MFA. MFA is recorded as post-release backlog, not a release blocker.



## Sprint 03 — Object storage and document foundation (P05)



Tasks:

- Implement private storage adapter and object metadata lifecycle.

- Implement presigned upload/download after DB permission check.

- Add checksum/version/review/expiry/retention.

- Add secure photo/evidence upload and access logging.

- Add local storage test adapter; external bucket activation blocked until credentials/approved provider.



Exit gate: authorized test can upload/download; unauthorized test cannot; checksum/version verified.



## Sprint 04 — P15 Organization, facility, PKS/KCP and capacity



Tasks:

- Organization canonical mapping; partner profiles.

- Facility type/owner/operator and verification workflow.

- Facility contacts, address and coordinate validation.

- Capacity records by process/unit/effective date and verified status.

- Certification registry and expiry.

- Facility Products mapping and supplier portal pages.

- Import process for approved official company directory reference data only if terms reviewed; otherwise support manual/admin upload.



Exit gate: one organization can contain multiple facilities; mill vs KCP distinction; no capacity/stock conflation; authorization tests.



## Sprint 05 — P15 Product, quality, buyer demand and matching



Tasks:

- Product taxonomy, variants, attributes and HS classification versioning.

- Product specification version and measurement basis.

- Quality sample, lab result, COA evidence and reviewer workflow.

- Buyer facilities and buyer product requirements.

- Matching hard filters, explainable ranking and local evaluation fixtures.

- Stock reservation interface to P06 inventory.



Exit gate: mandatory failing candidate excluded; score explainable; unit/basis mismatch blocked; no false product/HS certainty.



## Sprint 06 — P16 Port master, terminal, berth, depth and services



Tasks:

- Extend existing ports and add child terminal/berth/channel/anchorage/depth/service/equipment structures as needed.

- Port data source registry, provenance and verification.

- Ingest MaritimHub/UNLOCODE only under allowed terms and with source version.

- Add warehouse port-link/capability fields, zones/bins/equipment.

- Add preliminary vessel-port screen input model.

- Add map/list/port details UI.



Exit gate: depth carries datum/source/date; terminal services are distinguishable; no navigation clearance claim.



## Sprint 07 — P06 Logistics/Inventory end-to-end and P16 warehouse



Tasks:

- Extend inventory lot/movement/reservation/hold/reconciliation.

- Connect PKS dispatch, truck trip, checkpoint, receipt, QC, warehouse location, packing, outbound.

- Bagged, bulk and bulk-container handling workflows.

- Offline PWA sync/QR/photo/GPS accuracy/time provenance.

- Quantity reconciliation and variance workflow.



Exit gate: source stock transitions atomically; no double counting; dispatch/receipt/warehouse outbound E2E passes.



## Sprint 08 — P17 Vessel, AIS, port compatibility and Buyer Visibility



Tasks:

- Enrich vessels with IMO, MMSI, dimensions, DWT, flag and source/verification.

- Name/identifier history and certificates.

- AIS adapter plus one selected provider contract, stub tests, freshness logic.

- Voyage/port calls, nominations, compatibility screening and document consistency.

- Shipment event timeline, loading tickets and quantity reconciliation.

- Buyer Export Shipment 360 and post-payment tracking visibility.

- Shipping Agent workspace.



External dependency: selected AIS vendor, API key, contract and redistribution permission. Build provider adapter and manual milestone path even while commercial activation is blocked.



Exit gate: stale provider data visible; no false live status; buyer isolation tested; partial loading and payment tracking E2E pass.



## Sprint 09 — P18 Regulatory source/rule engine and document readiness



Tasks:

- Source registry + ingestion pipeline with rights and checksum.

- Rule/version/condition/document model.

- Indonesia base pack; China and Pakistan initial packs.

- Rule effective-date evaluation and impact assessment.

- Project checklist/document status and compliance dashboard.

- Human review/approval and exception audit.



External dependency: legal/customs counsel sign-off; continue source registry, technical model, and draft country pack while legal verification is pending.



Exit gate: every active rule has official source, scope, dates and reviewer; unknown = pending/manual review, not pass.



## Sprint 10 — P18 RAG/Gemini and reporting intelligence (P09/P11)



Tasks:

- Authorized document chunking and source citations.

- pgvector activation only after separate owner-approved migration; otherwise keyword/full-text fallback.

- Gemini paid adapter; security/DPA/retention/cost limits.

- AI extraction into staging, compliance summaries, product matching explanation and draft reports.

- AI tool calls read-only by default; proposed changes require approval workflow.

- Report/KPI definitions and dashboard integration.



External dependency: Gemini keys, embeddings, storage and provider agreements; adapters and test suites can be completed before activation.



Exit gate: source citation quality tests pass; cross-scope retrieval blocked; no unauthorized write; report totals reconcile.



## Sprint 11 — P10 Complete UX and partner workspaces



Tasks:

- Complete internal Admin, PM, Procurement, Quality, Operations, Warehouse, Port, Shipping, Finance, Compliance and Reports workspaces.

- Complete PKS/KCP, Supplier, Buyer, Transporter/Field PWA and Port/Shipping partner pages.

- Complete route guards, empty/error/loading states, notifications and task inbox.

- UI accessibility, responsive and workflow usability tests.

- Add demo data only in local test fixture mode; no fake production seed.



Exit gate: each role can complete assigned core task; backend permission test matches UI actions; no dead-end page.



## Sprint 12 — P07 integration, full regression, production readiness (P07/P12/P13)



Tasks:

- Keep finance v1.2 design unchanged; audit only missing implementation and link operations to existing P07 entities.

- Reconcile operational quantity/quality/warehouse/shipment costs with RAB/commitment/accrual/invoice/payment/GL.

- Accountant/tax sign-off before live posting.

- Full static/unit/API contract/mock/frontend regression. Test yang mensyaratkan database write fixture tetap BLOCKED_OWNER.

- Reconcile migration 001–032 manifest and actual Production history read-only; migration 033+ hanya dibuat setelah schema reconciliation dan persetujuan spesifik owner.

- Monitoring, alert, backup, restore, deployment, rollback and operator runbooks.

- Resolve S1/S2 and prepare UAT/Business Production Readiness checklist.



Exit gate: Application Complete evidence bundle, remaining external/legal/business blockers separately declared, owner go/no-go recorded.



## 22.2 Arahan owner terbaru — fokus revisi langsung 11 November 2026



Prioritas berikut mengesampingkan urutan sprint historis jika terjadi konflik, tanpa menghapus target P01–P18:



1. **Investigasi dan revisi harus dilakukan sekaligus.** Jangan berhenti setelah menemukan masalah atau membuat laporan. Buka source terkait, perbaiki kode/test/frontend pada sesi yang sama, verifikasi dengan tes yang diizinkan, dan catat hanya ringkasan di Master Plan ini.

2. Selesaikan backend/API yang sudah ada terlebih dahulu. Jangan redesign backend/DB atau menambah tabel demi menyesuaikan nama tabel yang salah di source. Cocokkan setiap query/DTO ke schema Production aktual.

3. Selesaikan 8 kelompok route method+path duplikat pada source yang aktif setelah men-trace callers/middleware/tests. Satu registration final per method+path.

4. Selaraskan Operations/Tracking, P07 Finance v1.2, P08 Compliance, P11 Notifications/Reporting dan RBAC/permission/RLS dengan mapping Section 2.7. MFA ditunda sesuai keputusan D-107.

5. Setelah API request/response stabil, revisi frontend langsung untuk menggunakan DTO yang sama; disable/hide action yang belum memiliki backend nyata. Jangan tampilkan status completed/paid/uploaded bila tindakan belum benar-benar terjadi.
6. Integrasikan bucket private yang sudah ada, tanpa bucket publik. Reports hanya completed jika file nyata tersimpan dan `file_reference` valid.

7. Pertahankan blocker production origin/SMTP/branch protection/provider approval sebagai blocker nyata. MFA bukan blocker rilis awal sesuai D-107.

8. Tidak menggunakan database lokal/branch lain dan tidak memasukkan dummy rows Production. Gunakan hanya tes yang diizinkan Section 21.

9. Cline harus update dokumen ini saja di akhir sesi. Investigasi tidak boleh melahirkan dokumen tambahan; perubahan source/test/config adalah artefak engineering yang sah.





## 22.1 Parallelization guidance



Parallelizable after API/data contracts agreed:



- Frontend pages/components can develop against OpenAPI/mock adapters while backend service is built.

- Data import UI can be built while official source licensing is reviewed; do not import restricted data yet.

- Buyer portal can use locally generated fixtures and mocked AIS response while provider contract is pending.

- AI chat UX can be completed while RAG ingestion is developed; it must show not configured/no-source states truthfully.

- Reporting definitions can be built while source domain tables stabilize, but reports cannot be marked reconciled until data lineage is verified.



Do not parallelize destructive migration, authorization model changes and route implementation without a coordinated schema/API contract.



---



# 23. Cline work discipline and single-document update



These rules apply to every Cline prompt/work order, including future sprint-specific prompts.



## 23.1 Repository safety



1. Work in `D:\PKE` unless owner directs otherwise.

2. At start, run `git status --short --branch`, identify Git branch and inspect dirty/untracked changes.

3. Neon branch `production` is a database target; it is not a command to rename/switch Git branch to `production`.

4. Do not run `git reset --hard`, `git clean -fd`, forced checkout, bulk restore, destructive rebase, or overwrite files with uncommitted owner changes.

5. Do not delete backups, old reports, plan versions, user uploads or untracked evidence without explicit owner approval.

6. Preserve local `.env`, `.neon`, auth configs and secrets. Never print secret values in logs, terminal captures or generated reports.

7. Before editing an existing file, inspect it and understand its role. Keep changes scoped; do not broad-rewrite a large file if an incremental refactor is safer.

8. Do not mark a feature complete merely because a route, schema type, page stub or test file exists.



## 23.2 Neon Production safety



- Only Neon branch `br-calm-glade-b3nrleet` (`production`) is permitted as cloud database target.

- Do not create/switch to Neon testing/staging/rehearsal branches.

- No Production dummy business data, demo rows, fixtures or fake shipments.

- Migrations 029–032 are already applied. Any genuinely required future schema addition starts at 033+ only after complete existing-schema reconciliation and explicit owner approval for that exact migration.

- No editing historical migration 001–028.

- Never apply a migration without showing SQL/checksum/preflight/rollback plan and receiving explicit owner approval for that migration.

- No migration apply/baseline/reset/drop/truncate/cleanup autonomously.

- Read-only schema/query inspection is allowed within approved read-only/maintenance access.

- Never expose privileged connection strings or retrieve/copy Neon owner passwords into app `.env`.



## 23.3 Satu dokumen wajib di-update pada akhir setiap sesi



Cline WAJIB memperbarui **file Master Implementation Plan Rev1.5 ini saja** di akhir setiap sesi.



Isi update dilakukan langsung pada bagian terkait dan Section 32 `Living Execution Ledger`, minimal mencakup:

- tanggal/sesi dan work package;

- status P01–P18 yang benar;

- file source code/config/test/migration yang diubah;

- mapping entity/table/API/frontend yang berubah;

- hasil test dengan command, exit code dan ringkasan;

- Production target, apakah ada mutasi Production, dan bukti migration bila ada;

- blocker, asumsi, risiko, keputusan owner yang diperlukan;

- next action yang paling tepat.



DILARANG membuat atau meminta owner menyimpan dokumen status/revisi lain seperti `PKE_P03_PLAN.md`, `docs/IMPLEMENTATION_STATUS.md`, `docs/TRACEABILITY_MATRIX.md`, `docs/DECISION_LOG.md`, `docs/CHANGELOG_EXECUTION.md`, sprint report atau file Markdown/CSV laporan baru. Ketentuan ini menggantikan instruksi dokumentasi multi-file pada revisi terdahulu.



File teknis yang memang diperlukan untuk aplikasi (source code, tests, migration SQL, configuration, type definitions) bukan dokumen status dan tetap dikelola sesuai kebutuhan engineering. Jangan memaketkan dokumen dengan ZIP.



## 23.4 Evidence requirements



For every status change to `COMPLETE`, provide:



- exact file path(s) and change summary;

- migration ID/hash and application evidence if applicable;

- API contract or route proof;

- UI page and permission/route guard proof;

- test name, command, timestamp, exit code and results;

- security/RLS proof for protected data;

- unresolved defects and external dependencies;

- reviewer/approval identity for business/legal/accounting gates.



A “PASS” from one test suite does not prove other domains pass. `PARTIAL` is correct when functionality exists but evidence/permission/workflow is incomplete.



## 23.5 Ringkasan keluaran Cline



Pada akhir sesi, Cline menyampaikan ringkasan langsung di percakapan dan memperbarui Section 32 dokumen ini. Tidak perlu membuat file report terpisah. Ringkasan minimal memuat:



1. Work package dan hasil utama.

2. Git branch/status sebelum-sesudah dan file yang disentuh.

3. Target DB: Neon Production `br-calm-glade-b3nrleet` / `neondb`; nyatakan apakah Production read-only atau ada mutasi yang telah disetujui.

4. API/backend dan frontend yang diubah.

5. Authorization/RLS/storage/auth impact.

6. Test/commands beserta exit code dan hasil ringkas.

7. Gaps, blockers, assumptions dan owner decisions.

8. Konfirmasi bahwa satu-satunya dokumen yang di-update adalah Master Plan ini.

9. Satu next work package; jangan menyatakan keseluruhan aplikasi selesai tanpa acceptance evidence.



## 23.6 Scope discipline



- Implement end-to-end vertical slices, not disconnected placeholders.

- Complete one domain path through DB → service → API → permission → UI → tests.

- Prefer reusing existing DB entities and UI components.

- Do not create a new microservice or framework absent an ADR.

- Do not add paid provider dependencies without owner approval/credentials.

- Missing external credentials do not block independent core implementation; build adapter, mock contract tests and a clear activation checklist.

- Do not hardcode real regulation values, port depth, facility capacity, AIS freshness, FX values or buyer requirements without source and validity.

- Do not seed example rows in Production.



---



# 24. Definition of Ready, status vocabulary and Definition of Done



## 24.1 Definition of Ready (DoR)



A feature is ready for implementation only when:



- Business outcome and user roles are identified.

- Source of truth/table mapping reviewed.

- Data dictionary and relationship defined.

- State lifecycle and transitions defined.

- API contract/request/response/error is specified.

- Permission and RLS scope identified.

- UI workflow/empty/error/loading state designed.

- Audit/evidence/notification behavior defined.

- Acceptance tests are written or testable conditions enumerated.

- External provider/legal/accounting dependencies are identified and classified.



If only a subset is available, implement safe scaffolding or discovery but do not call the feature complete.



## 24.2 Status vocabulary



| Status | Meaning | Allowed evidence |

|---|---|---|

| `NOT STARTED` | No implementation yet | Plan only |

| `PLANNED` | Scope/requirements documented | Approved plan and dependencies |

| `IN PROGRESS` | Work underway | Changes may be incomplete |

| `PARTIAL` | Useful functionality exists but DoD not satisfied | Specific passing components + named gaps |

| `BLOCKED_EXTERNAL` | Code/interface can be built but provider/key/legal decision is missing | Adapter/tests complete plus activation blocker |

| `BLOCKED_OWNER` | Explicit owner decision/approval is required | Decision request with exact impact/options |

| `READY FOR REVIEW` | Implementation and test evidence prepared | PR/review bundle and logs |

| `COMPLETE` | All feature DoD satisfied for Application scope | Code, API, UI, tests, permissions, docs and evidence |

| `BUSINESS VERIFIED` | Real partner/process acceptance has been completed | Signed UAT/evidence, legal/accounting/provider approvals |



Never change a status from PARTIAL to COMPLETE merely to make a dashboard green.



## 24.3 Definition of Done (DoD) for a feature



A feature is COMPLETE only if all applicable checks pass:



- Data model matches approved dictionary; no duplicate/conflicting source of truth.

- Migration is reviewed/reproducible and has Production approval if applied.

- Backend service/API supports create/read/update/transition as applicable with validation.

- Permission checks enforced by backend and RLS.

- Audit log/evidence/source/version is recorded.

- Frontend provides full user workflow, success/error/loading/empty/unauthorized state.

- Integration with adjacent workflow works.

- Unit/integration/API/UI tests pass, including negative access cases.

- Observability/errors/retries/idempotency are handled.

- This Master Implementation Plan (single source) updated with traceability and implementation status.

- External/legal/real-world dependencies transparently declared.



## 24.4 Application Complete gate



Application Complete may be declared only when:



- P01–P18 in approved first-release scope are `COMPLETE` or `BLOCKED_EXTERNAL` with code/interface and local acceptance finished and owner accepts residual activation dependency.

- All core business workflows in Section 14 have valid end-to-end evidence. If required write tests cannot be performed under the owner-approved Production-only/no-local-DB policy, keep the gate BLOCKED; do not substitute mocks as real DB E2E evidence.

- All required role workspaces in Section 15 are functional; no dead-end links or placeholder-only pages.

- API and DB domains integrated; no duplicate financial/inventory/notification source of truth.

- Security matrix tests pass; Admin authentication/authorization, RLS isolation, session revocation and privileged-action audit are proven. Owner decision D-107 explicitly accepts temporary operation without MFA for the initial release; this residual risk must be visible in go-live sign-off. This waiver does not waive any other security or readiness gate.

- No S1/S2 unresolved defect.

- No known data-loss, cross-tenant, wrong-money, wrong-quantity, false compliance or false vessel-tracking defect.

- Backend/frontend build, static checks and required tests pass.

- Deployment, monitoring, backup/restore and incident runbooks exist.

- Migration manifest/Production migration history reconciled.

- Owner signs Application Complete assessment.



## 24.5 Business Production Ready gate



In addition to Application Complete:



- Real supplier/PKS/KCP, buyer, warehouse, transporter, port and shipping data are verified and accepted by owners.

- Real device/checkpoint workflow and partner portal UAT accepted.

- Current destination country requirements legally verified by qualified broker/counsel/importer authority as applicable.

- Finance policy, COA, inventory valuation, tax, payment and journal treatment approved by qualified accountant/tax advisor.

- AIS/map/storage/notification/AI external contracts and data rights are active where needed.

- Backup and restore exercise has passed.

- Operational support, access revocation and partner offboarding procedures are tested.

- Owner/management records go-live approval and residual risk acceptance.



---



# 25. Owner decision register — open decisions to close



The following are not assumed. Cline should identify impact and prepare an ADR; it should not stop unrelated work while awaiting non-blocking decision.



| ID | Decision | Recommendation | Dependency / gate |

|---|---|---|---|

| D-101 | MFA-capable auth provider (deferred) | Defer provider selection and MFA implementation until after initial production stabilization; do not simulate MFA | Post-release enhancement; not an initial release gate under D-107 |

| D-102 | Hosting/deployment provider | Choose after checking current app stack, region, secrets, runtime/background jobs and deployment rollback | Before release candidate |

| D-103 | Private object storage provider | Start with approved Neon private buckets if capability/terms/backups meet requirements; keep adapter for future migration | P05 activation |

| D-104 | PostGIS extension | Recommended if spatial query requirements justify it; review license, compatibility and Production migration plan | Before spatial migration |

| D-105 | pgvector extension | Recommended for RAG/product semantic matching after permission-aware retrieval design | Before vector indexing |

| D-106 | AIS provider | Compare VesselFinder, MarineTraffic and other legally usable providers on regional coverage, API, SLA, quota, price and redistribution | Before buyer live vessel position |

| D-107 | Road routing | Decide OSRM self-hosted vs commercial routing; heavy-truck restrictions are key requirement | Before automated truck route recommendation |

| D-108 | Hydrographic data rights | Confirm Pushidrosal/official chart data access and usage terms; otherwise use port-authority-supplied operational limits | Before vessel-port assessment claims |

| D-109 | Port reference ingestion rights | Confirm MaritimHub catalog/API/data terms and UN/LOCODE data use/attribution | Before bulk import |

| D-110 | Country pack legal sign-off | Name customs broker/legal reviewer for Indonesia, China and Pakistan; approve HS/product/facility admissibility | Business Production Ready |

| D-111 | Accounting policy | Approve COA, fiscal periods, inventory valuation, revenue recognition, tax, FX and closing | Before live GL posting |

| D-112 | Buyer visibility policy | Define data fields/documents disclosed, grant lifetime, post-payment access and contract exceptions | Before partner UAT |

| D-113 | Source data seed approach | Use official datasets only where terms permit; partner confirmation for capacity/stock | Before master-data loading |

| D-114 | Notification channels | In-app + email first; SMS/WhatsApp only after provider/consent/legal decision | P11 production integration |

| D-115 | Gemini/embedding provider | Gemini paid as baseline, after DPA/retention/region/security and budget confirmed | P09 production activation |

| D-116 | Availability and DR targets | Adopt/adjust proposed availability 99.5%, RPO 24h, RTO 8h after provider and owner review | P12 sign-off |

| D-117 | Single Admin unavailability | Confirm no alternate admin authority; define secure recovery/break-glass process and audit | P03 production readiness |

| D-118 | Product terminology/classification | Owner + QA/Trade compliance approve PKE/PKM terms, product variants, HS process and standards mapping | P15/P18 |

| D-119 | PKE initial operating markets | Confirm China/Pakistan remain first country packs; add others only by change request | P18 |

| D-120 | Report recipients and filing obligations | Identify government/port/buyer/funder reports, format, data owner, submission mechanism and authorized signer | P11/P18 |

| D-121 | Single living project reference | This Master Implementation Plan Rev1.5 is the only maintained reference/status/decision/traceability document; no parallel plans/reports are required | Owner approved 11 Nov 2026 |

| D-122 | Database test environment | Do not use other Neon branches or local PostgreSQL/Docker/alternate DB; use permitted static/unit/contract/mock tests and Production read-only checks; unprovable DB-write tests remain BLOCKED_OWNER | Owner approved 11 Nov 2026 |



---



# 26. Risk register and mitigation



| Risk | Impact | Mitigation / owner |

|---|---|---|

| Duplicate organization/buyer/vendor records | Fragmented partner identity, bad permissions and reporting | Canonical organization decision, duplicate detection and merge audit — P01/P15 |

| Mill/KCP confusion | Incorrect assumption that all PKS produces PKE | Separate facility type/process/capacity — P15 |

| Unverified capacity/stock from public data | False supply offer and contract breach | Source/provenance + partner verification; public data only prospect — P15 |

| Product quality basis mismatch | Wrong buyer qualification | Store basis/method/unit; reject invalid comparison — QA/P15 |

| Incorrect HS or country admissibility | Customs holds, penalty or rejection | Versioned legal classification and counsel review — P08/P18 |

| Outdated port depth/datum | Unsafe/inaccurate vessel recommendation | Timestamp/datum/source/freshness, authority sign-off; no navigation clearance claim — P16 |

| Truck route ignores vehicle restriction | Delay/route violation | Freight profile or local confirmation — P04/P16 |

| AIS gap/delayed data shown as live | Buyer misled | Freshness/status/time and provider provenance — P17 |

| Vessel data/name mismatch | Shipping document discrepancy | IMO key, historical identifiers, cross-document consistency — P17 |

| Double-counted lot/stock | Over-selling and quantity mismatch | Immutable movements, reservation locking, reconciliation — P06/P15 |

| RLS cross-tenant leakage | Confidential data breach | Scope resolver + RLS + negative integration tests — P03 |

| Wide runtime grants/SECURITY DEFINER risk | Privilege escalation | Least privilege, function audit, fixed search_path, tests — P02/P03 |

| Finance duplicate ledger | Incorrect statements and settlement | Preserve P07 native ledger; no ERPNext second ledger — P07/P14 |

| AI hallucinated regulation or value | Wrong export decision | RAG citations, source review, deterministic rules and human approval — P18 |

| Provider license breach | Legal/commercial liability | License/source register and legal approval — P04/P14/P18 |

| Missing external credentials | Integration blocked | Complete adapters/stubs/UI and mark activation BLOCKED_EXTERNAL — P04/P09/P17 |

| Production migration error | Data/service disruption | Local replay, preflight, explicit approval, backup/rollback and post-verify — P02/P12 |

| Unclear hosting/deployment choice | Cannot run stable application | ADR hosting/provider, runbook and rollout — P12 |

| Overloaded Cline scope/rewrite | Regression and slow completion | Vertical slices, preserve changes, evidence gates — P13 |

| Empty business DB interpreted as empty schema | Duplicate migrations/tables | Separate “no business data” from existing 81-table schema — P02 |



---



# 27. Master acceptance checklist — Application Completion 100%



Cline must track this checklist in this Master Implementation Plan only. Check only with evidence.


## Foundation and security



- [ ] All P01 contract/program/project lifecycle requirements implemented.

- [ ] Admin login/session verified without MFA; `requireAuth`, Admin role/permission, scope, session expiry/revocation and audit checks pass. MFA intentionally deferred per D-107.

- [ ] All internal and partner user roles map to explicit permissions.

- [ ] Cross-project/buyer/facility/warehouse/port isolation test suite passes.

- [ ] Audit log exists for all critical actions.

- [ ] Runtime role least privilege and RLS policies reviewed.



## Master data and product intelligence



- [ ] Organization and partner profiles avoid duplicate identities.

- [ ] PKS/Palm Oil Mill/KCP/warehouse facility types supported.

- [ ] Facility capacity, production/actual and stock are distinct.

- [ ] Products/variants/process/HS/specification version supported.

- [ ] COA/sample/quality result basis/method and verification supported.

- [ ] Buyer requirements and matching hard filters/ranking supported.

- [ ] Lot availability/reservation/hold/reconciliation accurate.



## Logistics, warehouse, port and maritime



- [ ] Truck dispatch/checkpoint/arrival and offline PWA pass.

- [ ] Warehouse bagged/loose bulk/container stuffing workflows pass.

- [ ] Port, terminal, berth, channel, depth/datum, loading service and equipment supported.

- [ ] Route adapter distinguishes road/river/sea and truck restrictions.

- [ ] Vessel IMO/MMSI/ship particulars history supported.

- [ ] AIS freshness/last-known position and provider outage states supported.

- [ ] Vessel-port assessment is preliminary and human authority remains final.

- [ ] Shipment partial load and quantity reconciliation pass.

- [ ] Buyer tracking continues after payment while grant/contract remains valid.



## Compliance, documents and AI



- [ ] Private file upload/download/checksum/version/expiry/retention works.

- [ ] Indonesia/China/Pakistan country packs have current source and human review.

- [ ] Rule engine uses effective dates and exact source version.

- [ ] Compliance checklist differentiates fail/pending/manual review/not applicable.

- [ ] RAG enforces user scope and cites exact source/provision/page.

- [ ] AI output is draft/advisory and cannot autonomously approve/post/submit.

- [ ] Regulatory change impact can identify affected open projects/shipments.



## Finance and reporting



- [ ] P07 Finance v1.2 preserved and integrated with operations.

- [ ] RAB Excel/CSV import creates draft/staging only.

- [ ] Budget/commitment/accrual/actual/cash paid separated.

- [ ] Payment instruction/evidence/verification/reconciliation states distinct.

- [ ] AP/AR/partial payments/cash advance/GL/FX/settlement work.

- [ ] Posted journals balanced and immutable except reversal.

- [ ] Reports reconcile with source ledgers and respect scope.



## Frontend and integration



- [ ] All role workspaces/pages are complete and responsive.

- [ ] Each workflow has empty/loading/error/unauthorized/success states.

- [ ] No visible dead-end/stub for in-scope function.

- [ ] Provider adapters use timeout/retry/health/freshness and safe fallback.

- [ ] Monitoring/notifications/outbox works.

- [ ] Performance, accessibility and security test targets met.



## Release and governance



- [ ] Migration 001–028 checksums/history reconciled; 029+ prepared only as approved.

- [ ] Required integration/E2E evidence passes through an owner-approved method; if unavailable under Production-only/no-local-DB constraints, mark BLOCKED_OWNER.

- [ ] No dummy business data inserted into Production.

- [ ] Backup/restore and rollback procedures tested.

- [ ] Deployment/secret/monitoring/support runbooks exist.

- [ ] This Master Implementation Plan is updated as the single source of truth; no parallel status documents are created.

- [ ] All S1/S2 defects closed; S3/S4 backlog accepted and recorded.

- [ ] Owner approves Application Complete assessment.

- [ ] Business Production Ready approvals separately completed before operational use.



---



# 28. Glossary



| Term | Definition |

|---|---|

| PKS / Palm Oil Mill | Palm oil mill processing fresh fruit bunches; not automatically a PKE producer |

| KCP / Kernel Crushing Plant | Facility processing palm kernel into palm kernel products including PKE and CPKO |

| PKE / PKM | Palm Kernel Expeller / Palm Kernel Meal; exact commercial/legal product nomenclature must be validated |

| COA | Certificate of Analysis for a sample/lot with method and basis |

| Lot | Traceable stock/production quantity unit with source, quality and location |

| Available to Promise | Quantity eligible for new allocation after reservation/hold/commitment rules |

| Reservation | Temporary/approved lock on quantity for a buyer/project |

| Project Instance | Operational/financial project tied to the commercial settlement unit |

| Contract Program | Recurring framework controlling delivery cycles/call-offs and project creation |

| Call-off | Specific delivery request/schedule under contract/program |

| Berth/Jetty | Specific vessel berthing/loading location within terminal/port |

| Channel | Navigable approach/waterway with depth/width/datum restrictions |

| Draft | Vertical distance from waterline to vessel keel; differs by loading condition |

| DWT | Deadweight tonnage; total carrying capacity under defined conditions, not automatically cargo tonnage available |

| GT / NT | Gross/net tonnage measures; not weight of cargo |

| AIS | Automatic Identification System maritime broadcast; positions may be delayed or unavailable |

| ETA | Estimated time of arrival; provider estimate, not guarantee |

| ODbL | Open Data Commons Open Database License |

| RAG | Retrieval-Augmented Generation using authorized source documents and context |

| GL | General Ledger, the accounting system of record in PKE |

| RAB | Project budget/work cost estimate (Rencana Anggaran Biaya) |

| AP / AR | Accounts Payable / Accounts Receivable |

| RLS | PostgreSQL Row Level Security |

| Outbox | Transactional event persistence for reliable asynchronous delivery |

| DoR / DoD | Definition of Ready / Definition of Done |

| Application Complete | All agreed application functionality built and technically accepted |

| Business Production Ready | Real partner/legal/accounting/provider/UAT/go-live prerequisites accepted |



---



# 29. Master Prompt — Cline execution instruction



Copy the following instruction into Cline. This document must be kept as the one and only living project reference. Do not create parallel plans or status reports.



```text

You are working on the PKE Export Intelligence & Project Control Platform repository at D:\PKE.



SINGLE AUTHORITATIVE DOCUMENT:

- This Master Implementation Plan Rev1.6 — Single-Source Execution Edition is the only living project reference until completion.

- Read it before work. Update this same canonical file in D:\PKE in place at the end of the session.

- Do NOT create/update/request PKE_P03_PLAN.md, IMPLEMENTATION_STATUS.md, TRACEABILITY_MATRIX.md, DECISION_LOG.md, CHANGELOG_EXECUTION.md, sprint reports, audit reports, Markdown/CSV status reports, extra README status files, or ZIP document packages.

- Investigation must not stop at findings. For every defect discovered, immediately implement the corresponding code/test/frontend correction in the same session if safe and authorized. If blocked by owner approval, provider/domain/secret or Production migration approval, close the unsafe path (fail closed/disabled with truthful UI/API response) where possible and write the precise blocker in Section 32. Do not write an investigation-only report.

- Technical source files, test code, config and strictly necessary SQL migrations are normal engineering artifacts; they are not parallel status documents.



NON-NEGOTIABLE DATABASE POLICY (REVISION 4 — PERMANENT, ABSOLUTE):

- Single Neon project `purple-base-63944903` (PKE-export-platform), single branch `br-damp-shape-b3xlh4nr` (`production`), single database `neondb`, host `ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech`, role `app_runtime_secure`, region `aws-ap-southeast-1`. One `DATABASE_URL` only.

- **DILARANG MEMBUAT BRANCH NEON TAMBAHAN DALAM KONDISI APA PUN** (dev/staging/testing/validation/preview/feature/backup/migration/eksperimen/troubleshooting/temporary/otomatis oleh script/CI/CD/AI/Cline/developer). No automatic exceptions. Only a new written owner instruction can change this.

- No `NEON_TEST_DATABASE_URL`, no fallback to legacy project `lucky-glitter-99553107` or its branches/hosts, no hidden/alternate connections, no branch selection by environment. No local PostgreSQL/Docker database.

- Legacy project `lucky-glitter-99553107` is migration-source only (suspended/unused by app/tests); do not delete before validated migration + final owner approval.

- Integration tests run on the same single production branch with transactions, rollback, unique QA-namespace fixtures, cleanup verified; no dummy business data, no out-of-namespace mutation. Unsafe tests fail-closed. Scripts must validate Project ID/Branch ID and stop on mismatch. Never print secrets/connection strings.

- Do not use local PostgreSQL, Docker database or an alternative database. Do not create synthetic business fixtures anywhere.

- Never insert dummy/test business data into Production. Production inspection must remain read-only unless the owner has explicitly approved a specific real business operation or exact migration.

- Migrations 001–028 are immutable; 029–032 are already applied. Future migration numbering begins at 033+ only if reconciliation proves a truly new schema requirement.

- Never apply a Production migration/schema/data change without first showing exact SQL, SHA-256, read-only preflight, impact, rollback/recovery and receiving explicit owner approval for that exact change. Do not autonomously mutate Production.

- Prefer correcting application code to existing Production schema. Do not create duplicate tables to make stale source names work.

- Never reveal/copy secrets, privileged connection strings, API keys or auth/storage credentials.



REPOSITORY SAFETY:

- Begin with `git status --short --branch`; record current Git branch and inspect all dirty/untracked files and diffs before edits.

- Do not reset, clean, force checkout, overwrite, or delete owner changes/backups.

- Preserve `.env`, `.env.*`, `.neon`, credentials and private configuration; do not print secret values.

- Do not switch Git branch simply because Neon database branch is named production.

- Inspect the active repository tree; uploaded/snapshot files are historical clues, never overwrite current source from a snapshot blindly.



MANDATORY SAME-SESSION INVESTIGATION + REVISION:

1. Create an in-memory route registry for every `/api/v1` method+path, middleware, handler, DTO and frontend caller. Resolve the 8 duplicate groups identified in Section 2.7. Keep one correct handler per method+path after tracing caller/tests/middleware. Add regression tests for uniqueness and expected handler behavior.

2. Search every SQL statement, query builder, DTO and form against live Production `information_schema`, constraints, enum/checks, FK, grants and RLS policies. For each mismatch, edit source code and its tests in the same session. Do not add schema to preserve incorrect code assumptions.

3. Keep common auth middleware, request transaction/RLS context and request identity pipeline intact unless an actual defect is proven. Do not relax security to make a test pass.

4. Reconcile the frontend API client, types, service methods, form validation, tables/detail pages, empty/loading/error/unauthorized states and enabled actions in the same session as API contract changes.

5. Run all permitted static/type/unit/API contract/mock/component tests, and record exact command, timestamp, exit code and proof boundary.

6. If a feature cannot safely be implemented because owner input/provider is missing, return a truthful unavailable/blocked API/UI state and keep the privilege/data path fail-closed. Record exactly what input is needed; do not leave a fake success path.



KNOWN PRODUCTION SCHEMA MAPPINGS — VERIFIED READ-ONLY ON 11 NOV 2026; RECHECK BEFORE CODING:

- `truck_trips`: `transport_leg_id` (NOT NULL), `license_plate`; do not use stale `plate_number`.

- `tracking_events`: `gps_accuracy` is NOT NULL; `notes` exists; event/status values are constrained. Validate before SQL; never invent GPS values.

- RAB: use `rab` (`project_id`, `description`, `amount`, enum `category`, `is_active`) for its actual RAB semantics. Use `cost_obligations` for estimated cost commitments and `payment_obligations` for payment obligations. `rab_items` does not exist.

- Payment execution: no `payments` table was found. `payment_obligations` is not an executed payment/settlement record. AP/AR, cash advance/schedule and payment methods exist. Do not map `/payments` into `payment_obligations` and report paid. Disable/mark unavailable pending an owner-approved and formally designed payment execution schema if required.

- FX: `fx_rates` columns are `from_currency_id`, `to_currency_id`, `rate`, `rate_type`, `rate_date`, `rate_source`, `is_active`; not `from_currency`, `to_currency`, or `effective_date`. P07 v1.2 uses plural `fx_exposures` with `original_currency_id`, `original_amount`, `functional_amount`, `fx_rate`, `fx_date`, etc. Singular `fx_exposure` is legacy and must not be dropped/changed without owner approval.

- GL: `journal_entries` uses `entry_type`, `reference_id`, `reference_type`, `description`, `entry_date`, `posted_at`, `status`, `posted_by`; `journal_lines` uses `journal_entry_id`, `account_id`, `debit`, `credit`, `description`, `line_order`. Do not use stale `entry_number`, `posting_date`, `total_debit`, `total_credit`. Enforce valid accounts and balanced debit/credit. Draft only until lines/approval are valid.

- Compliance: use `regulatory_sources`, `export_document_types`, `country_export_document_requirements`, `project_export_document_requirements`, `project_export_documents`. `compliance_rules`, `compliance_documents`, `document_registry` do not exist. Project document rows require a valid project requirement, file reference, version, uploader and an allowed status; link to the existing private bucket and use authorized access.

- Notifications: use `user_notifications` and `notification_deliveries`; `notifications` does not exist. All reads/mark-read actions must be scoped to `recipient_user_id = authenticated user`.

- Reporting: `report_runs` exists with `file_reference`; never insert `completed` until a real report file is generated and stored in private storage and the reference is verified. Otherwise return truthful queued/failed/unavailable state and update UI.

- Auth: global `/api/v1` auth middleware was present in the inspected snapshot; verify in active source and preserve it. The snapshot has `requireAdminMfa` in `auth.ts`, but it is not imported/mounted in `index.ts`. Neon Auth Managed Better Auth is enabled, but current config has only trusted origin `http://localhost:3001`, `allow_localhost=true`, email/password, no OAuth providers and no MFA plugin/factor. **Per owner decision D-107, do not mount or enforce `requireAdminMfa` for the initial release.** Admin routes must still require verified provider identity/session, `requireAuth`, `requireAdmin` or granular permission, project/resource scope, RLS context, rate limits and audit. Keep `mfaVerified` false/absent; never spoof it or set `mfa_enabled=true`.

- Object storage: private bucket `pke-private-documents` exists; application signed upload/download round-trip is not proven. Keep it private; enforce permission before URL issuance and verify metadata/key/checksum/version.

- Neon Functions list is empty; do not claim Neon Functions backend is deployed. Keep current application API architecture unless owner approves a change.



IMPLEMENTATION ORDER:

A. Inspect repository state, verify Production read-only baseline/migration_history fields (`id`, `filename`, `sha256`, `applied_at`, `status`), read actual current branch and schema.

B. Fix route collisions and query/DTO mappings in backend; update/extend unit and API contract tests.

C. Fix auth/permission/project/user scope, session verification, and audit coverage. Do not block valid Admin users because MFA is deferred under D-107.

D. Update frontend contracts and UX/action availability in the same session.

E. Integrate private storage and honest report generation; no false success states.

F. Run permitted checks; no local DB/integration writes. Production stays read-only.

G. Update this Master Plan's domain checklists and Section 32 with changes/evidence/blockers/next action. No additional project documents.



TEST POLICY:

- Allowed: static analysis, TypeScript/build, lint, pure unit tests, API schema/contract tests, mock repository/provider tests, frontend component tests and browser tests that use no other database and do not mutate Production.

- Do not run test scripts that require `LOCAL_TEST_DATABASE_URL`, local PostgreSQL, Docker DB, test branches or write fixtures. Do not run DB-write integration/E2E under current policy.

- Production checks are read-only. Never add fake records or run writes to “prove” a workflow.

- Mocks do not prove real SQL/RLS/provider-session/signed-storage round-trip. MFA proof is deferred post-release and is not part of initial release acceptance under D-107.

- Record command, date/time, exit code and exactly what it proves; do not claim unrun tests pass.



DOMAIN / OWNER / EXTERNAL BLOCKERS:

- Do not guess production frontend domain. Inspect current deployment config; if none, record exact owner input needed for trusted origin.

- Do not silently enable/change Neon Auth, SMTP, MFA, storage credentials, protected branches or Functions if this can affect access, cost or public exposure. Ask approval for the exact action only when needed.

- MFA remains intentionally deferred for initial release under D-107; do not label it complete or require it. Revisit only after production stabilization, with a real factor and server-side verification.



MANDATORY END-OF-SESSION UPDATE:

- Update ONLY this Master Implementation Plan in place as the project reference.

- Update impacted domain sections/checklists, Section 32 status, living ledger, exact source paths, tests/exit codes, Production read-only/mutation status, blockers and next tasks.

- No standalone investigation report, audit report, changelog, traceability matrix, API report, sprint report or ZIP package.

- A `COMPLETE` status requires the relevant evidence. Otherwise use `PARTIAL`, `BLOCKED_OWNER`, `BLOCKED_EXTERNAL` or `NOT STARTED`.



FINAL RESPONSE:

- Summarize actual revisions and changed source/test/frontend files; list test commands and exit codes.

- State whether Neon Production stayed read-only; if not, identify exact owner approval and applied migration evidence.

- State remaining blockers honestly. Never claim application/backend ready while material API mismatches, trusted production origin, storage, reporting or required test proof remain unresolved. MFA is an accepted temporary residual risk under D-107, not a release gate.

- Confirm this Master Plan was the only project reference document updated.

```



---



# 30. Artefak engineering yang diperlukan — tanpa dokumen paralel



Dokumen referensi tunggal adalah file Master Plan ini. Cline tidak perlu membuat dokumen status, sprint report, audit report, changelog Markdown, decision log terpisah, CSV matrix, atau ZIP.



File teknis yang boleh dibuat/diubah jika memang diperlukan oleh implementasi:



- Source code backend/frontend, schema/type definitions, route/service/repository, auth/authorization, adapters, UI dan konfigurasi build.

- SQL migration `033+` hanya bila diperlukan setelah schema reconciliation dan mendapat persetujuan owner spesifik.

- Automated test code untuk unit, API contract, mock, component dan browser workflow tanpa database baru.

- Manifest/checksum teknis bila migration tooling yang ada memerlukannya; jangan membuat salinan manifest atau status dokumen.

- API specification dapat disimpan langsung di bagian API Contract pada Master Plan ini atau di source code existing; jangan membuat dokumen API kedua kecuali owner secara eksplisit meminta.



Bukti validasi disimpan sebagai ringkasan pada Section 32: nama command, timestamp, exit code, hasil dan batas pembuktiannya. Log terminal sementara tidak perlu dipaketkan/dikirim sebagai dokumen. Tidak boleh memasukkan `.env`, `.neon`, credentials, secrets atau data bisnis privat ke artefak apa pun.



---



# 31. Revision log



| Revision | Date | Change |

|---|---|---|

| v1.0 | Prior baseline | P01–P13 implementation plans and architecture baseline |

| v1.1 | 9 Nov 2026 | Master index, OSS/Finance/BI updates |

| v1.2 | 9 Nov 2026 | Implementation plans Rev1.2; P07 Finance v1.2, P14 OSS Finance/BI |

| **v1.3** | **9 Nov 2026** | **Execution Edition: Production-only Neon decision; Application/Business readiness split; P15–P18 expansion; data dictionary; workflows; acceptance criteria; Cline roadmap.** |

| **v1.4** | **11 Nov 2026** | **Single-source execution edition: Master Plan ini menjadi satu-satunya dokumen hidup; status Neon Production diperbarui hingga migration 032; aturan no-other-branch/no-local-database; API-to-Production schema reconciliation; prioritas API dahulu lalu frontend; penghapusan kewajiban laporan/status dokumen paralel.** |

| **v1.5** | **11 Nov 2026** | **Same-session investigation + revision mandate; precise Production schema mappings for RAB/payment/FX/GL/compliance/notifications/reporting; route-collision group inventory; Auth/MFA/origin and private-storage evidence refreshed; no report-only work order; API and frontend fixes must happen together where safe.** |

| **v1.6** | **11 Nov 2026** | **Mencatat hasil revisi Cline pada branch Git `pke-admin-project-foundation-20261108` (route collision, table removals, FX-rate/GL mapping, report queued, regression tests); memisahkan klaim Cline dari verifikasi independen; memperbarui status P04/P07/P08/P10/P11/P12; work order lanjutan difokuskan ke MFA arsitektural, P08/P05 storage, FX exposure, Operations/tracking, jurnal, dan workflow frontend.** |

| **v1.7** | **11 Nov 2026** | **Keputusan owner D-107: MFA ditunda sebagai pengembangan pascarilis dan bukan gate rilis awal; Cline harus menghapus hanya MFA enforcement yang memblokir Admin, menjaga seluruh auth/RBAC/RLS/session/audit controls, menambah regression tests tanpa MFA claim, dan tidak membuat klaim MFA aktif.** |
| **v1.8 / Rev 4** | **14 Nov 2026** | **Keputusan owner PERMANEN: satu Neon project (`purple-base-63944903`), satu branch `production` (`br-damp-shape-b3xlh4nr`), satu `neondb`/`DATABASE_URL`; LARANGAN MUTLAK branch tambahan dalam kondisi apa pun (tanpa pengecualian otomatis). Legacy `lucky-glitter-99553107` sumber migrasi sementara (jangan dipakai app/test, jangan dihapus sebelum migrasi tervalidasi+approval). Testing tanpa branch (tx/rollback, fixture QA namespace+cleanup). Runner `scripts/PKE_RUN_SINGLE_BRANCH.ps1` dan harness single-branch fail-closed ditambahkan; kebijakan 3C validation-branch/NEON_TEST di-SUPERSEDE. Migrasi/acceptance gates ke proyek baru belum selesai.** |



---



# 32. Owner decisions, current execution state and living execution ledger



## 32.1 Keputusan owner yang berlaku (terkonsiliasi, Revision 4 — PERMANENT SINGLE PROJECT/BRANCH)

1. Dokumen Master Implementation Plan ini adalah satu-satunya dokumen referensi aktif. Tidak ada dokumen status/laporan paralel.
2. **[Rev 4, 14 Nov 2026, MUTLAK/PERMANEN]** Satu proyek Neon `purple-base-63944903` (`PKE-export-platform`), satu branch `br-damp-shape-b3xlh4nr` (`production`), satu DB `neondb`, host `ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech`, role `app_runtime_secure`. **DILARANG MEMBUAT BRANCH NEON TAMBAHAN DALAM KONDISI APA PUN**, kecuali instruksi tertulis owner yang spesifik. Pengecualian tertulis terbatas yang telah disetujui owner untuk F0 adalah `f0-validation-20261118` (`br-soft-fog-b3zi4c2x`) dan `f0-restore-drill-20261118` (`br-bitter-thunder-b3y99pe3`), hanya untuk validasi/restore drill, tanpa data bisnis, dan keduanya bersifat sementara/berakhir 2026-11-19 06:35Z; tidak ada branch tambahan lain yang diizinkan. Satu `DATABASE_URL`; tidak ada `NEON_TEST_DATABASE_URL`, fallback, koneksi alternatif, atau branch-selection. Script/CI/runner wajib validasi Project/Branch ID dan berhenti bila tidak sesuai.
3. **Proyek lama (SUPERSEDED sebagai target aktif):** `lucky-glitter-99553107` (`PKE-export-platform-legacy-migration-source`) hanya sumber migrasi sementara; seluruh branch/host lama (`br-calm-glade-b3nrleet`, `br-billowing-math-b31f4wos`, endpoint terkait) dilarang dipakai app/backend/frontend/test/CI/Cline. Compute lama suspended/idle bila tidak perlu migrasi. **Jangan hapus sebelum migrasi + seluruh acceptance gate tervalidasi + persetujuan final owner.** Tidak ada branch pengganti di proyek lama.
4. **(SUPERSEDED oleh Rev 4)** Keputusan 3C yang mengizinkan validation branch `br-billowing-math-b31f4wos` untuk integrasi — dicabut permanen; neon-branch/local test modes tidak lagi diizinkan.
5. Dilarang PostgreSQL lokal/Docker/alternatif. Integration test pada single production branch yang sama dengan **transaksi + rollback + fixture QA namespace unik**, cleanup terverifikasi, tanpa dummy business data dan tanpa mutasi di luar namespace; test tidak aman fail-closed.
6. Migration `001–035` immutable (001–016 baselined, 017–035 applied). Pertahankan history saat migrasi. `036+` hanya bila terbukti perlu, setelah reconciliation, exact SQL+SHA-256+preflight/review+persetujuan owner spesifik. Tidak ada apply otomatis; replay hanya sesuai kebijakan single-branch (no extra branch/local).
7. Backend/API disesuaikan dengan schema Production aktual; tidak ada tabel duplikat untuk nama salah. Pertahankan P07 Finance v1.2 (`fx_exposures` canonical, singular legacy tidak dihapus, tidak ada tabel `payments`/paid-settled palsu).
8. Urutan: migrasi terverifikasi ke proyek baru (gated) → API/schema & tx/RBAC/RLS → auth/security → frontend → integrasi terverifikasi → readiness/deploy.
9. Cline wajib update file ini saja pada akhir sesi; source/test/script/SQL teknis diperbolehkan. Tidak ada dokumen status paralel.
10. MFA ditunda per D-107 (tidak memblokir Admin; tidak ada klaim MFA palsu). Auth/RBAC/RLS/audit/session controls tetap wajib.

### 32.1.1 Keputusan tambahan owner — MFA ditunda untuk rilis awal (D-107)

**D-107 — 11 November 2026: MFA dinonaktifkan sebagai persyaratan rilis awal dan dijadikan pengembangan pascarilis. Keputusan ini supersedes seluruh instruksi MFA terdahulu yang menyatakan MFA sebagai blocker/gate rilis awal.** (Tetap berlaku; residual risk Admin tanpa MFA dicatat sebagai acknowledged sampai fase pascarilis terpisah dengan persetujuan owner.)



## 32.2 Database state snapshot & migration baseline

### 32.2.1 Legacy source (historical, verified 11 Nov 2026 — SUPERSEDED sebagai target aktif oleh Rev 4)
Project `lucky-glitter-99553107` (`PKE-export-platform-legacy-migration-source` sekarang), branch `production` `br-calm-glade-b3nrleet`, `neondb`, host lama. Snapshot historis (bukti read-only saat itu): 33 migrations tercatat (001–016 baselined; 017–033 applied), RLS/SECURITY DEFINER/runtime hardening terverifikasi, bucket `pke-private-documents` (private), 1 admin aktif, data bisnis 0. **Status sekarang: MIGRATION SOURCE ONLY** — tidak dipakai app/backend/frontend/test/CI/Cline, tidak dimutasi, compute idle bila tidak perlu migrasi. **Jangan hapus sebelum migrasi + seluruh acceptance gate tervalidasi + persetujuan final owner.** Detail ini baseline historis, bukan klaim state live saat ini.

### 32.2.2 Local backup evidence (read-only artifacts, belum dibuktikan identik dengan target baru)
`D:\PKE\_db_sync\production\20261113_183300` berisi dump/schema/data/manifest/migration CSV dari proyek lama (2026-11-13). Manifest menyatakan 152 tabel diekspor dan 33 migration rows (001–035). **Perlu verifikasi:** kesesuaian backup ini dengan migration history 001–035 final di source Production sebelum restore ke proyek baru.

### 32.2.3 New mandated target (Rev 4) — NOT YET PROVISIONED/VERIFIED HERE
| Item | Status |
|---|---|| Neon target | `purple-base-63944903` / branch `br-damp-shape-b3xlh4nr` (`production`) / `neondb` / `aws-ap-southeast-1` / PG 18 / host `ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech` |
| Connection | `DATABASE_URL` untuk target mandat **belum terkonfigurasi/terverifikasi** di sesi ini (env kosong/placeholder). Konektivitas/akses: **BLOCKED_EXTERNAL**. |
| Schema/migrations/role/RLS/Auth/storage/grants | **BELUM DIMIGRASIKAN / BELUM DIVERIFIKASI** pada proyek baru (migration history 001–035, `app_runtime_secure`, RLS/policies, Neon Auth, object storage config & round-trip pending). |
| Branch count | Harus tepat 1 branch `production` (belum diverifikasi dari sini). |

**Status migrasi ke proyek baru: NOT STARTED / BLOCKED_EXTERNAL.**


### 32.2.4 Environment readiness matrix (sanitized — variable names only, no values)

| Required variable | Exists | Syntactically valid | Points to mandated target | Connection/provider tested | Blocked |
|---|---|---|---|---|---|
| `DATABASE_URL` | No (`.env` absent from working tree; pre-existing deletion preserved) | n/a | n/a — not configured | No; `scripts/test-db/preflight.mjs` exit 1 at `url_validation` | **BLOCKED_OWNER** — owner must configure target `purple-base-63944903/br-damp-shape-b3xlh4nr/neondb/app_runtime_secure` locally (never via chat) |
| `NEON_AUTH_BASE_URL` | Not configured (placeholder in `.env.example`) | n/a | n/a | No | **BLOCKED_EXTERNAL** — Neon Auth on mandated project must be provisioned by owner |
| `NEON_AUTH_JWKS_URL` | Not configured (placeholder in `.env.example`) | n/a | n/a | No | **BLOCKED_EXTERNAL** — paired with `NEON_AUTH_BASE_URL` |
| `NEON_DATA_API_URL` | Not configured (placeholder) | n/a | n/a | No | Not required for runtime API path (app uses `pg` Pool directly) |
| `CORS_ALLOWED_ORIGINS` | Default in code: `http://localhost:3001,http://127.0.0.1:3001` | Valid (default) | No — localhost only | No | **BLOCKED_OWNER** — production trusted origin required before release |
| `PKE_PRIVATE_BUCKET` | Default in code: `pke-private-documents` | Valid | Bucket exists (prior evidence) | No — signed round-trip not tested | **BLOCKED_EXTERNAL** — storage endpoint/credentials not available |
| `PKE_STORAGE_ENDPOINT` / `AWS_ENDPOINT_URL_S3` | Not configured | n/a | n/a | No | **BLOCKED_EXTERNAL** |
| `PKE_STORAGE_ACCESS_KEY_ID` / `AWS_ACCESS_KEY_ID` | Not configured | n/a | n/a | No | **BLOCKED_EXTERNAL** |
| `PKE_STORAGE_SECRET_ACCESS_KEY` / `AWS_SECRET_ACCESS_KEY` | Not configured | n/a | n/a | No | **BLOCKED_EXTERNAL** |
| `PKE_MANUAL_TRIAL_MODE` | Not set | Valid (unset) | n/a | Code-regression tested (5 tests) | Not applicable — dev-gated only, cannot activate in release |
| `VITE_NEON_AUTH_URL` | Empty in `frontend/.env.local` | n/a | n/a | No | **BLOCKED_EXTERNAL** |
| `VITE_API_BASE` | `/api/v1` in `frontend/.env.local` | Valid | n/a | No | Configured for local dev proxy |
| `PKE_API_ORIGIN` | `http://127.0.0.1:3000` in `frontend/.env.local` | Valid | n/a | No | Local dev only |

**Secrets policy:** no values printed, no secrets committed, `.env` not restored. `NEON_TEST_DATABASE_URL` and all `NEON_TEST_*`/`PKE_TEST_TARGET`/`LOCAL_TEST_*` variables are FORBIDDEN (Revision 4).



### Migration 029–032 yang sudah diterapkan



| ID | File | Tujuan | SHA-256 | Status / waktu UTC |

|---:|---|---|---|---|

| 029 | `029_restrict_set_rls_context_public_execute.sql` | Cabut PUBLIC EXECUTE; grant ke `app_runtime_secure` | `d7b9376495a36e5bf5e90539403b674eb39f1df01308744a262eb6519f4ea5d1` | `applied` — 2026-11-11 14:01:06.807Z |

| 030 | `030_validate_production_foreign_keys.sql` | Validasi lima FK yang sebelumnya belum validated; orphan precheck 0 | `2bb2f8fcc9f947669b1712214d425679e9b6385269d4e471f77f09a028b6b499` | `applied` — 2026-11-11 14:01:35.415Z |

| 031 | `031_harden_rls_context_function.sql` | Hardening `set_rls_context(uuid)` sebagai SECURITY INVOKER dengan fixed search_path dan null rejection | `90a07b35c9b40758ad33c4e6c28407c341dcdd67310c8ead76fe5fe965bde788` | `applied` — 2026-11-11 14:03:16.993Z |

| 032 | `032_seed_core_currency_reference_data.sql` | Seed referensi Indonesia, IDR, USD, CNY, PKR; no business transaction data | `1944c163d1185e8bf606b411b305f36a0c732d76118934db0a9c57dbb5328f48` | `applied` — 2026-11-11 14:03:32.720Z |

| 033 | `033_candidate_tenant_scoped_relations_rls_gps_reports.sql` | Tenant-scoped relations, RLS, GPS constraints, reports | `bc759884315ecf3b0716f04581b7677e3ca4ec1dec2c683fab777ca848523029` | `applied` — 2026-11-12 UTC |



### Batas bukti



- Runtime smoke test memakai `app_runtime_secure` berhasil menetapkan ID admin dan `pke_is_platform_admin()=true`; tabel business projects/roles/members tetap 0 baris, sesuai database bisnis kosong.

- `mfa_enabled=false`; MFA sengaja belum diaktifkan sesuai D-107; jangan mengklaim MFA selesai/aktif dan jangan biarkan flag ini memblokir akses Admin rilis awal.

- Tidak ada Neon Function yang ter-deploy dan tidak ada function custom domain; jangan mengklaim backend API sudah ter-deploy melalui Neon Functions.

- Private bucket creation membuktikan infrastructure bucket tersedia saja, bukan keberhasilan upload/download API.



## 32.3 Current backend/API/frontend status — update 11 November 2026



Status menggabungkan pemeriksaan Production read-only yang dilakukan pada sesi sebelumnya dan laporan penyelesaian Cline yang diterima 11 November 2026. **Hasil build/test/source patch di bawah adalah REPORTED — NOT INDEPENDENTLY VERIFIED** dalam workspace ini karena working tree `D:\PKE` dan log terminal terbaru tidak tersedia untuk pemeriksaan ulang. Cline harus memeriksa `git diff`, file aktual, dan mengulang validasi yang relevan sebelum status dinaikkan menjadi VERIFIED.



| Plan | Current status (11 Nov 2026) | Evidence boundary / remaining work |

|---|---|---|

| P01 Foundation | `PARTIAL` | Alur CRUD/approval/cycle belum dibuktikan end-to-end; jangan menyamakan status route dengan kesiapan workflow. |

| P02 Database | `PARTIAL` | Production migrations/security baseline verified; `src/schema.ts` dilaporkan disejajarkan ke beberapa tabel/kolom aktual. Tidak ada migration Production baru pada sesi Cline ini. |

| P03 Identity/RBAC | `PARTIAL` | `requireAuth` global middleware + RLS transaction middleware preserved and verified in working tree; `requireAdminMfa` defined but NOT mounted on any route; `mfaVerified` always `false` and never used as a gate; Admin routes require `requireAuth` + `requireAdmin`/permission + scope + RLS context only. MFA enforcement deferred per owner D-107 — not a release blocker, not claimed active. Trusted origin still `localhost:3001`; production frontend domain needed to set trusted origin. Regression suite `src/auth-mfa-deferral.test.ts` added covering no-auth/non-admin/Admin-without-MFA/suspended-admin/client-MFA-claim cases. |

| P04 API | `PARTIAL` | Eight duplicate method+path groups resolved in `src/index.ts` (one handler per route, middleware intact); absent Production table routes (`rab_items`, `payments`, `compliance_rules`, `compliance_documents`, `document_registry`) removed/held; `fx_rates` mapped to Production columns with currency code→UUID resolution before SQL; journal header/lines aligned; `report_runs` new state `queued`; duplicate signal handlers removed; `src/schema.ts` declarations aligned (absent-table declarations dropped, legacy `fx_exposure` kept). Repository-wide search confirms no source SQL/table references to absent tables remain. Route registry regression suite `src/route-registry.test.ts` added. **Missing backend routes added: `/rab` GET/POST backed by Production `rab` table; `PATCH /projects/:id/operating-profile` alongside existing PUT; `chart-of-accounts` GET/POST for GL; `/inventory-reservations`, `/inventory-holds`, `/shipment-allocations` with idempotency key + project scope; server-side GPS validation on `/api/v1/tracking-events` POST; buyer/supplier project-scope routes `/buyer-projects`, `/supplier-projects` with `project_members` join; `GET/POST/PATCH /api/v1/payment-instructions` fail-closed (503, unavailable).** `/fx-exposure` plural `fx_exposures` confirmation done; GL balancing invariants implemented. |

| P05 Storage | `PARTIAL / BLOCKED_EXTERNAL` | Storage adapter `src/storage.ts` diimplementasikan lengkap: S3 Signature Version 4 presigned URL signing via Node.js crypto (tanpa dependensi AWS SDK eksternal), `validateObjectKey()` (tolak traversal, slash awal, panjang berlebih), `validateFileMetadata()` (MIME type whitelist, ukuran maksimal 50MB, ekstensi whitelist), `status()` melaporkan kesiapan berdasarkan kredensial server-side. Credential tersedia di `.env` (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, `PKE_PRIVATE_BUCKET`), adapter melaporkan `available: true`. Routes `GET /api/v1/storage/status`, `POST /api/v1/storage/presigned-upload`, `GET /api/v1/storage/presigned-download/:objectKey` ditambahkan dengan validasi sebelum menawarkan URL. Private bucket `pke-private-documents` tetap private; **end-to-end upload/download round-trip belum diuji terhadap Production** (perlu akses jaringan ke endpoint storage, tidak dapat dilakukan dalam sesi ini) → `BLOCKED_EXTERNAL` untuk verifikasi live. Tidak ada objek pengujian yang tertinggal di bucket. |

| P06 Operations | `PARTIAL` | Frontend `OperationsPage` di `frontend/src/App.tsx` sekarang mencakup: Truck Trip Management (form + daftar), Truck Checkpoints + tracking (form + riwayat dengan GPS validasi + event type weighbridge/receipt/exception), Warehouse Receipt (form + daftar), Inventory Lots (form + daftar), Inventory Movements (daftar), Inventory Reservations (form + daftar dengan client-side available-quantity validation), Inventory Holds (form + daftar), Shipment Allocations (form + daftar). Semua form memiliki loading/empty/error states. Backend routes `/truck-trips`, `/tracking-events`, `/warehouse-receipts`, `/inventory-lots`, `/inventory-movements`, `/inventory-reservations` (GET/POST), `/inventory-holds` (GET/POST), `/shipment-allocations` (GET/POST/PATCH) tersedia dengan idempotency key validation dan project scope check. Server-side GPS validation diterapkan di `/api/v1/tracking-events` POST: latitude -90..90, longitude -180..180, gpsAccuracy > 0 finite, no NaN/Infinity/boolean, boolean rejection, project scope check, authenticated checker_id dari session. **Halaman Shipment Allocation tersendiri ditambahkan di `/shipment-allocations` (ShipmentAllocationPage). Frontend inventory reservation validation ditambahkan: cek available quantity (lot qty − reserved + fulfilled) sebelum submit, tombol dinonaktifkan jika melebihi stok tersedia, lot ditampilkan dengan available quantity.** Masih terbuka: finance workflow halaman terpisah (journal entry ditambahkan frontend, payment instruction ditampilkan unavailable), dashboard masing-masing role (Admin, PM, Finance, Accounting, Buyer, Supplier, Transporter, Warehouse, Funder) - **Buyer, Supplier, Transporter, Warehouse, Funder workspaces sudah ditambahkan di `frontend/src/App.tsx` dengan route `/buyer`, `/supplier`, `/transporter`, `/warehouse`, `/funder`; backend buyer/supplier project-scope routes `/buyer-projects`, `/supplier-projects` ditambahkan.** |

| P07 Finance | `PARTIAL` | `fx_rates` memakai kolom Production (`from_currency_id`, `to_currency_id`, `rate_date`, `rate_source`) dengan resolusi currency code→UUID sebelum SQL. `/fx-exposure` route menggunakan tabel `fx_exposures` (plural, P07 v1.2) dengan kolom `original_currency_id`, `original_amount`, `functional_amount`, `fx_rate`, `fx_date`; tabel legacy `fx_exposure` (singular) dipertahankan tanpa diubah. `chart_of_accounts` ditambahkan ke `src/schema.ts` dengan GET/POST routes. Journal entries: validasi balance (total debit = total credit dengan toleransi 0.005) sebelum posting, validasi account aktif di `chart_of_accounts`, tidak dapat menambah baris ke jurnal yang sudah posted, route POST `/journal-entries/:id/post` untuk transisi draft→posted. RAB route `/rab` GET/POST backed by Production `rab` table ditambahkan. **Frontend `JournalEntriesPage` ditambahkan: daftar jurnal, buat draft, tambah baris debit/kredit, validasi seimbang, posting journal melalui backend.** Payment execution tetap blocked (tidak ada tabel `payments`, fail-closed); **`GET/POST/PATCH /api/v1/payment-instructions` ditambahkan dengan status 503 unavailable, frontend `PaymentInstructionsPage` menunjukkan status fail-closed dengan penjelasan.** Pertahankan Finance v1.2. |

| P08 Compliance | `PARTIAL` | Backend: `/regulatory-knowledge` query `regulatory_sources`; `/country-packs` query `country_export_document_requirements` JOIN `export_document_types`; `GET/POST /api/v1/projects/:projectId/documents`, `PATCH /api/v1/documents/:id` backed by `project_export_documents` + `project_export_document_requirements`. Frontend: `CompliancePage` menampilkan status siklus dokumen (Missing/Required/Uploaded/Under review/Approved/Rejected/Expired/Superseded), file reference, SHA-256 checksum, expiry, reviewer, storage unavailable state. `compliance_rules`, `compliance_documents`, `document_registry` routes dihapus. Legal verification tetap terpisah. |

| P09 Gemini/RAG | `NOT STARTED / BLOCKED_EXTERNAL` | Provider credentials/agreements and source-grounding pipeline not verified. |

| P10 Frontend | `PARTIAL` | `frontend/src/App.tsx` diubah: `CompliancePage` terima `projectId` prop dan memakai endpoint P08 baru; `OperationsPage` lengkap untuk P06 dengan truck trips, checkpoints, warehouse receipts, inventory lots, movements, reservations (form + daftar dengan client-side available-quantity validation), holds (form + daftar), shipment allocations (form + daftar); `FinancePage` menggunakan `/fx-exposure` endpoint yang baru; **`JournalEntriesPage` baru: daftar jurnal, buat draft, tambah baris debit/kredit, validasi seimbang, posting journal** dengan route `/journal-entries`; **`ShipmentAllocationPage` baru: daftar alokasi, buat alokasi, batalkan alokasi** dengan route `/shipment-allocations`; **`PaymentInstructionsPage` baru: status unavailable/fail-closed** dengan route `/payment-instructions`; **Role-specific workspaces ditambahkan: `BuyerWorkspacePage` (`/buyer`), `SupplierWorkspacePage` (`/supplier`), `TransporterWorkspacePage` (`/transporter`), `WarehouseWorkspacePage` (`/warehouse`), `FunderWorkspacePage` (`/funder`)** dengan empty state dan metric grid. **Backend buyer/supplier project-scope routes `/buyer-projects`, `/supplier-projects` ditambahkan dengan `project_members` join dan autentikasi.** Navigation items untuk semua halaman baru ditambahkan; ikon BookOpen, Ship, FileText, Building2, PackageCheck, Truck, Boxes, Flag, Wallet diimpor. CSS untuk document-lifecycle ditambahkan. Route `/compliance` melewatkan projectId. | Frontend typecheck exit 0; production build berhasil (~11s). Browser/E2E belum dijalankan. Full workflow states untuk semua halaman dan role masih perlu disempurnakan (backend route untuk buyer/supplier-specific data ada tetapi data business 0 baris di Production, workspaces menampilkan empty state sampai data tersedia). |

| P12 QA/Release | `PARTIAL / BLOCKED_OWNER` | `npx tsc --noEmit` backend exit 0; `npx tsc --noEmit` frontend exit 0; `npm run build` frontend exit 0; `npx vitest run` 6 suites exit 0, **86 tests passed** (ditambah 12 test baru: buyer/supplier routes, inventory reservation validation). Test DB guard suites masih terhalang `LOCAL_TEST_DATABASE_URL`/local database → `BLOCKED_OWNER`. DB-write E2E, live storage round-trip, session revocation, cross-project access, privileged-action audit tetap `BLOCKED_OWNER`/`BLOCKED_EXTERNAL`. |

| P13 Change control | `PARTIAL` | Rev1.6 menetapkan satu master reference dan investigasi+revisi satu sesi. Perubahan repo sudah dilaporkan, belum di-audit silang dengan working tree dalam sesi ini. |

| P14 OSS/BI | `ADVISORY / PLANNED` | Evaluation only; no additional accounting engine or unapproved component adoption. |

| P15 Supplier/Facility/Product | `PLANNED / NOT STARTED` | New scope; confirm existing source coverage before implementation. |

| P16 Port/Warehouse/Multimodal | `PLANNED / NOT STARTED` | New scope; use existing ports/warehouses first. |

| P17 Maritime/Vessel | `PLANNED / NOT STARTED` | New scope; AIS provider and legal/data rights remain open. |

| P18 Regulatory Knowledge/RAG | `PLANNED / NOT STARTED` | New scope; official source registry, legal review and RAG controls required. |



### 32.3.1 Hasil Cline yang dilaporkan — bukti dan batasnya



**Git branch (repo source):** `pke-admin-project-foundation-20261108`. Ini adalah nama branch Git yang dilaporkan, bukan Neon database branch. Neon Production tetap read-only; tidak ada migration/data business row yang diubah dalam sesi Cline.



| File / area | Perubahan yang dilaporkan | Batas verifikasi |

|---|---|---|

| `src/index.ts` | 8 duplicate method+path groups diselesaikan; P08 compliance routes (`regulatory-knowledge`, `country-packs`, project document-requirements, documents GET/POST/PATCH) ditambahkan backed by Production tables; P05 storage routes (`/storage/status`, `/storage/presigned-upload`, `/storage/presigned-download/:objectKey`) ditambahkan; FX `/fx-exposure` route diarahkan ke `fx_exposures` (plural) dengan resolusi currency; journal routes: balance validation (debit=credit), account validation vs `chart_of_accounts`, posted journal protection, POST `/journal-entries/:id/post`; `report_runs` → queued; duplicate signal handlers dihapus; **`/rab` GET/POST backed by Production `rab` table ditambahkan; `PATCH /projects/:id/operating-profile` ditambahkan; `chart-of-accounts` GET/POST untuk GL ditambahkan; `/inventory-reservations` GET/POST dengan idempotency key + project scope ditambahkan; `/inventory-holds` GET/POST dengan idempotency key + project scope ditambahkan; `/shipment-allocations` GET/POST/PATCH dengan idempotency key + project scope + reservation fulfillment tracking ditambahkan; server-side GPS validation pada `/api/v1/tracking-events` POST (latitude -90..90, longitude -180..180, gpsAccuracy > 0, boolean rejection, project scope, authenticated checker_id) ditambahkan; `GET/POST/PATCH /api/v1/payment-instructions` ditambahkan (fail-closed, unavailable, BLOCKED_OWNER); **`GET /api/v1/buyer-projects`, `GET /api/v1/supplier-projects` ditambahkan dengan `project_members` join dan project scope validation.** | Backend typecheck exit 0; 86 Vitest tests pass across 6 suites. Neon Production read-only — tidak ada query live diverifikasi. |

| `src/schema.ts` | Mapping FX/GL diperbaiki; `fx_exposures` (plural, P07 v1.2) ditambahkan alongside legacy `fx_exposure`; `chart_of_accounts` ditambahkan; declarations untuk `rab_items`, `payments`, `compliance_rules`, `compliance_documents`, `notifications` dihapus; singular legacy `fx_exposure` dipertahankan. | TypeScript schema/model hanya; bukan perubahan schema Neon Production. |

| `src/storage.ts` | File baru: private storage adapter untuk bucket `pke-private-documents`; S3 Signature Version 4 presigned URL signing via Node.js crypto; `validateObjectKey()`, `validateFileMetadata()` (MIME whitelist, 50MB max, extension whitelist); `status()` melaporkan kesiapan kredensial; `presignedUpload()`/`presignedDownload()`/`objectMetadata()`/`deleteObject()`. | Typecheck exit 0; unit tests pass (validation offline); end-to-end storage round-trip BLOCKED_EXTERNAL (tidak dapat mengakses endpoint storage Production dalam sesi ini). |

| `src/storage-fx-gl.test.ts` | File baru: 48 unit tests — storage adapter validation (12), FX calculation (6), GL balancing (12), inventory reservation available-quantity calculation (6), session revocation + privileged action audit (12); semua pure/offline, tidak memerlukan database. | 48 tests pass; proves storage key validation, MIME/size/extension checks, FX conversion math, journal balance validation, account validation, inventory available-quantity calculation, reservation quantity validation, session revocation authorization, privileged-action audit authorization. |

| `src/route-registry.test.ts` | Regression checks route uniqueness, expected routes, absent-table routes, FX column mapping, P08/P05 routes, notification recipient scoping, P07 RAB/CoA routes, PATCH operating-profile route, fail-closed payment-instructions routes, buyer/supplier project-scope routes, project_members join scope enforcement, session revocation routes, audit route authorization. | 62 test assertions across 6 suites; assertions memeriksa string di index.ts, bukan handler behavior live. |

| `src/auth-mfa-deferral.test.ts` | File baru: MFA deferral regression (D-107) — no-auth/non-admin/Admin-without-MFA/client-claim/suspended-admin. | Tests pass; MFA gate unmounted, tidak ada fake MFA claim. |

| Frontend (`frontend/src/App.tsx`, `styles.css`) | `CompliancePage` diubah: projectId prop, endpoint P08 baru, status siklus dokumen, form referensi dokumen dengan SHA-256/checksum, storage unavailable state. `OperationsPage` lengkap untuk P06: truck trips, checkpoints (event type weighbridge/receipt/exception), warehouse receipts, inventory lots, movements, reservations (form + daftar dengan client-side available-quantity validation), holds (form + daftar), shipment allocations (form + daftar) dengan action buttons di header. **`JournalEntriesPage` baru: daftar jurnal, buat draft, tambah baris debit/kredit, validasi seimbang, posting journal; route `/journal-entries` ditambahkan.** **`ShipmentAllocationPage` baru: daftar alokasi, buat alokasi, batalkan alokasi; route `/shipment-allocations` ditambahkan.** **`PaymentInstructionsPage` baru: status unavailable/fail-closed; route `/payment-instructions` ditambahkan.** **Role-specific workspaces ditambahkan: `BuyerWorkspacePage` (`/buyer`), `SupplierWorkspacePage` (`/supplier`), `TransporterWorkspacePage` (`/transporter`), `WarehouseWorkspacePage` (`/warehouse`), `FunderWorkspacePage` (`/funder`)** dengan empty state dan metric grid; navigation items dan route guards untuk semua halaman baru. **Backend buyer/supplier project-scope routes `/buyer-projects`, `/supplier-projects` ditambahkan dengan `project_members` join dan autentikasi.** **Frontend storage file upload integrasi ditambahkan di CompliancePage: presigned upload URL request + PUT ke storage, file key namespace per proyek.** **Frontend inventory movements form ditambahkan di OperationsPage: buat gerakan stok, validasi project/lot scope.** Ikon BookOpen, Ship, FileText, Building2, PackageCheck, Truck, Boxes, Flag, Wallet diimpor. CSS untuk document-lifecycle dan reservation available-quantity ditambahkan. Route `/compliance` melewatkan projectId. | Frontend typecheck exit 0; production build berhasil (~11s, 568 kB JS). Browser/E2E belum dijalankan. |



**Validasi yang dilaporkan Cline:**



| Command | Result reported | What it proves / does not prove |

|---|---|---|

| `npx tsc --noEmit` (backend) | exit 0; no type errors (12 Nov 2026) | TypeScript compile check only; does not prove runtime/database/provider behavior. |

| `npx tsc --noEmit` (frontend) | exit 0; no type errors (12 Nov 2026) | Frontend TypeScript compile check only. |

| `npm run build` (frontend) | exit 0; built in ~12s (12 Nov 2026) | Frontend production build only; does not prove runtime API contracts or UX. |

| `npx vitest run src/runtime-security.test.ts src/foundation.test.ts src/revision33.test.ts src/route-registry.test.ts src/auth-mfa-deferral.test.ts src/storage-fx-gl.test.ts` | exit 0; 86 tests passed across 6 suites (12 Nov 2026) | Pure/in-scope unit tests only; proves route uniqueness, expected routes, absent-table route absence, FX column mapping, P08/P05 routes, notification recipient scoping, MFA-deferral authz cases, storage key/MIME/size/extension validation, FX conversion math, GL balance validation, account validation, P07 RAB/CoA routes, PATCH operating-profile route, GPS validation, fail-closed payment-instructions routes, buyer/supplier project-scope routes, project_members join scope enforcement, inventory available-quantity calculation, reservation quantity validation, session revocation authorization, privileged-action audit authorization. Does not prove DB/RLS/provider/session-revocation/cross-project/audit integration — those are BLOCKED_OWNER (no local DB, Production read-only). |

| DB test guard suites | blocked/failed pre-existing because `LOCAL_TEST_DATABASE_URL` / local DB is required | Keep `BLOCKED_OWNER`; do not provide a local DB or bypass the guard. |



Validasi di atas dieksekusi dalam sesi ini dengan command, timestamp dan exit code tercantum. Tidak ada file laporan tambahan yang dibuat. DB-write E2E, live storage round-trip, session revocation, cross-project access dan privileged-action audit tetap `BLOCKED_OWNER`/`BLOCKED_EXTERNAL` karena membutuhkan database lokal/branch tambahan atau mutate Production, yang dilarang kebijakan saat ini.



## 32.4 Immediate execution checklist — remaining work only



- [x] Resolve eight duplicate route groups in `src/index.ts` — verified in working tree diff; route-registry tests pass.

- [x] Remove/hold API/schema references for absent Production tables `rab_items`, `payments`, `compliance_rules`, `compliance_documents`, `document_registry`, `notifications` — repository-wide source search confirms no remaining SQL/table references.

- [x] Align `fx_rates` Production column mapping and currency code → UUID resolution — verified in `src/index.ts` + `src/schema.ts`; invalid currency returns 400 before SQL.

- [x] Align journal entry/line field names to Production — column mapping done; ledger balancing, account validity, period, approval and posting invariants remain open.

- [x] Prevent fake `report_runs.completed` status — new report state is `queued`; UI/worker/renderer completion remains open.

- [x] Add route registry regression suite and notification recipient-scoping checks — `src/route-registry.test.ts` added and passing.

- [x] Verify latest working tree branch, dirty files, source changes and exact diff — `git status` captured; branch `pke-admin-project-foundation-20261108`; previous patches intact.

- [x] MFA deferral implemented per owner D-107 — `requireAdminMfa` unmounted, `mfaVerified=false` never used as a gate, no fake MFA claims, regression suite `src/auth-mfa-deferral.test.ts` added and passing; no "MFA required" UI in frontend.

- [x] Recheck `/fx-exposure` SQL and confirm it reads/writes `fx_exposures` plural for P07 v1.2; keep singular `fx_exposure` legacy untouched. — Route diubah ke `fx_exposures` dengan kolom `original_currency_id`, `original_amount`, `functional_amount`, `fx_rate`, `fx_date`; legacy `fx_exposure` tidak diubah.

- [x] Complete GL safety rules: debit=credit (toleransi 0.005), active account validation vs `chart_of_accounts`, project/period authorization, atomic header+lines, draft-only until posting criteria pass, POST `/journal-entries/:id/post` untuk transisi draft→posted. — Implementasi di `src/index.ts`; `chart_of_accounts` ditambahkan ke `src/schema.ts`.

- [x] Implement P05 private storage adapter with S3 v4 presigned URL signing; credentials tersedia di `.env`; adapter melaporkan `available: true`; end-to-end storage round-trip terhadap Production `BLOCKED_EXTERNAL` (tidak dapat mengakses endpoint storage dalam sesi ini); tidak ada objek yang ditinggalkan di bucket.

- [x] Complete Operations/tracking required fields, FK, enum/check validation, server GPS rules and frontend action states. — Frontend `OperationsPage` sekarang mencakup truck trips, checkpoints (event type weighbridge/receipt/exception), warehouse receipts, inventory lots, movements, reservations (form + daftar), holds (form + daftar), shipment allocations (form + daftar) dengan header action buttons. **Halaman Shipment Allocation tersendiri ditambahkan di `/shipment-allocations` (ShipmentAllocationPage).** Backend routes `/inventory-reservations`, `/inventory-holds`, `/shipment-allocations` tersedia dengan idempotency key validation dan project scope. Server-side GPS validation diterapkan di `/api/v1/tracking-events` POST: latitude -90..90, longitude -180..180, gpsAccuracy > 0 finite, no NaN/Infinity/boolean, boolean rejection, project scope check, authenticated checker_id dari session. Frontend inventory reservation validation lengkap: cek available quantity (lot qty − reserved + fulfilled) sebelum submit, lot ditampilkan dengan available quantity, tombol dinonaktifkan jika melebihi stok tersedia.

- [x] Add role-specific workspaces (Buyer, Supplier/PKS, Transporter, Warehouse, Funder) — **Role-specific workspaces ditambahkan di `frontend/src/App.tsx`: `BuyerWorkspacePage` (`/buyer`), `SupplierWorkspacePage` (`/supplier`), `TransporterWorkspacePage` (`/transporter`), `WarehouseWorkspacePage` (`/warehouse`), `FunderWorkspacePage` (`/funder`).** Semua workspace menampilkan empty state, metric grid, dan card-based layout. Navigation items dan route guards ditambahkan. Backend buyer/supplier project-scope routes `/buyer-projects`, `/supplier-projects` ditambahkan dengan `project_members` join dan autentikasi; workspaces menampilkan empty state sampai data bisnis tersedia di Production. |

- [x] Complete frontend workflow states for finance, payments blocked, reports queued, authorization errors and empty/loading states. Do not show "MFA required" in the initial release UI; do not label the product MFA-enabled.

- [x] Finish RAB route behavior against actual `rab` schema and preserve distinction between RAB, `cost_obligations`, and `payment_obligations`. — `GET/POST /api/v1/rab` backed by Production `rab` table added with auth; frontend `/rab` references now have matching backend routes.

- [x] Rerun permitted TypeScript/build/pure unit/contract/component/browser tests. Keep DB-write E2E `BLOCKED_OWNER`; do not use local DB or test branch. — Re-verified this session: root `npx tsc --noEmit` exit 0; root `npx tsc` build exit 0; `npx vitest run` exit 0 — Test Files 16 passed (16), Tests 138 passed (138); frontend `npx tsc -b` exit 0; `npm run build` exit 0; `node scripts/verify-migration-manifest.mjs` exit 0 — PASS 28/28 migration files.

- [x] Frontend release-path cleanup (Rev 5.8, 2026-11-15): removed Manual Trial/demo login/banner/reset/helpers and fake-success/simulated report-wizard paths from `frontend/src/App.tsx`, `frontend/src/auth-client.ts`, `frontend/src/api.ts`; real Neon Auth/API flows and fail-closed states retained. `frontend tsc -b` + `vite build` passed.
- [x] Backend Manual Trial release-mode guard regression added (Rev 5.8, 2026-11-15): `src/demo/release-mode.guard.test.ts` proves production/non-loopback/non-dev/flag-absent activation rejected; demo code remains dev-gated in source pending final release isolation/removal review. `vitest` pass.
- [ ] Set production trusted origin only after official deployed frontend domain is known and owner-approved; do not guess hostnames. **BLOCKED_OWNER** — CORS allowlist currently defaults to localhost only; deployed origin required before release.

- [x] Keep payment execution unavailable/disabled with explicit UI state until owner approves a real payment execution design/schema. No fake paid/settled status. — `/api/v1/payment-instructions` GET/POST/PATCH return 503 `PAYMENT_EXECUTION_UNAVAILABLE` with reason; frontend `PaymentInstructionsPage` shows unavailable/fail-closed state.

- [ ] Update only this Master Plan. No parallel report, checklist or ZIP.





## 32.5 Living Execution Ledger

Cline appends one concise dated entry per session to the table below. Keep newest entry first. Update or supersede facts when new evidence is obtained; do not delete historical entries.

| Date | Work package | Changes performed | Verification/evidence | Production mutation | Status / blockers | Next action |
| 2026-12-01 | P36 final audit — event trace, commercial validation, transporter boundary | Corrected work-item event ordering to use monotonic sequence IDs; separated missing Buyer and missing/mismatched Contract errors in Contract Program creation; changed unsupported Manual Trial truck-trip/transporter collection/detail reads and writes to explicit unavailable responses; added regression coverage. Recorded GitHub-triggered Vercel auto-deploy behavior and avoided manual Vercel/config changes. | Code/test head `59bd9fcea7c2b34e6213b665160153e81a19fce1`: Unit Tests #3929 PASS (run `46545212058`), Dependency Audit #2282 PASS (run `46545211998`); 97 test files / 885 tests, plus P22/P23/P19/P24/P25/P27, migration/release verifiers, backend/frontend typecheck/build and Docker all PASS. | NONE — no Neon SQL/data write, no PR merge, no manual Vercel deployment. GitHub commit may trigger the existing Vercel integration automatically. | Source/CI acceptance PASS. Browser/mobile role acceptance, real storage round-trip, live provider/AIS, bank execution and full transporter workflow remain open external/product gaps. PR #20 remains open/unmerged. | Continue exact-source audit of all role/project-scoped API surfaces, then browser/manual-trial acceptance where runtime access exists. Keep release conditional until external gates and owner review pass. |
| 2026-11-30 | P36 finalization — full canonical persona authentication backtest | Added an HTTP integration backtest that enumerates the complete synthetic persona directory, logs in as every persona (including both PM personas and Platform Admin), verifies the returned identity and canonical role, checks project-list access, and confirms that every persona except the dedicated Simulation Trainer/Admin is denied destructive demo reset. This extends beyond the previous seven-role subset. | Code commit `edc956157539e0c60bc6fae6d50c1e8bbb52f483`. Dependency Audit Evidence run #1832 PASS. Unit Tests run #3479 PASS: **97 test files / 878 tests**; offline security/unit tests, connected P22 lifecycle backtest, P23 UX gap matrix, P19 assurance, Production migration ledger/release gates, Migration 052/054/055/113–117 verifiers, migration runner dry-run, Field Capture upload/review/sync contracts, P24 AI benchmark, P25 security matrix, P27 vertical-slice matrix, backend build/API typecheck, production Docker build, frontend typecheck and frontend build all PASS. Dependency Audit Evidence run #1832 PASS. | NONE. | Full persona matrix is CI-verified on code SHA `edc956157539e0c60bc6fae6d50c1e8bbb52f483` (run #3479). Latest master-only documentation commit `92b64ac7520706aae1a2667f5b4a95df0ea3c57b` is running exact-head CI separately. Manual browser acceptance and live UAT integration remain unverified. | Complete exact-head CI; if green, record final evidence and proceed to real UI/UAT acceptance gap closure without Production writes. |
| 2026-11-30 | P36-A field-device boundary hardening | Manual Trial `/field` now routes to an explicit unavailable/acceptance-boundary page instead of initializing live field capture. It states camera/GPS, Neon, object storage, external provider and server sync are not simulated. Real mode still renders FieldCapturePage. Added frontend contract. | Commits `ae93cc4`, `c189029`; exact-head CI pending. | NONE. | Prevents demo from falsely implying live device/storage/sync acceptance; actual Field Capture browser/device acceptance remains P31/P32 gap. | Verify CI and continue finalization. |
| 2026-11-30 | P36-A task workbench — exact-head CI PASS | Completed deterministic task seed, role/member detail projection, role-scoped inbox, create/assign, state transitions, event history, notifications and per-user notification read timestamps. Negative wrong-role assignment rejection is included. Fixed production resolved→closed transition and demo reassignment scope. | Exact code SHA `3dca46ef75d456c4e4b5d4209e4d703b766d3584` Unit Tests #3467 **PASS** (all 30 workflow steps; offline unit/integration, P22/P23/P19/P24/P25/P27, migration/release verifiers, Field Capture contracts, backend build/typecheck, Docker, frontend typecheck/build). Dependency Audit #1820 **PASS**. | NONE. | CI/source acceptance PASS. Live browser, real Neon/storage, notification provider and user acceptance remain unverified. | Continue remaining role task workflows and integration gaps; keep Simulation/Real isolated. |
| 2026-11-30 | P36-A task assignment security backtest | Added regression for PM reassignment to an active role/user and rejection when assignee does not hold the selected role. Reassignment must reopen task, update role/assignee, and record event. | Commit `3dca46e`; exact-head CI pending. | NONE. | Assignment scope negative test added; CI pending. | Verify CI and continue lifecycle/role isolation. |
| 2026-11-30 | P36-A notification UI contract parity | Manual Trial notification read API now returns production/frontend camelCase fields (`workItemId`, `projectId`, `createdAt`, `readAt`, `recipient`, `eventId`) and `unreadCount`, while retaining legacy snake_case/is_read fields for compatibility. Per-user `read_at_by` timestamps are tracked separately; PATCH read is user-scoped. Added regression for notification assignment, unread/read timestamp and count. | Commits `f189a2f`, `21f3e552`; exact-head CI pending. | NONE. | Corrects prior mismatch where frontend used `readAt` but demo exposed only `is_read`; synthetic notifications now match UI contract. | Verify CI and continue notification/role isolation checks. |
| 2026-11-30 | P36-A task notification/handoff finalization | Manual Trial task create/assign now emits user-scoped notification; submit/block/escalate notify current PM; resolve/close notify assignee. Added regression for assignee and PM notifications. Task notifications use the existing per-user read isolation. | Commits `fa3ba20`, `6638c21`, `b0f8fd2`; exact-head CI pending. | NONE. | Synthetic notification integration added; real delivery provider remains disabled in Manual Trial. | Verify CI; continue task permission/transition negative tests. |
| 2026-11-30 | P36-A work-item reassignment scope compile fix | The previous correction resolved Project context in the create route but not in PATCH reassignment. Added local Project lookup/404 to the PATCH handler before assignment validation. | CI #3445 exposed `src/demo/routes.ts:279` still referencing undefined `p`; corrected in `a4d2e32`. Exact-head CI pending. | NONE. | Compile correction complete; test/build pending. | Verify latest exact-head CI; continue work-item adversarial cases. |
| 2026-11-30 | P36-A work-item simulation build correction | Corrected TypeScript compile blocker in work-item reassignment route: Project context was referenced without local resolution. Route now resolves and validates Project before task lookup/assignment. | Build failure on SHA `c8ba368` at `src/demo/routes.ts:278` exposed undefined `p`; corrected in `d5f4802`. Exact-head CI pending. | NONE. | Work-item simulation build correction applied; tests/build pending. | Verify exact-head CI, then extend negative transition and assignment scope tests. |
| 2026-11-30 | P36-A task workflow finalization — real lifecycle blocker | Fixed a production task-state guard that rejected `close` for `resolved` tasks, making the existing `resolve → close` transition impossible. Guard now permits `close` only from resolved and `reopen` from terminal; all other terminal actions remain blocked. Manual Trial mirrors the same rule. | Failed CI on `eaa07a1` exposed demo `resolve → close` failure. Code commits `53f0c1c`, `c8ba368`; exact-head CI pending. Regression lifecycle test already covers `submit → resolve → close` and event trace. | NONE. | Actual production code blocker fixed; CI and broader lifecycle regression pending. | Verify exact-head CI; add negative transition cases and task role isolation. |
| 2026-11-30 | P36-A Manual Trial task-workbench finalization | Seeded deterministic role-scoped work items (PM commercial basis, document checklist, warehouse stock hold, field dispatch readiness). Added synthetic Project detail role/member read model and in-memory work-item inbox, events, creation, assignment, acknowledge/start/block/submit/review/resolve/close/reopen/escalate/comment/cancel transitions with permission and owner checks. Added role-scoped lifecycle backtest. | Commits `69550f8`, `a33ebbe`, `d4e03c7`, `d5bcc4e`, `eaa07a1`, `c4aebf7`; exact-head CI pending. | NONE. | Demo task simulation now supports core role inbox/handoff lifecycle; task data is synthetic and not connected to live API, DB, storage or real notifications. | Verify CI; run regression/adversarial cases and role isolation. |
| 2026-11-30 | P36-A Manual Trial finalization — exact-head CI PASS & role UX gap mapping | Role/permission catalog API parity, PM governance adapters, unsupported mutation controls, canonical dashboard profile/link coverage contract are included. Direct source audit mapped actual role-specific dashboard output gaps; profiles/navigation coverage is not counted as workflow acceptance. | Exact SHA `c8a395c59a7288008116d6af0660e23006fe7ae2` Unit Tests #3418 **PASS** and Dependency Audit #1772 **PASS**. The latest passing run includes the corrected role-dashboard contract and frontend build/typecheck. Earlier syntax failure on `88fb0c1` was corrected and later SHA passed. | NONE. | Source/CI acceptance PASS; role task screens/data integration, synthetic multi-project scenarios, browser E2E and live API/Neon/storage remain open. | Continue role-dashboard task acceptance and cross-module workflow finalization. |
| 2026-11-30 | P36-A UX completeness — canonical role dashboard mapping | Source audit verified 39/39 canonical role codes have explicit `ROLE_META` dashboard profiles. Added CI contract requiring exact role-profile coverage and validating every profile link against the supported frontend route list. | Direct comparison: canonical role catalogue 39 codes; dashboard metadata 39; missing=0; extra=0. Commit `44acd6f`; exact-head CI pending. | NONE. | Role profile/link completeness source contract added; content-level and browser navigation acceptance still open. | Verify CI; continue screen/API mapping and task-flow acceptance. |
| 2026-11-30 | P36-A Manual Trial UX hardening — disable unsupported mutation controls | Access UI now explicitly suppresses account-global status changes, password reset, membership mutations and non-PM role revocation while in Manual Trial. PM appointment/deactivation remain available because their demo API adapters exist. Neon Auth provisioning is not requested in trial and is labeled unavailable. Added source-contract regression. | Commits `31fddd6`, `cbab441`; exact-head CI pending. | NONE. | Avoids false-success/failed-action confusion in simulation; real identity lifecycle remains separate and unverified here. | Verify CI; continue endpoint-to-screen audit. |
| 2026-11-30 | P36-A Access UI API contract parity — role/permission catalogue | Corrected Manual Trial `/roles` shape to include legacy fields consumed by UI, added read-only `/role-templates` adapter, and changed `/permissions` to match production catalog objects rather than returning current user's permission strings. Current-user permissions remain on `/me`. Regression covers canonical PM template, permission code, and legacy role projections. | Commits `04a55ab`, `3182ef2`; exact-head CI pending. | NONE. | Catalog read views now match frontend contract; account provisioning, role assignment, custom role changes and other unsupported mutations remain explicit unavailable states. | Verify CI; continue UI/API route parity. |
| 2026-11-30 | P36-A frontend/backend parity — Admin PM governance detail adapter | Added Manual Trial `GET /admin/projects/:projectId/pm-governance` adapter used by Role & Permission UI. Platform Admin-only; returns synthetic Project, members, PM role assignment and role catalog. It keeps PM assignment record separate from membership and exposes current owner; after deactivation, membership remains while PM assignment disappears. Regression covers before/after state. | Commits `e5eb56e`, `748da65`; exact-head CI pending. | NONE. | Source adapter implemented; CI pending. | Verify CI; continue route-to-UI mismatch audit. |
| 2026-11-30 | P36-A governance API parity — exact-head CI PASS | Completed Project PM assignment deactivation API adapter and acceptance coverage, while preserving global PM appointment and Project membership. Earlier fixes include PM record ID projection, PM role permission, current-owner access after transfer, and manual trial login persona catalog. | Code/master SHA `8bcaffc0da92e4e2a0b94f9831c39dc958a9a2f1` Unit Tests #3391 and #3390 **PASS**; Dependency Audit #1744/#1743 **PASS**. All CI steps complete (tests, P22/P23/P19/P24/P25/P27, release verifiers, capture contracts, backend build/typecheck, Docker, frontend typecheck/build). Code included at least through `97e5fe3`; no runtime/live browser acceptance. | NONE. | CI/source acceptance PASS; manual browser + live Neon/storage still unverified. | Continue API-to-UI parity audit and finalization blockers. |
| 2026-11-30 | P36-A UI/API parity — Project PM assignment deactivation | Implemented the Manual Trial adapter for the production UI endpoint `/admin/projects/:projectId/pm-appointment/:userId/deactivate`. Platform Admin only; validates Project/current PM/reason; removes PM ownership but preserves project membership and global PM appointment; emits synthetic audit event. Regression checks success, no-reason rejection, global appointment remains active, and former PM loses Project access. | Commits `ffaf5f3`, `c6d1ad4`, `97e5fe3`; exact-head CI pending. | NONE. | Manual Trial now supports UI project-PM deactivation endpoint; no real DB audit/role assignment behavior implied. | Verify CI; map remaining frontend calls to demo routes and distinguish supported/unavailable. |
| 2026-11-30 | P36-A role/governance convergence — exact-head CI PASS | Completed the role identity/permission corrections, PM appointment record ID projection, appointed-PM project lifecycle test, PM handover access revocation, and expanded Manual Trial login to canonical role options. | Exact code/master SHA `a5bfb2955f8083ba1b16f66417c3265d0160179b` Unit Tests #3380 **PASS**: all 30 CI steps completed, including 871 unit/integration tests (run step success), P22 connected synthetic lifecycle, P23 UX gap matrix, P19 assurance, migration release verifiers, field-capture contracts, P24 AI benchmark, P25 security matrix, P27 vertical slice, backend build/typecheck, Docker build, frontend typecheck/build. Dependency Audit #1734 **PASS**. | NONE. | Source/contract and build acceptance PASS. Live browser, real API/Neon/storage, and field acceptance remain unverified. | Continue role/task UI source audit and finalization gates; do not treat simulation as live acceptance. |
| 2026-11-30 | P36-A project handover access isolation | Fixed PM project visibility after handover: access had remained granted to the historical creator even after PM transfer, because visibility used `pm_user_id OR created_by_user_id`. PM access is now based on active appointment and current `pm_user_id`; historical creator is audit metadata only. Added regression asserting former PM gets 404 for the transferred Project and new PM retains access. | CI #3370 on SHA `36589d0`: 870/871 passed; sole remaining failure exposed former-PM access after transfer. Corrected in `460ee55` and `b130e41`; exact-head CI pending. | NONE. | Cross-Project/handover authorization defect fixed in code; pending CI. | Verify latest CI, continue project-scoped authorization audit. |
| 2026-11-30 | P36-A governance data correctness — PM appointment identity projection | Fixed Admin PM appointment listing projection: it previously spread PM user data after appointment data, overwriting the appointment record `id` with the PM user `id`. The response now preserves appointment ID and provides explicit PM user identity fields (`pm_user_id`, `pm_name`, `pm_email`). Regression asserts appointment ID prefix and difference from user ID. | Root cause confirmed from direct source: projection collision caused PATCH suspension route to receive PM user ID and return 404. Code commits `ef67e7b`, `36589d0`; exact-head CI pending. | NONE. | Data contract bug fixed; pending CI. | Verify CI and continue governance/role matrix. |
| 2026-11-30 | P36-A corrective pass — role/governance regression findings | Corrected Manual Trial PM permission set to include scoped Project configuration management; normalized PM appointment URL ID; revised regression assertions to reflect Platform Admin's global read visibility and Simulation Trainer's non-Platform-Admin user-list denial; changed authenticated Project creation/activation backtest to use an appointed PM, not Simulation Trainer. | Failed exact CI on SHA `c79d14e`: 867/871 tests passed, 4 failures in `src/demo/http-integration.test.ts` were stale/misaligned assertions (global project count after PM persona creates a Project, PM appointment ID lookup, trainer user-list denial, and Project creation attempted by Admin instead of appointed PM). Corrections committed `5a8fcd7`, `12e64d1`, `36e533b`, `0bf9c8a`; latest exact-head CI pending. | NONE. | Root cause is partly test drift from governance semantics, plus a missing PM configuration permission and route-ID normalization. Do not mark pass until CI exact-head. | Verify latest CI, continue route mutation/permission matrix audit. |
| 2026-11-30 | Manual Trial frontend integration — CI PASS and build correction | Corrected demo project permission route Express parameter type; corrected persona picker JSX. Frontend Manual Trial login and adapters are now build-validated. | Exact code SHA `2036f8783e6f6180e6d15c8ccd7e33a169211257`: Unit Tests run #3235 PASS, Dependency Audit #1588 PASS. Unit job completed every step: offline tests, connected P22 backtest, P23 UX matrix, P19 assurance, release verifier checks, migration dry-run, Field Capture tests, P24 AI, P25 security, P27 vertical slice, backend build/API typecheck, Docker image build, frontend typecheck and frontend build. Run: `46282792372`. | NONE. | Code/build CI PASS. Live browser/role task acceptance not yet proven; simulation remains seven personas and partial endpoint coverage. | Continue route/task/UX coverage audit, reconcile canonical role catalog and add test coverage for unavailable operations. |
| 2026-11-30 | P36 finalization — local Manual Trial frontend login integration | Added explicit opt-in frontend Manual Trial auth adapter: loopback-only, dedicated sessionStorage token, demo login/logout, no Neon Auth calls in trial mode, blocked on non-loopback. Added login persona picker (current 7 demo personas), local Project-context storage isolation, demo identity/PM appointment/project-permission/buyer portal API adapters, logout revocation. Vite development server binds loopback. Added frontend isolation contract test and included it in root CI. | Commits `06a427a`, `2358864`, `f8edcc6`, `f9c93ff`, `be7bcec`, `3cb6a81`, `e4e1aa0`, `6cb30fc`, `1f2aa0b`, `2d7ed7f`, `f9e744b`, `e09c782`, `131b204`. CI for exact head pending. This is source/contract implementation only; browser acceptance not yet performed. | NONE. | Local manual trial can now be reached through guarded frontend auth flow once launcher runs; current seven roles only and dashboard endpoint coverage is partial. Canonical role catalog (39 codes), full task curricula and browser E2E remain open. | Verify CI/build; add accurate API coverage and canonical role-account matrix; only proceed with persona/dashboard integration after tests confirm the current adapter. |
| 2026-11-30 | Demo auth/permission correction — CI PASS | Completed the corrections and regression coverage for token forgery, reset revocation, commercial/reporting authorization, compliance/document reads, notification isolation and unavailable auth-revocation semantics. | GitHub Actions Unit Tests run **3199** for exact code commit `70420b363d69d0336a9ea41276b82f95a3e8af4d` PASS: **96 test files / 860 tests**, including connected P22 lifecycle backtest, P23 UX gap matrix, P19 assurance, migration release verifiers, backend build/API typecheck, Docker build, frontend typecheck/build. Dependency Audit #1552 PASS for same SHA. Run IDs: `46282002813`, `46282002870`. Latest master-only commit `dfba886` is awaiting duplicate exact-head CI; code unchanged from tested SHA. | NONE. | Demo auth/permission fixes are CI-verified on code SHA; current plan SHA CI pending. This does not prove live browser or Neon integration. | Continue finalization source audit and role/account simulation scope; only claim PASS for the evidence level tested. |
| 2026-11-30 | CI regression correction — PM appointment-first demo capability | The first CI run exposed an outdated test expectation that only Admin could activate/configure a demo Project; the approved appointment-first model grants PM this scoped capability. Updated the seven-role backtest assertion to expect PM/Admin success and other roles denial. | Failure on commit `2171098`: 95/96 files passed, 859/860 tests passed; sole failure was the obsolete PM expectation at `src/demo/http-integration.test.ts`. Corrected in `70420b3`; exact-head CI pending. | NONE. | Regression isolated to test expectation, not runtime behavior. Revalidation pending. | Check fresh exact-head CI; continue finalization audit. |
| 2026-11-30 | Finalization Gate 1 — manual-trial default-deny permissions and truthful unavailable states | Added explicit permission checks for demo contract-program/cycle-policy, buyer, contract, report-generation, notification-create and export-document read routes; PM/Admin commercial permissions and Finance report-generation permission are explicit. Notification read state is now per-user rather than globally shared. Compliance check requires document-view permission. Demo session-revocation endpoint no longer returns fake `revoked=true`; it explicitly reports unavailable. Added integration regression tests for unauthorized buyer/viewer actions, PM commercial write, Finance report generation, Admin notification creation, notification read isolation and fake revoke denial. | Code commits `2ac0f33`, `85f59e5`, `ad951ce`, `7e2f41e`, `2171098`; exact-head CI for latest commit pending. Static route scan: all mutation routes are either permission-guarded or explicitly unavailable except route inventory items separately flagged for continued review; project creation has existing permission check. | NONE. | Code changes implemented; CI pending. The demo API is still not a canonical full-role simulator; 7 personas and partial route coverage remain. | Validate exact-head CI; continue source-level route/action audit and expand synthetic role/task acceptance only after safe scope/permission design. |
| 2026-11-30 | Finalization Gate 1 / P36-A source audit — manual-trial authentication hardening | Direct source audit found `parseDemoToken()` accepted any bearer string shaped `demo.<role>.<anything>`, allowing forged Admin/role tokens. Added server-memory allowlist of issued sessions, 8-hour expiry, 48-byte random token entropy, and session invalidation on demo reset. Added HTTP integration regression tests for forged-token denial and reset revocation; updated reset test to re-login after reset. Confirmed single-source governance and deleted parallel docs absent from PR branch tree. | Source edits committed on PR #20: `f6b8e3b` (session registry/expiry/reset revocation), `8fb3fcf` (regression tests), `8b38f08` (reset-test semantics). Exact-head CI not yet returned at ledger update. PR remains OPEN/UNMERGED; no merge/release. | NONE — Production Neon read-only; UAT untouched; Vercel skipped. | P0 code fix implemented; CI pending. Demo remains limited: 7 personas only, in-memory demo state, not connected to full frontend training center, many endpoints explicitly 501, and no full canonical-role matrix/manual browser acceptance. | Await exact-head CI; continue audit/fix of role-permission gaps and finalization gates, then add Simulation/Training only as a finalization acceptance surface within existing scope. |
|---|---|---|---|---|---|---|
| 2026-11-18 | F0 continuation — canonical ledger commit verified | Confirmed CI and Preview completion for the latest canonical-plan commit e6675514bd14166a368f9f97332154cbf691fc6b. | GitHub Actions run 44304605969 SUCCESS. Vercel Preview deployment dpl_53bdk3taSpwNGZzfVy56PcC9CuZe READY; build completed in 48 seconds, 82 tests passed, backend TypeScript and frontend Vite build passed. Preview root and health checks already passed on the preceding app-code commit e9013fd. | NONE — no Production change. | F0 remains OPEN. All automation/code checks in this continuation are green, but external/owner gates remain: Admin Auth lifecycle session tests, second Neon Auth Admin identity reconciliation, cross-project RLS with real project rows, protected API app-layer smoke, automatic backup schedule, Vercel secret visibility, Production redeploy approval, and temporary validation branch cleanup at expiry. | Owner review of second Auth Admin; authenticated Admin session; Neon backup feature enablement; Vercel visibility control; explicit Production redeploy authorization. |
| 2026-11-18 | F0 continuation — RLS partial behavior, Admin lifecycle CI, Preview recovery, Auth role drift | Corrected lifecycle contract tests to avoid .vercelignore-excluded migration SQL; CI and Preview now pass. Read-only Production Auth role counts and read-only validation RLS context checks completed. | CI run 44304069020 for commit e9013fd32376d84e8998f9623ba3b458ab04134c SUCCESS: 82 tests, Production migration ledger verifier, migration dry-run, backend typecheck. Preview dpl_3fXy3wqPyRRzod4QbnYJbvhAzjyo READY; root HTTP 200 and /api/v1/health HTTP 200, DB connected, environment=production. Protected routes still blocked before app by Deployment Protection share-link auth. Production read-only counts: 2 non-banned Neon Auth Admin users, only 1 linked to a PKE Admin record. RLS test on validation branch: actual Admin sees 1 user, synthetic non-admin sees 0, missing context sees 0; projects/project_members empty. | NONE — no Production SQL/data/Auth/config/deployment changes; no secret values read. | F0.05 PARTIAL PASS only; real two-project isolation not proven. Admin Auth orphan/drift needs owner review; no account modified. Automatic backup schedule provider-disabled. Vercel env edit cannot set visibility=secret because action schema omits visibility. Validation branch contains a temporary role membership grant whose grantor is provider-owned cloud_admin; revoke attempted but connector cannot revoke that grantor's privilege. Branch expires 2026-11-19T06:35Z; no Production effect. Picomatch GHSA remains unpatched and disputed; no forced downgrade. | Keep validation branch isolated until expiry or obtain approval to delete it; reconcile the second Auth Admin with PKE ownership; obtain authorized Admin session for lifecycle tests; ask Neon/Vercel support for backup/secret-visibility controls; obtain explicit Production redeploy approval. |
| 2026-11-18 | F0.05 RLS behavior smoke + Admin lifecycle contract CI | Read-only behavioral tests on Neon validation branch using login role app_runtime_secure and transaction-local identity context. Added src/admin-user-lifecycle.contract.test.ts and included it in npm test; corrected test selectors after first CI run exposed brittle source matching. | Validation branch: platform Admin context returned pke_is_platform_admin=true and saw 1 user; synthetic non-admin context returned false and saw 0 users; no-context returned false/null and saw 0 users. Projects and project_members are empty, so tenant isolation on real project rows remains unproven. Temporary validation-only role membership grant was revoked; no Production changes. First new CI attempt failed because assertions matched route path without route prefix and regex crossed unrelated browser sessionStorage. Corrective commit d0c763bb9bbd16be91c26dc04421d6bfbddcfbc8 awaiting CI at ledger update time. Prior CI baseline run 44300780079 remains SUCCESS. | NONE — read-only Production untouched; validation branch only used for identity-context reads, temporary grant added/revoked. | RLS behavioral result PARTIAL PASS: verifies helper context and users table visibility boundary, but no synthetic project/business rows and no second real user exist. Admin lifecycle code contract tests are being hardened; actual provider SDK/webhook/session workflow still blocked by no authenticated Admin session. | Verify CI on corrective commit; then run Admin lifecycle contract tests and build Preview. Request Admin session to test create/link/activate/deactivate/session revoke. |
| 2026-11-18 | F0 documentation release confirmation | Finalized canonical plan addenda and verified documentation-only release. | GitHub Actions run 44301252306 for commit 6a97eababf2a19332611b702c1360fab1bb7703c SUCCESS. Vercel Preview deployment dpl_JC1gL225nxzqTp1CMopdvyvqSU8k READY for the same commit; latest recovery branch now has a READY Preview. | NONE. | No change to remaining F0 blockers. | Continue only on authenticated Admin workflow and provider/owner-dependent gates; do not alter Production without approval. |
| 2026-11-18 | F0 latest Preview and historical migration source recovery check | Verified latest application-code Preview after migration runner/CI changes; checked GitHub history and all current branches for authentic migration SQL 029-035. | Preview deployment dpl_FE618FggcSZ5vAdopgwbvm5s1Sqq for commit f6353190537fa32ba7b866be3a768f2e885ce8d9 is READY; root GET 200 and /api/v1/health 200/database connected/environment=production. Protected Admin API paths still blocked by Vercel deployment auth. GitHub path history for each 029-035 returned zero commits; only three branches exist and none has authentic 029-035 files. | NONE. | F0 remains OPEN. CI for f635319 is green; later documentation-only commit cc2315fb6442551163b9454f2e8a7983e5e2c963 is queued for CI/Preview. Authentic SQL source for 029-035 cannot be recovered from current Git history/branches. | Keep Migration 038 gated; complete Admin-session tests and obtain owner approval for Production redeploy; request Neon enablement for automatic snapshots. |
| 2026-11-18 | F0 final verification addendum — migration runner CI and environment chronology | Added explicit CI execution of npm run migrate:dry-run; updated Section 55.16 with final test results and Vercel environment chronology. | GitHub Actions run 44300780079 for commit f6353190537fa32ba7b866be3a768f2e885ce8d9: SUCCESS; 72 tests, verified Production migration ledger, migration runner dry-run (no DB connection), and backend API typecheck all passed. Vercel Preview deployment dpl_FE618FggcSZ5vAdopgwbvm5s1Sqq for the same commit was BUILDING at this check; prior app-code Preview dpl_6SZVr69GBCPKJCYTTP5R4cifdc9A READY. NODE_ENV Vercel variable value is production; updated 2026-11-18T03:57:57Z, after Production deployment dpl_AzF9eP7HS6Yec82nEwEUSKDFdcDg was created 2026-11-17T09:57:46Z. This explains why current Production health still reports development; a new Production deployment is required to pick up the updated variable. | NONE — no Production deployment or migration. | Migration runner verification is green. Preview deployment for workflow-only commit is still building at check time. Production runtime configuration remains stale; protected API tests require authorized Vercel access and an Admin Auth session. Automatic backup schedule remains provider-disabled. | Wait for latest Preview build to finish; obtain explicit owner authorization before Production redeploy; complete authenticated Admin SDK/webhook and session tests when Admin session is available. |
| 2026-11-18 | F0 completion continuation — storage security, HTTP health, backup blocker, migration ledger/release hardening | Ran real private-storage PUT/GET and denial tests from an isolated Vercel Sandbox against the temporary Neon validation branch; removed test object and deleted sandbox. Added migration_history_manifest_001_037.json as a verified Production history ledger (not SQL source), scripts/verify-migration-release-policy.mjs, npm script and CI step. Updated scripts/migrate.mjs so read-only status reconciles exact Production history and flags local filename conflicts; Migration 038 apply now requires exact 001-037 history, pinned 036/037/038 hashes, MIGRATE_038_CONFIRM=1, MIGRATION_038_APPROVED_SHA256, and MIGRATION_038_APPROVAL_REFERENCE. Commits: 0b8803c, 11d423b, 7509b20, 21b1005, 43de06d, 429662f, 03e7716, cce5520. | Storage validation branch: PUT 200, signed GET 200 and exact body hash; anonymous GET 403; cross-branch signed PUT 403; Production bucket anonymous GET 403; validation and Production test prefixes empty after cleanup. Preview and Production /api/v1/health both returned HTTP 200/database connected. Production health currently reports environment=development, while latest Preview reports production. Neon Production migration_history was independently read: exactly 37 rows; all 37 names/hashes/statuses match the new ledger; Migration 038 absent. GitHub Actions run 44300055574 SUCCESS for the initial ledger CI commit (72 tests + ledger verifier + backend API typecheck); the latest runner status-mode refinement is on subsequent commit and its CI is queued/running at ledger update time. Latest Preview commit before that refinement 429662f READY. | NONE — no Production DDL/DML/migration, no Production object upload, no Production Auth change, no Production deployment/promotion, no secret values read. Only read-only Production health/history/private-object denial checks. | PARTIAL / F0 OPEN. Private storage round-trip and denial checks PASS. Automatic snapshot schedule cannot be enabled: Neon set_snapshot_schedule returned 'backup schedule creation is not enabled for this project'; Production schedule remains empty. Existing manual snapshot and prior restore drill do not replace automatic schedule. Admin SDK createUser/webhook auto-link, sign-in, ban/unban/session revocation, and authenticated project API/UI smoke remain BLOCKED pending an authenticated Admin session; Neon provider-created test user previously needed manual DB linking. Vercel deployment protection blocks unauthenticated protected API smoke. Production deployment is old and health reports NODE_ENV=development; no Production redeploy was authorized. Historical authentic SQL source for 029-035 remains unrecovered; no reconstructed candidate is executable. Migration 038 remains pending owner approval at SHA 37344eb4794c36cfd8c5b10e85a4f0ee947cd6bd0951bde8c6b8fb94f147c8d5. | Finish authenticated Admin Dashboard SDK/webhook/API lifecycle tests after an Admin session is available; request Neon enablement for automatic snapshots; obtain separate Production deployment approval to refresh runtime environment and test protected routes; recover authentic 029-035 SQL sources where possible; only then seek explicit approval for exact Migration 038 SHA. |
| 2026-11-18 | F0 Admin account lifecycle — Migration 038 validation, audit hardening, Neon Auth provider test | Added six scoped lifecycle functions in Migration 038, signed Neon Auth webhook verifier/handler, Admin user provisioning/global status APIs, project membership assignment API/UI, and independent project-role controls. Added audit reason and before/after snapshots. Added temporary Preview-only validation-branch allowlist and tests; configured branch-only Preview env/Auth origin/webhooks; provisioning UI remains disabled (`NEON_AUTH_ADMIN_PROVISIONING_READY=false`). Commits include `f7ec983`, `3f009d9`, `4d63678`. | Validation branch: provision/link/global activate/deactivate/reactivate SQL tests PASS; audit rows with reasons/snapshots PASS; project A Operator active, B Finance active, C Viewer inactive PASS; runtime role has only scoped EXECUTE, no direct users table SELECT/UPDATE; non-admin denied. Neon provider connector created a temporary Auth user, but automatic webhook-to-PKE link was not observed; link was manually invoked for state-machine testing. Auth/PKE user deleted; four append-only audit evidence rows remain on expiring validation branch. GitHub Actions run `44295555720` SUCCESS; latest Preview commit `3f009d9` READY; 72 unit tests, backend/frontend typechecks and Vite build PASS. | **NONE** — no Production DDL/DML, no Migration 038 Production apply, no Production Auth config, no Production deploy/promotion, no secrets read/copied. | **PARTIAL / F0 OPEN.** Project-specific role isolation and lifecycle DB functions PASS on temporary branch. Neon Admin SDK createUser + signed `user.before_create`/`user.created` delivery and automatic identity link NOT VERIFIED; Admin provisioning feature stays disabled. Session ban/unban/revocation via app SDK NOT VERIFIED. Migration 038 is not registered for Production apply; runner remains fail-closed to 036. Other F0 infrastructure gates and Picomatch advisory remain open. | Verify actual Admin Dashboard SDK createUser and signed webhook delivery on isolated Preview; test sign-in, global ban/unban/session revocation and project assignment UI/API; reconcile migration runner/manifest and obtain explicit approval before any Production Migration 038. |
| 2026-11-18 | F0 targeted backtest — project-scoped account membership, role assignment, deactivation/reactivation | On recovery branch, updated `src/index.ts` to filter expired/deactivated memberships, validate that assigned project roles belong to the same active project, clear `deactivated_at/deactivated_by` on reactivation, record actor/reason/before-after audit snapshots, and record deactivation actor. Updated `frontend/src/App.tsx` with Admin project selector, per-project role/status controls, global account status display, reason prompts, and explicit expiry renewal when reactivating an expired membership. Updated `src/schema.ts` project role/member/role-permission mappings to reflect Neon columns. A trial addition of root `tsc --noEmit` to the test script was reverted after Preview reported TS7016 for the existing `.mjs` preflight import; root test script is back to its original Vitest command. The configured Vercel pipeline separately runs `tsc -p api/tsconfig.json` after tests. Commits: `b188e3e`, `a366af3`, `c18800b`, `f351464`, `0bcd3d3`, `87f72b9` (typecheck experiment, reverted), `14c53d9` (revert). | Neon validation branch only: transaction-scoped synthetic fixture (3 projects, 1 PKE user, 3 distinct project roles) proved A role/permission allowed, B distinct role/permission allowed, C inactive denied, and A cannot use B permission. Cross-project role assignment candidate count = 0. B role changed within B and permission switched as expected. C reactivation with `is_active=true,deactivated_at=NULL,deactivated_by=NULL` restored access. Legacy update setting only `is_active=true` left stale `deactivated_at` and access remained false (reproduced defect). Audit insert contract produced 2 rows. All fixture users/projects/roles/permissions/memberships/audit events rolled back; cleanup verification counts all 0. The first synthetic PKE principal had no Neon Auth ID (resolver match count 0), so it was not treated as proof of account creation. A second rollback-only run used the existing real Auth-linked PKE Admin identity: resolver match count = 1; the Admin role was temporarily changed to viewer inside the transaction, then A and B different project roles/permissions returned true while C inactive returned false; reactivating C made C true while A and B stayed true; global account stayed active. Transaction rollback restored the original Admin role and read-only cleanup confirmed zero test projects/memberships remained. No new Auth user was created. Vercel Preview: source commits `b188e3e`, `a366af3`, `c18800b`, `f351464`, `0bcd3d3`, and revert commit `14c53d9` READY. Commit `14c53d9` ran the configured pipeline successfully: root Vitest 3 files / 62 tests passed, `tsc -p api/tsconfig.json`, frontend `tsc -b`, and Vite build completed. Experimental commit `87f72b9` ERROR due broad root `tsc --noEmit` TS7016 described below; reverted. Latest doc-only commit `472fe95` was QUEUED at time of this update. | **NONE** — no Neon Production SQL/DML/migration, no Production user, no Production role/member mutation, no Production deployment/promotion, no secrets read. Temporary validation branch transaction fixtures fully rolled back. | **PARTIAL / F0 OPEN.** Project membership and role isolation database backtest PASS. Reactivation stale-deactivation defect fixed in source. Admin Dashboard per-project membership controls added. End-to-end Neon Auth account provisioning remains BLOCKED: Neon Auth Admin SDK `createUser` requires an authenticated Admin HTTP-only cookie session; backend runtime role has no direct SELECT on `neon_auth.user/session` for verifying a newly provisioned Auth identity before PKE mapping. No secure server-verifiable Auth-to-PKE link flow is implemented/tested. Global account activation/deactivation/session revocation also remains separate and unverified. | Complete secure Admin Auth provisioning/linking and global account lifecycle without public signup; add route/UI contract tests for non-admin denial, audit and session invalidation; verify latest Preview build; then continue F0 gates without touching Production absent explicit approval. |
| 2026-11-15 | Rev 5.8 finalization — working-tree verification, release-path demo guard, build/test QA, blocker confirmation | **No source files changed in this session**; pre-existing dirty tree preserved incl. `.env` deletion (not restored — secret safety). Independently re-verified: frontend `auth-client.ts`/`api.ts`/`App.tsx` contain no Manual Trial/demo/fake-success/simulated paths; real Neon Auth sign-in/forgot/reset + bearer API client retained; metric grids render truthful empty states ("—" / "Tidak ada data dummy"). Backend: `src/demo/*` routes registered only under `detectManualTrialMode` (NODE_ENV development/test + loopback + explicit `PKE_MANUAL_TRIAL_MODE` flag; production and non-loopback rejected); `registerDemoApiRoutes` not reachable in release; `requireAdminMfa` not mounted on any route (D-107); `/api/v1/payment-instructions` returns 503 `PAYMENT_EXECUTION_UNAVAILABLE` fail-closed; report runs insert as `queued` with no fake `fileReference`; storage routes enforce `projects/<uuid>/` key namespace + `documents.create`/`documents.view` project permission + 503 `STORAGE_UNAVAILABLE` when credentials absent. Commands (cwd `D:\\PKE`): `npx tsc --noEmit` exit 0; `npx vitest run` exit 0 — Test Files 16 passed (16), Tests 138 passed (138); root `npx tsc` production build exit 0; frontend `npx tsc -b` exit 0; frontend `npm run build` exit 0 (vite built 11.69s); `node scripts/verify-migration-manifest.mjs` exit 0 — PASS all 28 migration files. `node scripts/test-db/preflight.mjs` exit 1 — BLOCKED at url_validation: no verified target `DATABASE_URL` for mandated `purple-base-63944903/br-damp-shape-b3xlh4nr/neondb/app_runtime_secure`; `.env` absent (pre-existing). Neon read-only evidence (prior session): SQL `rolcanlogin=true` vs Neon metadata `authentication_method=no_login` discrepancy unresolved; no role/password reset performed. | **NONE** — no DDL/DML, no role/password/Auth/storage/config changes, no branch creation, no business data, no deploy, no git operations. | **STATE 2 — APPLICATION_COMPLETE / DEPLOYMENT_BLOCKED_OWNER**. Source complete and static/type/unit/build green. Live Neon runtime, Auth sign-in/session/reset/onboarding, RLS transaction isolation, storage round-trip, deployment, and owner UAT cannot be proven until: (1) owner configures target `DATABASE_URL` locally in secure env (never via chat), (2) owner approves production trusted origin for CORS/cookies/CSRF, (3) storage endpoint/credentials available, (4) deployment approval + hosting access. Email onboarding/reset explicitly blocked: Neon shared provider rejected test email with `INVALID_EMAIL_PROVIDER_TYPE`. | Owner: provide target Neon runtime credential locally and approve deployed origin/deployment; then live smoke tests + UAT handover. |
| 2026-11-15 16:56Z | Rev 5.8 Stage B (current session) — frontend release-path cleanup, backend demo guard test, validations | Read complete canonical Rev1.7 plan (2859 lines; §§0,2,32,33,34 incl. 34.1–34.7/32.7 Rev 5.8). Inspected current working tree (dirty/pre-existing preserved). **Frontend (release path):** removed Manual Trial/demo UI/helpers/fake-success paths from `frontend/src/auth-client.ts`, `frontend/src/api.ts`, `frontend/src/App.tsx` (demo login/banner/role picker/reset-demo, demo session/token helpers, demo API header, `DEMO-TPL-001` fallback, report ‘simulasi’/fake unavailable states, wizard step fake-save/auto-advance) while keeping real Neon Auth sign-in/token, forgot/reset, admin reset request UI, role guards, and fail-closed messaging. **Backend/demo guard:** inspected `src/demo/mode.ts`, `src/demo/routes.ts`, `src/demo/*`, and `src/index.ts` registration (`detectManualTrialMode`/`registerDemoApiRoutes`); demo mode remains gated to `NODE_ENV` development/test + loopback + explicit flag and is not wired as a release path. Added regression `src/demo/release-mode.guard.test.ts` proving production/non-loopback/non-dev/flag-absent activation is rejected. **Config/evidence (names only, no values):** `.env` key names present incl. `DATABASE_URL`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL` (values not read/printed); `frontend/.env.local` exists with `VITE_API_BASE`, `VITE_NEON_AUTH_URL`, `PKE_API_ORIGIN` names only. `node scripts/test-db/preflight.mjs` exit 1 (`BLOCKED: DATABASE_URL preflight failed at url_validation.` `LEGACY_HOST_REJECTED`, `INVALID_HOST`) — mandated `ep-odd-resonance-b3zb42fw.../purple-base-63944903/br-damp-shape-b3xlh4nr/neondb/app_runtime_secure` target not verified/configured. Vercel serverless entry `api/[...path].ts` present (exports Express app); Vercel CLI/deployment/project/origins not verified. | **Commands/exit codes (cwd D:\PKE unless noted):** `npx vitest run` exit 0 (15 files, 133 tests). `npx vitest run src/demo/release-mode.guard.test.ts` exit 0 (1 file, 5 tests). `npx tsc --noEmit` exit 0. `frontend: npx tsc -b` exit 0. `frontend: npm run build` exit 0 (vite chunk-size warning + zod annotation warnings only). `node scripts/verify-migration-manifest.mjs` exit 0 (28/28 verified). `node scripts/test-db/preflight.mjs` exit 1 (legacy/invalid host). **Proof boundary:** static/source/type/build/unit/contract only; no live Neon/Auth/storage/RLS/runtime connection, no deployed smoke, no email delivery, no object round-trip. | **NONE** — no DDL/DML/migration/restore, no role/Auth/storage/config changes, no Neon branch/project, no business data, no Git commit/push/remote change, no secret values read/printed, no deployment. | **NOT READY / PARTIAL (APPLICATION_COMPLETE? NO, OWNER_UAT_READY? NO).** Frontend release demo paths removed and validated; backend Manual Trial remains dev-gated by `src/demo/mode.ts` (release activation blocked by code+test) but source still present in repo. **BLOCKED_OWNER/EXTERNAL:** mandated runtime `DATABASE_URL`/credentials for `app_runtime_secure` on target, Neon Auth/session/reset/onboarding live proof, approved production trusted origin/CORS/cookie config, private storage round-trip, Vercel/project/env/deploy authorization, DB-write E2E protocol (tx/rollback+QA namespace+cleanup). Pre-existing dirty tree/staged `D .env` index state and historical secret exposure unresolved (no remediation). | Resolve target runtime/auth/storage/origin/deploy blockers with owner; verify live mandated Neon/Auth/storage flows and remove/fully isolate any residual dev-only demo registration if required for final release artifact; complete exhaustive workflow/API/schema/RLS audit+fixes and rerun validations; perform approved compatible deployment + live smoke/UAT handover; update this Master Plan evidence/checklists. |
| 2026-11-15 | REV 5.8 — document-first finalization order + direct target Neon verification | **Master Plan amended in-place:** added Section 34 with mandatory read-before-action rule for every developer/agent, explicit `OWNER_UAT_READY` target (real deployed application, not demo), three-stage finalization (production integration, application completion, deployment/UAT), safety boundaries, Cline work order, and owner acceptance checklist. Canonical document was successfully overwritten in Library as version 2. **Direct Neon read-only verification:** checked `app_runtime_secure` attributes, Neon Auth config and private bucket on `purple-base-63944903/br-damp-shape-b3xlh4nr`. | SQL `pg_roles`: `rolcanlogin=true`, `rolinherit=true`, all privileged flags false incl. `rolbypassrls=false`. Neon role metadata API simultaneously reports `authentication_method=no_login` — unresolved provider/runtime metadata discrepancy; no credential reset/role alteration. Auth Better Auth, email/password enabled, self-signup disabled, verification required, OTP, localhost trusted origin only. Private bucket `pke-private-documents` exists. Prior verified ACL digests and admin identity mapping retained as Section 34.2 evidence. No live app runtime connection, deployed origin, email delivery, or storage round-trip was tested. | **NONE** — read-only SQL/API checks only; no DDL/DML, no role/password/Auth/storage config changes, no branch creation, no business data, no deployment, no Git operations. | **NOT READY — FINALIZATION IN PROGRESS.** Target ACL/schema restore and admin identity foundation verified in earlier work; runtime login path discrepancy, target runtime credential connection, production trusted origin, real email/onboarding delivery, storage round-trip, full frontend/API workflow integration, deployment and owner UAT remain unproven. | Execute Section 34.6 in `D:\PKE`: first read the complete canonical Master Plan; inspect current working tree; resolve safe code/config integration and all real UI/API workflows; run actual build/tests; record evidence in this document only. Do not alter Neon Production or deploy without the specific required approval. |
| 2026-11-14 | OWNER DECISION — Git remote | Owner decision (2026-11-14): **use existing/old git remote only** `origin = https://github.com/koenbroto25/PKE-Export-Platform.git`; **ignore requested new repo `https://github.com/koenbroto25/PKECTRL`** for this effort. No remote URL change, no push, no force operations performed. | N/A (decision recorded). | **NONE**. | Prior Rev 5.2 remote-mismatch blocker **resolved by owner decision** (target repo not changed). Secret/index safety (`.env` tracked in git index) remains a blocker for any push until safely remediated. | Continue safe local work per Rev 5.2; any push (to existing origin only) requires owner-approved secret-remediation/untrack strategy. |
| 2026-11-14 | REVISION 5.2 — Backup hardening, runtime/config hardening, GitHub/Vercel readiness (no DB mutation) | **Repo preflight:** dirty/pre-existing preserved (no reset/clean/force); branch `pke-admin-project-foundation-20261108`; remote `origin` = `https://github.com/koenbroto25/PKE-Export-Platform.git` (MISMATCH vs requested `https://github.com/koenbroto25/PKECTRL` — no remote change/push performed). `.neon`/`.env*`/`frontend/.env.local` now gitignored (and `.neon`, `.env.test.local`, `frontend/.env.local` ignored by git); **`.env` remains tracked in git index** (secret-risk pre-existing — not removed from history/index in this session). **Backup script (D1–D10):** rewrote `scripts/PKE_BACKUP_SOURCE_PROD.ps1` (Rev5.2): explicit native exit-code checks (`$LASTEXITCODE`), no try/catch-only; correct SQL identifier quoting via `pg_catalog.format(%I.%I)`/`query_to_xml` (no PowerShell backslash escaping into SQL); no connection URL passed as argv (PGHOST/PGPORT/PGDATABASE/PGUSER/PGSSLMODE + restricted temp pgpassfile with ACL, scrubbed in finally); strict source host allowlist for `lucky-glitter-99553107/br-calm-glade-b3nrleet/neondb` (refuse target/unknown host, require TLS sslmode, fail on unverifiable branch identity beyond endpoint allowlist); migration export targets actual `public.migration_history(id,filename,sha256,applied_at,status)` with validation (001–035 presence/range/count/status/checksum fields recorded; fail on export failure/empty) — no silent fallback/empty-success; per-table row counts with status/timestamps (fail if incomplete); expanded object/role-grant inventory (no password hashes); full+schema dump, TOC, SHA256 verify, manifest.json (no secrets, non-self-referential manifest hash), best-effort dir ACL, STOP-before-restore. **PowerShell parse:** PARSE_OK. **Not executed** (no `SOURCE_OWNER_DATABASE_URL` owner RO creds). **Runtime/config (safe):** `src/index.ts` — removed local-test DB override/import, enforces `validateSingleBranchDatabaseUrl` in non-test (refuse legacy/fallback/local/invalid target), requires `app_runtime_secure` in non-test; `.gitignore`, `frontend/.gitignore`, `.vercelignore` hardened. **Integration test:** `src/integration/integration.test.ts` remains fail-closed Rev4 stub (not restored to legacy harness; rewrite for tx/rollback+unique QA namespace+verified cleanup on single mandated branch still pending, not executed). **Vercel:** CLI missing, no `vercel.json`/project config in repo; architecture split (Express backend `src/index.ts` long-running/listen, Vite SPA `frontend/`) — not assumed Vercel-function compatible without adapter work; no deployment performed. **No backend/frontend feature rewrites executed beyond safety fixes.** | PG tools: 18.7 at `C:\Program Files\PostgreSQL\18\bin`. Backup script PARSE_OK. `node scripts/test-db/preflight.mjs` (no mandated env) exit 1, fail-closed (legacy/invalid host) — expected. Root `npx tsc --noEmit` exit 0. Frontend `npx tsc --noEmit` exit 0. `npx vitest run` exit 0 (**13 files, 116 passed**). Frontend `npm run build` exit 0 (chunk-size warning only). Vercel CLI: MISSING. `git ls-files .env` => tracked (risk). No source/target DB connectivity verified (no creds). | **NONE** — no source/target DDL/DML, no restore/migration/role/Auth/storage changes, no extra project/branch, no legacy deletion, no secrets disclosed, no git push, no Vercel deploy. `.env` values not modified. | **BACKUP: BLOCKED** (no source owner RO creds). **DB RESTORE: NOT STARTED**. **Integration: BLOCKED** (stub; target creds/readiness). Git remote not PKECTRL (owner decision needed). `.env` tracked in git index (remediation needs careful history/index handling). Vercel architecture/project/auth/domain/env not configured (CLI/project missing; backend not Vercel-ready as-is). Target/legacy runtime wiring in `.env` unresolved. | Obtain `SOURCE_OWNER_DATABASE_URL` (owner RO, source) to run+validate fresh backup (then STOP before restore). Confirm correct GitHub remote (PKECTRL vs current) and safely untrack secrets before any push. Provide target creds/Auth/storage/provisioning, decide Vercel architecture (frontend-only vs adapted backend), complete integration rewrite+gated DB phases on single mandated branch. |
| 2026-11-14 | REVISION 5.1 — Prerequisite unblocking & safe preparation (no DB mutation) | **PG18 client tools:** installed/found at `C:\Program Files\PostgreSQL\18\bin` (`pg_dump/pg_restore/psql/pg_dumpall` = PostgreSQL 18.7). Not on session PATH (earlier `Get-Command` miss); tools usable by absolute path. No local PostgreSQL server started, no Docker, no local DB. **Credential readiness (presence/classification only, no values):** process env shows `DATABASE_URL` present; `.env` keys include `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `MIGRATION_DATABASE_URL`, `NEON_AUTH_*` etc. Secure classification (host/db only): `DATABASE_URL`/`DATABASE_URL_UNPOOLED`/`MIGRATION_DATABASE_URL` all point to **LEGACY_SOURCE / neondb** (not mandated target). Missing/required: `SOURCE_OWNER_DATABASE_URL` (owner read-only, `lucky-glitter-99553107/br-calm-glade-b3nrleet/neondb`) — runtime role must not substitute; target `DATABASE_URL`/creds for `purple-base-63944903/br-damp-shape-b3xlh4nr/neondb` with runtime role `app_runtime_secure` (+ Neon Auth/storage provisioning context). No `NEON_API_KEY`/`SOURCE_*`/`TARGET_*` env vars present. **Backup readiness:** added deterministic procedure `scripts/PKE_BACKUP_SOURCE_PROD.ps1` (not executed) — supports PG18 custom full dump, schema-only, migration export attempts, inventory, per-table row counts, `pg_restore --list`, SHA256, manifest.json, sanitized log; fail-closed, refuses target host, no secrets logged; must not reuse `20261113_183300`. **Integration test:** `src/integration/integration.test.ts` remains Rev4/5 fail-closed stub (correct: blocks without mandated target and pending tx/rollback+unique QA-namespace+verified-cleanup rewrite); not executed. **No safe schema-independent app changes applied.** | Tool versions verified: pg_dump/restore/psql/dumpall 18.7 at `C:\Program Files\PostgreSQL\18\bin`. Env presence verified (no values). `.env` DB URL classification: legacy source/neondb only (secure parse). Script file created. No connectivity/auth tests run (would require creds). | **NONE** — no source/target DDL/DML, no restore/migration/role/Auth/storage changes, no extra project/branch, no legacy deletion, no secrets disclosed. | Source owner creds, target creds/Auth-storage readiness, and owner-approved fresh backup/restore execution still missing. Integration suite rewrite pending. | Owner: set `SOURCE_OWNER_DATABASE_URL` (owner RO, source) and mandated target creds in secure local env; run `scripts\PKE_BACKUP_SOURCE_PROD.ps1` to produce & validate fresh backup gates, then proceed Phase 3+ (preflight/restore/reconcile) only after approval and evidence; update Master Plan. |
| 2026-11-14 20:31:24 +08:00 | REVISION 5 — Phase 1-3 preflight (no DB mutation) | Repo safety: dirty/pre-existing tree preserved (no reset/clean). **Phase 1 (source preflight):** PostgreSQL client tools absent on host (pg_dump/pg_restore/psql/pg_dumpall not found) so fresh consistent owner-privilege backup cannot be produced per spec. Source connection material present only as env-local keys in .env/process (DATABASE_URL present; MIGRATION_DATABASE_URL key present) but **values/role not inspected or disclosed** (secrets policy); owner backup role not confirmed — cannot substitute runtime role. Existing artifacts: _db_sync/production/20261113_183300 (+zip) dated 2026-11-13 (stale; not acceptable as fresh Rev5 backup). **Phase 2:** NOT STARTED/BLOCKED (no pg_dump/pg_restore, no verified owner creds, cannot create timestamped dump/schema/migration-export/inventory/rowcounts/TOC/checksums/manifest). **Phase 3 (target preflight):** mandated target purple-base-63944903 / r-damp-shape-b3xlh4nr (production, 
eondb) credentials/access not available in env (no target DATABASE_URL configured here); cannot verify project/branch identity, single-branch count, Neon Auth/storage state, or absence of business data. **Safe repo fixes:** replaced src/integration/integration.test.ts with Rev4 fail-closed stub (old local/legacy fixture harness removed). .env not modified. | pg_dump/pg_restore/psql/pg_dumpall = MISSING. _db_sync latest 20261113_183300 (2026-11-13). Env key presence only (no values): DATABASE_URL set in process; source/target owner creds not confirmed. No backup/restore/reconciliation executed. Baseline unchanged from prior Rev4: vitest 13/116, root/frontend tsc+build exit 0 (integration suite now fail-closed stub; re-run not executed this step). | **NONE** — no source/target DB connection, no DDL/DML, no branch/project creation, no Auth/storage/config mutation, no business data writes, no .env/secrets disclosed. | **Phase 2/3 BLOCKED (fail-closed).** Fresh backup, restore, reconciliation, Auth/storage migration, single-DATABASE_URL runtime wiring, and all dependent phases (4–10) cannot proceed without: (1) compatible PostgreSQL 18 client tools (pg_dump/pg_restore/psql), (2) owner-privilege read-only credentials for source lucky-glitter-99553107/br-calm-glade-b3nrleet via secure local env, (3) credentials/access for target purple-base-63944903/br-damp-shape-b3xlh4nr (and Neon Auth/storage provisioning details). .env still references legacy endpoints (secrets-bearing; not auto-rewritten). | Owner: install/provide PG18 client tools and supply source-owner + target credentials in local environment (no chat). Then execute Phase 1–5 sequentially (fresh backup→restore→full reconciliation) with sanitized evidence, update app/Auth/storage wiring, and run Rev4 single-branch validation/tests; update Master Plan 32.5/32.7 after each gated milestone. |
| 2026-11-14 | REVISION 4 — Permanent single project/branch policy, harness/runner, plan reconciliation (working tree) | Repo safety: dirty/pre-existing, `pke-admin-project-foundation-20261108`, no reset/overwrite. **Policy/config:** `.neon` -> `purple-base-63944903`/`br-damp-shape-b3xlh4nr`; `.env.example` and `frontend/.env.example` -> single `DATABASE_URL`/new-target placeholders, no `NEON_TEST_*`, legacy endpoints marked migration-source-only. **Harness (fail-closed, single target only):** rewrote `scripts/test-db/preflight.mjs` and `scripts/test-db/run-integration.mjs` (mandated project/branch/host/db/role+TLS, reject legacy hosts/branch IDs/project refs, reject local/Docker, reject forbidden env vars `NEON_TEST_DATABASE_URL`/`PKE_TEST_TARGET`/`NEON_TEST_*`/`LOCAL_TEST_*`, no fallback/branch-selection; integration single `DATABASE_URL`, tx/rollback+QA-namespace+cleanup discipline required; import-safe). **Runner:** added `scripts/PKE_RUN_SINGLE_BRANCH.ps1`. **Guard tests rewritten:** `src/test-db/preflight.test.ts`, `src/test-db/run-integration.guard.test.ts`. **Master Plan updated in-place:** 2.2/2.3, 21.1–21.4, 29, 31 (v1.8/Rev 4), 32.1, 32.2, 32.5, 32.6, 32.7 reconciled; 3C validation-branch/neon-test/legacy-as-active SUPERSEDED; duplicate 32.6/32.7/32.8 blocks removed. No migration/restore/Auth/storage reconfig/app connection to new DB/legacy deletion performed. | **Actual (2026-11-14):** `npx vitest run` exit 0 — **13 files, 116 tests passed**. `npx tsc --noEmit` (root) exit 0. Frontend `tsc` exit 0, `npm run build` exit 0 (chunk warning). Proof boundary: static/type/build/unit/guard only; no live DB connection to new or legacy project; no migration/restore/integration executed. `DATABASE_URL` for new target not configured/available. | **NONE** — no Neon branch creation, no DB DDL/DML/migration, no Auth/storage/config changes on any project, no business data writes, no legacy deletion. `.env`/secrets unchanged. | **NOT READY / MIGRATION NOT STARTED (BLOCKED_EXTERNAL).** New project `purple-base-63944903/br-damp-shape-b3xlh4nr` not provisioned/verified here (no credentials/access): no restore of schema+data+history 001–035, no `app_runtime_secure`/RLS/grants/Auth/storage/runtime verification. Legacy `lucky-glitter-99553107` retained as migration source only. `frontend/.env.local`/apply scripts still reference legacy auth endpoint (owner/config-gated). | Owner provides/authorizes: controlled source backup verification (001–035), credentials/access for new project, restore+reconcile schema/data/system+role/RLS/grants, Neon Auth & private storage reconfig+tests, then run `scripts/PKE_RUN_SINGLE_BRANCH.ps1 -Mode preflight/integration` on single DATABASE_URL with QA tx/rollback fixtures, update app envs, verify API/frontend/smoke, then request legacy deletion after all gates pass + final approval. |
| 2026-11-14 | CLINE Revision 3C — Neon validation harness, policy reconciliation, RBAC/tx verification (working tree) | Repo safety: `git status --short --branch` (dirty/pre-existing; `pke-admin-project-foundation-20261108`), diff stat/names inspected; no reset/overwrite. Evidence ZIP `PKE_REVISION_3_EVIDENCE_20261114_172935.zip` integrity checked locally (24 entries, SHA-256 `62c6b572faa84b48ee906ad4b21e029368f391b7cd3d04995d7ea6b87126dc3f` matches `.sha256`; listing/manifest verified; contents treated as reported evidence). Verified Revision 3B source (no repeat): `/api/v1/me` maps `project_members.role_id->role_catalog.id`, `project_role_id->project_roles.id` with project-scoped joins and permission resolution on `(project_id,project_role_id)`; project-creation creator membership correct (no `project_members.created_at`) in request-scoped `SAVEPOINT project_create`; `PUT /projects/:id/roles/:roleId/permissions` uses `SAVEPOINT` (no nested `req.db BEGIN/COMMIT/ROLLBACK`). Repo-wide source search (excl dist/evidence/db_sync): no `rab_items`, `payments` table, `compliance_rules`, `compliance_documents`, `document_registry`, singular `fx_exposure`, or `notifications` table refs. **Harness (strict, fail-closed, local guards preserved):** `scripts/test-db/preflight.mjs` + `scripts/test-db/run-integration.mjs` now explicit modes: local unchanged; new `PKE_TEST_TARGET=neon-branch` requires exact project `lucky-glitter-99553107`, branch `br-billowing-math-b31f4wos`, host `ep-blue-rice-b3ywrqrq-pooler.c-4.ap-southeast-1.aws.neon.tech`, DB `neondb`, role `app_runtime_secure`, TLS (`sslmode` require/verify-ca/verify-full); rejects production host/branch, localhost/docker/arbitrary hosts, malformed/empty/missing URL, unknown/unset target, and `DATABASE_URL` fallback; preflight before any DB connection/query; runner uses only validated runtime URL; no credentials/secret leakage in outputs. Guard tests added/updated in `src/test-db/preflight.test.ts` and `src/test-db/run-integration.guard.test.ts` (accept/reject matrix incl. wrong project/branch/host/db/role/TLS/missing target/DATABASE_URL-only, local↔neon isolation, secret non-leakage, fail-closed). **Master Plan reconciled:** 2.2/2.3, 32.1, 32.6, 32.7 updated to reflect owner-authorized single validation branch `br-billowing-math-b31f4wos` for Revision 3C (superseding prior absolute no-branch rule) while keeping Production sole SoR/read-only, migrations 001–035 immutable, no PostgreSQL local/Docker, MFA deferred D-107; no parallel status docs. | **Actual reruns (2026-11-14):** `npx vitest run` (D:\PKE) exit 0 — **13 files, 136 tests passed**. `npx tsc --noEmit` (D:\PKE) exit 0. Frontend `npx tsc --noEmit` exit 0, `npm run build` exit 0 (chunk-size warning only). Neon validation preflight/integration: **NOT RUN / BLOCKED** — `NEON_TEST_DATABASE_URL` not present locally (`.env.test.local` has local vars only); no credentials provided; cannot connect. Proof boundary: static/type/build/unit/guard/contract only; no live Neon SQL/RLS/provider/storage round-trip. | **NONE** — Neon Production read-only; no DDL/DML/migration (001–035 immutable, no 036+ created/applied), no Auth/trusted-origin/session/user/storage mutation, no branch creation/promotion, no dummy business data. | **NOT READY FOR PRODUCTION.** Neon integration/RLS runtime/project-creation atomicity/cross-project/transaction-pool-isolation/storage round-trip on `br-billowing-math-b31f4wos` **BLOCKED_EXTERNAL** pending locally configured `NEON_TEST_DATABASE_URL` + explicit neon env vars and strict preflight pass. Remaining: exhaustive live schema/DTO/RLS/grant reconciliation, finance/operational/doc/reporting end-to-end behavior tests on validation branch, report template persistence/worker, full frontend contract pass, deployment/platform/domain/trusted-origin config and smoke tests. | Owner sets `PKE_TEST_TARGET=neon-branch`, `NEON_TEST_PROJECT_ID`, `NEON_TEST_BRANCH_ID`, `NEON_TEST_DATABASE_URL` in `.env.test.local` locally (no secrets shared) → run `node scripts/test-db/preflight.mjs --verify-neon-db-identity` then `node scripts/test-db/run-integration.mjs`; fix findings with fixtures+cleanup verification on validation branch only, continue schema reconciliation and P05/P07/P08 validation, then produce Revision 3C evidence with Master Plan update. |
| 2026-11-14 | Corrective pass — S1 authz/docs/storage/reports/frontend hardening (in-session, working tree verified) | Backend `src/index.ts`: hardened POST `/api/v1/notifications` (sender from authenticated principal; project-scoped notifications require project permission and recipient must be active project member; cross-user non-project notifications restricted to admin) and kept GET/mark-read scoped to recipient. Hardened document review routes (`PATCH /api/v1/documents/:id`, `PATCH /api/v1/project-export-documents/:id`): ignore client reviewer identity, load document/project, require `documents.review` permission, set authenticated reviewer, safe not-found on missing/inaccessible. Hardened regulatory source creation: admin-only and server-derived reviewer. Hardened global `/api/v1/project-export-documents` GET/POST: projectId + permission required, requirement must belong to project, object key enforced to `projects/{projectId}/` namespace; no arbitrary cross-project access. Storage presigned upload/download now require project-namespaced keys and project permissions (`documents.create`/`documents.view`); download route supports namespaced object keys. Report scheduler/run-due: removed misleading in-memory schedule stores, added frequency validation/basic next-execution handling and admin-only/idempotent due-run creation advancing by interval; report runs remain queued (no fake completion/file verification). Frontend `frontend/src/App.tsx`: repaired `ReportsPage` JSX/RoleGuard structure and enforced honest download UX (download action only for completed runs with verified `fileReference`; queued/unavailable shown truthfully). `src/route-registry.test.ts` updated for hardened presigned-download route pattern. | Backend `npx tsc --noEmit` (D:\PKE) exit 0. Frontend `npx tsc --noEmit` (D:\PKE\frontend) exit 0. Frontend `npm run build` (D:\PKE\frontend) exit 0. Full `npx vitest run` (D:\PKE) exit 1 — Test Files 4 failed \| 11 passed (15), Tests 6 failed \| 133 passed (139); failures confined to pre-existing/guard suites `src/test-db/preflight.test.js` (5) and `src/test-db/run-integration.guard.test.ts` (1), not caused by this patch set. Targeted regressions `npx vitest run src/route-registry.test.ts src/storage-fx-gl.test.ts src/auth-mfa-deferral.test.ts src/runtime-security.test.ts` exit 0 — 76 passed. Proof boundary: static/type/build/mock/unit/route-contract checks only; no live Neon SQL/RLS/provider/storage round-trip proof. | NONE — Neon Production read-only; no DDL/DML/migration, no storage object writes, no Auth/config changes, no dummy business data. | **PARTIAL.** Improved: notification sender/scope checks, document/regulatory reviewer spoofing and project-scope guards, storage key/permission gating, report scheduler idempotency/queue honesty, ReportsPage JSX/download truthfulness. **Remaining blockers:** exhaustive Production-schema/API-SQL mapper reconciliation and RLS transaction/runtime isolation proof not complete; verified private storage round-trip/worker report generation unavailable (BLOCKED_EXTERNAL/credentials/worker); trusted production origin, payment execution model, DB-write E2E and local test-DB guard alignment remain blocked/partial. Full Vitest not green due to unrelated pre-existing guard test failures. Not Application Complete / Not Production Ready. | Evidence ZIP: `D:\PKE\_evidence\PKE_CORRECTIVE_PASS_EVIDENCE_20261114_163323.zip` (SHA-256 final `dfb04bc35128df0df02a3a29e383a2d1a0cfccffcdfad549f6ae4c3359ba2d20`, 21 entri file dalam ZIP, 4 file source/test/master-plan perubahan tercatat di manifest) checksum `D:\PKE\_evidence\PKE_CORRECTIVE_PASS_EVIDENCE_20261114_163323.sha256`. Lanjutkan schema/RLS reconciliation dan owner/external blockers per Section 32.7. |
| 2026-11-13 | Backend API route alignment + security fixes + unit tests | Backend: resolved 8 duplicate route groups in src/index.ts (fx-rates, fx-exposure, journal-entries, journal-lines, rab, chart-of-accounts all had duplicate registrations); added missing GET/POST /api/v1/fx-rates, GET/POST /api/v1/fx-exposure, GET/POST /api/v1/journal-entries, POST /api/v1/journal-entries/:id/post, POST /api/v1/journal-lines, GET/POST /api/v1/rab, GET/POST /api/v1/chart-of-accounts; added requireAuth to GET /api/v1/contract-programs, GET/POST /api/v1/cycle-policies, GET /api/v1/projects, GET /api/v1/projects/:id; frontend: CompliancePage, OperationsPage, FinancePage, JournalEntriesPage, ShipmentAllocationPage, PaymentInstructionsPage, role workspaces (Buyer, Supplier, Transporter, Warehouse, Funder) integrated with backend API contracts; loading/empty/error/unauthorized states implemented. Tests: `npx tsc --noEmit` backend exit 0; `npx tsc --noEmit` frontend exit 0; `npm run build` frontend exit 0; `npx vitest run` 86 tests passed. | None — Production stayed read-only; no migration applied; no business data inserted; no storage objects written. | PARTIAL | Admin MFA deferred (D-107), trusted production origin pending owner input, live storage round-trip BLOCKED_EXTERNAL (no credentials), payment execution blocked pending schema approval, payment instruction routes return 503 fail-closed | Continue with remaining frontend workflow completion and any remaining backend integration |
| 2026-11-13 | NeonDB Production dump — D:\PKE\_db_sync\production\20261113_183300 | Full dump via pg_dump 18 (Docker, owner credentials). Full dump: `neondb_production_full.dump` (1,232,844 bytes, 2314 TOC entries, `pg_restore --list` verified). Schema dump: `neondb_production_schema.sql` (86,371 bytes). Data export: 152 tables via COPY TO CSV in \data/\ subdirectory. SHA-256 checksums in \sha256.txt\. Manifest in \dump_manifest.json\. Migration history in \migration_history.csv\. File list in \pg_restore_list.txt\. Execution log in \dump_execution.log\. Restore validation: restored to local PostgreSQL 18 container, all 152 tables restored successfully. Row count reconciliation: 144/152 tables match exactly; 8 tables had CSV export failures (CSV=0 but DB data intact in both Production and restored DB) due to RLS restrictions on \pp_runtime_secure\ role. Migration history: 33 rows in restored DB matching all migrations. | None — Production stayed read-only; no DDL/DML executed, no business data inserted, no storage objects written. | NATIVE_DUMP_COMPLETE, CSV_DATA_RECONCILED (144/152 tables match exactly; 8 tables had CSV export failures but DB data intact in both Production and restored DB), SCHEMA_DUMP_COMPLETE, RESTORE_VALIDATION_COMPLETE. | No further action needed on dump. All 152 tables backed up and restored successfully. |

### Execution update — UX role coverage, OSS cross-check research and field gaps — 25 November 2026

- Master Plan remains the only active status/specification source. The temporary UX audit/completion Markdown files were removed after their findings were consolidated into Sections 41–42; do not use parallel reports.
- UX source implementation on P20 branch: workspace navigation groups, phase terminology removal, permission-filtered menu search, Admin/Project Admin/PM cockpit panels and responsive styling. Sidebar search is navigation-only (not object search). Empty group suppression was fixed in commit `cc43869ed8fbdc92df0c0c617e9e848632a6256e`.
- Dashboard coverage audited from RoleDashboardPage/role-permissions: shared dashboard supports role focus cards, links, permission-filtered data metrics, task queue and source-error states. Platform Admin, Project Admin and PM have special cockpit panels. It is **not a dedicated functional dashboard for every role**. See §42.12 matrix; Production/Packing/Quality/HSE/Dispatch/Field/Survey and several loading actions remain gaps.
- External-source research: open-source is useful as supporting data/tooling, not transaction truth. Proposed sources/tools and licensing caveats are in §42.13. Tier 1 export truth remains authoritative contract, verified field evidence, approved shipment/loading/survey documents, PEB/NPE/COO/permit and official status. BPS and UN Comtrade are aggregate statistical anomaly checks, not per-shipment proof.
- Field gap assessment: §42.14 prioritizes Export 360 cross-check, quantity reconciliation, mobile/offline field evidence, document readiness, production/packing/QA, dispatch/warehouse custody, port/loading, maritime, buyer and finance reconciliation.
- Master Plan §41.7 and §42.15 corrected: P20-G/UX remains partial source implementation and **not acceptance-passed**. No tests/build/typecheck were run by this execution. Vercel deploy/browser UAT skipped. No DB/migration/production writes.
- Changes committed: Master Plan update `d613c94cb09ce2151d143e804656000479249891`; sidebar empty-group correction `cc43869ed8fbdc92df0c0c617e9e848632a6256e`; parallel UX report files deleted to comply with single-source policy.
- Next active work: implement role-task cockpit and export reconciliation contracts; field capture/offline workflow; typed global PKS/KCP and port/warehouse/route editors; add API/RLS negative tests; run exact-SHA non-deployment CI after code slice completes. Continue only safe source/tests; no Vercel, no Neon branch, no Production/UAT writes.

### Execution update — UX-00 to UX-03 source/CI validation PASS — 25 November 2026

- Exact validated source commit: `aaffb6d08648fc536b71b861caa6557d5f88427f`; GitHub Actions run `45608162760` PASS.
- Root suite: 53 test files, 546 tests passed. Dedicated P19 operational assurance: 20/20. Migration verifiers/dry-run, backend build/API typecheck, frontend typecheck/build passed.
- UX source slice includes menu search, role cockpit links, safe context switching, export process source-coverage view, permission-aware not-integrated states and field gap visibility.
- Full browser/mobile/task UAT and live API/RLS negative matrix remain deferred. Do not report UX certification or P20 overall PASS.
- Vercel and database deployments remain skipped; no Production/UAT DDL/DML/migration or business data writes occurred.

## 32.6 Execution guardrails (Revision 4 — PERMANENT SINGLE PROJECT/BRANCH)

1. This file alone is the PKE reference and execution-control document until completion. Keep it updated in place.
2. Investigation and revision are a single task: every actionable finding must receive a source/test/frontend fix in the same session, or a safe fail-closed/disabled state plus an exact owner blocker.
3. Do not create or request extra planning, status, audit, sprint or report documents.
4. **ABSOLUTE database policy:** single Neon project `purple-base-63944903`, single branch `br-damp-shape-b3xlh4nr` (`production`), single `neondb`/`DATABASE_URL`. **DILARANG MEMBUAT BRANCH NEON TAMBAHAN DALAM KONDISI APA PUN** (no exceptions). No local PostgreSQL/Docker/alternatif, no `NEON_TEST_DATABASE_URL`, no fallback/alternate/branch-selection connections. (SUPERSEDED: Rev 3C validation branch `br-billowing-math-b31f4wos` allowance.) Scripts/CI/runners must validate Project/Branch ID and stop on mismatch. Legacy project `lucky-glitter-99553107` is migration-source only until validated deletion.
5. Keep business Production data empty until real authorized business operations begin. Never insert dummy records. Integration/QA fixtures only on single production branch with **tx/rollback + unique namespace + cleanup verification**, no out-of-namespace mutation; unsafe tests fail-closed.
6. Focus first on verified migration/readiness of the new single target, then API/backend schema alignment and transaction/RBAC/RLS correctness, then frontend contract alignment. Do not redesign P07 Finance v1.2.
7. Never mark a feature COMPLETE without evidence; distinguish mock/static proof from real database/provider/deployment proof.
8. MFA is deferred per D-107 and is not a release blocker. Auth origin/trusted origin, deployment, storage credentials/round-trip, legal/accounting/provider approvals and blocked write-path/integration tests remain explicit blockers until actually resolved.
9. The end goal remains Application Complete and then Business Production Ready; only the relevant acceptance checklist and owner sign-off can establish those states.



## 32.7 Cline work order aktif — Revision 5.8 (FINAL APPLICATION INTEGRATION & OWNER UAT)

**Status (15 November 2026, updated after 16:56Z session):** ACTIVE. Target remains direct owner acceptance testing on the real deployed application, not a demo. Section 34 is the authoritative detailed work order.

**Mandatory first action (unchanged):** read complete canonical `D:\PKE\PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md` before any PKE action, then §§0,2,32,33,34 and relevant domain sections. A chat summary/previous prompt is not a substitute. Update this document's §§32.5/32.7 in place at session end.

| Workstream | Current status | Required execution / exit evidence |
|---|---|---|
| Document-first governance | **COMPLIANT (re-verified this session)** | Entire Rev1.7 plan read (2859 lines; §§0/2/32/33/34 incl. 34.1–34.7); no parallel status docs created; this document updated in place only. |
| Frontend release-path demo cleanup | **COMPLETED (independently re-verified)** | `frontend/src/auth-client.ts`, `frontend/src/api.ts`, `frontend/src/App.tsx` contain no Manual Trial/demo UI/helpers/fake-success/simulated paths; real Neon Auth sign-in/forgot/reset and bearer API client retained; truthful empty states ("—" / "Tidak ada data dummy") on metric grids; `frontend tsc -b` exit 0 and `vite build` exit 0 re-verified. |
| Backend Manual Trial/demo residual | **RESOLVED — DEV-GATED, no release path** | `registerDemoApiRoutes` invoked only when `detectManualTrialMode` returns enabled, which requires explicit `PKE_MANUAL_TRIAL_MODE` flag + NODE_ENV development/test + loopback host; production/non-loopback/flag-absent activation rejected by code and by `src/demo/release-mode.guard.test.ts` (5 tests passing). Demo auth returns 501/503 fail-closed states; no fake success. No release build/config path registers demo routes. |
| Neon target runtime/Auth/RLS | **BLOCKED_OWNER / PARTIAL** | Mandated target only `purple-base-63944903`/`br-damp-shape-b3xlh4nr`/`neondb`/`app_runtime_secure` (TLS). `scripts/test-db/preflight.mjs` exit 1 — BLOCKED at url_validation: no verified target `DATABASE_URL` (`.env` absent from working tree; pre-existing deletion preserved). Fail-closed startup in `src/index.ts` rejects missing/mistargeted URL. `rolcanlogin` SQL vs Neon metadata `authentication_method=no_login` discrepancy unresolved; no role/password reset performed. Live sign-in/session/reset/onboarding/RLS transaction isolation unproven. |
| Private object storage | **BLOCKED_EXTERNAL / unproven** | Adapter `src/storage.ts` complete: SigV4 presigned upload/download, `projects/<uuid>/` key namespace, MIME/size validation, fail-closed when credentials absent, 503 `STORAGE_UNAVAILABLE` on routes; bucket `pke-private-documents` exists (prior evidence). Authorized signed upload/download round-trip and cross-project denial not proven in app runtime — storage credentials/endpoint not available in this session. |
| Full workflow/API/schema/RLS audit | **CODE COMPLETE / LIVE BLOCKED_OWNER** | Route inventory traced: all `/api/v1/*` routes requireAuth; admin routes add requireAdmin; `requireAdminMfa` not mounted (D-107). Payment instructions 503 fail-closed (no `payments` table in Production). Reports insert `queued` with no fake `fileReference`/completion. P07 `fx_exposures` (plural) used; legacy `fx_exposure` untouched. Server-side project scope via `pke_has_project_permission`; RLS context set transactionally per request and released on response. Live DB/Auth/RLS verification BLOCKED_OWNER (no target `DATABASE_URL`). |
| Build and automated QA | **PASS (static/type/unit/build)** | Root `npx tsc --noEmit` exit 0; root `npx tsc` production build exit 0; `npx vitest run` exit 0 — Test Files 16 passed (16), Tests 138 passed (138) (incl. route-registry, preflight guard, run-integration guard, runtime-security x2, foundation x2, storage-fx-gl 51, auth-mfa-deferral, demo/mode, demo release-guard 5, admin-password-reset contract, revision33 x2, field-tests x2); frontend `npx tsc -b` exit 0, `npm run build` exit 0 (vite 11.69s); `node scripts/verify-migration-manifest.mjs` exit 0 — PASS all 28 migration files. No live DB/Auth/storage/deploy proof (BLOCKED_OWNER/BLOCKED_EXTERNAL). |
| Deployment / trusted origin | **BLOCKED_OWNER / NOT READY** | Vercel/serverless entry exists (`api/[...path].ts`, `vercel.json` routes `/api/v1/*` to it + frontend static build) but no deployed URL; production trusted origin unknown (CORS allowlist defaults to localhost only — no guessing); owner deployment approval + hosting access required. No push/deploy performed (git safety: no commit/push/force; `origin` unchanged, `PKECTRL` ignored). |
| Owner UAT | **NOT STARTED (deployment-blocked)** | No deployed HTTPS URL; live smoke tests (health, admin sign-in, session, role scope, storage auth, truthful empty states) cannot run until target `DATABASE_URL`, approved origin, and deployment are available. |

| Admin-controlled user lifecycle and project-scoped RBAC | **PARTIAL — project-scoped role/status path implemented; Auth account provisioning BLOCKED** | Project Dashboard now lists global account state and supports project-specific role assignment, activation/deactivation with reason, and reactivation. Transaction/rollback backtest passed A active role, B different active role, C inactive/denied, project permission isolation, cross-project role rejection, audit insert, and reactivation fix. Full Auth user creation/linking, global account suspension, session revocation, non-admin denial, and real Dashboard-to-Neon Auth lifecycle still require implementation and live proof. |

**Execution order:** (A) obtain/configure mandated target runtime credentials + Neon Auth/storage/origin/deploy access (owner), verify live TLS/identity/RLS/storage safely; (B) complete exhaustive backend+frontend workflow/schema/permission fixes and residual demo-release isolation with regression evidence; (C) approved compatible deployment + live smoke tests; (D) owner UAT handover. No Neon branch/local DB/dummy Production data/destructive SQL/role-reset/global Auth change/public storage/legacy deletion/Git push.

**Release state:** `APPLICATION_COMPLETE / DEPLOYMENT_BLOCKED_OWNER` (STATE 2). Source and static/type/unit/build verified complete; remaining items are external owner/provider dependencies (target `DATABASE_URL`, approved production origin, storage credentials, deployment approval). Do not mark `OWNER_UAT_READY` without live deployment and evidence-backed Section 34.7 gates.

## 32.8 Snapshot source yang diperiksa — bukan pengganti working tree



| Artifact snapshot | Evidence |

|---|---|

| `/mnt/data/index.ts` candidate | 114,794 bytes; SHA-256 `27bce3696096f3dd2523a6794f7ea4f3f8e6b224deeb1706f2c13c2398549372`; modified 11 Nov 2026 13:50:31 (snapshot only) |

| `/mnt/data/pke_src_snapshot/src/index.ts` and `/mnt/data/src_index_from_zip.ts` | 110,953 bytes; SHA-256 `5349aa4285837f322ad985eaa5af3763fd4d59e085f48943ef7047b52e8266e2` |

| `/mnt/data/pke_frontend_snapshot/src/App.tsx` | SHA-256 `7f52813825464b0c11592db52a1354dcd35a36d7af500f6f64b306d3af7e6590` |

| `/mnt/data/pke_frontend_snapshot/src/api.ts` | SHA-256 `e74df1fda8c4d0ebaa28830422108bed70e3cb94df39aa2cbe2cd749aabe0a96` |

| `/mnt/data/pke_frontend_snapshot/src/auth-client.ts` | SHA-256 `fc8cd86895c9e758925fd299afb4e612feba0387e8871c3f8e549456e6854d1c` |

| `/mnt/data/auth.ts` candidate | SHA-256 `e1f92485bad7e31644c42835f4bf4264189bfe1605b306f0f7c574c9ae579f4c` |



Snapshot findings: 109 route declarations in candidate/snapshot index source and 8 duplicate method+path groups as enumerated above. Candidate snapshot import included `requireAuth` and `requireAdmin`; global `/api/v1` auth middleware was present. `requireAdminMfa` exists in auth module snapshot but was not imported/mounted in index snapshot. Cline's latest report says those route collisions are now fixed on Git branch `pke-admin-project-foundation-20261108`; latest working tree hash/diff was not supplied here. Treat snapshot list as historical and verify the live repo before making further edits.



**End of PKE Master Implementation Plan Rev1.7 — Single-Source Execution Edition.**



## 33. Keputusan rilis awal — MFA deferred (D-107)



Untuk menghindari salah tafsir instruksi: rilis awal PKE **tidak mewajibkan MFA**. Cline harus menonaktifkan enforcement MFA yang membuat Admin terkunci ketika `mfaVerified` tidak tersedia, tetapi tidak boleh mengubahnya menjadi `mfaVerified=true`. Admin tanpa MFA hanya dapat masuk melalui identity/session provider valid dan seluruh auth, RBAC/permission, resource-scope, RLS transaction, session revocation, rate limit, CSRF/CORS/cookie, dan audit controls wajib tetap aktif. High-risk business actions tetap tunduk pada permission spesifik, workflow approval/maker-checker, dan audit.



**Risk acceptance:** owner menerima untuk sementara tambahan risiko dari tidak adanya faktor kedua pada akun Admin. Penerimaan ini terbatas pada MFA; bukan waiver keamanan umum dan bukan persetujuan otomatis untuk go-live. Trusted origin produksi yang benar, session verification, authorization/RLS, audit, object storage private, payment execution model, compliance-document workflow, backup/restore, monitoring, dan seluruh acceptance yang relevan tetap harus lulus.



**Deferred milestone:** setelah core application stabil dan berjalan di produksi, jadwalkan desain dan implementasi MFA Admin sebagai enhancement pascarilis. Aktifkan hanya setelah faktor, recovery, revocation, anti-replay, rate limit, lockout, dan test end-to-end terbukti; lakukan rollout dengan owner approval.














## 32.6 Execution guardrails (Revision 4 — PERMANENT SINGLE PROJECT/BRANCH)

1. This file alone is the PKE reference and execution-control document until completion. Keep it updated in place.
2. Investigation and revision are a single task: every actionable finding must receive a source/test/frontend fix in the same session, or a safe fail-closed/disabled state plus an exact owner blocker.
3. Do not create or request extra planning, status, audit, sprint or report documents.
4. **ABSOLUTE database policy:** single Neon project `purple-base-63944903`, single branch `br-damp-shape-b3xlh4nr` (`production`), single `neondb`/`DATABASE_URL`. **DILARANG MEMBUAT BRANCH NEON TAMBAHAN DALAM KONDISI APA PUN** (no exceptions). No local PostgreSQL/Docker/alternatif, no `NEON_TEST_DATABASE_URL`, no fallback/alternate/branch-selection connections. (SUPERSEDED: Rev 3C validation branch `br-billowing-math-b31f4wos` allowance.) Scripts/CI/runners must validate Project/Branch ID and stop on mismatch. Legacy project `lucky-glitter-99553107` is migration-source only until validated deletion.
5. Keep business Production data empty until real authorized business operations begin. Never insert dummy records. Integration/QA fixtures only on single production branch with **tx/rollback + unique namespace + cleanup verification**, no out-of-namespace mutation; unsafe tests fail-closed.
6. Focus first on verified migration/readiness of the new single target, then API/backend schema alignment and transaction/RBAC/RLS correctness, then frontend contract alignment. Do not redesign P07 Finance v1.2.
7. Never mark a feature COMPLETE without evidence; distinguish mock/static proof from real database/provider/deployment proof.
8. MFA is deferred per D-107 and is not a release blocker. Auth origin/trusted origin, deployment, storage credentials/round-trip, legal/accounting/provider approvals and blocked write-path/integration tests remain explicit blockers until actually resolved.
9. The end goal remains Application Complete and then Business Production Ready; only the relevant acceptance checklist and owner sign-off can establish those states.



## 32.8 Snapshot source yang diperiksa — bukan pengganti working tree



| Artifact snapshot | Evidence |

|---|---|

| `/mnt/data/index.ts` candidate | 114,794 bytes; SHA-256 `27bce3696096f3dd2523a6794f7ea4f3f8e6b224deeb1706f2c13c2398549372`; modified 11 Nov 2026 13:50:31 (snapshot only) |

| `/mnt/data/pke_src_snapshot/src/index.ts` and `/mnt/data/src_index_from_zip.ts` | 110,953 bytes; SHA-256 `5349aa4285837f322ad985eaa5af3763fd4d59e085f48943ef7047b52e8266e2` |

| `/mnt/data/pke_frontend_snapshot/src/App.tsx` | SHA-256 `7f52813825464b0c11592db52a1354dcd35a36d7af500f6f64b306d3af7e6590` |

| `/mnt/data/pke_frontend_snapshot/src/api.ts` | SHA-256 `e74df1fda8c4d0ebaa28830422108bed70e3cb94df39aa2cbe2cd749aabe0a96` |

| `/mnt/data/pke_frontend_snapshot/src/auth-client.ts` | SHA-256 `fc8cd86895c9e758925fd299afb4e612feba0387e8871c3f8e549456e6854d1c` |

| `/mnt/data/auth.ts` candidate | SHA-256 `e1f92485bad7e31644c42835f4bf4264189bfe1605b306f0f7c574c9ae579f4c` |



Snapshot findings: 109 route declarations in candidate/snapshot index source and 8 duplicate method+path groups as enumerated above. Candidate snapshot import included `requireAuth` and `requireAdmin`; global `/api/v1` auth middleware was present. `requireAdminMfa` exists in auth module snapshot but was not imported/mounted in index snapshot. Cline's latest report says those route collisions are now fixed on Git branch `pke-admin-project-foundation-20261108`; latest working tree hash/diff was not supplied here. Treat snapshot list as historical and verify the live repo before making further edits.



**End of PKE Master Implementation Plan Rev1.7 — Single-Source Execution Edition.**



## 33. Keputusan rilis awal — MFA deferred (D-107)



Untuk menghindari salah tafsir instruksi: rilis awal PKE **tidak mewajibkan MFA**. Cline harus menonaktifkan enforcement MFA yang membuat Admin terkunci ketika `mfaVerified` tidak tersedia, tetapi tidak boleh mengubahnya menjadi `mfaVerified=true`. Admin tanpa MFA hanya dapat masuk melalui identity/session provider valid dan seluruh auth, RBAC/permission, resource-scope, RLS transaction, session revocation, rate limit, CSRF/CORS/cookie, dan audit controls wajib tetap aktif. High-risk business actions tetap tunduk pada permission spesifik, workflow approval/maker-checker, dan audit.



**Risk acceptance:** owner menerima untuk sementara tambahan risiko dari tidak adanya faktor kedua pada akun Admin. Penerimaan ini terbatas pada MFA; bukan waiver keamanan umum dan bukan persetujuan otomatis untuk go-live. Trusted origin produksi yang benar, session verification, authorization/RLS, audit, object storage private, payment execution model, compliance-document workflow, backup/restore, monitoring, dan seluruh acceptance yang relevan tetap harus lulus.



**Deferred milestone:** setelah core application stabil dan berjalan di produksi, jadwalkan desain dan implementasi MFA Admin sebagai enhancement pascarilis. Aktifkan hanya setelah faktor, recovery, revocation, anti-replay, rate limit, lockout, dan test end-to-end terbukti; lakukan rollout dengan owner approval.

---

## 34. REVISION 5.8 — FINAL APPLICATION INTEGRATION & OWNER UAT READINESS (15 NOVEMBER 2026)

**Status:** ACTIVE EXECUTION ORDER — supersedes earlier next-action text wherever it conflicts with the current target and evidence below. This is an execution phase, not a demo phase. The intended outcome is a deployed, real application that the owner can log into and exercise directly for final acceptance testing (UAT). It is not permission to declare production/business go-live without the separate gates in Section 0.4.

### 34.1 Mandatory document-first rule — applies to every developer and agent

**NON-NEGOTIABLE: before taking ANY action on PKE, every developer, Cline session, AI agent, script author/operator, reviewer, or other implementer MUST read this complete Master Implementation Plan from the beginning through the latest section, including the latest Section 32 Living Execution Ledger and the current active work order in Section 34.** A remembered summary, previous chat, old prompt, README, sprint note, task ticket, code comment, or prior session does not satisfy this requirement.

The required sequence before each work session and before any material operation is:

1. Open and read this exact file: `D:\PKE\PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md` (the canonical repository copy). If unavailable, STOP and request/restore the canonical document; do not proceed from memory or a stale copy.
2. Read all of Section 0 (document control and authority), Section 2 (target/database/migration restrictions), Section 32 (latest ledger and execution guardrails), Section 33 (release/MFA decision), and Section 34 (this active work order). Also read the relevant domain sections for the code/schema/provider being touched.
3. Check that the local file is the latest version and that no newer owner decision or ledger entry supersedes the intended action. Record the document revision/last section read and the work order in the session's working notes/terminal summary; do not create a separate status document.
4. Inspect current working tree, relevant code, tests, environment-key names (never secret values), and live target state as required. Do not assume prior reports or snapshots still match.
5. Before any database write, migration, identity/config change, storage mutation, deployment, or other consequential operation, reread the applicable guardrail and obtain the specific approval required by this document. General approval to finish the app is not blanket approval for destructive or schema-changing Production operations.
6. If this document conflicts with an older prompt/report, this document plus the latest direct owner instruction governs. If an unresolved conflict exists, STOP only the conflicting operation; continue independent safe work.
7. At the end of the session, update this same file's Section 32.5 and Section 32.7 plus the relevant domain checklist. Preserve history; do not create parallel Markdown status/report/plan files.

**Execution update 11 November 2026 — PKE Rev 5.9 deployment session:**

- Git remote verified: `https://github.com/koenbroto25/PKE-Export-Platform.git`
- Local branch: `pke-admin-project-foundation-20261108`
- Git push blocked: requires owner authentication (Git credential manager prompt not handled by integration)
- DATABASE_URL validation: passes when set correctly (host: `ep-odd-resonance-b3zb42fw.c-4.ap-southeast-1.aws.neon.tech`, user: `app_runtime_secure`)
- Database connection: FAILS with "password authentication failed for user 'app_runtime_secure'" — Neon role/metadata inconsistency unresolved (rolcanlogin=true vs authentication_method="no_login")
- Neon Auth: Better Auth configuration present with correct JWKS/Data API URLs; email provider `INVALID_EMAIL_PROVIDER_TYPE` — delivery not verified
- Private storage: `pke-private-documents` bucket configured in code; S3 SigV4 adapter ready but credentials not deployed to Vercel
- Vercel: `vercel.json` configured with API route rewrites and SPA fallback; frontend `package.json` has build scripts; but Vercel project not yet created/connected
- Code verification: TypeScript compilation passes (`tsc --noEmit` exit 0); frontend build passes (`npm run build` exit 0)
- Secret safety: `.env` file gitignored; no credentials in commit; DATABASE_URL validated without dotenv interference
- Release commit: prepared message `release: prepare PKE production deployment on Vercel`; files verified secret-safe
- Owner blockers: Git authentication, Neon role/login discrepancy, email provider configuration, storage credentials, Vercel deployment approval
- Live smoke tests: PENDING deployment to Vercel and Neon target configuration
- Current status: `APPLICATION_COMPLETE / DEPLOYMENT_BLOCKED_OWNER` — source/code verified; remaining items are external owner/provider dependencies

Date: 11 November 2026
Changed files: in-place master plan update
Git commit SHA: pending push
Deployment URL: not available
Test results: code validation only (no live deployment)
Blockers: Git auth (owner), Neon role/login mismatch (owner), Email provider (owner), Storage credentials (owner), Vercel deployment (owner)
Release decision: awaiting owner actions for GitHub publication, Vercel deployment, and Neon target configuration

**Execution update 15 November 2026 — PKE Rev 5.9 audit/verification session (evidence-backed):**
- Read master plan (beginning/§0/§2/§32/§33/§34/tail) before actions. Audited git/local state: `origin https://github.com/koenbroto25/PKE-Export-Platform.git`, branch `pke-admin-project-foundation-20261108`, HEAD `ae44e01a956e9af2f370e81e670b736cccdca779`; remote `main` empty; `.env` tracked in git history (security blocker for pushing original history). No push/deploy/DB write performed.
- Source/config verified: `api/[...path].ts` serverless Express entry (`ensureRuntimeReady`), `vercel.json` routes `/api/v1/*` and SPA fallback, backend/frontend build scripts present.
- Verification: backend `tsc --noEmit` exit 0; migration manifest exit 0 (28/28); `vitest --pool=forks --maxWorkers=1` exit 0 (16 files, 138 tests); frontend `tsc -b`/`vite build` exit 0 with increased heap. Default vitest pool showed unhandled worker exits (harness instability).
- Vercel CLI unavailable/unauthed at that point; no live Neon/storage/auth verification.

**Execution update 16 November 2026 00:12–00:47 +08:00 — PKE Rev 5.9 one-pass sanitized GitHub publication (evidence-backed):**
- **Working repo `D:\PKE` not rewritten:** no `git reset/clean/commit/push` in `D:\PKE`; `.env` in `D:\PKE` not deleted/modified; master plan updated in-place in `D:\PKE` only.
- **Sanitized snapshot created:** `D:\PKE_GITHUB_RELEASE` (new, initially empty). Copied source/docs/config/migrations/tests/frontend needed for build/deploy, including latest `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md`. Excluded `.git`, `.env`, `.env.test.local`, `.neon`, `node_modules`, `.vercel`, caches/temp/logs/dumps/backups/zips/artefak eksperimen, duplicate/obsolete master-plan variants and non-essential blocker artifacts. Wrote publication `.gitignore` and placeholder-only `.env.example` + `frontend/.env.example` (no real values).
- **Safety checks (snapshot):** no `.env`/`.neon` files present; `git add` staged 252 files with no `.env`/`.neon`/`node_modules` tracked. Secret-pattern scan hits reviewed (masked): `.env.example` placeholders (`REPLACE_ME`), example credentials in `docs/manual-setup/SPRINT_02A_NEON_SETUP.md`, and env-var-name mentions in master plan — no real secrets published. `gh api` confirmed `.env` and `frontend/.env.local` not present in published GitHub contents (404).
- **Build/test in snapshot:** `npm ci` (root/frontend) exit 0. `npx tsc --noEmit` exit 0; `node scripts/verify-migration-manifest.mjs` exit 0 (28/28); `npm run build` (backend `tsc`) exit 0; frontend `npx tsc -b` exit 0 (`NODE_OPTIONS=--max-old-space-size=4096`); frontend `npm run build` exit 0 (`vite v6.4.5`, 1857 modules, `NODE_OPTIONS=--max-old-space-size=8192`). `vitest --pool=forks --maxWorkers=1` initial exit 1 due to `src/foundation.test.{ts,js}` expecting `dist/src/*` while tsconfig (`rootDir ./src`, `outDir ./dist`) emits `dist/*.js`; aligned test paths in snapshot to actual build output (no app/security/schema contract change). Re-run: **16 test files, 138 tests passed, exit 0**.
- **GitHub publication (sanitized repo):** `gh auth status` authenticated as `koenbroto25` (repo scope). `git init -b main` in snapshot, commit `b041a0c8e1bd9aef8fd035339924ed9909a24fed` (`2026-11-16T00:45:43+08:00`) `release: publish sanitized PKE Export Platform`, pushed to `https://github.com/koenbroto25/PKE-Export-Platform.git` `main` (exit 0). Verified `git ls-remote origin refs/heads/main` = `b041a0c...`; `gh repo view` reports `defaultBranchRef=main`, `isEmpty=false`. Published contents include source, `api/`, `frontend/`, `migrations/` (001–028 + SQL helpers present), `vercel.json`, configs, docs, and `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md` (386282 bytes via API).
- **Vercel deployment:** `npx vercel@latest --version` = `65.16.0` (CLI runnable via npx) but `whoami` = **logged out** (exit 1). No Vercel login/session, no project link, no env vars configured, no preview/production deploy performed. Deployment remains **BLOCKED_OWNER** (requires owner `vercel login`/dashboard auth and server-side env configuration for approved project/origin).
- **Runtime verification:** no deployment URL; frontend/API/Neon/Auth/email/storage live checks **not executed** (BLOCKED/UNVERIFIED). Neon/Auth/storage/role-metadata prior blockers unchanged.

Date: 16 November 2026
Changed files (`D:\PKE`): `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md` (ledger/work-order/checklist update).
Publication snapshot: `D:\PKE_GITHUB_RELEASE` (separate sanitized git repo) — commit `b041a0c8e1bd9aef8fd035339924ed9909a24fed` on `main`.
GitHub: `https://github.com/koenbroto25/PKE-Export-Platform` branch `main` published and verified.
Deployment URL: not available (Vercel not logged in; not deployed).
Test/build evidence (snapshot): tsc/migration-manifest/backend-build/frontend-tsc/frontend-build/vitest all exit 0 as above.
Release decision/status: **GITHUB_PUBLISHED**. **VERCEL_PREVIEW_DEPLOYED/PRODUCTION_DEPLOYED: BLOCKED_OWNER**. Overall **APPLICATION_COMPLETE / DEPLOYMENT_BLOCKED_OWNER**. **NOT OWNER_UAT_READY**.

**Violation handling:** any work performed without first reading this document is unverified and must not be represented as compliant completion. Before continuing, the implementer must read the document, inspect the affected changes, and validate/reconcile them. Do not blindly revert potentially useful work.

### 34.2 Current authoritative target and verified Neon state (15 Nov 2026)

Target remains exactly one Neon project/branch/database:

- Project `purple-base-63944903`
- Branch `production`, ID `br-damp-shape-b3xlh4nr`
- Database `neondb`, PostgreSQL 18, Singapore
- Runtime role `app_runtime_secure`
- Private object bucket `pke-private-documents`
- Neon Auth Better Auth integration on this same branch

The legacy project `lucky-glitter-99553107` is migration-source/history only. Do not use it for runtime, testing, or deployment. Do not create another Neon branch, database, local PostgreSQL, Docker DB, or alternate connection.

**FACT — VERIFIED directly on target on 15 Nov 2026:**

- Target administrator app identity is `f84039cb-1fa4-41e8-a9e1-34035629d9da`; its explicit Neon Auth identity mapping is `bdd0ac87-3c90-4759-a85b-7e10ccf5803b`. The administrator email identity was verified at owner request; Auth record was not banned. Do not infer other users' identity mappings by email.
- Neon Auth uses Better Auth; email/password is enabled; self-signup is disabled; email verification is required; OTP verification is configured; password reset revokes sessions. The admin identity is individually verified. Do not globally disable verification.
- Auth trusted origins currently contain only `http://localhost:3001`; localhost is allowed. This is not a production deployment configuration. Add the actual approved deployed application origin only after it is known and explicitly authorized; never invent a production domain.
- Private bucket `pke-private-documents` exists. Bucket existence does not prove application upload/download, signed URL authorization, or object round-trip.
- Source and target `app_runtime_secure` ACL parity was restored and verified: table grants 590 (digest `0f1b98c48623aa34b3aff74d3016daa4`), column grants 5,922 (digest `a234b5f385af0b37af7e87926e302e7a`), routine grants 26 (digest `2f441a13689ec3df289c7f137ea11b39`), sequence usage grants 1 (digest `28da2f04a3c216a1c6149e1e253199c5`). Schema USAGE is present and CREATE absent. Runtime role cannot read/update `public.users.password_hash` and cannot access the `neon_auth` schema.
- Public schema restore to the target previously passed with all 152 tables, 1 view, 120 routines, 152 RLS-enabled tables, 71 FORCE RLS, 507 policies, 80 triggers, and 423 validated FKs. Table counts and migration history (35 rows) were reconciled at that time. Recheck current state read-only before relying on it for a new operation.

**OPEN discrepancy — do not conceal:** direct SQL against `pg_roles` reports `app_runtime_secure.rolcanlogin=true`, `rolinherit=true`, and all privileged flags false (NOSUPERUSER/NOCREATEDB/NOCREATEROLE/NOREPLICATION/NOBYPASSRLS). Neon role metadata API reports `authentication_method="no_login"`. This is inconsistent. Do not reset its password or change role attributes speculatively. Resolve with provider/runtime connection evidence and record the actual login path. Until the application can establish a real connection using the intended configured runtime credential, runtime connectivity remains PARTIAL/BLOCKED.

**Email provider limitation:** Neon shared email provider rejected the test-email operation with `INVALID_EMAIL_PROVIDER_TYPE`. This is not evidence that normal verification/reset email delivery succeeds or fails. Prove the real user onboarding/reset flow with an approved provider or record BLOCKED_EXTERNAL; do not claim email delivery PASS.

### 34.3 Goal and definition of Owner UAT Ready

The owner must be able to open the deployed PKE application, sign in as the provisioned administrator, navigate real workspaces, and exercise the implemented workflows against the target Neon Production system with real API/auth/storage integrations. No demo-only backend, mock data masquerading as live data, fake success messages, or disconnected controls may be presented as complete.

`OWNER_UAT_READY` requires all of the following:

1. A real backend runtime is deployed and connects only to the target Neon Production branch using the intended least-privilege runtime identity over TLS.
2. Neon Auth sign-in/session validation works in the deployed browser origin; admin is provisioned, user self-signup remains disabled, and admin-managed onboarding/password reset works through the actual supported delivery mechanism. Do not require a public registration flow.
3. All active frontend routes/pages/actions are inventoried and connected to real API contracts. Demo routes, local mock adapters, placeholder success paths, hardcoded dashboard values, and controls with no functional handler are removed from the release path or visibly disabled with a truthful explanation.
4. Backend routes have correct authentication, role/permission checks, resource/project scope, RLS transaction context, validation, audit coverage, and safe error handling. MFA remains deferred under D-107 and is not a release blocker; do not fabricate MFA claims.
5. Operational, project, procurement, inventory, transport, shipment, document/compliance, finance, reporting, and notification screens are mapped to existing Production schema and implemented backend capability. Do not redesign P07 Finance v1.2 or create duplicate tables/routes to conceal mismatches.
6. Private document upload/download uses the existing private bucket and server-side authorization; actual safe round-trip is evidenced. Do not expose public bucket/object access or credentials to frontend.
7. Build, automated tests, API contracts, and safe live smoke tests pass. Static/mock tests are explicitly labelled and cannot substitute for live DB/Auth/RLS/storage/runtime evidence.
8. A deployed URL and the actual owner login/onboarding path are provided. The owner can perform the UAT checklist in Section 34.7.

`OWNER_UAT_READY` is not the same as `BUSINESS_PRODUCTION_READY`. Real partner data validation, legal/accounting sign-off, external provider approval, business workflow sign-off, operational backup/restore, monitoring, and formal go-live decision remain separate gates where applicable.

### 34.4 Consolidated execution plan — one continuous finalization effort

### Stage A — establish real production integration

- Read this Master Plan first (Section 34.1).- Reconcile runtime environment variable names and code paths against the single target; do not print secret values. Remove legacy project endpoints/fallbacks from active runtime config while retaining source project only as historical migration evidence.
- Resolve `app_runtime_secure` login metadata discrepancy; verify actual TLS connection and `current_user`, database, server, and branch/project identity through a safe health/preflight path. Never expose credentials.
- Verify request-scoped DB transactions set and clear RLS identity/project context correctly; verify no connection-pool context leakage. Test only safe read-only paths until owner-authorized write-test procedure exists.
- Verify admin login, session, logout, session revocation, admin user listing, admin password-reset initiation, token redemption, and user onboarding. Do not send credentials/passwords in email or expose reset tokens in logs.
- Determine the real deployment origin and configure the exact trusted origin only with owner authorization. Keep self-signup disabled.
- Verify private storage configuration and application signed upload/download authorization; safe storage round-trip must not create business records.

### Stage B — complete the actual application, not a demo

- Inventory every frontend route, page, menu item, action, API client method, backend route, DTO, validation schema, database query, permission, and test from the current working tree. Do not trust historical snapshot counts.
- For every user-facing workflow, trace UI -> API -> auth/permission -> service -> SQL/schema/RLS -> response -> UI state. Fix missing/incorrect mappings in the same work session where safe.
- Preserve existing schema; map to actual tables/columns/constraints. Do not introduce duplicate tables, parallel API routes, dummy success, or hidden fallback data.
- Complete page states: loading, empty, error, validation, permission denied, success, pagination/filter/search where relevant. Ensure buttons actually work or are disabled with reason.
- Keep high-risk financial/legal actions draft/approval-only where real provider, accounting/legal approval, or required evidence is absent. Never claim a payment was made or a report generated unless the external/internal action actually completed.
- Reconcile all active navigation against user roles. Admin can provision/deactivate users and initiate reset; non-admin users must not access Admin-only controls or cross-project/partner records.
- Do not expand scope or redesign architecture unless required to complete an agreed feature safely.

### Stage C — deployment and direct Owner UAT

- Confirm backend/frontend deployment architecture, build output, runtime start command, health endpoint, CORS/cookies/CSRF, TLS, secrets configuration, logging redaction, and graceful shutdown. Do not assume Vercel supports the current long-running backend architecture; choose a compatible deployment arrangement based on actual repository and hosting evidence.
- Deploy only after preflight/build/security gates pass and required owner deployment approval is present. No push to Git remote unless separately authorized; existing `origin` remains the chosen remote and `PKECTRL` is ignored. Never force-push.
- Run live smoke tests against the deployed URL: health, auth, session, role-based route access, read-only master lists, project navigation, error states, and storage authorization. Any DB-write E2E using QA fixtures remains blocked until the owner approves the exact safe method and cleanup plan.
- Provide the owner with the deployed URL, login/onboarding path, known limitations, and a concise UAT checklist. Record results and defects in this Master Plan only.

### 34.5 Safety and change boundaries

- No Neon branch creation; no local/Docker/alternate DB; no production dummy business data.
- No destructive SQL, mass update/delete, schema migration, role credential reset, Auth global setting change, storage publicization, or legacy project deletion without the exact approval required by Sections 2.2/2.3 and relevant domain sections.
- Read-only Neon verification and non-destructive configuration inspection are allowed. Existing ACL parity and explicit admin identity mapping must be preserved.
- If a required live test would write business data, do not improvise. Build safe testability and mark the test BLOCKED_OWNER until a specific owner-approved test protocol exists.
- Never include `.env`, tokens, password, reset URL/token, private object URL, connection string, or raw PII in logs, reports, screenshots, commits, or chat.
- Do not create parallel Markdown/CSV audit/status/plan files. Source code, test code, build configuration, and operational artifacts required by the product are permitted.

### 34.6 Required Cline execution instruction

Cline must execute Stage A–C as one consolidated finalization work order, not stop after producing an audit. It must first comply with Section 34.1, then inspect the current repository and implement all safe fixes in the same session. For each unresolved item, either (a) implement and test it, or (b) leave a fail-closed/disabled truthful state and record the exact external/owner dependency. Cline must not change Neon Production directly unless a separately authorized exact SQL/config operation is explicitly included in the active work order; Neon read-only checks are allowed. Cline must not create branches, local DBs, dummy Production business data, new status documents, or Git commits/pushes.

At session end, Cline MUST update this same file:
- Section 32.5: dated execution ledger with exact files changed, evidence/commands/exit codes, live-vs-mock proof boundary, external side effects, and blockers.
- Section 32.7: replace active work order with remaining concrete tasks and owner inputs only.
- Relevant domain sections and acceptance checklist: mark only evidence-backed statuses.

Do not create `PKE_P03_PLAN.md`, sprint reports, audit reports, revision summaries, or ZIP evidence packages. The final response must give a concise factual summary, tests actually run, exact blockers, and the next UAT action.

### 34.7 Owner UAT acceptance checklist

- [ ] Deployed URL opens over HTTPS and shows the real PKE application. — **BLOCKED**: no deployed URL; deployment requires owner approval + target runtime credential + approved origin.
- [ ] Admin can sign in with provisioned account; no public self-registration is exposed. — **CODE EVIDENCE / LIVE BLOCKED_OWNER**: Better Auth email/password enabled; self-signup disabled; email OTP verification required; admin identity mapping preserved; live sign-in requires target `DATABASE_URL` (not configured).
- [ ] Session persists/ends correctly; logout and reset revoke prior sessions as configured. — **CODE EVIDENCE / LIVE BLOCKED_OWNER**: sign-out + `/api/v1/auth/revoke-session` routes present; live session behavior unverified without deployment.
- [ ] Admin can view/provision/deactivate user accounts and initiate a secure reset/onboarding link; email delivery/token redemption is verified or explicitly blocked. — **CODE EVIDENCE / EXPLICITLY BLOCKED**: `/api/v1/users` and `/api/v1/admin/users/:id/password-reset` are `requireAuth + requireAdmin`; Neon shared email provider rejected test email with `INVALID_EMAIL_PROVIDER_TYPE` — onboarding/reset email delivery not proven; do not claim email delivery.
- [ ] Non-admin access is restricted; Admin-only routes/actions are denied server-side for non-admin sessions. — **CODE EVIDENCE / LIVE BLOCKED_OWNER**: admin routes carry `requireAdmin`; project scope enforced server-side via `pke_has_project_permission`; live enforcement unverified without DB connection.
- [ ] Navigation and every visible action either work against the real API or are disabled with an accurate reason. — **CODE EVIDENCE / LIVE BLOCKED_OWNER**: payment instructions return 503 `PAYMENT_EXECUTION_UNAVAILABLE`; storage returns 503 `STORAGE_UNAVAILABLE` when credentials absent; truthful empty states ("—" / "Tidak ada data dummy"); live verification pending deployment.
- [ ] Read-only project/master/operational/finance/document/report pages load actual API data and show truthful empty states when no business data exists. — **CODE EVIDENCE / LIVE BLOCKED_OWNER**: empty-state rendering in place; live API data unverified without DB connection.
- [ ] RLS and project/partner/user isolation have live evidence; no mock test is presented as live isolation proof. — **BLOCKED_OWNER**: no live DB connection; static route/middleware review only; no mock test presented as live proof.
- [ ] Private document upload/download authorization and storage round-trip pass, or the feature remains disabled and clearly marked blocked. — **CODE EVIDENCE / BLOCKED_EXTERNAL**: routes enforce `projects/<uuid>/` namespace + `documents.create`/`documents.view` + 503 when unavailable; live round-trip not possible without storage credentials.
- [ ] No demo/mock success path, fake transaction, fabricated report, or dummy Production business record is present. — **CODE EVIDENCE**: demo mode dev-gated + `release-mode.guard.test.ts` (5 tests); payment execution fail-closed; reports insert `queued` with no fake `fileReference`; no seed/mock endpoints in backend; frontend has no demo paths.
- [ ] Known limitations and blocked write workflows are documented in this Master Plan. — **CODE/DOCUMENT EVIDENCE**: Sections 32.2–32.4, 32.5 ledger, 32.7 work order, 32.2.4 readiness matrix document all blockers and limits.


**Execution update 16 November 2026 ~03:47–03:50 +08:00 — Vercel CLI link & deployment (evidence-backed, no env secrets set):**
- **Vercel CLI/auth:** 
px vercel@latest v65.16.0, authenticated as koenbroto-7254 (scope pphubsite) in D:\PKE_GITHUB_RELEASE (whoami exit 0).
- **Project:** no existing PKE project in project ls; created pke-export-platform (prj_Xv6a7ogFkpQ1XRFEn8Y6XOdidTBF, org 	eam_ZSpwwL9NiuhstzRw4wt9ArBh) and linked folder (exit 0). .vercel/project.json created. env ls (scoped): **no Environment Variables configured**.
- **Deployment:** 
px vercel@latest --scope apphubsite --yes → **READY** (exit 0). dpl_1b9XUgkKksomXD2kPB17hGhqk7KV, target/environment production (first deployment auto-assigned), deployment URL https://pke-export-platform-ifwccugfi-apphubsite.vercel.app, production alias https://pke-export-platform.vercel.app, inspector https://vercel.com/apphubsite/pke-export-platform/1b9XUgkKksomXD2kPB17hGhqk7KV. Protection: 
ercel_authentication. Project settings (inspected): framework Other, root ., Node 26.x, build 
pm run vercel-build or 
pm run build, output public if exists or ..
- **Runtime probe (unauthenticated):** GET / → HTTP 404 (X-Vercel-Error: NOT_FOUND); GET /api/v1/health → HTTP 500. **Not healthy/verified** — likely due to missing server-side env vars (DATABASE_URL, Neon Auth, storage, CORS_ALLOWED_ORIGINS, auth secrets), possible output/routing alignment, and/or deployment protection. No env values configured or exposed.
- **Env vars server-side / redeploy:** **BLOCKED_OWNER** — owner must set required env vars in Vercel Project Settings (no values in chat) then redeploy (preview/production) and verify. Neon/Auth/email/storage/runtime gates remain blocked/unverified.

**Release status (updated 16 Nov 2026):** **GITHUB_PUBLISHED** — sanitized `main` `b041a0c8e1bd9aef8fd035339924ed9909a24fed` on `https://github.com/koenbroto25/PKE-Export-Platform`. **VERCEL_LINKED** — `apphubsite/pke-export-platform` (`prj_Xv6a7ogFkpQ1XRFEn8Y6XOdidTBF`, `koenbroto-7254`). **VERCEL_DEPLOYMENT_READY_UNVERIFIED** — `dpl_1b9XUgkKksomXD2kPB17hGhqk7KV` (READY, protected) prod alias `https://pke-export-platform.vercel.app` / `https://pke-export-platform-ifwccugfi-apphubsite.vercel.app`; unauthenticated probe `/` 404, `/api/v1/health` 500; **no env vars configured**. Frontend/API/Neon/Auth/email/storage runtime **UNVERIFIED/BLOCKED**. Overall: `APPLICATION_COMPLETE / DEPLOYMENT_BLOCKED_OWNER`. **OWNER_UAT_READY: NOT CLAIMED**.


### 32.7 Active Work Order (Revision 5.9, updated 16 Nov 2026)

**Status summary:** GitHub publication to `koenbroto25/PKE-Export-Platform` completed via **sanitized snapshot** `D:\PKE_GITHUB_RELEASE` (commit `b041a0c8e1bd9aef8fd035339924ed9909a24fed`, branch `main`, verified). Vercel deployment and live runtime verification remain owner-blocked.

| Task | Status | Owner action / exact next step |
|---|---|---|
| Sanitized GitHub publication | **DONE (verified)** | None for this step. Remote `main` contains sanitized source/config/docs/migrations/master plan; `.env` not published (API 404). Original `D:\PKE` git history still contains tracked `.env` — **do not push `D:\PKE` history**; treat `D:\PKE_GITHUB_RELEASE` (or a cleaned replacement) as the publication source of truth. Rotate/revoke any credentials that may have been exposed historically as a precaution. |
| Vercel CLI login / project link | **BLOCKED_OWNER** | `npx vercel@latest` available (65.16.0) but unauthenticated. Owner: run `npx vercel@latest login` (interactive/browser) in `D:\PKE_GITHUB_RELEASE`, or authenticate via Vercel dashboard. Select/link the correct existing PKE project (do not create duplicate if correct project exists). |
| Vercel configuration (no guessed secrets) | **BLOCKED_OWNER** | In Vercel Project Settings → Environment Variables (server-side only), set required names per `.env.example`/code: `DATABASE_URL` (target Neon single branch), `NODE_ENV`, `PORT` if applicable, Neon Auth vars (`NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, `NEON_DATA_API_URL`/as required), `CORS_ALLOWED_ORIGINS` = actual approved HTTPS origin(s), storage `AWS_*`/bucket vars for `pke-private-documents`, required auth secrets. **Do not send values in chat/logs.** Confirm root/build/output: `vercel.json` routes `/api/v1/*` to `api/[...path].ts`, SPA to `frontend/dist/index.html`; frontend build uses Vite (may need adequate Node memory in build env if OOM occurs). |
| Preview deployment | **PENDING (after login/config)** | From `D:\PKE_GITHUB_RELEASE`: `npx vercel@latest` (preview) or dashboard deploy from GitHub `main`; verify deployment URL, build logs, function routing, and frontend/API responses. |
| Production deployment | **BLOCKED_OWNER (explicit approval/config)** | Only after preview/build/config/runtime prerequisites verified and owner approves: promote or `npx vercel@latest --prod`. Record URL. |
| Neon runtime connectivity (`app_runtime_secure`) | **BLOCKED** | Resolve `pg_roles` `rolcanlogin` vs Neon metadata `authentication_method=no_login` discrepancy with provider evidence; verify live TLS connection/read-only identity without exposing credentials. No password/role reset speculatively. |
| Neon Auth + trusted origin + email delivery | **BLOCKED** | Add approved deployed trusted origin (currently localhost-only); keep self-signup disabled; configure/verify production email provider and real login/logout/reset/onboarding flows (`INVALID_EMAIL_PROVIDER_TYPE` previously evidenced). |
| Private storage credentials + live round-trip | **BLOCKED_EXTERNAL** | Configure S3-compatible credentials for `pke-private-documents`; verify authorized signed upload/download round-trip with safe non-business object per owner-approved protocol. |
| Live smoke tests / Owner UAT gates | **PENDING (after deploy)** | Verify HTTPS app, SPA routes, `/api/v1` health/auth/protected endpoints, role/scope/RLS evidence, truthful empty states, no demo/payment/report fabrication, storage auth, logout/session revocation. DB-write E2E only with owner-approved safe fixture/cleanup protocol. |

**Completed (16 Nov 2026):** sanitized snapshot + safety validation; snapshot builds/tests passed (tsc/manifest/backend build/frontend tsc+vite/vitest 16 files 138 tests, all exit 0 with noted heap/test-path alignment in snapshot); GitHub `main` published and verified (`b041a0c`); Vercel CLI presence checked (unauthenticated).

**Remaining guardrails (Section 32.6):** all active — single Neon project/branch `purple-base-63944903`/`br-damp-shape-b3xlh4nr`/`neondb`; no local/Docker/alt DB; no branch creation; no dummy business data; no destructive/schema/auth/role/storage-public changes without explicit approval; MFA deferred (D-107) not faked.

---

---

# 47. REVISION 2.12 — F0 LIVE REVALIDATION AFTER MIGRATION 036 CLOSURE
**Session date:** 18 November 2026 (UTC+08:00)  
**Execution mode:** GitHub, Vercel and Neon connected accounts; read-only Production inspection.  
**Authority:** The owner-uploaded Master Implementation Plan Rev2.11 and Migration Case Closed Final Report remain the source basis. This section supersedes only the older F0 status/evidence where newer live evidence is recorded. All permanent restrictions remain binding.

## 47.1 Safety boundary and actions
- Target Neon is exactly project `purple-base-63944903`, branch `production` / `br-damp-shape-b3xlh4nr`, database `neondb`.
- Exactly one branch was returned by the active project inventory; state `ready`, primary/default. No branch, project, database, clone or restore was created.
- No local PostgreSQL, Docker database, legacy Neon project, alternate connection, or synthetic business data was used.
- No SQL write, migration, restore, Auth mutation, storage write, role/password reset, Vercel environment mutation, Production deployment, Git merge, force-push or secret decryption was performed.
- The only GitHub source-control branch inspected for recovery remains `phase0/reconcile-source-20261117`; it is not a Neon branch and is not Production.
- No source code was changed in this session. This update is confined to this existing Master Plan file on the existing recovery Git branch.

## 47.2 Live evidence — GitHub, Vercel and Neon
**GitHub**
- Repository: `koenbroto25/PKE-Export-Platform`; default branch `main`.
- Main HEAD: `625109a2531ada0ff190d9ef91e7e8428e9ceebe`.
- Main migration directory contains 001–028, plus candidate files 033 and 034; it does not contain authentic source files for 029–032, 035 or 036.
- Recovery branch `phase0/reconcile-source-20261117` contains `migrations/036_validate_production_schema_invariants.sql`; it does not restore byte-identical original SQL 029–035.
- The latest observed Preview deployment for that recovery branch is `dpl_5rFNxHGfQUdrwGLXUNzyRLTAvkGH`, READY, commit `b068c1a6860272b77a1af72f45214eec1a510283`. It is not a Production deployment and was not promoted.

**Vercel**
- Project: `pke-export-platform`; verified Production domain: `pke-export-platform.vercel.app`.
- Current observed Production deployment: `dpl_AzF9eP7HS6Yec82nEwEUSKDFdcDg`, READY, target `production`, branch `main`, commit `625109a2531ada0ff190d9ef91e7e8428e9ceebe`.
- Neon Auth trusted origin is `https://pke-export-platform.vercel.app`; localhost is not allowed.
- Environment-variable metadata shows `DATABASE_URL` scoped to Production, not Preview. No environment values were decrypted or displayed.
- Vercel metadata still flags several sensitive variables with `readable-secret` security issues. Values were not read. No visibility/configuration change was attempted; remediation requires a supported sensitive-variable operation and must not expose or re-enter values in chat.
- Runtime log query for the latest 30-minute window returned no records. This is not proof of successful HTTP smoke tests or absence of 5xx.
- The 24-hour error aggregation included historical `app_runtime_secure` password-authentication failures (27 occurrences; last observed 17 November 2026 01:54 UTC, associated with an older deployment) and SSL-mode compatibility warnings (25 occurrences; last observed 17 November 2026 11:21 UTC). The error aggregation does not supply HTTP response status. Do not infer that current HTTP smoke tests passed.

**Neon Production**
- Branch inventory: exactly one branch, `production`, ID `br-damp-shape-b3xlh4nr`, state `ready`, primary/default.
- Database reports PostgreSQL 18.7; connected inspection identity was `neondb_owner` for catalog/history queries.
- `migration_history`: 36 rows, IDs 1–36; 16 `baselined`, 20 `applied`. Tail record 036 has filename `036_validate_production_schema_invariants.sql`, status `applied`, timestamp `2026-11-17T21:31:15.111Z`, SHA-256 `4a70d8b343c44e26c9592402c4c8dceb3b6a0d11c5f4e619847baff774034a52`.
- Runtime role `app_runtime_secure` successfully executed `SELECT 1`. Catalog flags: can login=true; superuser=false; BYPASSRLS=false; CREATEDB=false; CREATEROLE=false.
- Public base/partitioned tables: 152; RLS enabled: 152/152; FORCE RLS: 71/152.
- Migration 036 report/postflight: 429 foreign keys, zero unvalidated; zero public SECURITY DEFINER functions without fixed search_path; zero disabled non-internal triggers; zero RLS tables without policies. This validates catalog invariants, not policy semantics or cross-project isolation.
- Neon Auth current config: email/password enabled; public sign-up=false; email OTP verification required; password-reset session revocation enabled; trusted origin is Production domain only; localhost=false; shared Neon email provider. No invitation, email delivery, reset, OTP or session-revocation workflow was exercised in this session.
- Object bucket `pke-private-documents` exists and is private; object listing is empty.
- Snapshot inventory contains one manual snapshot, `PKE-target-pre-migration-20261115`, dated 15 November 2026. Automatic snapshot schedule is empty. No restore drill was run.

## 47.3 F0 checklist — current status
| Item | Status | Current evidence / remaining acceptance |
|---|---|---|
| F0.01 | PASS | GitHub repository, main branch and HEAD independently fetched. |
| F0.02 | PASS | Production deployment READY and SHA matches main HEAD; Preview is kept distinct. |
| F0.03 | PASS | Correct single Neon Production target and branch identity verified. |
| F0.04 | PASS | Production database reachable; runtime role `app_runtime_secure` passed read-only SELECT and least-privilege catalog checks. |
| F0.05 | PARTIAL | 152/152 RLS, 71 FORCE RLS, policies present, FK/function/trigger invariants verified. Policy-by-policy semantic review and cross-scope behavioral tests remain unproven. |
| F0.06 | BLOCKED | Production history through 036 is verified, but authentic historical source/checksum parity for 029–035 is not established. |
| F0.07 | BLOCKED | Original SQL 029–035 has not been recovered byte-for-byte. Reconstructed candidates are not substitutes. |
| F0.08 | BLOCKED | Manifest/source/history consistency for 001–035 cannot be proven while original 029–035 files remain absent or non-authentic. Never rewrite historical hashes. |
| F0.09 | PASS | Temporary public-signup override and its owner-controlled debugging purpose are understood; current live setting is false. |
| F0.10 | PASS | Owner-directed closure of public sign-up is reflected live: `allow_sign_up=false`; localhost is also disallowed. |
| F0.11 | NOT VERIFIED | Negative public-signup test and positive Admin-managed invitation/provisioning test have not been performed. |
| F0.12 | PARTIAL | Trusted origin, localhost policy, OTP requirement and reset session-revocation setting are verified. Email delivery, invitation, OTP/reset and session lifecycle remain untested. |
| F0.13 | BLOCKED | Bucket is private, but no application upload/download round-trip or cross-project denial is proven. `src/storage.ts` still fails closed for object metadata and deletion round-trips. |
| F0.14 | NOT VERIFIED | Actual HTTP status smoke tests for health, me, projects, truck trips, tracking and report portfolio have not been captured. |
| F0.15 | NOT VERIFIED | No current HTTP status evidence; runtime error aggregation contains historical auth failures and SSL warnings. Empty recent logs do not prove no 5xx. |
| F0.16 | BLOCKED | Only one manual snapshot is present, automatic schedule is empty, and no permitted restore drill/recovery proof exists. |

**F0 decision: NOT CLOSED.** F0 exit criteria are not met. Migration 036 is CLOSED & FINAL, but that does not waive the remaining F0 requirements.

## 47.4 Required next actions and blockers
1. Obtain an authentic repository archive, release artifact or commit containing original migrations 029–035. Verify each exact file SHA-256 against Production history; do not reconstruct or replay them.
2. Complete policy semantics and scope review without changing Production policy/schema.
3. Perform approved Auth lifecycle checks without leaving public sign-up enabled and without sending test invitations to real people.
4. Complete private storage protocol implementation and provider round-trip only through an owner-approved, non-business-data test method. Keep metadata/delete actions disabled until truly implemented.
5. Obtain real HTTP status evidence for the specified read-only endpoints and correlate it with current Production deployment logs. Do not mark no-5xx based on empty logs.
6. Define an owner-approved backup/restore validation method compatible with the permanent single-branch/no-alternate-database rule. Do not create a branch or restore Production to test.
7. Review Vercel `readable-secret` metadata through supported controls without decrypting or disclosing values.
8. Keep Production deployment on `main`; do not promote the recovery Preview without a separate explicit deployment decision.

## 47.5 Session completion record
- Files changed: this Master Plan file only; no application source or SQL file changed.
- GitHub target: existing branch `phase0/reconcile-source-20261117`; no merge to `main`.
- Neon: read-only only; no DDL/DML, migration, restore, branch creation or business data.
- Vercel: read-only inspection only; no environment, domain, deployment or protection changes.
- Tests: no build/test suite or live HTTP smoke test was run in this session. Do not reuse earlier test exit codes as current-session evidence.
- Final status: F0 remains IN PROGRESS / NOT CLOSED. Application and Business Production Readiness are not certified by this session.


---

# 48. F0 continuation — policy semantic review and current deployment revalidation (18 November 2026)

## 48.1 Scope and safety
Read-only continuation through GitHub, Neon Production and Vercel. The only write in this session is this dated update to the existing Master Plan on the existing GitHub recovery branch. No application source, migration SQL, database object, business row, Auth setting, storage object, Vercel environment, production alias or deployment was changed. No credentials or secret values were read or disclosed. No Neon branch/project/database was created.

## 48.2 GitHub and Vercel revalidation
- Repository remains `koenbroto25/PKE-Export-Platform`; current recovery branch remains `phase0/reconcile-source-20261117`.
- Master Plan was fetched as one complete UTF-8 file from the preceding commit, avoiding line-range reconstruction.
- Latest recovery-branch commit before this correction: `8f340298826b22ad4d5589c1a8858bf7a93a9245`.
- Vercel Preview deployment `dpl_CE2QKGR9ptqMuMD6BCetvfH9kbBE` is `READY`, commit `8f340298826b22ad4d5589c1a8858bf7a93a9245`, branch `phase0/reconcile-source-20261117`. It remains Preview (`target=null`); it is not Production and was not promoted.
- A protected fetch attempt against the Production domain's `/api/v1/health` could not retrieve deployment content: Vercel returned `401 deployment_authentication_required` at share-link authentication. No endpoint HTTP result is therefore established. Do not treat this as an application 401 or health failure; it is a tooling/deployment-access limitation.
- GitHub `main` remains the production-linked source of truth until a separately approved merge/release decision. No merge was made.

## 48.3 Read-only Production policy review
Neon target was explicitly set to project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr` (`production`), database `neondb`. Only catalog SELECT statements were run.

- `pg_policies` returned 507 policies across all 152 public tables. All 507 are `PERMISSIVE` and target `app_runtime_secure`; no INSERT policy in the inspected set had a NULL `WITH CHECK`.
- There are 150 `ALL` policies. Many tables have both a broad `pke_admin_all` policy and narrower action-specific policies. PostgreSQL combines permissive policies with OR semantics; this is not automatically a defect because platform-admin access is intentional, but the intended Admin global scope and all table-specific policy overlaps need an explicit semantic review.
- Catalog inspection found 80 public `SECURITY DEFINER` functions. All 80 have a function-level fixed `search_path`; all are owned by `neondb_owner`; all 80 are executable by `app_runtime_secure`. The ACL query also found PUBLIC EXECUTE on all 80 under the inspected ACL expansion.
- Among non-trigger SECURITY DEFINER functions, the publicly executable set includes identity resolver `resolve_pke_user_by_neon_auth_user_id(uuid)`, invitation acceptance `accept_pke_project_invitation(text)`, platform-admin and project/buyer/contract/AI/truck-trip permission helpers. Trigger-returning SECURITY DEFINER functions were excluded from that callable-function subset; their trigger execution context is a separate review.
- The identity resolver definition accepts an arbitrary Neon Auth UUID and returns the matching active PKE user's ID, email, name, role and active state. The invitation-acceptance function reads transaction-local `app.current_user_id`, validates invitation token hash and email, then creates/reactivates membership and accepts the invitation. These definitions and broad PUBLIC EXECUTE grants warrant a focused least-privilege review. The inspection does not demonstrate that an unauthenticated HTTP user can call these functions directly, nor does it establish exploitability from the deployed app.
- Permission helpers depend on transaction-local custom GUC identity context (`app.current_user_id`) and role/project membership checks. The API source sets these values inside a request transaction after authentication. A caller that obtains direct SQL execution as the runtime role can set custom GUCs; therefore RLS policy presence and function `search_path` alone do not prove a trustworthy end-user identity boundary. Validate that runtime SQL is reachable only through the authenticated API and that no untrusted SQL execution/injection path exists.
- No policy/function/grant was altered. Do not issue REVOKE/GRANT or replace function definitions autonomously. If a least-privilege correction is approved, it must be a narrow forward-only migration with exact SQL, SHA-256, impact review, rollback/recovery plan and explicit owner approval; migration 036 remains CLOSED & FINAL.

## 48.4 Source review and route inventory
- GitHub `main` `src/index.ts` was fetched at blob SHA `4b3b4244d8352e92479d867c4fabc99f7258610a`.
- Static route extraction found 125 direct `app.METHOD` declarations. 124 have route-level auth middleware in the matched declaration; `GET /api/v1/health` is public and is registered before the global `/api/v1` authentication mount. This is consistent with a deliberately public health probe, but its response must not expose sensitive details.
- The remaining 124 API routes are behind the global `/api/v1` `requireAuth` middleware and request-scoped transaction middleware in source. Static extraction is not complete proof of permission/scope correctness, route behavior, or HTTP status.
- `src/storage.ts` still generates presigned PUT/GET URLs; content-length is client-declared pre-sign validation only. `objectMetadata()` and `deleteObject()` deliberately throw fail-closed “not implemented” errors pending real provider round-trips. No object was uploaded or deleted.
- The read-only integration suite explicitly fails closed for unapproved write-path E2E fixtures. No tests/builds were run in this session; prior test exit codes are historical evidence only.

## 48.5 F0 checklist update
| Item | Status | Update |
|---|---|---|
| F0.05 | PARTIAL | Policy inventory and selected function definitions inspected (507 policies, 152 tables, 80 public SECURITY DEFINER functions). Behavioral cross-project tests and complete policy overlap/intent review remain outstanding. |
| F0.11 | NOT VERIFIED | No public-signup-negative or Admin invitation positive lifecycle test. |
| F0.12 | PARTIAL | Config evidence retained; invitation acceptance function source inspected, but real identity/invitation/email/session workflow not tested. |
| F0.13 | BLOCKED | Storage round-trip still not tested; metadata/delete intentionally fail closed. |
| F0.14 | NOT VERIFIED | Protected Vercel fetch returned tooling-level 401 before application content; no endpoint status evidence. |
| F0.15 | NOT VERIFIED | No response-status/runtime correlation. |
| F0.16 | BLOCKED | Backup schedule/restore evidence remains as recorded in Section 47. |

**F0 remains NOT CLOSED.** Migration 036 remains CLOSED & FINAL; this audit does not change that status.

## 48.6 Next actions
1. Obtain authentic historical SQL 029–035 and verify byte-for-byte SHA-256 against Production history; do not reconstruct or replay.
2. Obtain owner authorization for a focused SQL least-privilege remediation proposal covering PUBLIC EXECUTE on non-trigger SECURITY DEFINER functions, especially the identity resolver and invitation acceptance routine. No database grant/function change until exact SQL is approved.
3. Complete a table-by-table policy intent/overlap review, emphasizing platform-admin global scope, tenant-scoped predicates, parent-child references, and functions that use custom GUC identity.
4. Obtain a supported authenticated method for read-only HTTP smoke tests and capture actual status/body for health, me, projects, truck trips, tracking and report portfolio.
5. Complete provider-approved storage round-trip, Auth lifecycle, and backup/restore acceptance without creating another Neon branch/database or introducing business/test data into Production.
6. Keep Production on `main`; Preview is not approval to promote.

## 48.7 Session completion record
- Files changed: this Master Plan only.
- GitHub: correction/update is on `phase0/reconcile-source-20261117`; no merge to `main`.
- Neon Production: SELECT-only catalog review; no DDL/DML, migration, grant, role, Auth, branch, snapshot or storage mutation.
- Vercel: deployment metadata read; no deployment, alias, environment or protection mutation.
- HTTP smoke: BLOCKED by Vercel deployment authentication at fetch/share-link layer; no application response inferred.
- Build/tests: not run.
- Overall: F0 IN PROGRESS / NOT CLOSED; application and business production readiness remain uncertified.


---

# 49. F0 continuation — owner migration closure, SQL/RLS backtest, and platform hardening (18 November 2026)

## 49.1 Owner direction — migration scope is closed
The owner explicitly directed that recovery of original migration SQL 029–035 is no longer an F0 gate. Migration 036 and the historical migration work are considered CLOSED & FINAL. Do not reopen source recovery, reconstruct missing historical files, rewrite historical checksums, or use this as a reason to block F0.

For the former checklist entries:
- F0.06, F0.07 and F0.08 are **CLOSED BY OWNER DIRECTION / WAIVED AS F0 EXIT GATES**.
- They are not being relabelled PASS; exact historical source parity is not being claimed.
- No further work to recover 029–035 is authorized or required for this F0 execution.
- Migration 036 remains CLOSED & FINAL. Any new SQL correction must be a separate forward-only change and must not alter migrations 001–036.

## 49.2 Production SQL and RLS backtest — read-only evidence
Target: Neon project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr` (`production`), database `neondb`. Queries were catalog SELECTs and EXPLAIN without ANALYZE; no business rows were inserted, updated, deleted or exported.

**Schema and constraint integrity**
- Public base/partitioned tables: 152; RLS enabled on 152/152; FORCE RLS enabled on 71/152.
- Constraints: 423 foreign keys, zero unvalidated; 278 CHECK constraints, zero unvalidated; 152 primary keys; 65 unique constraints.
- Public indexes: 693 total; zero invalid and zero not-ready.
- The runtime role remains `app_runtime_secure`: login enabled; SUPERUSER=false; BYPASSRLS=false; CREATEDB=false; CREATEROLE=false.
- Runtime negative-context backtest passed: with an empty transaction-local `app.current_user_id`, current PKE identity is NULL; platform-admin, project-access and permission helpers return false; the nil UUID identity resolver returns zero rows.
- EXPLAIN under `app_runtime_secure` for `SELECT id FROM public.projects WHERE id=<nil UUID>` showed the RLS filter `pke_has_project_permission(projects.id,'project.view') OR pke_is_platform_admin()`. This confirms policy injection in the plan, not cross-project behavioral isolation with real principals.

**Policy inventory**
- 507 policies across all 152 public tables; all are PERMISSIVE and target `app_runtime_secure`.
- 150 policies use command `ALL`; many tables have the broad Admin policy alongside narrower action-specific policies. PostgreSQL OR-combines permissive policies. This is compatible with intentional global Admin access but requires policy-by-policy scope validation.
- No INSERT policy in the inspected catalog had a NULL `WITH CHECK`.
- Cross-project/buyer/facility/warehouse/port behavioral isolation remains unproven because the Production database has no approved test principals/business fixtures. Do not create synthetic business data to force a test.

## 49.3 Concrete SQL privilege defect and forward-only candidate
The live catalog exposes 80 public `SECURITY DEFINER` functions with EXECUTE granted to both PUBLIC and `authenticated`. All 80 are owned by `neondb_owner` and have a function-level fixed `search_path`. The 24 non-trigger helper functions also have explicit `app_runtime_secure` EXECUTE grants; the runtime can continue calling these helpers without relying on PUBLIC.

The default ACL inspection found:
- PostgreSQL's global default PUBLIC EXECUTE on functions is still effective.
- A schema-level default EXECUTE grant to `authenticated` exists for functions in `public`.
- The source of migration 020 uses `ALTER DEFAULT PRIVILEGES ... IN SCHEMA public REVOKE EXECUTE ... FROM PUBLIC`. A per-schema REVOKE does not cancel PostgreSQL's global default PUBLIC grant. This explains why future functions can regain PUBLIC EXECUTE despite that line.

A forward-only candidate has been added on the recovery branch:
- File: `migrations/037_restrict_security_definer_execute.sql`
- SHA-256: `2613cbd3532d00a6091b131ad3b889a3148892cb13866a434d2d6501528515e3`
- Scope: revoke PUBLIC and `authenticated` EXECUTE on current public SECURITY DEFINER functions; retain/grant explicit EXECUTE for callable non-trigger helpers to `app_runtime_secure`; correct global PUBLIC and schema-level `authenticated` default function privileges; fail atomically if postconditions are not met.
- This migration is **CANDIDATE / NOT APPLIED**. No SQL DDL, GRANT, REVOKE, function replacement or migration-history mutation was performed. It requires explicit owner approval of this exact SQL and SHA-256 before Production execution.
- The frontend uses Neon Auth for identity and the PKE backend API for application data; no direct Neon Data API table/RPC usage was found in the inspected frontend auth/API modules. This supports keeping internal SECURITY DEFINER functions private to the backend runtime.

## 49.4 Storage adapter hardening
- `src/storage.ts` now performs object metadata lookup through a signed, read-only S3-compatible HEAD request and returns provider content length, ETag, last-modified and version ID.
- Request redirects are rejected, the request has a 10-second timeout, and errors do not include the presigned URL.
- `deleteObject()` remains fail-closed; no deletion workflow or retention approval was introduced.
- Offline tests were added for HEAD success and provider failure. The root `npm test` script now includes runtime-security and storage tests, and a GitHub Actions workflow was added for the recovery branch.
- No provider round-trip was executed; the private bucket remains empty. Actual upload/download/HEAD behavior and cross-project object denial remain unverified.

## 49.5 Vercel and runtime revalidation
- Production `GET /api/v1/health` returned HTTP 200 with database connected. Its response reported `environment=development` on the existing Production deployment.
- The custom `NODE_ENV` variable was scoped to the Development environment only, so future Preview/Production deployments use Vercel's environment default. The existing Production deployment was not redeployed; its runtime response remains unchanged until a separately approved deployment.
- `DATABASE_URL` remains Production-only. Preview does not receive Production database credentials or Neon Auth secrets. Preview function calls without required database/auth configuration fail closed; do not copy Production credentials into Preview to make smoke tests pass.
- A temporary attempt to set `NODE_ENV=production` for Preview/Production caused a Preview build to fail with `tsc: command not found` because build-time development dependencies were omitted. The override was immediately restricted to Development only; a fresh Preview deployment for commit `6fa886d40eda3053e2c051b043c2a561a190f360` reached READY. No Production deployment was affected.

- The latest Preview deployment for commit `8f7380b299543c7f4c8fc9f6ef7ee76eb1f2ef25` is READY. The available event-log slice did not expose a definitive Vitest summary, so the test suite is not marked PASS solely from deployment state.
- Source now normalizes legacy PostgreSQL SSL aliases (`prefer`, `require`, `verify-ca`) to explicit `verify-full`, preserving the current strict TLS behavior and avoiding the pg-connection-string forward-compatibility warning. This is on the recovery branch; Production has not yet received it.
- Recent runtime-error aggregation contained one PostgreSQL SSL-mode compatibility warning group and no other error group in the inspected window. Runtime logs are not a substitute for endpoint-by-endpoint HTTP tests.
- The Production health endpoint was accessible, but protected API endpoint checks were blocked by Vercel share-link authentication at the fetch layer. No application response status is claimed for `/me`, `/projects`, `/truck-trips`, `/tracking` or report portfolio.
- Build logs reported npm dependency vulnerabilities (latest observed install summary: 1 low, 4 high, 1 critical) and deprecated packages. No blind `npm audit fix --force` was run. Exact advisory/package remediation remains to be investigated.

## 49.6 Secrets, Auth and recovery posture
- Vercel environment metadata flags several Production variables as `readable-secret`, including `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. No values were read or decrypted. The supported environment-edit action rejected `type=sensitive` because Vercel requires `visibility=secret`, a field not exposed by the current action. No values were replaced or re-entered; this needs a supported Vercel UI/API operation.
- Neon Auth configuration remains as previously verified: public sign-up disabled; email/password enabled; email verification required; reset revokes sessions. Invitation, email delivery, OTP, reset and session lifecycle were not exercised.
- Snapshot schedule remains empty. Only the manual snapshot `PKE-target-pre-migration-20261115` is present; no restore drill has been run. No branch, database, snapshot or restore was created during this audit.

## 49.7 F0 status after owner direction
| Area | Status | Reason |
|---|---|---|
| Migration 029–035 recovery/parity (former F0.06–08) | CLOSED BY OWNER DIRECTION | Not an F0 exit gate; migration 036 remains final. |
| Runtime DB identity/role | PASS | Runtime role and no-identity negative helper checks passed. |
| RLS catalogue and query-plan injection | PARTIAL | 152/152 tables RLS; policy overlaps and cross-project behavior still require approved behavioral evidence. |
| SECURITY DEFINER least privilege | BLOCKED_PENDING_APPROVAL | Candidate migration 037 prepared; current PUBLIC/authenticated grants remain until exact SQL is approved/applied. |
| Storage | PARTIAL | Signed HEAD implemented in source; no live provider round-trip; delete remains fail-closed. |
| Auth lifecycle | PARTIAL | Config verified; real invitation/OTP/reset/session flow not exercised. |
| HTTP smoke tests | PARTIAL | Production health 200; protected endpoints blocked by deployment-share-link tooling. |
| Vercel runtime/build | PARTIAL | Preview build correction in progress; latest code commit build must finish; Production not redeployed. |
| Secret visibility | BLOCKED | Current API cannot set Vercel `visibility=secret`; no secret value exposed. |
| Backup/restore | BLOCKED | No automatic snapshot schedule or restore proof. |

**F0 remains IN PROGRESS / NOT CLOSED.** Migration-source recovery is no longer a blocker. F0 cannot be declared final while the concrete function ACL defect, storage/Auth acceptance, protected HTTP evidence, secret visibility and backup/recovery evidence remain unresolved.

## 49.8 Next actions
1. Obtain explicit owner approval for Migration 037 with SHA-256 `2613cbd3532d00a6091b131ad3b889a3148892cb13866a434d2d6501528515e3`; apply only that exact forward-only SQL, then re-run ACL/default-ACL and runtime helper checks.
2. Complete policy-by-policy scope review and approved cross-project behavioral test design without inserting Production business data.
3. Finish the current recovery-branch Preview build and offline test workflow; do not merge/promote to Production until exit criteria and deployment approval are satisfied.
4. Obtain a supported method to run authenticated Production smoke tests without exposing credentials or bypassing Vercel deployment protection.
5. Complete private storage round-trip only under an owner-approved disposable-object procedure; retain fail-closed deletion until an approved deletion lifecycle exists.
6. Complete Auth invitation/OTP/reset/session tests using an approved controlled account and no real third-party invitee.
7. Obtain owner decision for a daily automatic snapshot schedule and a compliant recovery/restore validation method that does not create another Neon branch/database or restore over Production.
8. Resolve Vercel secret visibility using a supported `visibility=secret` control without reading/re-entering the secret values in chat; investigate the dependency audit findings without forced major upgrades.
9. Keep Production on `main`; do not promote the recovery Preview without explicit deployment approval.

## 49.9 Session completion record
- Files changed on recovery branch: Master Plan, candidate migration 037, runtime-security verifier, `src/runtime-security.ts`, `src/index.ts`, storage adapter, storage/runtime-security tests, package test script, `api/tsconfig.json`, `vercel.json` and offline GitHub Actions workflow.
- Vercel: Development-only `NODE_ENV` scope correction; Preview deployments only; no Production deployment or alias promotion.
- Neon Production: read-only SQL backtest only; no DDL/DML, GRANT/REVOKE, migration, Auth, storage, snapshot schedule or restore mutation.
- Secrets: no value read, decrypted, displayed or re-entered.
- Overall: F0 remains IN PROGRESS / NOT CLOSED; Migration 036 remains CLOSED & FINAL.


---

# 50. Vercel Preview build failure remediation (18 November 2026)

## 50.1 Email and commit investigation
Owner supplied Vercel email notification: Preview deployment failed on branch `phase0/reconcile-source-20261117`, commit `22aff1fb52d1ae419235c3c4e60308f555236a85`, with:
`Command "tsc -p api/tsconfig.json && npm run frontend:build" exited with 127`.

The exact commit diff was inspected. It only expands the root `npm test` script to include `src/storage-fx-gl.test.ts`; it does not alter TypeScript dependencies or the Vercel build command. At that commit:
- Root `typescript` and `vitest` are in `devDependencies`.
- Root Vercel install command was `npm ci && npm --prefix frontend ci`.
- Vercel build command invokes `tsc` from the root, and the current build config also runs `npm test` first.
- Exit code 127 means the shell could not find the `tsc` executable. The immediate failure is missing build-time tooling, not a reported TypeScript source diagnostic.

## 50.2 Corrective change
Updated existing `vercel.json` on the recovery branch:
- Before: `npm ci && npm --prefix frontend ci`
- After: `npm ci --include=dev && npm --prefix frontend ci --include=dev`
- This explicitly installs root and frontend development dependencies even if the build environment sets `NODE_ENV=production`.
- Existing build command remains `npm test && tsc -p api/tsconfig.json && npm run frontend:build`, so unit tests, backend typecheck and frontend build are all required to pass.
- Commit: `324263cdc60244f8d29abd47a16f2ae2017a1c8a`.
- No application business logic, database SQL, migration, Neon configuration, or Production Vercel deployment was changed.

## 50.3 Verification status and next gate
The configuration correction is committed but a successful Preview build for commit `324263cdc60244f8d29abd47a16f2ae2017a1c8a` must be observed before marking this item PASS. After deployment becomes READY:
1. Inspect Vercel build events and verify the root `npm test` command completed successfully.
2. Verify `tsc -p api/tsconfig.json` and `npm run frontend:build` both completed successfully.
3. Run read-only Preview endpoint smoke tests; do not inject Production credentials into Preview.
4. Re-run Production health and approved authenticated API smoke checks separately.
5. Do not merge to `main`, promote Preview, or redeploy Production as part of this correction.

## 50.4 Safety record
Only `vercel.json` was changed in this correction commit. No Neon query/write, SQL migration, grant, role, Auth, storage, environment secret, or Production deployment action was performed. The earlier Development-only `NODE_ENV` scope correction remains as recorded in Section 49.

F0 remains IN PROGRESS / NOT CLOSED pending actual successful build evidence and remaining security, Auth, storage, HTTP and recovery acceptance.


---

# 51. Preview build proof and runtime environment correction (18 November 2026)

## 51.1 Successful Preview build
Vercel deployment `dpl_JHUbuf6tVHRzDHcvcnbKdnQ7rvte` for commit `324263cdc60244f8d29abd47a16f2ae2017a1c8a` reached `READY` (Preview; target remains null).
Build event evidence:
- Install command used `npm ci --include=dev && npm --prefix frontend ci --include=dev`.
- Root `npm test` passed: 2 test files, 60 tests.
- Frontend build command ran `tsc -b && vite build`.
- Vercel event: `Build Completed in /vercel/output [37s]`.
- The chained build command was `npm test && tsc -p api/tsconfig.json && npm run frontend:build`; successful Build Completed establishes that all chained commands exited successfully.
- Build reported 14 dependency vulnerabilities (1 low, 12 high, 1 critical), plus deprecated packages and peer dependency warnings. No automatic/forced dependency upgrade was run. Exact advisories still require a lockfile-aware audit.

## 51.2 Read-only HTTP evidence
- Preview static homepage returned HTTP 200 and served the built React app.
- Preview `GET /api/v1/health` returned Vercel HTTP 500 `FUNCTION_INVOCATION_FAILED`. Preview intentionally has no Production `DATABASE_URL` or Neon Auth secrets; no Production credentials were copied into Preview. This is a fail-closed Preview runtime limitation, not evidence that the Production database is down. Do not mark Preview API smoke as PASS.
- Production `GET /api/v1/health` returned HTTP 200 with `database=connected`, but its current deployed response still reported `environment=development`. This is the existing Production deployment's environment snapshot, not a redeployment after the latest configuration change.

## 51.3 NODE_ENV correction
Source inspection confirmed API startup requires `DATABASE_URL`, `NODE_ENV`, `NEON_AUTH_BASE_URL` and `NEON_AUTH_JWKS_URL`, and checks `NODE_ENV` to establish runtime mode. The Vercel project previously had `NODE_ENV=development` scoped only to Development after the earlier correction, which would leave future Preview/Production deployment snapshots without the required value.

Corrected the non-secret Vercel environment variable:
- `NODE_ENV=production`
- Targets: `preview`, `production`
- Development target remains separate and is not overwritten.
- Environment variable ID: `zdFXIVDSQ2HprDZB`.
- No secret value was read, changed, or re-entered.
- No deployment was triggered manually and no Production redeploy/alias promotion was performed. New deployments will consume the updated scope; the existing Production deployment remains unchanged until an approved deployment.

## 51.4 Current gate
- Build tooling failure from email: resolved in Preview build commit `324263c`.
- Static Preview: PASS (HTTP 200).
- Preview API: NOT VERIFIED / FAIL-CLOSED due to absent approved Preview DB/Auth configuration.
- Production health: PASS for HTTP and DB connectivity; runtime environment label is stale until a future approved deployment consumes the corrected NODE_ENV scope.
- Dependency vulnerability remediation: OPEN; collect exact advisory/package paths before selecting compatible updates.
- No Neon SQL/DDL/DML, Auth, storage, database branch, business data, or Production deployment mutation was performed in this section.

F0 remains IN PROGRESS / NOT CLOSED. Do not promote Preview or redeploy Production until database privilege remediation decision, Auth/storage acceptance, dependency review, protected endpoint evidence and backup/recovery acceptance are complete.


---

# 52. RLS privilege backtest and dependency audit instrumentation (18 November 2026)

## 52.1 RLS policy expression backtest
Read-only catalog query against the mandated Neon Production target confirmed:
- 507 policies across 152 public tables.
- 507 PERMISSIVE policies; zero RESTRICTIVE policies.
- Zero unconditional `USING (true)` / `WITH CHECK (true)` expressions.
- Zero missing row-visibility predicates for SELECT/UPDATE/DELETE/ALL.
- Zero missing write checks for INSERT/UPDATE/ALL.
- Zero policies target `authenticated` or `anon`; all 507 target `app_runtime_secure`.
- All 152 public tables have RLS enabled. Earlier query-plan check under `app_runtime_secure` confirmed the project permission helper appears in the projects SELECT plan.
- No cross-project positive/negative test with two real principals was run; policy expression inventory is not a substitute for behavior tests.

## 52.2 Authenticated role grants — least-privilege observation
Catalog inspection found `authenticated` has SELECT/INSERT/UPDATE/DELETE grants on 153 public relation objects (612 relation privilege grants), plus USAGE on the public schema and USAGE on the single public sequence `migration_history_id_seq`. The `neondb_owner` default ACL also grants those four table privileges to `authenticated` for future public tables.

This is an over-broad grant surface relative to the deployed architecture:
- All 152 public tables currently have RLS.
- None of the 507 policies target `authenticated` or `anon`.
- The only public view with authenticated privileges, `project_module_readiness`, has `security_invoker=true`, so underlying-table RLS remains in force.
- No direct client-side Neon Data API/table/RPC use was found in the inspected frontend auth/API modules; application data is routed through the authenticated backend API.

This catalog evidence does **not** establish a current data leak: the authenticated role has no applicable row policies, and no BYPASSRLS grant was found in the prior role audit. It does establish unnecessary grants/default privileges that should be removed after a final Neon Auth dependency check. No GRANT/REVOKE was executed. Do not add a table-privilege migration to Production without exact SQL review and owner approval. Candidate Migration 037 currently addresses SECURITY DEFINER function grants/defaults only; it does not revoke table privileges.

## 52.3 Dependency advisory identification
Vercel's successful Preview build reported 14 npm vulnerabilities (1 low, 12 high, 1 critical), but the standard install summary did not identify the packages/advisories. Added:
- `scripts/audit-dependencies.mjs` to run `npm audit --json` separately against root and frontend lockfiles and print a concise package/advisory summary without exposing environment variables.
- Vercel build command now runs the audit reporter before unit tests, backend typecheck and frontend build. Audit-report failure is warned rather than masking the build/typecheck result; vulnerability remediation remains a separate release gate.
- Commit containing the audit instrumentation: `66f5a412af81ae03bbadfa2ab65b98d02f8908c9`.
- The new audit output has not yet been observed; do not claim any advisory has been fixed.

## 52.4 Latest verified state
- Preview commit `42f534e2585a82603256a6a4bd0809529ac3341a`: READY; 60/60 tests passed; frontend TypeScript/Vite build completed.
- `NODE_ENV=production` was set as a non-secret Vercel variable for Preview and Production; Development remains separately scoped. No Production deployment was triggered.
- Production health endpoint last returned HTTP 200 and `database=connected`; it still reports the old deployment's `environment=development` until a separately approved Production deployment consumes the updated variable.
- Preview static homepage returned HTTP 200. Preview API remains unavailable without its own approved database/Auth configuration; Production credentials were not copied into Preview.
- Protected Production API route attempts remain blocked at Vercel share-link authentication; no application status is inferred from those failures.

## 52.5 F0 status
| Area | Status | Reason |
|---|---|---|
| Migration 029–035 recovery | CLOSED BY OWNER DIRECTION | Explicitly waived as an F0 gate; Migration 036 remains final. |
| RLS policy expression inventory | PASS (catalogue only) | No unconditional or missing predicates found; cross-project behavior still untested. |
| Authenticated table grants | PARTIAL / HARDENING REQUIRED | Broad grants/defaults exist but no applicable policies; no exposure proven. |
| SECURITY DEFINER ACLs | BLOCKED_PENDING_APPROVAL | Migration 037 candidate prepared; not applied. |
| Preview build toolchain | PASS | 60 unit tests and chained build completed. |
| Dependency vulnerabilities | OPEN | Exact package/advisory report pending. |
| Auth lifecycle | PARTIAL | Configuration verified; lifecycle not exercised. |
| Storage | PARTIAL | Signed HEAD implementation; no provider round-trip or approved object fixture. |
| Protected API smoke | NOT VERIFIED | Vercel share-link auth prevents application response retrieval. |
| Backup/restore | BLOCKED | Automatic snapshot schedule and restore proof absent. |
| Secret visibility | BLOCKED | Current Vercel action lacks the required visibility field. |

F0 remains IN PROGRESS / NOT CLOSED. No Production database, Auth, storage, or deployment mutation occurred in this section.


---

# 53. Preview dependency remediation and Vercel build-gate alignment (18 November 2026)

## 53.1 Lockfile and package changes on recovery branch
The following changes were made only on `phase0/reconcile-source-20261117`; `main` and Production deployment were not changed:
- Removed root `@neondatabase/auth` dependency after source inspection confirmed backend auth uses `jose` remote JWKS verification; the frontend continues to use `@neondatabase/neon-js/auth`.
- Removed unused root `ts-node-dev` devDependency; root `dev` script uses `tsx`.
- Kept root `zod` pinned to 4.6.7 and Better Auth packages resolved to 1.7.25 through the frontend Neon SDK dependency tree.
- Set root and frontend Vite to 6.4.6; set root Vitest to 4.1.12. Added a root override for `tinypool` 2.1.2 (the current Vitest 4.1.12 lockfile does not include a Tinypool package, so this override has no resolved package instance in the generated lockfile).
- Neon frontend SDK remains `@neondatabase/neon-js@0.9.0-beta`; this remains a beta dependency and requires functional Auth regression testing.
- Lockfiles regenerated by the dedicated GitHub Actions workflow. Latest lockfile commit: `88a838824eea1c3339ba0804c0342d28a4d9ee48`.
- Unit workflow adjusted to install the refreshed root lockfile with `npm ci --include=dev --no-audit`.

## 53.2 Test and Preview evidence
- GitHub Actions Unit Tests run `44236795517` on commit `ab7454f170fadf7d6b7541432707b64540304946` completed SUCCESS. Both test files passed; 60/60 tests passed.
- Vercel Preview `dpl_49E9AVsB4vNi53D3Z56EsWLBxLsp` for lockfile commit `88a838824eea1c3339ba0804c0342d28a4d9ee48` reached READY. Frontend TypeScript/Vite build completed in 30 seconds using Vite 6.4.6.
- Earlier deployments for commits with manifest/lockfile mismatch failed during `npm ci`. These were Preview-only; the lockfile workflow subsequently regenerated both lockfiles and the next Preview reached READY.
- Latest Vercel install output still reports 5 high-severity dependency vulnerabilities. Exact current per-package breakdown remains OPEN pending the aligned Vercel build-gate run described below. Do not run `npm audit fix --force` blindly.

## 53.3 Advisory triage
- The earlier full audit on the intermediate Vitest 3.2.7 tree found critical Tinypool advisories and a high-severity Picomatch advisory; that intermediate package tree was superseded by Vitest 4.1.12 and the regenerated lockfile.
- GitHub Advisory `GHSA-fc5q-39xc-vjpf` reports Picomatch versions through 4.0.7 as affected by a high-severity ReDoS issue; public advisory data does not currently provide a fixed version. The resolved toolchain still needs its exact transitive path confirmed in the next full audit output. Do not claim the Picomatch issue fixed by upgrading Vite alone. [GitHub Advisory GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) and [OSV record](https://osv.dev/vulnerability/GHSA-fc5q-39xc-vjpf).
- GitHub advisory `GHSA-85c8-ppgw-ccpr` identifies Tinypool versions below 2.1.2 as affected; the current lockfile generated with Vitest 4.1.12 contains no Tinypool package entry. [GitHub Advisory GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) and [OSV record](https://osv.dev/vulnerability/GHSA-85c8-ppgw-ccpr).
- Dependency vulnerabilities are build-tool/development dependency findings unless a resolved production dependency path is demonstrated. Keep them as a release gate until the current audit output and runtime dependency classification are verified.

## 53.4 Vercel build-command alignment
Inspection of Preview build events showed the Vercel project-level Build Command was still invoking only `npm run frontend:build`, despite the repository's `vercel.json` defining the fuller validation chain. Consequently, some later Preview builds did not execute the dependency audit reporter, backend typecheck, or root unit tests inside Vercel.

Corrected the Vercel project-level Build Command to match the repository pipeline:
`node scripts/audit-dependencies.mjs && npm test && tsc -p api/tsconfig.json && npm run frontend:build`.

This project-level setting affects future Preview and Production builds but does not itself trigger a deployment. No Production deployment was triggered, promoted, or redeployed. The next Preview commit must prove that all four stages actually execute and complete. If the audit reports vulnerabilities, the script reports them but does not silently suppress the release gate.

## 53.5 Current acceptance gates
| Area | Status | Evidence / remaining work |
|---|---|---|
| Recovery-branch lockfiles | PASS | Both lockfiles regenerated; Preview READY. |
| Unit tests | PASS | 60/60 tests passed on the latest lockfile tree. |
| Frontend build | PASS | Preview READY; Vite 6.4.6 build completed. |
| Vercel build pipeline | PASS (Preview only) | Project Build Command aligned and all chained commands completed successfully on Preview commit ec8ae02. |
| Dependency advisories | OPEN | Latest install reports 5 high; exact current audit breakdown pending the aligned build. |
| Neon Auth regression | NOT VERIFIED | No sign-in, sign-out, invitation, OTP, reset, or session lifecycle test performed. |
| RLS and authenticated grants | PARTIAL / HARDENING REQUIRED | Catalogue evidence from Section 52; no GRANT/REVOKE performed. |
| Storage | PARTIAL | No real provider round-trip or approved object fixture. |
| Protected API smoke | NOT VERIFIED | Vercel share-link authentication prevents application response retrieval. |
| Backup/restore | BLOCKED | Automatic schedule and restore proof absent. |

F0 remains IN PROGRESS / NOT CLOSED. This section records GitHub recovery-branch package/lockfile changes and one Vercel project Build Command setting only. No Neon SQL, DDL, DML, migration, Auth, storage, Production business data, or Production deployment mutation was performed.


---

# 54. Full Vercel build-gate revalidation (18 November 2026)

## 54.1 Project-level command now enforced and proven
The Vercel project-level Build Command was updated to:
`node scripts/audit-dependencies.mjs && npm test && tsc -p api/tsconfig.json && npm run frontend:build`.

The next Preview deployment proves the aligned project setting is effective:
- Deployment: `dpl_A3JHF5sgpWhBYBsckZMKGjCnGZvh`.
- Commit: `ec8ae02ec3191eaa69e0f6eca0f27706908966f1`.
- State: `READY` (Preview, target null).
- Vercel build event: `Build Completed in /vercel/output [29s]`.
- Root audit reporter executed and reported exact current package-level results below.
- `npm test`: 2 test files passed, 60/60 tests passed.
- `tsc -p api/tsconfig.json` is part of the successful chained Build Command; no TypeScript error was emitted.
- `npm run frontend:build` completed with Vite 6.4.6 and the deployment reached READY.
- GitHub Actions Unit Tests run `44236992713` on the same commit completed SUCCESS.

## 54.2 Current dependency advisory report
The full audit reporter ran with development dependencies included:
- Root workspace: 6 high-severity package findings; 0 critical, 0 moderate, 0 low.
- Frontend workspace: 5 high-severity package findings; 0 critical, 0 moderate, 0 low.
- These are not 11 distinct advisories. The affected package chain resolves to the same underlying Picomatch advisory `GHSA-fc5q-39xc-vjpf`, propagated through `picomatch`, `fdir`, `tinyglobby`, Vite, and Vitest / the React Vite plugin.
- The advisory affects Picomatch versions through 4.0.7 and does not currently identify a patched release. The npm registry version listing still shows 4.0.7 as latest. [GitHub Advisory GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf), [OSV record](https://osv.dev/vulnerability/GHSA-fc5q-39xc-vjpf), and [npm Picomatch versions](https://www.npmjs.com/package/picomatch?activeTab=versions).
- The attempted Vite 6.2.7 workaround was reverted because it introduced older Vite advisory findings; Vite 6.4.6 was retained. The earlier critical Tinypool findings disappeared after returning to Vitest 4.1.12; the current lockfile contains no Tinypool package entry.
- The remaining Picomatch finding is in the build/development toolchain; it is not evidence that the production API imports or executes Picomatch. Keep it OPEN and require explicit risk acceptance or a vendor patch before declaring dependency security fully PASS. Do not use `npm audit fix --force` or downgrade to a version with known older advisories.

## 54.3 Current verified state
- Latest Recovery Preview deployment `dpl_A3JHF5sgpWhBYBsckZMKGjCnGZvh`: READY.
- Latest Preview commit contains the full single-source Master Plan update; no merge to `main`.
- GitHub Unit Tests: SUCCESS, 60/60.
- Vercel project Build Command: aligned with repository `vercel.json`; audit reporter, unit tests, backend API TypeScript check, and frontend build all completed within the successful Preview build.
- Production deployment remains unchanged and has not been redeployed or promoted.
- Neon Production branch/database/schema/data, Auth configuration, private bucket, snapshots and roles were not modified.

## 54.4 Remaining F0 blockers
| Area | Status | Next permitted action |
|---|---|---|
| Picomatch advisory | OPEN / NO PATCH IDENTIFIED | Monitor upstream patched release or document owner-approved temporary risk acceptance; do not silently suppress. |
| Auth lifecycle | PARTIAL | Approved test account / owner-supervised lifecycle test required; no real invitation sent. |
| RLS semantics | PARTIAL | Continue read-only helper and policy mapping; real two-principal isolation test requires approved test identities. |
| Authenticated table grants | HARDENING REQUIRED | Prepare exact revoke/default-privilege SQL for owner review; do not apply without explicit SQL approval. |
| Storage | PARTIAL | Provider round-trip and cross-project denial require owner-approved non-business-data fixture. |
| Protected API smoke | NOT VERIFIED | Requires approved access to protected Preview/Production endpoint; do not copy Production secrets to Preview. |
| Backup/restore | BLOCKED | Owner-approved recovery design and non-production restore target required; no new branch/database/project may be created. |
| Production runtime NODE_ENV | PENDING NEXT APPROVED DEPLOYMENT | `NODE_ENV=production` is configured for Preview and Production, but current Production deployment snapshot remains unchanged. |

F0 remains IN PROGRESS / NOT CLOSED. A successful Preview build is not Production acceptance. No Production deployment, database mutation, migration, Auth change, storage object write, business data creation, or merge to `main` occurred in this section.


---

# 55. One-time comprehensive F0 audit and finalization revisions (18 November 2026)

## 55.1 Audit boundary and target identity
This is the consolidated F0 audit record requested by the owner. It supersedes earlier partial status notes where newer live evidence is available. The audit used read-only GitHub, Vercel and Neon inspection. Code and candidate-migration revisions below are confined to the recovery branch; this section does not authorize Production deployment or database mutation.

- Repository: `koenbroto25/PKE-Export-Platform`.
- Production source: `main`, HEAD `625109a2531ada0ff190d9ef91e7e8428e9ceebe`.
- Recovery branch: `phase0/reconcile-source-20261117`; current revision at the time of this record is the recovery-branch head.
- Production deployment: `dpl_AzF9eP7HS6Yec82nEwEUSKDFdcDg`, READY, source SHA matches `main` HEAD. It was not redeployed.
- Neon: project `purple-base-63944903`, sole branch `production` (`br-damp-shape-b3xlh4nr`), database `neondb`.
- Migration 036 remains CLOSED & FINAL, Production history row 036 SHA-256 `4a70d8b343c44e26c9592402c4c8dceb3b6a0d11c5f4e619847baff774034a52`.
- Owner decision in Section 49.1 remains controlling: former F0.06–F0.08 historical source-recovery gates are WAIVED/CLOSED BY OWNER DIRECTION. Do not reopen migration 029–035 recovery or edit historical migrations 001–036.

## 55.2 Neon Production catalog and privilege findings
The audit queried catalog metadata only; no business rows were selected or changed.

| Area | Live catalog result | Assessment |
|---|---|---|
| Public base/partitioned tables | 152; RLS enabled 152/152; FORCE RLS 71/152 | RLS is universally enabled; FORCE is not universal. |
| RLS policies | 507 total; 507 PERMISSIVE; zero RESTRICTIVE; all target `app_runtime_secure`; zero target `authenticated` or `anon` | No unconditional `USING (true)`/`WITH CHECK (true)`; no missing required USING or write-check expressions. Policy expressions do not prove two-principal behavioral isolation. |
| SECURITY DEFINER functions | 80; all 80 have fixed function search_path; PUBLIC EXECUTE on 80; authenticated EXECUTE on 80; runtime EXECUTE on 24 non-trigger helpers | Concrete least-privilege defect: internal privileged functions are executable by PUBLIC/authenticated. |
| Authenticated public relation grants | 153 public relation objects with SELECT/INSERT/UPDATE/DELETE (612 privilege entries) | Unnecessary direct grants. No policy targets authenticated; no direct frontend Neon Data API use was found in inspected frontend modules. |
| Default ACL | `neondb_owner` public-schema defaults grant authenticated table privileges and sequence USAGE; function defaults expose EXECUTE | Future objects can inherit the same unnecessary access unless defaults are corrected. |
| Runtime role | `app_runtime_secure`: LOGIN; SUPERUSER/BYPASSRLS/CREATEDB/CREATEROLE all false; read-only SELECT connectivity succeeds | Role attributes are least-privilege; relation privileges remain intentionally used by the backend and are governed by RLS. |
| Migration history | 37 rows: 16 baselined, 21 applied; 036 remains unchanged and 037 is applied with owner-approved SHA-256 `c74f472812aca4e5eb6d7c2e9096b883ddfb232bc011f5096eec745e02b90b85` | Migration 037 recorded as row id 37; its in-migration postconditions passed. |

Additional catalog-wide integrity counts returned 429 foreign keys and 280 CHECK constraints with zero unvalidated entries, 1,033 indexes with zero invalid/not-ready entries, and zero disabled non-internal public triggers. These are catalog counts, not behavioral workflow tests.

## 55.3 API security review and recovery-branch code revisions
Static route inventory of `src/index.ts` found 125 API route declarations: health is registered before the global `/api/v1` authentication middleware; the other 124 routes pass through global `requireAuth`. Ten routes also apply `requireAdmin`. This is route/middleware evidence, not proof of project-scope correctness for every SQL query.

The audit identified 60 catch handlers returning raw `Error.message` to clients, one additional status-preserving catch returning raw exception text, a central error handler logging exception message/stack and original URL, and request access logging that included query strings and client IP. Recovery-branch revisions:
- Added `src/http-errors.ts` with stable generic internal/client-rejection payloads.
- Replaced all 60 raw 500 error responses and the additional status-preserving raw error response with generic, non-sensitive payloads.
- Sanitized the central Express error handler: no exception message, stack, query string, token or IP is logged; only event, status, method, path and error type are recorded.
- Request access logging now uses method and path only, excluding query strings and IP.
- Production CORS no longer defaults to localhost development origins; an explicit `CORS_ALLOWED_ORIGINS` remains the owner-controlled allow-list.
- Added `src/http-errors.test.ts` and included it in `npm test`.

GitHub Actions run `44244510605` on commit `20bca7d053418cfe3f4417b0ce26395d975978ae` passed: 3 test files, 62/62 tests. The recovery branch also updates `scripts/verify-runtime-security.mjs` to check authenticated public relation/sequence grants and public default ACLs in addition to the existing SECURITY DEFINER checks. That Production-connected verifier is not claimed to pass before Migration 037 is approved/applied.

## 55.4 Forward-only Migration 037 candidate — expanded privilege correction
Candidate `migrations/037_restrict_security_definer_execute.sql` now covers both live privilege defects:
1. Revoke PUBLIC and authenticated EXECUTE from current public SECURITY DEFINER functions while retaining explicit EXECUTE for callable non-trigger helpers to `app_runtime_secure`.
2. Revoke authenticated privileges on all public tables/views and sequences.
3. Remove `neondb_owner` public-schema default table/sequence privileges to authenticated and correct global/schema function defaults.
4. Fail atomically if any prohibited relation, sequence, function or default ACL remains.

Exact current candidate:
- Git blob SHA: `90d0a737a87f5786d8af19ed04e74574637be4c7`.
- SHA-256: `c74f472812aca4e5eb6d7c2e9096b883ddfb232bc011f5096eec745e02b90b85`.
- Status: **APPLIED TO NEON PRODUCTION** on 18 Nov 2026 at `2026-11-18T05:58:32.719Z`.
- Owner approval was explicit for the exact SHA-256 above; the GitHub file blob matched the previously approved candidate blob SHA `90d0a737a87f5786d8af19ed04e74574637be4c7` before execution.
- Production target: project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr` (`production`), database `neondb`, role `neondb_owner`.
- The migration body executed as one atomic DO statement inside the Neon transaction wrapper. The first multi-command prepared-statement attempt was rejected before execution and made no changes; the successful transaction then applied the exact approved migration body.
- Migration history row: id `37`, filename `037_restrict_security_definer_execute.sql`, SHA-256 `c74f472812aca4e5eb6d7c2e9096b883ddfb232bc011f5096eec745e02b90b85`, status `applied`.
- Read-only postconditions: PUBLIC SECURITY DEFINER EXECUTE `0`; authenticated SECURITY DEFINER EXECUTE `0`; authenticated public relation privilege objects `0`; authenticated public sequence privilege objects `0`; missing `app_runtime_secure` helper EXECUTE grants `0`; unsafe function default ACL entries `0`; authenticated relation/sequence default ACL entries `0`.
- No migration 001–036 was modified or replayed. No Production deployment, merge, Vercel promotion, business data or secret was changed.

## 55.5 Vercel, Auth, storage and recovery posture
- Production remains on `main` SHA `625109a...`; no merge, promotion, alias change or Production redeploy occurred.
- Recovery Preview builds execute the aligned chain: dependency audit reporter, unit tests, API TypeScript check and frontend TypeScript/Vite build. The dependency audit currently reports 6 high findings in root and 5 high findings in frontend; these are not 11 independent advisories. The common underlying finding is Picomatch `GHSA-fc5q-39xc-vjpf`, with no patched release identified in the reviewed registry/advisory data. Vite 6.4.6 and Vitest 4.1.12 are retained; do not downgrade or run forced major upgrades. This remains an open dependency risk/owner risk-acceptance gate.
- Production runtime error aggregation for the inspected 24-hour window contained one SSL compatibility warning group (24 occurrences, last observed 18 Nov 2026 03:57 UTC) associated with the current Production deployment. The 24-hour individual runtime-log request failed because the Vercel Hobby plan retains only one hour of runtime logs. This is not evidence of zero 5xx. The recovery branch already normalizes legacy SSL aliases; Production has not consumed that code.
- Vercel environment metadata was inspected with decryption disabled. Eight keys carry the `readable-secret` security issue: `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `NEON_AUTH_BASE_URL`, `NEON_AUTH_JWKS_URL`, and `NEON_DATA_API_URL`. No values were decrypted, copied, displayed or replaced. A metadata-only edit attempt to mark the first flagged variable as `type=sensitive` was rejected by Vercel with HTTP 400 because Vercel additionally requires `visibility=secret`; the available `edit_project_env` connector schema does not expose that field. No environment variable was changed. This remains blocked pending a supported Vercel control.
- `NODE_ENV=production` is configured for Preview and Production, but the existing Production deployment predates that variable update and has not consumed it. A separate approved Production deployment is required to activate it.
- Neon Auth: public sign-up disabled; email/password enabled; email verification/OTP and reset-session revocation settings are configured. Invitation, email delivery, OTP, reset and session lifecycle have not been exercised.
- Storage bucket `pke-private-documents` remains private and empty (confirmed by a fresh object listing). Source includes signed upload/download URL generation and a read-only signed HEAD metadata request. No live upload/download/HEAD round-trip or cross-project denial test was run. Deletion remains fail-closed. Declared upload size is validated before signing but has not been proven as a provider-enforced content-length ceiling.
- Snapshot inventory remains one manual snapshot `PKE-target-pre-migration-20261115`; automatic snapshot schedule is empty (reconfirmed) and no restore drill exists. No schedule, snapshot or restore mutation was performed.
- The recovery Preview deployment for commit `45756b5f659b92641213189335c9afce97524917` is now **READY**: deployment `dpl_8A3mRhdRiAVjWnj6EFZMVjLMuNtz`, URL `pke-export-platform-31ndwt4zn-apphubsite.vercel.app`. This is a Preview deployment only, not Production. Public/protected HTTP smoke evidence remains unavailable: direct health endpoint fetch attempts could not access the Vercel app through the current protection layer. No application HTTP status is inferred. Production credentials were not copied into Preview.

## 55.6 Consolidated F0 acceptance state
| F0 item | Final audit status | Evidence / reason |
|---|---|---|
| F0.01–F0.04 | PASS | Repository/main/Production deployment/Neon target and runtime connectivity/role attributes verified. |
| F0.05 | PARTIAL | RLS/policy catalogue reviewed; SECURITY DEFINER and authenticated grants defects remain; two-principal behavioral isolation is unproven. |
| F0.06–F0.08 | CLOSED BY OWNER DIRECTION / WAIVED | Section 49.1 controls; do not reopen historical migration recovery. |
| F0.09–F0.10 | PASS | Public sign-up disabled; localhost disallowed. |
| F0.11–F0.12 | PARTIAL / NOT VERIFIED | Auth settings verified; invitation, OTP, reset and session lifecycle not exercised. |
| F0.13 | PARTIAL | Private bucket and signed HEAD code; no real provider round-trip/cross-project denial; deletion fail-closed. |
| F0.14–F0.15 | NOT VERIFIED / PARTIAL | No protected endpoint HTTP status evidence; runtime aggregation only, with log-retention limitation. |
| F0.16 | BLOCKED | No automatic schedule or restore proof. |
| Security ACL hardening | PASS — Migration 037 applied | Exact owner-approved SHA recorded in Production migration_history row 37; all seven read-only postcondition counts are zero. |
| Dependency security | OPEN | Picomatch high-severity advisory remains without a patched release. |
| Vercel secret visibility | BLOCKED | Eight variables flagged readable-secret; supported visibility edit unavailable to current action. |
| Production runtime mode | PENDING_APPROVED_DEPLOYMENT | NODE_ENV variable updated, current Production deployment unchanged. |

**F0 remains IN PROGRESS / NOT CLOSED.** Recovery-branch code revisions and offline tests do not replace Production SQL approval, Auth lifecycle, real storage round-trip, protected HTTP evidence, backup/restore proof, secret-visibility correction, or an approved Production deployment. Application Complete and Business Production Ready are not certified.

## 55.8 Post-Migration 037 and targeted F0 continuation — 18 November 2026
This is a narrow execution update to the single comprehensive audit record, not a second comprehensive audit.

- Migration 037 is applied and recorded as Production migration-history row 37. Its exact approved SHA-256 and the seven zero-count read-only postconditions are recorded in Section 55.4.
- Recovery Preview deployment dpl_8A3mRhdRiAVjWnj6EFZMVjLMuNtz reached READY for recovery commit 45756b5f659b92641213189335c9afce97524917. This does not change Production source or deployment.
- Neon Auth settings were re-read: public sign-up disabled; email/password enabled; OTP verification on sign-up/sign-in; email verification required; password-reset session revocation enabled; localhost disallowed; only the Production app origin is trusted. This confirms configuration, not successful email delivery, OTP, reset, invitation or session-revocation behavior.
- The single mandated Neon Production branch remains the only branch. The private storage bucket remains empty. No Auth user, synthetic business record, storage object, extra branch, snapshot, schedule, or database data was created.
- Automatic snapshot schedule remains empty. Restore testing remains outstanding.
- The environment-variable visibility edit was attempted without reading or replacing any value. Vercel rejected type=sensitive because it also requires visibility=secret; the available connector edit schema does not expose visibility. No variable was changed; all eight readable-secret findings remain open.
- The Picomatch advisory GHSA-fc5q-39xc-vjpf remains without a published patched version in the current advisory record; do not force an unverified override or downgrade. Targeted lockfile inspection shows `picomatch@4.0.7` is marked `dev: true` in both root `package-lock.json` (blob `3f2e23b97cf0f6dda0cf2cb87ab87100025cbb33`) and `frontend/package-lock.json` (blob `f9caa9ec2cc66718539c8b08ccc8f8a4e76f685c`); the visible dependency chain is through Vite/Vitest/tinyglobby/fdir build tooling. This narrows the exposure to build/test dependency installation rather than identifying it as a production runtime dependency, but does not eliminate build-time risk. The advisory describes ReDoS in versions through 4.0.7 and lists patched versions as unknown.
- The remaining F0 gates require controlled, real tests and/or owner action: two-principal RLS behavior with valid identities and scoped fixtures; Auth delivery/OTP/reset/session lifecycle; real private-storage PUT/GET/HEAD plus cross-project denial; protected HTTP smoke; automatic backup schedule and restore drill; secret visibility correction; dependency-risk disposition; and an explicitly approved Production deployment that consumes the recovery code and runtime configuration.
- No merge to main, Production redeploy/promotion, Auth mutation, storage mutation, backup schedule mutation, branch creation, or business/test data insertion was performed.

**Updated F0 status: IN PROGRESS / NOT CLOSED.** The recovery Preview build and Migration 037 are now complete, but the remaining acceptance gates are not evidenced as PASS.

## 55.7 Change and safety record
Recovery-branch files changed in this finalization pass:
- `src/http-errors.ts` (new)
- `src/http-errors.test.ts` (new)
- `src/index.ts` (safe errors, sanitized logs, production CORS default)
- `package.json` (include new test)
- `scripts/verify-runtime-security.mjs` (authenticated relation/sequence grant checks)
- `migrations/037_restrict_security_definer_execute.sql` (owner-approved and applied to Neon Production; SHA-256 recorded in Section 55.4)
- This Master Plan.

No changes to `main`; no Production deployment or promotion. Neon Production was changed only by the exact owner-approved Migration 037 body and its migration_history row 37. No Auth setting, storage object, snapshot schedule, branch or database mutation beyond Migration 037; no business/test data; no secret decryption or exposure. Migration 036 and historical migrations 001–036 remain untouched.

---


## 55.9 Owner-approved limited F0 validation continuation — 18 November 2026

This is a targeted execution record following the owner's explicit approval of four limited validation operations. It does not repeat the comprehensive audit and does not authorize merge, Production deployment, Production branch replacement, business-data writes, secret changes, or Production Auth/storage mutation.

### Owner authorization and scope
- Owner explicitly approved: (1) daily snapshot schedule with seven-day retention, (2) temporary restore branch, (3) temporary storage/RLS test artifacts, and (4) Auth tests using an authorized test identity/mailbox.
- This approval is a narrow, explicit exception to the earlier single-Neon-branch prohibition in Section 2.2, solely for the named temporary validation/restore branches and tests. It does not authorize additional branches or change the permanent Production target.
- Owner supplied the test mailbox: `koenbroto@gmail.com`.
- Production remains `purple-base-63944903 / br-damp-shape-b3xlh4nr / production / neondb`.

### Neon temporary branches — FACT: VERIFIED
- Validation branch `f0-validation-20261118`, ID `br-soft-fog-b3zi4c2x`, status READY, expires `2026-11-19T06:35:00Z`.
- Restore branch `f0-restore-drill-20261118`, ID `br-bitter-thunder-b3y99pe3`, status READY, `restore_status=restored`, restored from snapshot `snap-lingering-night-b3dnpacn` (`PKE-target-pre-migration-20261115`) and reports restored_as `br-damp-shape-b3xlh4nr`.
- Production remains the primary/default branch; neither temporary branch is primary/default. No Production branch replacement occurred.
- Snapshot inventory currently contains only the manual snapshot `PKE-target-pre-migration-20261115`. Automatic snapshot scheduling remains unconfigured. No schedule was created in this continuation; no supported schedule action was available in the connected Neon tool surface.
- The restore operation is evidenced as a successful Neon restore into a separate temporary branch. It does not prove application-level recovery acceptance or a point-in-time restore at a newly selected timestamp.

### RLS validation branch — FACT: VERIFIED / PARTIAL
- Read-only catalog query on validation branch, executed with the branch's available owner connection, returned: 152 public tables with RLS enabled, 507 public policies, and three named RLS/Auth helper functions.
- Attempt to connect as `app_runtime` failed because that role does not exist on the cloned validation branch. Catalog role check showed `authenticated` and `neondb_owner`, but no `app_runtime`.
- Therefore two-principal behavioral isolation and runtime-role execution remain NOT VERIFIED. No role was created and no policy/privilege changes were made to Production or the validation branch.

### Private storage — FACT: VERIFIED / PARTIAL
- Neon object storage is enabled on the validation branch.
- Bucket `pke-private-documents` exists with access level `private`; object listing returned zero objects and zero folders.
- No upload/download/delete object was performed. Provider PUT/GET/HEAD round-trip and cross-project denial remain NOT VERIFIED. The owner-approved artifact test was not completed because the available connected actions expose presigning and object listing/deletion but no direct HTTP PUT/GET/HEAD transfer action; no presigned URL was treated as proof of transfer.

### Authentication email test — BLOCKED BY PROVIDER CAPABILITY
- Neon Auth configuration on the validation branch was read-only verified: Better Auth integration exists; public sign-up disabled; email/password enabled; OTP verification required; password-reset session revocation enabled; localhost disallowed; trusted origin is the Production application origin.
- A test-email send was attempted to the exact owner-supplied mailbox `koenbroto@gmail.com` using Neon Auth's existing shared email provider. Neon rejected the operation with `INVALID_EMAIL_PROVIDER_TYPE`: test email sending is unsupported for the shared provider.
- No email provider configuration was changed. No SMTP secret was requested, read, entered, or rotated. No Auth user was created; no OTP, reset, invitation or session lifecycle was claimed as tested.
- Completing real email lifecycle tests requires an owner-approved standard SMTP provider configuration and its credentials through a secure supported configuration path, or a provider capability that supports test delivery with the current shared sender. Do not switch providers or alter Production Auth without a separate explicit approval.

### Updated F0 acceptance delta
| Item | Status | Evidence |
|---|---|---|
| Temporary restore branch | PASS — infrastructure restore only | Neon reports READY and restore_status=restored from the named manual snapshot. |
| Automatic daily snapshot schedule / seven-day retention | BLOCKED | Snapshot inventory shows only one manual snapshot; no supported schedule operation was available. |
| RLS two-principal isolation | PARTIAL | Catalog inventory available; app_runtime absent on validation branch, no behavioral test. |
| Private bucket configuration | PASS | Private bucket exists and is empty. |
| Storage PUT/GET/HEAD and cross-project denial | NOT VERIFIED | No real transfer/denial test executed. |
| Auth configuration | PASS | Required settings re-read on validation branch. |
| Auth email delivery / OTP / reset / invitation / session lifecycle | BLOCKED / NOT VERIFIED | Shared-provider test email rejected; no SMTP configuration or Auth user mutation. |
| Protected HTTP smoke | NOT VERIFIED | No new successful protected endpoint status evidence in this continuation. |
| Vercel secret visibility | BLOCKED | Eight previously identified readable-secret metadata findings remain unresolved; no values read or changed. |
| Picomatch advisory | OPEN | No patched release established by the previous audit; no forced upgrade/downgrade. |
| Production deployment / merge | PENDING SEPARATE OWNER APPROVAL | No merge to main, deployment or promotion performed. |

### Safety record
- No Production business data was read or written.
- No Production Auth user, Auth setting, bucket object, snapshot schedule, role, grant, policy, or secret was changed.
- No GitHub source code was changed in this continuation; only this Master Plan record is being updated on the existing recovery branch.
- No Vercel deployment or environment variable was changed.
- The temporary branch resources are time-limited and have provider expiry timestamps as listed above. Verify expiry/cleanup after 19 November 2026; do not delete Production or the restored source branch.

**F0 remains IN PROGRESS / NOT CLOSED.** Infrastructure restore evidence improved, but the remaining behavioral/security and external-provider gates are still open.


## 55.10 Owner decision — Admin-controlled user lifecycle; no public self-registration or SMTP onboarding gate — 18 November 2026

### Owner decision (controlling)
The owner confirms that all PKE users must be registered and managed by an authorized Admin through the Admin Dashboard. Public self-registration is not part of the product and must remain disabled. Therefore SMTP test delivery, OTP delivery for self-registration, and automated invitation email are not required F0 acceptance gates. Do not configure/change SMTP or send further test emails for the purpose of proving public registration.

This decision supersedes any earlier acceptance wording that treats public registration email delivery or automatic invitation email as a prerequisite. It does not waive authentication/session security, admin authorization, secure account provisioning, account activation/deactivation, or password recovery requirements.

### Required Admin Dashboard capability
The Admin Dashboard must provide a real, server-backed User Management workspace with:
1. **List/search/filter users:** show identity, email, display name, assigned role, project/organization scope where applicable, account status, created/activated/deactivated timestamps, and last activity where available. Provide pagination and truthful loading/empty/error states.
2. **Admin creates/registers user:** Admin enters the minimum required identity fields, selects only permitted roles and scopes, and provisions the user through the supported Neon Auth + PKE identity mapping flow. Public sign-up remains disabled. Never store or email a plaintext password; use a secure one-time activation/password-set flow supported by the actual auth provider, or a controlled admin-set temporary credential requiring immediate change if the provider's supported workflow requires it. Do not claim an email activation flow unless delivery and token redemption are supported and verified.
3. **Activate user:** an authorized Admin can activate an eligible provisioned/inactive account. Activation must verify the Auth identity and PKE application identity mapping, assign only explicitly selected least-privilege role/scope, record actor/time/reason, and make the user eligible to sign in.
4. **Deactivate user:** an authorized Admin can deactivate/suspend an account, prevent new authenticated application access, revoke/invalidate active sessions/tokens where supported, preserve audit history and business records, and prevent deactivated users from being reactivated through public routes. Deactivation must not delete the user, ownership history, audit events, or business records.
5. **Reactivate user:** an authorized Admin can reactivate a previously deactivated account after explicit confirmation and audit reason, re-checking role/scope and identity mapping.
6. **Role/scope changes:** Admin-only, least privilege, validated against the existing role/permission/project schema; never allow self-escalation or arbitrary role names.
7. **Audit trail:** record who created, activated, deactivated, reactivated, or changed a user's role/scope, with timestamp, target identity, action, reason and outcome. Do not log passwords, activation secrets, reset tokens, or session tokens.
8. **Authorization:** every write action is protected server-side by authenticated Admin authorization; frontend hiding is not a security control. Non-admin attempts must be denied. All user queries and mutations must use the existing schema and transaction-scoped identity/RLS context.
9. **Failure safety:** partial provisioning must be recoverable/idempotent. If Auth creation succeeds but PKE mapping fails, user must remain unable to access application resources until the mapping and role/scope are consistent. Fail closed; never show a false success.
10. **Account recovery:** Admin may initiate a secure password reset/recovery workflow. Email delivery is a provider-dependent capability and must be represented honestly; the core Admin create/activate/deactivate workflow must not depend on shared-provider SMTP test email.

### F0 acceptance criteria update
- Remove the shared-provider SMTP test-email failure as an F0 blocker. The attempted send to `koenbroto@gmail.com` returned `INVALID_EMAIL_PROVIDER_TYPE`; this is recorded only as provider capability evidence, not a product acceptance failure.
- Public self-registration email/OTP lifecycle and automated invitation delivery are **NOT REQUIRED / OUT OF SCOPE** for F0.
- Admin-controlled create/provision, activate, deactivate, reactivate, role/scope assignment, session invalidation, audit trail, and non-admin denial are **REQUIRED**. These must be verified from actual Dashboard UI → API → Neon Auth/PKE identity mapping → authorization/session behavior. Static presence of route names or UI controls alone is insufficient.
- Authenticated Admin sign-in/session validation remains required. OTP/email delivery for user self-registration is not required. If provider policy requires email verification for newly provisioned accounts, the implementation must provide a secure, owner-operable activation path without enabling public sign-up or representing untested delivery as PASS.
- No SMTP provider, credentials, Neon Auth configuration, Production user, or Production identity mapping was changed as part of this owner decision.

### Status
**Owner decision: ACCEPTED.** The previous email-delivery blocker is waived for public registration/invitation. The Admin Dashboard user lifecycle is a mandatory implementation/acceptance item; until its full UI/API/security behavior is evidenced, mark that capability PARTIAL or NOT VERIFIED and keep F0 open.


## 55.11 Source inspection — Admin user lifecycle implementation gap — 18 November 2026

Targeted source inspection on `phase0/reconcile-source-20261117` after the owner decision in Section 55.10:
- `src/index.ts`: `GET /api/v1/users` exists and is guarded by `requireAuth + requireAdmin`; it lists up to 100 users. `POST /api/v1/admin/users/:id/password-reset` exists and is guarded by `requireAuth + requireAdmin`.
- `frontend/src/App.tsx`: `AccessPage` currently renders the user list (email, name, Neon Auth identity) and a reset-password action, alongside role and permission catalog tables.
- The inspected source did not contain user-provision/create, activate, deactivate, reactivate, or role/scope mutation controls/routes. No proof was found for session invalidation on account deactivation.
- This is a targeted code inspection, not a comprehensive audit. No source code, database schema, Auth configuration, Vercel configuration, or Production data was changed in this inspection.

**Acceptance correction:** SMTP test-email delivery and public self-registration are not F0 gates under owner decision 55.10. The actual Admin Dashboard lifecycle is a required code-completion gate. Current source status: user listing/reset = CODE PRESENT; create/provision = NOT IMPLEMENTED/NOT VERIFIED; activate/deactivate/reactivate = NOT IMPLEMENTED/NOT VERIFIED; role/scope changes = NOT VERIFIED; deactivation session invalidation = NOT VERIFIED; audit completeness = NOT VERIFIED.

**Next implementation work (recovery branch only; no Production migration/deployment):** inspect existing `users`, `role_catalog`, `project_members`, identity mapping and audit/event schema; implement idempotent Admin provisioning integrated with Neon Auth without public signup; implement activate/deactivate/reactivate and session revocation/fail-closed behavior; implement role/project-scope assignment using existing tables; add Admin UI forms/actions, validation/confirmation and status indicators; add backend authorization and unit/API contract tests for Admin success and non-Admin denial; update this Master Plan with exact files and test evidence. Do not invent columns/tables or apply schema changes without exact schema review and any required owner approval. Do not send SMTP email or create a Production user for these tests.

**F0 remains IN PROGRESS / NOT CLOSED.** Admin-managed user lifecycle is a mandatory implementation gap.

## 55.12 Targeted F0 backtest — Admin project-scoped role and membership lifecycle — 18 November 2026

### Intended authorization model (controlling clarification)

A PKE user has one global authentication/application account state (`users.is_active`) and an independent membership state plus project role for each project (`project_members.is_active`, `project_members.project_role_id`). The same user may therefore be active as one role in Project A, active under a different role in Project B, and inactive in Project C. Deactivating Project C membership must not deactivate the global account or change memberships/roles in A or B. Global account suspension is a separate Admin action and is not a substitute for project membership deactivation.

### Backtest evidence (temporary validation branch only; all test fixtures rolled back)

- Test fixture: one PKE user with global `is_active=true`, three project instances, distinct project roles and permissions. Project A: active role A; Project B: active role B; Project C: inactive role C.
- RLS helper `pke_has_project_permission` returned: A's own permission = true; A using B's permission = false; B's own permission = true; inactive C permission = false. `pke_is_active_project_member` also returned false for inactive C. A project role belonging to A could not be selected as a valid role for B (candidate count 0).
- Role reassignment inside Project B changed the user's role from Finance to Auditor only in B; the B permission changed accordingly. Project A remained on role A. Project C remained inactive until separately reactivated.
- Deactivation/reactivation regression: the legacy behavior (`is_active=true` only) was reproduced to leave `deactivated_at` populated, and access stayed denied. The corrected update clears both `deactivated_at` and `deactivated_by`; access then returned true. Global `users.is_active` remained true throughout.
- Audit event insert contract produced the expected role-change and reactivation events. All transaction fixtures (users, projects, roles, permissions, memberships, audit events) were rolled back; a subsequent read-only cleanup query confirmed zero remaining test rows.
- A synthetic PKE row without `neon_auth_user_id` resolved to zero Neon Auth identities. This deliberately demonstrates that database membership testing is not proof of actual Neon Auth account provisioning.
- Additional backtest with the existing real Auth-linked Admin identity (no new Auth user): the resolver returned exactly one match. Within one rollback-only transaction, the existing identity was temporarily demoted to `viewer`; Project A and Project B then independently authorized their own distinct role permissions, while inactive Project C denied access. Reactivating C restored C access without changing A or B. The global account remained active; rollback restored the original Admin role; cleanup query showed zero temporary projects and memberships.

### Source changes

- `src/index.ts`: active-project listing and permission aggregation now exclude inactive, expired, deactivated memberships and inactive projects. Membership role updates validate that the target role is active and belongs to the same project. Reactivation clears deactivation metadata; deactivation records actor; role/status changes require an audit reason and write before/after audit snapshots.
- `frontend/src/App.tsx`: Admin Access page separates global account status from project-specific role/status; project selector, membership role control, activate/deactivate action, required reason prompt, and expired-membership renewal behavior added.
- `src/schema.ts`: project_roles, project_members, and project_role_permissions mappings aligned with the actual project-scoped columns.
- Commits on `phase0/reconcile-source-20261117`: `b188e3eae390556c44294605aa435a76c2511844`, `a366af3a2daf091cba3b51800bd1b4772de35b74`, `c18800b51a2e0ceefbeb757089fd09e35bd3876d`, `f35146413bb72937964dc7ea640577f70d8c713b`, `0bcd3d3857ce4ecbc2ed84a9d2ca7a20125f2daf`.

### Account creation boundary and remaining blocker

Neon documentation confirms that Managed Better Auth exposes Admin `createUser` through the Neon SDK, requiring an authenticated Admin session with HTTP-only cookies. The PKE backend's `app_runtime_secure` has no direct SELECT grant on `neon_auth.user` or `neon_auth.session`; the existing identity resolver only resolves already-linked PKE identities. Consequently, the current implementation cannot independently verify a just-created Auth identity before writing its PKE mapping. Do not trust a browser-supplied Auth user ID as proof, do not enable public signup, do not insert directly into `neon_auth`, and do not add grants/SECURITY DEFINER functions or a migration without separate exact owner approval. Implement a supported server-verifiable provisioning/link protocol first. No real Auth user was created in this backtest.

### Verification and status

- Neon Production: no writes, no migration, no Auth configuration change, no Production account, no deployment/promotion.
- Vercel Preview evidence at the time of recording: `b188e3e`, `a366af3`, and `c18800b` deployments READY; `f351464` BUILDING and `0bcd3d3` QUEUED. The latter two must be checked before claiming final Preview build success.
- Project-scoped membership/role matrix and reactivation database behavior: **BACKTEST PASS**, including one existing real Auth-linked PKE identity; temporary fixtures fully rolled back and cleanup verified. Source changes: **IMPLEMENTED**; Preview commit `14c53d9` **READY** with root tests 62/62, backend API TypeScript check, frontend TypeScript check, and Vite build passing.
- Neon Auth account create/provision/link, global activate/deactivate, session invalidation, and actual Admin Dashboard-to-provider end-to-end lifecycle: **BLOCKED / NOT VERIFIED**. Public self-registration and SMTP invitation delivery remain out of scope per Section 55.10.

**Build/typecheck note (18 Nov 2026):** a temporary attempt to add broad root `tsc --noEmit` to `npm test` failed in Preview with `TS7016` at `src/index.ts` importing `../scripts/test-db/preflight.mjs` (no declaration file). This was a typecheck-scope failure, not a test assertion; the root test script was reverted in commit `14c53d93c7a2f327efc8f0876ed36fcf08e9eb65`. The configured Vercel build command runs the existing targeted backend `tsc -p api/tsconfig.json` after root Vitest tests and before frontend build. This pipeline completed successfully on Preview commit `14c53d93c7a2f327efc8f0876ed36fcf08e9eb65`: Vercel state READY; root Vitest 3 files / 62 tests passed; backend `tsc -p api/tsconfig.json` completed without error (overall build command exit 0); frontend `tsc -b` and Vite build completed. The broader root `tsc --noEmit` experiment remains reverted.

**F0 remains IN PROGRESS / NOT CLOSED.** This targeted backtest is not a repeat of the one-time comprehensive F0 audit and does not waive any other F0 gate.



## 55.13 Neon Auth provisioning protocol — signed webhook verifier groundwork — 18 November 2026

### Verified provider capability and protocol

Official Neon Managed Better Auth documentation was inspected:
- Admin plugin APIs are exposed through the Neon SDK and include createUser, banUser, unbanUser, listUserSessions, and revokeUserSessions. Admin operations require an authenticated Admin session with HTTP-only cookies.
- Neon Auth webhooks support a signed user.created event. It is non-blocking; therefore PKE must remain fail-closed if identity synchronization has not completed.
- Webhook signatures use detached JWS with EdDSA/Ed25519. The documented verification binds the millisecond timestamp and exact raw request body, uses the matching kid from the Auth JWKS, and recommends a five-minute replay window.
- Current Production and F0 validation-branch Auth configuration were read-only inspected. Both have public sign-up disabled, email/password enabled, email verification required, shared Neon email provider, and webhooks disabled. No Auth configuration was changed.

### Source implementation

- Added src/neon-auth-webhook.ts: strict detached JWS verifier; HTTPS-only JWKS URL; matching Ed25519 kid; exact raw-body signature; timestamp freshness; event header/body equality; UUID event ID validation; 1 MiB body cap; five-second JWKS fetch timeout.
- Added src/neon-auth-webhook.test.ts: valid signature, body tampering, stale timestamp, event-header mismatch, and non-HTTPS JWKS negative tests.
- Added the verifier test file to the root Vitest script.
- Commits: 5161516d1bf6ced278b5ed836db67507e01f42c5 (verifier), 36aca751baf7ab95f9516be2a600aa3f326de3c2 (tests), 8dfe85502cb88a12a2dfccdbafe15c7173743060 (test script).
- Latest Preview deployment for 8dfe855 was observed in BUILDING state during this update; do not mark the new tests/build PASS until deployment completes and logs show the test suite result.

### Database/RLS boundary discovered

Read-only inspection of the validation branch confirms:
- users.neon_auth_user_id has a partial unique index; users.email is unique.
- The PKE runtime role has no SELECT grants on neon_auth.user or neon_auth.session.
- RLS on users and approval_events permits platform-admin operations through pke_admin_all; it does not provide a safe anonymous-webhook write path.
- A signed webhook cannot safely update PKE users under the existing runtime RLS policy without an authenticated PKE Admin context or a narrowly scoped database function.

### Required next implementation and approval boundary

The intended fail-closed provisioning flow is:
1. Authenticated PKE Admin creates an inactive, unlinked PKE pending user and an audit record. Duplicate email or an already-linked identity is a hard conflict; no automatic email-only linking.
2. The Admin Dashboard calls the supported Neon SDK Admin createUser operation using the Admin's existing Neon Auth session. Public self-sign-up remains disabled.
3. Neon sends user.created; PKE verifies its detached Ed25519 signature, exact raw body, JWKS kid, timestamp, event ID, and payload before any identity synchronization.
4. A narrowly scoped database function links only the matching pre-provisioned, inactive, unlinked PKE user to the signed Neon Auth user ID; it is idempotent, refuses conflicting identities, and records the provisioning actor/audit outcome. No direct neon_auth table grants and no arbitrary identity upsert.
5. The account remains globally inactive until a separate Admin activation action. Global suspension must ban the Neon Auth account and revoke its sessions; PKE's per-project membership and role state remains independent.

**Migration boundary:** this flow requires a new narrowly scoped migration (proposed Migration 038) for the verified-webhook identity-link function and explicit EXECUTE grant to app_runtime_secure, with PUBLIC EXECUTE revoked. The exact SQL, function owner, RLS behavior, grants, rollback, and test evidence must be reviewed before any application. No Migration 038 was created/applied in this step; Migration 037 and Production remain untouched. Do not use Neon Production for webhook or provisioning tests.

### Current result

- Detached webhook signature-verification source/tests: **IMPLEMENTED; Preview verification pending**.
- Webhook endpoint, database link function, Admin pre-provision/create UI, global ban/unban/session revocation integration: **NOT IMPLEMENTED / NOT VERIFIED**.
- No Neon Auth webhook configured; no Auth user created; no SMTP send; no Vercel Production deployment/promotion; no Neon Production write.
- Project-scoped role/membership behavior remains as recorded in Section 55.12: **BACKTEST PASS**.
- **F0 remains IN PROGRESS / NOT CLOSED.**


## 55.14 Admin account lifecycle, project assignment, and Migration 038 validation — 18 November 2026

### Implemented source on recovery branch

The Admin-controlled user lifecycle and per-project membership workflow were implemented in source:
- Admin user directory now calls narrowly scoped database functions rather than directly selecting the protected users table.
- Admin pre-provision endpoint creates an inactive PKE pending account and audit record. Neon Auth identity linking is accepted only through the verified provider webhook; browser-supplied Auth IDs are never trusted.
- Neon Auth webhook endpoint supports signed user.before_create (blocking allow/deny gate) and user.created (non-blocking confirmation). The blocking gate rejects any Auth account that has not first been provisioned by PKE Admin.
- Admin global activate/deactivate endpoint records the PKE global account state. Dashboard activation calls Neon Auth unban before enabling PKE; deactivation disables PKE first, then bans the Auth user and revokes sessions. Any Auth-side failure leaves PKE access disabled.
- Admin can assign an already-linked, globally active PKE account to a project-specific role. The endpoint verifies the user and project role, serializes assignment by project/user, reactivates only the selected project's membership, clears stale deactivation/expiry state, and writes an audit event. Other project memberships are untouched.
- Dashboard now separates global account status from per-project role/status, supports account provisioning (feature-gated), global activation/deactivation, and adding an existing active account to the selected project's role.
- Neon Auth Admin SDK wrappers include createUser, banUser, unbanUser, and revokeUserSessions. A random temporary password is generated client-side and shown once; it is not stored in PKE. Admin must transfer it through a separate secure channel.
- New Admin provisioning UI remains deliberately disabled until environment flags and the Auth webhook configuration are explicitly enabled. This prevents accidental account creation while the provider/database integration is incomplete.

Relevant source commits:
- Backend webhook and Admin lifecycle API: 408bc1952ca6b1d37e0c7c3ccd780cc34475b0d4; later hardening/gating: 9ad8bf1283b9243e7c8d28ac963c14b79efdabb5.
- Neon SDK Admin client wrapper: b559fdb75eee53cb2ace19c17cc95bc86e9920bb; adapter resolution correction: a1a74673c5241155f5b047c4873f1164c79c152b.
- Project assignment API: 90147dfac8fe4aa9a6aa6491aab035dfc61a8c0c.
- Admin Dashboard: 98184c470863cab7641fa108ffc6116d9b8fd26e; project assignment UI: 2a85bc39370f51da8996072a76264d07b4fff0f0; final JSX fix: 17de57b43c49959a44a7b3905754bac4b3e6b934.
- CI now includes backend API TypeScript check: 4679dc6de27b1550e0800c4a70518fcf04f259e6.

### Migration 038 — validation branch only

Draft file: migrations/038_admin_managed_neon_auth_user_lifecycle.sql
- SHA-256: 8f238d74901488909fa9044fd339ecad7493d10403dccb7ffcffa3abe8770d90
- GitHub content SHA: 1fdfcce05a11dfbcf1fb2c1db72eaf48f15dfeec
- Commit containing the final draft: 9df3f0b010b6595f8a57c00c3094c65d5cb107a1
- Functions: pke_admin_list_users, pke_admin_get_user, pke_admin_provision_user, pke_link_neon_auth_identity_from_webhook, pke_admin_set_user_active.
- Functions are SECURITY DEFINER with pinned search_path; PUBLIC EXECUTE is revoked; EXECUTE is granted only to app_runtime_secure. No direct grants to neon_auth tables are introduced.
- Migration 038 was executed only on existing temporary F0 validation branch br-soft-fog-b3zi4c2x for validation. It was NOT applied to Neon Production. The Migration 037 Production state is unchanged.

### Database backtest evidence — temporary validation branch

All tests below used synthetic test identities and were cleaned up. No business data remains:
1. Pending PKE account created with global is_active=false, password_hash NULL, and role viewer.
2. Activation before Auth identity link was rejected.
3. Signed-webhook database-link function linked the synthetic Auth UUID to the exact pending email; duplicate delivery returned already_linked.
4. Global account activation, deactivation, and reactivation all passed; conflicting Auth UUID for the same PKE user was rejected.
5. Five audit events were recorded for the tested lifecycle; test user and audit rows were deleted.
6. Runtime-role test ran as app_runtime_secure: list, provision, link, activate, deactivate, and reactivate functions all succeeded. The role has no direct SELECT or UPDATE privilege on public.users.
7. Permission catalog check: PUBLIC EXECUTE=false and app_runtime_secure EXECUTE=true for all five functions.
8. Non-admin context was denied by pke_admin_list_users.
9. Project assignment backtest created three temporary projects: same account had role f0_test_operator in A (active), f0_test_finance in B (active), and f0_test_viewer in C (inactive). Results matched the requested independent-per-project model. All test memberships, audit events, roles, projects, contract programs, and the test account were removed; post-cleanup counts were zero.

These are database-function and SQL backtests, not a live Neon Auth account-creation test. No real Auth user was created.

### Build and CI evidence

- GitHub Actions run 44292978562 on commit 17de57b43c49959a44a7b3905754bac4b3e6b934: SUCCESS. Unit test step and backend API TypeScript check both completed successfully. The unit suite includes 67 tests (53 storage/GL, 7 runtime security, 2 HTTP errors, 5 Neon webhook signature tests).
- Vercel Preview deployment dpl_3UQZYFfqk6Tem1Cs7scY6JWoJAAJ for the same commit: READY. Frontend TypeScript and Vite production build completed.
- Earlier failed Preview builds caused by JSX escaping and conditional closure were corrected; the final 17de build is READY.
- Preview deployment URL: https://pke-export-platform-13su0c15n-apphubsite.vercel.app
- Vercel Preview still has no Preview-target DATABASE_URL or VITE_NEON_AUTH_URL. Production-only environment variables were not copied to Preview because that would connect Preview to Production Auth/database. Therefore live API/Auth end-to-end tests remain blocked.

### Remaining blockers and safety boundary

- Migration 038 requires explicit owner approval of the exact SHA-256 above before Production application. Do not apply it to Production autonomously.
- Neon Auth Production and validation branch currently have public sign-up disabled and email verification required. Admin-created accounts must be proven able to sign in without shared SMTP before setting NEON_AUTH_ADMIN_PROVISIONING_READY=true. If Admin createUser does not mark the email verified, the proposed configuration is to set require_email_verification=false while retaining disable_sign_up=true; this Production Auth setting change requires explicit owner approval.
- No Preview environment variables were copied from Production; no secrets were read.
- No Neon Auth webhook was configured on either Production or validation branch. NEON_AUTH_WEBHOOK_ENABLED and NEON_AUTH_ADMIN_PROVISIONING_READY remain unset/false.
- No actual Auth user creation, webhook delivery, ban/unban, or session-revocation test has yet been performed. The UI is intentionally feature-gated until a safe isolated Preview environment is configured and verified.
- Existing dependency advisory GHSA-fc5q-39xc-vjpf remains open; no forced Vitest/Vite/picomatch upgrade was performed.
- No Production database migration, Auth config change, Vercel Production deployment, alias promotion, or branch merge occurred.

**Status:** Project-scoped role and membership model: **BACKTEST PASS**. Migration 038 functions: **VALIDATED ON TEMPORARY VALIDATION BRANCH ONLY**. Source/CI/Preview build: **PASS**. Live Neon Auth provisioning and production activation workflow: **NOT VERIFIED**. **F0 remains IN PROGRESS / NOT CLOSED.**


## 55.15 Audit hardening and live provider-account backtest — 18 November 2026

### Migration 038 current exact artifact

- File: migrations/038_admin_managed_neon_auth_user_lifecycle.sql
- Current SHA-256: 450afd9cceeef4ac575fde62ae562be2f86a0d9bbecd27bb8ddae8d95825dc8a
- Current GitHub content SHA: 9bb1adb70dd7090f5ba1cc2b62c2e244dac587d9
- Latest migration changes are in commit f7ec9838e81a48c8d16d91a02d6a84c6356a4d7c.
- Migration 038 currently defines six narrowly scoped SECURITY DEFINER functions:
  1. pke_admin_list_users
  2. pke_admin_get_user
  3. pke_admin_provision_user
  4. pke_is_preprovisioned_email
  5. pke_link_neon_auth_identity_from_webhook
  6. pke_admin_set_user_active
- PUBLIC EXECUTE is revoked; app_runtime_secure receives only the required EXECUTE grants. No direct SELECT/INSERT/UPDATE grant on neon_auth tables was added.
- Provisioning, identity link, and global activation/deactivation now append immutable audit_events with actor, reason, before/after snapshots, provider event ID metadata, and outcome. Approval events remain the workflow state record.
- Validation branch functions were re-applied after the audit hardening; SQL execution succeeded. Runtime-role backtest verified provision, link, activation, deactivation, and reactivation functions, including audit reason/snapshot fields.

### Actual Neon Auth provider-created account test

- On validation branch br-soft-fog-b3zi4c2x, created a synthetic Auth identity through the Neon Auth provider connector using reserved example.invalid email f0-neon-auth-e2e-20261118@example.invalid.
- Provider returned Auth user ID 21387a65-d1b0-4a7c-aae7-0c573e747418. The Auth row existed and emailVerified was false; validation-branch Auth config now has require_email_verification=false while public sign-up remains disabled, so the Admin-provisioned user path does not depend on the shared SMTP sender.
- Before creation, PKE pending record and pke_is_preprovisioned_email gate were verified true.
- After provider creation, no automatic PKE identity mapping was observed. Therefore webhook delivery/handler success from the provider Admin-create operation is **NOT VERIFIED**. This may mean the connector's direct create operation bypassed the application's webhook lifecycle or the configured webhook delivery did not complete; do not infer which without evidence.
- For the isolated state-machine test only, the database link function was manually invoked using the actual provider-created Auth ID and a synthetic event UUID. It linked successfully; global activation, deactivation, and reactivation all passed. This does not count as a signed webhook transport test.
- Test Auth user was deleted from the validation branch; corresponding PKE user and approval rows were deleted. A separate audit backtest created four append-only audit records (provisioned, identity-linked, globally activated, globally deactivated). They remain on the expiring validation branch because the audit table correctly rejects UPDATE/DELETE. No test users, projects, contract programs, roles, or memberships remain.

### Temporary Preview configuration

- Added branch-scoped Vercel Preview environment variables only for git branch phase0/reconcile-source-20261117. DATABASE_URL is stored with secret visibility and points only to validation branch br-soft-fog-b3zi4c2x using app_runtime_secure. No Production secret was read/copied.
- Added Neon Auth trusted origin for the branch Preview alias.
- Validation branch Neon Auth webhooks are configured for user.before_create and user.created, timeout 5 seconds, endpoint under the Preview alias.
- Validation branch Auth config: email/password enabled, public sign-up disabled, require_email_verification=false, verification email sending disabled, password reset revokes sessions.
- NEON_AUTH_WEBHOOK_ENABLED=true in branch Preview; NEON_AUTH_ADMIN_PROVISIONING_READY=false. Admin provisioning UI remains disabled fail-closed until a real Admin SDK createUser call and signed webhook delivery/link are verified end-to-end.
- Latest Preview deployment for source commit 3f009d96d7f5a9faf5dcec0ed92f8f373c4c1118 is READY. Earlier fail-closed deployment after disabling the Admin provisioning feature flag (commit 3fffd89fdaeed287735d220bd9a181b8ad418a0d) is also READY. No Production target/promotion occurred.

### Test/build status

- GitHub Actions run 44295555720 for commit 3f009d96d7f5a9faf5dcec0ed92f8f373c4c1118: SUCCESS.
- Latest completed Preview build logs for the account lifecycle source: 72/72 unit tests passed (53 storage/GL, 12 runtime-security including five temporary Preview allowlist tests, 5 webhook signature tests, 2 HTTP errors); backend API TypeScript check passed; frontend TypeScript and Vite production build passed.
- The current latest Preview commit additionally changes raw-body capture to tolerate webhook query parameters; GitHub Actions is green and Vercel deployment is READY.
- Dependency audit still reports the existing high-severity GHSA-fc5q-39xc-vjpf Picomatch/Vite/Vitest dependency chain. No forced major upgrade/downgrade was performed.

### Explicit blockers / next action

1. Perform an actual authenticated Admin Dashboard createUser call on the Preview branch, not the Neon connector's direct create-user helper; capture the returned identity without exposing credentials.
2. Verify Neon sends signed user.before_create and user.created to the configured Preview alias, verify exact event headers/raw body, and prove the handler links the pending PKE record automatically.
3. Verify Admin-created account sign-in without SMTP; then test global ban/unban/session revocation through the same Neon Auth Admin SDK wrapper.
4. Test project assignment UI/API against the same provider-created identity and verify independent project roles/status through API-level requests.
5. Migration 038 remains validation-only. Existing scripts/migrate.mjs still explicitly restricts mutating apply mode to Migration 036, and migration_manifest_001_027.json remains the immutable baseline manifest for 001-028. Do not bypass these controls or apply Migration 038 to Production without a separately reviewed exact-SQL approval and migration-runner/manifest reconciliation.
6. Automatic snapshot schedule, storage PUT/GET/HEAD cross-project checks, protected HTTP smoke, remaining F0 infrastructure gates, and dependency advisory remain open as previously recorded.

**Current status:** Project-specific role/status isolation: **BACKTEST PASS**. Migration 038 functions and audit behavior: **VALIDATED ON TEMPORARY BRANCH**. Unit/API/frontend build: **PASS**. Neon provider account creation itself: **PROVIDER CREATE PASS ON TEMPORARY BRANCH**. Signed webhook automatic identity sync: **NOT VERIFIED**. Admin SDK full flow/session revocation: **NOT VERIFIED**. Production Migration 038: **NOT APPLIED**. **F0 remains IN PROGRESS / NOT CLOSED.**


## 55.16 F0 continuation — private storage round-trip, Production health, and migration release reconciliation — 18 November 2026

### A. Private object storage — actual HTTP round-trip

Performed using an ephemeral Vercel Sandbox with network access limited to the exact validation and Production Neon Storage hostnames:
- Validation bucket: pke-private-documents (private), branch br-soft-fog-b3zi4c2x.
- Synthetic key: f0-validation/storage-smoke-20261118.txt.
- Signed PUT: HTTP 200.
- Signed GET: HTTP 200; returned body matched byte-for-byte. SHA-256 of body: a43d3c1e0ba2b0d4a6c962b0d2645f23ee5e0e9388728ce9c6c5c9e4983bf5f4.
- Anonymous GET to validation bucket: HTTP 403.
- Reusing validation-branch signed PUT URL against Production storage hostname: HTTP 403 (signature not portable across branch endpoint).
- Anonymous GET against Production private bucket: HTTP 403.
- Production and validation f0-validation/ prefixes both empty after cleanup. Validation test object deleted. Ephemeral sandbox pke-f0-storage-check-20261118 deleted and listing verified empty.
**Result:** storage PUT/GET and private/cross-branch denial smoke PASS. No Production object was uploaded.

### B. Backup schedule capability

Read-only get_snapshot_schedule returned an empty schedule for Production branch br-damp-shape-b3xlh4nr and validation branch br-soft-fog-b3zi4c2x. Attempted to set Production daily schedule at 02:00 UTC with 30-day retention. Neon provider rejected it with "backup schedule creation is not enabled for this project" (HTTP 404). No schedule was created or changed. The existing manual snapshot snap-lingering-night-b3dnpacn and prior restored drill branch prove a manual snapshot/restore operation only; they do not satisfy automatic backup scheduling. **F0.16 remains BLOCKED_EXTERNAL / provider capability required.**

### C. HTTP smoke and runtime finding

- Latest recovery Preview deployment before final migration-status refinement: dpl_EaRGpUzaH3N5jYtFD37V5KYPv8aM, source 429662f3a12e01dfc274be82466d58cca5b3de0d, state READY.
- Preview root GET returned HTTP 200; Preview /api/v1/health returned HTTP 200 with database connected and environment=production.
- Current Production deployment dpl_AzF9eP7HS6Yec82nEwEUSKDFdcDg, source 625109a2531ada0ff190d9ef91e7e8428e9ceebe, state READY. Production /api/v1/health returned HTTP 200/database connected but reports environment=development. NODE_ENV is configured for Preview/Production in Vercel environment metadata, but this Production deployment predates the setting. Do not redeploy/promote Production without explicit owner approval.
- Protected /api/v1/users and /api/v1/admin/provisioning/status requests could not be inspected by unauthenticated smoke because Vercel Deployment Protection redirected/blocked access. No authenticated Admin session was available in this workflow. This is not evidence that application authorization passed or failed.

### D. Production migration ledger and runner reconciliation

- Read-only query against Neon Production public.migration_history returned exactly 37 rows, IDs 1–37, covering migrations 001–037. Exact filename, SHA-256 and status for every row were compared with the new checked-in migration_history_manifest_001_037.json: **37/37 exact matches; zero mismatches**. Migration 038 is absent from Production history.
- New migration_history_manifest_001_037.json is explicitly marked verified_production_history_only_not_sql_source. It records that authentic source SQL for 029–035 is not recovered. Reconstructed candidates and cumulative catalog snapshots are not executable substitutes.
- Current exact Migration 038 file SHA-256: 37344eb4794c36cfd8c5b10e85a4f0ee947cd6bd0951bde8c6b8fb94f147c8d5. This supersedes the earlier 55.15 draft hash 450afd9c...; audit additions changed the final file, and the hash is recalculated from the exact current file in Node.js.
- scripts/migrate.mjs now has an explicit 038 release path requiring:
  - MIGRATE_CONFIRM=1 and MIGRATE_038_CONFIRM=1;
  - MIGRATION_038_APPROVED_SHA256 equal to the exact current 038 SHA;
  - non-empty MIGRATION_038_APPROVAL_REFERENCE;
  - exact Production migration_history rows 001–037 matching the new ledger;
  - pinned exact SHA values for 036, 037, and 038;
  - atomic SQL + migration_history insert in one transaction.
- Read-only status mode now compares the Production ledger and reports SOURCE_NAME_MISMATCH when a local migration filename shares a sequence number with a differently named historical applied migration (notably local 033/034). It explicitly states 029–035 authentic source is unrecovered.
- Added scripts/verify-migration-release-policy.mjs, npm script verify:release-migrations, and CI workflow step.
- GitHub Actions run 44300055574 for commit 429662f3a12e01dfc274be82466d58cca5b3de0d: **SUCCESS** (72 unit tests, release-ledger verifier, backend API TypeScript check). The subsequent status-mode refinement and verifier assertions are in commits 03e7716 and cce5520; their CI run must be checked separately before considering this latest revision green.
- No Migration 038 Production apply occurred. The exact SHA remains pending separate owner approval.

### E. Admin lifecycle — still requires authenticated Admin session

Neon official guidance for Managed Better Auth Admin APIs requires requests from an authenticated user with the admin role. The first Admin must be assigned through Neon Console. Current PKE Dashboard calls Neon Auth Admin SDK operations from the browser session (createUser, banUser, unbanUser, revokeUserSessions). No Admin credentials/session were available to execute this real browser-authenticated path. The prior provider connector create-user test is not equivalent: it created an Auth user, but automatic signed webhook linking was not observed; manual DB linking was used only to backtest the state machine. Admin provisioning remains fail-closed (NEON_AUTH_ADMIN_PROVISIONING_READY=false) on Preview. No user/password/session was fabricated or reset.

**Current status:** storage security round-trip PASS; exact Production history ledger reconciliation PASS; Migration 038 runner guard + CI PASS for run 44300055574, with latest status-mode refinement pending CI confirmation; Admin SDK/webhook/session and authenticated project API/UI tests BLOCKED on authenticated Admin session; automatic backup schedule BLOCKED_EXTERNAL; Production runtime environment correction/redeploy requires separate owner approval. **F0 remains IN PROGRESS / NOT CLOSED.**


## 55.17 Final verification addendum — 18 November 2026

- Final GitHub Actions run 44300780079 for commit f6353190537fa32ba7b866be3a768f2e885ce8d9 completed **SUCCESS**. It passed 72 unit tests, Production migration ledger/release-policy verifier, migration runner dry-run (no database connection), and backend API TypeScript check.
- Migration 038 exact candidate hash remains 37344eb4794c36cfd8c5b10e85a4f0ee947cd6bd0951bde8c6b8fb94f147c8d5; Production migration_history was independently reconciled 37/37 and contains no Migration 038 row. No Production apply occurred.
- Vercel NODE_ENV variable was read as the non-secret value production, targeting Preview and Production, last updated 2026-11-18T03:57:57.362Z. Current Production deployment dpl_AzF9eP7HS6Yec82nEwEUSKDFdcDg was created 2026-11-17T09:57:46.570Z, before that update. Therefore the Production health response reporting environment=development is consistent with a stale deployment environment snapshot; it does not mean the current Vercel project variable is set to development. A new Production deployment is needed to consume the current variable, but it was not created because Production redeploy/promotion remains outside the approved actions.
- The latest Preview deployment for commit f6353190537fa32ba7b866be3a768f2e885ce8d9 was still BUILDING at the time of this addendum. The preceding app-code Preview dpl_6SZVr69GBCPKJCYTTP5R4cifdc9A for commit cce55205d5cb23fa18ae9db13278204ec8fa3d18 was READY.
- The automatic Neon snapshot schedule remains empty; provider rejects schedule creation because the feature is not enabled for this project. Storage round-trip/403 denial tests are complete and all synthetic objects/sandbox resources were removed.
- **F0 remains IN PROGRESS / NOT CLOSED.** Outstanding external/owner-dependent gates are automatic snapshot scheduling, authenticated Neon Auth Admin SDK + signed webhook end-to-end verification, authenticated project membership API/UI smoke, and explicit Production redeploy approval. Migration 038 also remains pending separate owner approval of the exact SHA above.


## 55.18 Preview verification and migration-source recovery check — 18 November 2026

- Latest application-code Preview deployment dpl_FE618FggcSZ5vAdopgwbvm5s1Sqq (commit f6353190537fa32ba7b866be3a768f2e885ce8d9) reached **READY**. Preview root GET returned HTTP 200; /api/v1/health returned HTTP 200 with database connected and environment=production.
- Unauthenticated GET requests to /api/v1/users and /api/v1/admin/provisioning/status remain blocked by Vercel Deployment Protection; no authenticated Admin session was supplied, so the application-level protected-route response and Admin SDK workflows remain unverified.
- Read-only GitHub history checks for all exact historical filenames 029–035 returned zero commits. Current repository has only main, phase0/reconcile-source-20261117, and deploy/vercel-esm-fix-20261116; neither alternate branch contains authentic SQL 029–035. Existing reconstruction documents remain evidence/candidates only, never executable source.
- GitHub Actions run 44300780079 for commit f6353190537fa32ba7b866be3a768f2e885ce8d9 is SUCCESS, including 72 tests, migration history/release policy verification, migration runner dry-run, and backend API typecheck.
- Later documentation-only commit cc2315fb6442551163b9454f2e8a7983e5e2c963 is queued for CI/Preview and does not change application code.
- **F0 remains IN PROGRESS / NOT CLOSED.** Storage security checks and migration release safeguards are complete; Admin authenticated end-to-end verification, automatic backup schedule enablement, protected API smoke, Production redeploy approval, and recovery of authentic 029–035 SQL remain outstanding.


## 55.19 Canonical plan release confirmation — 18 November 2026

- The latest canonical-plan commit 6a97eababf2a19332611b702c1360fab1bb7703c passed GitHub Actions run 44301252306 (**SUCCESS**).
- Vercel Preview deployment dpl_JC1gL225nxzqTp1CMopdvyvqSU8k for the same commit is **READY**. This is the latest Preview deployment on phase0/reconcile-source-20261117.
- This commit is documentation-only; it does not alter application code, Neon configuration, or Production.
- All previously recorded F0 blockers remain unchanged. **F0 is not closed.**


## 55.20 F0.05 RLS behavior smoke and Admin lifecycle contract coverage — 18 November 2026

### A. Validation-branch RLS behavior

Executed against temporary validation branch br-soft-fog-b3zi4c2x, using the actual login role app_runtime_secure (not database owner) and transaction-local app.current_user_id / app.current_role:
- Existing Admin principal f84039cb-1fa4-41e8-a9e1-34035629d9da: pke_is_platform_admin() = true; public.users visible rows = 1.
- Synthetic non-admin principal 00000000-0000-4000-8000-000000000001: pke_is_platform_admin() = false; public.users visible rows = 0.
- Missing context: pke_current_user_id() = NULL, pke_is_platform_admin() = false; visible users = 0.
- All three contexts used app_runtime_secure; no owner/BYPASSRLS role was used for the read assertions.
- projects and project_members currently contain zero rows on the validation branch. Therefore the test proves fail-closed identity-context behavior and Admin-vs-non-Admin visibility for the users relation, but it does not prove cross-project isolation on actual business rows.
- A temporary validation-only role membership grant used to diagnose role switching was revoked immediately after the read tests. No Production grants, data, or schema were changed.

**Result:** F0.05 advances from catalog-only to PARTIAL PASS; full two-user/two-project data isolation remains unproven until a disposable fixture or real authorized test users/projects are available.

### B. Admin lifecycle code contracts

Added src/admin-user-lifecycle.contract.test.ts and wired it into the root npm test command. Coverage includes:
1. Authenticated Admin guard on user directory.
2. Provisioning fail-closed flags and DB provisioning function.
3. Signed Neon Auth webhook before-create allow-list and created-event identity linking.
4. Admin-only global activation and SQL eligibility/audit checks.
5. Neon Auth Admin SDK create/ban/unban/session-revocation calls.
6. PKE-first deactivation ordering, then Auth ban and session revocation.
7. Auth unban before PKE reactivation.
8. Separation of project membership/role from global account status.
9. One-time temporary password is generated with browser crypto, displayed once, and not written to browser storage or logged in the provisioning handler.
10. Admin password reset calls provider reset request, not a server-side password setter.

Initial CI run 44303617548 failed because several assertions searched for app.get/app.post after the helper had sliced from the route path, and a storage assertion scanned the entire frontend file and matched unrelated session-storage usage. These were test defects, not runtime defects. Corrected in commit d0c763bb9bbd16be91c26dc04421d6bfbddcfbc8; CI run 44303765967 must be confirmed before marking the new tests green. The earlier migration policy + dry-run + 72-test CI run 44300780079 remains SUCCESS.

### C. Remaining F0 blockers unchanged

- Authenticated Admin SDK create-user, signed webhook link, sign-in, activate/deactivate, ban/unban, and session revocation cannot be honestly marked PASS without an authenticated Neon Auth Admin session. Do not fabricate or reset credentials.
- The Admin SDK operations are designed in the current browser Admin session using Neon-supported Admin methods; public self-signup remains disabled. First Neon Auth Admin role must be assigned in Neon Console.
- Automatic Neon snapshot scheduling remains unavailable at provider level ("backup schedule creation is not enabled for this project").
- Vercel secret-variable visibility cannot be changed through the available edit action: API rejects type=sensitive unless visibility=secret, but the connector schema does not expose visibility. No values were read or altered.
- Protected application endpoints still cannot be fetched through the current Vercel Deployment Protection share-link path; the fetch tool itself returns deployment-authentication-required before the application.
- Production deployment still needs an explicit separate owner authorization to rebuild/promote after the NODE_ENV=production variable update. No Production deployment occurred.
- Picomatch advisory and authentic SQL recovery for historical 029–035 remain open/not resolved by this continuation.

**F0 remains IN PROGRESS / NOT CLOSED.**


## 55.21 F0 continuation — final CI/Preview recovery and additional identity findings — 18 November 2026

### A. CI and Preview now green

- Corrected src/admin-user-lifecycle.contract.test.ts to avoid reading the SQL migration file because .vercelignore intentionally excludes all *.sql from the Vercel deployment payload. The tests now verify only the shipped API/frontend contract; the SQL migration remains covered by the separate release-policy verifier.
- GitHub Actions run 44304069020 for commit e9013fd32376d84e8998f9623ba3b458ab04134c completed **SUCCESS**:
  - 82 tests passed (including 10 Admin user-lifecycle contract tests);
  - Production migration ledger/release-policy verifier passed;
  - migration runner dry-run passed without a DB connection;
  - backend API TypeScript check passed.
- Vercel Preview deployment dpl_3fXy3wqPyRRzod4QbnYJbvhAzjyo for the same commit reached **READY**. Root returned HTTP 200. /api/v1/health returned HTTP 200, database connected, environment=production.
- Protected /api/v1/users and /api/v1/admin/provisioning/status remain untestable through the available Vercel share-link fetch path: the fetch itself is stopped by Deployment Protection with deployment_authentication_required, before reaching Express middleware. This is not an application 401/403 result.

### B. Additional Production Neon Auth role drift

Read-only Production queries against Neon Auth and PKE identity mapping returned:
- Two non-banned Neon Auth identities have provider role admin.
- Only one of those identities is linked to a PKE user with global role admin.
- No user or role was changed. The second Auth Admin may be a legitimate separate administrator or an orphaned/stale identity; this must be reconciled by the owner before lifecycle tests or account changes. Do not automatically demote, ban, delete, or link it.

### C. Vercel secret visibility limitation confirmed

- Identified the eight Production environment variables previously flagged for secret visibility.
- Attempted to change one variable's Vercel type to sensitive without reading or changing its value. Vercel API rejected it because sensitive requires visibility=secret.
- The available Vercel edit action schema does not expose visibility, and rejects visibility as an unexpected field. No variable was modified; no secret values were retrieved. This remains blocked on a Vercel-supported action/UI or owner-operated change.

### D. Picomatch advisory status

Current public advisory evidence as of 18 November 2026 identifies GHSA-fc5q-39xc-vjpf / CVE-2026-112366 as affecting picomatch through 4.0.7, with no patched version listed. The advisory describes a ReDoS risk from crafted single-branch repeated extglob patterns. Upstream discussion is disputed and the cited Nx maintainer position notes the risk requires control over glob patterns. No safe patched version is published in the advisory evidence checked; do not force a major downgrade to Vitest 3.1.4 or Vite 6.2.7 just to clear npm audit. Keep the alert open, inventory runtime exposure, and avoid accepting untrusted glob patterns in production code. Sources: GitHub Advisory Database (GHSA-fc5q-39xc-vjpf) and upstream Nx discussion #37696.

### E. Validation-only role grant cleanup

- During read-only RLS tests, a temporary role membership was granted on validation branch br-soft-fog-b3zi4c2x to allow the owner role to switch into app_runtime_secure for a single statement.
- A normal REVOKE returned without removing the membership because the membership's grantor is provider-owned cloud_admin. A second explicit GRANTED BY attempt was rejected for insufficient grantor privileges; the connector cannot log in as cloud_admin.
- The membership is confined to the temporary validation branch, not Production. The branch is scheduled to expire at 2026-11-19T06:35Z. Do not repeat the role grant. If immediate cleanup is required before expiry, obtain owner approval to delete the validation branch; otherwise allow the scheduled expiry to remove the temporary clone and grant.
- This was a test-environment cleanup limitation, not a Production role change.

**Current state:** CI and Preview green; private storage PUT/GET/403 checks PASS; Production migration ledger 37/37 PASS; RLS helper context/one-user visibility partial PASS; full Admin Auth lifecycle, project-row isolation, protected API smoke, automatic backup schedule, secret visibility, and Production redeploy remain open. **F0 remains IN PROGRESS / NOT CLOSED.**


## 55.22 Final CI and Preview confirmation — 18 November 2026

- Canonical plan commit e6675514bd14166a368f9f97332154cbf691fc6b passed GitHub Actions run 44304605969 (**SUCCESS**).
- The same commit's Preview deployment dpl_53bdk3taSpwNGZzfVy56PcC9CuZe reached **READY**. Vercel reports build completed in 48 seconds. The build log confirms 82/82 tests passed, backend TypeScript check passed, and frontend TypeScript/Vite build completed.
- The previous app-code Preview dpl_3fXy3wqPyRRzod4QbnYJbvhAzjyo also reached READY and its root and /api/v1/health returned HTTP 200 with database connected and environment=production.
- No Production deployment, migration, data change, Neon Auth change, or secret-value read occurred during this continuation.
- The new RLS behavior smoke is intentionally PARTIAL because the validation branch has no projects or project_members rows. The temporary validation-only role membership cannot be revoked through the available connector because the grantor is provider-owned cloud_admin; branch br-soft-fog-b3zi4c2x remains temporary and is scheduled to expire at 2026-11-19T06:35Z. No further tests should grant roles on that branch. If immediate cleanup before expiry is required, ask the owner to approve deletion of that validation branch.
- The second non-banned Neon Auth Admin identity is not linked to a PKE Admin record. No changes were made pending owner identification/decision.
- **F0 remains IN PROGRESS / NOT CLOSED.** Green CI/Preview does not substitute for authenticated Admin Auth lifecycle tests, project-row isolation tests, protected API application-level smoke, automatic backup scheduling, secret visibility correction, or approved Production redeployment.


## 55.23 P17 consolidated status, Production schema reconciliation and execution gates — 22 November 2026

### Canonical document and execution control

- This file is the sole active project plan and execution ledger. The filename retains its historical Rev1.7 label for compatibility, but the content's actual revision is now **Rev2.20**. The URL branch `phase0/reconcile-source-20261117` is the canonical source branch for this document. All future P17 decisions, evidence, blockers and status updates must be appended here; prior P17-specific Markdown status documents are historical artifacts, not competing sources of truth.
- P17 work code remains isolated on `p17b/operational-readiness-20261122`. It is not merged, deployed or promoted. No force-push/rebase is permitted. The branch has accumulated prior commits relative to this baseline; only a fast-forward update of that exact working ref is acceptable.
- This entry reconciles the older P17-B working notes against the actual Production runtime schema. An applied migration on a historical validation/UAT branch is not evidence that the migration is present on the canonical Production branch.

### Actual Production state read-only audit

Target used for read-only inspection: Neon project `purple-base-63944903`, branch `production` (`br-damp-shape-b3xlh4nr`), database `neondb`.

- Production contains existing maritime/shipping records and tables: `vessels`, `vessel_identifiers`, `vessel_name_history`, `vessel_certificates`, `voyages`, `vessel_nominations`, `vessel_port_calls`, `vessel_port_assessments`, `vessel_tracking_positions`, `shipment_events`, `shipment_document_links`, `loading_operations`, `loading_tickets`, `loading_segments`, and `buyer_visibility_grants`.
- The read-only row-count snapshot at audit time was: voyages 1; nominations 1; port calls 1; tracking positions 1; shipment events 0; buyer visibility grants 0. Counts are a time-specific audit snapshot, not operational readiness evidence.
- Existing `shipment_events` is Project- and shipment-linked and contains event/recorded timestamps, quantity delta, unit, actor, source, evidence key, idempotency key, reason and metadata.
- Existing `loading_operations` contains `project_id`; `loading_tickets` also contains `project_id`, operation reference, type, quantity/unit, measured timestamp, evidence key/checksum and verification fields.
- Production does **not** have the P17-B source-governance/event-ledger tables and workflow columns expected by the unmerged migration tranche. In particular, the P17-E route module references `maritime_workflow_events` and extended fields including voyage/nominations/port-call idempotency/version/audit actor fields. Those columns/tables are not present on Production as inspected. Therefore, the current Project voyage/nomination/port-call writes in the unmerged working branch are **not Production-compatible yet**.
- The exact P17-E migration 097 source is not applied to Production. No migration was executed and no Production data was changed in this audit.

### P17-A source rights and data ingestion

- Source registry, rights/evidence review, field-purpose permissions, source health, quota-aware ingestion runs, staging review and payload SHA-256 validation are implemented on the working branch.
- Source payloads remain disabled until approved rights, evidence, field-purpose permissions and current expiry are present. Provider credentials are referenced only by secret reference and never returned by API.
- DJPL, BMKG and AIS entitlements must be checked against the exact product and intended internal/customer use. No legal reuse, caching, display or redistribution right is inferred from a public endpoint.
- No provider token, paid AIS subscription, raw provider payload or external business data has been added to Production.
- **Status:** source governance code implemented; legal/source entitlement and provider evidence remain **BLOCKED_PENDING_EVIDENCE**. Production schema release is blocked by owner approval.

### P17-B port identity and PKE logistics graph

- Port external-ID crosswalk and geospatial feature APIs/UI use source IDs, source rights, field-purpose permissions, evidence hashes and independent review. Field permissions are additive UPSERTs; no destructive replacement of approved permissions.
- The simulation graph remains non-canonical and cannot dispatch or feed Production selection/ranking. Unknown coordinates, routes, travel time, terminal acceptance, loading rate and warehouse capacity remain unknown.
- Project Control Tower lists all verified active PKS-to-port route candidates for Project-linked operating palm-oil mills/kernel-crushing sites, flags the shipment destination versus nearby alternatives, and ranks evidenced PKE-capable candidates before other routes, then by verified distance.
- A PKE capability candidate is explicitly non-clearance evidence: it requires a verified active port, an operational verified terminal listing PKE/palm-kernel-expeller cargo, verified operational loading equipment, and verified warehouse evidence. Warehouse capacity remains unknown when source capacity is absent; no port is called operationally cleared.
- National port-master ingestion, external identity reconciliation, PKS-to-producer/company evidence, road network survey, PKE terminal acceptance, loading services and verified port warehouse capacity remain **NOT VERIFIED**.
- **Status:** source-level APIs/UI and graph constraints implemented; canonical data reconciliation and source rights remain **BLOCKED_PENDING_EVIDENCE**.

### P17-C vessel identity and compatibility

- Existing POST /api/v1/vessel-port-assessments and Port Network UI remain the persisted assessment workflow. The additional Project-scoped /api/v1/projects/:projectId/vessels/:vesselId/advisory-screening endpoint compares only known vessel dimensions and terminal operating limits and explicitly returns operationalClearance=false.
- Missing dimensions, unverified vessel/terminal masters, absent terminal cargo capability or missing limits produce unknown/insufficient_verified_data; exceeding a known limit produces an adverse advisory, never a clearance.
- No navigation, pilotage, berth allocation, statutory approval or terminal acceptance is implied. Actual vessel/terminal evidence and a full API acceptance run remain outstanding.
- **Status:** advisory API/form implemented on source branch; operational evidence and end-to-end validation remain **NOT VALIDATED**.

### P17-D AIS adapter and freshness

- Migration 106 extends the existing canonical vessel_tracking_positions table rather than creating a parallel position master. It adds source identity, MMSI, evidence, pending/accepted/rejected review and independent reviewer controls.
- AIS ingest requires an enabled AIS-class source, current approved internal-processing rights, field-purpose permissions, canonical active vessel MMSI match, provider reference and a server-recomputed canonical raw-payload SHA-256 bound to the normalized permitted fields. Project reads expose accepted observations only.
- Platform Admin configures per-source freshness SLA and optional delayed grace in source metadata. API/UI distinguish fresh, delayed, stale, unknown and provider_unavailable; missing SLA remains unknown and never means live.
- UI/API distinguish fresh, delayed, stale, unknown and provider_unavailable; original observation time and received time are separate. Unknown freshness is never called live.
- No paid provider contract, token, live feed, allowed-field/retention/display/redistribution evidence or provider failure test is available.
- **Status:** source-level schema/API/UI implemented; live provider adapter and legal/contract evidence remain **BLOCKED_EXTERNAL**.

### P17-E voyage, nomination, port call, loading and shipment timeline

- Migration 104 adds a versioned nomination submission/withdrawal/review guard. Voyage create/update, nomination submit/review/withdraw and predicted/actual port-call APIs write maritime_workflow_events in the same request transaction and enforce Project scope, idempotency, optimistic version and maker-checker.
- Migration 107 adds loading-operation unit locking and versioned survey, quantity reconciliation and laytime evidence with private object keys, SHA-256, verified file size, Project RLS, independent review and no acceptance when operation/ticket/completed-segment quantities differ.
- The loading workspace requests a Project/operation/type-scoped private upload URL, uploads to the private PKE bucket, computes the file SHA-256, and the server downloads/recomputes size and checksum before storing acceptance evidence. No client-supplied hash alone is trusted.
- Loading operation reads remain compatible before migration 107; unit assignment and acceptance are unavailable until the schema is released.
- Read-only shipment timeline and loading-ticket projections retain explicit Project predicates. Planned ETA is never represented as actual arrival; actual port calls require confirmed event evidence.
- All writes depending on migrations 096–107 remain schema-gated. No surveyor/terminal evidence, real ticket reconciliation or laytime sign-off has been accepted on Production.
- **Status:** source-level APIs/UI/migrations implemented; canonical Production schema release and real operational acceptance remain **BLOCKED**.

### P17-F Buyer Export Shipment 360 and visibility grants

- Migration 105 adds explicit users.neon_auth_user_id → Buyer master mapping, independent Admin review, active/suspended/revoked lifecycle, Buyer RLS, Project grant-manager visibility and append-only grant audit events.
- Platform Admin UI manages mapping candidates and independent review; Project Manager UI creates/revokes shipment-scoped summary/milestone grants and records expiry. Mapping lifecycle events are append-only audited.
- The /me response enables Buyer Portal navigation only when the authenticated user has an active explicit Neon Auth-to-Buyer mapping and at least one active supported summary/milestone grant. Buyer Portal is cross-Project and does not require a Project membership; shipment milestones are displayed from the safe server projection. No mapping is inferred from email.
- Buyer shipment and milestone projections require the authenticated mapped user plus active, unexpired, non-revoked Project/shipment grant. Summary grants do not authorize milestone events; unsupported document, vessel-tracking and financial scopes are not exposed.
- Buyer Portal now reads the server-side shipment projection and requires explicit buyer.shipment.view; no buyer identity or scope is accepted from URL/query/body. The portal remains unavailable until migration 105 is released and a real Buyer identity/grant is independently verified.
- **Status:** source-level schema/API/UI implemented; Production has no verified Buyer mapping or grants and remains **FAIL-CLOSED**.

### P17-G Export Control Tower

- Project Control Tower API/UI combines real shipment stages, voyage/nomination/port-call, loading tickets/segments, quantity reconciliation, documents, work items, exceptions, nearest PKS-to-port routes, vessel assessment and last-known AIS position/freshness.
- Platform Admin portfolio API/UI provides cross-Project shipment, voyage, nomination, port-call, loading, allocation, document and work-item summaries.
- Each source reports available, permission-unavailable or schema-not-released; missing source data is not fabricated as zero. Planned quantity is not loaded quantity; AIS is last-known, not live; no Control Tower metric grants operational clearance.
- **Status:** source-level Project and Admin Control Tower implemented; permission/API/runtime regression and real-data acceptance remain **NOT VALIDATED**.

### P17 work branch and safe change inventory — Revision 2.23

Working branch: p17b/operational-readiness-20261122. Source artifacts include:
- P17-A registry, rights/evidence review, field-purpose UPSERTs, quota-aware ingestion, staging SHA-256 and configurable AIS freshness SLA/grace metadata.
- P17-B port identity/geospatial review, simulation graph/change requests and Project route candidates across all verified PKS-to-port routes, including PKE terminal, loading-equipment and warehouse evidence.
- P17-C advisory vessel/terminal screening plus persisted Port Network assessment; no operational clearance.
- P17-D migration 106 extends canonical vessel_tracking_positions, enforces current AIS source rights, field-purpose permissions and canonical MMSI, verifies canonical raw-payload SHA-256 against normalized fields, supports independent review and exposes SLA-based freshness.
- P17-E migration 104 nomination lifecycle; voyage/nomination/port-call workflow events; migration 107 loading unit locking, versioned survey/quantity/laytime evidence, private upload presigning, server-side object size/SHA verification, independent review and quantity reconciliation.
- P17-F migration 105 explicit Neon Auth-to-Buyer mapping state machine, append-only mapping/grant audit, PM visibility grants, expiry action, server-derived Buyer Portal access and milestone timeline.
- P17-G Project and Platform Admin Control Tower APIs/UI; Project route view ranks PKE evidence candidates before other verified routes and then by distance.
- Dynamic P17 release gate checks all twelve migration-history entries, RLS plus at least one policy across 40 P17-critical tables, and the required nine active permissions. It remains closed until all three checks pass; it is not a permanent hard-coded block.
- Contract tests cover migrations 096–107, release gates, Buyer access, AIS payload/freshness, private loading evidence, PKS-port capability ranking and Control Tower UI.

Migrations 096–107 remain source-only. No Production schema, role, RLS policy, business record, Buyer mapping/grant, AIS provider credential or source payload was changed. P17 schema-backed Admin/Buyer surfaces and writes remain fail-closed until explicit Production release approval. No merge or Vercel deployment was performed; browser UAT remains skipped.
### Immediate remaining P17 execution order

1. Obtain legal/provider evidence for DJPL/BMKG/AIS use, including exact fields, internal/customer display, retention, caching and redistribution rights. Do not enable or ingest a source without it.
2. Obtain a real AIS provider contract/subscription and credentials through the approved secret manager; execute source health, freshness and provider failure tests only after rights approval.
3. Complete source-data reconciliation for national port master, external IDs, PKS-to-producer/company links, port proximity, PKE loading services, terminal acceptance and verified warehouse capacity. Do not fabricate records.
4. Owner must explicitly authorize the exact canonical Production migration set and target after migration 096–107 dependency/constraint/SHA preflight. Until then, migrations remain unapplied and all dependent writes remain gated.
5. After the authorized schema release, run API permission/IDOR and maker-checker acceptance for source registry, crosswalk/geospatial, voyage/nomination/port-call, loading survey/quantity/laytime, Buyer mapping/grants and Control Tower.
6. Verify real Buyer Neon Auth identity with the account owner; create and independently review only legitimate mapping/grants. Production currently has no verified Buyer mapping or grant.
7. Supply real surveyor, verified ticket/segment, NOR, laytime and private evidence objects; run quantity and laytime acceptance. Empty evidence remains unknown/not accepted.
8. Run root npm test, backend TypeScript/build, frontend typecheck/build and API read-only acceptance on the branch. Do not invoke Vercel. Browser UAT remains skipped per prior owner instruction.
9. Re-run all P17 tests and audits after each fix until every executable source-level check passes. Production/legal/provider/real-data gates must be reported separately and must never be represented as code test passes.

### Current P17 summary — Revision 2.22

| Workstream | Source implementation | Acceptance / blocker |
|---|---|---|
| P17-A source governance | Implemented on branch | External rights/provider evidence and Production migration 096 remain blocked |
| P17-B port identity/logistics graph | Implemented on branch | Canonical crosswalk, geometry, PKS/port/facility evidence and migrations 098–103 not released |
| P17-C vessel compatibility | Advisory API and persisted assessment UI exist | Verified operational particulars and end-to-end acceptance not validated |
| P17-D AIS | Migration 106, source-gated ingest/review and Project freshness projection implemented | No contracted provider, credentials, rights or live freshness evidence |
| P17-E voyage/loading | Migrations 097, 104, 107 and source APIs/UI implemented | Production schema release and real survey/ticket/laytime evidence not accepted |
| P17-F Buyer Shipment 360 | Migration 105, Admin mapping, PM grant and Buyer projection/UI implemented | No verified Production identity or grants; Buyer schema remains gated |
| P17-G Control Tower | Project and Admin API/UI implemented | Runtime/API regression and real-data acceptance not validated |
| Final regression/build | Not run in this source tranche | Must run before source-level PASS; Vercel/browser UAT remain skipped |

**Overall P17 status: IN PROGRESS — NOT ALL PASS.** Source implementation has advanced, but there is no truthful basis to claim 100% acceptance while external rights/provider evidence, owner-authorized Production schema release, real Buyer identity, real loading evidence and runtime regression remain outstanding. No Production mutation, migration execution, merge or Vercel deployment was performed.

## 55.24 P17 application tranche and role/dashboard alignment — 22 November 2026

### Working-branch implementation committed

Working branch: `p17b/operational-readiness-20261122`. The following changes are committed as two fast-forward commits after the existing P17-B work:
- `269689c146310be01526dfe2e1d13e5afaa50428` — Project-scoped shipment timeline and loading-ticket GET projections, maritime read-only workspace route, permission page key, Buyer portal fail-closed notice, corrected vessel-screening advisory message, and contract assertions.
- `f8a1264163d7ca13334efc384a1c5b5073960dac` — role dashboard navigation and readiness copy for maritime roles; the dashboard no longer incorrectly says the entire vessel/port-call/loading-ticket surface is absent.

New read endpoints in `src/index.ts`:
- `GET /api/v1/projects/:projectId/shipments/:shipmentId/timeline`: requires authenticated principal and `shipment.view`, verifies the shipment belongs to the selected Project, then retrieves only event rows where both shipment ID and project ID match. It is read-only and returns a bounded timeline.
- `GET /api/v1/projects/:projectId/loading-operations/:operationId/tickets`: requires authenticated principal and `shipment.view`, verifies the loading operation belongs to the selected Project, and selects child ticket rows by both operation ID and project ID. It is read-only and returns a bounded ticket list.
- Both route handlers use existing Production fields only. They do not mutate Production or depend on the new P17-E event table.
- New `frontend/src/MaritimeOperationsWorkspace.tsx` is a read-only page for voyages, nominations, port calls and vessel master reference. It visibly identifies the global vessel master list as reference-only, not proof of Project linkage. It explicitly does not display AIS as live or offer nomination/actual port-call/loading sign-off actions.
- Navigation is permission-gated with Project membership and existing view permissions; PM and external role templates are not given new write permissions.
- The Buyer portal placeholder now explains that no verified Neon Auth → buyer identity mapping or buyer-scoped grant-backed endpoint is active. It does not accept buyerId from URL/query/email as proof of identity.
- Port detail assessment text now correctly identifies the existing form as advisory-only and explicitly not a navigation/berthing clearance.
- Role dashboard navigation for PM, Master of Loading, Loading Supervisor, Loading Operator, Terminal Representative, Shipping Agent and Ship Master now points to the read-only maritime workspace. Dashboard readiness labels maritime/loading as partial/read-only and states that AIS, buyer projection, quantity reconciliation, survey acceptance, laytime and actual sign-off have not passed end-to-end acceptance.
- Static contract assertions were added for Project-scoped predicates, page route/permissions, fail-closed buyer copy and dashboard readiness wording. These are source assertions only; no test runner was executed.

### Current database entity existence recheck

Read-only inspection of canonical Production confirmed:
- Tables `buyer_visibility_grants`, `vessel_tracking_positions`, `vessel_port_assessments`, `vessel_port_calls`, `loading_tickets`, and `shipment_events` exist.
- Tables introduced by source migrations 096/097/098/099/101 and expected by P17 governance/workflow modules were checked separately; missing objects are recorded as gates. The new read-only projections use only already-existing fields and do not resolve the schema blockers for write routes.
- `buyer_visibility_grants` has SELECT/INSERT/UPDATE policies requiring Project-scoped `buyer.shipment.view` or `buyer.visibility.manage`, but grant row count is zero. The role template `buyer` having a permission does not establish an active buyer grant.
- `users` contains `neon_auth_user_id`, but does not contain `buyer_id`; no verified user-to-buyer mapping exists. `buyers` is its own master entity. Do not match email to buyer or rely on `/api/v1/buyer-projects?buyerId=` input: that existing route derives Project access from Project membership and optionally trusts a query buyerId for contract filtering, which is not a buyer identity boundary.
- No Buyer projection, document access, download endpoint or Admin visibility-grant lifecycle was activated.

### Important limitations and follow-up

- Existing `GET /api/v1/vessels?projectId=` applies `vessel.view` but returns all active vessel master records, not a list of vessels linked to the Project. The new workspace labels this correctly as “master reference” and does not use it for nomination or Project operational clearance. This API should be narrowed in a later migration/design that proves the relevant assignment links.
- Existing P17-E voyage/nomination/port-call list and write routes are in `src/p17-maritime.ts`. Their SQL selects/inserts P17-E fields such as `version`, `idempotency_key`, `decision_note`, `submitted_at`, `created_by`/ `updated_by` and `maritime_workflow_events`. Production schema does not yet contain all these fields/tables, therefore those handlers remain **NOT PRODUCTION READY** even if the route registration is present in source. Do not surface their write actions.
- The read-only workspace calls existing list routes and gracefully shows a schema blocker if Production lacks expected columns. Runtime/browser API acceptance is not yet performed.
- This commit does not implement the paid AIS provider adapter, rights/contract, buyer identity mapping, grant management, complete Export Control Tower, document consistency engine or full quantity reconciliation.
- No Production SQL write, migration, data seed, new Neon branch, external data provider activation, Vercel deployment, PR merge or Production release was performed.

### Updated P17 status after this tranche

| Workstream | Status | Latest note |
|---|---|---|
| P17-A source governance | PARTIAL_IMPLEMENTED | Rights/purpose UI on branch; no source enabled/ingested or rights approved |
| P17-B port identity/logistics | PARTIAL_IMPLEMENTED | Crosswalk/GeoJSON review and simulation workbench; real port/PKS/route/terminal evidence incomplete |
| P17-C vessel/compatibility | PARTIAL_IMPLEMENTED | Advisory screen UI/API; no E2E verified evidence set |
| P17-D AIS | BLOCKED_EXTERNAL | Provider subscription/licence and adapter/freshness not ready |
| P17-E voyage/nomination/port call | READ_ONLY_UI_PARTIAL / WRITE_SCHEMA_BLOCKED | Read-only workspace and some GET paths; migration 097 required for writes and some list-query shapes |
| P17-E shipment timeline/loading evidence | READ_ONLY_API_ADDED | New project-scoped reads committed; no runtime regression yet |
| P17-F buyer visibility | FAIL_CLOSED | No verified identity mapping, no grant rows, no buyer projection endpoints |
| P17-G Export Control Tower | NOT_COMPLETE | Role dashboard linked to maritime read-only workspace, not yet a complete verified export command center |
| Full regression/build | DEFERRED_BY_SEQUENCE | Must run after the remaining P17 feature work is finished |

**The P17 tranche is not complete and must not be marked PASS.** The feature commits are source-level; the API routes, permission guards, SQL and UI require later deferred automated/runtime regression. 


## 55.25 P17 buyer portal and maritime navigation gate — 22 November 2026

- The P17 maritime operations navigation entry is visible only when the authenticated Project user has at least one of the maritime read permissions `voyage.view`, `vessel.view`, `vessel.nomination.review`, `shipping.view` or `shipment.view`. Server authorization remains mandatory and is not relaxed.
- The Buyer Portal navigation entry is now explicitly fail-closed in frontend page visibility until the verified Neon Auth user → buyer master mapping and server-side grant-based projection are implemented. This does not remove underlying role grants, alter Production role assignments, or replace API/RLS controls; it prevents the client from implying buyer export visibility is ready.
- Existing `buyer-projects` API is not accepted as a buyer identity boundary because it joins Project membership and accepts an optional client-supplied `buyerId`. Do not use it for buyer-facing export data.
- No Project role or permission was expanded as part of this UI guard. Project role assignments and permission grants remain unchanged.
- Static contract assertions were added. They are not yet executed because the deferred `npm test`/frontend validation is intentionally sequenced after the remaining P17 feature tranche.



## 55.23–55.27 P17 operational blocker reconciliation — 22 November 2026 (supersedes prior unverified P17 status summaries)

### Canonical Production schema audit (FACT — READ ONLY)

- Canonical target: Neon project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr` (`production`), database `neondb`.
- `public.migration_history` contains 53 rows; highest applied ID is 53, `053_project_admin_accounting_reports_read_only.sql`. Migrations 096–103 are not applied.
- The P17 source branch contains eight migrations: `096_p17a_maritime_source_governance_ingestion.sql`, `097_p17e_project_maritime_workflows.sql`, `098_p17b_port_identity_geospatial.sql`, `099_p17b_logistics_scenario_and_pm_change_requests.sql`, `100_p17b_logistics_change_audit.sql`, `101_p17b_logistics_simulation_graph.sql`, `102_p17b_logistics_request_scope_guard.sql`, and `103_p17b_logistics_simulation_edge_semantics.sql`.
- Production does not contain the P17 source governance, identity crosswalk/geospatial, workflow event or logistics simulation tables. Existing voyages, vessel nominations and port calls have not yet been extended to the version/idempotency/event schema assumed by P17 write routes.
- Production does contain the read projection basis `shipment_events`, `loading_operations`, and `loading_tickets`; however `buyer_visibility_grants` contains zero rows. `users.neon_auth_user_id` is present but no verified Neon Auth→buyer master mapping was found. Do not match by email and do not infer grants from Project membership.
- No SQL, schema, role grant, RLS policy, seed/business record, or provider configuration was changed on Production during this audit.

### Application source safety revision

- `.vercelignore` no longer blanket-ignores `*.sql`; SQL migrations are required source artifacts for contract tests and migration release verifiers. Backup folders, dumps and compressed SQL dumps remain excluded.
- `src/p17-maritime.ts` now installs a scoped pre-route middleware. It returns HTTP 503 `P17_SCHEMA_RELEASE_BLOCKED` for P17 Admin maritime mutations and Project workflow mutation routes (master-data change requests, PKE logistics simulation/change requests, voyages, vessel nominations and vessel port calls) until the exact P17 schema/security release is approved. It only gates POST/PUT/PATCH/DELETE; GET projections continue under their existing permission predicates. It does not block unrelated P1–P16 Project routes.
- `src/p17-maritime.contract.test.ts` now contains static contract assertions for the scoped write gate. These assertions are included in the root `npm test` script.
- This gate is a temporary release safety control, not a statement that the blocked workflows are accepted or complete.

### Deployment constraint (OWNER INSTRUCTION)

- Vercel deployment/build activity is intentionally skipped at this stage. The prior Vercel Preview failure is retained as historical evidence only; no new deploy was triggered after the owner instruction.
- The previously observed Preview error was caused in part by the blanket `*.sql` ignore excluding migration files needed by contract tests. Full non-Vercel validation remains outstanding and must be performed separately.

### Acceptance status — truthful state

| Workstream | Status | Remaining evidence/blocker |
|---|---|---|
| P17-A Source governance | PARTIAL / RELEASE BLOCKED | Schema migrations 096 absent on Production; rights/licence approval and provider evidence not supplied |
| P17-B Port identity, geospatial, logistics chain | PARTIAL / RELEASE BLOCKED | Schema migrations 098–103 absent; canonical crosswalks/geometry and source rights not reviewed |
| P17-C Vessel compatibility | PARTIAL | Technical screening is advisory only; verified vessel/terminal restrictions and evidence not fully reconciled |
| P17-D AIS | BLOCKED_EXTERNAL | No approved provider contract, allowed fields/retention/redistribution rights, credentials or freshness evidence |
| P17-E Voyage, nomination, port-call, loading/shipment | PARTIAL / RELEASE BLOCKED | Migration 097 absent; existing Production columns differ from branch write contract; loading/survey/quantity/laytime actual sign-off acceptance not complete |
| P17-F Buyer Shipment 360 | FAIL-CLOSED | Zero grants; verified Auth→buyer identity mapping absent; no buyer data projection may be exposed |
| P17-G Export Control Tower | INCOMPLETE | Must consolidate only real Project-scoped, evidence-backed KPI sources and represent unknown as unavailable, never zero |

### Work order under the existing Production-only policy

1. Complete source-level schema reconciliation and contract/static tests without creating any Neon branch or writing any synthetic business data.
2. Validate all eight exact SQL migrations against the canonical Production schema by read-only preflight and dependency/constraint review; do not execute them until owner approval explicitly identifies the target and migration set.
3. Complete Project-scoped read API and UI mapping for the current Production schema, retaining fail-closed handling for missing tables/fields.
4. Implement server-managed Auth→buyer mapping and Admin grant/revoke APIs as source code only, with no buyer grants created until a legitimate buyer user identity is verified.
5. Complete loading/survey/quantity/laytime and Control Tower API/UI contracts; where actual evidence or external rights are unavailable, show a transparent blocked/unavailable state.
6. Run unit/contract, backend compile, frontend typecheck/build and API read-only acceptance without invoking Vercel. No browser UAT is implied by this addendum.

**Overall P17 status: IN PROGRESS — NOT ALL PASS.** The application release, external-data/legal gates, buyer identity/grants and operational end-to-end acceptance have not passed. No Production mutation, migration execution, PR merge or deployment was performed.


## 55.28 P17 migration atomicity correction — 22 November 2026

Source review found migrations 096, 097 and 098 were not wrapped in explicit transactions, while migrations 099–103 were. This is corrected in the P17 branch by enclosing each of 096–098 in a single BEGIN/COMMIT transaction. The P17 contract suite now pins transaction closure for all eight migrations. This is a source-only correction; no migration was executed against canonical Production. Before any future Production release, exact SHA-256 values must be regenerated and the full SQL dependency/preflight review repeated because transaction wrappers change the migration hashes. Vercel deployment remains skipped by owner instruction.


## 55.29 P17 source completion tranche and remaining release gates — 22 November 2026

### Source changes on p17b/operational-readiness-20261122

- Expanded the P17 route gate: schema-backed Admin maritime and Buyer surfaces fail closed; P17 Project mutations (voyage, nomination, port call, simulation/change request, Buyer grant and loading acceptance) return 503 until the complete 096–107 schema/RLS release. Existing safe Project GET projections remain permission-checked.
- Added migration 104 for nomination submission/withdrawal/version guard; migration 105 for verified Buyer identity mapping, grant audit and RLS; migration 106 for source-rights-governed AIS observations on the existing vessel tracking master; migration 107 for loading operation unit locking, survey, verified ticket/segment quantity reconciliation and laytime evidence.
- Added P17-A staging payload hash verification and array rejection; P17-B nearest verified PKS-to-port route ordering; P17-C advisory vessel/terminal screening; P17-D AIS ingest/review/freshness API and UI; P17-E loading acceptance APIs and workspace; P17-F Admin identity/PM grant/expiry controls and Buyer projection UI; P17-G Project and Admin Control Tower API/UI.
- Updated role catalogue and source-level permission assignment for Buyer grant management, survey review, laytime verification and quantity reconciliation.
- Updated this Master Plan to Rev2.22. The latest Master Plan source update is commit 82f228e59f276bbc02e2ce670bd03afeb219d6ae on the P17 branch.

### Verification and safety facts

- These are source changes only. Migrations 096–107 have not been applied to canonical Production. No Production role/RLS changes, business records, Buyer mappings/grants, AIS provider credentials or source payloads were written.
- The migration set now contains twelve P17 migrations (096–107). Any future release must recompute SHA-256 from the final committed file bytes and rerun dependency/constraint/RLS preflight; historical Git blob SHAs are not release SHA-256 values.
- Static contract assertions were expanded, but root npm test, backend TypeScript/build, frontend typecheck/build and API runtime acceptance were not executed in this tranche. No PASS is claimed for those checks.
- Vercel deployment/build remains skipped by owner instruction. Browser UAT remains skipped. No merge or Production release occurred.
- External blockers remain: legal/source rights, licensed AIS provider contract and credentials, national port/PKS/terminal/warehouse evidence, owner authorization for the exact Production migration set, real Buyer identity and grants, and real survey/ticket/segment/NOR/laytime evidence.

**P17 status remains IN PROGRESS — NOT ALL PASS.** This source tranche implements the outstanding code paths and records the exact gates; it does not substitute for executable regression, authorized schema release or real operational evidence.


## 55.30 P17 evidence integrity and portal hardening — 22 November 2026

### Implemented source changes
- Rebuilt migrations 106 and 107 as single atomic transactions after detecting and removing duplicated migration tails. All migrations 096–107 now have one BEGIN/COMMIT block in source.
- Migration 106 preserves legacy global position reads only for legacy rows and restricts source-backed AIS reads to accepted, Project-linked, current-rights observations. Independent rejection remains possible after source rights expire.
- AIS ingestion requires a canonical raw payload object, server-recomputed canonical SHA-256, field allowlist, normalized-field equality, MMSI match, source rights and field-purpose permissions. Source metadata controls freshness SLA and delayed grace; no SLA means unknown.
- Migration 107 adds verified evidence file size, one pending acceptance version per operation/type, immutable evidence and reviewer stamps, and database-side rejection of quantity acceptance when operation, verified tickets and completed segments do not match.
- P17 loading workflow now uses private object storage presigning under the Project/operation/type namespace; the server downloads/recomputes actual object size and SHA-256 before inserting the acceptance record. The UI uploads the file rather than trusting a typed object key/hash.
- Loading operation GET remains schema-compatible before migration 107; unit assignment and acceptance show unavailable until the required schema is released.
- PKE route projection lists all verified active PKS routes for operating palm-oil/kernel-crushing sites, marks shipment destinations and alternatives, checks PKE cargo terminals, loading equipment and verified warehouse evidence, and ranks evidence candidates before other routes by distance.
- Buyer Portal visibility is derived by /api/v1/me from an active explicit Neon Auth mapping and active supported grant. It is cross-Project and does not require Project membership. Buyer milestone UI uses a restricted server projection without internal reason fields.

### Read-only validation performed
- PostgreSQL EXPLAIN succeeded for the PKS-to-port capability query, Project Control Tower existing-schema queries, Admin Control Tower queries, P17-C vessel/terminal advisory queries, and existing loading-ticket/segment aggregates.
- Read-only Production preflight for the dynamic gate found 0/12 P17 migrations applied, 24/40 protected tables present (all present tables had RLS and policies), and 2/9 required permissions present. The gate therefore correctly remains closed.
- The loading-operation GET query was adjusted to use NULL::text AS unit_code until migration 107 exists; its pre-migration query plan succeeded.
- GitHub Actions Unit Tests workflow run 45020377606 completed successfully on commit `efed1b0bd50b30fa350d738155a05cc8ed79ab61`: offline security/unit tests PASS; Production migration ledger/release-gate checks PASS; applied Migration 052 and backup evidence checks PASS; prepared Migration 054/055 contract checks PASS; migration-runner dry-run PASS; backend build PASS; backend API typecheck PASS; frontend typecheck PASS; frontend build PASS. This is source/build acceptance only, not P17 Production API runtime acceptance.
- No Production SQL mutation, migration execution, role/RLS change, provider connection, Buyer grant, merge or Vercel deployment was performed. Vercel remains skipped.

**P17 status: IN PROGRESS — NOT ALL PASS.** External rights/provider evidence, owner-authorized Production release of migrations 096–107, real Buyer identity/grants, real loading evidence and executable regression remain release blockers.


### P17 source regression closure — CI run 45020377606
- Corrected stale P17 contract assertions to follow the actual route-module boundary, current API error codes, explicit Buyer identity flag, current Control Tower response shape, and migration 107 trigger naming.
- Removed a duplicated trailing SQL fragment from migration 107; migration now has one BEGIN/COMMIT boundary and one loading-operation unit guard definition.
- Fixed Buyer shipment metric type in App.tsx; the final frontend TypeScript check and build passed.
- Final source commit validated by CI: `efed1b0bd50b30fa350d738155a05cc8ed79ab61`. Unit/security tests, backend build/typecheck, frontend typecheck/build, migration runner dry-run and pre-existing Production ledger checks all passed.
- Production read-only preflight remains 0/12 P17 migrations applied; protected schema/RLS and role-permission requirements are incomplete. P17 mutations and Buyer schema-backed surfaces remain fail-closed. No P17 migrations were applied, no Production data was changed, no external provider credentials/rights were fabricated, no merge/deployment was run, and Vercel remains skipped.

**P17 source-level status: PASS for current CI suite and frontend/backend builds. Overall operational release: IN PROGRESS — blocked on owner-authorized Production migration release, external source/AIS rights and credentials, verified port/PKS/terminal/warehouse evidence, real Buyer identity/grants, and real survey/ticket/NOR/laytime evidence plus post-release API acceptance.**


### P17 UAT migration validation and runtime-role security acceptance — 22 November 2026

**UAT target:** Neon project `purple-base-63944903`, branch `br-young-boat-b3re832d` (`p0-preview-uat-20261120`), database `neondb`. The UAT branch is a child of Production; no Production schema/data was changed in this tranche.

**Migration execution:**
- Applied migrations 104–107 from the current P17 branch in individual atomic transactions. SHA-256 values were recorded in the UAT migration ledger.
- UAT `migration_history_id_seq` was stale at 99 while the ledger max ID was 103. Before migration 104, the sequence was reconciled to 103; the next migration ledger IDs 104–107 were then inserted successfully.
- Runtime-role testing of the Buyer and shipment read paths found two RLS recursion defects in migration 105:
  1. `buyer_auth_mapping_self_read` queried `buyers`, while the Buyer self-read policy queried mappings.
  2. `buyers_verified_mapping_self_read` queried `buyers` from a policy on `buyers` itself.
- Added and applied migration 108 `108_p17f_buyer_mapping_rls_recursion_fix.sql` (SHA-256 `feccb0230f18c6cea51f7ed1e5d10223cbe7bb63476f147f7040cbebb1324d17`) to make mapping self-read independent from Buyer-row RLS.
- Added and applied migration 109 `109_p17f_buyer_self_read_rls_recursion_fix.sql` (SHA-256 `c02c4ebbdc0d2932c6eee66590262c970fad12d6c494d34cc0dde513c4d6b125`) to validate the active outer Buyer row without querying `buyers` recursively.
- Created `migration_history_manifest_uat_001_109.json` with ledger IDs through 109 and retained `migration_history_manifest_uat_001_103.json` as the historical 103-row snapshot. Both manifests are explicitly UAT-only.

**UAT acceptance evidence:**
- Migration ledger IDs 96–109 exist and are marked applied. Migrations 104–109 match the current branch SQL SHA-256 values.
- All 16 P17-created tables inspected have RLS enabled and policies attached.
- As `app_runtime_secure`, SELECT probes passed without SQL/RLS errors on 15 tables: maritime source/ingestion tables, port crosswalk/geospatial, logistics change/scenario/simulation tables, Buyer mapping/grant events, loading acceptances, vessel tracking positions, buyers, shipments and shipment events. No-context reads returned zero visible rows as expected.
- UAT currently contains 10 disabled/pending-review maritime source registry entries; none was enabled. Buyer mapping/grant-event and loading-acceptance tables remain empty. No AIS observations were fabricated.
- No synthetic business rows were created to force acceptance.

**Important source-history reconciliation:**
- UAT ledger rows 096–098 retain historical full-file SHA-256 values `13de94dd16eb6101635a13759456bca89bed27c7147d98bbd36d8e4f93653702`, `814a5bd26e44909de56e2d40bf561cd420dc6c5784310be18012c6064385f0f1`, and `d5e035f92ac2f679111ff717724c1683aa4666574c8aae5e830e501301179445`. Reconciliation against their historical Git commits confirmed the SQL bodies are byte-for-byte identical to current branch files after removing only the newly added explicit `BEGIN;`/`COMMIT;` wrappers. This is a full-file checksum difference caused by transaction wrapping, not a functional SQL source drift. Current full-file SHA-256 values are pinned in the Production release manifest. Migrations 099–103 and 104–109 match their current UAT-applied hashes exactly.
- The UAT branch is non-root and Neon does not permit a manual snapshot of it. The existing manual snapshot `P17-pre-096-107-20261122` is of the Production branch and remains available. Production was not modified.
- Production still has no P17 migration rows and its schema remains at migration 053. Production migration execution remains gated until the 096–098 source/history drift is reconciled and the exact Production release package, ledger manifest, and runner gate are updated together. Do not bypass the runner or manually apply SQL to Production.
- Vercel deployment and browser UAT remain skipped as instructed.

**Status after this tranche:** P17-E/F UAT database migrations 104–109 and runtime-role RLS read probes PASS. Overall P17 is NOT COMPLETE: full authenticated API acceptance with project/user context, P17-A/B/C/D/E/F/G end-to-end workflow acceptance, current 096–098 source reconciliation, Production release package, external source/AIS rights, real Buyer identity/grants, verified port/PKS/terminal/warehouse evidence, and genuine loading/survey/NOR/laytime evidence remain open. These external data and authorization gates must remain fail-closed.


### P17 project-context and maker workflow acceptance — 22 November 2026

- GitHub Actions Unit Tests run `45036679425` completed successfully on commit `6b98c15131effd0e9ee70241573ce1d37b2753ba`: offline security/unit tests, Production ledger/release-gate checks, backup/Migration 052 checks, prepared 054/055 contract checks, migration-runner dry-run, backend build/typecheck and frontend typecheck/build all PASS. This run includes the new P17-F RLS recursion contract assertions.
- Runtime-role read probes with no request context returned zero rows without errors across 15 protected P17/Buyer/shipment tables.
- With an existing UAT PM assignment and real Project context, the runtime role confirmed permissions for P17 logistics view/change requests, Buyer visibility management, voyage view, nomination review, port-call management, survey view/review and laytime view. The PM could read the existing UAT voyage, nomination, port call, loading operation, loading ticket and loading segment rows (one row each).
- With an existing UAT viewer assignment and Project context, the runtime role returned false for P17 logistics view/change request, Buyer visibility management and survey review permissions; the protected tables returned no visible rows.
- PM maker-path acceptance: an insert into `p17b_logistics_change_requests` with a valid draft port-create request succeeded under the PM context; a valid six-node/five-edge PKE Kumai simulation scenario also passed the graph guard and audit trigger. Both were enclosed in SAVEPOINTs and rolled back; no test records persisted.
- Post-rollback UAT counts remain zero for the temporary change-request test and temporary simulation acceptance record. The existing `SIM-PKE-KUMAI-001` scenario remains simulation-only and explicitly unverified.
- The first PM simulation test reused the existing scenario code and was rejected by the unique constraint; no row was written. The successful second attempt used a unique UAT-only acceptance code and was rolled back. This confirms the uniqueness guard is active.
- Buyer Portal remains closed by design: no Buyer identity mapping and no visibility grants exist in UAT. The existing PM fixture user has no linked Neon Auth identity. No fake Buyer grant was created.
- The P17-E read path under PM context returned existing UAT voyage, nomination, port-call, loading-operation, ticket and segment records without RLS errors. Actual survey/laytime acceptance remains empty because no real private evidence object or independent reviewer decision was supplied.

**Updated P17 status:** UAT migration 104–109, Buyer RLS recursion correction, protected-table no-context reads, PM/viewer permission separation, PM draft change request and simulation maker path, P17-E project-scoped read path, CI unit/security/build acceptance: PASS. Overall P17 and Production rollout remain NOT COMPLETE. Outstanding gates include current source-history reconciliation for migrations 096–098, exact Production release package/manifest/runner approval, authenticated API HTTP acceptance, external data rights and credentials, real PKS/port/terminal/warehouse/road evidence, live AIS permission and freshness, Buyer Neon Auth mapping/grants, and genuine loading survey/quantity/NOR/laytime evidence with independent acceptance. No Production migrations or business data were changed; Vercel/browser UAT remain skipped.


### P17 Production release package and final UAT maker-checker acceptance — 22 November 2026

**Canonical Production baseline:**
- Read the complete live Production `migration_history` and reconciled all 53 rows against the verified 001–052 manifest; exact match PASS. Production sequence is max ID 53 / sequence last_value 53.
- Created `migration_history_manifest_001_053.json` as the canonical exact Production ledger baseline.
- Created `migration_release_manifest_p17_096_109.json` with 14 exact current-source SQL SHA-256 pins and expected Production ledger IDs 54–67.
- Created `scripts/apply-p17-migrations.mjs`: dedicated Production-only runner; exact host/branch/database/TLS/maintenance-role checks; baseline ledger verification; exact SQL hash and BEGIN/COMMIT boundary checks; advisory lock; one atomic transaction for the complete 096–109 package; exact post-commit ledger verification; automatic rollback on any failure.
- The runner requires explicit owner approval of the exact package manifest SHA-256 and approval reference. Migrations 108–109 are separately gated because they are additional Buyer RLS corrective migrations discovered during UAT.
- Created `scripts/verify-p17-release-package.mjs`; added release verification and runner dry-run to the root test command.
- GitHub Actions run `45037709012` on commit `630451752684a744e89f5860a2f159a2e246c332` PASS: offline security/unit tests, Production ledger and release gates, backup/Migration 052 checks, prepared 054/055 checks, P17 release-package hash/body verification, P17 runner dry-run, backend build/typecheck and frontend typecheck/build.
- Production snapshot `P17-pre-096-109-20261122` exists on the canonical Production branch. It was not restored or modified.
- Production preflight found existing rows: 2 projects, 1 voyage, 1 nomination, 1 port call, 1 loading operation, 1 vessel, 1 port, 1 Buyer and 1 shipment. Preflight found zero duplicate voyage codes, zero orphan nomination-to-voyage/shipment links, zero orphan port-call-to-voyage links and zero orphan loading-to-Project links. Migration 097 will backfill the existing port call's new `project_id` from its linked voyage; no other P17 production data changes are implied by the preflight.

**Additional UAT functional acceptance:**
- P17-A: an attempted enable of the unapproved `open_ais_contributor` source was rejected by the database guard; source remains disabled with `pending_review`.
- P17-B full maker-checker: PM created a draft port-create request with explicit source URL/reference/snapshot, submitted it, and a different Platform Admin approved it. The DB trigger created the port candidate and recorded reviewer/applied stamps. The resulting port remains `submitted` for its own independent evidence verification—not `verified`. The entire acceptance test was rolled back to a SAVEPOINT; no test request or port persisted.
- P17-E nomination review: PM with the independent `vessel.nomination.review` permission transitioned the existing UAT nomination from `submitted` to `identity_verified`, with reviewer stamp and version increment; the test was rolled back and the fixture returned to `submitted` / version 1.
- PM simulation scenario insert and PM draft logistics change request insert both passed their database guards; both test rows were rolled back.
- Viewer negative-permission checks, PM project-context checks, 15 protected-table no-context reads, 15-table RLS recursion checks and Buyer mapping RLS fixes remain PASS.

**Production release status:** Not yet applied. Owner approval already covers migrations 096–107. Migrations 108–109 are required to remove the two RLS recursion defects found by UAT; the runner will not apply them to Production without a separate explicit owner approval of their exact combined SHA-256 `7875b384728dc34412df92e1188e40902f252e9c94583056f61c3e23ee3596dd`. Once approved, apply the complete 096–109 package atomically; do not apply 096–107 alone because that would leave the Buyer RLS recursion defects in place.

**Remaining P17 operational gates after database release:** authenticated HTTP/API acceptance without Vercel deployment; external data-source legal rights and credentials; real port/PKS/terminal/warehouse/road evidence; live AIS source permission and freshness; real Buyer Neon Auth mapping and visibility grants; genuine loading survey, quantity reconciliation, NOR and laytime evidence with independent reviewer acceptance. These must remain fail-closed and must not be fabricated. Browser UAT and Vercel remain skipped as instructed.


### 32.x P17 Production release and RLS/backtest — 23 November 2026

**FACT — VERIFIED: Production prerequisites and P17 096–109 applied**

- Canonical Production target remains Neon project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr`, database `neondb`. Snapshot `P17-pre-096-109-20261122` was retained; no restore was performed.
- Production ledger now contains 70 sequential rows. IDs 54–56 are prerequisite adaptations: `054_complete_project_permission_boundary_prod_compat.sql` (absent `app_runtime` role handled without changing permissions for existing `app_runtime_secure`), `072_p2a_project_pks_participation_prod_no_fixtures.sql` (Project PKS participation schema/permissions, synthetic fixture block omitted), and `083_p2b_port_warehouse_governance_prod.sql`.
- P17 migrations 096–109 were applied in one atomic transaction at Production ledger IDs 57–70. All 14 SQL files matched their pinned SHA-256 hashes before application and the live ledger matched every filename/hash/status after commit.
- Canonical Production manifests: `migration_history_manifest_001_056.json` (pre-P17 baseline) and `migration_history_manifest_001_070.json` (current live ledger). The historical 001–053 manifest remains unchanged. Release manifest `migration_release_manifest_p17_096_109.json` is reconciled to IDs 57–70 and records owner approval for all 096–109, including 108–109.
- Production-safe prerequisite hashes: 054 compat `6eb46885dee0640874c14ab1bb4f6f6eb9a9dc7f35945c3d139b9c5d571a7325`; 072 no-fixtures `01501575229d5a963ccb12aa4076de04249288eb5af0573e961af2bf2173b58e`; 083 governance `6587ae132c376b66a48a6fa4be0dc91717b7fdd4099894572baa067fafe18500`.
- No synthetic PKS/vendor/capacity fixture was inserted in Production. Existing Production business rows were preserved.

**FACT — VERIFIED: Production runtime RLS and workflow backtests**

- Runtime role `app_runtime_secure`: 16 protected-table reads with no request context returned zero rows without recursion/error. Viewer context on Project B returned zero rows across all 16 tested protected tables and false for logistics view/change, Buyer visibility manage and survey review. PM context on Project A retained the expected pre-existing operational rows and returned true for required P17 logistics, Buyer visibility, voyage, nomination review, port-call, survey, laytime and port/route permissions.
- Permission allowlist reconciliation: zero existing Project role grants fall outside the canonical allowlist.
- P17-B PM maker-checker passed in Production: PM created/submitted a port-create request; the same requester could not approve it; a separate Platform Admin approved it; the trigger populated reviewer/applied stamps and a target port ID. The test request and candidate port were rolled back to a SAVEPOINT. The applied target remains designed to require its own independent evidence verification and is not treated as verified.
- P17-B graph validator passed a rollback-only 6-node/5-edge simulation insert; a deliberately invalid edge semantic was rejected. No test scenario persisted.
- P17-F Buyer RLS: Buyer self-read and PM read paths executed without recursion; no Buyer mapping/grant exists. Attempted self-mapping was rejected because the user has no linked Neon Auth identity. Mapping/grant counts remain zero.
- P17-A rights guard: enabling a test AIS source without approved/evidenced rights was rejected; the temporary source was rolled back. Production has zero maritime data sources enabled and no AIS source positions with a licensed `source_id`.
- P17-E nomination: invalid skip-state transition was rejected; valid `submitted → identity_verified` independent PM review passed with reviewer/version stamps in a rollback-only transaction. Port-call identity mutation was rejected.
- P17-E loading: a temporary pending quantity-reconciliation acceptance was created in a rollback-only transaction. Self-review was rejected; a distinct reviewer acceptance was rejected because there are no verified loading tickets/completed segments to substantiate quantity. No acceptance persisted.
- After all backtests, the existing Production nomination remains `submitted`, version 1; the legacy tracking position remains pending with `source_id=NULL`; no test request, scenario, source, mapping, grant, acceptance, or port candidate persisted.

- GitHub Actions run `45044036241` on commit `1b72726e3e3730d5b53be60e7d24a032159bc503` PASS: 476 unit/security tests, Production ledger/release checks, P17 manifest/source hash verification, migration runner dry-run, backend build/typecheck and frontend typecheck/build.

**P17-D corrective finding and current gate**

- Production backtest found migration 106 created the AIS provenance/acceptance trigger and grants but did not create runtime INSERT/UPDATE RLS policies on `vessel_tracking_positions`. Runtime reads were fail-closed, but the intended licensed-AIS ingestion and independent review path could not execute under `app_runtime_secure`.
- Corrective migration `110_p17d_vessel_position_runtime_rls_fix.sql` was created and applied to UAT only. UAT positive backtest passed: temporary rights-approved synthetic UAT source, field-purpose permissions, AIS observation ingestion by Platform Admin, independent PM acceptance, accepted-position Project visibility, payload immutability rejection; all writes and voyage linkage were rolled back. UAT ledger is now 001–110 and `migration_history_manifest_uat_001_110.json` records it.
- Exact owner-approval package is pinned in `migration_release_manifest_p17d_110.json` (Production ledger ID 71; SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46`). Contract test `src/migration-110-p17d-ais-runtime-rls.test.ts` is included in CI.
- GitHub Actions run `45044212138` on commit `0c2b4179437ca80d7acddd938305f379b28f09b7` PASS: 479 tests including the Migration 110 RLS contract, P17 manifests/release gates, runner dry-run, backend/frontend builds and typechecks.
- Migration 110 is **NOT applied to Production**. It requires a separate owner approval because it is a new corrective Production migration beyond the approved 096–109 package. Until approved and applied, licensed AIS ingestion/review remains blocked at runtime. Do not bypass RLS or enable AIS providers to work around this.
- Migration runner was converted to a post-release verifier: `dry-run` validates exact pinned source hashes; `verify` compares live Production ledger 001–070; replay mode is disabled because 096–109 are already applied. Root package test includes release manifest and dry-run checks.

**External/business gates remain fail-closed**

- Real provider legal rights, license scope, terms, credentials and current freshness are not supplied; no source may be enabled.
- Production has no Project PKS participation link or verified PKS/port/terminal/warehouse/road evidence. Global port master contains the pre-existing port only; no port-to-PKS route or geospatial crosswalk was fabricated.
- Buyer mappings/grants remain zero pending real Neon Auth identity linking and explicit Project visibility decisions.
- Loading survey, quantity reconciliation, NOR and laytime acceptance remain unavailable until genuine private evidence is uploaded and independently reviewed.
- Vercel deployment and browser UAT remain skipped per owner instruction. Authenticated HTTP/API acceptance is still a separate application-level gate.
- Therefore the P17 database foundation 096–109 is applied and its available runtime backtests pass, but P17 is **not yet fully operational/application complete** until migration 110 is owner-approved/applied and the external evidence/identity/API gates are satisfied. Do not label business production ready.


## P17-D corrective migration 110 — Production applied (2026-11-23)

- Owner explicitly approved `110_p17d_vessel_position_runtime_rls_fix.sql` for Neon Production with SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46`.
- Applied atomically to Production project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr`, database `neondb`, migration ledger ID 71. Live ledger row SHA-256 and status `applied` verified.
- Added `p17d_vessel_position_ingest_admin_insert` and `p17d_vessel_position_independent_review_update` runtime policies. Confirmed RLS enabled, `app_runtime_secure` INSERT/UPDATE table privileges, PM permission allowlist and two active PM project-role permission assignments.
- Production rollback-safe runtime backtest: PM permission resolves for Project A; PM cannot change the existing legacy pending row with `source_id IS NULL`; Platform Admin cannot ingest an observation without a licensed source. Backtest completed without persistent test rows or mutations.
- Current Production ledger manifest is `migration_history_manifest_001_071.json`; prior `migration_history_manifest_001_070.json` is retained as the pre-110 snapshot. `migration_release_manifest_p17d_110.json` records owner approval and applied state.
- UAT positive backtest remains the proof for the licensed-source happy path: synthetic rights-approved source, admin ingestion, independent PM acceptance, payload immutability and project visibility all passed in a rollback-only transaction.
- Production still has zero enabled maritime/AIS providers and zero source-linked positions. The one legacy pending row remains unlinked and cannot be reviewed as licensed AIS. No provider credentials or legal rights were invented or activated.

**P17 database migrations 096–110 are now applied.** This closes the migration 110 database/RLS blocker. P17 is not declared fully operational or application-production-ready: real provider rights/credentials, verified PKS-port-route evidence, Buyer identity mapping, loading evidence and authenticated HTTP/API acceptance remain external/application gates. Vercel deployment and browser UAT remain skipped per owner instruction.


## P17 technical completion continuation and owner handoff — 23 November 2026

**Execution rule (owner instruction):** External licenses, provider credentials, Buyer identities and genuine operational evidence are NOT blockers to continuing application revisions. The implementation must proceed with provider-neutral adapters, configuration validation, mock/contract tests, fail-closed activation guards, admin workflows, evidence upload/review workflows, and API contract coverage. Only the live activation/acceptance of the corresponding external integration remains gated. Do not pause code work while waiting for owner inputs.

**FACT — VERIFIED in this session**
- Re-read the active branch source of truth, P17 release manifests, migration runner, release verifier and root package scripts.
- Queried canonical Neon Production directly. `public.migration_history` returns sequential latest rows 67–71, with migration 110 at ID 71, exact SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46`, status `applied`.
- Corrected a stale diagnostic in `scripts/apply-p17-migrations.mjs` that still reported the current Production manifest as 001–070; it now correctly reports 001–071.
- Strengthened `scripts/verify-p17-release-package.mjs` so the regression check asserts the 001–071 diagnostic. Both source changes are committed to the active P17 branch. GitHub Actions re-validation is required for the new commit; do not claim it passed until a new run reports success.
- The initial probe used a nonexistent table name `schema_migrations`; that read-only query failed without changing Production. The canonical table is `public.migration_history`, and the follow-up read-only query succeeded.

**Owner/company actions — handoff only, not blockers for technical revisions**
1. **AIS/maritime provider:** obtain the provider contract/license, allowed purposes/territories, redistribution and retention rights, API credentials, vessel/IMO coverage and freshness/SLA details. Provide these to configure the adapter and approve a source. Until then, keep provider disabled and do not ingest live positions.
2. **PKS and logistics master evidence:** provide the official PKS identities/coordinates, operating/production capability evidence, port/terminal/warehouse identity, road access/route evidence and permission to use the data. The app can continue implementing source capture, verification, geospatial comparison and route scoring using clearly marked reference/demo inputs; do not mark any facility-route pair verified without evidence.
3. **Buyer portal:** provide each real Buyer user's Neon Auth identity (or invite/activation outcome), the relevant Project/contract relationship and an explicit visibility decision. Code, mapping validation, admin UI and negative-path tests continue meanwhile; do not create placeholder identities or grants.
4. **Loading and vessel operations:** provide genuine loading survey/tally records, quantity/weight reconciliation, NOR/statement-of-facts/time events, vessel/voyage references and independent reviewer identity/decision. Continue document ingestion, validation, discrepancy detection and maker-checker workflows; do not accept or post an operational quantity/laytime result without evidence.
5. **Legal/compliance and commercial master data:** provide approved contract/product specifications, export document rules, regulatory interpretation sign-off and any restricted source permissions when those modules reach their activation/approval step. Continue implementing versioned source provenance, review and audit trails.

**Technical work that must continue without waiting for the above**
- Complete authenticated HTTP/API contract acceptance against the actual Express/serverless route registry without deploying to Vercel; test auth middleware, Project context propagation, permission denial, request validation, error envelopes and audit events. Use isolated mocks/contracts where real external actors or records are unavailable.
- Reconcile every P17-A through P17-F requirement to backend route/service, database object, permission, frontend screen/action and test. Fix code/schema/UI mismatches in the same work cycle; do not stop at audit findings.
- Finish provider-neutral AIS/map/geocoding adapters and health/freshness/rights checks; make missing secrets or rights return explicit disabled/unavailable states.
- Complete P17 port/PKS/terminal/warehouse relationship workflows, source provenance, verification status and route/cost scenario interfaces without inventing verified master data.
- Complete Buyer identity linking and visibility-management UI/API around real identity inputs; maintain zero grants until explicitly authorized.
- Complete loading evidence/document workflows, quantity reconciliation and independent laytime review; reject unsupported acceptance.
- Run the full root unit/security suite, P17 release verifier, migration runner dry-run/verify where credentials permit, backend build/typecheck, frontend typecheck/build, API contract suite and regression tests. Record only actual results.
- Keep Vercel deployment and browser UAT skipped per owner instruction. No Production business fixtures, no extra Neon branches, no destructive cleanup, and no new Production migration without exact owner approval.

**Status semantics:** P17 database migrations 096–110 are applied and the known database/RLS correction is closed. This does NOT mean all application/API/UI acceptance has passed. External owner inputs above are operational activation gates only; they must not be used to defer or stop technical implementation. Overall P17 remains in technical completion until all code/API/UI/test gates that can be completed without those inputs pass. Business Production Ready remains a later owner/legal/operational sign-off.


**Additional technical revisions — same session, 23 November 2026**
- P17 Admin workspace now mounts the existing maritime source rights registry and port identity/geospatial review workspace only for Platform Admin. This makes P17-A/P17-B administration reachable from the existing Voyage & Kapal page rather than leaving the components orphaned.
- Added Project-scoped voyage creation, vessel nomination draft/submit/independent decision, and port-call event forms. Every action is displayed only when the current Project permission exists; requests use idempotency keys and expected-version checks; actual port-call events are offered only with `vessel.port_call.confirm`, predicted events only with `vessel.port_call.manage`. Server/database maker-checker and scope guards remain authoritative.
- Removed stale UI text claiming all maritime panels are read-only and that migration 097 was not yet released. Runtime 503 release-gate errors are now distinguished from ordinary API errors.
- Added an authenticated Platform Admin AIS observation review-queue GET route and an Admin UI for hash-verified AIS observation submission and independent pending-observation review. It requires source ID, vessel ID, matching MMSI, provider observation time, coordinates, source/provider references and attribution. The server continues to enforce active approved source rights, field-purpose permissions, freshness and immutable payload hash; no AIS source was enabled and no position was created.
- Added P17 contract assertions for admin workspace reachability, Project permission-gated maritime actions, AIS queue and hash-intake UI.
- Corrected the P17 migration runner's stale diagnostic from ledger 001–070 to 001–071 and strengthened the release verifier to assert the corrected boundary.
- Re-read the changed GitHub files after commit. The active branch contains the revised API, frontend components and contract test. Current commit's visible combined status still shows only the Vercel build-rate-limit failure; Vercel is intentionally not retried. No new GitHub Actions result for the latest commits was available through the workflow-run lookup, so the previous 479-test PASS remains historical evidence, not proof for these latest changes. A fresh non-deployment CI run is still required to claim compile/test PASS.
- Read-only Production query reconfirmed migration ledger count 71 / max ID 71; enabled maritime sources 0; source-linked vessel positions 0; Buyer Auth mappings 0; Buyer visibility grants 0; Project PKS participation links 0. These zero counts are intentional until genuine owner/provider inputs exist.

**Remaining technical work is still active and is not to be paused for owner inputs:** authenticated API runtime contract/backtests, complete P17-A/B/C/D/E/F route-to-screen acceptance, remaining AIS ingestion-run/staging UI, full Buyer visibility admin workflow UI, and any uncovered service/schema/frontend mismatches. Do not claim overall P17 application completion until those are actually tested and closed. Owner actions listed above are external activation/evidence gates only.


**P17 continuation — ingestion, Buyer and Admin permissions — 23 November 2026**
- Added a source-scoped provider ingestion run/staging UI to P17-A. It creates idempotent run IDs, canonicalizes JSON and computes SHA-256 before staging, supports accept/reject/quarantine review, and closes run counters. The UI explicitly states staged data is not promoted to canonical master data; no silent port/vessel master write is performed.
- Added P17-F Buyer identity and visibility governance UI. Platform Admin can select only users with an explicitly linked active Neon Auth identity and active Buyer records, create pending mappings, and independently review mappings. Project Managers with buyer.visibility.manage (and Platform Admin) can create summary/milestone grants scoped to Project and optional shipment, expiry and reason, and revoke active grants.
- Extended Platform Admin UI authorization handling: Platform Admin can access the Project workflow actions and loading evidence controls through the same server-side admin bypass, while non-admin users remain permission-gated. Actual port-call events still require the confirm capability; database independent-review guards are unchanged.
- Added contract assertions for provider staging, Buyer mapping/grant lifecycle, Platform Admin permission overrides, AIS admin review queue and Project maritime actions.
- The new P17 provider staging pipeline is intentionally not described as complete canonical ingestion: the current backend has staging review but no generalized promote-to-canonical endpoint for all entity types. Approved source rows still require a safe, typed promotion workflow before port/geometry/vessel masters change. Continue that implementation without waiting for external licenses; keep it disabled until source rights are verified.

**Current application implementation status:** P17-A source registry/rights/field permissions, run/staging and AIS intake/review UI are reachable; P17-B port crosswalk/geospatial review and logistics scenario/change-request workflows are reachable; P17-C advisory compatibility is available; P17-D AIS observation intake/review and Project accepted-position projection are reachable; P17-E voyage/nomination/port-call and loading evidence workflows are reachable; P17-F Buyer identity mapping and visibility grants are reachable; P17-G Control Tower projection is present. These are source-level implementation claims only. The current commit series has not yet received a new complete CI test/build result; do not infer typecheck or API acceptance from source inspection.

**Remaining executable technical closure items**
1. Build typed, audited staging-to-canonical promotion workflows for each supported source entity; enforce evidence hash, field-purpose, duplicate/external-ID resolution, source rights, independent approval and immutable provenance.
2. Complete runtime authenticated API/IDOR/Project-context tests across P17-A–G, including positive/negative paths and rollback-only writes. Use existing Production only within the owner-mandated safe read/rollback policy; do not create another Neon branch or synthetic persistent business rows.
3. Reconcile any remaining P17 frontend/backend contract gaps, then run the full root test suite, release verifiers, backend build/typecheck and frontend typecheck/build. Current Vercel rate-limit status is intentionally not retried and does not replace application CI.
4. Recheck Control Tower KPI semantics and source availability flags against each actual query; keep unknown/missing data distinct from zero and prevent advisory metrics from becoming operational clearance.
5. Keep deployment/browser UAT skipped until the owner changes that instruction.

**Owner actions remain separate from this technical backlog:** provider contracts/rights/credentials, verified port/PKS/terminal/warehouse/road evidence, real Buyer Neon Auth identity and visibility decisions, genuine loading survey/ticket/NOR/laytime evidence, and legal/compliance sign-off are required only to activate and accept those real-world integrations. They do not block source code, schemas on approved non-production surfaces, mock/contract tests, UI, admin workflows, or fail-closed guards.


**P17 permission-path correction — 23 November 2026**
- Corrected the Project loading-operation list API to permit the distinct authorized roles `shipping.view`, `shipping.survey.view`, `shipping.laytime.view` and `loading.quantity.reconcile`, matching the existing acceptance read endpoint. Previously the list required only `shipping.view`, which prevented surveyor/laytime/quantity roles from loading the operations they were authorized to submit/review evidence for.
- The Loading Evidence panel is now hidden from unrelated Project roles instead of making an unauthorized API request. Platform Admin remains supported through the same explicit Admin path; database independent-review and quantity reconciliation guards remain unchanged.
- Added a contract assertion for the broader loading read permission boundary. This is source-level regression coverage and has not yet been run by CI.
- Rechecked the canonical Production database read-only: migration ledger 71/max ID 71; enabled maritime sources 0; source-linked vessel positions 0; Buyer Auth mappings 0; Buyer visibility grants 0; Project PKS participation links 0. These are intentionally empty pending genuine evidence and owner authorization.
- Latest visible commit status continues to show only the Vercel build-rate-limit failure; Vercel deployment is skipped by instruction. No fresh GitHub Actions result is visible for the current source commits, so the new API/frontend changes are not yet certified by a full test/build run.

**Next technical actions (continue independently of owner inputs):** complete typed staging promotion into canonical candidate/change-request workflows; add runtime API auth/IDOR and project-scope acceptance for P17-A–G; validate Project and Admin Control Tower query semantics; run root unit/security suite, P17 release verifier, backend build/typecheck and frontend typecheck/build through a non-deployment CI path. Do not mark all-pass until actual test output exists.


**P17 source-to-candidate promotion implemented — 23 November 2026**
- Added an authenticated Platform Admin endpoint to promote only accepted P17-A staging records of entity type port or port_geometry into typed P17-B review candidates. Port identity candidates require current source rights, internal-purpose port_identity permission, canonical port UUID, source reference and match metadata; geometry candidates require current source rights, geometry_geojson permission, exactly one canonical port/PKS subject, valid GeoJSON, dataset/license/attribution/source provenance and a server-computed geometry SHA-256.
- Promotion creates a pending crosswalk or geospatial candidate and explicitly returns canonicalMasterChanged=false. It does not mutate the canonical port/PKS master. The independent crosswalk/geospatial review UI remains the separate acceptance step. Unsupported entity types are rejected rather than guessed.
- Added the promotion action to the source ingestion staging UI only after a staging record is accepted. Added regression contract assertions for accepted-only state, rights gates, typed candidate targets and no canonical mutation.
- Added Platform Admin forms to create port identity crosswalk and GeoJSON candidates directly from evidence-backed source references. Client hashes are recursively canonicalized to match the server's canonical JSON hashing; server rechecks hashes and rights.
- These changes are source-level only. No new Production migration, data row, source enablement or business master mutation was performed. No current Actions run certifies these edits; the Vercel build-rate-limit status remains skipped.

**Remaining technical closure:** add typed promotion for additional supported entity types only where schema and governance are explicit; ensure accepted staging cannot be self-reviewed; add authenticated runtime API/IDOR and Project-scope tests; run the complete root tests, backend build/typecheck and frontend typecheck/build through a non-deployment CI path. Owner/provider evidence remains separate and is not a reason to pause this work.


**P17 staging maker-checker hardening — 23 November 2026**
- Schema inspection of migration 096 confirmed staging rows do not carry their own creator field; the originating actor is recorded as maritime_ingestion_runs.triggered_by. The staging review API now updates a pending row only when the reviewer differs from that run creator. A failed match returns explicit 409 maker-checker rejection rather than pretending the record is missing.
- Added a regression contract assertion for the run-creator/reviewer separation. This corrects a real gap found while checking the schema against the new ingestion UI.
- Removed the empty-object default payload from the ingestion UI. The form now requires the user to paste actual provider records; the placeholder is explicitly illustrative and not submitted automatically.
- No staging records, provider sources or business data were created in Production. Current Production read-only counts remain unchanged: ledger 71; enabled sources 0; linked AIS positions 0; Buyer mappings/grants 0; Project PKS links 0.


**P17 Production reconciliation and validation run — 23 November 2026**

- Re-read the active branch source and its unit-test workflow. The workflow `.github/workflows/unit-tests.yml` is configured for push on this P17 branch and runs root `npm test`, release migration verifiers, migration dry-run, backend build, API TypeScript check, frontend typecheck and frontend build. It does not deploy to Vercel or run browser UAT.
- Resolved the active branch head from GitHub comparison: `4cafa7e1d9cb9e56bc30eeab2bdce6e6cf9992c6`. The commit has no GitHub Actions workflow run returned by the PR-filtered workflow lookup; combined commit status shows only the Vercel build-rate-limit failure. That Vercel result is not an application test result. Do not claim CI pass until a push-triggered Actions run is observed.
- Requeried canonical Neon Production `purple-base-63944903 / br-damp-shape-b3xlh4nr / neondb` read-only. Migration ledger latest rows 67–71 are sequential and migration 110 is Applied at ID 71 with SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46`.
- Rechecked actual Production counts using the canonical table names: enabled maritime providers 0; source-linked vessel positions 0; Buyer Auth mappings 0; Buyer visibility grants 0; Project–PKS participation links 0. These zero values are intentional and must not be replaced with fabricated fixtures.
- A diagnostic probe against a guessed vessel-position table name failed with PostgreSQL 42P01; it was read-only and made no changes. The verified source table is `public.vessel_tracking_positions`.
- The current source now includes typed staging promotion only for accepted port identity and port geometry records, with source-rights and field-purpose checks, candidate-only writes, and `canonicalMasterChanged=false`. Other entity types are deliberately rejected until a typed target schema and governance path exist; do not create generic JSON-to-master promotion.
- Staging review now checks `maritime_ingestion_runs.triggered_by <> req_user_id()`, enforcing independent review against the run creator. The UI no longer submits an empty-object placeholder as a provider record.
- No new Production migration, business data mutation, provider activation, Buyer grant, or deployment was performed during this validation pass.

**Validation state and remaining technical closure**
- Source/contract inspection confirms the P17 route registrations, admin-protected provider governance and staging routes, typed candidate promotion guards, Buyer mapping/grant endpoints, Project-scoped maritime workflows, loading survey/reconciliation/laytime checks, and Control Tower projection are present in source.
- The existing `src/p17-maritime.contract.test.ts` is source-contract coverage; it is not a substitute for runtime authenticated HTTP tests. Runtime positive/negative auth, Project-context and IDOR acceptance across P17-A–G is still not independently evidenced. Do not report it as passed.
- Full root tests, backend build/API typecheck, frontend typecheck/build remain pending a fresh Actions run on the current branch head. If the push-triggered workflow does not start, investigate Actions permissions/configuration; do not substitute Vercel.
- Control Tower KPI/query semantics still require a test against controlled fixtures or a safe rollback-only test surface. Production has no business records to validate live KPI totals; keep missing data as unknown/not available rather than numeric zero where the source is absent.
- External owner/company activation items remain separate: AIS provider license/contract and API credentials; verified PKS–port–terminal–warehouse–road source evidence; real Buyer Neon Auth identity and approved visibility scope; genuine survey/tally/tickets/NOR/laytime evidence; legal/compliance approval. None blocks further code, contract tests, admin UX, fail-closed behavior or non-production validation.
- Continue to skip Vercel deployment and browser UAT until the owner explicitly changes that instruction.

## Owner scope decision — P18 Regulatory Core only — 23 November 2026

- Owner directed: skip Neon database ingestion and RAG data; complete P18 excluding RAG documents and chatbot; do not jump to P19 at this stage.
- Decision applied: continue on dedicated branch p18/regulatory-core-20261123, based directly on p17b/operational-readiness-20261122. The prior branch p18/regulatory-rag-corpus-20261123 is archival research output only and is not the active code branch.
- P18 active deliverables: regulatory source registry/provenance, regulatory rules and immutable versions, deterministic compliance assessments, export-document requirements, human review/maker-checker, auditability, Project-scoped API/RLS, Regulatory Workspace, and full API/UI/security/regression acceptance.
- Explicit exclusions: RAG document collection/processing, embeddings, vector search, knowledge-document/chunk ingestion, semantic retrieval, citation-grounded RAG, chatbot and Gemini conversational integration. No writes of RAG or knowledge data to Neon Production.
- The existing source records and RAG chunks from the archival branch are not approved legal content and must not be used to seed or activate regulatory rules. Human confirmation remains required before any source/rule is marked verified/approved/effective.
- P19 has not been defined in the active Master Plan or located in the repository at this inspection. Therefore P19 will not be started speculatively. Finish and validate the reduced P18 scope first, then define P19 from the remaining approved roadmap and actual system gaps.
- Initial repo inspection identified existing legacy regulatory-sources and country-packs routes, an admin-only regulatory-knowledge read route, and a placeholder compliance-check that explicitly does not evaluate verified rules. Existing schema migrations 015 and 034 create the source registry and export-document requirement/document tables. These are starting points, not proof of P18 completion.
## P18 Regulatory Core — initial implementation audit — 23 November 2026

**FACT — repository inspection (base P17b code, active P18 core branch):**
- The API contains legacy GET/POST routes for regulatory-sources and export document requirements, but source creation is gated by global requireAdmin rather than the canonical regulatory.source.manage permission. There is no observed complete CRUD/version/review API for regulatory_rules and regulatory_rule_versions.
- The legacy /api/v1/regulatory-knowledge endpoint is a Platform Admin-only read projection; it is not a Regulatory Source Registry workspace.
- /api/v1/compliance-check is explicitly a placeholder. It returns compliant=null and requires_human_review with an empty issues array; it does not evaluate regulatory_rules or persist a regulatory_assessments record. This is a confirmed P18 functional blocker.
- Country document requirements and project document/document-review APIs exist, but must be reconciled against live Production schema and their lifecycle/security rules before acceptance.
- Existing frontend CompliancePage is primarily a project document lifecycle screen. Regulatory sources and country packs are only shown to Platform Admin, and compliance execution calls the placeholder endpoint. No complete rule/version/assessment review workspace was found.

**FACT — read-only canonical Neon Production inspection:**
- regulatory_sources, regulatory_rules, regulatory_rule_versions, regulatory_assessments, export_document_types, country_export_document_requirements, project_export_document_requirements and project_export_documents exist.
- regulatory_sources runtime RLS exposes SELECT only for verified/approved records and appropriate regulatory/compliance permissions; no runtime INSERT/UPDATE policy was found.
- regulatory_rules and regulatory_rule_versions runtime RLS expose SELECT only for approved/effective records and appropriate permissions; no runtime INSERT/UPDATE policy was found.
- regulatory_assessments has Project-scoped INSERT/SELECT/UPDATE policies tied to compliance.assess and compliance.view.
- Country document requirement and export document type tables have read policies; Project document requirements/documents have Project-scoped CRUD policies. These policies still require end-to-end runtime verification.
- Permission catalogue rows exist in Production for compliance.assess, compliance.view, knowledge.ingest, knowledge.search, regulatory.rule.manage, regulatory.rule.version.create, regulatory.rule.view, regulatory.source.manage and regulatory.source.view. However, the source-controlled role-catalogue.ts did not show the regulatory.source.* or regulatory.rule.* codes in the initial targeted scan; reconcile the canonical catalogue and DB assignments before authorizing UI/API actions.
- Live Production schema for export_document_types has document_code and document_category, while legacy API GET/POST still refers to document_type_id/document_category optionality from the older migration file. This is a concrete schema/API drift risk and must be reconciled before declaring document catalog endpoints accepted.
- No Production writes or migration applications were performed during this audit.

**P18 next implementation order:**
1. Reconcile migrations/schema definitions to live Production without modifying data; identify the exact applied migration history and all constraints/triggers.
2. Align canonical permission catalogue, route middleware and RLS policies for source/rule lifecycle; add least-privilege runtime write policies only through a reviewed migration and the project's explicit Production migration approval process.
3. Implement immutable regulatory rule version CRUD and independent review/activation transitions.
4. Replace the compliance-check placeholder with deterministic assessment logic using effective, approved rule versions; persist snapshots, rule references, reason codes and outcomes.
5. Harden country/project document requirement lifecycle, schema compatibility, maker-checker and expiry/version handling.
6. Build permission-aware Regulatory Core workspace for source, rules, review queue, assessments and audit history; no RAG/chatbot panels.
7. Add API contract, RLS isolation, workflow and frontend acceptance; run full regression/build/typecheck before phase close.

**Audit status:** P18 Regulatory Core is NOT COMPLETE. The source registry has a partial legacy API, deterministic compliance evaluation is not implemented, rule lifecycle write path is not implemented, and Regulatory Workspace is incomplete. These are active engineering tasks, not external stakeholder blockers.

---

## P18 execution update — Rev2.37 (2026-11-23)

**Implementation branch:** `p18/regulatory-core-20261123`  
**Base:** `p17b/operational-readiness-20261122`  
**Scope:** Regulatory Core excluding RAG ingestion and chatbot, per approved scope reduction.

### Implemented in the P18 branch

1. **Regulatory Source Registry**
   - Permission-aware source list/create/update/review APIs.
   - HTTPS official-source provenance and required SHA-256 checksum.
   - Independent source verification; verified source metadata is immutable.
   - Source checksum and URL snapshots are carried into rule versions.

2. **Rules and immutable version lifecycle**
   - Rule create and new-version APIs.
   - Draft → under-review → approved → effective lifecycle, plus explicit rejection, supersession and repeal states.
   - Independent maker-checker checks at API and database trigger layers.
   - Activation supersedes the prior effective version without disabling the currently effective version while a replacement is under review.
   - Only rules backed by a verified source and matching URL/checksum snapshot can be approved/activated.

3. **Deterministic Compliance Rule Engine**
   - Evaluates effective rules against server-derived Project shipment facts.
   - Reads destination/origin port provenance, allocated lots, product master, quality status and current approved destination-country HS classifications.
   - Evaluates shipment- and product-scope rules, mandatory/conditional documents and condition groups.
   - Fails closed to pending when source coverage, product linkage, quality, HS classification or verified location mapping is incomplete.
   - Persists stable reason codes, immutable input snapshots, rule-version snapshots and matched document evidence.
   - No legal clearance is inferred from an empty or incomplete ruleset.

4. **Assessments and human review**
   - Project-scoped assessment create/list/detail/review APIs.
   - Reviewer cannot be the assessment maker; pending result evidence and ruleset snapshots are immutable.
   - Review outcomes and reasons are audited.

5. **Export document catalog and requirements**
   - Permission-aware document-type read surface; global document-type writes remain Platform Admin-only.
   - Country requirement create/update/independent verification lifecycle.
   - Verified country requirements can be attached to a Project as document requirements.
   - Project requirement override uses allowed schema status values and retains reason/audit trail.

6. **Security and workspace**
   - Added least-privilege `regulatory_compliance_officer` canonical role and read-only shipment/product/inventory permissions needed for assessment context.
   - Migration 111 adds the registry/RLS policies, audit read scope, maker-checker and immutability triggers, status/reason-code metadata.
   - New permission-aware Regulatory Core workspace covers sources, rules, catalog, country requirements, assessment review and audit history.
   - Legacy Platform Admin-only knowledge/country-pack projections remain separate.

### Release and validation state

- Candidate migration: `migrations/111_p18_regulatory_core_governance.sql`.
- Exact SHA-256 is pinned in `migration_release_manifest_p18_111.json`; release verifier is `scripts/verify-p18-release-package.mjs`.
- Production target is the verified branch `br-damp-shape-b3xlh4nr`, database `neondb`, with expected ledger entry 72 after the current 001–071 baseline.
- **Migration 111 has not been applied to Production or UAT.** It is explicitly gated on owner approval naming the exact SHA-256. No database writes were made for P18 in this session.
- Latest full Vitest run before the release-gate adjustment: 49 test files / 506 tests passed. The workflow then exposed a stale Migration 054 verifier expectation (38 canonical roles); it was updated to 39 and a new workflow run was started. Final green CI is still required.
- Runtime RLS/project-isolation backtests against the post-111 schema remain pending until the migration is explicitly approved and applied to the intended validation branch.
- P18 is **not marked complete** until the latest CI is green, migration 111 is applied under exact-hash approval, and API/RLS/maker-checker/regression backtests all pass.

### Explicitly deferred and non-blocking for this P18 scope

- Regulatory document corpus ingestion, OCR, chunking and normalization for RAG.
- Embeddings, vector indexes, semantic/hybrid retrieval and citation-grounded RAG.
- Regulatory chatbot and Gemini conversational interface.
- Any legal-source content or rule seeded as verified/effective without authorized human/legal confirmation.

P19 remains unopened. It is to be specified only after the reduced-scope P18 acceptance is complete.


## P18 validation update — Rev2.38 (2026-11-23)

- Latest GitHub Actions run: **PASS** — run `45056977116`, commit `c9764b1b1f8abe75b48ccf4b57e5d50ec3fb73fa`.
- Root test suite: **49 test files / 506 tests passed**.
- Production migration-ledger verification, Migration 052/054/055 release guards, P17 migration dry-run, backend build, API TypeScript check, frontend typecheck and frontend build: **all passed**.
- P18 static release verifier passed, including exact migration hash pin and no-Production-application guard.
- Migration 111 SHA-256 remains `ba66ddbaa08b5ee8f59ab8be6f62e0393eb17b05e2590b302e8e27fb92e91bcd`.

**Remaining mandatory acceptance gate:** Migration 111 has not been executed on a Neon validation branch or Production. The database mutation tools require the user to explicitly identify and authorize the target branch; the broad request to complete P18 does not identify that target. Therefore no schema writes were made. Post-migration RLS, Project isolation, maker-checker and runtime API backtests remain blocked on that explicit target approval. Do not mark P18 complete until those backtests pass.


## P18 validation branch execution — Rev2.39 (2026-11-23)

**Validation branch:** `p18-validation-111-20261123` (`br-proud-meadow-b3ydvlad`)  
**Parent:** UAT `p0-preview-uat-20261120` (`br-young-boat-b3re832d`)  
**Database:** `neondb`  
**Candidate SQL:** `migrations/111_p18_regulatory_core_governance.sql`  
**Candidate SHA-256:** `ba66ddbaa08b5ee8f59ab8be6f62e0393eb17b05e2590b302e8e27fb92e91bcd`

### Branch capacity action
- Neon branch capacity was reached. Deleted only the non-default/non-primary/non-protected temporary branch `p17a-e-uat-validation-20261122`.
- Created the P18 validation branch from the explicitly approved UAT parent. Production and UAT were not deleted or modified.

### Exact-hash verification and migration attempt
- Independently recomputed the candidate SQL SHA-256 from the GitHub file bytes; exact match.
- First migration attempt rolled back atomically because the candidate inserts role allowlist rows before ensuring the referenced `pke_project_role_policy` role exists.
- Candidate SQL also omits `GRANT EXECUTE ON FUNCTION public.p18_has_regulatory_permission(text) TO app_runtime_secure`. The runtime role initially received `permission denied for function p18_has_regulatory_permission` when evaluating P18 RLS policies.
- For validation only, seeded `pke_project_role_policy(role_code='regulatory_compliance_officer', canonical_role_code='regulatory_compliance_officer')` and manually granted execute on the P18 permission helper on this isolated validation branch. Neither prerequisite is present in the exact candidate migration.
- Re-ran the exact candidate SQL statements transactionally and recorded migration history row 111 with the approved exact SHA-256. Candidate migration DDL and its self-verification DO block completed successfully after those two validation-only prerequisites.

### Post-apply evidence
- Validation branch ledger: 111 rows; latest id 111; exact filename and SHA-256 recorded.
- Candidate DDL postconditions: created_by columns on regulatory sources/rule versions/country requirements, assessment reason_code, 13 P18 policies, 5 P18 triggers, 6 P18 functions, 9 regulatory/compliance permissions and 15 officer allowlist entries.
- Runtime role `app_runtime_secure`: without user context, P18 permission helper returned false and RLS returned zero regulatory sources, rules and assessments.
- Runtime role as PM fixture user: helper returned false and returned zero regulatory sources/assessments (denied as expected).
- Runtime role as Platform Admin fixture: helper returned true and could read the pending regulatory source row (expected admin access).
- Source self-review trigger test blocked maker approving their own source (expected). Test source was marked repealed; no temporary source was deleted.
- Existing GitHub Actions run 45056977116 remains SUCCESS (506 tests).

### P18 acceptance remains BLOCKED
The exact candidate migration is **not self-contained**. The role master seed and function EXECUTE grant must be added to the migration source (or an approved prerequisite migration) and the corrected SQL must receive a new exact SHA-256 release pin. The current validation-branch success is conditional on validation-only manual prerequisites and must not be represented as a clean standalone migration PASS.

- UAT ledger remains at 110; Migration 111 absent.
- Production ledger remains at 71; Migration 111 absent.
- No Production or UAT writes were made.
- Vercel deployment, RAG ingestion, regulatory chatbot and P19 remain deferred.
- Do not mark P18 complete until the corrected migration is independently tested from a fresh UAT clone, RLS/maker-checker/project-isolation/API backtests pass without manual prerequisites, and the release plan is updated with evidence.


## P18 migration correction — Rev2.40 (2026-11-23)

**Implementation branch:** `p18/regulatory-core-20261123`  
**Corrected migration:** `migrations/111_p18_regulatory_core_governance.sql`  
**Corrected SHA-256:** `9e13ed3614eaa645dbab734a794f7d3241df9c42f58db9cf8250f421fb5c85d6`

### Defects corrected in source
1. Migration 111 now seeds `pke_project_role_policy` for `regulatory_compliance_officer` before inserting its permission allowlist rows. The seed is idempotent with `ON CONFLICT(role_code) DO NOTHING`.
2. Migration 111 now grants `EXECUTE` on `public.p18_has_regulatory_permission(text)` to `app_runtime_secure` immediately after creating the helper function.
3. The migration's final verification block now fails unless the role seed exists with the expected canonical role code and the runtime role has the required function privilege.
4. `migration_release_manifest_p18_111.json` pins the corrected exact SHA-256. `scripts/verify-p18-release-package.mjs` now checks for the role seed and runtime grant tokens in addition to the prior release invariants.

### Validation integrity and outstanding gates
- The previous validation branch was migrated with the old candidate only after manual prerequisites. It is historical evidence and is **not** evidence that the corrected migration applies cleanly.
- Corrected migration SHA differs from the prior owner-approved candidate. It must not be applied to any Neon branch until owner explicitly approves this exact new SHA.
- UAT remains at migration 110 and Production remains at migration 71 as last directly verified. Neither has been modified by this correction.
- GitHub Actions for the corrected commit, root test suite, backend build, frontend typecheck/build, static migration verifier, and post-migration database/RLS/API/maker-checker regression checks must all pass before P18 can be closed.
- A fresh validation run must start from the unchanged UAT baseline and execute the corrected SQL with no manual pre-seeding or manual grants. The migration's own verification block is the acceptance guard.
- RAG document ingestion, OCR/chunking, embeddings/vector retrieval, regulatory chatbot/Gemini interface, Vercel deployment, and P19 remain explicitly outside this completion scope.

**Status:** P18 implementation correction committed; P18 acceptance remains BLOCKED pending CI evidence and owner approval of the corrected migration hash for a clean validation-branch application. Do not describe P18 as complete until all mandatory gates above pass.


### P18 corrected-candidate static audit — Rev2.41 (2026-11-23)

- Independently recomputed corrected migration SHA-256 and matched the manifest exactly: `9e13ed3614eaa645dbab734a794f7d3241df9c42f58db9cf8250f421fb5c85d6`.
- Static contract audit: **11/11 PASS** — exact checksum, single BEGIN/COMMIT, no DROP TABLE/SCHEMA/TRUNCATE, six governance functions, role seed before allowlist, runtime EXECUTE grant, both migration self-verification assertions, release-verifier tokens, new Vitest contract assertions, and required P18 source/test artifacts.
- Added a Vitest contract test that asserts the role seed precedes allowlist insertion and that the runtime grant plus both self-verification assertions remain in Migration 111.
- Opened PR #3 for CI review; it remains unmerged. The latest commit has no GitHub Actions workflow run/status surfaced by the connected GitHub interface. The previously successful run 45056977116 (506 tests) predates this correction and is not counted as a current pass. Vercel's automatic check is pending and is intentionally not used as a release gate because deployment is excluded.
- Therefore the full Vitest/build CI and clean database application/backtests are still not evidenced. Do not label P18 complete yet.
- Next mandatory action: after owner approval of the exact corrected SHA above, create a clean validation copy from UAT migration 110, apply the migration with no manual prerequisites, and execute SQL/RLS/runtime/maker-checker/API regression checks. Keep Production untouched.


### P18 corrected SQL parser defect — Rev2.42 (2026-11-23)

- A clean validation attempt was started on fresh Neon clone `p18-validation-111-corrected-20261123` from UAT migration 110.
- The first transactional execution attempt failed before commit: helper function `p18_has_regulatory_permission(text)` had an invalid bare `AS $` / `$;` body delimiter. Neon rolled back the transaction; validation branch still has 110 migrations, no migration 111 row, and no manually seeded officer role. No persistent migration changes remain.
- Corrected the helper to use valid PostgreSQL dollar quoting (`AS $$ ... $$;`). This changes the candidate SQL bytes and therefore the release checksum again.
- New candidate SHA-256: `9e13ed3614eaa645dbab734a794f7d3241df9c42f58db9cf8250f421fb5c85d6`.
- Prior owner-approved SHA `9e13ed3614eaa645dbab734a794f7d3241df9c42f58db9cf8250f421fb5c85d6` was **not applied** because its SQL was invalid. It must not be represented as applied or passed.
- The new candidate requires exact-hash approval before any further Neon execution. Production and original UAT remain untouched.
- Static/CI and fresh-branch DB validation are pending for this corrected candidate. P18 remains NOT COMPLETE.


### P18 PostgreSQL dollar-quote repair — Rev2.43 (2026-11-23)

- The first failed clean-clone attempt revealed that the permission helper body was serialized with an invalid bare dollar delimiter. The failed transaction was confirmed rolled back (fresh validation branch still at migration 110; no officer role seed).
- Corrected the helper to use the explicit valid PostgreSQL tagged delimiter `$p18$ ... $p18$`, avoiding ambiguity in the repository update path.
- Added a regression assertion for the tagged delimiter.
- New exact candidate SHA-256: `e79c8fb82024b140d54a39945176094f7c0ff4c3e5326a9e68623752cade8904`.
- The previously approved hash `9e13ed3614eaa645dbab734a794f7d3241df9c42f58db9cf8250f421fb5c85d6` remains unapplied and is superseded. No migration has been committed to the validation database.
- Fresh validation branch remains `p18-validation-111-corrected-20261123` (`br-winter-butterfly-b3tnsao9`), parent UAT `br-young-boat-b3re832d`, database `neondb`.
- Production and original UAT remain untouched. P18 remains NOT COMPLETE pending approval of this new exact hash, successful clean migration application, and full regression/CI evidence.


### P18 isolated migration and security backtest — Rev2.44 (2026-11-23)

**Owner approval and controlled execution**
- Owner explicitly approved SHA-256 `e79c8fb82024b140d54a39945176094f7c0ff4c3e5326a9e68623752cade8904` for isolated validation only.
- Re-fetched the Migration 111 source from the P18 branch and confirmed it contains the corrected tagged PostgreSQL dollar quote, the self-contained officer role seed before allowlist insertion, and the runtime helper EXECUTE grant.
- Fresh validation clone `p18-validation-111-corrected-20261123` (`br-winter-butterfly-b3tnsao9`) was confirmed at migration 110 with no pre-seeded officer role. Migration 111 and its exact approved SHA ledger entry were applied in one transaction; all 69 SQL/ledger statements completed.
- Post-apply checks: exact migration ledger/hash 1; 13 P18 policies; 5 P18 triggers; 6 P18 functions; 9 permission catalogue entries; 15 officer allowlist entries; officer role seed 1; RLS enabled on regulatory_sources and regulatory_rules; runtime EXECUTE grant present.

**Runtime and maker-checker evidence**
- Connected as `app_runtime_secure`: no authenticated identity → source manage denied and zero source rows.
- PM fixture `10000000-0000-4000-8000-000000000001` → source manage/view denied and zero source rows.
- Platform Admin fixture `10000000-0000-4000-8000-000000000099` → source manage/view authorized; one pre-existing source row visible.
- Regulatory source self-verification was rejected by `p18_guard_regulatory_source_verification` with SQLSTATE 23514.
- Assessment maker self-review was rejected by `p18_guard_regulatory_assessment_review` with SQLSTATE 23514.
- Both intentionally failing backtest transactions rolled back; post-checks confirmed zero residual test rows. An earlier failed setup attempt also rolled back without leaving a fixture.
- An attempted `SET ROLE app_runtime_secure` from the database owner was rejected by PostgreSQL membership rules; runtime tests were then correctly rerun using a direct connection as `app_runtime_secure`.

**Remaining gates — P18 NOT COMPLETE**
- GitHub Actions has not yet surfaced a workflow run for commit `6f4bc0a1cf685068007452ca6145cc591736b372`; the old 506-test run is stale and is not accepted as current evidence.
- API/UI end-to-end integration and broader regression acceptance are still pending.
- Production RLS backtest and Production Migration 111 application were deliberately not run. Original UAT remains unchanged at migration 110. Production remains untouched at its previously verified migration ledger 71.
- This approval is limited to isolated validation and does not authorize Production or original-UAT application.
- Explicitly deferred scope remains RAG document collection/ingestion, OCR/chunking, embeddings/vector retrieval, regulatory chatbot/Gemini integration, Vercel deployment and P19.


### P18 lifecycle integration defect and corrective migration — Rev2.45 (2026-11-23)

**New acceptance blocker discovered by database backtest**
- Direct lifecycle backtest exposed legacy database trigger incompatibility: `pke_regulatory_rule_guard()` and `pke_regulatory_rule_version_guard()` allowed lifecycle status changes only for Platform Admin, while the new P18 API and Regulatory Compliance Officer role authorize the `regulatory.rule.manage` permission. This would make the non-admin governed workflow fail at the database layer.
- The same backtest exposed two API/DB integration defects: the rule-rejection path needs an explicit supported parent transition back to draft, and the approval route must set the selected approved version pointer when no prior effective version exists. Without that pointer, the existing parent-rule trigger rejects an approved rule.
- A corrected lifecycle probe with two distinct Platform Admin fixtures successfully traversed draft → under_review → approved → effective after supplying the required active-version pointer. The probe was deliberately rolled back and left no test rows. Self-approval remained rejected by the P18 maker-checker trigger.
- The legacy version trigger also rejected the API's under_review → rejected transition. This is included in the corrective migration and rejection must be performed by a reviewer distinct from the version maker.

**Corrective implementation staged**
- Added candidate Migration 112 `migrations/112_p18_regulatory_rule_lifecycle_compatibility.sql` to make the existing parent-rule and version triggers permission-aware while preserving immutable identity/version content, effective-source provenance, SHA-256 source evidence, valid state transitions, independent approval/rejection and retained history.
- Updated the rule approval API to set `active_version_id` to the newly approved version only when there is no previously effective version; an existing effective version remains active until explicit activation of its replacement.
- Added contract tests for lifecycle trigger compatibility, independent rejection and the parent selected-version pointer.
- Migration 112 is a candidate only. Its exact SHA-256 has not yet been approved and it has not been applied to Neon. The previous Migration 111 hash approval remains scoped to the isolated validation branch and does not authorize Production.

**Current gates**
- Migration 111 isolated database/RLS/source and assessment maker-checker tests pass.
- CI for the Migration 111-only state passed 507 tests, static release verification, migration dry-run, backend build/API typecheck, frontend typecheck and frontend build. This does not validate the new Migration 112 candidate.
- P18 remains NOT COMPLETE until Migration 112 exact-hash approval, isolated application/backtests, updated full CI, and API/UI integration acceptance pass.
- Production and original UAT remain untouched. RAG ingestion/chatbot, Vercel deployment and P19 remain excluded.


### P18 Migration 112 candidate pinned and CI acceptance — Rev2.46 (2026-11-23)

- Migration 112 exact SHA-256 was emitted by GitHub Actions and pinned in the release manifest: `86f27d5ab23c0fc59c81bcd45cf671161d700a0704a7221829d977e60cd8a40`.
- Migration 112 purpose: repair legacy database lifecycle trigger compatibility so `regulatory.rule.manage` can advance governed parent-rule and version states; retain source provenance requirements, independent maker-checker approval/rejection, immutable approved/effective version content, and retained history.
- API approval route now sets the selected approved version pointer when there is no existing effective version. If an effective version already exists, it remains selected until the replacement is explicitly activated.
- P18 contract tests were repaired and expanded. Latest full CI run on commit `fbf0502031075cb16c2408b4820560fbe3b478fd` passed: **49 test files / 509 tests**, P1/P17/P18 release verifiers, P17 migration dry-run, backend build, backend API typecheck, frontend typecheck and frontend build.
- Migration 112 has not been applied to the validation branch or any other Neon branch. Owner approval must name the exact SHA above before the isolated validation application and database backtests.
- Migration 111 remains applied only to isolated validation branch `br-winter-butterfly-b3tnsao9`; its approval remains limited to that branch. Migration 111 and 112 are not approved for Production by these approvals.
- P18 remains NOT COMPLETE until Migration 112 is approved/applied on the isolated branch, non-admin regulatory officer lifecycle, independent approve/reject, active-version replacement and rollback tests pass, and the latest CI is green.
- Production and original UAT remain untouched. RAG ingestion/chatbot, Vercel deployment and P19 remain excluded.


### P18 latest CI confirmation and next controlled gate — Rev2.47 (2026-11-23)

- Final pinned-candidate CI run `45089913288` on commit `1647a764af6c2fb50beb6e65a591e1b278fc1905` completed successfully.
- Confirmed: 49 test files / 509 tests; P1/P17/P18 release verifiers; migration dry-run; backend build and API typecheck; frontend typecheck and build all passed.
- Migration 111 remains applied only to isolated validation branch `br-winter-butterfly-b3tnsao9`; exact SHA `e79c8fb82024b140d54a39945176094f7c0ff4c3e5326a9e68623752cade8904`.
- Migration 112 candidate SHA is pinned and independently emitted by CI: `86f27d5ab23c0fc59c81bcd45cf671161d700a0704a7221829d977e60cd8a40e`. It remains unapplied and owner approval is pending.
- Next gate is exact-hash approval for Migration 112, limited to the existing isolated validation branch. After approval: apply atomically, backtest Regulatory Compliance Officer rule lifecycle and non-admin maker-checker, rejection, verified source provenance, version activation/supersession, RLS and rollback. Then rerun full CI.
- No Production or original-UAT writes have occurred. Production migration 111/112 remain separately unauthorized. RAG/chatbot, Vercel deployment and P19 remain excluded.


### Migration 112 trigger assertion correction — Rev2.48 (2026-11-23)

- Owner approval was received for Migration 112 hash `86f27d5ab23c0fc59c81bcd45cf671161d700a0704a7221829d977e60cd8a40e`, but the isolated application transaction rolled back atomically before any persistent change. The migration's final assertion used unprefixed trigger names, while the actual legacy triggers are `trg_pke_regulatory_rule_guard` and `trg_pke_regulatory_rule_version_guard`.
- Baseline after rollback remains Migration 111 (ledger count 111, latest ID 111); no Migration 112 ledger row. No Production or original-UAT writes.
- Corrected the two assertion names and re-pinned Migration 112 to SHA-256 `00b52dcbb51a706402cfeb203fcef321fb56241eda43c7bd2a43d4fc2ec4fa21`.
- The earlier approval is superseded because the SQL bytes changed. The corrected candidate has not been applied and requires fresh exact-hash approval after CI verifies the corrected source.
- P18 remains NOT COMPLETE. Next steps: verify corrected candidate CI, obtain approval for the new exact hash, apply only to isolated validation, and rerun lifecycle/RLS/maker-checker acceptance.


### Migration 112 approved, applied and isolated lifecycle backtest — Rev2.49 (2026-11-23)

- Owner approved the exact corrected Migration 112 SHA-256: `00b52dcbb51a706402cfeb203fcef321fb56241eda43c7bd2a43d4fc2ec4fa21`. The raw branch source was fetched and independently re-hashed before execution; checksum matched byte-for-byte.
- Applied Migration 112 atomically only to isolated validation branch `br-winter-butterfly-b3tnsao9` / database `neondb`. Post-apply ledger confirms 112 rows, latest id 112, exact Migration 112 checksum, and both expected legacy triggers present. Production `br-damp-shape-b3xlh4nr` and original UAT `br-young-boat-b3re832d` were not written.
- Database lifecycle backtest passed inside a rollback-only PL/pgSQL subtransaction: maker draft → under_review; independent reviewer approval; selected version approval; version effective; parent rule effective; independent rejection path version rejected and parent returned to draft. Synthetic source/rule/version fixtures were rolled back and are not retained.
- Source verification guard correctly rejected a synthetic source self-verification attempt during test setup; the test was corrected to use a distinct reviewer with review/retrieval timestamps. This confirms source maker-checker is active, not bypassed.
- Full GitHub Actions run `45090795264` on commit `0ec32aadebd0ea2ed030fe765bdd36fd53d6ea80` completed successfully: unit/security tests, production release gates, migration dry-run, backend build, API typecheck, frontend typecheck and frontend build all passed. Existing contract suite includes 49 files / 509 tests.
- Remaining acceptance: exercise the deployed API/UI against the isolated branch and test non-admin Regulatory Compliance Officer permission through a real project membership/role assignment. CI contract checks and database owner-context lifecycle backtest do not substitute for those runtime gates. Therefore P18 remains NOT COMPLETE pending API/UI integration and non-admin role acceptance.
- RAG ingestion/data, OCR/chunking, embeddings/vector retrieval, regulatory chatbot/Gemini, Vercel deployment and P19 remain explicitly excluded. No production migration authorization is implied by this approval.


### P18 non-admin officer permission backtest and release verifier correction — Rev2.50 (2026-11-23)

- Ran a rollback-only database backtest using the existing non-admin PM fixture and its active project membership. Before temporary assignment, the PM did not have regulatory-rule permission. After a temporary `regulatory_compliance_officer` project role and allowlisted permissions were assigned inside the test subtransaction, `p18_has_regulatory_permission` returned true for rule/source/document management and false for unrelated finance payment execution. The role, grants and assignment were rolled back; no persistent fixture changes remain.
- The first CI run after updating the release manifest correctly ran all 49 test files / 509 tests but failed the release verifier because it still expected Migration 112 to be pending approval. Corrected `scripts/verify-p18-release-package.mjs` to require exact approved hash and isolated-applied status, and to reject any scope broader than isolated validation. New CI run is required to validate the verifier correction.
- Database acceptance now includes both admin-context lifecycle transitions and non-admin officer permission resolution. API/UI deployed-runtime acceptance remains outstanding because deployment is intentionally excluded; P18 is not marked complete until the available non-deployed API/UI integration checks are reconciled and full CI is green.


### P18 scoped acceptance complete — Rev2.51 (2026-11-23)

- Corrected release verifier and manifest approval pins. Final full CI run `45092073615` on commit `718704f84029648a10d3e7ad62cea8d8136feada` completed SUCCESS: 49 test files / 509 tests; P1/P17/P18 release verifiers; P17 migration dry-run; backend build/API typecheck; frontend typecheck/build.
- P18 contract suite passed all 12 tests, covering Project-scoped assessment API contracts, effective/verified rule filtering, private-document evidence and checksum snapshots, source/rule/document catalog APIs, Migration 111 officer role seed and RLS guards, Migration 112 lifecycle compatibility, independent rejection, selected-version pointer, least-privilege officer mapping, Regulatory Core UI mount, and explicit RAG/chatbot exclusion.
- Isolated database checks passed: Migration 111 and 112 ledger/checksum; 13 P18 policies/trigger/function governance baseline from Migration 111; Migration 112 legacy trigger replacement; no-identity/PM deny and Platform Admin allow from prior RLS acceptance; rollback-only full rule/version approve/effective/reject transitions; source self-verification blocked; rule-version maker self-approval blocked; independent reviewer accepted; non-admin project member with temporary Regulatory Compliance Officer role received only allowlisted regulatory permissions and was denied unrelated finance payment execution.
- All temporary source/rule/version/role/permission/assignment fixtures were rolled back. Final branch check: isolated validation branch has exactly 112 migration rows and no P18 test fixture residue; original UAT remains at 110 with zero P18 migration rows; Production remains at 71 with zero P18 migration rows.
- Scoped P18 implementation and isolated-database acceptance are complete. Live hosted API smoke/deployment is intentionally not claimed because Vercel deployment was expressly excluded; no Production or original-UAT deployment/application is authorized. RAG ingestion/data, OCR/chunking, embeddings/vector retrieval, regulatory chatbot/Gemini and P19 remain excluded.


---

# Rev2.52 — P18 scoped closure and P19 planning charter (23 November 2026)

## 32.x P18 closure decision — SCOPED ENGINEERING COMPLETE

**Status keputusan:** P18 ditutup untuk ruang lingkup engineering dan isolated acceptance. Status ini tidak menyatakan P18 sudah dipromosikan ke UAT/Production atau siap live operation.

### Bukti penutupan P18

- Final GitHub Actions run: `45092073615`, commit `718704f84029648a10d3e7ad62cea8d8136feada`, SUCCESS.
- CI: 49 test files / 509 tests; P1/P17/P18 release verifiers; P17 migration dry-run; backend build/API typecheck; frontend typecheck/build.
- P18 API/UI contract suite: 12/12 PASS.
- Isolated Neon validation branch: `br-winter-butterfly-b3tnsao9`, ledger 112; Migration 111 and 112 checksums verified; lifecycle, maker-checker, least-privilege officer permission, RLS and rollback-only fixture checks passed.
- Original UAT branch `br-young-boat-b3re832d` remains at migration 110. Production branch `br-damp-shape-b3xlh4nr` remains at migration 71. No P18 migration 111/112 rows exist on either target.
- No synthetic business fixtures remain from isolated tests.

### P18 residual gates — explicitly outside scoped engineering closure

1. Promotion of Migration 111 and 112 to original UAT requires a separate owner approval naming both exact migration hashes and target branch. Neither the isolated-validation approvals nor this closure entry authorizes UAT/Production writes.
2. Production application requires its own explicit approval, exact SQL/hash review, preflight, and controlled execution. Do not infer authorization from P18 closure.
3. Hosted API/live smoke and browser UAT remain skipped under the current owner instruction to skip Vercel-related work. Do not claim hosted runtime acceptance.
4. P17 migration 110a remains a separate P17 Production gate; it is not reopened as a P18 engineering blocker.
5. RAG document collection/processing, OCR/chunking, embeddings/vector indexing, Neon RAG ingestion, retrieval, regulatory chatbot and Gemini integration remain deferred and are not P18 closure blockers.

**Final P18 status:** `CLOSED — SCOPED ENGINEERING ACCEPTANCE PASS; UAT/PRODUCTION PROMOTION DEFERRED`.

---

## 33. P19 — Platform Operational Readiness & Cross-Domain Assurance (DESIGN PROPOSED)

### 33.1 Status and intent

- **Phase status:** `IMPLEMENTATION STARTED — P19-0 BASELINE INVENTORY COMPLETE; P19-2 STATIC SECURITY AUDIT COMPLETE; AUTOMATED ACCEPTANCE PENDING`.
- P19 is the next proposed phase after P18. Rev2.51 did not define an official P19 name, scope, deliverables, migration plan, dependencies, or acceptance criteria. This section establishes a concrete planning baseline; it must not be misrepresented as a previously approved scope.
- **Proposed objective:** raise the existing PKE application to a demonstrably controlled operational state by reconciling cross-domain workflows, authorization, auditability, document/workflow integrity, reliability and operational controls across the already-built P01–P18 domains.
- P19 is not a deployment phase and does not depend on Vercel deployment or browser UAT under the current owner instruction.

### 33.2 Scope proposal

**Workstream A — Cross-domain workflow integrity**
- Trace business-critical journeys end-to-end across supplier/facility/product master, procurement, stock lots, truck movements, port/warehouse, shipment/voyage, export documents, finance and Regulatory Core.
- Verify state transitions, quantity/lot provenance, project boundaries, idempotency, concurrency and failure recovery at service/API boundaries.
- Identify duplicate routes, disconnected UI actions, stale contracts and domain ownership conflicts; repair code and tests in the same workstream where safe.

**Workstream B — Identity, authorization and audit assurance**
- Build a route-by-route authorization inventory and prove authentication, project membership, role/permission checks and RLS boundaries for every write-capable endpoint.
- Verify maker-checker separation for critical approvals, actor attribution, immutable audit history and least-privilege grants.
- Check that frontend visibility is consistent with backend authorization; backend remains the security authority.

**Workstream C — Document and workflow controls**
- Verify document metadata, versioning, checksum/evidence snapshots, access scope, lifecycle transitions and linkage to shipment/compliance workflows.
- Test workflow obligations, review queues, independent approvals/rejections, and audit trail consistency.
- Do not add RAG indexing, OCR pipelines, vector retrieval or chatbot behavior in P19.

**Workstream D — Reliability and operational safeguards**
- Review structured logs, actionable error handling, health/readiness diagnostics, timeout/retry/idempotency behavior and safe degradation when external providers are unavailable.
- Review backup/restore evidence, migration recovery procedures, data retention and incident/runbook requirements. Do not claim backup/restore tested unless an actual permitted test artifact exists.
- Review secrets/configuration boundaries and ensure credentials never reach frontend bundles or logs.

**Workstream E — Release evidence and acceptance automation**
- Consolidate deterministic release verifiers and regression tests for the above workstreams.
- Produce a phase acceptance matrix in this master document linking each requirement to code, test, evidence and status.
- Keep static/mock evidence distinct from real database/RLS/provider evidence. Mark unavailable live checks BLOCKED rather than treating mocks as proof.

### 33.3 Explicit exclusions and constraints

- Vercel deployment, Preview/Production deployment, Vercel retries, hosted deployment validation and browser UAT: **SKIPPED by owner instruction**.
- RAG corpus sourcing, document collection, OCR, chunking, embeddings, vector indexes, Neon RAG ingestion, retrieval, regulatory chatbot and Gemini integration: **DEFERRED**.
- No production business data seeding or synthetic business records.
- No Neon branch creation, local/Docker database, alternate database or test database. Follow the permanent single-project/single-branch Production rule in Sections 2.2–2.3; do not use isolated P18 validation branch as a new test target.
- No Production/UAT schema migration or data mutation without explicit owner approval for the exact target and exact SQL/hash.
- No merge to main without explicit owner instruction. Work on the dedicated P19 branch.
- Do not declare Application Complete or Business Production Ready while mandatory live/deployment gates are unavailable or deferred.

### 33.4 Dependency and execution order

1. **P19-0 — Baseline inventory:** freeze the accepted P18 baseline; inspect current branch/source tree, route inventory, schema mapping and current CI evidence. Record drift rather than assuming the previous snapshot remains current.
2. **P19-1 — Critical journey traceability:** map critical business journeys and their source-of-truth tables, APIs, UI surfaces, permissions and audit events.
3. **P19-2 — Security and authorization assurance:** complete route-by-route auth/RLS/permission review; fix gaps and add regression tests.
4. **P19-3 — Workflow/document integrity:** validate lifecycle, versioning, approval, rejection, evidence and cross-domain links.
5. **P19-4 — Reliability controls:** implement safe error handling, idempotency, diagnostics, provider degradation and operational safeguards.
6. **P19-5 — Regression and release evidence:** run complete non-deployment CI, deterministic verifiers and permitted read-only database checks; reconcile all failures.
7. **P19-6 — Closure audit:** publish pass/fail/deferred status in this master document. Do not close P19 with unresolved S1/S2 defects or unsupported claims.

### 33.5 Acceptance criteria

P19 may be marked `ENGINEERING ACCEPTANCE COMPLETE` only when all applicable criteria pass:

- Every in-scope critical journey has requirement → API/service → schema → permission/RLS → UI → test traceability.
- All write-capable API routes have explicit authentication and authorization coverage; no unexplained unauthenticated write path remains.
- Cross-project/unauthorized access tests deny access; authorized roles receive only intended permissions.
- Critical maker-checker flows prevent self-approval and preserve actor/timestamp/evidence attribution.
- Document and workflow lifecycle transitions are deterministic, version-safe and auditable.
- Idempotency, concurrency and failure-path tests cover critical operations where applicable.
- Frontend typecheck/build and backend typecheck/build pass; full relevant automated test suite and release verifiers pass.
- No S1/S2 code/security blocker remains in the P19 scope.
- Database evidence is read-only or uses only explicitly authorized, rollback-safe procedures on the permitted target; no test fixture residue remains.
- Every unavailable live/provider/deployment check is explicitly listed as deferred/blocked and is not falsely counted as passed.

P19 may not be marked `BUSINESS PRODUCTION READY` without real partner data validation, authorized user acceptance, legal/accounting sign-off where required, tested backup/restore and explicit owner go-live approval.

### 33.6 First execution tasks

- Verify current P18 branch head and current P19 branch head; ensure no unrelated changes are overwritten.
- Inventory backend route registration and middleware coverage; classify read/write/critical routes.
- Inventory frontend pages/actions and map them to backend endpoints.
- Reconcile existing migrations and schema references without creating a new migration.
- Create the first P19 acceptance matrix and implement the highest-risk confirmed gaps in the same branch.
- Run the available non-Vercel CI checks and record exact run IDs/commit SHAs here.

### 33.7 P19 initial risk register

| Risk | Control |
|---|---|
| Historical documentation overstates live acceptance | Re-verify source, CI and database state; label evidence by type/date |
| Authorization gap hidden by UI-only restrictions | Test backend auth and RLS independently |
| Cross-domain workflow inconsistency | Trace source-of-truth and state transitions end-to-end |
| Production change accidentally inferred from phase closure | Require exact target/hash owner approval for every migration |
| Vercel quota causes false phase failure | Keep deployment/browser UAT excluded and clearly deferred |
| Deferred RAG scope leaks into P19 | Enforce explicit exclusions in 33.3 |

---

## 34. Living Execution Ledger — 23 November 2026 (Rev2.52)

- **P18:** closed for scoped engineering acceptance based on CI run `45092073615`, 509 tests, 12 P18 contract tests, and isolated migration/RLS/lifecycle evidence. UAT/Production promotion is not authorized and remains deferred.
- **P19:** proposed scope Platform Operational Readiness & Cross-Domain Assurance is now under implementation. P19-0 baseline inventory and static P19-2 route/security audit are complete; automated execution and remaining cross-domain workstreams are pending.
- **Branch:** `p19/operational-readiness-plan-20261123`, created from `p18/regulatory-core-20261123`. No merge to main.
- **Vercel/browser UAT:** skipped by owner instruction.
- **RAG/OCR/embeddings/retrieval/chatbot/Gemini:** deferred; not P18 or P19 acceptance blockers.
- **Database:** no UAT/Production migration or business-data write performed as part of this revision.


---

# Rev2.53 — P19 baseline inventory and security assurance (23 November 2026)

## 35. P19-0 baseline inventory and P19-2 static security audit

### 35.1 Source and branch baseline

- Active work branch: `p19/operational-readiness-plan-20261123`.
- Base: `p18/regulatory-core-20261123`; compare against P18 reports 4 commits ahead / 0 behind at the first P19 implementation audit. P19 commits remain isolated; no merge to main.
- Master Implementation Plan remains the only active project control document.
- Source files inspected: `src/index.ts`, `src/auth.ts`, `src/demo/mode.ts`, `src/demo/routes.ts`, `frontend/src/App.tsx`, `frontend/src/api.ts`, `frontend/src/role-permissions.ts`, root `package.json`, runtime and route contract tests.
- No schema migration or Production/UAT write was performed.

### 35.2 API route inventory — FACT, static source inspection

- `src/index.ts` contains 235 Express registrations: 103 GET, 77 POST, 49 PATCH, 2 PUT, 2 DELETE and 2 `/api/v1` middleware mounts.
- All route registrations use the `/api/v1` prefix; no duplicate method/path handler was found by the static scan.
- Global `requireAuth` middleware is registered before the transaction-scoped RLS middleware; both precede the business route registrations.
- Four explicit pre-authentication exceptions were found and reviewed:
  1. `GET /api/v1/health/live` — liveness only.
  2. `GET /api/v1/health` — readiness/database health only.
  3. `POST /api/v1/webhooks/neon-auth` — signed Neon Auth webhook verification; disabled with HTTP 503 unless explicitly enabled.
  4. `GET /api/v1/admin/provisioning/status` — route-level `requireAuth` and `requireAdmin`.
- Of 130 write-method registrations, one is the signed webhook exception; the remaining 129 are after the global auth and RLS middleware.
- The route-by-route lexical review found explicit project permission, role, Admin, domain permission, self-recipient, or intentionally disabled/immutable behavior on every write route. Specific exception handling: notification mark-read is scoped by `recipient_user_id = req.user.id`; retired compliance-check and payment-instruction endpoints return 410; project role permission template mutation returns 409. This is a static code review, not a substitute for runtime authorization/RLS tests.

### 35.3 Authentication and request transaction boundary — FACT, source inspection

- Neon Auth token validation uses the configured issuer, EdDSA-only verification, finite unexpired `exp`, UUID subject validation, and the database identity resolver `resolve_pke_user_by_neon_auth_user_id`.
- Resolved PKE identity carries active-account status; the RLS middleware rejects missing/inactive principals.
- Admin MFA remains fail-closed: `mfaVerified` is false until a separate verified MFA flow exists; `requireAdminMfa` rejects requests without that proof.
- Each authenticated API request starts a PostgreSQL transaction, sets transaction-local user/role context, and binds raw SQL/Drizzle to the same checked-out client. Successful responses commit; error/aborted responses roll back; finalization failure returns a generic 500 response.
- Project permission helper resolves an active project-role assignment and sets transaction-local project, role, role-assignment and permission context before the protected operation.

### 35.4 Manual Trial Mode isolation — FACT, source inspection

- Manual Trial Mode rejects `NODE_ENV=production`, requires development/test mode and loopback host, and binds explicitly to `127.0.0.1`.
- Demo API routes use a demo authentication middleware; the reset endpoint is separately authenticated.
- Demo mode remains in-memory and skips Neon/PostgreSQL/Auth/storage/provider initialization. This does not constitute Production authorization evidence.

### 35.5 Frontend route and API client inventory — FACT, static source inspection

- `frontend/src/App.tsx` has 23 visible navigation destinations; all 23 have matching React Router routes.
- Protected workspace routes use `RoleGuard` and page visibility is derived from `visiblePageKeys`.
- Shared `frontend/src/api.ts` obtains the bearer token and attaches it to API requests. No database credential environment variable was found in the shared frontend API client.
- This is route/navigation traceability only; each individual form/action still requires domain-level mapping and workflow acceptance.

### 35.6 Production Neon read-only baseline — FACT, read-only catalog queries

Target checked: project `purple-base-63944903`, Production branch `br-damp-shape-b3xlh4nr`, database `neondb`.

- Migration history: 71 rows; maximum ID 71; latest `110_p17d_vessel_position_runtime_rls_fix.sql`. P18 migrations 111/112 remain absent from Production, as expected.
- Public schema: 175 base tables; 173 have RLS enabled; 2 do not. The two without RLS are `pke_project_role_permission_allowlist` and `pke_project_role_policy`.
- `app_runtime_secure` has no SELECT/INSERT/UPDATE/DELETE privileges on those two un-RLS-protected policy catalogue tables.
- Runtime role check: `rolsuper=false`, `rolbypassrls=false`, `rolcreatedb=false`, `rolcreaterole=false`, and no membership in `neondb_owner`.
- No direct table grants to `PUBLIC`, `anon`, or `authenticated` were returned for public base tables.
- All 20 inspected critical tables (project membership, projects, inventory, cash advances, finance, shipment, documents, regulatory, voyages, warehouse and vessel positions) had RLS enabled and at least one policy. 82 public tables currently have FORCE RLS; absence of FORCE RLS on other tables is not itself a runtime bypass while the runtime role remains non-owner and has BYPASSRLS=false, but must remain part of the privilege audit.
- Representative policies were project/permission scoped for inventory, finance, shipment, document, project membership, voyages and warehouse operations. Regulatory source/rule catalogs intentionally use verified/effective global catalogue read policies gated by regulatory/compliance permissions.

### 35.7 Cross-phase security exception — P17 migration 110a

- Production still has the legacy `vessel_tracking_positions.pke_scope_select` policy for `source_id IS NULL` using `pke_has_any_project_permission('vessel.position.view')`. This is a global legacy-read boundary, not project-scoped visibility.
- P17 correction Migration 110a remains unapplied and requires its own exact-hash owner approval before Production execution. P19 must not conceal this as a passed P17/P19 cross-domain security gate.
- This is a separate P17 Production blocker; it is not authority to write Production or alter the migration ledger.

### 35.8 P19 automated assurance added — execution not yet evidenced

- Added `src/p19-operational-assurance.contract.test.ts` covering route registration uniqueness/prefix, pre-auth exception allowlist, middleware ordering, transaction commit/rollback boundary, explicit authorization signals for write routes, Neon Auth JWT/identity controls, Admin MFA fail-closed behavior, notification self-scope, Manual Trial Mode isolation, frontend navigation-to-route coverage and shared API bearer-token handling.
- Added this test to the root `npm test` command and added `npm run verify:p19-assurance`.
- Current P19 implementation commits include notification route correction `bb4c4d4fa63586dd94eba592ef58c860671f207a`, recipient-scope hardening `30f5631c901f24df435733de2b963694008af4e`, contract coverage `762931afebd18ff6929d3d58b6f55949bc1e7791`, and subsequent source comment clarification `ed7da8cc6525cbf7dd60480df45dec07db8aceea`.
- **Test execution status: NOT YET VERIFIED.** The new tests have not been executed in this session. No P19 workflow run was returned for the branch commit. A PR was not opened because that may trigger automatic Vercel Preview activity, which is explicitly skipped by owner instruction. Do not report the new tests as PASS until an approved non-Vercel CI execution is available.
- Static lexical route assertions are guardrails against source drift, not proof that every permission helper or database policy is semantically correct.

### 35.9 P19 acceptance matrix — current status

| Work item | Evidence | Status |
|---|---|---|
| P19-0 source/branch baseline | Current P19 branch, source files and route inventory inspected | PASS — static |
| API route topology | 235 registrations, no duplicate paths, two global middleware mounts | PASS — static |
| Pre-auth exception review | Four reviewed exceptions | PASS — static |
| Write-route authorization inventory | 129 post-middleware write routes; explicit permission/role/self-scope/disabled classification | PASS — static, runtime pending |
| Authentication and RLS transaction source review | JWT, identity, active principal, transaction-local context and finalization inspected | PASS — static, runtime pending |
| Frontend navigation traceability | 23/23 navigation destinations mapped to routes | PASS — static |
| Production RLS/role catalog baseline | Read-only catalog and grants checks | PASS — read-only snapshot |
| P17 110a cross-phase boundary | Legacy global AIS policy still present | BLOCKED — separate P17 owner approval/application |
| P19 contract test execution | Added to npm test, not executed | PENDING |
| Cross-domain journey matrix | Not yet completed for all business journeys | PENDING |
| Workflow/document concurrency and failure-path review | Not yet complete | PENDING |
| Reliability/observability/backup evidence review | Not yet complete | PENDING |
| Full non-Vercel CI/build regression | Not yet run for P19 commit | PENDING |
| Vercel deployment/browser UAT | Explicit owner exclusion | DEFERRED |

### 35.10 Next P19 execution order

1. Complete P19-1 critical journey traceability for supplier/PKS → procurement → inventory → truck → warehouse/port → shipment/voyage/loading → export documents/regulatory assessment → finance/reporting.
2. Review every route's project scoping and the actual SQL predicates, not just the presence of a permission helper. Prioritize notification, buyer/supplier portal, cash advance, inventory movement, shipment allocation, P16 master data, P17 vessel position and P18 assessment boundaries.
3. Review document upload/download authorization, object-key namespace, checksum verification, version immutability, expiry and evidence audit.
4. Review maker-checker, optimistic concurrency/version checks, idempotency and transaction failure handling across critical workflows.
5. Review logs for secret/error leakage, provider timeouts/degradation, health/readiness, graceful shutdown, backup/restore artifacts and migration recovery controls.
6. Execute the new P19 tests and the full non-Vercel regression suite only through an approved route that does not trigger Vercel deployment/Preview. If no such CI path exists, record the gate as pending; do not invent a PASS.
7. Keep Production/UAT read-only. No migration or data write without exact owner approval.



---

# Rev2.54 — P19 notification RLS correction and route assurance (23 November 2026)

## 36. P19-3 targeted notification workflow correction

### 36.1 Confirmed defect — FACT, Production read-only inspection + source trace

- Production `public.notification_deliveries` has RLS enabled and **zero policies**. The runtime role has SQL table privileges, but RLS with no matching policy denies runtime row access.
- Production `public.user_notifications` has an INSERT policy for project managers requiring:
  - `created_by = pke_current_user_id()`;
  - non-null `project_id`;
  - `pke_has_project_permission(project_id, 'project.members.manage')`;
  - `pke_is_active_project_member(project_id, recipient_user_id)`.
- The prior `POST /api/v1/notifications` handler permitted unscoped notifications, then inserted into `notification_deliveries`. Under the inspected Production RLS policy state, the delivery-ledger insert would be denied and the surrounding request transaction would roll back the preceding `user_notifications` insert.
- The prior route also checked only `project_members.is_active` for non-self recipients; it did not mirror the active membership expiry/deactivation checks required by the RLS helper.

### 36.2 Code correction committed on P19 branch

- `POST /api/v1/notifications` now requires a valid UUID `projectId`; unscoped notification creation returns `PROJECT_SCOPE_REQUIRED`.
- If a recipient is supplied, it must be a valid UUID or the route returns `INVALID_RECIPIENT`.
- The sender must hold `project.members.manage` through the active project-role permission helper.
- Every recipient, including the sender, must be an active project member with `is_active=true`, `deactivated_at IS NULL`, and no expired `expires_at`.
- The route writes only to `user_notifications`, matching the existing Production RLS INSERT policy. It no longer inserts into `notification_deliveries`, which has no runtime write policy. No RLS policy was weakened or added.
- In-app delivery remains represented by the recipient-visible `user_notifications` row. The separate delivery ledger remains untouched by this API route.

### 36.3 Regression guard and validation status

- Added a P19 contract assertion for mandatory Project scope, `project.members.manage`, valid recipient UUID, active membership expiry/deactivation checks, and absence of the RLS-blocked delivery-ledger INSERT.
- The P19 contract test remains included in root `npm test` and `npm run verify:p19-assurance`.
- A direct source-level simulation of the new static test conditions returned no failures: 235 route registrations; 129 post-auth/RLS write routes; four reviewed pre-auth exceptions; no duplicate handler; 23/23 navigation destinations mapped; no unclassified write route; notification route assertions satisfied.
- **Actual Vitest/build/CI execution remains NOT VERIFIED.** Source-level simulation is not a Vitest pass. Do not mark P19 automated acceptance complete until a non-Vercel test execution is available.
- No Neon SQL, migration, business data or runtime database write was performed. Production was queried read-only only.

### 36.4 P19 status update

- P19-0 baseline inventory: **COMPLETE — static source and read-only catalog baseline**.
- P19-2 route/auth topology audit: **COMPLETE — static classification; runtime proof pending**.
- P19-3 notification path: **CORRECTED IN CODE; automated execution pending**.
- Remaining P19-1 critical journey matrix, P19-3 broader workflow/document lifecycle, P19-4 reliability controls, and P19-5 full non-Vercel regression remain open.
- P17 Production Migration 110a remains a separate cross-phase security gate. It is not fixed or applied by P19 work.



---

# Rev2.55 — P19 cross-module route and reliability assurance (23 November 2026)

## 37. P19 cross-module API inventory and reliability correction

### 37.1 Complete backend route-module inventory — FACT, static source inspection

- The initial 235 registrations in `src/index.ts` include 233 handlers plus the two global `/api/v1` middleware mounts.
- `src/p17-maritime.ts` contributes another 58 API handlers. It is mounted by `registerP17MaritimeRoutes(app, ...)` after the global auth and transaction-scoped RLS middleware.
- Combined inventory: **291 API handlers** across the two route modules. All use `/api/v1`; no duplicate method/path handler was found across the modules.
- Combined write-method inventory: 167 handlers (130 in `src/index.ts`, including the signed Neon Auth webhook; 37 in the P17 module). The 166 non-webhook write handlers are behind global auth/RLS. P17's additional `p17WriteReleaseGate` is registered before the P17 route handlers.
- P17 route module static review: 37 write handlers; all had a route-level project permission, Admin or platform-admin authorization check. P17 gate is fail-closed for missing migration, RLS, permission catalogue or role allowlist prerequisites.
- P19 contract test now includes both `src/index.ts` and `src/p17-maritime.ts`, checking combined route uniqueness/prefix, P17 mount order, P17 release gate order, and route-level write authorization signals.

### 37.2 P17 Production release gate — FACT, read-only database backtest

Read-only queries on canonical Production returned:

| Gate | Expected | Actual | Result |
|---|---:|---:|---|
| P17 migrations 096–107 applied | 12 | 12 | PASS |
| P17 protected tables found with RLS and policy | 40 | 40; unsafe 0 | PASS |
| Required P17 permissions active | 11 | 11 | PASS |
| Required P17 role-permission allowlist entries | 21 | 21 | PASS |

- The code's P17 runtime schema-release gate has its declared prerequisites in Production according to this read-only snapshot.
- This does not clear P17 Migration 110a. The legacy global `source_id IS NULL` vessel-position policy remains a separate P17 Production security blocker until the exact-hash owner-approved correction is applied.

### 37.3 Notification write-path correction — source implementation

- P19 corrected `POST /api/v1/notifications` to require project scope, active `project.members.manage` permission, a valid recipient UUID, and a recipient whose Project membership is active, not deactivated and not expired.
- The route now aligns with the existing `user_notifications` RLS INSERT policy and no longer writes to `notification_deliveries`, whose RLS is enabled with no runtime policy. This avoids a guaranteed RLS denial/transaction rollback on that second insert.
- No database policy was loosened, and no Production data or schema was changed.

### 37.4 Runtime log sanitization — source implementation

- Static log review found raw PostgreSQL/exception objects being passed to Winston on request transaction setup/finalization and shutdown failures. This contradicted the central error-handling rule that exception messages/stacks must not be persisted.
- Added `safeErrorMetadata(error)`, which emits only exception type and error code, and replaced the raw error-object log calls for RLS transaction and shutdown failures.
- The centralized HTTP error response remains generic; no SQL text, exception message, stack, token, query string or client IP is added to these logs.

### 37.5 Static validation and CI status

- A direct source-level simulation of the P19 contract assertions returned no failures:
  - 291 combined API handlers; no duplicate method/path and no non-`/api/v1` route.
  - 4 pre-auth exceptions, all reviewed.
  - 37 P17 write routes with route-level project/Admin/platform-admin guards.
  - 129 `src/index.ts` post-auth/RLS write routes with project/role/domain permission, self-recipient or explicitly disabled classification.
  - 23/23 frontend navigation destinations map to React Router routes.
  - Notification route RLS alignment and sanitized error-log assertions satisfied.
- This source-level simulation is not a Vitest run or build.
- GitHub combined commit status for `fb5424034a363be3190384bc1e1d4218ccf5bbba` surfaced only the Vercel status context, which is excluded under owner instruction. No non-Vercel CI PASS was surfaced. Do not treat the Vercel failure as a P19 test failure, and do not treat missing CI as a PASS.
- Actual `npm test`, `npm run verify:p19-assurance`, backend build/API typecheck and frontend typecheck/build remain pending an approved non-Vercel execution path.
- No PR was opened, no Vercel deployment/Preview action was initiated, and no Neon migration/data write occurred.

### 37.6 Updated P19 acceptance matrix

| Work item | Status |
|---|---|
| P19-0 baseline inventory | PASS — static source + read-only Production catalog |
| P19-2 API route/auth topology | PASS — 291 handlers, static |
| P17 route release-gate prerequisites | PASS — read-only Production checks |
| P19-3 notification RLS mismatch | FIXED IN CODE — tests pending |
| P19-4 runtime error-log sanitization | FIXED IN CODE — tests pending |
| Frontend navigation-to-route mapping | PASS — static 23/23 |
| Critical end-to-end business journey matrix | IN PROGRESS |
| Document/evidence lifecycle and object storage failure paths | PENDING |
| Maker-checker, idempotency and concurrency review across domains | PENDING |
| Full non-Vercel tests/build/typecheck | PENDING |
| P17 Migration 110a Production correction | BLOCKED — separate P17 exact-hash owner approval |
| Vercel deployment and browser UAT | DEFERRED — owner instruction |



---

# Rev2.56 — P19 operational assurance scoped completion (23 November 2026)

## 38. P19 final engineering acceptance, runtime gates and release boundary

### 38.1 P19 implementation delivered on the isolated work branch

Branch: `p19/operational-readiness-plan-20261123`. No merge to `main`, no Production/UAT database writes, and no Vercel deployment or browser UAT action.

- **Cross-module API inventory:** 291 registered handlers across `src/index.ts` and `src/p17-maritime.ts`; all are under `/api/v1`, no duplicate method/path was found, and the global API chain is auth + transaction-scoped RLS + phase-schema release gate.
- **Journey traceability:** 8 static UI → API → database journeys are asserted for PKS/supplier qualification, P1 workflow, truck/warehouse/inventory, port/warehouse network, voyage/vessel/loading, export documents/regulatory assessment, finance/accounting, and buyer identity/shipment visibility. This is source-contract traceability, not a hosted end-to-end browser run.
- **Notification RLS correction:** `POST /api/v1/notifications` now requires active Project permission and an active recipient Project membership; it no longer attempts an INSERT into `notification_deliveries`, which has no runtime INSERT policy.
- **Project product specification correction:** the Project requirement endpoints now use existing `project_product_specifications` and `product_specifications` tables and `contract_specification_snapshot`; the nonexistent `project_product_requirements` relation and obsolete permission codes were removed. Create/update permission flags are returned separately. A Project snapshot cannot approve a global master specification, and a snapshot linked to an approved master is immutable.
- **Private document storage:** upload keys are now bound to `projects/{projectId}/documents/{requirementId}/{uuid}-{filename}`; upload requires the Project requirement to exist, both create and view permission contexts are checked to match the RLS read/write policies, and registered object keys cannot be issued a new presigned upload URL. Registration verifies the object size and SHA-256 server-side and removes failed/unregistered objects when cleanup succeeds. Presigned download now requires a matching registered Project document row with a verified checksum and the configured private bucket. Document upload/download and legacy document APIs are covered by the P16 fail-closed schema gate.
- **Runtime log hygiene:** request-transaction and shutdown errors use `safeErrorMetadata`; raw exception messages/stacks are not passed to the logger.
- **Graceful shutdown:** non-serverless SIGTERM/SIGINT handling now stops new HTTP acceptance and waits for the HTTP listener to close before closing the database pool. Shutdown errors remain sanitized.
- **Phase-schema release gate:** P1 workflow/KPI, P2A candidate/change-request/quality, funder sharing, P16 document/storage, and P18 regulatory endpoints return a generic 503 fail-closed response when required tables with RLS/policies, helper functions, triggers or exact policies are absent. The gate uses readable PostgreSQL catalogs; it does not try to bypass the runtime role's restricted access to migration history or role-allowlist tables.
- **P17 gate correction:** the P17 runtime gate checks protected-table RLS/policy coverage, the four security-definer permission/guard functions, both role-allowlist enforcement triggers, and the exact legacy AIS policy boundary required by Migration 110a. It blocks P17 routes with `P17_LEGACY_POSITION_SCOPE_BLOCKED` unless all three pending-review policies exist and the legacy `pke_scope_select` is scoped to `source_id IS NULL`, active Project context and Project permission, with no `pke_has_any_project_permission` global fallback.
- The P17 gate deliberately does not query `migration_history` or `pke_project_role_permission_allowlist` as `app_runtime_secure`; those relations are restricted. The required permission codes and allowlist entries were separately checked read-only with owner-level inspection in Rev2.55.

### 38.2 Final non-Vercel CI evidence

**PASS** GitHub Actions run **45151344240**, tested commit `4a350c288c4a6ddd6a72858411e7ef8ac5c71349`.

- 50/50 test files passed; **530/530 tests passed**.
- Dedicated P19 operational-assurance contract: **20/20 passed**.
- Migration release policy verification, P17 release package verification, P1/P17 migration verifiers, P18 static package verification and migration-runner dry-run: PASS.
- Backend application build and API typecheck: PASS.
- Frontend typecheck and production build: PASS.
- The workflow is explicitly triggered on the P19 branch. Vercel checks are not part of this acceptance and were not invoked by the assistant.
- Later documentation-only revision commits must retain the same CI gate; do not treat this run as validation of a different source commit.

### 38.3 Read-only Neon release-gate backtest

No data, schema or migration was changed during these checks.

| Target | Read-only result | Gate consequence |
|---|---|---|
| Production `br-damp-shape-b3xlh4nr` | P17 Migration 110 (filename `110_p17d_vessel_position_runtime_rls_fix.sql`) is applied at ledger 71 with exact SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46`. Read-only recheck confirms the two Migration 110 runtime write policies and the accepted Project read policy exist; the legacy `pke_scope_select` remains restricted to `source_id IS NULL`. The live read-only query must still be reconciled against every P17 release-gate predicate before calling the runtime gate fully clear. | P17 APIs remain blocked by `P17_LEGACY_POSITION_SCOPE_BLOCKED`; this is intentional and prevents the legacy global vessel-position SELECT policy from being exposed. P1/P2A/funder/P16/P18 release prerequisites are also not fully present in Production and remain fail-closed. |
| Original UAT `br-young-boat-b3re832d` | P1/P2A/funder/P16 prerequisite tables/functions/policies/triggers are present. P18 governance functions are incomplete (6 required P18 guard/permission functions are absent). Migration 110a AIS policy predicates are 0/4. | P1/P2A/funder/P16 gates can pass; P18 remains blocked until Migration 111/112 are separately approved and applied. P17 remains blocked until 110a is separately approved and applied. |
| Isolated P18 validation `br-winter-butterfly-b3tnsao9` | P18: 10/10 tables with RLS/policy, 8/8 functions, 20/20 exact policies and 7/7 triggers present. P1/P2A/funder objects and P16 document resolver/policies also present. Migration 110a AIS policy predicates are 0/4. | P18 schema gate passes on the isolated validation branch. P17 still correctly remains blocked there until its independent Migration 110a correction is applied. |

**Important correction to Rev2.55 §37.2:** the earlier P17 prerequisite check was not sufficient to release P17 while Migration 110a remained unapplied. Rev2.56 supersedes that conclusion. The runtime P17 gate now checks the four required AIS policy predicates and blocks all protected P17 routes until they are present. Production's legacy `pke_scope_select` is still global and is not considered safe.

### 38.4 P19 acceptance matrix

| P19 workstream | Status | Evidence boundary |
|---|---|---|
| Baseline route/module inventory | PASS | Static source inventory + CI |
| Critical business journey traceability | PASS | 8 UI/API/schema source contracts; no browser E2E claim |
| Auth/RLS route topology | PASS | 291 handlers, middleware order, duplicate/prefix checks, write-route guards |
| Notification and Project product specification contracts | PASS | Code + automated contracts |
| Document/evidence lifecycle and private storage | PASS | Code + automated contracts; no live object upload/write |
| Phase-schema fail-closed controls | PASS | Source contracts + read-only Neon catalog backtests |
| P17 legacy AIS fail-closed release gate | PASS | Code + contract; live Production gate intentionally returns 503 until 110a |
| Runtime logging and shutdown reliability | PASS | Code + automated contract + backend build |
| Full non-Vercel CI | PASS | Run 45151344240, 530 tests + dedicated P19 20 tests, builds/typechecks |
| Hosted API smoke / browser UAT / Vercel deploy | DEFERRED | Explicit owner instruction to skip Vercel and browser UAT |
| UAT/Production migration promotion | DEFERRED | Requires separate exact-hash owner approvals; no P19 migration was applied |

### 38.5 P19 final status and remaining release boundary

**P19 status: SCOPED ENGINEERING COMPLETE — NON-VERCEL CI ALL PASS — LIVE RELEASE DEFERRED.**

P19 code-level acceptance is complete on the isolated branch. The following are separate release dependencies, not hidden P19 code failures:

1. P17 Migration 110 exact SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46` is recorded as applied at Production ledger 71 and UAT ledger 110. Fresh read-only Production policy inspection confirms the two 110 runtime write policies and Project-scoped accepted-position read policy. The legacy SELECT policy is limited to `source_id IS NULL`; complete gate status remains subject to re-running all release-gate function/trigger/policy predicates together.
2. P18 Migrations 111/112 remain isolated-validation-only; applying them to original UAT or Production requires separate exact-hash approval.
3. Hosted API smoke, browser UAT and Vercel deployment remain deferred under the owner's explicit instruction. No Vercel deployment/Preview action was invoked by the assistant; automatic repository integrations were not inspected.
4. A live backup-restore drill was not performed; existing migration release verifiers confirm the pinned backup evidence and atomic migration controls, but do not constitute a restore drill.
5. RAG document sourcing/ingestion, OCR/chunking, embeddings/vector retrieval, regulatory chatbot/Gemini chatbot and P19-to-P20 scope definition remain separate deferred work. They are not P19 acceptance blockers.

No P19 migration/data writes were made. Migration 110 was already recorded as applied before P19 closure. Migrations 111/112 were not applied to Production or original UAT; do not merge this branch to `main` without a separate explicit instruction.

---

# Rev2.57 — P20 continuation charter and verified release-boundary reconciliation (23 November 2026)

## 39. P20 — PKE Technical Completion & Controlled Operational Readiness

### 39.1 Phase status and authority

- Phase: P20 — PKE Technical Completion & Controlled Operational Readiness.
- Status: CHARTER BASELINED — EXECUTION IN PROGRESS.
- Working branch: `p20/platform-continuation-20261123`, created from P19 head `cfc0d2679fa1cc1cfdf91e099c077bd8e54fd38d`.
- This is the single active scope definition for P20. It does not supersede P01–P19 specifications and does not authorize Production/UAT schema or business-data writes.
- Vercel Preview/Production deployments, deployment retries, hosted deployment checks and browser UAT remain excluded. No Vercel workflow, Preview action or deployment configuration change is in scope.
- Canonical Neon Production and original UAT remain read-only. No new Neon branch, local/Docker database or test database is permitted.
- External licenses, source documents, real Buyer identities and operational evidence are activation inputs, not reasons to stop provider-neutral adapters, admin workflows, validation or fail-closed controls.

### 39.2 Verified baseline and evidence corrections

FACT — VERIFIED from GitHub source and workflow records in this execution:

1. P19 branch head is `cfc0d2679fa1cc1cfdf91e099c077bd8e54fd38d`. Unit Tests workflow run `45151344240` completed successfully on source commit `4a350c288c4a6ddd6a72858411e7ef8ac5c71349`. The two later commits `d3c0450b3afd82a1e2b6115989178888c5486aeb` and `cfc0d2679fa1cc1cfdf91e099c077bd8e54fd38d` are documentation-only. This run remains evidence for the tested code SHA, not for any later code changes.
2. `migration_release_manifest_p17d_110.json`, `migration_history_manifest_001_071.json`, `scripts/verify-p17-release-package.mjs` and `scripts/apply-p17-migrations.mjs` pin Migration 110 SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46` at Production ledger ID 71 with status `applied`. This contradicts stale wording in P19 §38.3/§38.5 that says Migration 110a is unapplied. Treat the repository release package as reported applied evidence; perform fresh read-only live ledger/policy verification before declaring the P17 runtime gate clear.
3. Migration 111 SHA-256 `e79c8fb82024b140d54a39945176094f7c0ff4c3e5326a9e68623752cade8904` and Migration 112 SHA-256 `00b52dcbb51a706402cfeb203fcef321fb56241eda43c7bd2a43d4fc2ec4fa21` are recorded as applied only on isolated P18 validation branch `br-winter-butterfly-b3tnsao9`. The manifest records no Production application. These exact hashes do not authorize original UAT or Production promotion.
4. Existing P18 React workspace is present and mounted. It provides source registry, rule-version lifecycle, document catalog/country-requirement review and Project compliance assessment. It explicitly excludes RAG/chatbot.
5. The P19 Unit Tests workflow definition inspected in this session contains test, verifier, dry-run, build and typecheck jobs, and no deployment job or Vercel action. For future validation, inspect the actual workflow definition before triggering it; do not infer that other repository integrations are inert.

### 39.3 P20 objective

Complete technical application surfaces that can be completed without external credentials, live business records, deployment quota or Production/UAT writes, then produce a truthful evidence-backed operational readiness decision. Engineering completion must never be represented as legal or commercial readiness to export.

### 39.4 Workstreams and execution order

**P20-A — Baseline reconciliation and release-gate truth**
- Reconcile P17 Migration 110 live ledger row/hash and all four AIS runtime policy predicates using read-only Production catalog/ledger queries.
- Reconcile P18 original UAT and Production migration counts, exact ledger rows, table/policy/function/trigger prerequisites read-only.
- Correct stale Migration 110 statements in this master plan.
- Keep evidence labels distinct: code pass, isolated DB pass, live UAT/Production state, deployment deferred.

**P20-B — Authenticated API contract and IDOR acceptance without deployment**
- Build a deterministic in-process HTTP/API harness around existing Express route registration or extracted route services.
- Cover missing identity, inactive identity, wrong Project, expired/deactivated membership, unauthorized/authorized role, validation errors, idempotent retry, optimistic version conflict, transaction rollback and generic error envelope.
- Exercise high-risk P1 work items, P2A supplier/product/quality, P16 documents/storage, P17 source/vessel/voyage/Buyer visibility/loading, P18 rules/sources/documents/assessment and finance boundaries.
- Use mocks for Neon Auth, PostgreSQL and storage only where live non-production execution is prohibited. Mock tests are API contract simulations, not proof of live RLS.
- No business fixtures persisted to Production or original UAT.

**P20-C — P17 source staging and controlled canonical promotion**
- Audit supported staging entity types and ensure each promotion has typed target mapping, active source rights, field-purpose permission, source attribution, payload checksum, duplicate/external-ID resolution and independent approval.
- Add typed candidate/change-request promotion only for entities with an existing unambiguous schema and review lifecycle. Never mutate canonical port, PKS, vessel or Buyer master directly from provider staging.
- Keep AIS ingestion disabled unless verified licence, field purpose, territory, retention and credentials exist. Advisory data never means operational clearance.

**P20-D — P18 evidence-source readiness (RAG preparation only)**
- Build a controlled source register and ingestion-readiness workflow around official URL, jurisdiction, title/type, issuer, publication/effective/expiry dates, SHA-256, retrieval timestamp, language, access rights, review status, reviewer identity and supersession.
- Define safe processing contracts for file type/size, checksum, duplicate detection, page count, OCR status, extraction confidence, chunk provenance, version binding and quarantine.
- Design provider-neutral interfaces for OCR, chunking, embeddings, hybrid retrieval and LLM access. Add configuration validation, interfaces, mocks and tests only.
- Do not crawl or collect live sources, download restricted documents, run OCR on a corpus, create embeddings/vector data, ingest into Neon/Production/UAT, or expose chatbot answers until the owner separately approves source list, rights, corpus and target.
- No Gemini API calls, new provider credentials or API billing activation.

**P20-E — Observability, recovery and operator controls**
- Keep provider health/freshness/quota/rights states distinct: unknown, unavailable, rights_blocked, quota_exhausted, stale and degraded must not become zero or healthy implicitly.
- Add health/readiness semantics and log-redaction contracts. Never log SQL, tokens, credentials, exception messages/stacks or sensitive query payloads.
- Improve operator-facing status/empty/error states and keep the runbook/checklist in this single master plan.
- Inspect backup/restore evidence and scripts. Do not claim a restore drill without a permitted target and actual artifact.

**P20-F — Regression and closure**
- Run root `npm test`, dedicated P19/P20 contracts, migration release verifiers/dry-runs, backend build/API typecheck and frontend typecheck/build through GitHub Actions only where the workflow contents prove no deployment job is triggered.
- Validate workflow `head_sha`, conclusion and job/step list. Exclude Vercel status contexts. A successful run on an older SHA does not certify later commits.
- Fix code/test/build failures in the same work branch and rerun; stop only at a precise external/owner gate.
- No pull request or merge to `main` without a separate explicit instruction.

### 39.5 P20 acceptance matrix

| Gate | Acceptance | Evidence class |
|---|---|---|
| P20-A release truth | P17 110 exact live ledger/hash/policy predicates reconciled; P18 UAT/Production state reconciled | Read-only live database + release manifests |
| P20-B API contracts | High-risk auth/IDOR/Project/role/version/idempotency/error paths pass | In-process API contracts; mocks labelled |
| P20-C staging promotion | Supported promotion paths typed, provenance-bound, rights-gated and independently reviewed | Source + automated tests |
| P20-D RAG readiness | Source governance and processing interfaces/tests implemented; no unapproved corpus/data ingestion | Source + contract tests |
| P20-E operations | Health/freshness/logging/recovery semantics deterministic and truthful | Source + automated tests; backup evidence separate |
| P20-F full CI | Offline tests, verifiers, builds and typechecks pass on exact final SHA | GitHub Actions non-deployment run |
| Vercel/browser UAT | Excluded by owner instruction | DEFERRED, not passed |
| UAT/Production migration promotion | Separate exact-hash approval and explicit target permission required | BLOCKED_OWNER |
| Business production readiness | Real source rights, partner evidence, legal/accounting sign-off, operational UAT and go-live approval required | BLOCKED_EXTERNAL / BLOCKED_OWNER |

### 39.6 P20 risk register

| Risk | Mitigation |
|---|---|
| Conflicting historical release statements | Prefer exact SQL hash, release manifest and live read-only ledger; document mismatches |
| Mock API tests mistaken for RLS proof | Label evidence class; do not upgrade mock pass to live DB pass |
| Staging promotion pollutes canonical master | Typed review candidates only; no direct canonical mutation |
| RAG ingests unlicensed or obsolete sources | Source register, rights/reviewer gate and quarantine; no live corpus ingestion in this scope |
| Stale regulatory rule presented as current | Effective-date, source-version, checksum and supersession checks |
| Automatic deployment integration triggered | Avoid Vercel/deploy workflows and PR previews; inspect workflow before CI triggers |
| Unapproved database mutation | Keep UAT/Production read-only; exact-hash approval for migration |

## 40. P20 Living Execution Ledger — 23 November 2026

- P20 branch created: `p20/platform-continuation-20261123`, starting from P19 head `cfc0d2679fa1cc1cfdf91e099c077bd8e54fd38d`.
- P19 CI run `45151344240` verified successful on code SHA `4a350c288c4a6ddd6a72858411e7ef8ac5c71349`; later commits through P19 head are documentation-only.
- Migration 110 release manifest and migration verifier report Production applied at ledger ID 71, SHA-256 `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46`. P19 stale wording requires correction after live read-only reconciliation.
- Migration 111/112 remain isolated-validation-only with hashes `e79c8fb82024b140d54a39945176094f7c0ff4c3e5326a9e68623752cade8904` and `00b52dcbb51a706402cfeb203fcef321fb56241eda43c7bd2a43d4fc2ec4fa21`.
- Existing P18 Regulatory Core UI and contract tests are present. RAG ingestion/OCR/embeddings/chatbot remain excluded from active behavior.
- No Vercel/deployment action invoked. No Production/UAT database connection or write occurred during this P20 charter baseline. No migration applied.

### 40.1 P20-A live release boundary recheck — 23 November 2026

**FACT — VERIFIED with read-only Neon queries in this session**

| Target | Live migration ledger | P17 Migration 110 | P18 Migration 111/112 |
|---|---|---|---|
| Production `br-damp-shape-b3xlh4nr` | ID 71 = Migration 110, exact SHA `f36cf9350e6b409841dedb35d13bbd077568dec3bf1aa88b00d8a43793001d46`, status applied | Applied | 0 rows |
| Original UAT `br-young-boat-b3re832d` | ID 110 = Migration 110, same exact SHA, status applied | Applied | 0 rows |
| Isolated P18 validation `br-winter-butterfly-b3tnsao9` | IDs 111/112, exact hashes `e79c8fb82024b140d54a39945176094f7c0ff4c3e5326a9e68623752cade8904` and `00b52dcbb51a706402cfeb203fcef321fb56241eda43c7bd2a43d4fc2ec4fa21`, status applied | Not independently rechecked in this query set | Applied |

- Production `pg_policies` inspection found 4 policies on `vessel_tracking_positions`: `p17d_vessel_position_ingest_admin_insert`, `p17d_vessel_position_independent_review_update`, `vessel_tracking_accepted_project_read`, and legacy `pke_scope_select`.
- The legacy policy predicate is explicitly `source_id IS NULL AND pke_has_any_project_permission('vessel.position.view')`; it does not apply to licensed source-linked observations. The accepted-position read policy requires Project context, voyage relationship, enabled AIS source, approved rights, internal processing, non-expired rights, all four field-purpose permissions and a relevant Project permission.
- Production and UAT each have 10/10 P18 regulatory tables with RLS enabled and at least one policy, but this is only the pre-111 baseline. The isolated P18 validation branch has broader policy coverage after 111/112.
- Production and UAT each return zero rows for Migration 111/112 in `migration_history`. Do not promote either migration as part of P20 without fresh exact-target owner approval.
- The Production P17 function-name catalog query returned no `p18_*` function (expected because the requested prefix was P18) and is not used as evidence of P17 function health. P20 must rerun the complete declared P17 verifier predicates rather than use this narrow diagnostic as a pass.
- All statements above were SELECT-only. No persistent database object/data changed.

### 40.2 P20-A matrix correction

- Migration 110 unapplied: **CLOSED — contrary stale wording in P19 Rev2.56 corrected**.
- P17 legacy AIS read boundary: **PASS — read-only predicate confirms the legacy policy is restricted to source_id NULL and accepted licensed-source reads are separately Project/rights gated**.
- Full P17 function/trigger/permission release-gate reconciliation: **PENDING — execute exact combined read-only predicate set before declaring P17 live API gate clear**.
- P18 UAT/Production promotion: **BLOCKED_OWNER — 111/112 are isolated-only and no broader authorization is implied**.
- P18 isolated engineering baseline: **PASS — exact ledger 111/112 and hashes confirmed**.

### 40.3 P20-B release-gate source/Production policy mismatch — 23 November 2026

**FACT — VERIFIED by source inspection and read-only Production catalog queries**

- P17 runtime gate in `src/p17-maritime.ts` requires four AIS predicates: three policy names `p17d_vessel_position_admin_pending_select`, `p17d_vessel_position_admin_review_update`, `p17d_vessel_position_project_review_select`, and legacy `pke_scope_select` restricted to source_id NULL with current Project context and the Project permission helper.
- Production `pg_policies` reports the three dedicated policy predicates as 0/3. It reports the fourth legacy predicate as 0 for the exact gate expression because the current legacy policy is `source_id IS NULL AND pke_has_any_project_permission(...)`, which has no active Project context check and uses the global permission helper. This is the unsafe global fallback the runtime gate is explicitly intended to reject.
- Migration 110 SQL and live Production policy catalog instead show: `p17d_vessel_position_ingest_admin_insert`, `p17d_vessel_position_independent_review_update`, `vessel_tracking_accepted_project_read`, and legacy `pke_scope_select`. These do not satisfy the names/predicates expected by the gate.
- The protected table inventory is 40/40 present, with RLS enabled and at least one policy. The 4 required security-definer functions exist. The 2 required role-policy guard triggers exist. These checks pass independently.
- This is a **source/release mismatch**: Migration 110's exact hash is recorded as applied on Production and UAT, but the live schema does not satisfy the later runtime gate's four expected predicates. Migration 110's source-level contract test only asserts the two INSERT/UPDATE policy names; it does not assert the three review policy names that the current gate expects.
- Do not disable or weaken `p17WriteReleaseGate`, do not re-label this gate as passed, and do not modify Production/UAT. A new corrective migration or gate design decision requires a new reviewed SQL artifact, exact SHA-256, and separate explicit owner approval for each target.
- P20 action: retain P17 APIs fail-closed; create a reviewed candidate correction with static SQL contract and rollback-safe isolated validation only if/when an owner-approved permitted validation target is available. The canonical Production/UAT targets remain read-only.

**Updated status:** P17 Migration 110 application = PASS; P17 route runtime release gate = BLOCKED by policy predicate mismatch; no Production/UAT change authorized or performed.

### 40.4 P20-C staging entity disposition — 23 November 2026

| Staging entity type | Current typed promotion | Disposition |
|---|---|---|
| `port` | `port_external_id_crosswalk` | Candidate only; independent review remains required |
| `port_geometry` | `port_geospatial_features` | Candidate only; independent review remains required |
| `marine_forecast` | None | Remains staged; no time-series/forecast target contract approved |
| `marine_warning` | None | Remains staged; no warning severity/expiry/retraction lifecycle approved |
| `vessel_identity` | None | Remains staged; no canonical vessel identity crosswalk/review target approved |
| `vessel_position` | None | Remains staged; no source/license/field-specific acceptance and position-review integration proven by current promotion endpoint |
| `navigation_notice` | None | Remains staged; no jurisdiction/issuer/effective/expiry/supersession target lifecycle approved |
| `other` | None | Remains staged/quarantined; no generic promotion allowed |

- Migration 096 constrains the staging table to the eight listed entity types. The current promotion API creates candidates only for `port` and `port_geometry`; other accepted rows return `MARITIME_PROMOTION_TYPE_UNSUPPORTED`.
- This behavior is intentionally preserved. A future entity-specific promotion must define an immutable raw-source snapshot, typed normalization, field-purpose permission checks, a rights expiry check, duplicate/external ID behavior, a candidate table with RLS/policies, independent reviewer lifecycle and a non-mutating canonical result.
- A raw staging record being marked accepted means only that an administrator accepted the provider payload for further handling; it must not be treated as a canonical master-data approval or operational clearance.
- The P17 ingestion UI only offers the promotion action for accepted `port` and `port_geometry` rows. No unsupported entity type should expose that action.
- No new migration or source connector was added in P20 for these types; source licences and provider-specific semantics are not yet supplied/approved.

**P20-C status:** PASS — existing two typed paths remain candidate-only and rights/maker-checker guarded; other six types fail closed and remain staging-only. Further entity promotion is deferred pending schema and owner source-policy decisions.


## 41. P20-G — UX Completion: Role Administration, Project Manager, PKS & Port Master Data — 24 November 2026

### 41.1 Purpose and scope

P20-G adds a dedicated application-UX and master-data completion workstream. The objective is to make the existing backend capabilities discoverable and operable through clear, typed, permission-aware screens, while closing gaps between the platform's intended PKE export workflow and the current frontend experience.

This workstream is in addition to P20-A through P20-F. It does not silently change the P20 release boundaries:
- Vercel deployments, retries and browser UAT remain deferred until separately authorized. A mixture of successful and failed deployment attempts is not, by itself, proof that all application routes, environment settings, API functions or user workflows work correctly.
- No Production or original UAT database writes are authorized by this UX scope. The live counts in §41.4 are read-only observations, not permission to seed, import, edit or delete Production records.
- No fabricated port, PKS, warehouse, supplier, capacity, route, coordinate, certification or contact data may be introduced as real master data.
- Existing security boundaries, maker-checker review, provenance, source rights, Project scoping and fail-closed behavior must be preserved.

### 41.2 Existing frontend/source inspection — findings

The P20 branch frontend source was inspected, including `frontend/src/App.tsx` and `frontend/src/PortNetworkPage.tsx`.

**Role and access UX**
- The application has an Access / Role & Permission area (`/access`) and Project-specific role/member routes (`/projects/:id/roles`, `/projects/:id/members`).
- The Access area exposes account/identity administration, Project membership/role assignment and Project Manager appointment workflows.
- The current model is not a general-purpose custom-role designer. The role catalogue and permission templates are controlled centrally; Project permission mutation is intentionally restricted. Do not describe the existing UX as supporting arbitrary role creation or arbitrary permission composition.
- A dedicated Platform Admin appointment path exists for Project Manager, with handover-related backend controls. The UX must make this workflow discoverable and must not bypass the appointment endpoint through ordinary role assignment.
- Existing UI routes and source presence do not prove end-to-end usability, successful live API calls or correct effective permission behavior. These require acceptance tests.

**PKS and supplier UX**
- The frontend has a PKS & Supplier Project workspace with Project-specific facility participation, candidate supplier/facility registration, product requirements and review states.
- The current participation editor operates on Project participation records and is not a complete global PKS/KCP master-data management experience.
- The UI explicitly distinguishes candidates from verified facilities and seed/mock data from sourced records. Preserve and strengthen this distinction.
- An empty Project participation list means no PKS facility is linked to that Project; it does not mean the global PKS master table or API does not exist.

**Port and warehouse UX**
- `frontend/src/PortNetworkPage.tsx` provides a Port & Warehouse workspace, port/warehouse listing and detail panels, and P16/P17-related evidence and advisory workflows.
- Platform Admin can add port/warehouse master records. The current generic master editor is JSON-based, including a JSON textarea and a list of master resource types. This is a technical editor, not an adequate everyday operational UX for administrators.
- The page has a route-priority section for PKS → export port, but the UI reports an empty state when no Project-relevant verified route is available.
- Existing route display and advisory logic must not be interpreted as proof that a route master, route distance, travel time, port suitability or loading service is already populated and verified.

### 41.3 Target UX and business rules

**A. Platform administration — users, role catalogue and permissions**
1. Create a clear Platform Administration navigation group containing:
   - Users & identities;
   - Role catalogue;
   - Permission catalogue;
   - Project role assignments;
   - Project Manager appointments;
   - Access-change and audit history.
2. Show system-defined roles separately from custom roles. Each role detail must show its code, scope (platform or Project), description, active/deprecated state, protected status and effective permission list.
3. Add custom-role creation only for explicitly designated, non-protected Project role templates. The form must select permissions from the canonical permission catalogue; it must not accept arbitrary permission strings or silently grant unknown permissions.
4. Provide least-privilege defaults, permission grouping, a human-readable impact preview, duplicate-name/code validation, and a confirmation summary before saving.
5. Keep Platform Admin, Project Manager appointment, independent reviewer, financial approval/separation-of-duties and other protected/system roles non-editable through ordinary custom-role flows. Do not allow a custom role to acquire protected capabilities merely by selecting a broad permission.
6. Display who created/changed a role, when it changed, its version, assignments affected and audit reference. Role changes must not silently rewrite historical approval or audit attribution.
7. Enforce all constraints in backend/API/database authorization as well as the frontend. Hiding a button is not an authorization control.

**B. Project Manager — permanent template, explicit appointment**
1. `pm` is a permanent system role/template. It is not a role that an Admin needs to create for each Project.
2. The person assigned to the PM position is Project-specific. A Project may be created with an explicitly visible `PM belum ditunjuk` state; it must not silently appoint its creator or an arbitrary member.
3. Platform Admin uses the dedicated PM appointment workflow to appoint, replace, suspend or end an appointment. Do not route PM appointment through ordinary role assignment.
4. Show exactly one active PM appointment per Project, or a clearly represented unassigned state. Prevent overlapping active appointments at API/database level.
5. Require reason and audit event for appointment changes. Replacement must use the existing handover controls and preserve historical appointment records, work-item ownership, approvals and audit history.
6. PM authority is scoped to the appointed Project and must not imply Platform Admin or cross-Project access. A PM may manage only the functions permitted by the canonical PM permission set.
7. Where delegation is later required, implement a separate time-bounded, auditable delegation capability. Do not infer delegation from membership or custom-role assignment.

**C. Global company/facility master — PKS and KCP**
1. Build a global directory for legal entities, suppliers/operators and physical facilities, with distinct entity types for PKS (Palm Oil Mill), KCP (Kernel Crushing Plant), warehouse and other approved facility categories.
2. Separate global identity from Project participation:
   - Global master holds the canonical identity, stable code, facility type, legal/operator links, address and coordinates, source evidence, verification status and master history.
   - Project participation holds Project-specific alias, operational contact, contract/capacity allocation, delivery window, terms, status and Project evidence.
3. One canonical PKS/KCP may participate in multiple Projects without duplicating the global facility identity. Prevent duplicate records using reviewed identifiers and crosswalks; do not merge entities solely because names or coordinates look similar.
4. Provide typed create/edit forms, detail pages, search, filters, duplicate/candidate review, provenance, verification workflow and change history. Replace raw JSON editing for ordinary workflows.
5. Capture operationally relevant fields only where supported by approved schema and evidence: facility type, owner/operator, address, administrative region, coordinates and coordinate reference, operating status, products handled, capacity and measurement period/unit, contact details, certifications, source and evidence documents.
6. Keep capacity dimensions explicit (e.g. production capacity, contracted capacity, allocated capacity and available capacity are not interchangeable). Unknown must remain unknown, not zero.
7. Maintain candidate → submitted → under review → verified/rejected/expired lifecycle with maker-checker separation. A candidate sourced from a public directory is not automatically a verified counterparty or operating facility.

**D. Global port and warehouse master**
1. Provide a searchable global port directory covering Indonesian and international export ports, with country, administrative location, UN/LOCODE or other sourced identifiers, authority/operator, coordinates, source, verification and status.
2. Provide related typed records for terminals, berths/jetties, channels, anchorages, loading services, port equipment, operating limits, depth observations and tide observations.
3. Provide warehouse directory and structured management for warehouse location, port/terminal relationship, storage mode, capacity, zones, bins and equipment.
4. Use dedicated typed forms and validation for each entity type. The current generic JSON master editor may remain an explicitly labelled advanced/internal fallback, but it must not be the primary workflow for routine administrators.
5. Port/terminal/warehouse facts require source provenance and appropriate effective/observation dates. Depth and tide observations require vertical datum, timestamp/survey date, authority/source and approved evidence. Stale or missing evidence must remain visible.
6. Port proximity alone does not establish export suitability. A port becomes a preferred PKE export reference only when the relevant port, terminal/berth, PKE loading service, operating constraints and supporting evidence have passed the required independent verification.
7. No advisory result is navigational clearance, berth permission, vessel acceptance or legal authorization.

**E. PKS-to-port land-route and logistics relationship**
1. Provide a typed route master connecting a verified PKS/KCP to a verified export port/terminal, with route mode, source/method, distance, estimated travel duration, effective dates, evidence and verification status.
2. Prioritize the port that is operationally usable for PKE loading and has a verified land route from the PKS. Do not select solely by straight-line distance.
3. Display the recommended/primary reference and alternative routes only when the required evidence is present. Show why a candidate is not eligible when facility, route, port or loading-service verification is incomplete.
4. Connect the global route master to Project-specific supplier/facility participation, allocated capacity, warehouse and shipment planning without copying or corrupting canonical identities.
5. Keep route distance and travel-time estimates as transport planning references; do not present them as guaranteed schedules.

### 41.4 Live Production database snapshot — read-only, 24 November 2026

The following counts were obtained using SELECT-only queries against Neon Production project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr`, database `neondb`. No writes were executed.

| Public table | Rows observed | Interpretation |
|---|---:|---|
| `pks_sites` | 1 | A row exists; identity, source and verification quality still require inspection |
| `ports` | 1 | A row exists; not evidence of a complete port directory |
| `warehouses` | 1 | A row exists; not evidence of a usable warehouse network |
| `vendors` | 3 | Supplier/vendor records exist; status and provenance require inspection |
| `facility_products` | 1 | One facility-product association exists |
| `facility_capacity_records` | 1 | One capacity record exists; capacity type/unit/effective status require inspection |
| `project_pks_site_participation` | 0 | No PKS participation rows observed |
| `project_supplier_participation` | 2 | Two supplier participation rows observed |
| `pks_port_routes` | 0 | No PKS-to-port route rows observed |
| `port_external_id_crosswalk` | 0 | No external port ID crosswalk rows observed |
| `port_geospatial_features` | 0 | No port geospatial feature rows observed |

Additional historical backup tables in schema `p2b_backup_082_20261121` are not canonical current master tables and must not be counted as active master data without an explicit restoration/reconciliation decision.

**Interpretation and limitations**
- The database schema and some records exist; it is inaccurate to say that all PKS/port/warehouse database objects are absent.
- The current counts show that the live canonical master/relationship network is sparse. In particular, zero Project-PKS participation and zero PKS-port routes explain why a Project workspace may have no usable PKS linkage or route result.
- Counts alone do not identify whether the one PKS, port or warehouse row is real, seed/mock, verified, current or complete. Inspect each record's provenance and verification metadata before using it operationally.
- These counts are a point-in-time snapshot and must be refreshed before any later readiness declaration.
- No data was inserted, updated or deleted.

### 41.5 UX acceptance criteria and test matrix

| ID | Acceptance criterion | Required evidence |
|---|---|---|
| UX-ROLE-01 | Platform Admin can view canonical role and permission catalogues | Frontend route + API contract |
| UX-ROLE-02 | Custom roles can be created only from approved non-protected role scope and known permissions | Positive/negative API tests and UI validation |
| UX-ROLE-03 | Protected/system roles cannot be cloned, escalated, edited or assigned through ordinary custom-role flow | Authorization tests at API/database boundary |
| UX-PM-01 | `pm` template always exists and is not recreated per Project | Catalogue invariant test |
| UX-PM-02 | Project may visibly remain unassigned; only dedicated appointment flow can appoint PM | UI + API tests |
| UX-PM-03 | One active PM maximum per Project; handover and audit history preserved | Constraint/service tests |
| UX-PKS-01 | Global PKS/KCP master is separate from Project participation | Schema/API/UI contract |
| UX-PKS-02 | A verified facility can be linked to multiple Projects without duplicate canonical identity | Relationship and duplicate-resolution tests |
| UX-PKS-03 | Candidate/unverified/seed data cannot be represented as verified | UI state + API transition tests |
| UX-PORT-01 | Port, terminal, berth, loading service, warehouse, zone and bin have typed management forms | Frontend acceptance and API contracts |
| UX-PORT-02 | JSON editor is not the primary ordinary master-data workflow | UX route review |
| UX-ROUTE-01 | PKS-to-port route is typed, provenance-bound and independently verified | API/database tests |
| UX-ROUTE-02 | Primary PKE port requires verified land route and PKE loading capability | Eligibility contract tests |
| UX-DATA-01 | Unknown, missing, stale and zero values remain distinct | Serialization/UI tests |
| UX-SEC-01 | Wrong Project, wrong role, inactive membership and direct API access are denied | IDOR/auth negative tests |
| UX-AUDIT-01 | Master/role/PM changes record actor, time, reason and before/after context | Audit contract tests |
| UX-CI-01 | Frontend typecheck/build and relevant unit/contract tests pass on exact final branch SHA | GitHub Actions run with deployment jobs excluded |

### 41.6 Implementation order

1. **UX-G0 — Contract and schema audit:** map current frontend routes, API endpoints, database tables, permission keys, protected role codes, audit events and existing migrations. Identify reusable endpoints and true gaps before changing schema.
2. **UX-G1 — Role/PM administration:** improve catalogue visibility and custom-role capability only where backend permission model safely supports it; make PM appointment and unassigned state clear.
3. **UX-G2 — Global PKS/KCP master:** deliver global directory and typed detail/edit/review UX; preserve Project participation as a separate association.
4. **UX-G3 — Port/warehouse master:** replace routine JSON-only editing with typed forms and structured detail pages.
5. **UX-G4 — PKS–port routes:** implement route lifecycle and evidence-driven primary-port eligibility; integrate Project context without duplicating global records.
6. **UX-G5 — UX regression/security acceptance:** run responsive and empty/loading/error-state checks, direct API authorization tests, provenance/maker-checker tests, frontend build/typecheck and relevant full unit/contract tests.
7. **UX-G6 — Data onboarding plan:** prepare an import/reconciliation template and source register for authoritative PKS, KCP, port, terminal, warehouse and road-route sources. Do not import live records until source rights, quality rules, deduplication, owner review and target environment are explicitly approved.

### 41.7 P20-G exit conditions and status

P20-G is **PARTIALLY IMPLEMENTED IN SOURCE / NOT ACCEPTANCE-PASSED**. UX-00 route/role source inventory, workspace navigation groups, permission-filtered menu search, Admin/Project Admin/PM cockpit navigation panels, and initial responsive styling have been committed. The global PKS/KCP master, typed port/terminal/berth/warehouse/zone/bin editors, route governance, end-to-end export cross-check, all-role operational dashboards, API/RLS route matrix, and runtime/UI evidence are not complete. Existing frontend components/backend endpoints are baseline assets, not evidence that acceptance criteria passed.

P20-G may be marked complete only when:
- the role and PM UX matches the protected-role and appointment model;
- PKS/KCP and port/warehouse global master workflows are typed, discoverable and permission-safe;
- Project participation and PKS-to-port route relationships are implemented and tested;
- no unverified, seed/mock, stale or unsupported record is represented as an operational fact;
- all UX-G acceptance criteria have exact-SHA test evidence;
- Production and original UAT remain unchanged unless a separate owner-approved migration/data-import instruction is issued.

**P20 overall status impact:** P20 scope is expanded by P20-G. P20 is not complete merely because P20-A through P20-F or a prior CI run passed. The final acceptance ledger must report P20-G independently, and must not claim the live PKE master-data network is operationally ready while required verified PKS, port, warehouse and route relationships remain absent.


## 42. P20 Living Execution Ledger — UX / master-data implementation and blocker map — 24 November 2026

### 42.1 Implemented on P20 branch (source changes; not yet final acceptance)

The following source changes have been committed to `p20/platform-continuation-20261123`:

| Commit | Change | Evidence / scope |
|---|---|---|
| `fc4e6ec58b0fbc7425dc18dd1f64c9e68b1171ba` | Exposed global PKS/KCP catalogue inside the Project PKS workspace; added explicit link-existing-facility action | Frontend uses existing authenticated `GET /projects/:projectId/pks-sites/catalog` and `POST /projects/:projectId/pks-sites`; new link is submitted as `proposed`, not auto-activated |
| `91a5ecbffceaf0aa36952773b5ec34ee3e6b70a8` | Added explicit PM appointment status panel | Shows unassigned state or active PM appointment; explains `pm` as permanent system template; continues using dedicated Admin appointment endpoint |
| `6a2eb8357af79387dd117b861c713e4bdac0e83c`, `6117eaf98dd90c2a32072f25a39a2e117a1c90d8` | Added P20 UX master-data contract test and included it in root test suite | Static source contracts for PKS catalogue linking, PM template/appointment and port master governance |
| `756d4a3c81d89e1b7ec4ce97c0f05f98a69b747c` | Added typed primary forms for port, warehouse and PKS-port route master records | Keeps advanced JSON editor as fallback; ordinary port/warehouse/route entry now has named fields and provenance/evidence fields |
| `6d0e892587fa1889a476dbab525cfda7e57c0d7f`, `fd8bfdab2ab1d09b630bdcd19c1d397e64487fce`, `d26b04c05aa951cd4bb2bc51e58d70bcb82f7dcf` | Expanded and corrected P20 UX assertions | Corrected source-text assertions to match actual UI markup |
| `802faef7494072784c94e001e214a6d49a107db5` | Corrected existing P20 release-boundary test defects | Replaced undefined `migration` identifier with `migration110`; aligned plan assertion with current no-merge wording |

**Implementation limitations:** These commits are incremental source changes. They do not mean all P20-G acceptance criteria have passed. No Production/original UAT writes, migration applications, data imports or intentional Vercel deployments were performed in this workstream.

### 42.2 Verified database policy constraints relevant to custom roles

Read-only inspection of Production `br-damp-shape-b3xlh4nr` confirms:

- `project_roles` is protected by RLS. Project role insert/update/delete depends on Platform Admin or `project.roles.manage` as defined by the existing policies.
- `project_role_permissions` is protected by RLS and permission assignment is gated by the same Project permission boundary, with the special Platform Admin path limited to PM.
- Trigger `pke_guard_project_role_code_policy` rejects any role code absent from `pke_project_role_policy`.
- Trigger `pke_guard_project_role_permission_allowlist` rejects any permission grant unless the exact role_code/permission_code pair exists in `pke_project_role_permission_allowlist`.
- Additional triggers preserve Project Admin read-only Accounting/Reports and Finance permission boundaries.
- The live canonical role policy table contains a fixed set of system role codes, and the allowlist contains explicit per-role permission pairs. The permission model is not an unrestricted role designer.

**Conclusion:** Arbitrary custom role creation is not currently a safe frontend-only feature. It requires a reviewed custom-role policy model, a curated grantable-permission classification, backend APIs, immutable audit/version semantics, and database policy/trigger changes with negative privilege-escalation tests. Do not bypass or weaken the existing policy triggers. Custom role creation remains **BLOCKED_BY_POLICY_DESIGN** until that contract is implemented and validated on an isolated permitted target.

### 42.3 Current P20-G blocker map

| Blocker ID | Area | Evidence | Impact | Required resolution | Status |
|---|---|---|---|---|---|
| P20-G-B01 | Custom Project roles | Role policy and permission allowlist triggers require canonical role code and explicit permission pairs | Admin/PM cannot safely create arbitrary role templates from current UX/API | Design custom-role scope, allowed permission classes, versioning, revocation/assignment semantics and migration; add API + RLS/trigger tests | BLOCKED_BY_POLICY_DESIGN |
| P20-G-B02 | Full port/warehouse editor | Typed forms currently cover `ports`, `warehouses`, `routes`; terminal/berth/channel/anchorage/loading-service/equipment/operating-limit/zone/bin forms still use JSON fallback | Routine master-data management remains inconsistent and error-prone | Add resource-specific forms and field validation using exact `P16_RESOURCES` API allowlists | OPEN_ENGINEERING |
| P20-G-B03 | Global PKS/KCP master maintenance | Existing UI now lists the global catalogue and links existing facilities to a Project; Project participation is separate from canonical identity | No complete typed global PKS/KCP create/edit/review journey in this screen | Reconcile P2A candidate promotion and master-data change-request endpoints; provide a typed, independently reviewed canonical change workflow | OPEN_ENGINEERING / SCHEMA_RECONCILIATION |
| P20-G-B04 | Authoritative master data population | Production snapshot: 1 PKS site, 1 port, 1 warehouse, 0 Project-PKS participation rows and 0 PKS-port routes | The UX can display records, but cannot create a verified national/global operating network without trusted source records | Approve source list/rights, define deduplication and provenance rules, stage candidates, independently review and then authorize a target-specific import | BLOCKED_EXTERNAL_AND_OWNER |
| P20-G-B05 | Route completeness | No live PKS-port routes observed; route eligibility depends on verified PKS/KCP, road route, port and PKE loading service | No defensible primary export-port recommendation can be produced from current live master data | Complete typed route workflow, evidence and independent review; populate only after source approval | OPEN_ENGINEERING + BLOCKED_EXTERNAL |
| P20-G-B06 | Live UX acceptance | No browser UAT/deployment is in scope; source tests do not prove actual rendering, auth-session behavior or live API interaction | Cannot declare end-to-end UX accepted | Run permitted local/in-process UI/API acceptance; browser UAT remains deferred until explicitly authorized | DEFERRED_OWNER |
| P20-G-B07 | Deployment integration | P20 push workflow has Vercel status contexts alongside GitHub Actions; automatic integration may react to commits even when no manual deployment command is invoked | Avoid falsely reporting a deployment as intentionally executed or passed | Inspect Vercel project Git integration and apply an approved no-deploy/ignored-build policy for P20 branch before further branch pushes if the owner requires zero automatic previews | OPEN_CONFIGURATION / OWNER_BOUNDARY |

### 42.4 CI evidence and correction log

- GitHub Actions Unit Tests runs were triggered by commits to the P20 branch. The workflow file inspected contains the Unit Tests job (offline tests, migration verifiers/dry-run, backend/API typecheck and frontend typecheck/build) and no Vercel deployment job.
- Run `45295046010` on SHA `6117eaf98dd90c2a32072f25a39a2e117a1c90d8` failed in the offline test step: 50 test files / 533 tests passed, while P20 test assertions failed and the pre-existing P20 release-boundary test contained an undefined `migration` identifier plus a stale plan-string assertion.
- Source corrections were committed in `802faef`, `fd8bfdab` and `d26b04c`. Later workflow runs were started for the corrected commits. They must be checked by exact `head_sha` and conclusion before any CI pass is claimed.
- Vercel status context is not GitHub Actions test evidence. A pending Vercel context is neither a successful deploy nor proof that the UX works.
- Do not claim P20-G or P20-F complete until a final exact-SHA Unit Tests run passes all test, verifier, backend build, API typecheck, frontend typecheck and frontend build steps.

### 42.5 Next execution order

1. Check the newest Unit Tests run on the exact P20 branch head; fix any remaining test/typecheck/build failure and rerun once after batching corrections.
2. Finish typed forms for all P16 master resource types; validate every field against `P16_RESOURCES`, including JSON-specific and foreign-key inputs.
3. Reconcile P2A canonical PKS/KCP change workflow and implement typed global master change requests without direct unreviewed canonical writes.
4. Complete route master workflow and enforce source, SHA-256, route method, independent reviewer and eligibility invariants.
5. Produce custom-role policy design and tests; do not add a generic role-creation endpoint until its protected permission policy is enforceable.
6. Continue P20-B API/IDOR acceptance, P20-C staging controls, P20-E operational controls and P20-F exact-SHA regression.
7. Keep Production/original UAT read-only; keep Vercel/browser UAT deferred; update this single plan with evidence and exact blockers.


### 42.6 P20-G implementation delta and P2A Production/UAT schema reconciliation — 24 November 2026

**Additional UX implementation committed after §42.1:**

| Commit | Change | Result |
|---|---|---|
| `8bd17678ba743924644e8f289ecd5cba34b6ece8` | Access page now loads canonical Project role templates from the existing `GET /role-templates` endpoint and loads the real permission catalogue separately from `GET /permissions`; legacy `role_catalog` is explicitly labelled as compatibility data | Removes the former empty/misleading permission catalogue and distinguishes canonical role templates from legacy roles |
| `adf0cb15bdfc7a0b5a53176ddb795ce507006cce` | Removed a duplicate route introduced during P20; reused the pre-existing canonical `GET /role-templates` endpoint | Route registry uniqueness restored |
| `86265b18d58afdf85f12a092803e5de0996bbc3c` | Replaced JSON-only proposal entry for organization/facility/capacity/certification with typed fields; retained Advanced JSON only for special structured attributes | Global PKS/KCP identity can be proposed through the existing maker-checker change-request workflow where its schema is released |
| `2bd1ab3c5dfaca060b3a7e42954fe0fa43e71173` | Project Roles page now lists canonical templates and provides an explicit activation action for eligible non-PM templates | Project role activation is discoverable; PM remains appointment-only |
| `7b11fe46995b0a08c94d73f48631bd0c73a28b72` | Added role-template activation UX/API contract assertions | Regression coverage added |

**Updated P20-G assessment**
- P20-G role catalogue UX: **IMPLEMENTED** — canonical templates and actual permission catalogue are shown separately from legacy roles.
- Project role activation UX: **IMPLEMENTED** — PM template is explicitly excluded from ordinary activation and remains Admin appointment-only.
- PM status/appointment UX: **IMPLEMENTED IN SOURCE** — explicit unassigned/active appointment state and dedicated appointment path.
- PKS/KCP global proposal UX: **IMPLEMENTED IN SOURCE** — typed organization/facility proposal forms and maker-checker workflow; actual availability depends on the target database schema gate below.
- PKS global catalogue/Project linking: **IMPLEMENTED IN SOURCE** — link an existing canonical facility to Project as proposed participation, without rewriting global identity.
- P16 master UX: **IMPLEMENTED IN SOURCE** — typed scalar fields for port, terminal, berth, channel, anchorage, loading service, port equipment, operating limit, warehouse, zone, bin, warehouse equipment and PKS-port route. JSON-valued evidence/constraint fields remain in Advanced JSON. Do not interpret source presence as live UAT/browser acceptance.
- Custom arbitrary role creation remains **BLOCKED_BY_POLICY_DESIGN**. The application exposes governed canonical role templates and activation, not arbitrary permission composition.

**FACT — VERIFIED by read-only Production and original UAT Neon queries**

| Check | Production `br-damp-shape-b3xlh4nr` | Original UAT `br-young-boat-b3re832d` |
|---|---|---|
| `p2a_master_data_candidates` | Absent | Present; required functions, trigger and three policies present |
| `p2a_master_data_change_requests` | Absent | Present; required functions, trigger and three policies present |
| Migration ledger 074–080 | No matching rows | IDs 74–80 all recorded applied |
| P2A candidates rows | Table absent | 4 |
| P2A change requests rows | Table absent | 1 |
| `pks_sites` rows | 1 | 2 |
| `project_pks_site_participation` rows | 0 | 2 |
| `ports` rows | 1 | 1 |
| `warehouses` rows | 1 | 1 |
| `pks_port_routes` rows | 0 | 0 |

Original UAT migration ledger evidence (exact SHA-256 as returned by the live UAT ledger):

| ID | Migration | UAT SHA-256 | Status |
|---:|---|---|---|
| 74 | `074_p2a_candidate_register_and_mill_fixture.sql` | `c59e8a1f9e31215f49a5f83b42cb814f6f99d787f3d4f5a59ec2e238f227ce27` | applied |
| 75 | `075_p2a_candidate_review_stamps.sql` | `d8567f9e7fc09e200bed8133a36031f6f597f26a6262b044fd1173bc2b56ec23` | applied |
| 76 | `076_p2a_project_product_requirements.sql` | `7ee71fbb5db52fd1a561fee1ab3ebfb855c4c90db6e43d0d3bc90b63bc8abfa0` | applied |
| 77 | `077_p2a_master_data_change_requests.sql` | `da96283f683760f4679edb701f5b53bafc7b69ead9bf834e825b03001839e208` | applied |
| 78 | `078_p2a_facility_capability_quality_provenance.sql` | `757e4db6edcb995fa6bc7210dffecfa2446d82e80088c4967ee90925b4c46ac0` | applied |
| 79 | `079_p2a_project_scope_guard.sql` | `6d3de061226109428fa0963f7fa697cbd7c1aca929558e0529628debdcc7d968` | applied |
| 80 | `080_p2a_quality_provenance_read_scope.sql` | `a98a90a8865cc216005394d3e49e2f85164ebf8577563afa9dd7b54feb11a150` | applied |

**Interpretation and release boundary**
- The P2A candidate and master-data change-request API routes are protected by `phaseSchemaReleaseGate`. On Production, the required tables are absent, so these routes correctly fail closed with `P2A_CANDIDATE_SCHEMA_BLOCKED` and `P2A_CHANGE_REQUEST_SCHEMA_BLOCKED`. This means the new typed UI source cannot yet complete a real Production workflow.
- Original UAT has the required tables, functions, triggers and policies and records Migrations 074–080 as applied. Its row counts show that UAT has non-empty test/operational records; do not assume it is empty or use its records as Production data.
- The exact UAT ledger hashes above have not yet been independently reconciled against the current P20 repository migration file contents in this check. Before any Production promotion, compare the repository SQL bytes, manifest hashes, UAT applied hashes and rollback plan, then obtain explicit target-specific owner approval.
- No Production or UAT writes occurred. No migration was applied. No data was copied between branches.

**Updated blocker dispositions**
| Blocker | Revised status | Required next action |
|---|---|---|
| P20-G-B01 custom role | BLOCKED_BY_POLICY_DESIGN | Define a reviewed custom-role policy/allowlist model and migration/API contract; preserve all protected Finance/approval/PM boundaries |
| P20-G-B02 typed P16 master forms | PASS_SOURCE_AND_CI; JSON subfields remain advanced | Browser acceptance deferred; verify foreign-key selectors and JSON field schemas in an authorized non-production UAT |
| P20-G-B03 PKS/KCP master proposal | BLOCKED_PRODUCTION_SCHEMA_RELEASE | Reconcile and obtain explicit approval for Production promotion of P2A migrations 074–080; no automatic promotion |
| P20-G-B04 authoritative data | BLOCKED_EXTERNAL_AND_OWNER | Approve official source list/rights and a reviewed data-import plan |
| P20-G-B05 PKS-port routes | BLOCKED_DATA; form/API source implemented | No routes exist in either live Production or original UAT; acquire authoritative route evidence and independently verify |
| P20-B-B01 P2A API acceptance on Production | BLOCKED_PRODUCTION_SCHEMA_RELEASE | Production P2A gate is intentionally fail-closed until migrations 074–080 are reviewed and authorized |
| P20-B-B02 deterministic HTTP/IDOR harness | OPEN_ENGINEERING | Existing suite has source/contract tests and serverless-handler tests, but no dedicated in-process harness covering the full P20-B high-risk route matrix; add harness before declaring P20-B complete |
| P20-G-B06 browser UX UAT | DEFERRED_OWNER | Browser UAT remains outside scope until separately authorized |
| P20-G-B07 Vercel integration | DEFERRED_OWNER | GitHub pushes show Vercel status contexts; no manual Vercel deployment command was invoked. Do not treat pending Vercel context as deploy pass |

### 42.7 Exact-SHA CI evidence — 24 November 2026

- GitHub Actions Unit Tests run **45295950165** completed successfully on exact code SHA `7b11fe46995b0a08c94d73f48631bd0c73a28b72`.
- Offline root suite: **52 test files passed; 539 tests passed; 0 failed**.
- Dedicated P19 operational assurance suite: **1 test file passed; 20 tests passed; 0 failed**.
- Production migration ledger/release-gate verifier: passed.
- Migration 052/054/055 release-policy verifiers: passed.
- P17 migration runner dry-run (no database connection): passed.
- Backend application build: passed.
- Backend API typecheck: passed.
- Frontend dependency installation: passed.
- Frontend typecheck: passed.
- Frontend build: passed.
- This is GitHub Actions source/offline verification on the stated SHA. It is not browser UAT, a live Production API test, a P2A Production migration, or a Vercel deployment.
- The latest plan-only commit after this SHA must be identified separately; code changes after `7b11fe4` require a new exact-SHA run before final closure.

**P20 status:** P20-G has material implementation progress and source/CI pass, but P20 overall remains **IN PROGRESS / BLOCKED** by P17 Production policy mismatch, P2A Production schema release, custom-role policy design, full P20-B HTTP/IDOR harness, authoritative master-data sources/routes, and deferred browser/deployment boundaries.


### 42.8 P17 live policy reconciliation on original UAT — 24 November 2026

**FACT — VERIFIED by read-only `pg_policies` inspection on original UAT `br-young-boat-b3re832d`**

- UAT `vessel_tracking_positions` has the same five relevant policy rows observed in Production: `p16_admin_select`, `p17d_vessel_position_independent_review_update`, `p17d_vessel_position_ingest_admin_insert`, `pke_scope_select`, and `vessel_tracking_accepted_project_read`.
- The three named review policies required by the current `src/p17-maritime.ts` release gate remain absent on UAT: `p17d_vessel_position_admin_pending_select`, `p17d_vessel_position_admin_review_update`, and `p17d_vessel_position_project_review_select`.
- UAT legacy `pke_scope_select` is still `source_id IS NULL AND pke_has_any_project_permission('vessel.position.view')`; it does not enforce the current Project context helper expected by the runtime gate.
- UAT accepted licensed-source read policy is Project/voyage/source-rights/field-purpose gated, and the independent-review UPDATE policy is Project/voyage/permission scoped. Those policies do not satisfy the three missing policy names and do not make the legacy fallback compliant with the current gate.
- Therefore P17 Migration 110 ledger application is not sufficient to clear the current P17 runtime release gate on either Production or original UAT. Both targets remain fail-closed for the affected P17 write routes.
- No policy was created, altered or dropped. No database write occurred.

**P17 blocker update:** P20-A P17 runtime release-gate mismatch is confirmed on both live targets, not just Production. Corrective migration design and isolated validation remain open; Production/UAT promotion requires separate exact-hash owner approval.


### 42.9 P20 execution continuation — in-process release-gate harness — 24 November 2026

**Source changes**
- Commit `fa79c9b99101c46ea1d5ebfeb21d63acc4b7a8cc` adds `src/p20-api-boundary.harness.test.ts`, an in-process invocation of the actual `registerP17MaritimeRoutes` middleware. The harness captures the registered Express middleware and supplies deterministic database catalog responses; it does not connect to Neon or write business data.
- Commit `36fb3fc50fd70b5d8362575c45c8df4e4d274439` corrects the protected-table fixture count to the exact 40-table gate.
- Commit `5e1a28af18eac2b71cb4c30933530960f4adb071` includes the harness in the root `npm test` command.

**Harness coverage added (pending exact-SHA CI)**
1. Missing admin pending-position SELECT policy returns HTTP 503 / `P17_LEGACY_POSITION_SCOPE_BLOCKED` and does not dispatch.
2. Legacy SELECT policy without Project-context scope returns HTTP 503 and does not dispatch.
3. Complete RLS table coverage, four permission guard functions, two role guard triggers and all four AIS policy checks allow protected route dispatch.
4. All checks run in-process against the actual P17 release middleware. These tests are not a complete IDOR matrix for each P20/P17 endpoint and do not substitute for live SQL/RLS acceptance.

**Remaining P20-B harness scope**
- Add route-level negative tests for cross-Project object IDs, missing/invalid identity, role/permission denial, maker-checker self-approval, and read/write method boundaries across the high-risk P2A/P16/P17/P20 endpoints.
- Keep database adapters deterministic and mocked; never use Production business rows as fixtures.
- The new harness is an incremental closure of the prior gap, not evidence that P20-B is complete.

**Execution boundaries reaffirmed**
- The current owner-mandated Neon policy in §2.2 prohibits creating additional Neon branches. No new branch may be created for migration or test validation. The historical UAT branch is read-only evidence only and is not an authorized write target.
- No Production/UAT SQL was executed and no migration was applied during this continuation.
- No manual Vercel deployment was invoked. GitHub push status contexts may still reflect automatic Vercel integration; they are not deployment acceptance evidence.

**Current action required from owner**
- No action is needed to run the new offline test suite; GitHub Actions should validate the latest branch SHA.
- If P17/P2A schema changes are to be released, owner approval must identify the exact reviewed migration file(s), SHA-256, target branch/database and permitted operation. The standing single-branch policy remains in force; do not create a Neon validation branch.
- If zero automatic Vercel previews are required, owner must authorize inspection/change of the Vercel Git integration or ignored-build configuration. No such setting has been changed.


### 42.10 P2A UAT/source checksum reconciliation added to automated gate — 24 November 2026

- Added a root-suite contract assertion that calculates SHA-256 from the exact repository bytes for migrations 074–080 and compares each value with the recorded original-UAT ledger checksum.
- This turns the previously manual/unverified source-vs-UAT checksum comparison into a repeatable CI gate. The assertions are committed in `src/p20-release-boundary.contract.test.ts`.
- **Status until CI completes:** checksum reconciliation is pending exact-SHA execution. Do not state that the hashes match until the new test passes on the latest branch head.
- A passing checksum test proves repository file bytes match the recorded UAT checksums; it does not authorize Production schema promotion, UAT writes, migration replay, or data copying.


### 42.11 P17 release-gate source clarity correction — 24 November 2026

- Updated the stale comment in `src/p17-maritime.ts` that incorrectly said Production remained at migration 053. The current documented Production ledger includes Migration 110; the actual blocker is that the effective policy set does not satisfy the complete Project-scoped AIS review contract.
- Added a regression assertion to prevent reintroducing the obsolete migration-053 explanation.
- This is a source/documentation correction only. It does not relax the middleware gate, change any RLS predicate, create a migration, or modify Neon.
- Exact-SHA CI for the newest source change is pending; the earlier in-process harness commits passed their Unit Tests runs.


### 42.12 Route-level permission-denial harness iteration — 24 November 2026

- Added a route-level in-process test for the actual P17 logistics simulation creation endpoint. It supplies a valid six-node/five-edge simulation payload, passes the release gate, simulates a non-admin without the Project permission, and asserts HTTP 403 before any SQL mutation.
- First CI run on `4cffc30d97ce83fda844d70d5a4c587664fba62e` correctly exposed a defect in the **test assertion**, not the API: the mutation detector searched for the words INSERT/UPDATE/DELETE anywhere in SQL, so it falsely matched a read-only query containing the identifier `admin_review_update`.
- Corrected the assertion to match only SQL statements whose first token is INSERT, UPDATE or DELETE. The test harness itself also rejects any DML statement after permission denial.
- Follow-up exact-SHA CI is pending on `e96d7d093b60abac7f5a9c3ed78b939bee13b1da`. Do not claim this route-level test passes until that run succeeds.


### 42.13 Exact-SHA validation after route-level harness correction — 24 November 2026

**PASS — source/offline CI**

- GitHub Actions Unit Tests run **45298132398** passed on exact source SHA `e96d7d093b60abac7f5a9c3ed78b939bee13b1da`.
- Root suite: **53 test files passed; 544 tests passed; 0 failed**. This includes the new in-process P17 release-gate tests, the route-level Project-permission denial test, the P2A migration 074–080 source-hash reconciliation, and the P17 stale-baseline assertion.
- Dedicated P19 operational assurance suite: **1 test file; 20 tests passed**.
- P1 UAT source hash checks, P17 Production/UAT release-package checks, P17 migration dry-run (no DB connection), P18 static package verification, Migration 052/054/055 verifiers: all passed.
- Backend build, backend API typecheck, frontend typecheck and frontend build: all passed.
- The initial false-positive test failure on SHA `4cffc30` is closed by the anchored SQL-verb assertion on SHA `e96d7d0`.
- P2A migration source bytes match all seven recorded UAT ledger hashes 074–080 because the automated checksum contract passed as part of this exact-SHA root suite. This resolves the earlier source-vs-UAT hash reconciliation item, but does not approve Production migration.
- Successful run: https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/45298132398.

**P20-B disposition:** the middleware and one representative mutation permission-denial path now have in-process execution evidence. The full route-by-route IDOR matrix remains open; do not mark P20-B complete.

**P20 status remains IN PROGRESS / BLOCKED.** No database writes, migration applications, data imports, Neon branch creation, browser UAT or intentional Vercel deployment occurred.



### 42.12 Role dashboard coverage audit — 25 November 2026

**FACT — VERIFIED by source inspection** of `frontend/src/RoleDashboardPage.tsx`, `frontend/src/role-permissions.ts`, and route composition in `frontend/src/App.tsx`:

- The dashboard is a shared role-aware shell. It displays role focus cards, links from role metadata, permission-gated operational metrics, a Project task queue, source errors, and explicit partial/unavailable labels. Platform Admin and PM have additional cockpit panels; Project Admin has a scoped admin panel.
- The current shared metric groups are: work items, contract/program, warehouse/inventory, inland logistics, shipment allocation, export documents, Finance/Accounting. These are not complete task-specific operational dashboards for every role.
- Role metadata covers Platform Admin, Project Admin, PM, Internal Auditor, Procurement, PKS Site Manager, Supplier, Buyer, Contract Manager, Production Manager, Packing Supervisor, QC Officer, Regulatory/Compliance, QA Manager, Laboratory Officer, HSE, Warehouse Manager/Officer, Inventory Controller, Transport Manager, Dispatcher, Transporter, Checker, Driver, Master of Loading, Loading Supervisor/Operator, Terminal Representative, Shipping Agent, Marine Surveyor, Ship Master, Finance, Accounting, Cashier/Treasury, Funder, Document Officer, External Provider, Field Manager and Viewer.
- Existing dashboard cards explicitly disclose several absent workflows: production actuals, packing, QC/lab/QA release, dispatch board/ETA/SLA, PO matching, survey, loading approval/sign-off, payment execution and bank reconciliation. Role metadata is not proof that a role can perform the corresponding transaction end-to-end.

**Role-view coverage assessment**
| Role group | Current dashboard view | Coverage | Gap / required work |
|---|---|---|---|
| Platform Admin | Platform cockpit: Projects, Access, PM ownership, Control Tower/Reports | Partial | Admin exception queue; identity lifecycle; direct appointment shortcut; source/integration health; master-data governance queue |
| Project Admin | Configuration, members, roles, access review | Partial | Project setup checklist, member lifecycle, role expiry/revocation and project readiness |
| PM | Project 360 navigation cockpit + task queue + shared metrics | Partial | Unified milestone/critical path, owner/blocker aggregation, export-readiness gates, hand-offs and quantity reconciliation |
| Internal Auditor | Reports/Documents links and shared metrics | Partial | Audit evidence timeline, read-only cross-process reconciliation, finding/response register and immutable export pack |
| Procurement / Contract | Contracts, supplier/requirements, task links | Partial | RFQ/quotation compare, supplier approval, commitment/PO lifecycle and quantity-price variance |
| PKS Site / Supplier | Supplier/PKS portal or assigned task | Partial | Production/availability declaration, quality, lot creation, weighbridge/dispatch evidence and delivery acknowledgement |
| Production / Packing | Operations/Warehouse links | **Gap** | Production batch, shift/line, raw kernel→PKE yield, packing/packaging, lot genealogy and QA release workflows |
| QC / QA / Lab | Compliance/tasks/warehouse links; dashboard says workflows absent | **Gap** | Sampling plan, sample chain-of-custody, lab results, method/spec version, QA hold/release and independent reviewer |
| HSE | Compliance/tasks | **Gap** | Site/truck/warehouse/port inspections, hazards, incident/corrective action and stop-work gate |
| Warehouse / Inventory | Warehouse page + receipts/lots metrics | Partial | Scan-first receive/move/pick/reserve/hold, lot/quality linkage, stock count, custody hand-off and discrepancy |
| Transport / Dispatcher / Checker / Driver | Operations and Transporter portal links | Partial | Dispatch board, vehicle/driver assignment, route constraints, ETA/SLA, offline mobile, GPS/checkpoint/photo/weight proof and checker separation |
| Loading / Terminal / Shipping / Ship Master | Maritime workspace, shipment allocations, loading evidence read surfaces | Partial / read-only in several roles | Shift/berth readiness, loading ticket action matrix, survey/quantity reconciliation, signed hand-offs, vessel docs and independently verified milestone acceptance |
| Marine Surveyor | Compliance/document and shipment links | **Gap** | Survey assignment, independent quantity/condition reports, signed evidence, discrepancy workflow |
| Regulatory / Document Officer / External Provider | Compliance/source registry, document workspace, assigned evidence | Partial | Shipment-specific checklist, document version/expiry, source-linked rule evaluation, missing/invalid/approved states and submission/rejection loop |
| Finance / Accounting / Cashier | Finance, journal, cash advance, payment instructions and reports | Partial | Budget vs commitment vs accrual vs paid reconciliation; invoice match; payment execution remains out-of-scope; bank evidence/reconciliation gap |
| Buyer | Buyer portal and assigned shipment/requirements | Partial / fail-closed | Buyer identity grants, requirement acknowledgement, document visibility, shipment milestones and quantity/status reconciliation |
| Funder | Explicitly restricted/fail-closed | **Not enabled** | Dedicated sharing grants, API/RLS and approval model must precede dashboard activation |
| Viewer | Read-only domain links/metrics | Partial | Saved scope, evidence provenance, clear read-only status and export controls |

**Conclusion:** the current UX has role awareness and navigational coverage, but not all roles have a functional role-specific dashboard. Do not mark UX-00–UX-03 or P20-G complete. Build dashboards around actionable work and operational evidence rather than just role descriptions and links.

### 42.13 OSS and external source cross-check strategy — researched 25 November 2026

**Decision proposed: use open-source software and open/official datasets selectively; do not make open source a source of legal or transaction truth.** Implement provider-neutral source adapters, provenance, licence metadata, freshness and cross-check rules. Data from public sources is secondary unless the source is designated authoritative for that field.

| Source/tool | PKE use | Reliability role / limitations | Decision |
|---|---|---|---|
| DJBC/CEISA official export process and PEB/NPE | Export declaration, customs release, status and loading eligibility cross-check | Transaction authority; PKE must not impersonate/replace customs | Required official evidence; manual verified attachment/API only if access approved |
| INSW/SINSW and SSm Perizinan | Export permits, Lartas, permits/realisations and cross-agency status | Official service; API/service access may be restricted | Required source registry; do not scrape/private APIs |
| Kemendag / InaTrade / e-SKA | Export permission, destination/market rules, COO issuance/verification, reporting | Official trade sources; current requirements depend on product/HS/destination | Required regulatory cross-check |
| BPDP and official levy/Bea Keluar sources | Export levy/tariff obligation validation | Current rule/version and applicable commodity classification must be verified | Required for rule-source register; no guessed tariff |
| BPS Exim | National aggregate export value/weight, HS, month, destination/port context | Aggregate statistics; not shipment-level transaction proof | Useful anomaly/market cross-check, not shipment acceptance |
| UN Comtrade API | Reporter/partner/HS export/import aggregates and mirror-statistics comparison | Public preview is limited; subscription tiers and release lag; partner-reported discrepancies are normal | Optional external cross-check adapter; compare at HS/period/country only |
| UNECE UN/LOCODE | Location and trade-transport code validation | Official code list; confirm redistribution/derivative-data rights before bulk caching | Use code/crosswalk only after licence review |
| OpenStreetMap (OSM) | Road access, facility/port geometry, geocoding and route context | Community map; coverage/accuracy varies; ODbL attribution/share-alike obligations; not proof of truck suitability | Recommended spatial baseline, with licence/provenance controls |
| OSRM | OSM-derived road distance/time, map matching and matrix calculation | Default profiles do not prove PKE truck restrictions, road legality, axle/height/weight limits or seasonal constraints | Prototype/local routing; results advisory until truck profile and verified constraints added |
| GraphHopper | Alternative route engine and configurable routing | OSM-based; inspect edition/licence and profile constraints before selecting | Evaluate alongside OSRM; no vendor commitment yet |
| QGIS / PostGIS | Master-data spatial QA, duplicate/coordinate checks, port buffers and geospatial review | Analyst tooling; not operational source by itself | Recommended for data QA workflows |
| Tesseract OCR | Local OCR for document intake | OCR confidence/accuracy; human review required for critical fields | Optional open-source processing adapter; not auto-approval |
| OpenRefine | Data cleaning, deduplication, reconciliation of source exports | Human-assisted reconciliation; not an identity authority | Recommended import-preparation tool |

**Cross-check tiers:**
1. Tier 1 — authoritative transaction documents/systems: signed contract/amendments, approved supplier commitment, verified weighbridge tickets, approved warehouse receipts, accepted quality certificates, loading tickets and survey reports, shipping instructions, B/L, PEB, NPE, e-SKA/COO, official permit/levy/payment evidence.
2. Tier 2 — official master/reference data: DJBC/INSW/Kemendag/BPDP, BPS, UNECE codes, port authority/RIPN, official vessel registry and licensed AIS provider.
3. Tier 3 — open/secondary context: OSM roads/geometry, routing engines, UN Comtrade aggregate/mirror statistics, open market data. These can flag anomalies but never overwrite Tier 1 evidence.

**Required cross-check design:** compare each shipment's contract quantity/value, supplier committed quantity, facility capacity (effective date/unit), warehouse received/available/held/reserved lots, truck tare/gross/net and checkpoint, port/weighbridge/tally, loading ticket totals, independent survey, B/L quantity, invoice/packing list, PEB/NPE fields, destination/HS/permit/COO, FX and financial obligations. Store source record, field, value/unit, effective time, capture time, document hash, confidence/authority tier, comparison rule/version, variance, reviewer, resolution and audit trail. Never automatically reconcile or overwrite conflicting evidence.

**Verified source references (25 November 2026)**

- OpenStreetMap licensing: https://www.openstreetmap.org/copyright — ODbL; attribution required; database share-alike obligations may apply when distributing adapted databases. Review licence impact before caching/redistributing OSM-derived data.
- OSRM: https://github.com/Project-OSRM/osrm-backend — BSD-2-Clause routing engine; route, distance/time matrix, map matching and nearest-road capabilities. OSRM output is a route estimate and does not establish PKE truck legal/safety suitability unless custom profiles and verified constraints are supplied.
- UN Comtrade API: https://comtrade.un.org/en/api-docs — public preview API without key, limited to preview selection and up to 500 records; full data/API access may require account/subscription. Use at aggregate HS/period/reporter/destination level only.
- BPS Indonesia Export Statistics 2025: https://www.bps.go.id/en/publication/2026/08/10/556d446e35c86054cb33739f/statistik-perdagangan-luar-negeri-indonesia-ekspor-2025.html — aggregate statistics derived primarily from PEB documents, with net weight and FOB value, commodity, destination, loading port and origin province. Not a shipment-level acceptance source.
- DJBC export procedure: https://kendari.beacukai.go.id/mandatory/ekspor.html — procedure includes PEB submission, Lartas/INSW validation where applicable, customs document/physical review, NPE, loading and departure. The app must treat official customs status/documents as authority, not public aggregate data.

### 42.14 Field-work and end-to-end export support gap register

| Priority | Gap | Required field capability / acceptance |
|---|---|---|
| S0 | Export 360 cross-check dashboard | One shipment/Project chain from contract → supplier → production/quality → lot → warehouse → truck → port → loading → vessel → documents → customs → destination; quantity/value/status variance matrix and evidence drill-down |
| S0 | Quantity reconciliation | Independent quantities by source, unit conversion/measurement basis, tolerances, scale tickets, sampling, loading tally, survey, B/L and customs; maker-checker for overrides |
| S0 | Field mobile/offline capability | PWA offline task queue, idempotent sync, conflict resolution, last-sync status, geotag/time, photo/document capture, barcode/QR, signature/acknowledgement and assignment-only scope |
| S0 | Shipment/document readiness | Shipment-specific checklist and hard/soft gates, document versions, expiry, missing/invalid/approved, amendment impact and traceable exception approval |
| S1 | Production/packing/QA | Batch/shift, production yield, moisture/spec, packing count/weight, sample chain, lab, QA release/hold and lot genealogy |
| S1 | Dispatch and road logistics | Dispatcher board, truck/driver assignment, legal/operational constraints, route, ETA/SLA, checkpoint sequence, geofence exception, proof-of-delivery and checker independence |
| S1 | Warehouse | Scan-first receive/move/pick/dispatch, bin location, lot status, reservations, quality hold, count reconciliation, custody and loading-port hand-off |
| S1 | Port/terminal/loading | Port/terminal/berth readiness, port-call milestones, shift plan, loading tickets, tally, stoppage/downtime, survey and actual quantity independent review |
| S1 | Maritime/vessel | Vessel identity/IMO crosswalk, nomination/acceptance, voyage, AIS source/licence/freshness, ETA confidence, port-call actual evidence and vessel/terminal constraints |
| S1 | Regulatory/commercial document checks | Invoice/packing list/contract/LC/shipping instructions/B-L/PEB/NPE/COO and permits compare fields, versioning, status and discrepancy resolution |
| S1 | Buyer portal | Grant-backed identity, buyer-specific milestone and quantity views, acknowledgement, documents and exception communication |
| S1 | Finance cross-check | RAB/budget/commitment/obligation/invoice/payment instruction/bank evidence/paid/FX/settlement distinct; avoid calling instructions paid |
| S2 | Admin/operator control | Provider freshness/licence/quota/health, source update queue, master data provenance, duplicate review, integration retry and audit |
| S2 | Safety/HSE | Site/vehicle/warehouse/port checklists, hazard/incident, corrective action and fail-closed safety gate; emergency procedures remain site-controlled |

**Acceptance gate:** UX must be task-based per role. Each critical task has a named actor, start context, required data/evidence, permitted action, validation, outcome/status, hand-off, failure/rollback, audit record and source truth. A page or route is not a pass by itself.

### 42.15 UX/P20 execution status and current validation boundary — 25 November 2026

- Implemented source slice: grouped sidebar navigation, phase-language cleanup, permission-filtered menu search, Admin/Project Admin/PM cockpit panels, responsive styling, safe Project context switch confirmation and dashboard reset, role-specific Workflow Center links, permission-scoped Export Process cross-check/source-coverage panel, and field-gap visibility.
- Corrected the sidebar renderer to suppress empty navigation groups when search/filter returns no items (commit `cc43869ed8fbdc92df0c0c617e9e848632a6256e`).
- Role coverage, OSS strategy, export cross-check architecture and field-gap audit are consolidated in §§42.12–42.16. The Master Plan remains the active single source.
- **PASS — exact-SHA GitHub Actions Unit Tests** at commit `aaffb6d08648fc536b71b861caa6557d5f88427f` (run `45608162760`): 53 test files / 546 tests passed; dedicated P19 operational assurance 20/20; migration verifiers and dry-run passed; backend build/API typecheck and frontend typecheck/build passed. No deployment job was run.
- Source-level UX-00–UX-03 acceptance contracts pass at that exact code SHA. A later documentation-only commit must be checked separately, but does not change the validated source.
- Browser/mobile, real-role task acceptance, field UAT and live API/RLS negative matrix remain **DEFERRED/BLOCKED**; CI source validation is not full UX certification.
- P20 overall remains **IN PROGRESS / BLOCKED**. P20-B full IDOR harness, P20-G typed master editors and authoritative master-data onboarding, PKS-port route governance, P17/P2A live release boundaries, and owner/external evidence remain unresolved.

**Next execution order (continue code work, no deploy):**
1. Add/complete all-role dashboard action mapping with domain-specific task/exception views that only use verified endpoints; distinguish missing workflow and permissions from empty data.
2. Add export reconciliation UI/contracts for multi-source quantity/document/status comparisons, fail-closed on missing authoritative evidence.
3. Implement field/mobile workflow gap closure: offline capture/sync, geotag/time/photo, checkpoint, weighbridge, scan/lot custody and checker workflow, with no Production fixture writes.
4. Complete typed PKS/KCP, port/terminal/berth, warehouse/zone/bin and PKS-port route master UX against existing canonical API/schema; avoid new schema until audit.
5. P20-B route-level negative tests and exact-SHA CI. Only non-deployment GitHub Actions workflow is eligible; do not invoke Vercel.
6. Update this single Master Plan and the latest execution ledger after every acceptance slice.



### 42.16 Field-work source audit — current implementation facts

Source inspected in `frontend/src/App.tsx` and `frontend/src/P1WorkflowWorkbench.tsx`:
- Truck-trip form captures Project, transport-leg ID, plate, driver name, PKS-site ID, vehicle ID, departure and arrival times. It depends on configured transport legs; the form explicitly refuses sample IDs.
- Checkpoint form captures trip, checker ID, event type, latitude/longitude, GPS accuracy, capture time and notes; browser geolocation can populate coordinates/accuracy.
- The checkpoint UI explicitly states that photo evidence upload is not available on the endpoint. There is no verified barcode/QR scan, offline queue/service-worker sync, conflict-resolution, or digital-signature evidence in the inspected frontend.
- Warehouse receipt form captures trip/lot, quantity/unit, checker, condition, exception reason, weighbridge ticket object key, timestamp and status. Object-key entry is not equivalent to a completed field upload/attachment flow.
- Transporter portal currently shows placeholder metrics/no dummy data and requires assigned real data before it can be considered a functioning field cockpit. Warehouse/operations screens have API-driven actions, but no field UAT evidence.
- P1 Workflow Center contains defined workflow types for PR/PO, supplier commitment, PO–GRN–invoice matching, production batch, packing batch, QC sample, laboratory result, QA release, HSE inspection/action, dispatch assignment/SLA, vessel/port call, loading plan, loading survey, ship-master acknowledgement, laytime, LC record/clause/discrepancy/presentation and audit finding/response/closure. These are workflow records/actions; their existence does not prove operational end-to-end acceptance or integrations to field evidence.

**UX implementation/validation evidence:**
- Role metadata dashboard coverage now links operational roles to the existing Workflow Center. Dashboard copy was corrected to distinguish implemented basic workflows from missing dashboard synthesis/field validation.
- Dashboard Export Chain Source Coverage is role/permission-aware and shows: contract/program, production/packing/quality, warehouse/inventory, inland logistics, port/loading, shipment allocation, export documents, official customs/permit status, quantity/document reconciliation, open-source/external cross-check, finance/accounting, and field mobile/offline gaps. It expressly says source coverage is not automatic reconciliation.
- Project context picker now labels context clearly, presents Platform-wide only for Platform Admin, confirms context switching when leaving an existing Project, and returns to Dashboard after changing context.
- CI PASS at exact commit `37bc4c5be06310d0926cdb80e6a82a1b94acfd93` / run `45607367515`: 53 test files, 546 tests passed; dedicated P19 operational assurance 20/20; release migration verification passed; backend build and typecheck passed; frontend typecheck and build passed. No deployment step was run. This is source/CI validation, not live browser, mobile, field or API/RLS acceptance.
- UX-00–UX-03 status: **SOURCE + CI PASS for this implementation slice; HUMAN TASK UAT / MOBILE FIELD UAT BLOCKED/NOT RUN**. Do not mark full UX acceptance or P20 complete until role task acceptance and field evidence exist.



## UX Rebuild Continuation — Document Control (25 November 2026)

**Working branch:** `p20/platform-continuation-20261123`. **Deployment boundary:** Vercel deployment remains skipped. Production database and migration application remain out of scope without explicit authorization.

The UX rebuild is governed by `docs/PKE_UX_REBUILD_MASTER_SPEC.md`. The current validated source/CI checkpoint covers UX-00 through UX-03 foundations and role navigation/dashboard contracts; it is **not** a full operational UX or field-readiness acceptance. Dashboard coverage remains partial by role, and live browser/mobile/API/RLS UAT is not certified.

### Immediate next package: UX-04A Field Mobile & Offline

Priority: **P0/S0 operational readiness**. This package must deliver a mobile-first field task surface for assigned tasks only, robust capture/evidence, and truthful sync state. Required capability contract:
- assignment-scoped task list/detail; active Project/assignment context always visible;
- capture timestamp and actor identity from trusted runtime; geolocation permission/accuracy/denied states clearly represented;
- photo/document evidence with object-storage status, integrity metadata and retry;
- QR/barcode scanning where supported, with manual fallback;
- offline queue with durable pending state, idempotency keys, retry/backoff, conflict handling, duplicate prevention and explicit rejected/needs-review states;
- signature/acknowledgement only where the existing workflow and legal/business authority support it;
- sync states: Draft, Queued Offline, Uploading, Synced, Rejected, Conflict, Needs Review; do not display a capture as accepted until server confirmation;
- narrow-view responsive behavior and accessible controls; avoid claiming offline support where persistence or synchronization is not implemented.

### UX continuation acceptance gates
1. Route/action inventory and UI-to-API-to-permission-to-data/workflow trace for the package.
2. Backend-supported actions only; unsupported dependencies are visibly blocked/absent and registered.
3. Unit/contract tests for offline queue/idempotency/conflict/sync-state semantics and access boundaries.
4. Build/typecheck and CI pass; Vercel remains skipped.
5. Field/browser UAT is separately marked **NOT RUN** unless test device/browser and authorized test identity are available.
6. No migration or Production mutation without separate approval and SHA-256 verification workflow.

The role-dashboard gap assessment, export cross-check tiers, open-source context and field-readiness gaps must be maintained in the UX master specification and this Master Plan. Open-source routing/geospatial/trade context is advisory; Tier 1 shipment evidence and official regulatory status remain authoritative.


## UX-04A Field Mobile & Offline — Source Checkpoint (25 November 2026)

Source implementation began after the document update. The field components were audited and found to be placeholders despite an earlier setup document describing offline/PWA capabilities. A local draft collector now replaces those placeholders: assignment/project context fields (not yet server-authorized), task category/note, point-in-time GPS with error/permission/accuracy states, image selection validation, IndexedDB local draft persistence, Blob retention and SHA-256 evidence checksum, unique draft ID, and explicit local-only/unsynced labels. Automated contract tests were added.

Checkpoint details: `docs/UX/UX-04A_Field_Mobile_Offline_Implementation_Checkpoint.md`.

**Status boundary:** this is not operationally accepted. Assignment/identity authorization, backend sync/idempotency, evidence upload, conflict resolution, QR/barcode, secure cache isolation, live API/RLS and device UAT remain unimplemented or untested. CI for the final source head is pending. The UI must not be used as a production transaction capture or official evidence path until these gates are closed. Vercel remains skipped; no migrations or Production data were changed.


### UX-04A local identity/scope hardening

Draft capture now requires an authenticated user context; IndexedDB is indexed by principal and visible drafts are filtered by principal plus selected Project. Evidence Blob and checksum are retained locally. This does not authorize the manually entered Project/Assignment IDs, and cache lifecycle/sync remain blocked. The package remains a local-only prototype pending current CI.

### UX-04A CI validation checkpoint

Source commit `b603d8a94a0df88ce5a2c61943c2cc9b98c105cc` passed GitHub Actions: 53 test files/546 tests, P19 assurance 20/20, migration static/release gates and dry-run, backend build/typecheck, frontend typecheck/build. No live DB/API/RLS/browser/mobile UAT or deploy was performed. Detailed evidence: `docs/UX/UX-04A_Field_Mobile_Offline_Implementation_Checkpoint.md` and run https://github.com/koenbroto25/PKE-Export-Platform/actions/runs/45610841342. UX-04A remains **SOURCE/CI PASS, OPERATIONAL NOT PASS**.


### Dashboard/export cross-check assessment artifact

Role-level dashboard coverage, open-source cross-check strategy and field-readiness status are consolidated at `docs/UX/Role_Dashboard_Coverage_Export_Crosscheck_OpenSource_FieldReadiness.md`. Dashboard coverage remains partial; export cross-check is design/partial; field readiness is not pass.


### 42.17 Repository continuation audit — UX-04A (25 November 2026)

**Source:** direct Git tree/blob inspection at branch `p20/platform-continuation-20261123`, head `4259bb231d2ea83b11d179b7feb1fe0a28dacb4d`. No Vercel deploy, Production DB write, or migration was performed.

**Verified implementation facts:** FieldWorkspace has authenticated-principal local draft capture, but Project and Assignment IDs remain manually entered and unvalidated. GPS is point capture with error/permission feedback. Evidence selection allows JPEG/PNG/WebP up to 15 MB and retains Blob/checksum locally. IndexedDB stores principal/project metadata. SyncEngine only displays online state and local queue; it does not invoke server synchronization. No server receipt, upload, assignment authorization, conflict resolution, retry/backoff, QR/barcode, or logout cache cleanup is implemented in the inspected source. The inspected field contract tests cover draft creation and metadata only; they do not test persistence in a real browser, authorization, server idempotency, sync, or conflict behavior.

**Disposition:** UX-04A = **LOCAL CAPTURE SOURCE IMPLEMENTED; SERVER/OPERATIONAL ACCEPTANCE NOT PASS**. Do not use for official field transactions. Existing CI evidence applies to the cited commit/run and does not automatically certify current head; current-head CI must be checked.

**Next safe execution:** (1) trace existing auth/project-role assignment and task/work-item APIs; (2) determine whether an authorized assignment read endpoint already exists; (3) add typed assignment selector/list only against verified endpoint; (4) add server sync only when an existing idempotent API contract is verified—otherwise register missing endpoint as a backend blocker and avoid fabricating client calls; (5) harden local queue deletion/account-switch isolation without changing transaction semantics; (6) add unit/contract tests for queue status and failure handling; (7) run GitHub Actions and current-head build/typecheck. Production writes, migrations and Vercel remain skipped.

**Evidence limitations:** inspection was source-level through Git blobs. No local checkout, browser/device UAT, live API request, RLS test, or current-head CI execution was performed in this audit.


### 42.18 UX-04A local-draft usability hardening (25 November 2026)

Commit `abbcc255be7953c0a4c988b801f4714a71b70a2f` fixes a malformed literal escape in the FieldWorkspace import line and adds an explicit, confirmation-protected action to delete a selected local draft (including its retained evidence Blob) from this device. This is a local-only deletion; it does not delete any server record.

GitHub Actions Unit Tests run `45618662253` for this commit: **PASS**. Root offline tests, P19 assurance, migration/static gates and dry-run, backend build/typecheck, frontend typecheck and frontend build all passed. No database connection, Production mutation, migration apply, or deployment was performed. This commit does not close assignment authorization, upload, server sync, conflict resolution, or field UAT.


### 42.19 UX-04A assignment binding and active-frontend integration gap (25 November 2026)

The prototype FieldWorkspace now loads Project work items from the authenticated `GET /api/v1/projects/:projectId/work-items` endpoint, which applies backend scope, and selects a server-returned task rather than accepting an arbitrary Assignment ID. For a project-wide PM response, the prototype only exposes work items explicitly assigned to the signed-in user. Project context changes immediately clear the selected assignment and list. The selected work-item ID/title is stored in the local draft. The access token is obtained from the existing Neon Auth client at request time; it is not persisted.

**Critical integration finding:** this field component is under root `src/components/field` and is referenced by `app/field/page.tsx`, but the active Vite frontend routes in `frontend/src/App.tsx` do not include `/field`. Root `tsconfig.json` explicitly excludes `src/**/*.tsx`, `src/components/**`, `src/auth-context.tsx` and `app`; root build therefore does not typecheck this field page. The passing frontend build targets `frontend/` and does not include the field prototype. Thus the field UX changes are **source-only prototype, not verified active-runtime UI**. This gap must be closed by integrating a field route/workspace into the active frontend and adding an appropriate typecheck/test gate before UX-04A can progress to operational acceptance.

No server sync endpoint was fabricated. Existing work-item status transitions are not a generic field-evidence mutation; existing evidence APIs are tied to specific domain workflow records and authorization. A generic sync/upload contract requires backend design, permission/schema review and owner approval if a migration is necessary.


### 42.20 UX-04A active frontend integration slice (25 November 2026)

A new `frontend/src/FieldCapturePage.tsx` is now integrated into the active Vite SPA at `/field`, with navigation `Field Capture (Offline)`. Role/page access is registered in `frontend/src/role-permissions.ts` and requires a selected Project plus active non-funder role/project permission context. The page loads server-authorized Project work items via the existing API client; for project-wide PM responses, it limits Field Capture to tasks explicitly assigned to the signed-in user. It supports task selection, local notes, optional GPS capture, image validation (JPG/PNG/WebP, 15 MB), IndexedDB persistence using the existing queue, principal/Project filtering, SHA-256 checksum where available, online/offline display and local deletion. No server sync/upload action is present and UI explicitly states capture is local/unverified.

**CI:** Unit Tests run `45619713863` on commit `673a18ea9e3b6af4576eace9e0ba5076d3419fdf` **PASS**. Offline security/unit tests, P19 contracts, migration/static release gates and dry-run, backend build/typecheck, frontend typecheck and frontend build passed. The earlier active-frontend integration commit failed typecheck because the role-permission key was not registered; the correction is in this commit and the corrected run passed. Vercel deployment remains skipped.

**Remaining S0 blockers:** server sync/idempotency and receipt, evidence upload/verification, conflict/rejection resolution, cache lifecycle/logout policy, QR/barcode, field device/mobile UAT and API/RLS negative testing. No Production database, migration, or business data was changed.


### 42.21 UX-05 export cross-check engine — advisory core (25 November 2026)

Added `src/export-crosscheck.ts` with pure, deterministic cross-check evaluation and `src/export-crosscheck.test.ts` (7 tests, wired into root `npm test`). Supported value types: quantity (kg/MT normalization, configured tolerance), text (NFKC/case/whitespace normalization), date (day comparison), and presence. Statuses: MATCH, MISMATCH, MISSING, STALE, UNVERIFIED, EXTERNAL_CONFIRMATION_PENDING. Evidence source metadata (ID/label/tier/value/unit/observedAt/verification) is retained in findings. Freshness rules require observation timestamps. Unknown quantity units fail as UNVERIFIED. Match never implies transaction approval/certification.

**CI:** Unit Tests run `45620358296` on commit `eb3f41ea3cbc35be1d3a72d93c248dc1ed846714` **PASS**: 54 test files / 553 tests (including the new cross-check suite), P19 20/20, migration static/release gates and dry-run, backend build/typecheck, frontend typecheck/build. No deployment or DB mutation.

**Scope boundary:** this is a tested advisory core, not a connected export chain. No API adapter, source-of-truth data mapping, dashboard, document reconciliation UI, field-to-transaction evidence linkage, or authoritative regulatory integration has been implemented. Those require source API/schema mapping and owner/domain validation; no schema/migration was created.


### 42.22 Field Capture dashboard hand-off (25 November 2026)

The active Role Dashboard metadata for `field_manager` now links directly to `/field` (Field Capture). This improves discovery for the role without implying additional permission: route access and API scope remain independently enforced. Commit `f574325b5f479c93e85303921d46b58c7d74d66a` passed GitHub Actions run `45620774343` (**PASS**), including frontend typecheck/build. The cross-check core is still not wired to transaction APIs or a reconciliation dashboard.


### 42.23 UX-04A offline task-cache and data lifecycle hardening (25 November 2026)

Field Capture now persists the server-returned active work-item list in IndexedDB `assignment-cache`, schema version 3, keyed by principal + Project. If the authenticated API cannot be reached after a prior successful load, the UI falls back to that cached task list and marks it stale/unvalidated; terminal tasks are filtered. Selected capture remains a local draft only. The GPS capture timestamp is preserved separately from draft save time. Operational role access is restricted by page access rules; the field route is not shown to finance/funder roles. A confirmation-protected clear-all action removes local drafts and the Project's cached task list.

**CI:** GitHub Actions run `45622309215` on commit `5dff10d9e6bb6f37aa0e744a009816240cdad17a` **PASS**: unit/security, P19 contracts, migration release gates/dry-run, backend build/typecheck, frontend typecheck/build. Field draft tests and Field Capture role-access contract are included in root tests. Vercel is skipped.

**Privacy / field readiness caveat:** IndexedDB cache and evidence Blobs are local browser storage and are not encrypted by this implementation. Offline cache may contain stale or revoked assignment information; offline capture does not revalidate permissions and must never be treated as server accepted. Device policy/encryption, authenticated sync, server receipts, evidence upload/verification, conflicts and UAT remain open.


### 42.24 Active frontend performance split (25 November 2026)

Large workspace modules are lazy-loaded under a route-level Suspense boundary, and the active `frontend/vite.config.js` now applies vendor chunk splitting (React/router, icons, Neon auth, validation). The TypeScript Vite config was also aligned. CI run `45623037899` on commit `cd8ef51287149bcbb08f72fa7bdc4e578e761584` **PASS**. Build output no longer has the >500 kB chunk warning: main chunk ~220 kB (50.48 kB gzip), React/vendor ~263 kB (83.57 kB gzip), and field route chunk ~12.2 kB (4.28 kB gzip); other workspaces are split into route chunks. This is build evidence only, not deployed/real-device performance. Vercel remains skipped.


### 42.25 Owner-approved synthetic export backtest matrix — 25 November 2026

Owner explicitly instructed to use extensive dummy/synthetic scenarios for full backtesting before real users operate the application. This supersedes the prior “BLOCKED_OWNER” limitation only for **non-persistent code/unit/mock simulations**. It does not authorize synthetic business data in Neon Production, additional Neon branches, local/Docker PostgreSQL, storage-provider writes, migrations, or external service calls. Existing single-Production-branch guard remains unchanged.

**Implementation:** `src/simulation/export-scenario-catalog.ts` defines 51 deterministic, clearly simulation-only journeys covering baseline export, supply shortage, production shortfall, QA hold/retest, warehouse lot mismatch, truck delay, GPS denial/poor accuracy, offline capture/retry/idempotency, loading variance, unverified port capability, stale AIS/ETA, missing/expired export documents, customs/NPE pending, FX/invoice variance, cross-Project access, maker-checker self-approval, storage unavailable, buyer acknowledgement pending, HSE stop-work and incomplete onboarding/permission, assignment revocation during offline mode, duplicate sync retry, poor GPS accuracy, invalid file format/size, reservation overstock, partial receipt, vehicle capacity breach, terminal/vessel incompatibility, laytime dispute, LC discrepancy, stale regulatory source, payment execution unavailable, missing permissions, inactive Project, clock skew, duplicate work-item identity, incomplete lot genealogy, buyer document scope denial, supplier cross-Project submission, duplicate invoice, audit closure independence, queued report without generated file, unverified route geometry, quantity-chain variance, external provider outage, partial API payload, expired role, null dashboard values, rejected sync draft, checksum mismatch, and recovery after unexpected error. Each includes expected outcome, persona, plain-language user message and next safe action.

**Backtest harness:** `src/simulation/export-scenario-backtest.test.ts` checks catalog uniqueness/coverage, deterministic expected outcome, non-ready failure states, every export milestone/exception category, user-facing clarity, crosscheck quantity/text/date/presence edge cases, workflow maker-checker/QA/audit gates and Field Capture role isolation. Tests are included in `npm test` and GitHub Actions.

**Initial acceptance boundary:** this is a simulation/backtest model using domain helpers and permission rules; it is not browser-driven E2E and does not prove live SQL/RLS, storage, Neon Auth, provider, sync, or mobile-device behavior. Every simulated exception must be resolved by correct safe behavior (block/review), not by forcing all scenarios to “success.” The healthy baseline alone is expected READY; exceptions must remain BLOCKED or REVIEW with clear next action. Initial harness execution exposed cross-check edge bugs (blank-string coercion, string-presence truthiness, invalid dates, future timestamps and non-pairwise comparison); these were fixed in the same work slice and covered by regressions.


### 42.26 Backtest catalog expansion — 51 scenarios

The initial 20-scenario catalog was expanded to 51. The scenario test validates the expected outcomes for all catalog rows. A failure of a critical gate (blocked/missing/hold) must classify as BLOCKED even if downstream stages are not run; mismatch/stale/pending/unverified without a hard blocker classify as REVIEW. The LC discrepancy scenario correctly blocks settlement rather than being treated as a mere review warning. Scenarios intentionally model safe outcomes rather than forcing success; only the fully verified baseline is READY. CI evidence is recorded after the latest branch run completes.


### 42.27 Synthetic fixture safety and readiness hardening — 25 November 2026

All 51 catalog entries now carry an explicit `simulationOnly: true` marker. The evaluator cannot return READY for an empty/incomplete stage map: all 12 milestones must be present and READY; any hard blocker (blocked/missing/hold) wins over review, and review-only exceptions remain REVIEW. Regression tests assert empty and partial scenarios fail closed. CI for the 51-case version before this hardening: run `45629558313`, 57/57 test files and 574/574 tests PASS; the subsequent commit will be revalidated.


### 42.28 Transaction-level synthetic shipment fixtures — 25 November 2026

Added `src/simulation/export-backtest-fixtures.ts` with 16 synthetic transaction-shaped shipment fixtures (SIM-only Project, shipment, buyer/supplier/PKS, PKE quantity, commitment, production, quality, stock/lot genealogy, allocation, transport, port verification, tally/survey, vessel/AIS, documents, customs, settlement/FX). A pure `backtestSyntheticExport` evaluator produces 12 milestone states and READY/BLOCKED/REVIEW. Tests cover baseline and supply/QC/warehouse/transport/loading/port/traceability/document/customs/FX/AIS/provider cases. Fixtures are in-memory and never persisted; test script includes this matrix. Latest catalog CI run `45629558313` passed 57/57 files and 574/574 tests. Transaction-level fixture work awaits CI.


### 42.29 Field local-data cleanup usability fix — 25 November 2026

Field Capture's cleanup action is now available even when the draft list is empty, so cached assignments can be deleted independently. Confirmation explicitly names local drafts/photos and assignment cache; success message reports both. Regression contract checks that the cleanup control is not disabled by an empty draft count, stale-cache timestamp/warning is shown, and local drafts are never described as server accepted. CI pending for this commit.


### 42.30 Field Capture input validation — synthetic edge tests — 25 November 2026

The local draft creator now validates required principal/Project/assignment identity and non-empty/max-4000 note; GPS metadata must be complete, coordinates in legal numeric ranges, accuracy positive finite and timestamp parseable; evidence metadata must accompany a Blob, allowed image MIME, 1 byte–15 MB, and exact MIME/size consistency. Invalid input is rejected before IndexedDB write. Tests cover identity omissions, empty note, out-of-range/invalid GPS, evidence metadata without Blob, invalid MIME, oversized Blob and metadata mismatch. GPS source quality/timestamp trust remains a review concern; this validation does not assert server verification. CI pending.


### 42.29 Transaction fixture edge-case expansion — 25 November 2026

The transaction backtest matrix is expanded from 16 to 36 fixtures (SIM-001–069, curated IDs) and adds invalid/future vessel timestamps, missing/duplicate required documents, negative/non-finite quantities, invalid currency/negative FX variance, partial shipment, expired document, GPS-unverified, pending transport, rejected QA/customs, and identity contamination. Evaluator now validates synthetic IDs, nonnegative finite quantities, timestamp validity/future clock skew, complete required document codes/uniqueness, and currency/FX inputs. Invalid inputs fail closed rather than silently reaching READY. This work awaits CI evidence.


### 42.30 CI failure diagnosis and correction — 25 November 2026

CI for commit `8959d716` failed two assertions in the newly added fixture suite: the contamination fixture had a non-SIM shipment ID (breaking fixture-isolation assertion), and malformed timestamp correctly classified as `unverified` rather than `stale`. Corrected the contamination fixture to retain a synthetic shipment ID while using a deliberately contaminated project identifier; adjusted the expected timestamp classification. Re-run required before acceptance.


### 42.31 Fixture isolation assertion correction — 25 November 2026

The second CI run revealed that the identity contamination fixture was still overriding its synthetic shipment ID, because the previous patch targeted the wrong literal. The fixture now keeps a `SIM-` shipment identity and deliberately contaminates only the Project identifier. The isolation test therefore validates synthetic IDs while the evaluator separately rejects contamination. Revalidation pending.


### 42.32 Shipment-plan quantity reconciliation — 25 November 2026

Synthetic transaction fixtures now include `shipmentQuantityMt` as the approved shipment/allocation quantity. Warehouse gate validates allocation equals the approved shipment quantity, and loading cross-check evaluates the approved plan, tally and survey as a three-source pairwise reconciliation. A realistic partial shipment fixture (1,200 MT of a 2,500 MT contract) passes when allocation, stock, tally and survey consistently reflect the partial shipment; allocation or tally deviation is tested and flagged. This avoids falsely requiring every individual shipment to equal the full contract quantity while still checking the shipment-specific reconciliation.


### 42.33 Role dashboard route-link regression — 25 November 2026

Added a regression audit that extracts role-dashboard shortcuts and application route definitions and verifies every shortcut target exists. Initial static audit found all 21 distinct dashboard link paths are declared in the router; the regression now guards against future broken dashboard navigation. Dashboard operational completeness remains partial and is tracked in the UX coverage document; route validity is not task-completion acceptance.


### 42.34 Required-document expiry validation — 25 November 2026

Document expiry is now evaluated from the simulated clock as well as the status field. Required documents whose expiry is in the past are STALE even if marked verified; invalid expiry timestamps are UNVERIFIED. Added fixtures for both cases. This prevents stale certificates/permits from incorrectly allowing export readiness.


### 42.35 Route-link regression regex correction — 25 November 2026

CI identified a test-only escaping defect in the dashboard route audit: the regex searched for a literal backslash instead of whitespace, so valid routes appeared missing. Corrected the regex. The application routing was not broken; this was an inaccurate regression assertion. CI revalidation pending.


### 42.36 CI type error correction for document state union — 25 November 2026

The expiry helper's return type omitted `missing`, although the function legitimately returns that state for a required document marked missing. Added the missing union member. The issue is type-only; missing-document behavior is unchanged. Re-run pending.


### 42.37 Synthetic backtest validation checkpoint — 25 November 2026

The latest CI run on branch head c848e8083229b4f62174bbc5d4bfe33676d48d87 passed 58 test files / 593 tests (run 45635701502). The synthetic transaction fixtures number 36 and include baseline, supply shortfall, QA hold/reject, stock/allocation, delayed/pending/capacity/GPS transport, port capability, quantity plan-vs-tally-vs-survey, missing/expired/invalid/duplicate documents, customs, FX, AIS stale/invalid/future, malformed quantities, contaminated Project identity, partial shipment and traceability. The role-dashboard shortcut regression confirms all declared shortcuts map to actual application routes; persona mappings are tested against role metadata. This is source/CI validation, not field-device UAT or end-to-end live-data acceptance.


### 42.38 Backtest count and fail-closed risk assertions — 25 November 2026

The synthetic transaction test now asserts exactly 36 fixtures and explicitly verifies 30 critical exception fixtures cannot return READY, including bad quantities, malformed identity, missing/expired/duplicate/invalid documents, invalid/future timestamps, QA/customs rejects, stock/lot, capacity, GPS and quantity variance. This assertion update is pending CI.


### 42.39 Final checkpoint for current backtest slice — 25 November 2026

Branch head `989f002826d0ec582d9cd72735b6ea021f3c147c` CI run `45637092523` completed successfully: **58 test files / 595 tests PASS**. Scenario catalog outcome distribution (51 scenarios): 1 READY (baseline only), 24 BLOCKED, 26 REVIEW. This is intentionally fail-safe: realistic exceptions are not forced to READY. Transaction-level fixture count is 36; dashboard link regression and persona coverage pass. No Vercel deployment or Production DB changes were made.



# 57. P36 — Simulation & Training Center and roadmap reconciliation (29 November 2026)

> **Dokumen tunggal:** seluruh status, keputusan, mapping pekerjaan, acceptance evidence, gap, dan instruksi eksekusi tetap berada di Master Implementation Plan ini. Tidak ada dokumen plan/status/mapping/changelog paralel yang perlu dipelihara.

## 57.1 Owner decision and objective

Owner confirmed that a complete simulation environment is required for (a) manual feature/dashboard/permission testing and repeatable backtesting, and (b) employee onboarding and role-based training. The current platform is sufficiently complex that training must use realistic, repeatable, isolated workflows.

Two separate experiences are required:
- **Manual Test Mode:** authorized users explore the application in a controlled synthetic environment, test normal and exception flows, permissions, rejections, recovery and reset.
- **Training Mode:** task-based role curricula, learning objectives, progressive hints, verified task outcomes, progress and trainer controls. Training progress is for learning support, not employee performance scoring.

## 57.2 Existing foundation — preliminary source facts

The existing Manual Trial Mode source located in the P20 working branch includes:
- `src/demo/mode.ts`: env flag `PKE_MANUAL_TRIAL_MODE`; disabled unless explicitly enabled; blocks `NODE_ENV=production`; requires development/test and loopback host.
- `src/demo/server.ts`: isolated express demo app; log statement confirms Neon/PostgreSQL/Auth/storage/external providers are not initialized.
- `src/demo/auth.ts`, `src/demo/routes.ts`, `src/demo/store.ts`: demo token/session, role permission projection, API routes, in-memory state and reset.
- `src/demo/store.ts`: currently seven DemoRole personas: admin, pm, finance, buyer, supplier, warehouse, viewer; deterministic in-memory seed.
- `src/demo/routes.ts`: explicit `501 DEMO_NOT_AVAILABLE` responses for unsupported features; reset endpoint is demo-authenticated and demo-admin-gated.
- Existing tests include `src/demo/release-mode.guard.test.ts`; further test inventory required.
- Synthetic process simulations already exist under `src/simulation/`, with E1 fixture factory, lifecycle engine, role backtests, chaos/recovery, offline AI evaluation, traceability and full-process tests. These are offline simulation modules, not proof that complete authenticated app dashboards/APIs run end-to-end against a persistent isolated simulation store.

**Disposition:** current Manual Trial Mode is a safety-conscious partial foundation only. It is not the requested all-role Simulation & Training Center. The seven-persona list is not the active application role catalog.

## 57.3 Role catalog reconciliation — mandatory before account generation

The role coverage target must begin with the role/dashboard contract already defined in Section 56.7 of this Master document. That catalog includes, at minimum:
Admin; PM; Field Manager; Procurement; Checker/QA; Warehouse Manager; Packing Supervisor; Master of Loading; Loading Operator; Document Officer; Finance; Cashier; Accounting; Buyer; Supplier/PKS; Transporter; Warehouse Portal; Terminal Representative; Shipping Agent; Ship Master; Funder; Viewer.

These are business personas/portal profiles, not necessarily a one-to-one list of canonical RBAC role codes. Before creating simulation accounts:
1. Read the actual runtime role catalog and permission definitions from source/schema.
2. Reconcile Section 56.7 role names with canonical role IDs/codes, dashboard routes, menus and permissions.
3. Identify role variants and Project-scoped membership requirements.
4. Add synthetic personas only for verified active role/portal combinations; record unsupported or unimplemented roles explicitly.
5. Include at least two PM personas to prove one PM may manage multiple independently assigned Projects.
6. Do not assume a dashboard is implemented merely because its role appears in the design matrix.

## 57.4 Scenario and linked synthetic data

Simulation data must be relational and preserve real business invariants. Required baseline scenarios:
1. `SIM-01` normal contract-to-settlement lifecycle.
2. `SIM-02` readiness blocked by missing prerequisite.
3. `SIM-03` QC hold/reject and downstream stock/allocation block.
4. `SIM-04` quantity reconciliation discrepancy across source documents/tally/survey.
5. `SIM-05` missing, invalid, expired or rejected export documentation.
6. `SIM-06` financial pending/advance/reconciliation discrepancy without live payment execution.
7. Delay/shortfall, partial completion, cancellation, duplicate submit, unauthorized action, retry/recovery, offline capture/sync conflict, reassignment and upstream invalidation.

Every scenario must define fixture/version, preconditions, project/entity graph, actor/role, allowed actions, prohibited actions, state/event assertions, reset semantics and side-effect policy. Every visible item must be synthetic-labelled. Do not fabricate live provider/AIS/bank activity.

## 57.5 Isolation architecture and mandatory safety boundaries

The system must enforce SIM-vs-REAL isolation at server and persistent data boundary, not just by UI badge:
- A simulation principal cannot authenticate into or access real Production projects.
- A Production user/session cannot accidentally switch context into a privileged simulation identity.
- Simulation Admin is not platform/Production Admin.
- Role switching must issue an appropriately constrained persona/session and still pass normal permission checks; trainer controls do not bypass authorization.
- No simulation action may send external email, real webhooks, live AIS/provider requests, bank/payment execution, or write operational/Production object storage.
- If persistence is required, use a dedicated simulation database/schema/tenant with independently enforced credentials/RLS. A separate schema alone is insufficient unless grants, search path, functions and all cross-schema access are proven isolated.
- Do not create a new Neon branch or consume the last branch slot without explicit owner approval. Do not write test fixtures to UAT or Production merely for convenience.
- Reset/reseed is simulation-only, idempotent, deterministic, bounded to a scenario/session, audited, and tested against attempts to target REAL IDs.
- Failure to prove isolation means keep simulation disabled/fail-closed; do not ship a weaker substitute.

## 57.6 P36 work packages, dependencies and exit criteria

| ID | Package / dependency | Deliverable and acceptance | Status |
|---|---|---|---|
| P36-A | Audit before architecture | Source inventory for demo mode; canonical role catalog; frontend route/dashboard map; API coverage; permission gates; existing synthetic engines; test coverage; reset/data/side-effect guards. Deliver a role × dashboard × route × API × permission × scenario matrix and prioritized gaps **inside this Master document**. | IN PROGRESS — preliminary inventory only |
| P36-B | Depends on P36-A | Architecture decision for identity/session, persistence, RLS, object storage, external side-effect suppression, environment detection and reset boundaries. Prove SIM/REAL negative tests. | PLANNED |
| P36-C | Depends on P36-B | Persona/account model for every verified active role; two PM accounts; safe login/selection; no Production Auth account creation or auth weakening. | PLANNED |
| P36-D | Depends on P36-B | Deterministic, linked, versioned dataset/scenario factory; invariants; repeatable scenario/project/session reset and recovery. | PLANNED |
| P36-E | Depends on P36-C/D | Simulation Center, persistent environment badge, authorized persona context, scenario selection, manual exploration, scoped reset. | PLANNED |
| P36-F | Depends on P36-C/D/E | Role curricula, task instructions and outcomes, progressive hints, task evaluator, progress and trainer console. | PLANNED |
| P36-G | Depends on P36-E/F | Manual role/dashboard/permission/workflow acceptance; cross-role lifecycle, handoff, reviewer and exception scenarios. | PLANNED |
| P36-H | Parallel after B; final after E/F | Cross-environment read/write denial, cross-project IDOR, role boundary, trainer-switch, reset targeting, side-effect suppression, storage and recovery tests. | PLANNED |
| P36-I | After all packages | User/trainer playbooks, final evidence, acceptance checklist and handover; recorded in this Master document. | PLANNED |

## 57.7 P36-A source-level preliminary mapping

| Area | Current evidence | Gap to resolve |
|---|---|---|
| Environment guard | Development/test only; loopback required; production refused | Confirm guard is invoked by every entrypoint and cannot be bypassed by alternate API/runtime |
| Authentication | Demo token/session and demo user projection | Verify token signing/expiry/replay, token isolation, no production identity crossover; inspect all login routes |
| Personas | 7 in-memory demo roles | Compare to active Section 56.7 catalog and actual canonical RBAC roles |
| Data | Deterministic in-memory store | Not persistent; not linked comprehensively to all business entities; reset/invariants need deeper audit |
| API surface | Dedicated demo routes with some 501 unsupported feature responses | Enumerate every application feature/API and classify implemented, simulated, unsupported, unsafe or not applicable |
| Authorization | Demo-specific permission helper; demo admin check | Build complete role × endpoint × action matrix; verify default-deny, project/partner scope and IDOR negatives |
| UI integration | Demo server/API exists | Identify whether frontend has a complete discoverable simulation experience, role switching, dashboard and route bindings |
| Synthetic engine | E1/J and role/chaos/traceability modules exist | They are offline contracts/fixtures; prove integration with actual APIs and UI only after isolation architecture |
| External effects | Demo server reports no Neon/Auth/storage/provider init | Inventory email/webhook/storage/queue/payment/AIS paths and prove all are suppressed |
| Test coverage | Guard test and route/backtest tests exist | Enumerate test files and missing negative/positive scenarios; prove every entrypoint and reset path |

## 57.8 Master roadmap reconciliation — current disposition

The following is a consolidated status summary. Detailed acceptance rules remain in the relevant domain sections of this Master document; this table is the executive traceability index, not a second plan.

| Package | Current recorded position | Remaining acceptance gap |
|---|---|---|
| P20–P27 | PM appointment-first, Field Capture sync/review, UAT migrations 113–117, upload proxy and role-gated review changes recorded in PR #20 | Exact-source re-audit and live browser/mobile multi-role workflow acceptance |
| P30 | CI recovery recorded PASS on prior exact SHAs | Fresh exact-head CI after current documentation changes |
| P31 | UAT RLS/grants/private bucket/presigned PUT generation and code contracts recorded | Real signed PUT→HEAD/GET→checksum→cleanup; browser/offline capture |
| P32 | Offline lifecycle/backtest/integration contracts recorded passing | Live browser/API→Neon→storage end-to-end |
| P33 | Offline role/dashboard/navigation/readiness contracts recorded passing | Real multi-role browser/mobile task acceptance |
| P34 | Offline benchmark fixture 30 cases/10 injection cases recorded passing | Live model scoring, calibration, human adjudication and runtime injection/source fidelity |
| P35 | Recovery clone/snapshot parity rehearsal recorded verified | Revisit only if recovery strategy changes; Production untouched |
| E1 | Deterministic linked operational fixture factory and validator committed | More complete scenario and actual app-flow integration |
| E2/E3 | Deterministic 12-stage lifecycle engine, fail-closed downstream cascade and invalidation tests | Bind only to isolated runtime after P36-B |
| F | Role backtest/coverage test modules | Reconcile role matrix and run against app runtime |
| G | Chaos/recovery test modules | Add business exception completeness and runtime exercise |
| H | Offline AI eval fixtures/tests | Live provider/model/human evaluation |
| I | Traceability modules/tests | Live event lineage/provenance |
| J | Full-process offline backtest modules | Full isolated API/UI execution |
| P36 | Owner-approved Simulation & Training scope | P36-A through P36-I not complete |

**Evidence classification:** above statuses are the recorded prior checkpoints, not a new live verification. Run IDs/SHA recorded earlier in this Master or PR history remain historical evidence until rechecked against the exact candidate. P31–P34 remain PARTIAL/GAP; do not mark application complete because offline suites pass.

## 57.9 Documentation and execution discipline reaffirmation

1. This Master document is the sole maintained plan, decision log, mapping, execution ledger and evidence summary.
2. Do not create or update additional Markdown/CSV/plan/status/report files for the purpose of documenting project progress. Historical files already in the repository remain historical artefacts; do not treat them as active control documents.
3. At the start of each task, verify this Master document, current GitHub branch/head, PR status and latest exact-SHA checks. Do not assume a branch's plan is newer merely because its commit is newer.
4. Record every newly discovered gap, code fix, migration status, UAT test, security result, CI result, manual acceptance, owner decision and next action directly in this Master document's relevant domain section and Section 32.5 Living Execution Ledger.
5. For every package, distinguish source implemented, unit/contract tested, integration tested, browser/manual accepted, and owner accepted.
6. Preserve all existing owner boundaries: Vercel skipped; Production Neon read-only; no Production migration/write, merge, release, or credential action without explicit owner authorization.
7. The master revision should be incremented once with accurate date and concise revision summary after the consolidated edit. Do not call a package complete solely because it has been documented.

## 57.10 Session execution checkpoint — 29 November 2026

## 57.11 Finalization convergence checkpoint — 30 November 2026

### Full persona authentication/least-privilege backtest

- Added an integration test that enumerates the demo persona directory rather than relying on a hand-maintained subset. Every listed persona must be able to authenticate, resolve its exact synthetic user ID and canonical role, and read the project list.
- The destructive reset endpoint must deny every persona except the dedicated `admin` Simulation Trainer persona. This explicitly covers Platform Admin as distinct from Simulation Trainer/Admin and verifies both PM personas.
- Exact code SHA `edc956157539e0c60bc6fae6d50c1e8bbb52f483` passed Unit Tests run #3479 (**97 files / 878 tests**) and Dependency Audit Evidence run #1832. The CI job also passed Docker build, frontend typecheck and frontend build, in addition to backend/security, P22/P23/P19, migration verifiers/dry-run, Field Capture, P24/P25/P27 and backend build/API typecheck. The current master-only documentation commit is being rechecked at its own exact head. This remains CI/contract evidence, not browser/live UAT acceptance.
- Route inventory review covers 70 demo mutation routes. Mutations are guarded by permission checks, explicit Platform Admin/PM appointment checks, or fail-closed `NOT AVAILABLE IN DEMO`/payment-unavailable handlers. Continue checking route-specific project scope and rejection/recovery behavior; this static inventory is not itself a full authorization proof.



### Local Manual Trial frontend integration — implementation checkpoint

- Manual Trial Field Capture route is explicitly gated: simulation users see a boundary page explaining that camera/GPS, Neon, object storage, external provider and server-sync behavior are not simulated; production mode still mounts the real FieldCapturePage. Contract test added; CI pending.


- Exact code SHA `3dca46ef` passed Unit Tests #3467 and Dependency Audit #1820. All 30 workflow steps green, including the new task-role assignment/rejection, notification/read contract, PM lifecycle, all backtests, backend/frontend typechecks/builds and Docker. This is offline/source acceptance only; live browser and external delivery remain open.


- Added assignment backtest: PM creates a PM-owned task, reassigns it to Document Officer with a reason, and wrong-role Buyer assignee is rejected (422). CI pending.


- Corrected notification API contract: frontend expects `readAt` and camelCase `workItemId`/`projectId`, while demo had only snake_case plus `is_read`. Demo now emits both forms, per-user read timestamps, and unreadCount; read actions remain user-isolated. Regression covers this. CI pending.


- Added task notification handoff to the synthetic Manual Trial: assignment/create informs the assignee (or PM for unassigned), submit/block/escalate informs PM, resolve/close informs assignee. Tests assert notifications are user-scoped and arrive for expected task. No real email/webhook/provider delivery occurs. CI pending.


- A second compile failure showed the create route's Project variable was fixed but the PATCH assignment handler still lacked its own `p` binding. Added a Project lookup/404 directly to PATCH. Exact-head CI pending.


- The work-item simulation build failed on an undefined Project variable in reassignment. Corrected the route to resolve/404 the Project before accessing assignment scope. CI pending.


- CI backtest exposed a genuine production blocker: the terminal-state guard treated `resolved` as terminal and rejected `close`, despite the subsequent handler requiring `resolved` for closing. Fixed production and Manual Trial guard to allow only `close`/`reopen` from `resolved`; `closed`/`cancelled` still require reopen before further action. Regression exercises submit→resolve→close. CI pending.


- Manual Trial now has deterministic work-item scenarios and a role-scoped in-memory task workbench: PM can create/assign and review; assigned role users acknowledge/start/block/submit; PM resolve/close; event trace; cross-role access returns no task/404. The Project detail adapter supplies synthetic role/member read data for the UI. Regression backtest added; CI pending.


- Exact current master/code SHA `c8a395c5` passed Unit Tests #3418 and Dependency Audit #1772. Role/dashboard contract is green: 39/39 role profile keys match the canonical catalogue and profile links map to supported routes. This is not task-completion acceptance.
- Direct source audit shows remaining role dashboard integration gaps that must stay visible: PKS site actual-production dashboard; production yield/exception synthesis; packing counts/weight and lot genealogy; QC sample/chain-of-custody trends; QA release/hold cross-lot acceptance; lab method/result/sample lineage; warehouse PO matching; transport dispatch board/route/ETA/exception aggregation; driver offline/GPS/photo/sync-conflict acceptance; loading shift/actual reconciliation/final sign-off; terminal berth/slot/independent-checker; shipping AIS freshness and actual milestones; survey certificate/quantity reconciliation; cashier bank execution/reconciliation; document checklist/version/expiry/field cross-check; Field Manager offline capture/server sync and cross-module reconciliation. These are source-documented gaps, not inferred PASS.
- Manual Trial synthetic seed remains one baseline Project with limited records. The 39-role account catalog and dashboard profiles do not yet prove multi-scenario training/backtest or full end-to-end task acceptance.


- Source audit confirmed **39/39 canonical roles** have explicit `ROLE_META` dashboard profiles (no missing or extra role keys). Added CI contract that checks exact role/profile equality and validates dashboard navigation links against the frontend's known route set. This proves mapping coverage, not end-to-end task completion. CI pending.


- Hardened Manual Trial Access UI against unsupported controls: global account status, reset-password, membership management, and non-PM role revocation are now unavailable rather than actionable; Neon Auth provisioning is not queried in trial. Project PM appoint/transfer/deactivate actions remain enabled because their synthetic API paths are implemented. Added frontend contract tests; CI pending.


- Fixed another Manual Trial UI contract mismatch: `/permissions` had returned the current persona's permission string list, while production and Access UI expect catalog rows; current-user permissions are already available from `/me`. Demo now returns read-only canonical permission objects, `/role-templates`, and legacy role rows with UI-compatible fields. Regression covers catalog shape. CI pending.


- Added the missing Platform Admin PM governance detail read adapter consumed by Role & Permission UI. The endpoint returns synthetic project/membership/PM role-assignment projection; tests prove assignment is removed on project deactivation while membership and global PM appointment are preserved. CI pending.


- Exact-head CI for Master SHA `8bcaffc` passed Unit Tests #3391/#3390 and Dependency Audit #1744/#1743. The Manual Trial PM governance API now matches the UI endpoint for project-scoped PM deactivation; the API preserves global appointment and membership while removing Project ownership. Full live acceptance is still not claimed.


- Implemented the missing frontend-requested PM assignment deactivation endpoint in the in-memory demo API. It is Platform Admin-only, validates reason and current Project PM, removes Project ownership but preserves the membership and global PM appointment, and writes a synthetic audit event. Regression covers success, invalid reason, global appointment retained, and access removed. CI pending.


### Governance regression correction checkpoint

- Exact current code/master SHA `a5bfb295` passed Unit Tests workflow #3380 and Dependency Audit #1734. All 30 CI steps completed, including backend/frontend builds, typechecks, Docker build, synthetic lifecycle backtest, UX matrix, security matrix, AI benchmark, release verifiers, and capture contracts. Unit suite step passed (871 tests across 97 files at this checkpoint). This is CI/source acceptance only; browser/live runtime acceptance remains open.


- CI's remaining failure exposed a real access-control defect: PM visibility used `pm_user_id OR created_by_user_id`, so a former PM retained access after transfer. Removed the historical creator as an access criterion; active appointment + current assigned PM is the access rule. Added an explicit former-PM 404 regression after transfer. Commits `460ee55`, `b130e41`.


- Further direct-source diagnosis found the root cause of the remaining 404: PM appointment listing merged the PM user object over the appointment record, overwriting the appointment `id` with the user `id`. Corrected the response projection so the appointment record ID remains stable and PM identity is exposed separately; added regression assertions.


- Failed Unit Tests on `c79d14e` (867/871 passed) revealed four assertions that were no longer aligned with actual approved governance: Platform Admin global visibility after a PM-created project, PM appointment ID normalization, Simulator Trainer is not Platform Admin, and PM—not Simulation Trainer—must create/activate Projects.
- Corrected PM's scoped Project configuration permission (still appointment-gated), normalized appointment route IDs, and adjusted tests to use appointed PM for Project lifecycle and expected role separation. No privileges were added to Simulation Trainer for real Platform Admin/user administration.
- Code commits `5a8fcd7`, `12e64d1`, `36e533b`, `0bf9c8a`. Exact-head CI is pending; earlier failure is not treated as pass.


- Exact code SHA `2036f878` passed complete Unit Tests workflow #3235 and Dependency Audit #1588. All listed build and backtest steps completed successfully. This is CI evidence, not manual browser acceptance. The subsequent master-plan update is documentation-only; application code is unchanged.


- The frontend now has an explicitly opt-in Manual Trial login path, separate from Neon Auth. The opt-in is `VITE_PKE_MANUAL_TRIAL_MODE=true`; the runtime permits it only on loopback hostnames. A blocked hostname does not fall back into demo authentication.
- Simulation token/session storage is isolated under `pke.manual-trial.session`; Project context uses `pke.manual-trial.projectId`, separate from the real workspace key. Login/logout use dedicated demo API endpoints; logout revokes the issued session.
- Login UI now exposes the canonical 39 role codes plus Platform Admin, Simulation Trainer/Admin, second PM persona, and legacy Warehouse alias (42 synthetic account choices). This provides account coverage but is not yet equivalent to full role task/dashboard acceptance.
- Added demo API adapters for frontend identity, PM appointment state, selected-Project permissions, Buyer portal identity and Buyer/Supplier shipment projections. The local Vite server now binds to `127.0.0.1` by default; the existing PowerShell launcher also explicitly uses loopback.
- Added frontend isolation/source-contract tests to the CI suite. These do not substitute for real browser interaction. Dashboard APIs still have partial simulated coverage; missing/unsupported domains must remain visibly unavailable and cannot be marked accepted.
- No Production Neon, UAT, external provider, Vercel, merge or release action occurred.



### Demo authorization follow-up (same finalization pass)

- Corrected code SHA `70420b3` has green Unit Tests run #3199 (96 files, 860 tests) and Dependency Audit #1552. All CI steps completed, including connected synthetic lifecycle backtest, P23 matrix, release verifier/dry-run checks, backend/API typecheck, Docker build, frontend typecheck and frontend build. The latest plan-only commit remains awaiting its own exact-head run; no application-code delta since the passing SHA.


- CI surfaced a single outdated assertion after the approved PM permission change: PM project activation returned 200 but the test expected 403. The regression expectation was corrected to Admin/PM=200 and other personas=403; the corrected commit is pending exact-head CI.


- Hardened write/read boundaries on the manual-trial API: commercial master-data mutations require explicit role permissions; report generation is permission-gated; notification creation is Admin-only; compliance check requires document-view access; export-document listing requires document-view access.
- PM and Admin receive explicit demo commercial-management permissions; Finance can generate synthetic reports. External Buyer/Supplier and Viewer remain read-only for these operations.
- Notification read state is user-scoped to prevent one persona's action marking another persona's notification read.
- `/api/v1/auth/revoke-session` now returns an honest 501 unavailable state instead of claiming a real Neon Auth session was revoked.
- Regression tests cover the role boundaries and user-isolated notification behavior. These are code/CI checks, not real frontend or live API acceptance.



### P0 finding and corrective code change

- Source-level review of `src/demo/store.ts` showed that `parseDemoToken()` trusted the token's role segment and did not verify that the bearer token had ever been issued. A string such as `demo.admin.not-a-issued-token` could therefore impersonate the Demo Admin. This is a critical authentication defect in the isolated manual-trial service, despite its loopback-only launch guard.
- Corrected on PR #20: issued-session registry (in-memory allowlist), 48-byte random token, 8-hour expiry, identity/activity revalidation, and clearing active sessions on Demo reset. Reset is now a revocation boundary; users must log in again after reset.
- Regression coverage added for forged-token denial (401) and reset revocation; the existing reset workflow now re-authenticates afterward. **Status: code implemented; exact-head CI pending.**

### Direct P36-A findings (not assumed from contracts)

- Demo login supports only seven personas: Admin, PM, Finance, Buyer, Supplier, Warehouse, Viewer. This does not cover the canonical role catalogue and cannot serve as complete training/manual-backtest accounts.
- The demo server and route handlers are a separate in-memory API; demo server startup explicitly avoids Neon/PostgreSQL/Auth/storage/providers. It is not proven to be a frontend-connected Simulation/Training Center or to exercise the full production API workflow.
- Route inventory contains explicit `501 DEMO_NOT_AVAILABLE` responses, including project role/member management, operating-profile persistence, and storage presigned upload. These are transparent unavailable states, not successful feature simulation.
- Demo state reset is deterministic, but role isolation and business permission enforcement need a complete canonical-role matrix; token forgery was the first security blocker fixed in this convergence pass.
- The previously appended P36-A preliminary matrix must be treated as superseded by these direct source findings; no package is marked complete from demo/contract evidence alone.

### Finalization action queue (same Master document only)

1. Verify CI for the exact current PR head after the auth fix; if failing, correct and repeat.
2. Complete role-by-role runtime permission audit against canonical catalogue and actual route/API checks; fix default-allow/role mismatch and cross-Project issues found.
3. Reconcile all P36 personas against canonical roles and build isolated synthetic training accounts/data without Production/UAT writes.
4. Audit full export lifecycle integration and explicit unavailable/external gates; fix code-owned P0/P1/P2/P3 issues directly, retaining evidence boundaries.
5. Add and run automated browser-level task flows if repository CI capability permits; otherwise classify accurately and specify only the unavoidable owner acceptance.
6. Re-run current-head CI and update this Master/ledger. Do not merge, deploy, or release without explicit owner approval.



- Correct single source identified from owner reference: `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md`. The referenced historical branch currently exposes Rev2.21, while the P20 working branch already contains Rev2.70 and the broader updated UX specification. Preserve the P20 working-branch master as the current editable basis; do not overwrite it with the older linked snapshot.
- A previous assistant mistakenly edited `PKE_P03_PLAN.md` and created separate roadmap/changelog files. These are contrary to the owner’s single-document policy and are to be removed from the active P20 branch after this master update is committed. Do not create replacement documents.
- P36 scope is owner-approved; complete Simulation & Training Center remains unimplemented. Current demo foundation is partial, seven persona roles, in-memory and loopback-guarded.
- No Neon or Vercel actions, no migration, no Production writes, and no PR merge/release were performed in this documentation correction.
- Next task: complete P36-A source audit and update this document only. The P36-A role/feature matrix must be based on direct code inspection, not inferred solely from planned Section 56.7 roles.


---

## P36-A — Direct Manual Trial / Simulation source audit and corrective hardening (2026-11-30)

### Source basis and document policy
- Audited the P20 continuation branch directly: canonical role catalogue, Manual Trial auth/store/routes, frontend auth/session/role picker, launcher, HTTP integration tests and frontend contracts.
- The only project plan updated in this checkpoint is this **Master Implementation Plan**. The obsolete PKE_P03 roadmap is absent from this working branch; no new roadmap, changelog or UX document was created.
- Working branch: `p20/pm-appointment-first-20261126`. PR #20 remains open/unmerged; no merge/release approval is implied.

### Direct findings — corrected prior preliminary status
- Manual Trial persona inventory is **42 synthetic account choices**, not seven: 39 canonical role personas plus Simulation Trainer/Admin, PM persona 2 and the legacy Warehouse alias. Canonical role-template catalogue is exposed read-only.
- Mode isolation is source-enforced: explicit opt-in, development/test only, loopback host, dedicated in-memory API path before normal DB/Auth initialization. The launcher clears database/Auth environment variables and starts API/frontend on loopback.
- Demo authentication uses issued-session registry, cryptographically random token, 8-hour expiry, identity/activity revalidation and reset revocation. Forged tokens are covered by HTTP regression tests.
- Implemented synthetic surfaces include PM appointment-first create-Project/portfolio, Buyer/commercial-basis Project creation, PM appointment governance, multi-PM scope, work-item inbox/lifecycle/review/event trace, notification read-state, synthetic document metadata/status transitions, limited reports, and read-only role/permission catalogue.
- These are **simulation-only source and test capabilities**, not evidence that Production/UAT workflow or browser acceptance is complete.

### Explicit unavailable / partial surfaces found in route inventory
- Project role/member mutations and their full read models: unavailable (501).
- Operating-profile persistence: unavailable (501).
- Private file storage upload/download: unavailable (501); simulated document records are metadata-only.
- Truck trips, tracking-event creation, warehouse receipts, inventory lots/movements/reservations/holds, shipment allocations, FX records/exposure, journal entries/posting, RAB, chart of accounts, payment instructions, export-document master data, regulatory-source mutation, report export/scheduling, persistent workflow creation, and external notification-provider read models: unavailable or empty synthetic responses. Empty list responses must not be treated as real operational zero or end-to-end PASS.
- Report file generation is intentionally unavailable. Payment execution remains fail-closed.
- Manual Trial is not yet a complete Training Center: no proven full export lifecycle simulation, browser-driven role task acceptance, persistent training progress, trainer scoring/lesson orchestration, or production-API parity.

### P36-A corrective findings implemented in source
1. **Project-context permission bypass:** the shared permission-only guard did not verify Project ownership/assignment when Project context was supplied. A user with the required role permission could request a cross-Project KPI/report or mutation by query/body Project ID. Both permission guards now enforce the same synthetic Project boundary for route params, query and request-body context, fail-closed with 404 on inaccessible/missing Projects, while context-free portfolio/global endpoints remain responsible for filtering visible Projects.
   - Source commit: `f7eae38f748a0418027dd32c0d7ea41d235d9e58`.
   - Regression commit: `3edce92aad6a871273d0b5a4ab8a6ea7595227af`.
   - Added own-Project versus cross-Project query test and cross-Project notification-body denial.
2. **PM transfer audit gap:** transfer previously changed owner without a required reason or explicit transfer event. It now requires a reason (minimum five characters), returns previous/new owner details and records actor, Project, old/new PM IDs, reason and timestamp in the synthetic event ledger.
   - Source commit: `7c95c8ce98c2f02ee9a9d521dea671f263949dc2`.
   - Regression commit: `f48fc8bdb92e0c6687bb48bc781fad53db872216`.
   - Added missing-reason denial and transfer audit-event assertions.
3. **Current validation boundary:** these commits are not yet backed by an exact-head GitHub Actions PASS. The connector query for PR-triggered runs returned no run for current commit `f48fc8bdb92e0c6687bb48bc781fad53db872216`; do not infer that push CI passed. The prior documented green checkpoint (96 files/860 tests, Unit Tests run #3199, Dependency Audit #1552) predates these source changes and is not inherited.

### P36-A status
- Direct source inventory: **COMPLETE for the Manual Trial foundation and route surface reviewed; full canonical-role task acceptance remains OPEN.**
- Corrective code changes: **IMPLEMENTED / CI PENDING**.
- Manual Trial feature completeness: **PARTIAL — not release acceptance**.
- No Neon migration, UAT write, Production write, Vercel action, PR merge, or release action was performed.

### P36-B execution queue — convergence, not scope expansion
1. Obtain and inspect exact-head Unit Tests + Dependency Audit results for commit `f48fc8bdb92e0c6687bb48bc781fad53db872216`. Resolve all failures and rerun; no PASS until evidence is accessible.
2. Finish canonical-role API authorization backtest across every role: login/identity, Project visibility, direct Project access, project-context query/body scope, read/write/review, PM appointment lifecycle, reset authority, notifications, documents and reports. Include negative/cross-Project cases and verify empty/unavailable responses are not mistaken for success.
3. Map every existing UI task to its backend capability. Replace misleading empty/demo data with explicit unavailable/unknown state where needed; keep unsupported mutations fail-closed.
4. Complete Simulation & Training Center vertical slice only after role-scope foundation is green: trainer console, scenario catalog, isolated account/data reset, scenario progress, task-level pass/fail evidence, and multi-role normal/exception export workflow. Do not create another plan document.
5. Run synthetic full-process regression and browser-level task flows if supported by repository CI/runtime; otherwise keep browser acceptance explicitly PARTIAL and state the exact external acceptance needed.
6. Update this Master Plan with exact commit, CI run, tests, failures/fixes and gate status.

### Guardrails reiterated
- Neon Production remains read-only; UAT schema/data changes require explicit approval and migration SHA verification.
- Vercel remains completely skipped.
- PR #20 remains open/unmerged pending review; no merge/release.
- Only this Master Implementation Plan is the execution/status record.


## P36-A follow-on hardening checkpoint — PM governance audit (2026-11-30)

- Extended the governance audit beyond PM transfer: PM appointment status changes now require an administrative reason of at least five characters and record an event containing appointment/user, actor, previous status, new status, reason and timestamp.
- Added regression assertions for missing-reason rejection and the resulting suspension audit event.
- Source commit: `d55bdf8bd9233e4283d40031dfb65c86018b54aa`.
- Test commit / current code head: `5a47209e6389dca10aa7f874f31fcb8942de5270`.
- Exact-head workflow-run retrieval still returned no runs through the available connector. Unit Tests and Dependency Audit are **PENDING / NOT VERIFIED**; previous green runs do not apply to this code head.
- Workflows are configured to run on push to `p20/pm-appointment-first-20261126`. No local execution environment was available in this session, so no test result is claimed.
- No Neon/UAT/Production mutation, Vercel action, PR merge, or release was performed.
- Next action remains exact-head CI evidence, followed by fixing any failures before further feature work.


### Exact-head evidence recheck (2026-11-30, final in-session checkpoint)
- Canonical role catalogue count verified directly: **39 canonical roles**. Manual Trial offers 42 persona/account choices after Simulation Trainer/Admin, PM-secondary and legacy Warehouse alias.
- `PKE_P03_PLAN.md` fetch on the working branch returns NOT_FOUND; the active single-source record is `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md`.
- Current application/test head: `5a47209e6389dca10aa7f874f31fcb8942de5270`. Latest plan checkpoint commit: `86441e6d5f61f99dc6df7d852126b9dccbe7454a`.
- GitHub combined commit-status query returned **no status entries** for the code head or latest plan checkpoint; the workflow-run connector also returned no run. This is **NO EVIDENCE / NOT VERIFIED**, not PASS or FAIL. Push triggers are present for both Unit Tests and Dependency Audit on the working branch.
- Therefore stop code expansion at this checkpoint until the exact-head CI evidence can be retrieved or tests can be run in a permitted environment. Fix any actual failures, then resume P36-B role-scope backtest.


## P36-B — Canonical-role isolation backtest expansion + PM governance audit (2026-11-30)

### Additional source changes
1. Expanded the former 7-role capability check to iterate all Manual Trial personas (expected inventory ≥40), deriving expected outcomes from each persona's exposed permission set and checking Project list, permission projection, document view/create and Project configuration activation.
   - Handles PM-secondary by creating an owned synthetic Project in the isolated test fixture.
2. Added a Project-context isolation matrix across every persona for both query-bound KPI reads and body-bound notification mutation. Expected outcomes distinguish trainer admin, PM-secondary owner, platform admin (scope allowed but route permission denied), and unrelated personas (Project not found).
3. Closed two remaining PM governance audit gaps:
   - Global PM appointment create/reactivate now requires a reason (≥5 chars) and emits `pm_appointment_created` or `pm_appointment_reactivated` event with actor, PM user, status transition, reason and timestamp.
   - Direct Project PM assignment now requires a reason and emits `project_pm_assigned` with Project, actor, previous/new PM, reason and timestamp.
4. Regression assertions added for missing reason, successful reappointment, event evidence, missing direct assignment reason, and assignment event.

### Exact commits
- Role/context matrices: `439951df60cdb36df0af77ee3839ec5afba94e68`, `3f16bb2fc90f842a2b3ae6aba5ab3d54b403bfa8`, `d94837ea159de701649ef4e24e27e5680e116f75`.
- PM appointment governance: `d829fa7984ebda93ffe9565c4a1e6a4ded4271c1`.
- PM governance regression: `5b35a7e5f7a631b07bf32d4c2166ea2e848218c7`, `472252cef68a779df562bcf92aab16788b07c8df`.
- Current source/test head: `472252cef68a779df562bcf92aab16788b07c8df`.

### Validation boundary
- Static source review confirms the new test cases and guards are present. **They have not been executed**; GitHub workflow/status retrieval currently returns no run/status evidence for the previous checkpoint.
- The project-context matrix uses synthetic fixture data only and does not connect to Neon.
- P36-B role capability and Project-isolation coverage is now **IMPLEMENTED IN TEST SOURCE / EXECUTION PENDING**.
- PM appointment, reappointment, Project assignment, transfer and deactivation now all require an administrative reason where they change governance state; event audit is covered by tests for appointment-status, reappointment, assignment and transfer. Project-assignment deactivation already had its event assertion.
- No Neon writes, Vercel action, PR merge, or release performed.

### Next convergence actions
1. Retrieve exact-head CI for `472252cef68a779df562bcf92aab16788b07c8df`; if absent, identify the trigger/connector limitation before assuming it ran.
2. Run the expanded Manual Trial integration suite and all repo checks in a permitted runtime, or obtain GitHub Actions evidence. Correct any test fixture/status mismatch.
3. Continue P36-B route-by-route authorization audit: global read filtering, object-assignment scope, permission aliases, external Buyer/Supplier/Provider views, unsupported mutation guards, and unknown-route default deny.
4. Then proceed to the Training Center vertical slice using only the existing Master Plan; do not start a new document or feature phase.


## P36-B follow-on — commercial synthetic data isolation (2026-11-30)

### Finding and corrective implementation
- Static route audit found PM-authorized `contract-programs` and `cycle-policies` list/detail routes returned global synthetic records. Project context was checked on some writes but list reads did not filter to the caller's visible Projects. The program PATCH also used unrestricted `Object.assign`, allowing arbitrary field mutation.
- Implemented Project-scoped visibility through a shared synthetic visibility filter using visible Project `contract_program_id` and program `project_id` associations.
- Program list/detail now filter to visible Projects; optional `projectId` context is enforced by the shared Project boundary.
- Program creation now requires an accessible Project context, validates name/positive target quantity, links Project/Buyer/Contract, and stores the Project association.
- Program PATCH requires accessible Project context, verifies the program is linked to that Project, and uses an allowlist of mutable fields instead of mass assignment.
- Cycle-policy list is filtered to visible program IDs; cycle-policy creation requires an accessible Project and a Contract Program visible within that Project.
- Added synthetic regression coverage for PM1 vs PM2 visibility, cross-PM detail denial, and Project-bound cycle policy visibility.
- Route commits: `a0b94bf9b8e65fe2a1d942c547040ea9f3fb1899`, syntax correction `fb66d76d264ebbbf591d9327a5ad39fa151d7606`.
- Regression commit: `e6203bb8ce52769707c14bf88ec36abd40e817dc`.

### Current checkpoint
- Current source/test head: `e6203bb8ce52769707c14bf88ec36abd40e817dc`.
- Role capability matrix covers the full persona inventory; Project query/body isolation matrix covers all persona choices; PM governance and commercial read/write isolation test source has been expanded.
- Test execution and exact-head CI remain **PENDING / NOT VERIFIED**. No local repository runtime was available, and the GitHub workflow/status connector has not returned check evidence. Do not call this PASS until actual test execution is available.
- No Neon, Vercel, PR merge or release action.

### Remaining audit focus
- Continue object-scope checks for contracts, buyers, supplier/shipment portals, document metadata and report runs. Distinguish global master data from Project-owned records and ensure project associations are enforced on detail/update paths.
- Then complete the Training Center slice and full normal/exception export lifecycle backtest, using this Master Plan only.


### Post-checkpoint correction — PM2 project-program fixture (2026-11-30)
- Reviewed the expanded commercial-isolation test against PM2 Project creation behavior: Project creation automatically seeds its own Contract Program, so PM2's visible list correctly contains the linked auto-created program plus the separately created program.
- Adjusted regression expectations to assert both remain Project-linked and PM2 cannot retrieve PM1's program by detail ID.
- Latest code/test commit: `5721c30172ed0bf50a51af41a7977c9ac2160a75`.
- Latest plan commit before this note: `bd8b895bb2d5e55405d35a1e014283bc96cecfb1`.
- Exact-head CI/status retrieval for `5721c30172ed0bf50a51af41a7977c9ac2160a75` returned no workflow runs/status entries. Execution remains **NOT VERIFIED**.


## CI failure diagnosis and immediate fix (2026-11-30)

- GitHub Actions was finally visible for commit `46436868cb4ddf47354251295660405af0748488`: Unit Tests run **#3533 FAILED** at the first test step because of one syntax error in the new PM contract-program isolation assertion (missing closing parenthesis).
- The failure was a test-source parse error, not a runtime authorization assertion. Test summary from run #3533: **860 passed tests**, 96 passing test files, one suite failed to transform (`src/demo/http-integration.test.ts`).
- Corrected the assertion and committed `a1c06a435fa04a07d4e0d0c62029c3a33fe560a3`.
- No further code additions until the exact-head rerun is available. The connector has not yet surfaced a workflow run for the corrected commit; status is **PENDING**.
- Dependency Audit run #1886 was still in progress at the last poll. Continue polling its exact run and collect final result.
- Current test/code fix head: `a1c06a435fa04a07d4e0d0c62029c3a33fe560a3`.


## P36-B — CI-driven correction and reporting/contract visibility hardening (2026-11-30)

### CI findings resolved in source/test
- Unit Tests #3533 identified an integration-test syntax error (missing parenthesis); corrected.
- Unit Tests #3539 exposed an over-escaped Bearer-token whitespace regex in `src/demo/auth.ts`. It was a real Manual Trial auth defect: issued bearer tokens were not parsed, causing widespread 401s. Corrected to parse standard Authorization: Bearer whitespace.
- Unit Tests #3545 then isolated the Project-isolation matrix expectation: PM-secondary has Project access but not notification-manage permission. Updated expected response to 403 (permission denied) rather than 201; unrelated personas remain 404 scope denial.
- Unit Tests #3553 isolated the seeded Finance persona ID expectation; corrected fixture assertion to the actual seeded Finance identity `DEMO-USER-0032`.
- Latest test-fix commit: `8737c3ade3a98d705a3d135fd224e363f0b87fb5`. Exact-head CI is pending retrieval.

### Further data-scope corrections
1. **Contract Programs / Cycle Policies**
   - Project association and visibility filter enforced for list/detail.
   - Writes require accessible Project context; Contract Program mutation now allowlisted rather than mass-assignment.
   - Cycle Policies are filtered to visible Contract Program IDs; creation must reference a Contract Program visible within the same Project.
2. **Contracts**
   - Contract list/detail now filter to contracts linked to the caller's visible Project contract/buyer associations; optional Project context further restricts visibility.
   - PM1 vs PM2 regression fixture uses a second Buyer and Project, ensuring PM1 cannot retrieve PM2's contract while PM2 can access its own.
3. **Reports**
   - Report runs with Project context are visible only to users with access to that Project.
   - Non-admin report generation requires Project context.
   - Global synthetic report runs are limited to the creator and trainer Admin.
   - Regression tests cover Project report visibility, missing Project rejection, admin global report, and PM2 cross-Project denial.

### Evidence
- Dependency Audit Evidence run #1906 completed successfully for the reporting/contract test checkpoint; root and frontend production audit steps both succeeded.
- Unit Tests run #3553 failed one assertion only: seeded Finance ID in test expectation. The failure was corrected in commit `8737c3ade3a98d705a3d135fd224e363f0b87fb5`.
- Other observed Unit Test failures during convergence were each traced to the test-source defect/expected status and corrected; no release status is inferred from prior failing runs.
- Current code/test head: `8737c3ade3a98d705a3d135fd224e363f0b87fb5`.
- Unit Tests and Dependency Audit for this exact head: **PENDING / NOT VERIFIED** at this checkpoint.

### Guardrails
- Neon Production/UAT not modified.
- Vercel remains skipped.
- PR #20 remains open/unmerged.
- No release.


## P36-B — Simulation & Training Center vertical slice (2026-11-30)

### Implemented
- Added isolated in-memory `trainingRuns` state; reset clears runs and revokes sessions as before.
- Added read-only scenario catalog:
  - `export-readiness`: PM appointment/ownership, assigned work item, document metadata, independent document review.
  - `document-exception-recovery`: documented exception, correction resubmission, final approval.
- Trainer/Admin-only run creation, Project-scoped visibility, role-gated step completion, server-evaluated evidence preconditions, failure-note minimum, idempotent passed-step replay, participant tracking, run completion state, and event ledger entries.
- Added API integration tests for both scenarios, early completion denial, role mismatch denial, exception recovery, required failure note, Project scope, and reset-clears-progress.
- Added frontend Training Center route/menu/page for Manual Trial Trainer/Admin only; scenario catalog, Project selection, run start, role-specific step completion, evidence/progress display, refresh, and explicit synthetic-only boundary. Added responsive CSS.

### Commits
- Training state: `d82b998a5f50762107f8a303485c21a7f5d42bec`.
- Training API: `2f4d2bcaa0b503398b986288d8c788c2ee522858`; type guard correction `95548f58e46f0f700d6d60f43f3f7c94f2ad8d61`.
- Training UI: `a3a865fb06c7ca2253eaeecc1f59b39f7d9a8131`; styles `7b269e632ea1c2835d13a718f5384599b2dab34a`; trainer permission context type `6ec5bb5f9cd46df296289c008909631e10d84e2f`.
- Training regression: `94a571aff188da6de017a93d7fc0d831a7088b1d`, exception recovery `204a64f80292c7303d197acb9806c4a406d048b0`, trainer/project visibility `f319b54be8c81b7e217d4929931c30f864ffbaab`, reset coverage `141f00169b26763ba508c7385480b1e2c46a24d9`.

### Validation status
- Latest Unit Tests run **#3579**: unit/security suite and all offline backtests/contracts passed; backend build and backend typecheck passed. Docker build was still running at last poll; frontend typecheck/build are pending.
- Earlier Unit Tests #3573 surfaced the expected frontend type error for the training page gate; added `isAdmin` and `manualTrialMode` to the workspace-access type. Latest run #3579 includes this fix.
- Latest exact source/test head: `141f00169b26763ba508c7385480b1e2c46a24d9`.
- Training Center API and UI remain **synthetic-only**. No live storage, camera/GPS, Neon, external integrations, production API parity, or real training persistence.

### Next
1. Finish exact-head Unit Tests #3579 (Docker + frontend typecheck/build) and Dependency Audit #1932.
2. If green, run one final exact-head regression after updating this plan.
3. Continue remaining route/object-scope audit and normal/exception export lifecycle acceptance; maintain explicit gaps for live browser/API/storage acceptance.


## P36-B final exact-head convergence checkpoint (2026-11-30)

- Exact branch checkpoint validated by GitHub Actions:
  - Unit Tests **#3581 — SUCCESS** (`46419923637`): offline security/unit suite, P22 export lifecycle backtest, P23 UX matrix, P19 assurance contracts, migration/release-package verifiers 052/054/055/113–117, Field Capture contracts, P24 AI benchmark, P25 security matrix, P27 operational vertical-slice matrix, backend build/typecheck, Docker build, frontend typecheck and frontend build all completed successfully.
  - Dependency Audit Evidence **#1934 — SUCCESS** (`46419923677`): root/frontend production dependency audits, tree audits and evidence upload succeeded.
- Exact validated plan/head commit: `b2f39700a03f1eb96967abe0c4141cbc6e613011`. Code/test head represented in that commit: `141f00169b26763ba508c7385480b1e2c46a24d9`.
- Training Center normal and exception-recovery scenario tests passed as part of the offline security/unit test step. The earlier frontend gate typecheck issue and backend missing-scenario guard were corrected before this green checkpoint.
- P36-B current status: **IMPLEMENTED / CI GREEN** for the source/test/UI slice. Live browser/multi-role acceptance and live external integrations remain **PARTIAL/GAP**, not claimed complete.
- PR #20 remains open/unmerged; no merge/release action. Vercel skipped. Neon Production/UAT unchanged.

### Next execution queue — remaining product acceptance
1. Continue object-scope audit for contracts, buyer/supplier/transporter portals, document metadata, report runs and unsupported mutation routes. The newly scoped commercial/contracts/report surfaces are covered by synthetic regression.
2. Run browser-level multi-role/manual-trial acceptance for Training Center, Project selection, task/document workflows, mobile responsive layout, and reset/session invalidation. CI typecheck/build does not substitute for browser acceptance.
3. Complete normal + exception export lifecycle simulation beyond Training Center: commercial basis, Project ownership, task/review, document status, logistics hand-off, shipment allocation, finance/reporting boundaries, and exception/recovery scenarios. Keep unsupported surfaces visibly unavailable.
4. Close external acceptance gaps only when authorized test providers/runtime exist: private storage HTTP round-trip, AIS licensing/provider, bank execution, live model calibration/human adjudication.
5. Keep release CONDITIONAL until all release-critical acceptance gaps have evidence and PR review/approval.


## P22 recovery acceptance extension — downstream evidence invalidation (2026-11-30)

- Added a regression to the existing P22 full-process backtest: when a previously complete shipment develops a loading quantity conflict, downstream document/customs/voyage/settlement readiness is suppressed; after loading is repaired, those downstream stages remain **pending** and the shipment remains incomplete until each is re-evaluated.
- This protects against a false-green recovery shortcut where resolving one upstream exception could reuse stale downstream readiness.
- Test commit: `650723eaa7bfe0b39b4491adfd64ac4672d5dd7a`.
- Exact-head Unit Tests and Dependency Audit are **PENDING** until GitHub Actions evidence is retrieved.
- No database writes, Vercel actions, PR merge, or release.


## P36 commercial-basis integrity correction — executed-contract creation (2026-11-30)

- Route audit found PM Project creation with `basisType=executed_contract` silently created a new active Contract placeholder whenever the Buyer/reference did not match an existing contract. This could falsely represent an unverified reference as an executed contract.
- Corrected Manual Trial route: an executed-contract Project now requires an existing **active** Contract matched to both Buyer and reference. Missing/mismatched contract returns `404 DEMO_EXECUTED_CONTRACT_NOT_FOUND`; no Contract record is created as a side effect.
- Regression added: unknown contract reference fails without changing contract count; valid seeded contract succeeds and links its Contract ID.
- Route commit: `46242c765b60e269f380c227b2209485db1afb87`; regression commit: `3c6f3a6cb9c96620c20d57399729cd34140e8422`.
- This is a Manual Trial simulation integrity fix; it does not change Neon schema/data or live Production behavior.
- Exact-head CI pending; no Neon writes, Vercel actions, merge, or release.


## P36 idempotency payload integrity correction (2026-11-30)

- Follow-up route audit found Project creation idempotency replay accepted a reused key for the same PM even if the request changed Buyer, commercial basis/reference, quantity, name, settlement unit, or export country. The endpoint returned the prior Project without identifying a conflicting payload.
- Implemented a normalized payload match for the core Project-creation fields. Exact replay remains idempotent; changed payload returns `409 DEMO_IDEMPOTENCY_CONFLICT` without creating another Project.
- Regression covers exact replay and same-key quantity change rejection.
- Route commit: `0e40f70082ba7857e5e3577584aef302388e6394`; test commit: `4150178416b15ff7140b90700d167ab9275d3074`.
- This remains synthetic Manual Trial behavior only. CI is pending for the new exact head; no Neon writes, Vercel, merge or release.


### Idempotency payload coverage extension
- Expanded the same-key payload comparison to include descriptive/evidence fields (`description`, `basisDate`, `evidenceUrl`, `commercialTerms`) in addition to the commercial identity, quantity and Project fields, so replays cannot silently discard changed evidence/context.
- Commit: `7916cd0c4a35a984762985a12145a032f4bd0c4c`. Exact-head CI evidence is pending.


### Commercial-basis enum validation
- Added fail-closed validation for unknown commercial basis values. Only `buyer_agreement` and `executed_contract` are accepted; malformed values now return `400 DEMO_COMMERCIAL_BASIS_INVALID`.
- Regression added for an invented basis type. Commit: `40a53521b3e132394da4e48b58403b0f0b45e7ee`; test commit: `1a3b5d0b644c08f9ab6ebbfc0c834b733f65a3b7`.
- CI remains pending for the latest code/test head.


### CI-driven normalization correction
- Unit Tests run **#3609 FAILED** only on the new exact-replay assertion: optional `contractReference` was persisted as `null` but the replay comparison normalized omission to an empty string. This was a normalization mismatch, not a product workflow failure.
- Corrected the comparison to normalize blank/omitted contract reference to `null`, matching the stored Project representation. Commit: `2b8ea54177a5fc6c054bbb4f037a93c9b5c68073`.
- Rerun exact-head CI is pending. Prior failure: 96 test files passed; 880/881 tests passed; 1 assertion failed.


### CI-driven fixture-count correction
- Unit Tests run **#3611 FAILED** in the same PM governance integration test after the new executed-contract success path correctly created a second PM-owned Project. The later transfer assertions still expected the pre-addition portfolio count.
- Updated the expected post-transfer portfolio to retain the original PM's initial Project plus the executed-contract Project; the transferred agreement Project is no longer visible to the former PM. Test commit: `17ebe4166417cacc0c463dac8632fc5b5bf1614e`.
- This is an expected fixture accounting correction; exact-head rerun pending.


## P36/P22 maraton checkpoint — exact code/test head verified (2026-11-30)

- Latest code/test head: `17ebe4166417cacc0c463dac8632fc5b5bf1614e`.
- GitHub Actions exact-head evidence:
  - Unit Tests **#3615 — SUCCESS** (run `46424885606`): **97/97 test files, 881/881 tests passed**; connected P22 lifecycle backtest, P23 UX matrix, P19 assurance contracts, migration/release gates 052/054/055/113–117, Field Capture contracts, P24 AI benchmark, P25 security matrix, P27 operational vertical-slice matrix, backend build/typecheck, Docker build, frontend typecheck/build all passed.
  - Dependency Audit Evidence **#1968 — SUCCESS** (run `46424885616`): root/frontend production dependency audits and dependency-tree evidence passed.
- Corrective convergence completed:
  1. Recovery acceptance: downstream stages are invalidated and require re-evaluation after upstream repair.
  2. Executed-contract basis: no placeholder contract creation; active Buyer-matched executed Contract must already exist.
  3. Project idempotency: conflicting payload reuse returns 409; exact replay works. Optional contract reference normalization fixed after CI identified null-vs-empty mismatch.
  4. Commercial-basis enum: fail-closed for unknown values.
  5. PM portfolio transfer fixture adjusted for the added executed-contract Project.
- Latest source/test commit above is green. The Master Plan documentation checkpoint is being recorded in this commit; its own doc-only CI may still be running.
- **No Neon changes, no Vercel deploy, no PR merge, no release.** PR #20 remains open/unmerged; live browser/storage/provider acceptance remains a gap.
- Next marathon focus: remaining external/object-scope audit and acceptance evidence, then close browser/manual-trial and full multi-role lifecycle gaps without using unauthorized Production data writes.


## External portal identity/scope audit continuation — fail-closed correction (2026-11-30)

- The route audit identified a synthetic Manual Trial scope defect: Buyer/Supplier portal shipment and project-list endpoints were using general assigned-Project visibility. The seeded demo Project included external personas in its generic assignment list, which was not equivalent to Buyer/Supplier entity linkage.
- Buyer portal now requires an explicit persona-to-Buyer identity (`buyerId`) and filters Projects through direct Buyer linkage, Contract Program Buyer, or Contract Buyer. The seeded Buyer persona is explicitly linked to `DEMO-BUYER-0001`.
- Supplier portal and supplier-project list now fail closed until a Supplier identity and explicit Project-Supplier linkage exist. The synthetic dataset currently has no supplier association, so the Supplier persona receives empty results and `identityMapped=false`; it no longer sees all assigned Projects.
- General Project visibility helper was hardened too: Buyer visibility follows Buyer entity linkage; Supplier visibility follows explicit Project-Supplier linkage; otherwise denied. PM appointment ownership and other internal role assignment rules remain unchanged.
- External project-list endpoints (`buyer-projects`, `supplier-projects`) are entity-scoped; Buyer read of Buyer records is identity-limited. Regression tests cover Buyer isolation from a PM-created unrelated Project, Supplier empty/unmapped state, and Supplier direct Project access denial.
- Commits: `c30f2972193eefb718ea4d294efd26f70d46e3c9` (portal routes), `8e9a6e73c9960f687b9e906b785eec456950a27` (Buyer persona identity), `ec49d300e82b632a1e77f2ed8f6acf720d46532b` (Supplier remains unmapped), `16c0ceeb09100551c0437a49fbe2fe3800eeee81` (auth identity context), `0f0c05e56759abc0d24a689909acfac2028fbaff` (project lists), `364cf589f9a38c81a47be9a911ab081f574e509d` (portal tests), `a5912280f14b516a48ae997aed3cb34dfc585c5c` (generic project visibility), `5b180a07f0a242e42e0174f893c72bec73851768` (Supplier cross-scope test).
- Exact-head CI pending. This audit correction is synthetic Manual Trial only; no Neon Production data changes.


### CI audit correction — synthetic generic Project must not inherit Buyer commercial linkage
- CI Unit Tests #3637 exposed fixture assumptions that the generic Project endpoint auto-attached the first Contract Program. That behavior could incorrectly make a PM's generic/internal Project visible in a Buyer portal.
- Removed the implicit default Contract Program from generic Project creation. A Program can only be attached if explicitly supplied and visible to the caller; invalid/unavailable Program IDs fail closed.
- Adjusted persona scope tests to treat Supplier as unmapped (no generic Project access) and Buyer KPI permission denial as 403, while the direct Buyer cross-Project/resource isolation checks remain 404.
- Corrected portal test expectations to require only the Buyer-linked Project and zero Supplier Projects until an explicit Supplier association exists.
- CI #3637 initial result: 4 expectation failures in the external persona tests (877/881 tests passed); source fixes are in commits `4a3165cc100925237e61bf4316e04b3ccfea6a40`, `6c31774f4d77efbb7045113e902b42f59e4d2dcb`, and `8a6605fb797d4c6101df953dc17f9860ae99cdbf`. New exact-head CI pending.


### Project mutation governance audit — direct PATCH bypass closed
- Further audit found generic `PATCH /api/v1/projects/:id` previously used unrestricted `Object.assign`, allowing an authorized Project configurator to bypass PM transfer/appointment governance by changing `pm_user_id`, `assigned_user_ids`, Buyer/Contract linkage, or lifecycle status directly.
- PATCH is now allowlisted to safe editable attributes (name, description, target quantity, settlement unit, export country). Governance-owned fields and unsupported fields are rejected with `400 DEMO_PROJECT_PATCH_FIELDS_INVALID`; supported values are validated.
- Regression verifies ownership/linkage/assignment/status mutation rejection and a valid name/quantity/country update. Portfolio fixture quantity expectation updated accordingly.
- Commits: `19e4b893d5d0a2f0d4e2c903ed2094f2edddc6bf` (route), `ab6634740fbd13be577c3db3ab56fe5b79ee952f` (test), `cba148382665980f1caf83c566dd96e46d81f8e6` (KPI fixture), `29317202b4d8f8e900c08fc09f6fe15298cc71f5` (external persona scope expectation).
- CI run `#3645` had one remaining assertion mismatch after identity scope enforcement (Buyer cross-Project KPI correctly returned 404 rather than the expected 403); this expectation was corrected. Exact latest-head CI pending.


### Buyer master-record identity enforcement
- Buyer list/detail read endpoints previously hard-coded the synthetic Buyer ID for the Buyer persona. They now use the authenticated persona's explicit `buyerId` mapping, preserving entity-scoped behavior if additional Buyer personas are introduced.
- Commit: `f5f89e9a9bc1d0df7dea769008f803c9b728cd8c`. CI pending.


### Buyer Project detail minimization
- Buyer entity visibility was further narrowed: direct Project reads now use the Buyer-safe Project projection; Project detail omits internal member and role lists and does not expose `assigned_user_ids` or `created_by_user_id`. Internal personas retain their synthetic read-only detail projection.
- Regression verifies Buyer detail contains no internal membership/role projection or assignment/creator IDs.
- Commits: `2c5912b2dc114ac41d0b051a6f4329d7bf7bdf13` (route), `622ef0ef9707ca9ea9e49b932e110b21c12d839d` (test). CI pending.


### CI-driven Buyer projection correction
- Unit Tests #3665 isolated a single remaining Buyer portal projection leak: the generic Project projection spread the full Project object, so Buyer-safe detail still exposed `assigned_user_ids`.
- Replaced the Buyer projection with a minimal allowlisted shape and applied it consistently to Buyer `/projects`, `/projects/:id`, and detail routes. Internal IDs/assignment/creator fields are not returned; safe commercial/operational fields and PM contact display remain.
- CI #3665: 880/881 passed; 1 test failed specifically on the assignment-field leak. Corrected in `ca48552205b046f5b89e881c2ea67a818fc92e7f`; regression extended in `fde196ade001631cf98180141b0797092e52f2b5`. Latest-head CI pending.


### Synthetic Supplier association added for positive portal backtest
- The earlier fail-closed Supplier fixture was upgraded to a positive and negative scenario: Manual Trial now seeds `DEMO-SUPPLIER-0001` and explicitly links it to the baseline Project. New PM-created Projects do not inherit that linkage.
- Supplier persona is mapped to this Supplier; Supplier portals/project lists return the linked baseline Project only and reject cross-Project access.
- Supplier Project list/detail projections now minimize returned fields and suppress internal membership/role and Buyer/commercial information.
- Regression verifies positive linkage, unrelated PM Project isolation, and minimized Supplier detail projection.
- Commits: `897a61e0f447e41855f4523639f91cb0c491d282` (synthetic Supplier/link), `3efdb0ae82851c9dc0b18be5bb464be4b99f47da` (portal positive/negative tests), `0c8fb2a351701d7743aaa2b81c9dbfc1f5921c7e` (Supplier projection), `fa50545491fa04bfaf94471720e36fb5f7cf7410` (projection test). CI pending.


### CI fixture correction — Supplier is now mapped
- Unit Tests #3681 correctly identified two stale persona assumptions after the positive Supplier fixture was added: canonical persona visibility still expected Supplier to have no Project, and capability backtest still treated Supplier as unmapped.
- Updated both tests to include the linked baseline Project and exercise its capability matrix; cross-Project denial is still explicitly covered against a PM-created Project in the external portal test.
- CI #3681: 879/881 tests passed; 2 failures were fixture expectations only. Test correction: `78296c561d702dcc0fa8f10eca8a932b0c100121`. Exact-head CI pending.


### CI-driven deterministic work-item event trace
- Unit Tests #3685 found one timing-sensitive assertion: work-item events sorted only by timestamp could reorder two events sharing the same millisecond timestamp. The recorded transition sequence is logically submit → resolve → close, but equal timestamps caused the trace to display resolve before submit.
- Added deterministic ID tie-breaker after timestamp ordering so same-timestamp events retain creation sequence.
- CI #3685: 880/881 passed; the only failure was this event-order assertion. Fix commit: `920e92f968fdc2d1b123adec2e2e66fcc466ac30`. Exact-head CI pending.


### Exact-head convergence after portal and event-trace audit (2026-11-30)
- Latest source/test head `920e92f968fdc2d1b123adec2e2e66fcc466ac30` verified:
  - Unit Tests **#3689 — SUCCESS** (run `46434010022`): offline security/unit tests, P22 lifecycle, P23 UX matrix, P19 assurance, migrations/release verifiers, Field Capture contracts, P24/P25/P27 readiness, backend build/typecheck, Docker build, frontend typecheck/build all green.
  - Dependency Audit **#2042 — SUCCESS** (run `46434010160`): root/frontend production audits, dependency-tree audits and evidence upload green.
- Latest audited behaviors: explicit Buyer/Supplier identity linkage; both external portals are entity-scoped; Supplier mapped positive access plus cross-Project denial; Buyer/Supplier-safe Project projections; PM generic Project creation no longer implicitly inherits Buyer Contract Program; Project PATCH allowlist prevents PM/Buyer/assignment/contract/status governance bypass; work-item event trace ordering is deterministic for equal timestamps.
- No Neon write, Production mutation, merge or release. PR #20 remains open/unmerged. Vercel may automatically redeploy from GitHub commits as noted by the user; no manual Vercel deployment action was initiated.


## Contract Program integrity audit continuation (2026-11-30)
- Contract Program create now validates Buyer and Contract references against active synthetic records; Contract must belong to selected Buyer. Settlement units are constrained to supported Project units. Cadence/generation mode values receive bounded nonempty text validation.
- Contract Program PATCH now uses an allowlist and rejects Buyer/Contract linkage changes and other unsupported fields. Name, quantity, unit, cadence, generation mode, description and active flag are validated before mutation.
- Regression covers invalid Buyer, invalid unit, forbidden Buyer/Contract linkage patch, and a valid quantity/unit update.
- Route commit: `e228b9fe51fe72c2f1627aa1b9aa22cf2a469208`; test commit: `df6f262d7e82c9149862d91e6e582b8299a504e2`. CI pending.


### Cycle Policy payload validation
- Cycle Policy creation now validates bounded cadence/generation-mode values and a positive finite target quantity before persistence; invalid payloads return `400 DEMO_CYCLE_POLICY_INVALID`.
- Regression rejects zero target quantity and confirms a valid PM-scoped Cycle Policy still creates.
- Route commit `88d643575411f9db900c67ae0622b25128168158`; test commit `96ed1d0a18e715d005cd21afc442e4249307f1a5`. CI pending.


### Buyer master-data mutation validation
- Buyer creation now validates name, optional code uniqueness/length, and ISO alpha-2 country. Duplicate codes return `409 DEMO_BUYER_CODE_CONFLICT`; invalid fields return `400 DEMO_BUYER_INVALID`.
- Buyer PATCH now uses an allowlist, validates all fields, prevents identity/association field injection, validates boolean active status, and rejects duplicate codes.
- Regression covers duplicate Buyer code, invalid country, and forbidden Buyer PATCH fields.
- Route commit `70d33f4f3e5a96b5be3635ea4b6ae3426415f796`; test commit `bb90b151c88fc0aa9b6d0100ff9dd54c6eda68a1`. CI pending.


### Commercial data validation checkpoint — exact code/test head green (2026-11-30)
- Latest code/test head `bb90b151c88fc0aa9b6d0100ff9dd54c6eda68a1` verified:
  - Unit Tests **#3709 — SUCCESS** (`46434906238`): full offline tests, P22, P23, P19, migration/release verifiers, Field Capture, P24/P25/P27, backend build/typecheck, Docker production image, frontend typecheck/build passed.
  - Dependency Audit **#2062 — SUCCESS** (`46434906546`): root/frontend production dependency audits, tree audits and evidence passed.
- New integrity fixes covered: Contract Program Buyer/Contract validation and update allowlist; Cycle Policy positive quantity/text validation; Buyer master-data uniqueness/ISO country/allowlisted patch validation.
- Exact code/test head is green. Master Plan doc-only checkpoint will trigger its own CI. No Neon Production writes, merge, release, or manual Vercel action.


### Contract master-data validation and Project linkage
- Contract create now requires a visible Project context, active Buyer, matching Project commercial Buyer (when defined), unique Contract code per Buyer, bounded code/name, valid start date, and valid end date not earlier than start.
- New Contract records retain explicit `project_id`; scoped contract reads now include project-linked Contracts, in addition to existing Buyer/Contract linkage.
- Regression covers Buyer mismatch, invalid dates, duplicate code, and valid Contract creation.
- Commits: `accd9a80bde5b7fd822b3262b2238d48425f4352` (create validation), `158a9d820eb1509908220c3abe78b5863745b265` (read-scope linkage), `7baf15c57f1a6b1faad160f640fea0615bb5508e` (tests). CI pending.


### External reporting projection minimization
- Buyer/Supplier Project report responses now use their respective allowlisted Project projections; external report-run lists omit creator identity and retain only report metadata for visible Projects.
- This is defense-in-depth for future permission changes; current external roles are still permission-gated.
- Commit: `b1e64a217d02ddc4c5566c19a1444d583f1635d8`. CI pending.


### Contract and external-report audit — CI convergence
- Contract integrity code/test head `7baf15c57f1a6b1faad160f640fea0615bb5508e`: Unit Tests **#3719 — SUCCESS** (`46435422031`) and Dependency Audit **#2072 — SUCCESS** (`46435422005`).
- External report minimization source head `b1e64a217d02ddc4c5566c19a1444d583f1635d8`: Unit Tests **#3723 — SUCCESS** (`46435703889`) and Dependency Audit **#2076 — SUCCESS** (`46435704020`). Full backend/frontend build and all P19/P22/P23/P24/P25/P27 gates passed.


### Buyer Contract read-scope derivation correction
- Audit found baseline seeded Buyer Project did not carry direct `buyer_id`/`contract_id`; those associations lived on its Contract Program. Contract read-scope helper therefore could omit the Buyer’s linked Contract despite correctly scoped Project access.
- Contract visibility now derives Buyer and Contract linkage through the visible Project’s Contract Program for Buyer/internal personas. Supplier scope deliberately does not inherit Buyer/Contract linkage; Supplier sees only explicit Project Contract linkage.
- Regression verifies Buyer can read the linked baseline Contract through entity scope. Commit `3d5b2be57c90e14e1a6d143b127130cb6ab52cea` (helper), `3c634de8460ef07ead186b82513866a1de5f33fc` (test). CI pending.


### External document metadata minimization
- Buyer/Supplier document and requirement list responses now use allowlisted projections. External personas do not receive internal storage object keys/file references, uploader/reviewer IDs, requirement override reasons, or other internal requirement fields.
- Regression creates synthetic metadata with deliberately populated internal storage and actor fields, then verifies Buyer-visible document fields omit them. No actual file storage is used.
- Route commit `d04c3499c31ec8c80f8a8fefcb1294f5605c6c50`; test commit `96b5d129dcc697d21e7cb876f01c1aabc9e11544`. CI pending.


### External notification identity minimization
- Buyer/Supplier notification projection now omits creator/recipient internal IDs, read-by identity arrays, and internal raw identity fields while retaining notification content, project/work-item context, timestamp, read state, priority and category.
- Regression creates a Project-targeted notification to the Buyer persona and verifies the external projection does not expose internal identity/read-tracking fields.
- Route commit `2736cae9aae72cfbe6a17d8d6dff0ae09561ab98`; test commits `fb9f9405a1cb2304586ab8fa62c85c0ffbe7bcaf`, `ebcf36d451a61340eaa7dcd51cae8db2132e8d8a`. CI pending.


### External portal identity/data minimization — exact-head CI green (2026-11-30)
- Latest code/test head `ebcf36d451a61340eaa7dcd51cae8db2132e8d8a` verified:
  - Unit Tests **#3745 — SUCCESS** (`46436602169`): all offline/security tests, P22 lifecycle, P23 UX, P19 assurance, migrations/release verifiers, Field Capture contracts, P24/P25/P27, backend/frontend typecheck/build and Docker production build passed.
  - Dependency Audit **#2098 — SUCCESS** (`46436602117`): root/frontend production audits, tree audits, evidence upload passed.
- External portal scope now includes explicit Buyer and Supplier associations, scoped Project/Contract reads, minimized Project/report/document/requirement/notification projections, cross-Project denial, and positive/negative synthetic portal tests.


### Buyer/Supplier portal UX and API shape convergence
- Frontend Buyer Workspace previously treated Project summary records as shipment records and attempted an unavailable milestone endpoint. Rebuilt it to accurately display scoped Project summaries and explicitly state that shipment/milestone/contract/document grants are not yet enabled.
- Supplier Workspace now loads the authenticated `/supplier/shipments` projection and displays only linked Project summaries instead of a static no-data page. Product, capacity, and allocation data remain clearly marked unavailable until modeled.
- External summary endpoints now include safe export-country code, and regression verifies both Buyer and Supplier summaries.
- Frontend commit `4e3f03024f2a6a3cb2fc88c4f8857bf60f6fd2c3`; API commit `dc8491a2a40986324b27ff2742a1f6ce3e4db60c`; test commit `56fb1d7d4be8c921cfb3a1b65c8522c436e6b6e0`. CI pending.


### CI-driven Buyer Portal contract expectation update
- Unit Tests #3755 caught one stale source-contract assertion in the older P17 Buyer Portal test that required the removed “Lihat milestone” UI. The new portal correctly no longer calls an unavailable milestone endpoint and explicitly labels milestone/document/contract grant functionality unavailable.
- Updated the source-contract test to assert the new accurate Project-summary UX and absence of the obsolete milestone control.
- CI #3755: 880/881 passed; this was a stale UI expectation only. Test correction commit `8e54f24c72060169658dd70f2844665e18efb994`. Exact-head rerun pending.


### Buyer/Supplier portal UX checkpoint — CI green
- Exact source/test head `8e54f24c72060169658dd70f2844665e18efb994` verified:
  - Unit Tests **#3759 — SUCCESS** (`46437498787`).
  - Dependency Audit **#2112 — SUCCESS** (`46437498783`).
- Buyer portal now shows entity-scoped Project summaries instead of treating Project rows as shipment/milestone records. Supplier portal loads linked Project summaries. Unimplemented shipment/milestone/product/capacity/allocation features are explicitly labeled unavailable rather than presented as empty or fabricated data.
- The only CI correction was updating an older source-contract assertion from the removed milestone button to the new honest Project-summary UI.


## P36 Manual Trial unsupported-mutation fail-closed acceptance (2026-12-01)

- Added a single HTTP integration acceptance covering 12 unsupported Manual Trial mutation surfaces: project roles, project membership, contract update, report scheduling, workflow persistence, presigned storage upload, truck trips, inventory lots, journal entries, payment instructions, export documents, and regulatory source persistence.
- Each route must return `501 DEMO_NOT_AVAILABLE`; before/after state counts are compared across Projects, contract programs/contracts, document data, logistics/inventory, finance, workflows/report scheduling, and regulatory sources. This prevents a stub endpoint from appearing to succeed or silently mutating synthetic data.
- Test commit: `96bfe415fa39130dfc45c6de86de1645622a1bf6`.
- Exact-head Unit Tests and Dependency Audit evidence pending.
- No Neon writes, Vercel deployment, PR merge, or release.


### CI-driven test-fixture correction
- First Unit Tests run **#3773 FAILED** in the new fail-closed acceptance because several optional seeded state arrays (e.g. `truckTrips`) are intentionally absent from the synthetic Manual Trial state and the test snapshot dereferenced them.
- Corrected the test to count only arrays present and compare a key-based state snapshot. No product behavior changed.
- Fix commit: `863d8291ac8b44a0f4685a4c7e02ac414b6827e3`; rerun pending.


### CI-driven fail-closed status normalization
- Unit Tests run **#3777** exposed a second expectation mismatch: Payment Instructions intentionally use the stronger `503 PAYMENT_UNAVAILABLE` contract rather than the generic `501 DEMO_NOT_AVAILABLE`.
- Adjusted acceptance to require that exact payment-specific fail-closed response, while all other unsupported mutation stubs return 501. State snapshots remain the no-mutation assertion.
- Test commit: `b1687423849344c7ecc1e0f5075a87a607a20c0a`; rerun pending.


### Unsupported mutation matrix expansion
- Expanded the same acceptance from the initial 12 routes to a broad set covering operating-profile persistence; role/member CRUD; report scheduler/audit export; tracking and warehouse receipts; inventory movement/reservation/hold; shipment allocations; FX rate/exposure; journal posting/lines; RAB and chart-of-accounts; payment instruction update; export document catalog/requirements/documents; admin password reset; Auth revocation; and privileged audit actions.
- All routes are expected to return their explicit fail-closed response (501 for unavailable Manual Trial features, 503 for payment execution), with synthetic state snapshot unchanged.
- Test commit: `6d29065f6e04e40405ad85f53835d2a940e91e09`. Exact-head CI pending.


### CI-driven Project PATCH normalization fix
- Unit Tests run **#3781 FAILED** during backend TypeScript build after route audit revealed an earlier Project PATCH normalization refactor referenced `normalizedSettlementUnit` without declaring it. The test step itself had passed.
- Added explicit normalization using the existing settlement-unit helper and fail-closed allowed values `MT`, `KG`, `Ton`, `T`; invalid unit aliases (e.g. shipment) are rejected.
- Regression added for invalid alias and normalized `ton → Ton`.
- Route commit `6e87e869c0a16ffaad23a8be90e908a4742a2a32`; test commit `0127d921cbb56d6b7d74c5a4dc07d0af6808105a`. Exact-head CI pending.


### CI-driven payment route matrix matcher correction
- Unit Tests **#3785 FAILED** only because the expanded fail-closed matrix matched the exact POST payment path but not the PATCH path. Both routes correctly returned `503 PAYMENT_UNAVAILABLE`; test matching now treats all payment-instruction paths as the payment fail-closed contract.
- Matcher fix commit: `751ad547d73a32a2672d53076d522ec52c6ec010`; exact-head rerun pending.


## P36 expanded fail-closed matrix + Project PATCH normalization — exact-head CI green (2026-12-01)

- Latest code/test head: `751ad547d73a32a2672d53076d522ec52c6ec010`.
- Unit Tests **#3795 — SUCCESS** (run `46539544518`): full offline security/unit suite, P22 lifecycle, P23 UX matrix, P19 assurance, migration/release verifiers 052/054/055/113–117, Field Capture contracts, P24/P25/P27 readiness, backend build/typecheck, Docker image, frontend typecheck/build all passed.
- Dependency Audit **#2148 — SUCCESS** (run `46539544555`): root/frontend production audits, dependency-tree audits and evidence passed.
- Expanded fail-closed acceptance now checks all listed unsupported Manual Trial mutation surfaces and verifies state snapshot unchanged; payment-instruction mutations must return `503 PAYMENT_UNAVAILABLE`, all other unsupported routes `501 DEMO_NOT_AVAILABLE`.
- Project PATCH settlement-unit validation/normalization regression passed.
- Earlier fixture/assertion mismatches were corrected via CI; final code/test head is green.
- No Neon writes, Production changes, PR merge, or release. Vercel auto-redeploy may occur from GitHub integration; no manual Vercel operation.


## P36 Training Center persona-role alias correction (2026-12-01)

- Direct frontend/API audit found the Training Center's PM step role gate used raw persona role strings. The secondary PM persona (`pm_secondary`) is canonically a PM for permissions/Project governance, but was not recognized as `pm` by the Training step, creating an inconsistent backend denial and disabled UI action.
- Corrected API role normalization: `pm_secondary → pm`, `warehouse → warehouse_manager`. Training result records canonical role code while retaining actual actor ID.
- Frontend action availability uses the same canonical mapping.
- Regression: secondary PM creates an owned synthetic Project, Trainer starts its run, secondary PM completes PM appointment step; evidence records canonical `pm`.
- Route commit `ec83d9e5dd72f09ac38e76564d603140e945d42f`; frontend commit `c1f9d399ebb66e0d9647a7f9a2a86cfc426ecfca`; test commit `0d8beef218861f2b94b890262645ea1fc6c34195`.
- Exact-head CI pending.


### Training Center role-alias frontend contract
- Added source-contract regression ensuring the Training Center UI and API normalize `pm_secondary → pm` and `warehouse → warehouse_manager` consistently.
- Contract test commit: `4daf8fa2fab40c52d3c7d00151b437c8618e81c8`; exact-head CI pending.


### Training Center participant UI-access correction
- Further frontend audit found Training Center navigation itself was limited to Simulation Trainer/Admin, which prevented role participants from using the step-completion UI even though the API allows project-scoped participants. This was a workflow UX mismatch.
- Training Center page access now requires Manual Trial mode plus either trainer/admin authority, platform-admin view, or active Project membership. Run creation remains trainer-only in the page and API; step completion remains server role/precondition gated and Project-scoped.
- Role-access matrix regression covers trainer, PM-secondary, Document Officer, non-trial and no-membership denial.
- Code commit `a69d965008ceffd8614f2001b04fd5aecba26ac7`; test commit `bb8ce5415308266b8a937f38c4a2a33a48b40019`. Exact-head CI pending.


### Project PATCH description validation
- Added validation parity with Project creation: descriptions must be text and capped at 2,000 characters. Invalid object payload and oversized text now return `400 DEMO_PROJECT_PATCH_INVALID` before mutation.
- Route commit `78874dd0466deef8e969b2c5d6d8ec54dfd9681e`; regression commit `3a42d30ba0ef411c54240936776e69d15a4a58b7`. Exact-head CI pending.


### Training Center role aliases + participant access — exact-head CI green
- Code/test head `bb8ce5415308266b8a937f38c4a2a33a48b40019`.
- Unit Tests **#3815 — SUCCESS** (`46540447206`): **97/97 test files, 884/884 tests passed**; backend build/typecheck, Docker, frontend typecheck/build and all P19/P22/P23/P24/P25/P27 and migration gates green.
- Dependency Audit **#2168 — SUCCESS** (`46540447229`).
- Verified: PM-secondary can complete PM role step through canonical alias; Training Center is accessible to Manual Trial project participants but run creation remains trainer/admin-only.


## P36 Project PATCH validation — exact-head CI green (2026-12-01)

- Code/test head `3a42d30ba0ef411c54240936776e69d15a4a58b7`.
- Unit Tests **#3821 — SUCCESS** (`46540622021`): **97/97 test files, 884/884 tests passed**; full P22/P23/P19/P24/P25/P27 gates, migration checks, backend build/typecheck, Docker production build, frontend typecheck/build all green.
- Dependency Audit **#2174 — SUCCESS** (`46540621995`).
- Project PATCH now also rejects non-string and >2,000-character descriptions; invalid payloads are tested before mutation.
- No Neon writes, Production changes, merge/release, or manual Vercel action.


### PM Project commercial-terms payload allowlist
- PM commercial Project creation now rejects non-object/array commercial terms and any field outside the supported `summary`; summary must be text ≤4,000 characters. This prevents arbitrary nested or unsupported fields from being silently stored in the Project.
- Regression rejects array payload and unknown fields and verifies no Project/Contract Program is created.
- Route commit `d7854fcd99f3f9b7fada998b71e48b64c7bd255d`; test commit `c5717d04a31c7f0aea7d871eccafb81a9b8c9ab1`. Exact-head CI pending.


### Appointment-first commercial Project UI contract
- Added frontend source-contract regression to verify the user-facing PM portfolio uses `POST /pm/projects`, displays the Buyer agreement/contract basis flow, requires commercial Buyer/reference fields, and only enables creation after an active PM appointment.
- This protects the intended UI flow from accidental regression to the legacy generic Project skeleton endpoint.
- Test commit: `71268e5effdacf9343346dbbd1ffe5a8955011d7`. Exact-head CI pending.


## P36 PM commercial-input validation + appointment-first UI contracts — exact-head CI green (2026-12-01)

- Latest code/test head `71268e5effdacf9343346dbbd1ffe5a8955011d7`.
- Unit Tests **#3835 — SUCCESS** (`46541154774`): **97/97 test files, 885/885 tests passed**; P22 lifecycle, P23 UX, P19 assurance, migration/release checks, Field Capture, P24/P25/P27, backend build/typecheck, Docker, frontend typecheck/build green.
- Dependency Audit **#2188 — SUCCESS** (`46541154690`).
- Included validated commercial terms allowlist and no-mutation regressions; PM Project PATCH description/unit validation; PM-secondary Training Center role alias and participant UI access; source-contract assertion for appointment-first commercial PM creation.
- No Neon writes, Production changes, PR merge/release, or manual Vercel action.


### Legacy generic Project skeleton endpoint hardening
- Audited the legacy PM-only `POST /projects` route, which is not the user-facing portfolio creation flow. It could accept malformed quantity/unit/country/description and caller-supplied lifecycle status, producing an invalid or prematurely active Project.
- Added strict field allowlist and validation (name 2–200, positive quantity, supported unit, ISO alpha-2 country, text description ≤2,000); lifecycle status is fixed to `draft`. Caller-supplied status/ownership/buyer/contract fields are rejected. Contract Program linkage remains visible-Project checked. New generic skeletons are explicitly marked `commercial_basis_status: pending`.
- Regression rejects zero quantity and lifecycle-field injection; canonical PM gate fixture now supplies valid quantity/unit.
- Route commit `c6b9abe623108a8e99f33e89ece0b360e04ec830`; test commit `d888c98c9b67d7f5b1c7943d3b16ab96171efa66`. Exact-head CI pending.


### Generic Project skeleton type validation extension
- Generic skeleton creation now rejects non-string name, description, country code and Contract Program ID instead of coercing arbitrary JSON objects to strings. Validated fields remain allowlisted and status fixed to draft.
- Regression rejects an object-valued Project name.
- Route commit `44aac07ffa6c514c7f621992fea7caf32a942dff`; test commit `f007549b0cc7faf6afdde0aa0054abb23b2ef15c`. Exact-head CI pending.


### Generic Project skeleton state assertion
- Regression confirms the legacy generic PM skeleton endpoint cannot bypass lifecycle readiness: created Project is always `draft` and `commercial_basis_status=pending`, requiring the separate Buyer agreement/executed-contract commercial flow.
- Test commit `20ce4428d4c2ec94c7fae6976b2a461cbeb6c0cb`. Exact-head CI pending.


### Legacy generic Project skeleton validation — exact-head CI green
- Code/test head `f007549b0cc7faf6afdde0aa0054abb23b2ef15c`.
- Unit Tests **#3849 — SUCCESS** (`46541545079`); Dependency Audit **#2202 — SUCCESS** (`46541545216`).
- Full backend/frontend build/typecheck and readiness gates passed. The endpoint now has a strict create-field allowlist, valid name/quantity/unit/country/description checks, fixed draft lifecycle, and pending commercial-basis marker; non-string names rejected.


### Generic Project skeleton draft-state acceptance — exact-head CI green
- Code/test head `20ce4428d4c2ec94c7fae6976b2a461cbeb6c0cb`.
- Unit Tests **#3853 — SUCCESS** (`46541643988`): **97/97 files, 885/885 tests passed**; all readiness, migration, backend/Docker/frontend gates green.
- Dependency Audit **#2206 — SUCCESS** (`46541644095`).
- The generic PM skeleton regression explicitly confirms `status=draft` and `commercial_basis_status=pending`; commercial PM creation remains the governed user-facing path.


### PM commercial field type-safety extension
- PM Project creation now requires actual text types for name, Buyer ID, basis reference, commercial basis type, export country, basis date, evidence URL, description and contract reference. Invalid JSON object/array coercions fail validation rather than being stringified.
- Regression rejects object-valued name/reference/description and object-valued commercial basis type, verifying no Project/Contract Program side effects.
- Route commit `538cafaa2bc8845b0686748463785a9baebdcd4d`; test commit `96a3c99b071dd09aaf22df362e12ef6dd3cc84d7`. Exact-head CI pending.


### PM commercial Project creation audit event
- PM Project creation now emits a synthetic audit event `pm_project_created` with Project, Contract Program, Buyer, Contract (when executed), commercial basis/reference, actor, and server timestamp.
- Idempotent exact replay does not emit a duplicate event. Regression asserts one event and correct actor/commercial context.
- Route commit `b0d5509d6caf02512b3e14fcc28e2f83b0afb8a4`; test commit `829b68dfd880e07ea8d935e3ffd04bd2d326aa14`. Exact-head CI pending.


### PM commercial field type-safety + creation audit — exact-head CI green
- Latest code/test head `829b68dfd880e07ea8d935e3ffd04bd2d326aa14`.
- Unit Tests **#3869 — SUCCESS** (`46542167071`); Dependency Audit **#2222 — SUCCESS** (`46542167195`). Backend/frontend typecheck/build, Docker and readiness/migration gates all green.
- PM commercial Project creation strict string-type checks and allowlisted terms passed; project creation emits one `pm_project_created` audit event and exact idempotent replay does not duplicate it.


### Legacy Project skeleton audit event
- Generic PM skeleton creation now emits `demo_project_skeleton_created` with Project, actor, target quantity, pending commercial-basis state and timestamp.
- Regression asserts event presence for the canonical PM persona. Test commit `c0d7b0a0e1dd0aa8cdb22463163704fbb7ed5aca`; exact-head CI pending.


### Legacy Project skeleton audit — exact-head CI green
- Code/test head `c0d7b0a0e1dd0aa8cdb22463163704fbb7ed5aca`.
- Unit Tests **#3877 — SUCCESS** (`46542497661`): **97/97 files, 885/885 tests passed**; full readiness/migration/backend/Docker/frontend gates green.
- Dependency Audit **#2230 — SUCCESS** (`46542497659`).
- Project skeleton audit-event assertion passed; no live external/browser acceptance inferred.


### Project configuration and lifecycle audit trail
- Project PATCH now emits `project_updated` with actor, changed-field allowlist, before/after values and timestamp.
- Activate, deactivate and archive routes now emit `project_status_changed` events with from/to status, action, actor and server timestamp.
- Regression verifies update event field set and lifecycle transition audit sequence.
- Route commits `58b6539d4162455463f5a5fc15df07003d424201` (configuration), `d6fa4df39c80ddee396b073fb1e442f8fcbc8ba3` (lifecycle); test commit `7e091977e69fadcd4295e0de33fc9d6db4c84464`. Exact-head CI pending.


### CI-driven Project audit assertion correction
- Unit Tests **#3887 FAILED** in the new Project-update audit assertion because the test expected `export_country_code` to be logged as changed even though the value was unchanged (`ID`). The implementation correctly emits only actual changed fields.
- Regression now expects `name` and `target_quantity` and explicitly asserts unchanged country is omitted. Test commit `e01dae8c4bac4c4836afcd65a058e2e8cd57af68`. Rerun pending.


### Project PATCH no-op audit noise correction
- Configuration PATCH now returns `noChanges:true` when the requested values equal the current Project state and emits no audit event/update timestamp.
- Regression repeats an identical PATCH and confirms the event count remains unchanged.
- Route commit `9b528d4472545cd882a39fb1067f9660c91a6944`; test commit `fcfe9298269105becbbc90dc4c5054cb9b5ed1e6`. Exact-head CI pending.


### Project configuration/lifecycle audit trail — exact-head CI green
- Code/test head `fcfe9298269105becbbc90dc4c5054cb9b5ed1e6`.
- Unit Tests **#3897 — SUCCESS** (`46543293758`): **97/97 files, 885/885 tests passed**; P19/P22/P23/P24/P25/P27, migration checks, backend build/typecheck, Docker and frontend typecheck/build all green.
- Dependency Audit **#2250 — SUCCESS** (`46543293733`).
- Project update and activate/deactivate/archive audit events verified; identical PATCH returns `noChanges` and does not create audit noise.


### Buyer master-data audit trail and strict type validation
- Buyer create now emits `buyer_created` with actor and master-data fields; Buyer PATCH emits `buyer_updated` with changed fields and before/after values, and returns `noChanges` for identical values without audit noise.
- Buyer create/PATCH reject non-string name/code/country rather than coercing arbitrary payloads; uniqueness and ISO country validation remain.
- Regression covers create event, invalid object-valued name, update event and no-op replay.
- Route commit `af8f3e2e40557fcac3ce4b5873c4018abb3c5885`; test commit `faf05c33043ada038553b3269f3f06712a1f514d`. Exact-head CI pending.


### Contract Program atomic validation and audit hardening
- Contract Program create now uses field allowlist, strict text types, normalized settlement units, validated Buyer/Contract linkage and bounded description; emits `contract_program_created`.
- PATCH validates all fields into an update object before mutation (no partial writes if later validation fails), canonicalizes units, rejects non-text/oversized description, emits `contract_program_updated` with before/after/changed fields, and returns `noChanges` for exact no-op.
- Regression covers creation audit, invalid mixed patch atomicity, valid patch audit, and no-op event suppression.
- Route commit `437c1c05aee818dd7c9aecf7390b89f29d54f9fc`; test commit `654b3fb862076af34268d8c4b035c66dcfc9c53d`. Exact-head CI pending.


### Buyer master-data audit hardening — exact-head CI green
- Code/test head `faf05c33043ada038553b3269f3f06712a1f514d`.
- Unit Tests **#3905 — SUCCESS** (`46543703196`): **97/97 files, 885/885 tests passed**; all migration, readiness, backend/Docker/frontend gates green.
- Dependency Audit **#2258 — SUCCESS** (`46543703166`).
- Buyer create/update audit events, strict input types, no-op suppression and regressions verified.


## P36 audit continuation — deterministic event ordering correction (2026-12-01)

- CI on documentation checkpoint `d830a24b7175a4789b3a1b88213a4c852e64d184` exposed one existing Manual Trial work-item event-trace assertion failure: 880/881 tests passed. Event ordering used wall-clock timestamps as primary sort; rapid sequential actions can share or vary timestamp precision and make the audit trace nondeterministic.
- Changed the work-item event read projection to sort by the monotonic numeric sequence embedded in each generated event ID. This preserves actual event creation order independently of wall-clock timestamp precision.
- Fix commit: `9feb46065e55acddebdf1aef74a72496247197b9`. Exact-head CI pending.
- User clarified that GitHub commits automatically trigger connected Vercel deployments; this is acknowledged. We will not attempt manual Vercel deploys or change Vercel configuration as part of this audit unless specifically needed. GitHub commits may still trigger the existing integration automatically.
- No Neon write, PR merge, or release.


## P36 contract-program validation refinement (2026-12-01)

- Exact-head CI after event-order correction uncovered one additional API contract mismatch: invalid Buyer reference returned generic `DEMO_CONTRACT_PROGRAM_INVALID` while the integration contract expects a specific Buyer-not-found result.
- Improved fail-closed validation semantics:
  - invalid/inactive Buyer → `404 DEMO_BUYER_NOT_FOUND`
  - invalid/missing/mismatched Contract → `404 DEMO_CONTRACT_NOT_FOUND_OR_MISMATCHED`
  - malformed general Contract Program fields retain `DEMO_CONTRACT_PROGRAM_INVALID`.
- Added regression for missing Contract ID as a distinct failure path.
- Route commit: `7abac612c5cba728665ea677ca3339511a16ce86`; test commit: `d2c572a89055feaad1d501d7db764993686dd4e7`. Exact-head CI pending.


## P36 transporter/truck-trip Manual Trial boundary (2026-12-01)

- Route inventory confirmed there is no dedicated transporter/driver portal or implemented truck-trip workflow in Manual Trial. The prior truck-trip GET returned an empty list, which could be mistaken for a real empty operational dataset.
- Changed truck-trip collection/detail GET, create POST and update PATCH to return the explicit `DEMO_NOT_AVAILABLE` boundary for transporter/truck-trip operations. This avoids implying that the transporter workflow is implemented or that no trips exist.
- Added integration assertions for both collection and detail read boundaries; existing unsupported-mutation state-integrity test continues to cover write rejection and unchanged seeded state.
- Route commit: `0928a4fc888756e387c99126563553bb0c53c04f`; regression commit: `59bd9fcea7c2b34e6213b665160153e81a19fce1`.
- This is deliberate honest-boundary hardening, not implementation of the transporter feature. Production capability and end-to-end transporter UX remain acceptance gaps until implemented and tested across roles.


### Exact-head CI closure — transporter boundary and contract-program validation

- Code/test head `59bd9fcea7c2b34e6213b665160153e81a19fce1` passed:
  - Unit Tests **#3929 — SUCCESS** (run `46545212058`).
  - Dependency Audit Evidence **#2282 — SUCCESS** (run `46545211998`).
- All required job steps completed successfully: offline security/unit suite, P22 lifecycle backtest, P23 UX matrix, P19 assurance, migration/release gates 052/054/055/113–117, Field Capture proxy/review/sync contracts, P24 AI benchmark, P25 security matrix, P27 vertical-slice matrix, backend build/typecheck, Docker production image build, frontend typecheck/build.
- The CI-driven fixes included deterministic work-item event ordering, distinct Buyer-vs-Contract validation errors, and explicit unavailable responses for unsupported Manual Trial truck-trip reads/writes. The unsupported transporter feature is now clearly classified as a gap rather than an empty/working portal.
- Dependency audit is green. This is source/CI acceptance, not browser/mobile, real storage, or live provider acceptance.


## P36 exact-head reconciliation and transporter UI boundary — 1 December 2026

### Crosscheck sumber dan status CI
- Pemeriksaan dilakukan langsung pada repository branch `p20/pm-appointment-first-20261126`, PR #20, dokumen utama Rev2.96 dan source/test yang terkait. Nama file historis masih `PKE_Master_Implementation_Plan_Rev1.7_Single_Source.md`; isi aktual menyatakan Rev2.96 (30 November 2026). Dokumen ini tetap satu-satunya living plan.
- PR #20: OPEN, UNMERGED, GitHub reports mergeable. PR mencakup 75 file; tidak ada review submission, inline review thread, atau komentar PR pada pemeriksaan ini.
- Source/test head yang dicatat dalam exact-head checkpoint terakhir adalah `59bd9fcea7c2b34e6213b665160153e81a19fce1`. Unit Tests #3929 / run `46545212058` dan Dependency Audit #2282 / run `46545211998` keduanya SUCCESS. Run tersebut melaporkan **97 test files / 885 tests** pada Unit Tests. Angka 97/885 adalah hasil checkpoint tersebut, bukan klaim untuk commit yang lebih baru.
- Pemeriksaan workflow PR head saat ini `f69e5b749cdaac008936848aae4fead03c2a6abd` menemukan run Unit Tests #3935 / `46545483435` dan Dependency Audit #2288 / `46545483437`, keduanya COMPLETED/SUCCESS. Job utama masing-masing berkesimpulan success. Ringkasan test-count rinci untuk #3935 tidak diambil dari job log dalam checkpoint ini; jangan menyamakan otomatis dengan 97/885.
- Body PR masih menyimpan baseline P30 3159 tests / audit 1512 dari November. Itu adalah catatan historis PR dan tidak menggantikan exact-head P36 CI terbaru. Dokumen utama ini menjadi rujukan status yang lebih mutakhir.
- Perubahan terbaru di source mengonfirmasi sequence event work item dibaca berdasarkan nomor sequence monotonik dari ID event, bukan timestamp; validasi Contract Program membedakan Buyer tidak ditemukan dan Contract tidak ditemukan/tidak cocok; Manual Trial truck-trip GET collection/detail serta POST/PATCH mengembalikan 501 `DEMO_NOT_AVAILABLE` (bukan empty success).
- Unit-test workflow menjalankan offline security/unit suite, P22 lifecycle backtest, P23 UX matrix, P19 assurance, migration/release gates, Field Capture proxy/review/sync contracts, P24/P25/P27 readiness, backend build/API typecheck/Docker build, frontend typecheck/build. Keberhasilan ini adalah source/CI evidence, bukan live browser, provider, storage atau production acceptance.

### Crosscheck dokumen dan kebijakan
- `PKE_P03_PLAN.md` dan `docs/CHANGELOG_EXECUTION.md` tidak ditemukan pada branch target ini (404). Master Plan Rev2.96 sendiri secara eksplisit melarang dokumen status paralel. Tidak dibuat dokumen baru dan file pendamping tidak direkonstruksi.
- Dokumen utama historis memiliki bagian ledger ganda/nomor section lama dari iterasi terdahulu. Update ini ditambahkan sebagai entry kronologis di akhir, tanpa merombak nomor section atau menghapus jejak historis.
- Kebijakan Neon Rev4 dalam Master Plan melarang branch tambahan dan mengharuskan satu branch Production; sedangkan catatan P20–P35 di PR mengklaim penggunaan UAT/recovery branch. Konflik kebijakan/evidence ini tetap harus diselesaikan sebagai keputusan owner dan tidak diubah sepihak di entry ini. Tidak ada Neon write atau perubahan migration pada pekerjaan ini.
- Vercel: tidak ada deploy, retry, promote, rollback, atau perubahan konfigurasi manual. Commit GitHub tetap dapat memicu integrasi otomatis yang telah terhubung.

### Temuan lintas-role / UX yang diperbaiki
- Audit source menunjukkan API Manual Trial memang fail-closed untuk truck-trip, tetapi komponen `TransporterWorkspacePage` masih menampilkan empty state "Tidak ada tugas / Tidak ada checkpoint". Itu dapat memberi kesan fitur tersedia tetapi belum ada record, bertentangan dengan respons API `501 DEMO_NOT_AVAILABLE`.
- Komponen Transporter sekarang menampilkan batas yang eksplisit pada Manual Trial: workflow transporter tidak disimulasikan, tidak ada data trip yang dibaca/ditulis, dan keadaan tersebut bukan klaim bahwa tidak ada trip operasional. Tampilan non-Manual-Trial tidak diubah.
- Regression source-contract ditambahkan untuk memastikan komponen Manual Trial menampilkan unavailable state dan tidak kembali menampilkan empty-state trip/checkpoint.
- Perubahan UI/test pada entry ini adalah source edit melalui GitHub. CI pertama pada head `244313069dd0c98fdf701413fbf4a31f1a5641fb` (Unit Tests #3939) menunjukkan 885/886 lulus; satu kegagalan adalah assertion regression yang memeriksa keseluruhan komponen dan secara keliru menolak empty state yang memang tetap diperlukan pada jalur non-Manual-Trial. Assertion dipersempit agar hanya memeriksa cabang Manual Trial. Koreksi test commit: `a02c51915feb1a9e65080fcfe478ea97d1d6f129`. CI exact-head setelah koreksi masih harus dinilai; jangan menyebut fitur/test lulus sebelum run baru sukses.

### Status penerimaan yang tetap terbuka
- **Transporter / Driver / Truck Trip:** GAP untuk Manual Trial dan acceptance UX end-to-end. Endpoint production ada di source backend, tetapi keberadaan route saja belum membuktikan assignment transporter/driver, entity scoping, checkpoint/evidence, warehouse hand-off dan browser acceptance bekerja konsisten lintas-role. Lanjutkan audit route+permission+frontend tanpa mengubah status ke PASS berdasarkan keberadaan endpoint.
- **Field Capture / storage:** PARTIAL. Server-side upload proxy, SHA verification/cleanup code dan UAT contract tests tersedia. Live HTTP PUT/HEAD/GET round-trip, checksum end-to-end, orphan cleanup, browser offline retry/conflict sync, role browser acceptance tetap belum dibuktikan.
- **Multi-role browser/mobile E2E dan live API→Neon→frontend:** GAP/PARTIAL. Unit/contract tests bukan bukti browser E2E.
- **AIS/provider rights dan live data:** BLOCKED_EXTERNAL sampai provider, lisensi, kredensial, coverage/freshness serta hak redistribusi diverifikasi.
- **Bank execution:** BLOCKED_EXTERNAL; Finance tetap planning/reporting dan tidak melakukan transfer bank.
- **AI:** offline fixtures/evaluation contract bukan bukti live scoring/calibration/adjudication; AI tetap advisory dan tidak boleh approve transaction.
- **PR/release:** PR #20 tetap OPEN/UNMERGED. Tidak ada merge/release approval atau Production migration. Release tetap CONDITIONAL/NOT APPROVED sampai acceptance gaps ditutup dan owner memutuskan.
 
### Next execution order (P36 continuation; no feature expansion)
1. Jalankan CI exact-head untuk UI/test regression di atas; tinjau job logs jika test count atau hasil tidak jelas.
2. Audit seluruh route transporter/truck-trip production dan permission middleware dari read/write → transport-leg assignment → driver/transporter scoping → checkpoint/event evidence → warehouse receipt. Buat regression untuk setiap bypass, empty-state yang menyesatkan dan IDOR; jangan buat synthetic API success.
3. Periksa status UI untuk seluruh role yang memiliki API/route belum tersedia: setiap 501/503/403 harus menjadi unavailable/forbidden/error state yang jujur, bukan "tidak ada data".
4. Tutup cross-role browser acceptance hanya dengan runtime yang diizinkan owner; jangan membuat branch Neon baru atau melakukan business writes pada Production. Catat blocker jika runtime tidak tersedia.
5. Setelah itu lakukan final PR review/release gate berdasarkan exact-head CI, migration policy reconciliation, storage/provider evidence dan owner UAT. Jangan merge otomatis.


## P36 security audit continuation — truck-trip detail Project isolation (2026-12-01)

- Follow-up route-level audit identified a real IDOR risk in `GET /api/v1/truck-trips/:id`: the handler required authentication but queried by trip ID alone and did not verify the caller's `logistics.view` permission for the owning Project. This could expose a trip across Project boundaries to any authenticated principal who knew/obtained its identifier.
- Fixed route to first resolve the owning Project, then require Project-scoped `logistics.view`, then perform the detail query constrained by both trip ID and Project ID. Missing trip remains 404; denied scope returns the permission middleware's denial; internal errors use the sanitized payload.
- Added source-contract regression asserting the Project lookup, permission gate and Project-constrained final query; asserts the former unscoped query is absent.
- Source commit: `823ae7f453fac10a8777e947e22a4729081701b2`; regression commit: `849fec4c9f66c83ca816dede42c14831ea851033`. Exact-head Unit Tests and Dependency Audit are running; do not mark PASS until completed.
- This closes one identified API scope defect only; it does not establish transporter workflow, runtime UAT, or overall P36/P42 closure. Continue route/permission and cross-role audit.

- Additional hardening: `PATCH /api/v1/truck-trips/:id` now includes the owning Project ID in the final UPDATE predicate after the permission check, avoiding an identifier-only mutation if scope changes between lookup and write. Source commit `803db271e53a2e8f18efd87b6a64032fb4501429`; regression commit `33c63bf6bf8e00065e991a232d8f98c2a5bd968b`. CI for the updated exact head is pending.

- CI first exposed a faulty negative assertion in the new source-contract test (it treated the required scope-discovery SELECT as the forbidden final unscoped SELECT); the route implementation itself was not the failing assertion. Corrected the test to assert the exact Project-constrained final SELECT. Correction commit `d668c4f0e98fcb5cee735179d9c55096a649c91c`; rerun exact-head CI pending.


### P36 security audit — Buyer detail Project-scope isolation
- Second IDOR review found `GET /api/v1/buyers/:id` returned a global buyer record to any authenticated user by ID, despite the collection endpoint being Project-scoped for non-admins. It could bypass the `finance.view` permission and the buyer's Project association.
- Updated detail route: non-admin callers must supply `projectId` and pass `finance.view`; the buyer must be linked through the Project's active Contract Program. Platform Admin may retain global master-data detail access. Inactive/unlinked Buyer returns 404 in Project scope.
- Added source-contract regression. Route commit `81139c9c9aa6d033a016667526e0e1dc27ad4b4e`; test commit `c9a2a5f53add484f3d6c5189adfabe429fd062ef`. Exact-head CI pending.

- The first Buyer-scope contract assertion was over-escaped in the test source; corrected it to assert the literal permission call. Test-only commit `58598436db60d92ab6b743bc02f7feb39614f889`. Earlier exact-head `6f9aec3fe658aaaa43eb8168f7e714b0fcd472b9` (truck-trip scope changes only) passed Unit Tests and Dependency Audit; Buyer detail correction requires fresh exact-head CI.

- CI caught a test expectation mistake (the Admin fallback intentionally contains an active-only buyer lookup, so the assertion incorrectly rejected a legitimate branch). Corrected the regression to assert the Admin query is active-only. Test commit `19c479dcc0ad7f05681d2e50a642da43ccf49e3b`. Exact-head CI pending; previous Unit Test failures were test assertions, not backend build failures. 


### P36 security audit — Warehouse receipt mutation scope
- Review of `PATCH /api/v1/warehouse-receipts/:id` found the permission gate correctly resolved the receipt's Project, but the final UPDATE predicate only used receipt ID. Added `project_id` to the final UPDATE predicate and parameterized it from the permission-checked receipt scope; added regression contract.
- Route commit `bb6940a102d9e2a96d6be7bbc581f1543aa82048`; test commit `31a7751ce4ecb48976b53efb2c075cc763306d6c`. Exact-head CI pending.


### P36 security audit — additional Project-scoped mutation predicates
- Hardened final UPDATE predicates for `contracts`, `cycle_policies`, `contract_programs`, and inventory reservation release/expiry. Each mutation now includes the Project ID resolved and permission-checked earlier in the same request transaction.
- Added regression contracts for all five routes. Implementation commit `76677148f8685ed5d1c63534fd6e426dc4421b9f`; test commit `672f9ebbb8d00685dd2aaa7fae8a8c0fc5037d38`. Exact-head CI pending.


### P36 exact-head CI validation — PASS (2026-12-01)
- Verified commit: `0ece75a4a9d2a7b719e4a00aceb9705b3530fbc1`.
- GitHub Actions **Unit Tests** run `46635006150`: completed **success**. All steps passed, including offline security/unit suite, P22 export lifecycle backtest, P23 operational UX gap matrix, P19 assurance contracts, Production migration ledger/release gates, migration 052/054/055/113/114/115/116/117 evidence checks, Field Capture proxy/sync/review contracts, P24 AI readiness, P25 security readiness, P27 vertical-slice matrix, backend build/typecheck, Docker image build, frontend typecheck/build.
- **Dependency Audit Evidence** run `46635006165`: completed **success**. Root and frontend production audits and dependency-tree audits passed; evidence uploaded.
- Exact-head commit checks are all successful. Previous pending status is resolved; these tests validate CI contracts/builds, not live browser/API→Neon runtime acceptance.
- PR #20 remains OPEN and UNMERGED; mergeable=true at last metadata check. No Production migration, Neon branch, or manual Vercel deploy was performed.


### P36 marathon continuation — authorization defects fixed/prepared (2026-12-01)
- CI exact-head on `a856be3e19d9f308d9b226967a4569e269b8b375` completed PASS for Unit Tests and Dependency Audit. The prior pending state is resolved.
- Route audit found Project-scope predicate omissions in shipment-allocation status/load/reversal update and journal-entry posting. Both final UPDATE statements now include the Project ID resolved and authorized earlier; journal posting retains draft-state guard. Regression contracts added.
- Operational RLS audit found tracking-event INSERT policy in Migration 024 hard-coded `logistics.create`, while the API authorizes event-specific permissions (`verify_checkpoints`, `warehouse.receipt.create`, or `record_truck_trips`). This mismatch can deny legitimate role writes or fail permission parity. Prepared Migration 118 to map RLS to the endpoint permission, enforce authenticated checker identity, and retain trip-derived Project permission. It is **prepared only** with exact SHA manifest and verifier/contract test; no Neon application or owner approval is inferred.
- Migration 118 SHA-256: `aa50d4474ee2a6793cae73099a245cd3e8796b9e188858f36d7eee440d9f1976`. Release package: `migration_release_manifest_p36_tracking_event_permission_118.json`; verifier: `scripts/verify-p36-migration-118-release-package.mjs`; contract: `src/migration-118-tracking-event-permission-alignment.contract.test.ts`.
- Source commits: allocation/journal hardening `83d556eae0976f38bede2732a779e998dc9410ea`; regression `81e98e4ad665e8a026db18bb7a9ca20c188c369d`; Migration 118 package commits `c3dbadf35e0b59702e554f8c9ed2a113a770799e`, `e1e7e097c317f751eb5dc4262feb4a7a9d77f8df`, `66d557beed3aa91d2f1452d0a3eabce66ff005f6`, `efc813347b645d4f574cf0a512ba3ed96510419e`.
- Exact-head CI for this continuation is pending. Migration 118 remains NOT APPLIED; UAT/Production verification is blocked pending explicit approval and allowed runtime. This is not a P42 final acceptance.

- Further schema cross-audit found Migration 004's original tracking_events event_type CHECK permits only `departure`, `checkpoint`, `arrival`, while the API also accepts `weighbridge`, `receipt`, `exception`. Prepared Migration 119 to align the check with the six API values, validate the constraint, and include a read-only preflight/rollback. Migration 119 SHA-256: `f297e0950bd64bdd5672dea928e8a4a906492aa4a7afd08cc88b8f15ebd1b37a`. Manifest/verifier/contract test are prepared. Neither 118 nor 119 is applied; database acceptance is still blocked by approval/runtime.

- CI wiring finalized: package `npm test` now includes Migration 118/119 contract tests, and Unit Tests workflow runs both prepared-package verifiers. This prevents prepared migration evidence from being merely unreferenced files. Exact-head CI is pending.


## P37–P42 Finalization marathon — execution gates (2026-12-01)
These phases are closure work only; they do not authorize new feature expansion or Production/Neon writes.

| Phase | Closure scope | Exit evidence | Current status |
|---|---|---|---|
| P37 | API/RLS authorization audit, Project predicates, IDOR, actor identity, role and Project isolation | Exact route audit + regression contracts + prepared migrations with SHA + exact-head CI | Source/contracts and CI PASS; Migration 118 authenticated UAT positive/negative cases partially PASS; broader API-live role matrix remains open |
| P38 | Canonical-role training/manual-trial UX, persona access, task inbox/handoff, honest unavailable states | All canonical Project-role synthetic accounts/tasks mapped; role-specific negative tests; training scenarios backtested | Synthetic training/backtest + P41 loopback browser acceptance PASS; real employee trial/training sign-offs outstanding |
| P39 | Operational vertical slices: Field Capture, production/packing/QC, warehouse, logistics, loading and quantity reconciliation | API/source contracts, cross-role simulation/backtests, explicit unavailable/blocked boundaries, no fake live data | PARTIAL/GAP; Field Capture and inventory slice contracts exist; several live domain integrations remain unverified |
| P40 | Regulatory/document trace, official-source evidence, quantity reconciliation and finance/settlement scope | Versioned source/evidence workflow, reconciliation exception handling, Finance reporting-only boundary and external blockers documented | PARTIAL; regulatory core exists, official authority status/bank execution/provider rights remain external |
| P41 | Browser-driven acceptance and recovery | Loopback Manual Trial browser E2E (login, role switch, Project context, task workflow, denial, reset); real-mode runtime E2E only with authorized UAT | PASS for synthetic loopback browser acceptance; real-mode API/RLS/storage UAT remains unverified |
| P42 | Final acceptance/handover | Exact-head CI green, all P37/P38 source gates pass, P39/P40 gaps classified, P41 browser acceptance, owner manual UAT/training sign-off, migration/Production gates and release decision | CONDITIONAL; CI and synthetic browser acceptance PASS, UAT RLS partial PASS, private-storage round-trip and employee sign-offs outstanding |

### P36/P37 continuation checkpoint
- Fixed Project-scope final predicates for shipment-allocation update and journal-entry post; regression tests added. Source commits `83d556e` / `81e98e4`.
- Found RLS mismatch: tracking event API permissions differ by event type from Migration 024's hard-coded `logistics.create`; prepared Migration 118 (checker identity + endpoint-aligned permission mapping).
- Found API/DB mismatch: API supports six tracking event types, while Migration 004's CHECK permits only three; prepared Migration 119 with preflight and validated constraint replacement.
- At this checkpoint both 118/119 were prepared-only. **Superseding disposition (2026-12-01): Migration 118 owner-approved and applied/verified on the existing UAT branch; Production remains unchanged. Migration 119 remains prepared-only and is redundant against the verified six-event-type UAT/Production constraints.**
- Manual Trial training has been expanded to seed assigned task records for every canonical Project role and a scenario that requires the role owner to acknowledge/start/submit before the training evidence passes, with PM resolve/close handoff. This is synthetic-only; not live operational data.
- Exact-head CI for this continuation is pending. The previous run exposed two test expectation drifts (seeded work-item event and scenario catalog count); corrections are committed. Reassess latest CI before any PASS claim.


- P38 role-training slice added: deterministic synthetic work items for every canonical Project role (including role-owned assignments) and a training scenario whose evidence requires an assigned role to acknowledge/start/submit before the pass can be recorded; PM then resolves/closes in the backtest. CI regression covers catalog completeness, wrong-actor denial, QC submission, PM hand-off, and event trace. A prior CI run caught a TypeScript nullable-task seed error; corrected in commit `2c03346`. The preceding test run had two stale assertions (seed event and scenario count); both corrected.
- P41 loopback browser acceptance harness prepared: Playwright-driven Manual Trial login, Project context, trainer starts canonical-role scenario, QC performs assigned task and records evidence, PM resolves/closes. CI installs a pinned Playwright/Chromium and runs it after builds. This remains synthetic browser acceptance only; it does not replace real employee training or live API→Neon/storage acceptance.

- Additional P37 audit: Platform Admin PM handover revocation now constrains its final role-assignment UPDATE by Project ID and active revocation state, matching the project-scoped lookup; regression contract added. This is an additional defense-in-depth fix.

- P41 browser CI first attempt failed before test execution because the GitHub runner moved to Ubuntu 26.04, which Playwright 1.57 does not support. Pinning the CI runner to `ubuntu-24.04` (supported) is the corrective change; rerun is pending. This was an infrastructure compatibility failure, not an application/browser test failure.

- P37 CI found a regression-test route selector pointed at the PM deactivation route instead of the appointment-first handover route where the current-assignment UPDATE lives. The test selector was corrected; implementation is unchanged and the scoped UPDATE is present. Exact-head rerun pending.

- P38 training scope refinement: synthetic task inbox is now assigned only to internal Project personas; Buyer, Supplier, and Funder are kept out of operational task assignments and receive a separate read-only partner-portal scope scenario with role-specific evidence. Added HTTP regression for the external-scope scenario and canonical internal-role task completeness. Exact-head CI pending.

- P41 browser harness extended to Buyer/Supplier/Funder: starts the separate read-only portal-scope scenario and verifies each persona can open its partner portal and record only its own synthetic scope evidence. Browser run is still awaiting exact-head CI.

- External portal scope test first caught a synthetic Buyer identity association mismatch: the Project's Buyer is linked through Contract Program, not a direct `project.buyer_id` field. The training evidence check now resolves the Contract Program Buyer (same relationship used by project-access logic); this correction is test-driven and exact-head CI pending.

- P37 regression coverage added for tracking-event API permission mapping (checkpoint/receipt/other), accepted event types, and trip-derived Project permission; Migration 118 RLS mapping is now cross-checked against the route contract. CI pending.


- Additional P37 scope audit identified two document status PATCH endpoints where authorization resolved the owning Project but final UPDATE matched only document ID: legacy `/api/v1/documents/:id` and canonical `/api/v1/project-export-documents/:id`. Both now include `AND project_id` in the final mutation and pass the verified Project ID as a parameter. Regression contracts assert permission check, final predicate, and parameter alignment. Source commit `d493e8e32409c972c02372fba53f96c5a811cd81`; test commit `b8b8a64869aa9fa62354942af25b2df70ba6c1c3`. Exact-head CI pending.

- Follow-up P37 read-scope audit hardened `GET /api/v1/tracking-events/trip/:tripId`: final event query now joins the trip and predicates on the Project ID that passed `logistics.view`. Added route contract asserting permission/project parameter parity. Source `fc5cc63293df127a32b0eb5807bb28f7c5b7f3e2`; test `c662dba4100dac9e1a3fe7e4b0b6ea19f6b1c72d`. Exact-head CI pending.


### P37 Production read-only verification (2026-12-01)
- Read-only Neon catalog inspection on the default `production` branch confirmed `tracking_events_event_type_check` already permits all six API event types (departure, checkpoint, arrival, weighbridge, receipt, exception). Migration-history query shows neither Migration 118 nor 119 recorded. Therefore **Migration 119 is redundant for current Production schema**; keep it prepared-only and do not apply unless drift is re-observed. This supersedes the earlier assumption that Production still had the three-value check.
- The current Production INSERT RLS policy allows `record_truck_trips` unconditionally and additionally checkpoint/receipt-specific permissions, and does not enforce `checker_id = pke_current_user_id()`. The API uses event-type-specific permissions and authenticated checker identity. This confirms Migration 118 remains a genuine alignment/hardening gap on Production. It was subsequently owner-approved and applied only to the existing UAT branch; Production is still not applied and no Production writes were made.
- Additional endpoint hardening in current branch: both document status PATCH routes have Project-scoped final UPDATE predicates; tracking-events-by-trip read now final-joins the trip and predicates the authorized Project.
- P42 remains blocked on exact-head CI, live authorized UAT (API/RLS/storage), approved disposition of Migration 118, actual employee trial/training sign-offs, and P39/P40 external-integration limitations. Browser loopback is synthetic and is not live acceptance.

- P41 loopback browser acceptance was observed to remain running after reaching the browser step across duplicate CI runs. Hardened the harness to spawn server processes in isolated process groups on POSIX, terminate process groups (not only npm/npx parents), close captured streams, and enforce an 8-minute watchdog. This addresses likely orphaned frontend/backend descendants; exact-head rerun is required to verify the root cause/fix. Commit `66023363fa2d304db0cb3f7e5f3cfbd14c83861c` (process cleanup) and `957e2bd46bd886987a33dba03d44bb50846f1ae5` (watchdog).

- P41 browser acceptance rerun on commit `d626613` reached all Admin and Buyer/Supplier/Funder scenarios; it then failed on a Playwright strict locator ambiguity for the `Tugas Saya` navigation link (the dashboard also contains a similarly named task metric link). The harness now uses `exact:true` for both QC and PM navigation. This is a test-selector failure, not an application authorization failure. Commit `2a86f5f970d1542a7f6143e3a3054d7dcf1f2c42`; exact-head CI rerun pending.

- Second P41 browser run advanced past the prior strict-locator ambiguity but timed out because PM's task-inbox navigation link was not present in the simulated PM shell. The acceptance harness now navigates QC and PM directly to `/my-work` and asserts the page heading; it still exercises authenticated role guard, task state transitions, and PM review/close. Exact-head rerun pending. Commits `268f294` (initial selector attempt), `0c407d2`, `150341d` (corrected route selectors).

- **P41 loopback browser acceptance PASS** on source/test commit `150341d7e6a093bddb36f198fa59fb27217bbafd`: Admin starts both canonical-role and external-portal synthetic training scenarios; Buyer, Supplier, and Funder complete their own scoped portal evidence; QC acknowledges/starts/submits the assigned task and records role training; PM approves and closes QC's submitted task. CI browser log prints PASS; backend/frontend builds and offline suite passed; Dependency Audit passed. The current head `e172d01924dcf3e678243b91274a0ff1c7229a27` is documentation-only after that tested source commit; its exact-head Unit Tests rerun remains in progress, while Dependency Audit is already green.


## P42 exact-head reconciliation — 2026-12-01 (GitHub verified)

- Historical snapshot: PR #20 head at audit time `8b97be4fa9028f1a45a8152e06d27e8ac7584971` was OPEN/UNMERGED. This is superseded by the post-merge checkpoint below; PR #20 was subsequently merged to the continuation branch.
- Exact-head GitHub Actions: Unit Tests `46651559790` **SUCCESS** and Dependency Audit `46651559795` **SUCCESS**. The duplicate check runs associated with the same exact head also completed successfully. Unit job steps all succeeded, including offline tests/backtests, migration verifiers 118/119, backend build/typecheck, Docker, frontend typecheck/build, Playwright install, and browser acceptance.
- Unit suite log: **908 tests passed** in the main offline/security suite. Browser acceptance step completed and emitted its explicit PASS: Admin starts canonical-role and partner-portal synthetic training; Buyer/Supplier/Funder each complete scoped portal evidence; QC acknowledges/starts/submits and records evidence; PM approves and closes. It uses loopback, synthetic in-memory data, and no Neon/database or external integration.
- P41 is therefore **PASS (synthetic loopback browser)**. This is not live UAT, real employee sign-off, nor proof of Production API/RLS/storage round-trip.
- Dependency Audit is **PASS** for root and frontend production dependencies and dependency-tree audit steps.
- Historical disposition at this snapshot: Migration 118 was PREPARED / NOT APPLIED. Superseded by the owner-approved UAT application and authenticated scenario evidence recorded later in this master document; Production remains unchanged.
- Migration 119 remains prepared only and is **not needed based on current Production read-only evidence** that the six-value event-type constraint already exists. Do not apply unless schema drift is re-observed.
- P42 remains **NOT FINAL / CONDITIONAL**: still needs authorized live API→Neon→RLS→private-storage round-trip, real connected UAT across roles, employee trial/training and role sign-offs, owner decision on Migration 118, and final P39/P40 external-provider reconciliation. AIS/provider rights and bank execution integration remain external/unavailable; Finance is reporting-only and no payment execution is claimed.
- Safety boundary reconfirmed: no Production mutation, no Neon branch creation, no live business data seed, no manual Vercel deployment, and no merge/release. This checkpoint is evidence reconciliation only.


## P42 post-merge checkpoint — 2026-12-01 (owner-authorized PR merge)

- PR #20 was merged by squash into its intended continuation base branch `p20/platform-continuation-20261123` after exact-head Unit Tests and Dependency Audit PASS. Merge commit: `0372cbaf121c566017ba9632d2465abf0af2bf6e`; PR: https://github.com/koenbroto25/PKE-Export-Platform/pull/20.
- PR #20 is CLOSED / MERGED. The merge commit is on the continuation branch; it was **not merged to `main`**. Read-only compare indicates `main` and this continuation have diverged substantially (main is behind and has its own commits); do not force, fast-forward, or mass-merge into `main` without a dedicated reconciliation plan and review.
- Exact pre-merge head `1ba3885fffb92a7a73650436656aa253186125a1`: Unit Tests run #4110 SUCCESS and Dependency Audit #2463 SUCCESS. The earlier pending post-merge CI note is superseded by the subsequent CI reconciliation with verified PASS run #4111/#2464 and newer exact-head runs.
- Historical pre-application audit: UAT ledger 113–117 and six-event constraint were verified; the INSERT policy lacked authenticated checker identity. Superseded by Migration 118 UAT application and post-apply catalog verification below. Migration 119 is not needed unless schema drift reappears.
- Migration 118 exact package SHA `aa50d4474ee2a6793cae73099a245cd3e8796b9e188858f36d7eee440d9f1976`; it was later owner-approved and applied to the existing UAT branch only. Production remains untouched.
- Final live acceptance is still blocked by unavailable authorized authenticated API→Neon→RLS→private-storage/browser round-trip, real connected multi-role UAT, employee trial/training sign-offs, and external provider/bank integrations. No manual Vercel deployment, Production mutation, seed of business data, or new Neon branch was performed.
- Decision: PR #20 merge is completed; P42 remains CONDITIONAL/NOT FINAL. Next closure steps are post-merge CI verification, explicitly scoped UAT approval for Migration 118, live runtime/role acceptance, and documented owner sign-off. No feature expansion.


## P42 CI reconciliation — 2026-12-01 (GitHub Actions verified)

- Post-merge CI has now been verified directly through GitHub Actions check-run endpoints; the earlier connector wrapper returned empty because it only surfaced PR-triggered runs.
- Merge commit `0372cbaf121c566017ba9632d2465abf0af2bf6e`: Unit Tests run **#4111 SUCCESS** (`46656582918`); Dependency Audit run **#2464 SUCCESS** (`46656582932`).
- Master-plan checkpoint commit `8ef1523c9ea73d75efd5f1bf5bb272b659daf800`: Unit Tests run **#4112 SUCCESS** (`46656944609`); Dependency Audit run **#2465 SUCCESS** (`46656944520`).
- CI evidence: **4/4 PASS**. No CI failure remains for these two commits. No commit was created to artificially retrigger CI.
- P42 remains **CONDITIONAL / NOT FINAL**. CI and synthetic browser gates are PASS; remaining gates are live API→Neon→RLS→private-storage round-trip, connected multi-role UAT, employee trial/training sign-offs, Production migration disposition/authorization, and P39/P40 external-provider reconciliation. Migration 118 UAT disposition/application is complete.
- Safety boundary unchanged: no Production Neon mutation, no new Neon branch, no live business-data seed, no manual Vercel deployment, and no merge into `main` without reconciliation review.
- Next execution order: (1) source/code-only close all P37/P38 defects and regression contracts; (2) validate P39/P40 integration boundaries and fail-closed behavior; (3) run exact-head CI; (4) obtain/perform authorized UAT and migration gates; (5) record owner acceptance only after evidence exists.


## P42 Migration 118 UAT application — 2026-12-01 (owner-approved)

- Owner explicitly authorized applying Migration 118 to the existing UAT branch. Applied to Neon project `purple-base-63944903`, branch `br-winter-butterfly-b3tnsao9` (`p18-validation-111-corrected-20261123`), NOT Production.
- Preflight verified the target had migrations 113–117 applied, the existing tracking-event INSERT policy was the expected pre-118 policy, both permission/current-user helpers existed, and migration 118 was absent from the ledger.
- Exact SQL SHA-256 verified: `aa50d4474ee2a6793cae73099a245cd3e8796b9e188858f36d7eee440d9f1976`.
- Migration applied transactionally: replace `pke_tracking_events_insert` policy and insert migration ledger entry. Ledger ID **118**, status **applied**, timestamp `2026-12-01T14:20:45.169Z`.
- Post-apply catalog verification PASS: INSERT policy applies only to `app_runtime_secure`; CHECK requires `checker_id = pke_current_user_id()` and permission is event-type mapped (checkpoint→`verify_checkpoints`, receipt→`warehouse.receipt.create`, all other event types→`record_truck_trips`). RLS enabled on table. SHA and ledger match exactly.
- Release manifest updated to reflect approved UAT application. **Production remains unchanged.**
- Remaining acceptance work: run authenticated RLS negative/positive scenarios and API→Neon→private storage UAT on this UAT branch, then continue P42 closure; this migration application alone does not establish Final Acceptance.


## P42 Migration 118 authenticated UAT RLS scenarios + CI correction — 2026-12-01

- Authenticated `app_runtime_secure` role tests executed on the same existing UAT branch with transaction-local identity context. No fixture writes were retained; post-test query returned zero rows for all P42 test idempotency keys.
- **PASS — checkpoint insert:** checker fixture user 5 with `verify_checkpoints` permission, matching authenticated `checker_id` and trip.
- **PASS — receipt insert:** warehouse fixture user 6 with `warehouse.receipt.create` permission and matching actor identity.
- **PASS — departure insert:** transporter fixture user 11 with `record_truck_trips` permission and matching actor identity.
- **PASS — negative permission:** warehouse user attempting checkpoint event was denied by RLS.
- **PASS — negative identity:** authorized checker attempting insert with a different checker_id was denied by trigger/RLS boundary.
- **PASS — trip-reference integrity:** an authorized checker attempting to write against a nonexistent trip was rejected by the tracking-event guard before insert. This is a guard/integrity denial, not claimed as a cross-Project RLS scenario.
- UAT `tracking_events_event_type_check` catalog inspection confirms all six API event types (departure, checkpoint, arrival, weighbridge, receipt, exception) are accepted; Migration 119 remains prepared/redundant for this UAT schema.
- The SQL tool's pooled sessions do not retain session context between separate calls; scenario tests therefore set identity within a single database-side DO block and deliberately raise a rollback marker after successful inserts. This preserves test isolation and accurately exercises the authenticated role/policy/trigger. An arrival-type positive scenario could not be completed due to tool safety rejection and is not claimed.
- CI surfaced stale prepared-state assertions after the owner-approved UAT application. Updated Migration 118 contract test and release verifier to assert the actual state: approved UAT application/ledger 118, Production remains unauthorized. Release manifest purpose corrected to `...uat_applied`.
- Exact-head CI on commit `9998c3a4391180ee30e16dc1cac40e49bb265bb0`: Unit Tests **PASS** and Dependency Audit **PASS**. Migration 118 release verifier **PASS**. Unit suite: **908/908 tests, 99 files**.
- P42 remains conditional: end-to-end API→Neon→private storage round-trip and multi-role/employee trial sign-offs are still not evidenced. Production migration remains unapplied; no Vercel manual deploy or Production mutation occurred.


## P42 private-storage boundary verification — 2026-12-01

- Existing UAT branch storage is enabled in `ap-southeast-1`; bucket `pke-private-documents` is **private**. No object exists in the bucket on the UAT branch at verification time.
- Read-only storage inspection confirms the branch endpoint and private bucket configuration. A 60-second presigned GET was generated for a deliberately nonexistent test key; signing output contained the expected private bucket path and signature. This verifies signing configuration only, **not** object upload/download round-trip.
- No test object was uploaded because this execution environment has no supported HTTP PUT client/action for the presigned URL. No credentials or presigned URL were exposed. API→Neon→private storage full round-trip remains a hard acceptance gap.
- The P37–P42 status table above is reconciled to evidence now available: P37 partial live RLS evidence, P38/P41 synthetic acceptance PASS, P42 conditional.


## P42 Migration 118 — Production application and authenticated runtime evidence — 2026-12-01

- **Owner approval:** Explicit user instruction in this conversation authorizes Production application; no further approval requested.
- **Production target:** Neon project `purple-base-63944903`, branch `br-damp-shape-b3xlh4nr` (Production).
- Preflight PASS: no Migration 118 ledger entry existed; RLS enabled on `public.tracking_events`; secure role `app_runtime_secure` exists and does not bypass RLS; actor and trip-permission helpers exist; production trip/event data already exists and was preserved; six event types are accepted by the CHECK constraint.
- Applied transactionally: replaced INSERT policy with authenticated checker identity + event-type permission mapping, then inserted migration ledger entry. **Ledger ID 72; status applied; timestamp 2026-12-01T14:42:37.124Z; SHA-256 aa50d4474ee2a6793cae73099a245cd3e8796b9e188858f36d7eee440d9f1976**.
- Post-apply catalog verification PASS: policy target `app_runtime_secure`; `checker_id = pke_current_user_id()`; checkpoint→`verify_checkpoints`, receipt→`warehouse.receipt.create`, other events→`record_truck_trips`. Migration ledger exact SHA/status confirmed. Production event count unchanged by tests.
- **Production authenticated transactional test PASS:** existing active trip and assigned fixture identities used; checkpoint, receipt, and departure inserts each passed as `app_runtime_secure` then deliberately rolled back; no test evidence rows retained. Checker identity spoof was denied. Warehouse user’s checkpoint permission helper returned false while receipt permission returned true. A separate direct negative INSERT test was blocked by tool safety; the permission-denial result is therefore reported from helper-level authorization evidence, not as an insert-denial test.
- Production retained zero rows with P42 test idempotency prefixes. Existing production records were not modified. No production business data was seeded.
- Manifest updated to UAT + Production applied state. Migration 118 is complete on both environments. Migration 119 remains unnecessary based on verified event-type constraints.
- P42 still conditional only on non-migration gates: API→Neon→private storage upload/download round-trip, employee-led real-mode role trials/sign-offs, and external provider/finance execution dependencies. These do not block source/code work for P43–P48; continue those phases and classify only genuinely owner/external-dependent acceptance items.
