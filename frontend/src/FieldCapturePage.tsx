import React, { useEffect, useRef, useState } from 'react';
import { get, post, postBinary } from './api';
import { UXDisclosure } from './UXFoundation';
import { createFieldDraft, saveFieldDraft, listFieldDrafts, deleteFieldDraft, deleteFieldDrafts, saveFieldAssignmentCache, getFieldAssignmentCache, deleteFieldAssignmentCache, deleteFieldLocalDataForPrincipal, type FieldDraft } from '../../src/components/field/field-offline-queue';

type WorkItem = { id: string; title: string; description?: string | null; status: string; priority?: string; due_at?: string | null; assignee_user_id?: string | null; owner_role_code?: string };
type Props = { projectId: string; activeUser?: Record<string, any>; manualTrialMode?: boolean; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void };

export default function FieldCapturePage({ projectId, activeUser, manualTrialMode = false, onNotice }: Props) {
  const [workItems, setWorkItems] = useState<WorkItem[]>([]);
  const [scope, setScope] = useState<'assigned' | 'project' | 'cached' | ''>('');
  const [tasksFromCache,setTasksFromCache]=useState(false);
  const [taskCacheAt,setTaskCacheAt]=useState('');
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [taskError, setTaskError] = useState('');
  const [taskId, setTaskId] = useState('');
  const [kind, setKind] = useState('checkpoint');
  const [note, setNote] = useState('');
  const [gps, setGps] = useState<{latitude:number;longitude:number;accuracy:number;capturedAt:string}|null>(null);
  const [file, setFile] = useState<File|null>(null);
  const [drafts, setDrafts] = useState<FieldDraft[]>([]);
  const [serverSubmissions,setServerSubmissions]=useState<Record<string,any>[]>([]);
  const [serverSubmissionError,setServerSubmissionError]=useState('');
  const [canReviewSubmissions,setCanReviewSubmissions]=useState(false);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : false);
  const draftScopeRef = useRef('');
  const activeSyncIds = useRef<Set<string>>(new Set());

  const refreshDrafts = async () => {
    const principalId = String(activeUser?.id ?? '');
    const currentProjectId = String(projectId ?? '');
    if (!principalId || !currentProjectId) { draftScopeRef.current = ''; setDrafts([]); return; }
    const scopeKey = `${principalId}:${currentProjectId}`;
    const firstLoadForScope = draftScopeRef.current !== scopeKey;
    if (firstLoadForScope) draftScopeRef.current = scopeKey;
    try {
      let rows = await listFieldDrafts(principalId, currentProjectId);
      if (firstLoadForScope) {
        const interrupted = rows.filter(d => d.status === 'syncing' && !activeSyncIds.current.has(d.id));
        for (const draft of interrupted) {
          await saveFieldDraft({ ...draft, status: 'failed', lastError: 'Sync sebelumnya terputus sebelum receipt lokal tersimpan. Retry aman: server menggunakan idempotency key untuk mencegah submission ganda.' });
        }
        if (interrupted.length) rows = await listFieldDrafts(principalId, currentProjectId);
      }
      if (draftScopeRef.current === scopeKey) setDrafts(rows);
    } catch (e) {
      if (draftScopeRef.current === scopeKey) draftScopeRef.current = '';
      onNotice('error', e instanceof Error ? e.message : 'Draft lokal tidak dapat dibaca.');
    }
  };

  useEffect(() => {
    let alive = true;
    setWorkItems([]); setTaskId(''); setTaskError(''); setScope(''); setTasksFromCache(false); setTaskCacheAt('');
    if (!projectId || !activeUser?.id) return;
    setLoadingTasks(true);
    const load = async () => {
      try {
        const payload = await get<{workItems?:WorkItem[];scope?:string}>(`/projects/${encodeURIComponent(projectId)}/work-items`);
        if (!alive) return;
        const rows = Array.isArray(payload.workItems) ? payload.workItems : [];
        const activeRows = rows.filter(row => !['resolved','closed','cancelled'].includes(String(row.status||'').toLowerCase()));
        const visible = payload.scope === 'project' ? activeRows.filter(row => row.assignee_user_id === activeUser.id) : activeRows;
        setWorkItems(visible); setScope(payload.scope === 'project' ? 'project' : 'assigned');
        if (payload.scope === 'project') setTaskError('PM memiliki scope Project; Field Capture hanya menampilkan tugas yang ditugaskan secara eksplisit kepada akun ini.');
        try { await saveFieldAssignmentCache(String(activeUser.id),projectId,visible.map(({id,title,status,priority,due_at,assignee_user_id,owner_role_code})=>({id,title,status,priority,due_at,assignee_user_id,owner_role_code}))); } catch { /* server list remains usable if local cache write fails */ }
      } catch (e) {
        const cached = await getFieldAssignmentCache(String(activeUser.id),projectId).catch(()=>null);
        if (!alive) return;
        if (cached) {
          const activeRows=cached.assignments.filter(row=>!['resolved','closed','cancelled'].includes(String(row.status||'').toLowerCase()));
          setWorkItems(activeRows);setScope('cached');setTasksFromCache(true);setTaskCacheAt(cached.cachedAt);
          setTaskError('API tugas tidak tersedia. Daftar cache digunakan; Assignment tidak dapat diverifikasi ulang secara online.');
        } else { setWorkItems([]);setTaskError(e instanceof Error ? e.message : 'Daftar tugas gagal dimuat; cache offline tidak tersedia.'); }
      } finally { if (alive) setLoadingTasks(false); }
    };
    void load();
    return () => { alive = false; };
  }, [projectId, activeUser?.id]);

  const refreshServerSubmissions=async()=>{if(!projectId||!activeUser?.id||!online){setServerSubmissions([]);setCanReviewSubmissions(false);setServerSubmissionError('');return;}try{const payload=await get<{submissions?:Record<string,any>[];canReview?:boolean}>('/projects/'+encodeURIComponent(projectId)+'/field-captures');setServerSubmissions(Array.isArray(payload.submissions)?payload.submissions:[]);setCanReviewSubmissions(Boolean(payload.canReview));setServerSubmissionError('');}catch(e){setServerSubmissions([]);setCanReviewSubmissions(false);setServerSubmissionError(e instanceof Error?e.message:'Receipt server belum dapat dimuat.');}};
  useEffect(() => { void refreshDrafts();void refreshServerSubmissions(); }, [projectId, activeUser?.id,online]);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  const captureGps = () => {
    if(manualTrialMode){onNotice('info','GPS perangkat dinonaktifkan dalam Manual Trial. Gunakan catatan sintetis tanpa lokasi presisi.');return;}
    if (!navigator.geolocation) { onNotice('error','Browser tidak mendukung GPS.'); return; }
    navigator.geolocation.getCurrentPosition(position => setGps({latitude:position.coords.latitude,longitude:position.coords.longitude,accuracy:position.coords.accuracy,capturedAt:new Date(position.timestamp).toISOString()}), error => onNotice('error',error.code===1?'Izin GPS ditolak.':error.code===2?'Lokasi tidak tersedia.':'Pengambilan GPS timeout/gagal.'), {enableHighAccuracy:true,timeout:15000,maximumAge:0});
  };
  const chooseEvidence = (selected: File|null) => {
    if(manualTrialMode){setFile(null);onNotice('info','Unggah foto/perangkat tidak dijalankan dalam Manual Trial.');return;}
    if (selected && (selected.size > 15*1024*1024 || !/^image\/(jpeg|png|webp)$/i.test(selected.type))) {
      setFile(null); onNotice('error','Bukti harus JPG/PNG/WebP maksimal 15 MB.'); return;
    }
    setFile(selected);
  };
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const selected = workItems.find(item => item.id === taskId);
    if (!activeUser?.id || !projectId || !selected || !note.trim()) { onNotice('error','Pilih tugas server yang tersedia dan isi catatan.'); return; }
    setBusy(true);
    try {
      const draft = await createFieldDraft({principalId:String(activeUser.id),projectId,assignmentId:selected.id,assignmentLabel:selected.title,kind,note:note.trim(),...(gps?{latitude:gps.latitude,longitude:gps.longitude,accuracy:gps.accuracy,gpsCapturedAt:gps.capturedAt}:{}),...(file?{evidenceName:file.name,evidenceType:file.type,evidenceSize:file.size,evidenceBlob:file}:{})});
      await saveFieldDraft(draft); setNote(''); setGps(null); setFile(null); await refreshDrafts();
      onNotice('success','Draft dan bukti tersimpan lokal. Belum dikirim atau diterima server.');
    } catch (e) { onNotice('error',e instanceof Error?e.message:'Draft lokal gagal disimpan.'); }
    finally { setBusy(false); }
  };
  const clearProjectDrafts = async () => {
    if (!activeUser?.id || !projectId || !window.confirm('Hapus semua draft lokal dan cache assignment untuk akun dan Project ini? Submission server tidak dihapus; tindakan lokal tidak dapat dibatalkan.')) return;
    setBusy(true); try { const removed=await deleteFieldDrafts(String(activeUser.id),projectId); await deleteFieldAssignmentCache(String(activeUser.id),projectId); await refreshDrafts(); onNotice('success',removed+' draft lokal dan cache assignment dihapus.'); } catch(e) { onNotice('error',e instanceof Error?e.message:'Draft lokal gagal dibersihkan.'); } finally { setBusy(false); }
  };
  const syncDraft = async (draft:FieldDraft):Promise<'synced'|'conflict'|'failed'> => {
    if(!online) throw new Error('Tidak dapat sync saat offline.');
    if(!activeUser?.id||!projectId) throw new Error('User dan Project aktif diperlukan.');
    if(draft.status==='synced') return 'synced';
    activeSyncIds.current.add(draft.id);
    let workingDraft:FieldDraft={...draft,status:'syncing',lastError:undefined};
    try {
      await saveFieldDraft(workingDraft);
      await refreshDrafts();
      const fresh=await get<{workItems?:WorkItem[];scope?:string}>('/projects/'+encodeURIComponent(projectId)+'/work-items');
      const current=(fresh.workItems||[]).find(row=>row.id===draft.assignmentId&&row.assignee_user_id===activeUser.id&&!['resolved','closed','cancelled'].includes(String(row.status||'').toLowerCase()));
      if(!current) throw Object.assign(new Error('Assignment tidak lagi aktif atau tidak ditugaskan kepada akun ini.'),{status:403});
      let evidence:Record<string,unknown>={};
      if(draft.evidenceName&&!draft.evidenceBlob)throw new Error('Foto bukti lokal tidak tersedia; buat capture baru tanpa foto atau lampirkan ulang.');
      if(draft.evidenceBlob){
        if(!draft.checksum)throw new Error('Checksum bukti lokal tidak tersedia.');
        if(!draft.evidenceType||!['image/jpeg','image/png','image/webp'].includes(draft.evidenceType))throw new Error('Jenis MIME bukti lokal tidak valid. Buat capture baru.');
        const uploaded=await postBinary<{objectKey:string;sha256:string;size:number;verified:boolean}>('/projects/'+encodeURIComponent(projectId)+'/field-captures/upload',draft.evidenceBlob,draft.evidenceType,{
          'X-Field-Capture-Id':draft.id,
          'X-Work-Item-Id':draft.assignmentId,
          'X-Original-Filename':encodeURIComponent(draft.evidenceName||'evidence'),
          ...(draft.evidenceObjectKey?{'X-Object-Key':draft.evidenceObjectKey}:{})
        });
        if(!uploaded.verified||uploaded.sha256.toLowerCase()!==draft.checksum.toLowerCase()||uploaded.size!==draft.evidenceBlob.size)throw new Error('Server upload receipt/checksum does not match the local evidence.');
        workingDraft={...workingDraft,evidenceObjectKey:uploaded.objectKey};await saveFieldDraft(workingDraft);
        evidence={evidenceObjectKey:uploaded.objectKey,evidenceSha256:uploaded.sha256,evidenceSizeBytes:uploaded.size,evidenceMimeType:draft.evidenceType,evidenceOriginalFilename:draft.evidenceName};
      }
      const result=await post<{submission:Record<string,any>;replay:boolean}>('/projects/'+encodeURIComponent(projectId)+'/field-captures/sync',{captureId:draft.id,workItemId:draft.assignmentId,captureKind:draft.kind,note:draft.note,capturedAt:draft.capturedAt,...(draft.latitude!==undefined?{latitude:draft.latitude,longitude:draft.longitude,gpsAccuracyM:draft.accuracy,gpsCapturedAt:draft.gpsCapturedAt}:{}),...evidence});
      await saveFieldDraft({...workingDraft,status:'synced',serverSubmissionId:String(result.submission.id),serverReceivedAt:String(result.submission.server_received_at||''),evidenceBlob:undefined,lastError:undefined});
      return 'synced';
    } catch(e:any) {
      const status=e?.status===403||e?.status===409||e?.status===422?'conflict':'failed';
      const message=e instanceof Error?e.message:'Sync gagal.';
      try { await saveFieldDraft({...workingDraft,status,lastError:message}); }
      catch { /* preserve the in-flight marker; the next app load will recover it for an idempotent retry */ }
      return status;
    } finally {
      activeSyncIds.current.delete(draft.id);
    }
  };
  const syncOne = async (draft:FieldDraft) => {
    setBusy(true);
    try {
      const status = await syncDraft(draft);
      await refreshDrafts();
      await refreshServerSubmissions();
      const latestDrafts = await listFieldDrafts(String(activeUser?.id || ''), projectId);
      const latestDraft = latestDrafts.find(item => item.id === draft.id);
      const detail = latestDraft?.lastError || 'Sync gagal; draft lokal tetap disimpan dan dapat dicoba kembali.';
      onNotice(
        status === 'synced' ? 'success' : status === 'conflict' ? 'error' : 'info',
        status === 'synced' ? 'Capture diterima server dan receipt disimpan.' : detail,
      );
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Sync gagal.');
    } finally {
      setBusy(false);
    }
  };
  const syncAll = async () => {
    if(!online){onNotice('error','Sync semua hanya tersedia saat online.');return;}
    const candidates=drafts.filter(d=>d.status==='queued'||d.status==='failed');if(!candidates.length){onNotice('info','Tidak ada draft yang siap disinkronkan.');return;}
    setBusy(true);let synced=0,conflicts=0,failed=0;try{for(const draft of candidates){const status=await syncDraft(draft);if(status==='synced')synced++;else if(status==='conflict')conflicts++;else failed++;}await refreshDrafts();await refreshServerSubmissions();onNotice(synced?'success':'info','Sync selesai: '+synced+' diterima server, '+conflicts+' conflict, '+failed+' gagal.');}finally{setBusy(false);}
  };
  const reviewSubmission = async (submission:Record<string,any>,decision:'accepted'|'rejected') => {
    if(!canReviewSubmissions||!online||!activeUser?.id)return;
    const reason=decision==='rejected'?window.prompt('Alasan penolakan (minimal 5 karakter):')||'':'';
    if(decision==='rejected'&&reason.trim().length<5){onNotice('info','Review dibatalkan; alasan wajib minimal 5 karakter.');return;}
    if(decision==='accepted'&&!window.confirm('Terima submission ini? Keputusan final tidak dapat diubah.'))return;
    setBusy(true);
    try{await post('/projects/'+encodeURIComponent(projectId)+'/field-captures/'+encodeURIComponent(String(submission.id))+'/review',{decision,reason});await refreshServerSubmissions();onNotice('success',decision==='accepted'?'Submission diterima.':'Submission ditolak dan alasan dicatat.');}
    catch(e){onNotice('error',e instanceof Error?e.message:'Review gagal.');}
    finally{setBusy(false);}
  };
  const remove = async (id:string) => {
    if (!window.confirm('Hapus draft lokal dan bukti dari perangkat ini?')) return;
    setBusy(true); try { await deleteFieldDraft(id); await refreshDrafts(); onNotice('success','Draft lokal dihapus.'); }
    catch(e) { onNotice('error',e instanceof Error?e.message:'Draft gagal dihapus.'); } finally { setBusy(false); }
  };

  return <div className="page-stack">
    <div className="page-heading"><div><div className="eyebrow">FIELD OPERATIONS · OFFLINE CAPTURE</div><h1>Field Capture</h1><p>{manualTrialMode?"SIMULATION ONLY · Capture sintetis disimpan pada server-memory Manual Trial, bukan Neon atau Production.":"Tugas divalidasi ulang server saat sync. Draft offline tetap lokal sampai server menerima submission."}</p></div><span className={online?'status-pill pill-green':'status-pill pill-amber'}>{online?'ONLINE':'OFFLINE'}</span></div>
    {!projectId && <div className="inline-warning">Pilih Project aktif terlebih dahulu untuk memuat tugas.</div>}
    <section className="card"><div className="panel-heading"><div><h2>Capture tugas</h2><p>Project scope dan task list dikontrol server.</p></div></div>
      {loadingTasks ? <div className="loading-state">Memuat tugas…</div> : taskError && !workItems.length ? <div className="inline-warning">{taskError}</div> : null}
      {taskError && workItems.length>0 && <p className="muted">{taskError}</p>}
      {tasksFromCache&&<div className="inline-warning">Cache tugas terakhir diperbarui {new Date(taskCacheAt).toLocaleString()}. Capture hanya draft lokal; status assignment belum divalidasi ulang.</div>}
      {!loadingTasks&&!taskError&&!workItems.length&&projectId&&<div className="empty-state"><h3>Tidak ada tugas aktif</h3><p>Hanya tugas yang belum ditutup atau dibatalkan yang dapat dipilih untuk capture.</p></div>}
      <form onSubmit={save} className="form-grid">
        <label className="form-field form-wide"><span>Tugas / Assignment</span><select value={taskId} onChange={e=>setTaskId(e.target.value)} required disabled={!workItems.length||loadingTasks}><option value="">Pilih tugas aktif</option>{workItems.map(item=><option key={item.id} value={item.id}>{item.title} · {item.status}{item.priority?' · '+item.priority:''}</option>)}</select></label>
        <label className="form-field"><span>Jenis capture</span><select value={kind} onChange={e=>setKind(e.target.value)}><option value="checkpoint">Checkpoint</option><option value="warehouse">Warehouse / receiving</option><option value="inspection">Inspection</option><option value="exception">Exception / discrepancy</option></select></label>
        <label className="form-field form-wide"><span>Catatan lapangan</span><textarea rows={3} value={note} onChange={e=>setNote(e.target.value)} required maxLength={4000} placeholder="Catatan singkat hasil pekerjaan"/></label>
        <div className="form-field"><span>GPS (opsional)</span><button type="button" className="secondary-button" onClick={captureGps} disabled={manualTrialMode}>Ambil lokasi</button>{manualTrialMode&&<small>GPS nonaktif pada simulasi</small>}{gps&&<small>{gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)} · ±{Math.round(gps.accuracy)} m</small>}</div>
        <label className="form-field"><span>Foto bukti (opsional)</span><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" disabled={manualTrialMode} onChange={e=>chooseEvidence(e.target.files?.[0]??null)}/>{file&&<small>{file.name} · {(file.size/1048576).toFixed(2)} MB · lokal</small>}</label>
        <div className="form-actions form-wide"><button className="primary-button" disabled={busy||!taskId||!note.trim()}>{busy?'Menyimpan…':'Simpan draft offline'}</button></div>
      </form>
    </section>
    <UXDisclosure title="Submission server" subtitle="Receipt resmi dari API; hanya data yang diizinkan untuk Project ini." badge={serverSubmissions.length + " record"}>{serverSubmissionError&&<div className="inline-warning">{serverSubmissionError}</div>}{!serverSubmissions.length&&!serverSubmissionError?<div className="empty-state"><h3>Belum ada submission server</h3><p>Capture yang diterima server akan muncul di sini.</p></div>:<div className="data-list">{serverSubmissions.map(s=><article key={s.id} className="data-list-row"><div><strong>{s.capture_kind} · {s.work_item_id}</strong><p>{s.status} · Receipt {s.id}</p><p>{s.note}</p><small>Capture {new Date(s.captured_at).toLocaleString()} · Server {new Date(s.server_received_at).toLocaleString()}{s.evidence_object_key?" · Foto terverifikasi":""}{s.latitude!==null&&s.latitude!==undefined?" · GPS "+Number(s.latitude).toFixed(6)+", "+Number(s.longitude).toFixed(6):""}</small>{s.last_review_decision&&<p><small>Review {s.last_review_decision} oleh {s.reviewer_user_id} · {new Date(s.last_review_at).toLocaleString()}{s.last_review_reason?" · "+s.last_review_reason:""}</small></p>}{canReviewSubmissions&&['submitted','needs_review'].includes(String(s.status))&&<div className="form-actions"><button type="button" className="secondary-button" disabled={busy} onClick={()=>void reviewSubmission(s,'accepted')}>Terima</button><button type="button" className="text-button danger" disabled={busy} onClick={()=>void reviewSubmission(s,'rejected')}>Tolak</button></div>}</div></article>)}</div>}</UXDisclosure>
    <UXDisclosure title="Draft lokal" subtitle="Draft tersimpan di perangkat ini; statusnya belum tentu sudah diterima server." badge={drafts.length + " draft"} defaultOpen={drafts.some(d => d.status === 'failed' || d.status === 'conflict')}><div className="ux-disclosure-actions"><button type="button" className="secondary-button" onClick={()=>{void refreshDrafts();void refreshServerSubmissions();}}>Refresh</button><button type="button" className="secondary-button" disabled={busy||!online||!drafts.some(d=>d.status==="queued"||d.status==="failed")} onClick={()=>void syncAll()}>Sync semua draft</button><button type="button" className="text-button danger" disabled={busy} onClick={()=>void clearProjectDrafts()}>Hapus data lokal (draft + cache)</button><button type="button" className="text-button danger" disabled={busy||!activeUser?.id} onClick={()=>{if(!activeUser?.id||!window.confirm('HAPUS PERMANEN semua draft, foto bukti dan cache assignment untuk akun ini dari perangkat ini? Data yang belum tersinkron tidak dapat dipulihkan. Submission server tidak dihapus.'))return;setBusy(true);void deleteFieldLocalDataForPrincipal(String(activeUser.id)).then(async result=>{await refreshDrafts();setWorkItems([]);setScope('');setTasksFromCache(false);setTaskCacheAt('');onNotice('success',`Data lokal dihapus: ${result.drafts} draft dan ${result.assignmentCaches} cache assignment.`);}).catch(e=>onNotice('error',e instanceof Error?e.message:'Data lokal gagal dihapus.')).finally(()=>setBusy(false));}}>Hapus semua data lokal akun</button></div>
          {!drafts.length?<div className="empty-state"><h3>Belum ada draft lokal</h3><p>Capture baru akan muncul di sini.</p></div>:<div className="data-list">{drafts.map(d=><article key={d.id} className="data-list-row"><div><strong>{d.assignmentLabel||d.assignmentId}</strong><p>{d.kind} · {d.status}{d.serverSubmissionId?" · Server receipt "+d.serverSubmissionId:""}</p><p>{d.note}</p><small>{new Date(d.capturedAt).toLocaleString()} · {d.evidenceName||'Tanpa foto'}{d.gpsCapturedAt?' · GPS capture '+new Date(d.gpsCapturedAt).toLocaleString():''}{d.checksum?" · SHA-256 tersimpan":""}{d.serverReceivedAt?" · Diterima "+new Date(d.serverReceivedAt).toLocaleString():""}{d.lastError?" · "+d.lastError:""}</small></div><div className="form-actions">{(d.status==="queued"||d.status==="failed")&&<button type="button" className="secondary-button" disabled={busy||!online} onClick={()=>void syncOne(d)}>{d.status==="failed"?"Retry sync":"Sync"}</button>}{d.status==="conflict"&&<span className="status-pill pill-amber">Conflict · buat capture baru</span>}<button type="button" className="text-button danger" disabled={busy} onClick={()=>void remove(d.id)}>Hapus lokal</button></div></article>)}</div>}
    </UXDisclosure>
    <div className="inline-warning">{manualTrialMode?"Manual Trial menggunakan server-memory sintetis. Tidak ada GPS, kamera, private object storage, Neon, atau Production. Receipt dan review hanya berlaku untuk sesi simulasi ini.":"Draft belum disinkronkan tetap lokal. Capture tetap offline-first. Submission server hanya dianggap diterima setelah assignment diverifikasi ulang, foto di-upload ke private storage, checksum diverifikasi, dan server memberikan receipt. Conflict/failed draft tetap tersimpan lokal; submission server tidak dapat dihapus dari perangkat."}</div>
  </div>;
}
