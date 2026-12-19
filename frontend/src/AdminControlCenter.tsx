import React from 'react';
import { Link } from 'react-router-dom';
import { UXPanel, UXMetric, UXStateBadge, UXFreshness, UXEmpty, UXError } from './UXFoundation';
import { formatDateTime as safeDateTime, formatNumber as safeFormatNumber } from './formatters';
import './UXFoundation.css';

type Row = Record<string, any>;
export default function AdminControlCenter({ portfolio, projects, workItems, projectProgress, selectedProjectId, loading, errors, freshness, refresh, allowedPages = [], canOpenProjectDetail = false, onOpenTask }: {
  portfolio?: Row; projects?: Row[]; workItems?: Row[]; selectedProjectId?: string;
  projectProgress?: Row[]; loading?: boolean; errors?: string[]; freshness?: string | null; refresh?: () => void; allowedPages?: string[]; canOpenProjectDetail?: boolean; onOpenTask?: (projectId: string, workItemId: string) => void;
}) {
  const canOpen = (page: string) => allowedPages.includes(page);
  const isFiniteValue = (value: unknown) =>
    (typeof value === 'number' || (typeof value === 'string' && value.trim() !== ''))
    && Number.isFinite(Number(value));
  const isCountValue = (value: unknown) => isFiniteValue(value) && Number.isInteger(Number(value)) && Number(value) >= 0;
  const projectKnown = Array.isArray(projects);
  const taskKnown = Array.isArray(workItems);
  const projectRows = projects || [];
  const tasks = workItems || [];
  const progressKnown = Array.isArray(projectProgress);
  const progressRows = projectProgress || [];
  const overdue = tasks.filter(t => t.is_overdue === true);
  const blocked = tasks.filter(t => t.status === 'blocked');
  const unassigned = tasks.filter(t => !t.assignee_user_id && ['open', 'acknowledged', 'in_progress', 'blocked', 'submitted'].includes(t.status));
  const uniqueExceptions = Array.from(new Map(tasks.filter(t => t.is_overdue === true || t.status === 'blocked' || (!t.assignee_user_id && ['open', 'acknowledged', 'in_progress', 'blocked', 'submitted'].includes(t.status))).map(t => [String(t.id || t.title || JSON.stringify(t)), t])).values())
    .sort((a, b) => Number(b.is_overdue === true) - Number(a.is_overdue === true) || Number(b.status === 'blocked') - Number(a.status === 'blocked'));
  const activeProjectsSource = portfolio?.activeProjects ?? (projectKnown && projectRows.every(p => typeof p.status === 'string') ? projectRows.filter(p => p.status === 'active').length : '—');
  const activeProjects = isCountValue(activeProjectsSource) ? Number(activeProjectsSource) : '—';
  const volumeKnown = projectKnown && projectRows.length > 0 && projectRows.every(p => isFiniteValue(p.target_quantity) && typeof p.settlement_unit === 'string' && p.settlement_unit.trim()) && new Set(projectRows.map(p => p.settlement_unit.trim())).size === 1;
  const volumeSource = portfolio?.contractVolume ?? (volumeKnown ? projectRows.reduce((sum, p) => sum + Number(p.target_quantity), 0) : null);
  const volume = isFiniteValue(volumeSource) ? Number(volumeSource) : '—';
  const unit = volume !== '—' ? (portfolio?.contractVolumeUnit || (volumeKnown ? projectRows[0].settlement_unit : '')) : '';
  const statusKnown = projectKnown && projectRows.every(p => typeof p.status === 'string' && p.status.trim());
  const statusCounts = statusKnown ? Object.entries(projectRows.reduce((out: Record<string, number>, p) => { const key = String(p.status).trim().toLowerCase(); out[key] = (out[key] || 0) + 1; return out; }, {})).sort((a, b) => b[1] - a[1]) : [];
  return <div className="admin-control-center admin-control-center--refined" aria-label="Admin Control Center">
    <UXPanel title="Ringkasan portofolio" subtitle="Fokus pada kondisi proyek dan pekerjaan yang memerlukan perhatian." action={<button className="secondary-button" onClick={refresh} disabled={loading}>Segarkan</button>}>
      {errors?.length ? <UXError title="Sebagian data belum dapat dimuat" detail={errors.join(' · ')} retry={refresh}/> : null}
      {loading && <div className="muted">Memuat ringkasan…</div>}
      <div className="ux-metric-grid">
        <UXMetric label="Semua proyek" value={projectKnown ? projectRows.length : '—'} detail="Dalam cakupan akses Admin" state={projectKnown ? 'available' : 'unknown'}/>
        <UXMetric label="Proyek aktif" value={activeProjects} detail="Status proyek" state={activeProjects !== '—' ? 'available' : 'unknown'}/>
        <UXMetric label="Target kontrak" value={volume !== '—' ? safeFormatNumber(volume, 2) + ' ' + unit : '—'} detail="Agregat hanya untuk unit yang sama" state={volume !== '—' ? 'available' : 'unknown'}/>
        <UXMetric label="Perlu perhatian" value={taskKnown ? uniqueExceptions.length : '—'} detail={taskKnown ? overdue.length + ' terlambat · ' + blocked.length + ' terhambat · ' + unassigned.length + ' tanpa PIC' : 'Data pekerjaan belum tersedia'} state={taskKnown ? (uniqueExceptions.length ? 'partial' : 'available') : 'unknown'}/>
      </div>
      <UXFreshness source="Data proyek" value={freshness}/>
    </UXPanel>
    <div className="admin-overview-grid">
      <UXPanel title="Perlu tindakan" subtitle="Pekerjaan terlambat, terhambat, atau belum memiliki penanggung jawab.">
        {!taskKnown ? <UXStateBadge state="unknown" label="Data pekerjaan belum dapat diverifikasi"/> : uniqueExceptions.length === 0 ? <UXEmpty title="Tidak ada pengecualian" description="Tidak ditemukan pekerjaan yang memerlukan perhatian pada data yang dimuat."/> : <div className="ux-exception-list">{uniqueExceptions.slice(0, 7).map(t => {
          const reasons = [t.is_overdue === true ? 'Terlambat' : null, t.status === 'blocked' ? 'Terhambat' : null, !t.assignee_user_id && ['open', 'acknowledged', 'in_progress', 'blocked', 'submitted'].includes(t.status) ? 'Belum ada PIC' : null].filter(Boolean);
          return <div className={'ux-exception ' + (t.is_overdue === true || t.status === 'blocked' ? 'ux-exception-critical' : '')} key={t.id || t.title}>
            <div className="ux-exception-copy"><strong>{t.title || 'Pekerjaan tanpa judul'}</strong><span>{reasons.join(' · ')} · {t.project_name || 'Proyek tidak diketahui'}</span><small>{t.assignee_name || (t.assignee_user_id ? 'PIC terdaftar' : 'Belum ada penanggung jawab')}{t.due_at ? ' · Tenggat ' + safeDateTime(t.due_at) : ''}</small></div>
            {canOpen('my-work') && typeof t.project_id === 'string' && t.project_id && typeof t.id === 'string' && t.id && onOpenTask ? <Link className="ux-action-link" to={`/my-work#work-item-${encodeURIComponent(String(t.id))}`} onClick={event => { event.preventDefault(); onOpenTask(String(t.project_id), String(t.id)); }}>Tinjau tugas →</Link> : <span className="ux-stage-meta">{!canOpen('my-work') ? 'Akses tidak tersedia' : 'Identitas Project/tugas belum lengkap'}</span>}
          </div>;
        })}</div>}
        {uniqueExceptions.length > 7 && <p className="muted">Menampilkan 7 dari {uniqueExceptions.length}. Buka daftar pekerjaan untuk melihat semuanya.</p>}
      </UXPanel>
      <UXPanel title="Komposisi proyek" subtitle="Jumlah proyek berdasarkan status dari sumber data.">
        {!statusKnown ? <UXStateBadge state="unknown" label="Status proyek belum lengkap"/> : projectRows.length === 0 ? <UXEmpty title="Belum ada proyek" description="Belum ada proyek pada cakupan Admin."/> : <div className="ux-dashboard-chart">
          <div className="ux-dashboard-chart-bar">{statusCounts.map(([status, count], index) => <span key={status} className={'ux-dashboard-segment ux-dashboard-segment-' + (index % 5)} style={{ width: (Number(count) / projectRows.length * 100) + '%' }} title={status + ': ' + count}/>)}</div>
          <div className="ux-dashboard-legend">{statusCounts.map(([status, count], index) => <div key={status}><span className={'ux-dashboard-dot ux-dashboard-segment-' + (index % 5)}/><span>{status.replaceAll('_', ' ')}</span><strong>{count}</strong></div>)}</div>
        </div>}
        <div className="admin-quick-links">{canOpen('access') && <Link to="/access">Kelola pengguna & akses <span>→</span></Link>}{canOpen('projects') && <Link to="/projects">Buka daftar proyek <span>→</span></Link>}{canOpen('reports') && <Link to="/reports">Lihat laporan <span>→</span></Link>}<Link to="#p17-admin-export-control-tower">Admin Export Control Tower · P17 <span>→</span></Link></div>
      </UXPanel>
    </div>
    <UXPanel title="Progress proyek" subtitle="Progress kuantitas hanya dihitung dari bukti rekonsiliasi yang telah diterima; bukan alokasi atau rencana.">
      {!progressKnown ? <UXStateBadge state="unknown" label="Sumber progress belum dapat diverifikasi"/> : progressRows.length === 0 ? <UXEmpty title="Belum ada progress terverifikasi" description="Progress tampil setelah sumber bukti rekonsiliasi tersedia."/> : <div className="ux-project-progress-list">{progressRows.slice(0, 6).map(item => {
        const target = item.target || {};
        const verified = target.status === 'verified'
          && [target.targetQuantity, target.actualQuantity, target.remainingQuantity, target.progressPercent].every(isFiniteValue);
        const pct = verified ? Number(target.progressPercent) : null;
        const width = pct === null ? null : Math.max(0, Math.min(100, pct));
        const label = verified ? (pct! >= 100 ? 'Target tercapai' : 'Aktual terverifikasi') : target.status === 'no_accepted_evidence' ? 'Belum ada rekonsiliasi diterima' : target.status === 'unit_mismatch' ? 'Unit bukti tidak cocok' : 'Target atau sumber belum valid';
        const blockers = item.blockers;
        const blockersVerified = blockers != null && ['workItems', 'blocked', 'overdue', 'unassigned'].every(key => isCountValue(blockers[key]));
        const blockerSummary = blockersVerified
          ? `${Number(blockers.blocked)} terhambat · ${Number(blockers.overdue)} terlambat · ${Number(blockers.unassigned)} tanpa PIC`
          : 'Ringkasan blocker belum terverifikasi';
        return <div className="ux-project-progress" key={item.projectId}>
          <div className="ux-project-progress-head"><div><strong>{item.projectName || 'Proyek'}</strong><span>{isFiniteValue(target.targetQuantity) ? 'Target ' + safeFormatNumber(target.targetQuantity, 2) + ' ' + (target.unit || '') : 'Target belum valid'}</span><small className="ux-stage-meta">{label}</small></div><strong>{pct !== null ? pct.toLocaleString('id-ID') + '%' : '—'}</strong></div>
          {verified && width !== null ? <div className="ux-project-progress-track" role="progressbar" aria-label={'Progress kuantitas ' + (item.projectName || 'Proyek')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={width} aria-valuetext={pct + ' persen terverifikasi'}><span style={{ width: width + '%' }}/></div> : <UXStateBadge state="unknown" label={label}/>}
          <div className="ux-project-progress-foot"><span>{verified ? 'Aktual diterima: ' + Number(target.actualQuantity).toLocaleString('id-ID') + ' ' + target.unit + ' · Sisa: ' + Number(target.remainingQuantity).toLocaleString('id-ID') + ' ' + target.unit : label}</span><span>{blockerSummary}</span></div>
        </div>;
      })}</div>}
    </UXPanel>
    <UXPanel title="Daftar proyek" subtitle="Pilih proyek untuk membuka detail dan pengelolaan lanjutan.">
      {!projectKnown ? <UXStateBadge state="unknown" label="Daftar proyek belum dapat diverifikasi"/> : projectRows.length === 0 ? <UXEmpty title="Belum ada proyek" description="API mengembalikan nol proyek pada cakupan Admin."/> : <div className="admin-project-list">{projectRows.slice(0, 8).map((p, index) => <div className="admin-project-row" key={p.id || p.name || index}>
        <div><strong>{p.name || 'Proyek tanpa nama'}</strong><small>{p.status || 'Status belum diketahui'} · Target {isFiniteValue(p.target_quantity) ? safeFormatNumber(p.target_quantity, 2) : '—'} {p.settlement_unit || ''}</small></div>
        {typeof p.id === 'string' && p.id ? canOpenProjectDetail && selectedProjectId === String(p.id) ? <Link className="ux-action-link" to={'/projects/' + encodeURIComponent(p.id)}>Buka detail →</Link> : canOpen('projects') ? <Link className="ux-action-link" to="/projects">Pilih proyek →</Link> : <span className="ux-stage-meta">Akses tidak tersedia</span> : null}
      </div>)}</div>}
    </UXPanel>
  </div>;
}