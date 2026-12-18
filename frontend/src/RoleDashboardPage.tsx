import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, AlertCircle, AlertTriangle, ArrowRight, BookOpen, Boxes, BriefcaseBusiness, ChartNoAxesCombined, ClipboardList, Clock3, FileCheck2, RefreshCw, ShieldAlert, ShieldCheck, Ship, Truck, Users, Wallet } from 'lucide-react';
import { get, post, patch } from './api';
import './RoleDashboardPage.css';
import AdminControlCenter from './AdminControlCenter';
import { hasPageAccess, hasProjectPermission, type WorkspaceAccessUser } from './role-permissions';
import { GeneralAppGuide, RoleDashboardGuide } from './HelpGuides';
import { formatDateTime as safeDateTime, formatNumber as safeFormatNumber } from './formatters';

type RecordData = Record<string, any>;
type DashboardData = {
  projects?: RecordData[];
  portfolio?: RecordData;
  adminPortfolio?: RecordData;
  projectProgress?: RecordData[];
  workItems?: RecordData[];
  contracts?: RecordData[];
  contractPrograms?: RecordData[];
  warehouseReceipts?: RecordData[];
  inventoryLots?: RecordData[];
  truckTrips?: RecordData[];
  shipmentAllocations?: RecordData[];
  documents?: RecordData[];
  documentRequirements?: RecordData[];
  apInvoices?: RecordData[];
  arInvoices?: RecordData[];
  cashAdvances?: RecordData[];
  journalEntries?: RecordData[];
  projectReport?: RecordData;
  p17AdminControlTower?: RecordData;
  pmPortfolio?: RecordData;
  pmAppointment?: RecordData;
};
type LoadState = { data: DashboardData; loading: boolean; errors: string[] };

const ROLE_LINK_PAGE_KEYS: Record<string,string> = {
  '/projects':'projects','/people-work':'people-work','/access':'access','/my-work':'my-work','/contracts':'contracts','/operations':'operations',
  '/port-network':'port-network','/maritime-operations':'maritime-operations','/pks-sites':'pks-sites','/warehouse':'warehouse',
  '/compliance':'compliance','/finance':'finance','/reports':'reports','/cash-advances':'cash-advances',
  '/buyer':'buyer','/supplier':'supplier','/field':'field','/p1-workflows':'p1-workflows',
  '/shipment-allocations':'shipment-allocations','/journal-entries':'journal-entries','/payment-instructions':'payment-instructions',
  '/transporter':'transporter','/funder':'funder',
};



type WorkUrgency = { level: 'critical' | 'high'; score: number; reason: string; label: string; icon: typeof AlertTriangle };
function getWorkUrgency(item: RecordData, now = Date.now()): WorkUrgency | null {
  const status = String(item.status || '').trim().toLowerCase().replace(/[ -]+/g, '_');
  if (['completed', 'complete', 'done', 'cancelled', 'canceled', 'rejected', 'closed', 'approved'].includes(status)) return null;
  const priority = String(item.priority || '').trim().toLowerCase();
  const due = item.due_at ? Date.parse(String(item.due_at)) : NaN;
  const overdue = item.is_overdue === true || (Number.isFinite(due) && due < now);
  const blocked = ['blocked', 'on_hold', 'waiting_blocker'].includes(status);
  const critical = ['critical', 'urgent', 'emergency'].includes(priority);
  const high = ['high', 'important'].includes(priority);
  const hoursLeft = Number.isFinite(due) ? (due - now) / 3600000 : Infinity;
  if (overdue || critical) return { level: 'critical', score: 100 + (overdue ? 20 : 0) + (critical ? 10 : 0), reason: overdue ? 'Tenggat terlewati' : 'Prioritas kritis', label: overdue ? 'Terlambat' : 'Kritis', icon: AlertTriangle };
  if (blocked) return { level: 'critical', score: 90, reason: 'Pekerjaan terblokir dan perlu tindak lanjut', label: 'Terblokir', icon: ShieldAlert };
  if (high || hoursLeft <= 24) return { level: 'high', score: 70 + (high ? 10 : 0) + (hoursLeft <= 24 ? 5 : 0), reason: high ? 'Prioritas tinggi' : 'Tenggat dalam 24 jam', label: 'Prioritas tinggi', icon: Clock3 };
  return null;
}

const ROLE_META: Record<string, { label: string; focus: string; outputs: string; links: Array<{ label: string; to: string }> }> = {
  platform_admin: { label: 'Platform Administrator', focus: 'Governance platform, onboarding akun, provisioning Project, dan penunjukan PM.', outputs: 'Akun dan Project tertata; perubahan governance dapat ditelusuri.', links: [{ label: 'Kelola Project', to: '/projects' }, { label: 'Akses & role', to: '/access' }] },
  project_admin: { label: 'Project Administrator', focus: 'Konfigurasi Project, keanggotaan, role assignment, dokumen dan audit konfigurasi.', outputs: 'Konfigurasi Project dan akses anggota terpelihara; Finance hanya dapat dilihat.', links: [{ label: 'Detail Project', to: '/projects' }, { label: 'Role & permission', to: '/access' }, { label: 'Dokumen', to: '/compliance' }] },
  pm: { label: 'Project Manager', focus: 'Koordinasi lintas fungsi, instruksi kerja, tenggat, exception dan kesiapan Project.', outputs: 'Tindak lanjut teralokasi, diakui, diselesaikan, dan dapat dieskalasi.', links: [{ label: 'Tugas & instruksi', to: '/my-work' }, { label: 'Kontrak', to: '/contracts' }, { label: 'Operasional', to: '/operations' }, { label: 'Port & gudang', to: '/port-network' }, { label: 'Voyage & kapal', to: '/maritime-operations' }, { label: 'Laporan', to: '/reports' }] },
  internal_auditor: { label: 'Internal Auditor', focus: 'Review bukti operasional, inventori, logistik, dokumen, Finance dan Accounting secara read-only.', outputs: 'Temuan berbasis bukti; tidak mengubah transaksi yang diaudit.', links: [{ label: 'Laporan', to: '/reports' }, { label: 'Dokumen', to: '/compliance' }] },
  procurement: { label: 'Procurement Officer', focus: 'Kebutuhan buyer, supplier, fasilitas, produk dan kesiapan kapasitas.', outputs: 'Kelengkapan pemasok, PR/PO, commitment dan matching workflow; proses tetap mengikuti permission dan validasi.', links: [{ label: 'Kontrak', to: '/contracts' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }] },
  pks_site_manager: { label: 'PKS Site Manager', focus: 'Kesiapan fasilitas, kapasitas, produk dan komitmen pasokan.', outputs: 'Kapasitas dan kesiapan site; production batch workflow ada di Workflow Center, tetapi aktual produksi belum masuk dashboard terpadu.', links: [{ label: 'PKS & Supplier', to: '/pks-sites' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  supplier: { label: 'Supplier', focus: 'Dokumen, produk/lot, dan progres pengiriman yang secara eksplisit ditugaskan.', outputs: 'Bukti pasokan dan status objek yang ditugaskan; akses tidak lintas Project.', links: [{ label: 'Supplier portal', to: '/supplier' }, { label: 'Tugas Saya', to: '/my-work' }] },
  buyer: { label: 'Buyer', focus: 'Persyaratan buyer dan bukti shipment milik buyer yang ditugaskan.', outputs: 'Respons requirement dan acknowledgement shipment.', links: [{ label: 'Buyer portal', to: '/buyer' }, { label: 'Tugas Saya', to: '/my-work' }] },
  contract_manager: { label: 'Contract Manager', focus: 'Kontrak, program kontrak, cycle policy dan requirement buyer.', outputs: 'Kontrak/program yang terjaga dan hand-off yang jelas ke PM/Finance.', links: [{ label: 'Program kontrak', to: '/contracts' }, { label: 'Laporan', to: '/reports' }] },
  production_manager: { label: 'Production Manager', focus: 'Rencana dan aktual produksi berdasarkan fasilitas, kapasitas dan kebutuhan produk.', outputs: 'Production Batch tersedia di Workflow Center; aktual/yield dan exception produksi belum menjadi dashboard terintegrasi.', links: [{ label: 'Operasional', to: '/operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Inventori', to: '/warehouse' }, { label: 'Field Capture', to: '/field' }] },
  packing_supervisor: { label: 'Packing Supervisor', focus: 'Pelaksanaan packing, kuantitas kemasan dan traceability lot.', outputs: 'Packing Batch tersedia di Workflow Center; packaging count/weight dan lot genealogy belum terintegrasi penuh.', links: [{ label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Operasional', to: '/operations' }, { label: 'Warehouse', to: '/warehouse' }, { label: 'Field Capture', to: '/field' }] },
  qc_officer: { label: 'Quality Control Officer', focus: 'Sampling dan pencatatan hasil QC.', outputs: 'QC Sample workflow tersedia; dashboard sample status, chain-of-custody dan QC trends belum tersintesis.', links: [{ label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  regulatory_compliance_officer: { label: 'Regulatory & Compliance Officer', focus: 'Menjaga registri sumber regulasi, aturan versi, persyaratan dokumen negara, dan review kepatuhan ekspor.', outputs: 'Assessment berbasis aturan terverifikasi, bukti shipment, alasan keputusan, dan jejak audit; keputusan hukum tetap memerlukan reviewer berwenang.', links: [{ label: 'Regulatory Core', to: '/compliance' }, { label: 'Dokumen ekspor', to: '/compliance' }, { label: 'Laporan', to: '/reports' }] },
  qa_manager: { label: 'Quality Assurance Manager', focus: 'Review hasil QC/Lab dan keputusan release/hold independen.', outputs: 'Independent QA Release tersedia; hold/release governance dan dashboard mutu lintas lot masih perlu acceptance.', links: [{ label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Compliance', to: '/compliance' }, { label: 'Warehouse', to: '/warehouse' }, { label: 'Field Capture', to: '/field' }] },
  laboratory_officer: { label: 'Laboratory Officer', focus: 'Hasil uji laboratorium, metode, referensi dan bukti pendukung.', outputs: 'Laboratory/QC Result workflow tersedia; method, result review dan sample lineage belum menjadi dashboard lab terpadu.', links: [{ label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  hse_officer: { label: 'HSE Officer', focus: 'Inspeksi HSE, penilaian risiko dan tindakan korektif.', outputs: 'HSE Inspection dan Corrective Action workflow tersedia; site-level checklist dan stop-work gate perlu validasi lapangan.', links: [{ label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Compliance', to: '/compliance' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  warehouse_manager: { label: 'Warehouse Manager', focus: 'Penerimaan, lot, movement, reservation, hold dan rekonsiliasi stok.', outputs: 'Stok tersedia/tertahan/teralokasi dan exception gudang.', links: [{ label: 'Warehouse', to: '/warehouse' }, { label: 'Field Capture', to: '/field' }] },
  warehouse_officer: { label: 'Warehouse Officer', focus: 'Pencatatan penerimaan barang dan bukti kuantitas/berat.', outputs: 'Goods receipt dan hand-off lot; PO matching belum tersedia.', links: [{ label: 'Warehouse', to: '/warehouse' }, { label: 'Field Capture', to: '/field' }] },
  inventory_controller: { label: 'Inventory Controller', focus: 'Lot balance, movement, reservation, hold dan rekonsiliasi.', outputs: 'Posisi stok yang dapat ditelusuri; quality linkage perlu dilengkapi.', links: [{ label: 'Warehouse', to: '/warehouse' }, { label: 'Tugas Saya', to: '/my-work' }] },
  transport_manager: { label: 'Transport Manager', focus: 'Kapasitas transport, dispatch, perjalanan, checkpoint dan keterlambatan.', outputs: 'Trip status; Dispatch & SLA workflow tersedia, tetapi board, route constraints, ETA dan exception aggregation belum lengkap.', links: [{ label: 'Operasional', to: '/operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  dispatcher: { label: 'Dispatcher', focus: 'Penugasan kendaraan/pengemudi dan monitoring trip.', outputs: 'Dispatch Assignment workflow tersedia; dispatch board, route constraints dan ETA validation belum acceptance.', links: [{ label: 'Operasional', to: '/operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Field Capture', to: '/field' }] },
  transporter: { label: 'Transporter', focus: 'Perjalanan yang ditugaskan dan pengiriman checkpoint/evidence.', outputs: 'Status trip dan bukti checkpoint sesuai assignment.', links: [{ label: 'Transporter', to: '/transporter' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  checker: { label: 'Checker', focus: 'Verifikasi checkpoint dan discrepancy perjalanan yang ditugaskan.', outputs: 'Checkpoint verification tersedia; independensi checker, assignment dan discrepancy handling perlu UAT.', links: [{ label: 'Operasional', to: '/operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  driver: { label: 'Driver', focus: 'Pelaksanaan trip dan checkpoint sesuai penugasan.', outputs: 'Trip dan checkpoint pada portal; assignment, offline capture, GPS/photo proof dan sync conflict belum acceptance.', links: [{ label: 'Transporter', to: '/transporter' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  master_of_loading: { label: 'Master of Loading', focus: 'Koordinasi readiness shipment, stok, vessel dan bukti loading.', outputs: 'Voyage/nomination dan port call tersedia read-only; loading ticket dapat ditinjau melalui bukti operasi Project. Approval, survey acceptance dan actual sign-off tetap terpisah.', links: [{ label: 'Voyage & kapal', to: '/maritime-operations' }, { label: 'Alokasi shipment', to: '/shipment-allocations' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  loading_supervisor: { label: 'Loading Supervisor', focus: 'Shift loading, crew, equipment, actual quantity dan downtime.', outputs: 'Loading Plan, survey, ticket evidence dan workflow review tersedia pada Workflow Center; shift board, actual quantity reconciliation dan final sign-off belum end-to-end acceptance.', links: [{ label: 'Voyage & kapal', to: '/maritime-operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Alokasi shipment', to: '/shipment-allocations' }, { label: 'Operasional', to: '/operations' }, { label: 'Field Capture', to: '/field' }] },
  loading_operator: { label: 'Loading Operator', focus: 'Eksekusi tugas loading yang ditugaskan.', outputs: 'Loading Plan dan workflow terkait tersedia; ticket create/verify, scan/capture mobile dan actual reconciliation tetap permission-gated dan belum acceptance.', links: [{ label: 'Voyage & kapal', to: '/maritime-operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Alokasi shipment', to: '/shipment-allocations' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  terminal_representative: { label: 'Terminal Representative', focus: 'Readiness terminal, slot/berth dan hand-off terminal.', outputs: 'Port master/advisory dan Vessel/Port Call workflow tersedia; terminal actual, berth/slot confirmation dan independent checker belum end-to-end acceptance.', links: [{ label: 'Pelabuhan & gudang', to: '/port-network' }, { label: 'Voyage & kapal', to: '/maritime-operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Alokasi shipment', to: '/shipment-allocations' }, { label: 'Field Capture', to: '/field' }] },
  shipping_agent: { label: 'Shipping Agent', focus: 'Vessel/voyage, shipping document dan komunikasi carrier/terminal.', outputs: 'Vessel/Port Call, Loading Plan, document/LC and workflow actions are available where permissioned; AIS licensing/freshness and actual milestone acceptance remain gaps.', links: [{ label: 'Voyage & kapal', to: '/maritime-operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Alokasi shipment', to: '/shipment-allocations' }, { label: 'Tugas Saya', to: '/my-work' }, { label: 'Field Capture', to: '/field' }] },
  marine_surveyor: { label: 'Marine Surveyor', focus: 'Bukti independen kuantitas/kondisi cargo dan survey report.', outputs: 'Independent Loading Survey workflow tersedia; external certificate verification dan quantity reconciliation acceptance belum selesai.', links: [{ label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Dokumen', to: '/compliance' }, { label: 'Alokasi shipment', to: '/shipment-allocations' }, { label: 'Field Capture', to: '/field' }] },
  ship_master: { label: 'Ship Master', focus: 'Konfirmasi readiness kapal/voyage dan acknowledgement cargo.', outputs: 'Voyage/Port Call dan Ship Master Acknowledgement workflow tersedia; statutory clearance dan independent verification tetap di otoritas/reviewer.', links: [{ label: 'Voyage & kapal', to: '/maritime-operations' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Dokumen', to: '/compliance' }, { label: 'Tugas Saya', to: '/my-work' }] },
  finance: { label: 'Finance Officer', focus: 'RAB, FX, AP/AR, Cash Advance dan financial reporting.', outputs: 'Keputusan Finance dan posisi finansial; pembayaran/bank reconciliation tidak termasuk workflow aktif.', links: [{ label: 'Keuangan & FX', to: '/finance' }, { label: 'Cash Advance', to: '/cash-advances' }, { label: 'Laporan', to: '/reports' }] },
  accounting: { label: 'Accountant', focus: 'Jurnal, supporting lines dan pelaporan Accounting.', outputs: 'Draft jurnal dan rekonsiliasi; posting/reversal tetap dibatasi permission terpisah.', links: [{ label: 'Jurnal Umum', to: '/journal-entries' }, { label: 'Laporan', to: '/reports' }] },
  accounting_checker: { label: 'Accounting Checker', focus: 'Pemeriksaan independen dan posting jurnal draft yang dibuat oleh pengguna lain.', outputs: 'Jurnal seimbang diposting dengan jejak maker-checker; tidak membuat atau mengubah jurnal.', links: [{ label: 'Jurnal Umum', to: '/journal-entries' }] },
  cashier: { label: 'Cashier / Treasury', focus: 'Melihat instruksi pembayaran yang diotorisasi dan bukti bank.', outputs: 'Bukti instruksi yang diotorisasi; bank transfer execution di luar scope Finance PKE.', links: [{ label: 'Instruksi Pembayaran', to: '/payment-instructions' }, { label: 'Keuangan', to: '/finance' }] },
  funder: { label: 'Project Funder', focus: 'Melihat hanya laporan completed yang secara eksplisit dibagikan kepada akun Funder.', outputs: 'Hanya artefak laporan yang dibagikan dan belum dicabut; tidak ada akses ke Finance internal, AP/AR, payment execution atau dokumen yang tidak dibagikan.', links: [{ label: 'Funder Portal', to: '/funder' }] },
  document_officer: { label: 'Document Officer', focus: 'Penerbitan, pengelolaan, verifikasi dan kelengkapan dokumen Project.', outputs: 'Document workflow tersedia; shipment checklist, version/expiry and document-field cross-check need integrated acceptance.', links: [{ label: 'Dokumen', to: '/compliance' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }] },
  external_provider: { label: 'External Provider', focus: 'Mengirim dokumen dan bukti yang secara eksplisit diminta oleh Project.', outputs: 'Dokumen eksternal diterima dalam cakupan assignment; tidak ada akses Finance atau operasional internal.', links: [{ label: 'Dokumen', to: '/compliance' }, { label: 'Tugas Saya', to: '/my-work' }] },
  field_manager: { label: 'Field Manager', focus: 'Monitoring kegiatan lapangan, trip, checkpoint dan exception logistik.', outputs: 'Trip/checkpoint and workflow exceptions can be reviewed; offline capture, geotag, photo evidence and local queue are available in Field Capture; server sync and cross-module reconciliation remain gaps.', links: [{ label: 'Operasional', to: '/operations' }, { label: 'Field Capture', to: '/field' }, { label: 'Workflow Center', to: '/p1-workflows' }, { label: 'Tugas Saya', to: '/my-work' }] },
  viewer: { label: 'Viewer', focus: 'Melihat dokumen, inventori, shipment dan laporan yang diizinkan.', outputs: 'Visibilitas read-only; tidak membuat atau mengubah transaksi.', links: [{ label: 'Warehouse', to: '/warehouse' }, { label: 'Alokasi shipment', to: '/shipment-allocations' }, { label: 'Laporan', to: '/reports' }] },
};

const ROLE_ALIASES: Record<string, string> = { admin: 'platform_admin', projectmanager: 'pm', project_manager: 'pm', warehouse: 'warehouse_manager', loading_manager: 'master_of_loading' };
const normalizeRole = (value: unknown) => String(value || '').toLowerCase().replace(/[\s-]+/g, '_');
const labelRole = (code: string) => ROLE_META[code]?.label || code.replace(/_/g, ' ').replace(/\b\w/g, s => s.toUpperCase());
const fmt = (value: unknown) => safeFormatNumber(value, 0);

function BuyerAccessControlPanel({projectId,platformAdmin,canManage}:{projectId:string;platformAdmin:boolean;canManage:boolean}){
 const [adminData,setAdminData]=useState<RecordData|null>(null),[grantData,setGrantData]=useState<RecordData|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[note,setNote]=useState("");
 const [userId,setUserId]=useState(""),[buyerId,setBuyerId]=useState(""),[grantBuyer,setGrantBuyer]=useState(""),[shipmentId,setShipmentId]=useState(""),[scope,setScope]=useState("summary"),[reason,setReason]=useState(""),[expires,setExpires]=useState("");
 const loadAdmin=async()=>{try{const r=await get<RecordData>("/admin/buyer-auth-mappings");setAdminData(r);if(!userId)setUserId(r.eligibleUsers?.[0]?.id||"");if(!buyerId)setBuyerId(r.eligibleBuyers?.[0]?.id||"");}catch(e){setError(e instanceof Error?e.message:"Buyer identity registry unavailable.");}};
 const loadGrants=async()=>{if(!projectId)return;try{const [candidates,grants]=await Promise.all([get<RecordData>("/projects/"+encodeURIComponent(projectId)+"/buyer-visibility-grant-candidates"),get<RecordData>("/projects/"+encodeURIComponent(projectId)+"/buyer-visibility-grants")]);setGrantData({...candidates,...grants});if(!grantBuyer)setGrantBuyer(candidates.buyers?.[0]?.id||"");}catch(e){setError(e instanceof Error?e.message:"Buyer visibility grants unavailable.");}};
 useEffect(()=>{setError("");if(platformAdmin)void loadAdmin();},[platformAdmin]);
 useEffect(()=>{if(canManage&&projectId)void loadGrants();},[canManage,projectId]);
 async function createMapping(){setBusy(true);setError("");try{await post("/admin/buyer-auth-mappings",{userId,buyerId});setNote("");await loadAdmin();}catch(e){setError(e instanceof Error?e.message:"Mapping gagal dibuat.");}finally{setBusy(false);}}
 async function expireGrants(){setBusy(true);try{const r=await post<RecordData>("/admin/buyer-visibility-grants/expire",{});setNote("Grant expired tercatat: "+(r.expiredCount||0));}catch(e){setError(e instanceof Error?e.message:"Expiry gagal diproses.");}finally{setBusy(false);}}
 async function reviewMapping(id:string,status:"active"|"suspended"|"revoked"){setBusy(true);try{await patch("/admin/buyer-auth-mappings/"+encodeURIComponent(id)+"/review",{mappingStatus:status,reviewNote:note});setNote("");await loadAdmin();}catch(e){setError(e instanceof Error?e.message:"Mapping review ditolak.");}finally{setBusy(false);}}
 async function createGrant(){setBusy(true);try{await post("/projects/"+encodeURIComponent(projectId)+"/buyer-visibility-grants",{buyerId:grantBuyer,shipmentId:shipmentId||null,scope,reason,expiresAt:expires?new Date(expires+"T23:59:59").toISOString():null});setReason("");setExpires("");await loadGrants();}catch(e){setError(e instanceof Error?e.message:"Grant gagal dibuat.");}finally{setBusy(false);}}
 async function revokeGrant(id:string){setBusy(true);try{await patch("/projects/"+encodeURIComponent(projectId)+"/buyer-visibility-grants/"+encodeURIComponent(id)+"/revoke",{reason});setReason("");await loadGrants();}catch(e){setError(e instanceof Error?e.message:"Grant revoke ditolak.");}finally{setBusy(false);}}
 if(!platformAdmin&&!canManage)return null;
 return <section className="panel"><div className="eyebrow">P17-F · BUYER ACCESS GOVERNANCE</div><h3>Identity mapping & visibility grants</h3><p>Neon Auth identity dipetakan secara eksplisit ke Buyer master. Tidak ada pencocokan otomatis melalui email.</p>
  {error&&<div className="inline-warning">{error}</div>}
  {platformAdmin&&<><h4>Platform Admin · Identity mapping</h4><button disabled={busy} onClick={expireGrants}>Record expired grants</button>{adminData?.eligibleUsers?.length&&adminData?.eligibleBuyers?.length?<div className="form-grid"><label>Verified application user<select value={userId} onChange={e=>setUserId(e.target.value)}>{adminData.eligibleUsers.map((u:RecordData)=><option key={u.id} value={u.id}>{u.name||u.email} · {u.email}</option>)}</select></label><label>Buyer master<select value={buyerId} onChange={e=>setBuyerId(e.target.value)}>{adminData.eligibleBuyers.map((b:RecordData)=><option key={b.id} value={b.id}>{b.name} · {b.code||b.id}</option>)}</select></label><button disabled={busy||!userId||!buyerId} onClick={createMapping}>Create pending mapping</button></div>:<small>Tidak ada user terverifikasi atau Buyer master yang belum dipetakan.</small>}
   <div className="stack-list">{(adminData?.mappings||[]).map((m:RecordData)=><div className="role-readiness-row" key={m.id}><div><strong>{m.user_name||m.user_email} → {m.buyer_name}</strong><small>{m.mapping_status} · Auth linked {m.auth_identity_linked?"yes":"no"} · {m.user_id}</small></div><span>{m.mapping_status==="pending_review"?<><button disabled={busy||note.trim().length<5} onClick={()=>reviewMapping(m.id,"active")}>Activate</button><button disabled={busy||note.trim().length<5} onClick={()=>reviewMapping(m.id,"revoked")}>Reject</button></>:m.mapping_status==="active"?<button disabled={busy||note.trim().length<5} onClick={()=>reviewMapping(m.id,"suspended")}>Suspend</button>:m.mapping_status==="suspended"?<button disabled={busy||note.trim().length<5} onClick={()=>reviewMapping(m.id,"revoked")}>Revoke</button>:null}</span></div>)}</div>
   <label>Independent review note<input value={note} onChange={e=>setNote(e.target.value)} placeholder="Min. 5 characters; reviewer must differ from creator" /></label>
  </>}
  {canManage&&projectId&&<><h4>Project Manager · Visibility grants</h4><div className="form-grid"><label>Verified Buyer<select value={grantBuyer} onChange={e=>setGrantBuyer(e.target.value)}>{(grantData?.buyers||[]).map((b:RecordData)=><option key={b.id} value={b.id}>{b.name} · {b.code||b.id}</option>)}</select></label><label>Shipment scope<select value={shipmentId} onChange={e=>setShipmentId(e.target.value)}><option value="">All Project shipments</option>{(grantData?.shipments||[]).map((s:RecordData)=><option key={s.id} value={s.id}>{s.shipment_code}</option>)}</select></label><label>Visibility scope<select value={scope} onChange={e=>setScope(e.target.value)}>{["summary","milestones"].map(x=><option key={x} value={x}>{x}</option>)}</select></label><label>Expiry date (optional)<input type="date" value={expires} onChange={e=>setExpires(e.target.value)} /></label><label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} placeholder="Business reason" /></label><button disabled={busy||!grantBuyer||reason.trim().length<5} onClick={createGrant}>Create grant</button></div>
   <div className="stack-list">{(grantData?.grants||[]).map((g:RecordData)=><div className="role-readiness-row" key={g.id}><div><strong>{g.buyer_name} · {g.scope}</strong><small>{g.shipment_code||"All shipments"} · {g.status} · expires {g.expires_at||"never"}</small></div><span>{g.status==="active"?<button disabled={busy||reason.trim().length<5} onClick={()=>revokeGrant(g.id)}>Revoke</button>:g.status}</span></div>)}</div>
  </>}
 </section>;
}

export default function RoleDashboardPage({ projectId, activeUser }: { projectId: string; activeUser?: RecordData }) {
  const [state, setState] = useState<LoadState>({ data: {}, loading: true, errors: [] });
  const [revision, setRevision] = useState(0);
  const [showGuide, setShowGuide] = useState(false);
  const [pmPortfolioProgress, setPmPortfolioProgress] = useState<RecordData>({});
  const [pmPortfolioProgressLoading, setPmPortfolioProgressLoading] = useState(false);
  const loadGeneration = useRef(0);
  const membership = activeUser?.projectMemberships?.find((m: RecordData) => m.projectId === projectId && m.isActive === true);
  const roles = useMemo(() => activeUser?.platformAdmin === true ? ['platform_admin'] : (membership?.roleAssignments || [])
    .filter((a: RecordData) => a.isActive === true && !a.revokedAt && a.roleIsActive === true && (!a.expiresAt || new Date(a.expiresAt).getTime() > Date.now()))
    .map((a: RecordData) => ROLE_ALIASES[normalizeRole(a.roleCode || a.roleName)] || normalizeRole(a.roleCode || a.roleName))
    .filter((v: string, i: number, arr: string[]) => Boolean(v) && arr.indexOf(v) === i), [activeUser, membership]);
  const permissions = activeUser?.projectPermissions || [];
  const can = (permission: string) => activeUser?.platformAdmin === true ? false : hasProjectPermission(permission, activeUser);
  const canViewTasks = can('project.tasks.view') && hasPageAccess('my-work', activeUser as WorkspaceAccessUser);
  const canViewWork = Boolean(projectId) && hasPageAccess('my-work', activeUser as WorkspaceAccessUser) && roles.some((role: string) => role !== 'funder' && role !== 'platform_admin');
  const canViewContracts = can('contract.view') && hasPageAccess('contracts', activeUser as WorkspaceAccessUser);
  const canViewInventory = can('inventory.view') && hasPageAccess('warehouse', activeUser as WorkspaceAccessUser);
  const canViewWarehouse = can('warehouse.view') && hasPageAccess('warehouse', activeUser as WorkspaceAccessUser);
  const canViewLogistics = can('logistics.view') && hasPageAccess('operations', activeUser as WorkspaceAccessUser);
  const canViewShipping = can('shipping.view') && hasPageAccess('shipment-allocations', activeUser as WorkspaceAccessUser);
  const canViewDocuments = can('documents.view') && hasPageAccess('compliance', activeUser as WorkspaceAccessUser);
  const financeReadRoles = new Set(['pm', 'project_admin', 'finance', 'internal_auditor', 'cashier']);
  const reportReadRoles = new Set(['pm', 'project_admin', 'internal_auditor', 'finance', 'accounting', 'cashier', 'viewer']);
  const canViewFinance = roles.some((role: string) => financeReadRoles.has(role)) && can('finance.view') && hasPageAccess('finance', activeUser as WorkspaceAccessUser);
  const canViewAccounting = can('accounting.view') && hasPageAccess('journal-entries', activeUser as WorkspaceAccessUser);
  const canViewReports = roles.some((role: string) => reportReadRoles.has(role)) && (can('reports.view') || can('report.view')) && hasPageAccess('reports', activeUser as WorkspaceAccessUser);

  const load = useCallback(async () => {
    const requestGeneration = ++loadGeneration.current;
    setState({ data: {}, loading: true, errors: [] });
    const requests: Array<[keyof DashboardData, string, boolean]> = [
      ['projects', '/projects', true],
      ['pmAppointment', '/pm/appointment/me', Boolean(activeUser && activeUser?.platformAdmin !== true)],
      ['pmPortfolio', '/pm/portfolio', Boolean(activeUser && activeUser?.platformAdmin !== true)],
      ['p17AdminControlTower', '/admin/p17-control-tower', activeUser?.platformAdmin === true],
      ['adminPortfolio', '/admin/portfolio-summary', activeUser?.platformAdmin === true],
      ['portfolio', '/reports/portfolio', false],
      ['workItems', `/projects/${encodeURIComponent(projectId)}/work-items`, Boolean(projectId && canViewTasks)],
      ['contracts', `/contracts?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewContracts)],
      ['contractPrograms', `/contract-programs?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewContracts)],
      ['warehouseReceipts', `/warehouse-receipts?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewWarehouse)],
      ['inventoryLots', `/inventory-lots?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewInventory)],
      ['truckTrips', `/truck-trips?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewLogistics)],
      ['shipmentAllocations', `/shipment-allocations?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewShipping)],
      ['documents', `/projects/${encodeURIComponent(projectId)}/documents`, Boolean(projectId && canViewDocuments)],
      ['documentRequirements', `/projects/${encodeURIComponent(projectId)}/document-requirements`, Boolean(projectId && canViewDocuments)],
      ['apInvoices', `/ap-invoices?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewFinance)],
      ['arInvoices', `/ar-invoices?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewFinance)],
      ['cashAdvances', `/cash-advances?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewFinance)],
      ['journalEntries', `/journal-entries?projectId=${encodeURIComponent(projectId)}`, Boolean(projectId && canViewAccounting)],
      ['projectReport', `/reports/project/${encodeURIComponent(projectId)}`, Boolean(projectId && canViewReports)],
    ];
    const enabled = requests.filter(([, , active]) => active);
    const results = await Promise.all(enabled.map(async ([key, path]) => {
      try { return { key, value: await get<RecordData>(path), error: '' }; }
      catch (error) { return { key, value: null, error: error instanceof Error ? error.message : 'Sumber data gagal dimuat.' }; }
    }));
    const data: DashboardData = {};
    const errors: string[] = [];
    for (const result of results) {
      if (result.value) Object.assign(data, { [result.key]: result.value });
      if (result.error) errors.push(`${String(result.key)}: ${result.error}`);
    }
    if (!projectId && activeUser?.platformAdmin !== true) errors.push('Pilih Project untuk memuat data dashboard.');
    if (requestGeneration !== loadGeneration.current) return;
    setState({ data, loading: false, errors });
  }, [projectId, activeUser?.id, activeUser?.platformAdmin, canViewTasks, canViewContracts, canViewInventory, canViewWarehouse, canViewLogistics, canViewShipping, canViewDocuments, canViewFinance, canViewAccounting, canViewReports, revision]);

  useEffect(() => { void load(); }, [load]);

  const pmAppointmentActive = (state.data.pmAppointment as RecordData | undefined)?.appointment?.status === 'active';
  const pmPortfolioRows: RecordData[] = Array.isArray((state.data.pmPortfolio as RecordData | undefined)?.projects)
    ? (state.data.pmPortfolio as RecordData).projects : [];

  useEffect(() => {
    let cancelled = false;
    if (!pmAppointmentActive) {
      setPmPortfolioProgress({});
      setPmPortfolioProgressLoading(false);
      return () => { cancelled = true; };
    }
    setPmPortfolioProgressLoading(true);
    const requests = pmPortfolioRows.map(async (project: RecordData) => {
      const id = typeof project.project_id === 'string' ? project.project_id : '';
      if (!id) return [String(project.project_id || 'unknown'), { error: 'Project ID tidak tersedia.' }] as const;
      try {
        const result = await get<RecordData>(`/projects/${encodeURIComponent(id)}/progress-summary`);
        return [id, result] as const;
      } catch (error) {
        return [id, { error: error instanceof Error ? error.message : 'Progress source tidak tersedia.' }] as const;
      }
    });
    Promise.all(requests).then(results => {
      if (cancelled) return;
      setPmPortfolioProgress(Object.fromEntries(results));
      setPmPortfolioProgressLoading(false);
    });
    return () => { cancelled = true; };
  }, [pmAppointmentActive, state.data.pmPortfolio, revision]);

  const primaryRole = roles.length ? roles.map((r: string) => ROLE_META[r]?.label || labelRole(r)).join(' · ') : 'Belum ada role aktif pada Project ini';
  const roleCards = roles.map((role: string) => ROLE_META[role] || { label: labelRole(role), focus: 'Ikuti permission aktif dan tugas yang diberikan pada Project ini.', outputs: 'Data yang dapat diakses mengikuti assignment aktif.', links: [] });
  const data = state.data;
  const workItemRows: RecordData[] | null = Array.isArray((data.workItems as RecordData | undefined)?.workItems) ? (data.workItems as RecordData).workItems : null;
  const urgentWorkItems = !state.loading && !sourceFailed('workItems') && Array.isArray(workItemRows)
    ? workItemRows.map((item, index) => ({ item, index, urgency: getWorkUrgency(item) }))
        .filter((entry): entry is { item: RecordData; index: number; urgency: WorkUrgency } => entry.urgency !== null)
        .sort((a, b) => b.urgency.score - a.urgency.score || a.index - b.index)
        .slice(0, 8)
    : [];
  const sourceFailed = (key: keyof DashboardData) => state.errors.some(error => error.startsWith(String(key) + ':'));
  const pmPortfolioKnown = !state.loading && !sourceFailed('pmPortfolio') && Array.isArray((data.pmPortfolio as RecordData | undefined)?.projects);
  const workStatusKnown = Array.isArray(workItemRows) && workItemRows.every(item => typeof item.status === 'string' && item.status.trim().length > 0);
  const workStatusBreakdown = workStatusKnown ? Object.entries(workItemRows!.reduce((acc:Record<string,number>, item) => { const status=String(item.status).trim().toLowerCase(); acc[status]=(acc[status]||0)+1; return acc; }, {})).sort((a,b)=>b[1]-a[1]) : [];
  const count = (key: keyof DashboardData, field: string) => { if (sourceFailed(key) || !Object.prototype.hasOwnProperty.call(data, key)) return '—'; const rows = (data[key] as RecordData | undefined)?.[field]; return Array.isArray(rows) ? fmt(rows.length) : '—'; };
  const metrics: Array<{ label: string; value: string; note: string; href: string; icon: typeof Activity }> = [];
  if (canViewWork) metrics.push({ label: 'Tugas Saya', value: count('workItems', 'workItems'), note: canViewTasks ? 'Antrean Project untuk PM' : 'Antrean role/assignee aktif', href: '/my-work', icon: ClipboardList });
  if (canViewContracts) metrics.push({ label: 'Kontrak', value: count('contracts', 'contracts'), note: 'Kontrak dalam Project', href: '/contracts', icon: BriefcaseBusiness });
  if (canViewWarehouse) metrics.push({ label: 'Penerimaan gudang', value: count('warehouseReceipts', 'warehouseReceipts'), note: 'Goods receipt tercatat', href: '/warehouse', icon: Boxes });
  if (canViewInventory) metrics.push({ label: 'Lot inventori', value: count('inventoryLots', 'inventoryLots'), note: 'Lot tercatat; bukan QA release', href: '/warehouse', icon: Boxes });
  if (canViewLogistics) metrics.push({ label: 'Trip transport', value: count('truckTrips', 'truckTrips'), note: 'Perjalanan tercatat', href: '/operations', icon: Truck });
  if (canViewShipping) metrics.push({ label: 'Alokasi shipment', value: count('shipmentAllocations', 'shipmentAllocations'), note: 'Alokasi yang terlihat', href: '/shipment-allocations', icon: Ship });
  if (canViewDocuments) metrics.push({ label: 'Dokumen', value: count('documents', 'documents'), note: 'Bukti dokumen tercatat', href: '/compliance', icon: FileCheck2 });
  if (canViewFinance) metrics.push({ label: 'AP + AR', value: sourceFailed('apInvoices') || sourceFailed('arInvoices') || !Array.isArray((data.apInvoices as RecordData)?.apInvoices) || !Array.isArray((data.arInvoices as RecordData)?.arInvoices) ? '—' : String((data.apInvoices as RecordData).apInvoices.length + (data.arInvoices as RecordData).arInvoices.length), note: 'Invoice terlihat; bukan bukti pembayaran', href: '/finance', icon: Wallet });
  if (canViewAccounting) metrics.push({ label: 'Jurnal', value: count('journalEntries', 'journalEntries'), note: 'Entri jurnal yang terlihat', href: '/journal-entries', icon: FileCheck2 });
  if (activeUser?.platformAdmin === true) metrics.unshift({ label: 'Project terlihat', value: count('projects', 'projects'), note: 'Dalam cakupan akun platform', href: '/projects', icon: BriefcaseBusiness });

  const readiness = [
    { label: 'Kontrak & program', status: hasPageAccess('contracts', activeUser as WorkspaceAccessUser) ? 'available' : 'permission', count: sourceFailed('contracts') || sourceFailed('contractPrograms') || !Array.isArray((data.contracts as RecordData)?.contracts) || !Array.isArray((data.contractPrograms as RecordData)?.contractPrograms) ? '—' : fmt((data.contracts as RecordData).contracts.length + (data.contractPrograms as RecordData).contractPrograms.length), note: 'Kontrak dan program kontrak', href: '/contracts' },
    { label: 'Production, packing & quality', status: (hasPageAccess('operations', activeUser as WorkspaceAccessUser) || hasPageAccess('p1-workflows', activeUser as WorkspaceAccessUser)) ? 'not_integrated' : 'permission', count: 'Workflow Center', note: 'Production Batch, Packing Batch, QC Sample, Lab Result dan QA Release tersedia sebagai workflow; belum menjadi metrics/readiness terintegrasi.', href: hasPageAccess('p1-workflows', activeUser as WorkspaceAccessUser) ? '/p1-workflows' : '/operations' },
    { label: 'Warehouse & inventory', status: hasPageAccess('warehouse', activeUser as WorkspaceAccessUser) ? 'available' : 'permission', count: sourceFailed('warehouseReceipts') || sourceFailed('inventoryLots') || !Array.isArray((data.warehouseReceipts as RecordData)?.warehouseReceipts) || !Array.isArray((data.inventoryLots as RecordData)?.inventoryLots) ? '—' : fmt((data.warehouseReceipts as RecordData).warehouseReceipts.length + (data.inventoryLots as RecordData).inventoryLots.length), note: 'Penerimaan dan lot; hold/reservation/QA release perlu dibuka pada modul sumber', href: '/warehouse' },
    { label: 'Inland logistics', status: hasPageAccess('operations', activeUser as WorkspaceAccessUser) ? 'available' : 'permission', count: count('truckTrips','truckTrips'), note: 'Trip tercatat; ETA/SLA dan road suitability tidak diinferensikan', href: '/operations' },
    { label: 'Port & loading', status: (hasPageAccess('port-network', activeUser as WorkspaceAccessUser) || hasPageAccess('maritime-operations', activeUser as WorkspaceAccessUser)) ? 'not_integrated' : 'permission', count: 'Workflow Center / Maritime', note: 'Vessel/Port Call, Loading Plan, survey, acknowledgement dan laytime ada di workflow; actual quantity/shift readiness belum ter-reconcile. Status Parsial / read-only; AIS provider rights/freshness, buyer grants dan actual sign-off tetap belum acceptance.', href: hasPageAccess('maritime-operations', activeUser as WorkspaceAccessUser) ? '/maritime-operations' : '/port-network' },
    { label: 'Shipment allocation', status: hasPageAccess('shipment-allocations', activeUser as WorkspaceAccessUser) ? 'available' : 'permission', count: count('shipmentAllocations','shipmentAllocations'), note: 'Alokasi; bukan bukti loading selesai', href: '/shipment-allocations' },
    { label: 'Export documents', status: hasPageAccess('compliance', activeUser as WorkspaceAccessUser) ? 'available' : 'permission', count: sourceFailed('documents') || !Array.isArray((data.documents as RecordData)?.documents) ? '—' : fmt((data.documents as RecordData).documents.length), note: 'Dokumen tercatat; LC checks and field-level cross-check belum terintegrasi', href: '/compliance' },
    { label: 'Field mobile capture & offline sync', status: hasPageAccess('field', activeUser as WorkspaceAccessUser) ? 'not_integrated' : 'permission', count: 'Draft lokal', note: 'GPS, foto bukti, assignment cache dan IndexedDB offline draft tersedia; authenticated server upload/sync, checksum, idempotent submission dan maker-checker review sudah diimplementasikan. UAT mobile, offline recovery, conflict handling dan validasi multi-role Neon runtime masih perlu dibuktikan; barcode dan signature digital belum tersedia.', href: '/field' },
    { label: 'Official customs / permit status', status: hasPageAccess('compliance', activeUser as WorkspaceAccessUser) ? 'not_integrated' : 'permission', count: 'Belum terintegrasi', note: 'PEB/NPE, Lartas/permit, COO/e-SKA dan status otoritas harus diverifikasi dari sumber resmi/dokumen evidence.', href: '/compliance' },
    { label: 'Quantity / document reconciliation', status: hasPageAccess('reports', activeUser as WorkspaceAccessUser) ? 'not_integrated' : 'permission', count: 'Belum tersedia', note: 'Advisory comparison core telah diuji; belum terhubung ke API transaction data, evidence linkage, atau dashboard reconciliation contract → receipt → lot → truck → loading tally/survey → B/L → PEB/NPE.', href: '/reports' },
    { label: 'Open-source / external cross-check', status: hasPageAccess('reports', activeUser as WorkspaceAccessUser) ? 'not_integrated' : 'permission', count: 'Belum terhubung', note: 'BPS/UN Comtrade agregat dan OSM/route context hanya anomaly/context checks; tidak menggantikan transaction evidence.', href: '/reports' },
    { label: 'Finance & Accounting', status: (hasPageAccess('finance', activeUser as WorkspaceAccessUser) || hasPageAccess('journal-entries', activeUser as WorkspaceAccessUser)) ? 'available' : 'permission', count: sourceFailed('apInvoices') || sourceFailed('arInvoices') || sourceFailed('journalEntries') || !Array.isArray((data.apInvoices as RecordData)?.apInvoices) || !Array.isArray((data.arInvoices as RecordData)?.arInvoices) || !Array.isArray((data.journalEntries as RecordData)?.journalEntries) ? '—' : fmt((data.apInvoices as RecordData).apInvoices.length + (data.arInvoices as RecordData).arInvoices.length + (data.journalEntries as RecordData).journalEntries.length), note: 'Invoice/jurnal; bank transfer execution di luar scope Finance PKE', href: hasPageAccess('finance', activeUser as WorkspaceAccessUser) ? '/finance' : '/journal-entries' },
  ];

  const dashboardShortcuts = [
    { label: 'Project', to: '/projects', page: 'projects', icon: BriefcaseBusiness },
    { label: 'Panduan', action: 'guide', icon: BookOpen },
    { label: 'Role & Akses', to: '/access', page: 'access', icon: ShieldCheck },
    { label: 'People', to: '/people-work', page: 'people-work', icon: Users },
    { label: 'Tugas & Workflow', to: '/my-work', page: 'my-work', icon: ClipboardList },
    { label: 'Operasional', to: '/operations', page: 'operations', icon: Truck },
    { label: 'Dokumen', to: '/compliance', page: 'compliance', icon: FileCheck2 },
    { label: 'Keuangan', to: '/finance', page: 'finance', icon: Wallet },
    { label: 'Laporan', to: '/reports', page: 'reports', icon: ChartNoAxesCombined },
  ].filter(item => item.action === 'guide' || (typeof item.page === 'string' && hasPageAccess(item.page, activeUser as WorkspaceAccessUser)));
  const adminProjects: RecordData[] = Array.isArray((data.adminPortfolio as RecordData | undefined)?.projects)
    ? (data.adminPortfolio as RecordData).projects : [];
  const adminProjectStatus = adminProjects.every(project => typeof project.status === 'string' && project.status.trim())
    ? Object.entries(adminProjects.reduce((counts: Record<string, number>, project) => {
        const key = String(project.status).trim().toLowerCase();
        counts[key] = (counts[key] || 0) + 1;
        return counts;
      }, {})).sort((a, b) => b[1] - a[1]) : [];
  const adminProjectStatusKnown = Array.isArray((data.adminPortfolio as RecordData | undefined)?.projects)
    && !sourceFailed('adminPortfolio') && !state.loading
    && adminProjects.every(project => typeof project.status === 'string' && project.status.trim());

  return <div className="role-dashboard role-dashboard-home">
    <div className="dashboard-welcome">
      <div><div className="eyebrow">PKE WORKSPACE</div><h1>Dashboard</h1><p>Semua pekerjaan lebih sederhana. Pilih kebutuhan Anda, lalu lanjutkan dari satu tempat.</p></div>
      <button className="secondary-button" onClick={() => setRevision(v => v + 1)}><RefreshCw size={16} /> Segarkan</button>
    </div>
    <section className="dashboard-launcher" aria-label="Navigasi cepat">
      <div className="dashboard-section-heading"><div><h2>Akses cepat</h2><p>Menu penting sesuai role dan kewenangan Anda.</p></div></div>
      <div className="dashboard-icon-grid">
        {dashboardShortcuts.map(item => {
          const Icon = item.icon;
          return item.action === 'guide'
            ? <button type="button" className={showGuide ? 'dashboard-icon-tile is-selected' : 'dashboard-icon-tile'} key={item.label} onClick={() => setShowGuide(value => !value)} aria-expanded={showGuide}><span className="dashboard-icon-art"><Icon size={23}/></span><strong>{item.label}</strong></button>
            : <Link className="dashboard-icon-tile" to={item.to!} key={item.label}><span className="dashboard-icon-art"><Icon size={23}/></span><strong>{item.label}</strong></Link>;
        })}
      </div>
    </section>
    {showGuide && <section className="dashboard-guide-panel" id="dashboard-guide"><GeneralAppGuide /><RoleDashboardGuide roles={roles} /></section>}
    {urgentWorkItems.length > 0 && canViewWork && <section className="dashboard-urgency" aria-label="Pekerjaan mendesak">
      <div className="dashboard-section-heading"><div><div className="eyebrow">PRIORITAS OTOMATIS</div><h2>Yang perlu ditangani sekarang</h2><p>Diurutkan berdasarkan tenggat, status terblokir, dan prioritas tugas. Bagian ini hilang otomatis jika tidak ada pekerjaan mendesak.</p></div><Link to="/my-work">Buka semua tugas <ArrowRight size={15}/></Link></div>
      <div className="dashboard-urgency-slider" role="list" aria-label="Daftar pekerjaan berdasarkan urgensi">
        {urgentWorkItems.map(({ item, urgency }) => {
          const UrgencyIcon = urgency.icon;
          return <article className={`dashboard-urgency-card dashboard-urgency-card--${urgency.level}`} key={String(item.id || item.title)}>
            <div className="dashboard-urgency-card-top"><span className="dashboard-urgency-icon"><UrgencyIcon size={20}/></span><span className={`dashboard-urgency-label dashboard-urgency-label--${urgency.level}`}>{urgency.label}</span></div>
            <strong>{String(item.title || item.name || 'Pekerjaan tanpa judul')}</strong>
            <p>{urgency.reason}{item.owner_role_code ? ` · ${String(item.owner_role_code).replace(/_/g, ' ')}` : ''}</p>
            <div className="dashboard-urgency-card-foot"><span>{item.due_at ? `Tenggat ${safeDateTime(item.due_at)}` : 'Tenggat belum ditentukan'}</span><Link to="/my-work">Tindak lanjuti <ArrowRight size={13}/></Link></div>
          </article>;
        })}
      </div>
      <div className="dashboard-urgency-hint"><span>Geser kartu untuk melihat prioritas berikutnya</span><span>{urgentWorkItems.length} pekerjaan mendesak</span></div>
    </section>}
    <section className="dashboard-insights" aria-label="Visual ringkasan pekerjaan">
      <div className="dashboard-section-heading"><div><h2>Kondisi workspace</h2><p>Ringkasan visual dari data yang berhasil dimuat dan dapat Anda akses.</p></div><span className="dashboard-data-state">{state.loading ? 'Memuat data…' : state.errors.length ? 'Sebagian sumber perlu diperiksa' : 'Data terbaru tersedia'}</span></div>
      <div className="dashboard-kpi-grid">
        {metrics.slice(0, 4).map(metric => {
          const Icon = metric.icon;
          return <Link className="dashboard-kpi" to={metric.href} key={metric.label}><span className="dashboard-kpi-icon"><Icon size={18}/></span><span className="dashboard-kpi-label">{metric.label}</span><strong>{state.loading ? '…' : metric.value}</strong></Link>;
        })}
      </div>
      <div className="dashboard-visual-grid">
        {canViewWork && <article className="dashboard-visual-card">
          <div className="dashboard-visual-heading"><div><h3>Komposisi pekerjaan</h3><p>Status antrean yang dapat Anda akses</p></div><ClipboardList size={19}/></div>
          {workStatusKnown && workItemRows!.length > 0 ? <>
            <div className="dashboard-visual-bar" role="img" aria-label={workStatusBreakdown.map(([status, total]) => status + ': ' + total).join(', ')}>{workStatusBreakdown.map(([status, total], index) => <span key={status} className={'role-dashboard-chart-segment role-dashboard-chart-segment-' + (index % 5)} style={{width: (Number(total) / workItemRows!.length * 100) + '%'}} title={status + ': ' + total}/>)}</div>
            <div className="dashboard-visual-legend">{workStatusBreakdown.map(([status, total], index) => <div key={status}><span className={'role-dashboard-chart-dot role-dashboard-chart-segment-' + (index % 5)}/><span>{status.replace(/_/g, ' ')}</span><strong>{total}</strong></div>)}</div>
          </> : <p className="dashboard-visual-empty">{state.loading ? 'Memuat antrean…' : workStatusKnown ? 'Belum ada pekerjaan pada antrean ini.' : 'Data antrean belum dapat diverifikasi.'}</p>}
        </article>}
        {activeUser?.platformAdmin === true && <article className="dashboard-visual-card">
          <div className="dashboard-visual-heading"><div><h3>Portofolio proyek</h3><p>Distribusi status proyek yang terverifikasi</p></div><BriefcaseBusiness size={19}/></div>
          {adminProjectStatusKnown && adminProjects.length > 0 ? <>
            <div className="dashboard-visual-bar" role="img" aria-label={adminProjectStatus.map(([status, total]) => status + ': ' + total).join(', ')}>{adminProjectStatus.map(([status, total], index) => <span key={status} className={'role-dashboard-chart-segment role-dashboard-chart-segment-' + (index % 5)} style={{width: (Number(total) / adminProjects.length * 100) + '%'}} title={status + ': ' + total}/>)}</div>
            <div className="dashboard-visual-legend">{adminProjectStatus.map(([status, total], index) => <div key={status}><span className={'role-dashboard-chart-dot role-dashboard-chart-segment-' + (index % 5)}/><span>{status.replace(/_/g, ' ')}</span><strong>{total}</strong></div>)}</div>
          </> : <p className="dashboard-visual-empty">{state.loading ? 'Memuat portofolio…' : adminProjectStatusKnown ? 'Belum ada proyek pada cakupan akun.' : 'Ringkasan portofolio belum dapat diverifikasi.'}</p>}
        </article>}
        {pmAppointmentActive && <article className="dashboard-visual-card dashboard-visual-card-wide">
          <div className="dashboard-visual-heading"><div><h3>Progres portfolio PM</h3><p>Aktual kuantitas hanya ditampilkan jika rekonsiliasi diterima dan terverifikasi.</p></div><ChartNoAxesCombined size={19}/></div>
          {pmPortfolioProgressLoading ? <p className="dashboard-visual-empty">Memuat progres proyek…</p> : !pmPortfolioKnown ? <p className="dashboard-visual-empty">Portfolio belum dapat diverifikasi. Coba segarkan halaman.</p> : pmPortfolioRows.length === 0 ? <p className="dashboard-visual-empty">Belum ada proyek pada portfolio PM aktif.</p> : <div className="dashboard-progress-list">{pmPortfolioRows.slice(0, 5).map(project => {
            const progress = pmPortfolioProgress[project.project_id];
            const target = progress?.target;
            const verified = Boolean(progress && !progress.error && target?.status === 'verified'
              && [target.targetQuantity, target.actualQuantity, target.remainingQuantity, target.progressPercent]
                .every(value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value))));
            const percent = verified ? Math.max(0, Math.min(100, Number(target.progressPercent))) : null;
            return <div className="dashboard-progress-row" key={project.project_id}><div><strong>{project.project_name || project.project_id}</strong><span>{verified && percent !== null ? percent.toLocaleString('id-ID') + '% terverifikasi' : 'Progres belum terverifikasi'}</span></div>{verified && percent !== null ? <div className="dashboard-progress-track" role="progressbar" aria-label={'Progress kuantitas ' + (project.project_name || project.project_id)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={percent + '% terverifikasi'}><span style={{width: percent + '%'}}/></div> : <span className="dashboard-progress-unknown">Menunggu bukti kuantitas diterima</span>}</div>;
          })}</div>}
        </article>}
      </div>
      {state.errors.length > 0 && <p className="dashboard-source-note"><AlertCircle size={14}/> Sebagian data belum termuat. Nilai yang tidak terverifikasi tidak dihitung sebagai nol.</p>}
    </section>
    <details className="dashboard-detail-drawer">
      <summary><span><strong>Detail dashboard</strong><small>Informasi lanjutan, pengelolaan, antrean dan kesiapan proses</small></span><span className="dashboard-detail-action">Buka detail <ArrowRight size={15}/></span></summary>
      <div className="dashboard-detail-content">
    {activeUser?.platformAdmin === true && <AdminControlCenter portfolio={(data.adminPortfolio as RecordData | undefined)?.portfolio} projects={Array.isArray((data.adminPortfolio as RecordData | undefined)?.projects) ? (data.adminPortfolio as RecordData).projects : undefined} projectProgress={Array.isArray((data.adminPortfolio as RecordData | undefined)?.projectProgress) ? (data.adminPortfolio as RecordData).projectProgress : undefined} workItems={Array.isArray((data.adminPortfolio as RecordData | undefined)?.workItems) ? (data.adminPortfolio as RecordData).workItems : undefined} selectedProjectId={projectId} loading={state.loading} errors={sourceFailed('adminPortfolio') ? state.errors.filter(error => error.startsWith('adminPortfolio:')) : []} freshness={(data.adminPortfolio as RecordData | undefined)?.dataFreshness || null} refresh={() => setRevision(v => v + 1)} allowedPages={Object.values(ROLE_LINK_PAGE_KEYS).filter(page => hasPageAccess(page, activeUser as WorkspaceAccessUser))} canOpenProjectDetail={hasPageAccess('project-detail', activeUser as WorkspaceAccessUser)} />}
    <section className="panel role-identity"><div><div className="eyebrow">PROJECT / ROLE AKTIF</div><h2>{projectId ? 'Project terpilih' : activeUser?.platformAdmin ? 'Platform workspace' : 'Project belum dipilih'}</h2><p>{projectId || 'Pilih Project dari bagian atas untuk membuka data kerja.'}</p></div><div className="role-chip-list">{roles.map((r: string) => <span className="role-chip" key={r}>{ROLE_META[r]?.label || labelRole(r)}</span>)}</div></section>

    {roles.includes('project_admin') && activeUser?.platformAdmin !== true && <section className="panel ux-priority-panel"><div className="ux-priority-heading"><div><div className="eyebrow">UX-02 · PROJECT ADMIN</div><h2>Administrasi Project</h2><p>Kelola konfigurasi dan anggota pada Project yang sedang dipilih.</p></div><span className="ux-context-badge">{projectId ? 'Project-scoped' : 'Pilih Project'}</span></div>{!projectId && <div className="inline-warning">Pilih Project terlebih dahulu. Admin Project tidak otomatis memiliki scope Platform.</div>}<div className="ux-priority-grid">{!projectId || hasPageAccess('project-configuration', activeUser as WorkspaceAccessUser) ? <Link to={projectId ? `/projects/${encodeURIComponent(projectId)}/configuration` : '/projects'}><span className="dashboard-icon-art"><BriefcaseBusiness size={21}/></span><strong>Configuration</strong><small>Parameter Project dan konfigurasi</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><BriefcaseBusiness size={21}/></span><strong>Configuration</strong><small>Permission tidak tersedia</small></div>}{!projectId || hasPageAccess('project-members', activeUser as WorkspaceAccessUser) ? <Link to={projectId ? `/projects/${encodeURIComponent(projectId)}/members` : '/projects'}><span className="dashboard-icon-art"><Users size={21}/></span><strong>Members & Assignment</strong><small>Keanggotaan dan assignment aktif</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><Users size={21}/></span><strong>Members & Assignment</strong><small>Permission tidak tersedia</small></div>}{!projectId || hasPageAccess('project-roles', activeUser as WorkspaceAccessUser) ? <Link to={projectId ? `/projects/${encodeURIComponent(projectId)}/roles` : '/projects'}><span className="dashboard-icon-art"><ShieldCheck size={21}/></span><strong>Project Roles</strong><small>Role assignment scoped pada Project</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><ShieldCheck size={21}/></span><strong>Project Roles</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('access', activeUser as WorkspaceAccessUser) ? <Link to="/access"><span className="dashboard-icon-art"><Activity size={21}/></span><strong>Access Review</strong><small>Permission view sesuai scope aktif</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><Activity size={21}/></span><strong>Access Review</strong><small>Permission tidak tersedia</small></div>}</div><p className="ux-dependency-note">Project Admin scope berbeda dari Platform Admin. Semua tindakan tetap diverifikasi API/RLS.</p></section>}
    {pmAppointmentActive && <section className="panel ux-priority-panel" data-testid="pm-portfolio-control-tower">
      <div className="section-heading"><div><div className="eyebrow">PM CONTROL TOWER · GLOBAL APPOINTMENT</div><h2>Portfolio Project Saya</h2><p>Daftar Project berasal dari kepemilikan PM yang aktif. Progress dan blocker dimuat per Project melalui endpoint yang tetap memeriksa permission.</p></div><span className="ux-context-badge">{pmPortfolioKnown ? pmPortfolioRows.length + ' Project' : 'Portfolio belum terverifikasi'}</span></div>
      <div className="role-metric-grid">
        <div className="panel role-metric"><BriefcaseBusiness size={19}/><span>Project dalam portfolio</span><strong>{pmPortfolioKnown ? pmPortfolioRows.length : '—'}</strong><small>{pmPortfolioKnown ? 'Project aktif milik PM yang ditunjuk' : 'Portfolio belum dapat diverifikasi'}</small></div>
        <div className="panel role-metric"><ClipboardList size={19}/><span>Summary lengkap</span><strong>{!pmPortfolioKnown ? '—' : pmPortfolioProgressLoading ? '…' : pmPortfolioRows.length === 0 ? 0 : pmPortfolioRows.every((p: RecordData) => { const x=pmPortfolioProgress[p.project_id]; return x && !x.error && typeof x.target?.status === 'string' && ['workItems','blocked','overdue','unassigned'].every(k => typeof x.blockers?.[k] === 'number' && Number.isFinite(x.blockers[k])); }) ? pmPortfolioRows.length : '—'}</strong><small>Target dan blocker tersedia; bukan status jadwal</small></div>
        <div className="panel role-metric"><AlertCircle size={19}/><span>Blocker / overdue</span><strong>{!pmPortfolioKnown ? '—' : pmPortfolioProgressLoading ? '…' : pmPortfolioRows.length === 0 ? 0 : pmPortfolioRows.every((p: RecordData) => { const x=pmPortfolioProgress[p.project_id]; return x && !x.error && ['workItems','blocked','overdue','unassigned'].every(k => typeof x.blockers?.[k] === 'number' && Number.isFinite(x.blockers[k])); }) ? pmPortfolioRows.reduce((n: number,p: RecordData) => n + pmPortfolioProgress[p.project_id].blockers.blocked + pmPortfolioProgress[p.project_id].blockers.overdue,0) : '—'}</strong><small>{!pmPortfolioKnown ? 'Portfolio belum dapat diverifikasi' : pmPortfolioRows.length === 0 ? 'Tidak ada Project aktif' : pmPortfolioRows.every((p: RecordData) => { const x=pmPortfolioProgress[p.project_id]; return x && !x.error && ['workItems','blocked','overdue','unassigned'].every(k => typeof x.blockers?.[k] === 'number' && Number.isFinite(x.blockers[k])); }) ? 'Jumlah lintas Project dengan payload lengkap' : 'Belum terverifikasi untuk seluruh portfolio'}</small></div>
      </div>
      {!pmPortfolioKnown ? <div className="inline-warning">PM Portfolio API belum tersedia atau payload belum valid. Daftar Project tidak dapat diverifikasi.</div> : pmPortfolioRows.length === 0 ? <p className="role-empty">Belum ada Project aktif pada portfolio PM ini.</p> : <div className="stack-list">{pmPortfolioRows.map((project: RecordData) => {
        const progress = pmPortfolioProgress[project.project_id];
        const blockers = progress && !progress.error && ['workItems','blocked','overdue','unassigned'].every(k => typeof progress.blockers?.[k] === 'number' && Number.isFinite(progress.blockers[k]));
        const target = progress && !progress.error ? progress.target : null;
        return <div className="role-readiness-row" key={project.project_id}>
          <div><strong><Link to={`/projects/${encodeURIComponent(project.project_id)}`}>{project.project_name || project.project_id}</Link></strong><small>{project.buyer_name || 'Buyer belum tersedia'} · {project.basis_reference || 'Basis belum tersedia'} · Target {project.target_quantity ?? '—'} {project.settlement_unit || ''} · Status {project.project_status || '—'}</small><small>{target?.status === 'verified' && target.actualQuantity != null ? `Accepted actual ${target.actualQuantity} ${target.unit || ''} · ${target.progressPercent ?? '—'}%` : 'Accepted actual belum terverifikasi'} · {blockers ? `${progress.blockers.blocked} blocked · ${progress.blockers.overdue} overdue · ${progress.blockers.unassigned} unassigned` : 'Blocker summary belum terverifikasi'}</small></div>
          <span>{pmPortfolioProgressLoading ? 'Memuat…' : progress?.error ? 'Sumber tidak tersedia' : project.project_status || 'Project'}</span>
        </div>;
      })}</div>}
      <p className="ux-dependency-note">Schedule health tetap tidak dinilai tanpa baseline bertanggal yang disetujui. Setiap ringkasan tunduk pada izin Project masing-masing; data gagal/parsial tidak dijumlahkan sebagai nol.</p>
    </section>}
    {(roles.includes('pm') || pmAppointmentActive) && <section className="panel ux-priority-panel"><div className="ux-priority-heading"><div><div className="eyebrow">UX-03 · PROJECT MANAGER COCKPIT</div><h2>Project 360 · Fokus Tindak Lanjut</h2><p>Antrean, workstream, dan hand-off dalam satu titik masuk.</p></div><span className="ux-context-badge">{projectId ? 'Project-scoped' : 'Pilih Project'}</span></div>{!projectId && <div className="inline-warning">Pilih Project aktif dari header sebelum membuka detail operasional. Data Project tidak boleh tercampur lintas konteks.</div>}<div className="ux-priority-grid">{hasPageAccess('my-work', activeUser as WorkspaceAccessUser) ? <Link to="/my-work"><span className="dashboard-icon-art"><ClipboardList size={21}/></span><strong>Task Inbox</strong><small>Due, overdue, blocked, approval, hand-off</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><ClipboardList size={21}/></span><strong>Task Inbox</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('contracts', activeUser as WorkspaceAccessUser) ? <Link to="/contracts"><span className="dashboard-icon-art"><FileCheck2 size={21}/></span><strong>Contract & Supply</strong><small>Requirement, supplier, delivery plan</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><FileCheck2 size={21}/></span><strong>Contract & Supply</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('operations', activeUser as WorkspaceAccessUser) ? <Link to="/operations"><span className="dashboard-icon-art"><Truck size={21}/></span><strong>Operations</strong><small>Dispatch, trip, warehouse hand-off</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><Truck size={21}/></span><strong>Operations</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('port-network', activeUser as WorkspaceAccessUser) ? <Link to="/port-network"><span className="dashboard-icon-art"><Boxes size={21}/></span><strong>Port & Terminal</strong><small>Port selection, terminal readiness</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><Boxes size={21}/></span><strong>Port & Terminal</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('maritime-operations', activeUser as WorkspaceAccessUser) ? <Link to="/maritime-operations"><span className="dashboard-icon-art"><Ship size={21}/></span><strong>Shipping</strong><small>Nomination, voyage, shipment events</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><Ship size={21}/></span><strong>Shipping</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('compliance', activeUser as WorkspaceAccessUser) ? <Link to="/compliance"><span className="dashboard-icon-art"><ShieldCheck size={21}/></span><strong>Compliance</strong><small>Checklist, review, expiry, readiness</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><ShieldCheck size={21}/></span><strong>Compliance</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('finance', activeUser as WorkspaceAccessUser) ? <Link to="/finance"><span className="dashboard-icon-art"><Wallet size={21}/></span><strong>Finance</strong><small>Budget, commitment, obligations; preserve P07 semantics</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><Wallet size={21}/></span><strong>Finance</strong><small>Permission tidak tersedia</small></div>}{hasPageAccess('reports', activeUser as WorkspaceAccessUser) ? <Link to="/reports"><span className="dashboard-icon-art"><ChartNoAxesCombined size={21}/></span><strong>Reports</strong><small>Performance and source-backed status</small><ArrowRight size={16}/></Link> : <div><span className="dashboard-icon-art"><ChartNoAxesCombined size={21}/></span><strong>Reports</strong><small>Permission tidak tersedia</small></div>}</div><p className="ux-dependency-note">This panel is a navigation cockpit. It does not replace Project-level permission checks or create approval/transaction actions.</p></section>}
        <BuyerAccessControlPanel projectId={projectId} platformAdmin={activeUser?.platformAdmin===true} canManage={activeUser?.platformAdmin===true||hasProjectPermission('buyer.visibility.manage',activeUser)} />
    {activeUser?.platformAdmin===true&&<section id="p17-admin-export-control-tower" className="panel"><div className="eyebrow">P17 · ADMIN EXPORT CONTROL TOWER</div><h3>Portfolio Project Export</h3><p>Ringkasan lintas Project dari shipment, loading, dokumen dan work item aktual. Planned quantity bukan loaded quantity.</p>{sourceFailed('p17AdminControlTower')?<div className="inline-warning">Control Tower Admin tidak tersedia dari sumber database.</div>:<div className="role-readiness-list">{(((data.p17AdminControlTower as RecordData|undefined)?.projects)||[]).map((p:RecordData)=><div className="role-readiness-row" key={p.id}><div><strong>{p.name||p.id}</strong><small>Shipment {p.shipments?.shipment_count??'—'} · Planned {p.shipments?.planned_quantity??'—'} · Loading {p.loading?.loading_operations??'—'} · Voyages {p.voyages?.voyage_count??'—'} · Pending nominations {p.nominations?.pending_nominations??'—'} · Actual port calls {p.portCalls?.actual_port_calls??'—'} · Docs approved {p.documents?.approved_documents??'—'} · Overdue {p.workItems?.overdue_work_items??'—'} · Exceptions {p.workItems?.open_exceptions??'—'}</small></div><span>{p.status||'Project'}</span></div>)}</div>}</section>}
    <section className="role-focus-grid">{roleCards.map((role: RecordData, i: number) => <article className="panel role-focus-card" key={roles[i]}><div className="eyebrow">FOKUS ROLE</div><h3>{role.label}</h3><p>{role.focus}</p><small>{role.outputs}</small><div className="role-link-row">{role.links.filter((link: RecordData) => { const pageKey = ROLE_LINK_PAGE_KEYS[link.to]; return Boolean(pageKey && hasPageAccess(pageKey, activeUser as WorkspaceAccessUser)); }).map((link: RecordData) => <Link key={link.to} to={link.to}>{link.label} <ArrowRight size={13} /></Link>)}{role.links.length>0&&!role.links.some((link: RecordData) => { const pageKey=ROLE_LINK_PAGE_KEYS[link.to]; return Boolean(pageKey&&hasPageAccess(pageKey,activeUser as WorkspaceAccessUser)); })&&<small>Workspace links disembunyikan karena permission belum tersedia.</small>}</div></article>)}</section>
    <section className="role-metric-grid">{metrics.map((metric, i) => { const Icon = metric.icon; return <Link className="panel role-metric" to={metric.href} key={metric.label}><Icon size={19} /><span>{metric.label}</span><strong>{state.loading ? '…' : metric.value}</strong><small>{metric.note}</small></Link>; })}</section>
    {state.errors.length > 0 && <div className="inline-warning"><AlertCircle size={17} /><div><strong>Sumber belum seluruhnya berhasil dimuat</strong>{state.errors.map(error => <small key={error}>{error}</small>)}</div></div>}
    {state.loading && <div className="panel"><p>Memuat data sesuai permission Project…</p></div>}
    {!state.loading && canViewWork && <section className="panel"><div className="section-heading"><div><h2>{canViewTasks ? 'Antrean instruksi Project' : 'Antrean tugas saya'}</h2><p>{canViewTasks ? 'Task engine menjadi satu sumber antrean Project untuk PM.' : 'Task engine menampilkan tugas sesuai role aktif dan explicit assignee; tidak membuka antrean role lain.'} Notifikasi dibedakan dari acknowledgement dan penyelesaian tugas.</p></div><Link to="/my-work">Buka antrean <ArrowRight size={14} /></Link></div><div className="role-task-stats">{(['open', 'acknowledged', 'in_progress', 'blocked', 'submitted'] as const).map(status => <div key={status}><strong>{sourceFailed('workItems') || !workItemRows ? '—' : fmt(workItemRows.filter((item: RecordData) => item.status === status).length)}</strong><span>{status.replace(/_/g, ' ')}</span></div>)}</div><div className="role-dashboard-chart-block"><div className="role-dashboard-chart-heading"><strong>Komposisi status pekerjaan</strong><span>{workStatusKnown ? workItemRows!.length+' task · scope terotorisasi' : 'Data belum terverifikasi'}</span></div>{workStatusKnown && workItemRows!.length>0 ? <><div className="role-dashboard-chart-bar" role="img" aria-label={workStatusBreakdown.map(([status,n])=>status+': '+n).join(', ')}>{workStatusBreakdown.map(([status,n],i)=><span key={status} className={'role-dashboard-chart-segment role-dashboard-chart-segment-'+(i%5)} style={{width:(Number(n)/workItemRows!.length*100)+'%'}} title={status+': '+n}/>)}</div><div className="role-dashboard-chart-legend">{workStatusBreakdown.map(([status,n],i)=><div key={status}><span className={'role-dashboard-chart-dot role-dashboard-chart-segment-'+(i%5)}/><span>{status.replace(/_/g,' ')}</span><strong>{n} ({(Number(n)/workItemRows!.length*100).toFixed(0)}%)</strong></div>)}</div></> : <p className="role-empty">{workStatusKnown ? 'No Data: belum ada task.' : 'No Data / source belum lengkap. Tidak disimpulkan sebagai 0%.'}</p>}<div className="role-dashboard-schedule-note"><strong>Target vs aktual jadwal: belum terverifikasi</strong><span>Belum ada baseline bertanggal dan bobot milestone/task yang terverifikasi untuk menghitung On Track, At Risk, atau Behind Schedule. Persentase status task bukan persentase penyelesaian Project.</span></div></div>{(workItemRows || []).slice(0, 6).map((task: RecordData) => <div className="role-task-row" key={task.id}><div><strong>{task.title}</strong><small>{task.owner_role_code || 'Role'} · {task.priority || 'normal'} · tenggat {safeDateTime(task.due_at)}</small></div><span className={task.is_overdue ? 'role-status overdue' : 'role-status'}>{task.is_overdue ? 'overdue' : task.status}</span></div>)}{workItemRows?.length === 0 && <p className="role-empty">Belum ada task pada cakupan antrean yang dapat diakses.</p>}{workItemRows === null && !state.loading && <p className="role-empty">Antrean belum tersedia karena payload sumber belum terverifikasi.</p>}</section>}
    <section className="panel"><div className="section-heading"><div><h2>Export Process · Cross-check & Source Coverage</h2><p>Stage visibility lintas proses ekspor. Status record tidak berarti bukti independen sudah cocok; cross-check otomatis dan konfirmasi otoritas eksternal masih terpisah.</p></div><span className="muted">{state.loading ? 'Memuat…' : 'Data terkini dari API'}</span></div>{readiness.map(item => <div className={'role-readiness-row ' + (item.status === 'not_integrated' ? 'unavailable' : item.status === 'permission' ? 'permission-hidden' : '')} key={item.label}><div><strong>{item.status === 'permission' || !hasPageAccess(ROLE_LINK_PAGE_KEYS[item.href], activeUser as WorkspaceAccessUser) ? item.label : <Link to={item.href}>{item.label}</Link>}</strong><small>{item.status === 'permission' || !hasPageAccess(ROLE_LINK_PAGE_KEYS[item.href], activeUser as WorkspaceAccessUser) ? 'Workspace tidak termasuk permission aktif pada Project ini' : item.note}</small></div><span>{item.status === 'permission' ? 'Tidak diakses' : item.count + (item.status === 'available' ? ' record' : '')}</span></div>)}</section>
    <section className="panel role-boundary"><ShieldCheck size={18} /><div><strong>Batas kewenangan tetap diterapkan oleh API dan database</strong><p>Dashboard hanya menampilkan navigasi dan ringkasan. Akses data, perubahan transaksi, approval Finance, posting Accounting, QA release, serta sign-off operasional tetap wajib diverifikasi oleh server dan RLS.</p></div></section>
      </div>
    </details>
  </div>;
}
