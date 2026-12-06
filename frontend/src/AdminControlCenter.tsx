import React from 'react';
import { Link } from 'react-router-dom';
import { UXPanel, UXMetric, UXStateBadge, UXFreshness, UXEmpty, UXError } from './UXFoundation';
import './UXFoundation.css';

type Row = Record<string, any>;
export default function AdminControlCenter({ portfolio, projects, workItems, projectProgress, selectedProjectId, loading, errors, freshness, refresh, allowedPages = [], canOpenProjectDetail = false }: {
  portfolio?: Row; projects?: Row[]; workItems?: Row[]; selectedProjectId?: string;
  projectProgress?: Row[]; loading?: boolean; errors?: string[]; freshness?: string | null; refresh?: () => void; allowedPages?: string[]; canOpenProjectDetail?: boolean;
}) {
  const canOpen = (page:string) => allowedPages.includes(page);
  const projectSourceAvailable = Array.isArray(projects);
  const projectRows = projectSourceAvailable ? projects : [];
  const taskSourceAvailable = Array.isArray(workItems);
  const tasks = workItems || [];
  const progressSourceAvailable = Array.isArray(projectProgress);
  const progressRows = projectProgress || [];
  const overdue = tasks.filter(t => t.is_overdue === true);
  const blocked = tasks.filter(t => t.status === 'blocked');
  const unassigned = tasks.filter(t => !t.assignee_user_id && ['open','in_progress','blocked','submitted'].includes(t.status));
  const exceptionRows = tasks.filter(t => t.is_overdue === true || t.status === 'blocked' || (!t.assignee_user_id && ['open','in_progress','blocked','submitted'].includes(t.status)));
  const uniqueExceptions = Array.from(new Map(exceptionRows.map(t => [String(t.id || t.title || JSON.stringify(t)), t])).values())
    .sort((a,b) => Number(b.is_overdue===true)-Number(a.is_overdue===true) || Number(b.status==='blocked')-Number(a.status==='blocked'));
  const exceptionCount = uniqueExceptions.length;
  const activeCount = portfolio?.activeProjects ?? (projectSourceAvailable && projectRows.every(p => typeof p.status === 'string') ? projectRows.filter(p => p.status === 'active').length : '—');
  const projectVolumeUnits = [...new Set(projectRows.map(p=>String(p.settlement_unit || '').trim()).filter(Boolean))];
  const projectVolumeKnown = projectSourceAvailable && projectRows.length>0 && projectRows.every(p => p.target_quantity !== null && p.target_quantity !== undefined && Number.isFinite(Number(p.target_quantity)) && typeof p.settlement_unit === 'string' && p.settlement_unit.trim().length>0) && projectVolumeUnits.length===1;
  const volume = portfolio?.contractVolume ?? (projectVolumeKnown ? projectRows.reduce((n,p)=>n+Number(p.target_quantity),0) : '—');
  const volumeUnit = portfolio?.contractVolumeUnit || (projectVolumeKnown ? projectVolumeUnits[0] : '');
  const hasPortfolio = portfolio && Object.keys(portfolio).length > 0;
  const projectStatusesKnown = projectSourceAvailable && projectRows.every(p => typeof p.status === 'string' && p.status.trim().length > 0);
  const projectStatusBreakdown = projectStatusesKnown
    ? Object.entries(projectRows.reduce((acc:Record<string,number>, p) => { const status=String(p.status).trim().toLowerCase(); acc[status]=(acc[status]||0)+1; return acc; }, {})).sort((a,b)=>b[1]-a[1])
    : [];
  const taskStatusesKnown = taskSourceAvailable && tasks.every(t => typeof t.status === 'string' && t.status.trim().length > 0);
  const taskStatusBreakdown = taskStatusesKnown
    ? Object.entries(tasks.reduce((acc:Record<string,number>, t) => { const status=String(t.status).trim().toLowerCase(); acc[status]=(acc[status]||0)+1; return acc; }, {})).sort((a,b)=>b[1]-a[1])
    : [];
  const blockerTasks = tasks.filter(t => t.status === 'blocked' || t.is_overdue === true);
  const blockerByRole = Object.entries(blockerTasks.reduce((acc:Record<string,number>, t) => { const role=String(t.owner_role_code || 'unassigned'); acc[role]=(acc[role]||0)+1; return acc; }, {})).sort((a,b)=>b[1]-a[1]);
  const blockerMax = blockerByRole.length ? Math.max(1,...blockerByRole.map(([,n])=>n)) : 1;
  const projectTargetsKnown = projectSourceAvailable && projectRows.length>0 && projectRows.every(p => p.target_quantity !== null && p.target_quantity !== undefined && Number.isFinite(Number(p.target_quantity)) && typeof p.settlement_unit === 'string' && p.settlement_unit.trim().length>0);
  const projectTargetRows = projectTargetsKnown ? projectRows.map(p=>({name:String(p.name||'Project'),quantity:Number(p.target_quantity),unit:String(p.settlement_unit).trim()})).sort((a,b)=>a.unit.localeCompare(b.unit)||b.quantity-a.quantity) : [];
  const projectTargetGroups = Object.entries(projectTargetRows.reduce((acc:Record<string,typeof projectTargetRows>,p)=>{(acc[p.unit] ||= []).push(p);return acc;},{}));
  const taskRoleBreakdown = taskSourceAvailable ? Object.entries(tasks.reduce((acc:Record<string,number>,t)=>{const role=String(t.owner_role_code||'unassigned');acc[role]=(acc[role]||0)+1;return acc;},{})).sort((a,b)=>b[1]-a[1]) : [];
  return <div className="admin-control-center">
    <UXPanel title="Admin Control Center" subtitle="Portfolio oversight, governance entry points, and verified operational attention. Unknown indicators are not treated as healthy." action={<button className="secondary-button" onClick={refresh} disabled={loading}>Refresh</button>}>
      {errors?.length ? <UXError title="Sebagian sumber tidak dapat diverifikasi" detail={errors.join(' · ')} retry={refresh}/> : null}
      {loading && <div className="muted">Memuat sumber portofolio…</div>}
      <div className="ux-metric-grid">
        <UXMetric label="Project terlihat" value={projectSourceAvailable ? projectRows.length : '—'} detail="API /projects" state={projectSourceAvailable ? 'available' : 'unknown'}/>
        <UXMetric label="Project aktif" value={activeCount ?? '—'} detail="Status portfolio / project" state={activeCount !== '—' ? 'available' : 'unknown'}/>
        <UXMetric label="Target volume" value={Number.isFinite(Number(volume)) ? Number(volume).toLocaleString('id-ID')+' '+volumeUnit : '—'} detail="Target agregat, bukan volume aktual" state={volume !== '—' ? 'available' : 'unknown'}/>
        <UXMetric label="Task exception" value={taskSourceAvailable ? exceptionCount : '—'} detail={taskSourceAvailable ? overdue.length+' overdue · '+blocked.length+' blocked · '+unassigned.length+' unassigned' : 'Task source belum dapat diverifikasi'} state={taskSourceAvailable ? (overdue.length+blocked.length+unassigned.length ? 'partial':'available') : 'unknown'}/>
      </div>
      <UXFreshness source="Project API" value={freshness}/>
    </UXPanel>
    <UXPanel title="Portfolio status distribution" subtitle="Komposisi Project berdasarkan status yang dikembalikan API; bukan persentase penyelesaian pekerjaan.">
      {!projectStatusesKnown ? <UXStateBadge state="unknown" label="Status Project belum lengkap atau source belum tersedia"/> : projectRows.length===0 ? <UXEmpty title="No Data" description="API mengembalikan nol Project pada cakupan akun."/> : <div className="ux-dashboard-chart" role="img" aria-label={projectStatusBreakdown.map(([status,count])=>status+': '+count).join(', ')}>
        <div className="ux-dashboard-chart-bar">{projectStatusBreakdown.map(([status,count],i)=><span key={status} className={'ux-dashboard-segment ux-dashboard-segment-'+(i%5)} style={{width:(Number(count)/projectRows.length*100)+'%'}} title={status+': '+count}/>)}</div>
        <div className="ux-dashboard-legend">{projectStatusBreakdown.map(([status,count],i)=><div key={status}><span className={'ux-dashboard-dot ux-dashboard-segment-'+(i%5)}/><span>{status.replaceAll('_',' ')}</span><strong>{count} ({(Number(count)/projectRows.length*100).toFixed(0)}%)</strong></div>)}</div>
      </div>}
    </UXPanel>
    <UXPanel title="Target volume comparison by Project" subtitle="Target per Project dikelompokkan berdasarkan unit; perbandingan hanya dilakukan di dalam unit yang sama, bukan progress atau shipment.">
      {!projectTargetsKnown ? <UXStateBadge state="unknown" label="Target volume atau unit belum lengkap"/> : <div className="ux-dashboard-chart">{projectTargetGroups.map(([unit,rows])=>{const max=Math.max(1,...rows.map(p=>p.quantity));return <div key={unit}><strong>{unit}</strong>{rows.map(p=><div className="ux-dashboard-blocker-row" key={p.name}><span>{p.name}</span><div className="ux-dashboard-chart-bar"><span className="ux-dashboard-segment" style={{width:(p.quantity/max*100)+'%'}}/></div><strong>{p.quantity.toLocaleString('id-ID')} {unit}</strong></div>)}</div>})}</div>}
    </UXPanel>
    <UXPanel title="Verified target achievement" subtitle="Actual quantity comes only from the latest accepted quantity-reconciliation evidence for each loading operation. Allocation, planned loading, and unreviewed quantities are not counted as actual.">
      {!progressSourceAvailable ? <UXStateBadge state="unknown" label="Progress source belum dapat diverifikasi"/> : progressRows.length===0 ? <UXEmpty title="No Data" description="Belum ada Project aktif pada scope Admin."/> : <div className="ux-project-progress-list">{progressRows.map((item:Row)=>{
        const target=item.target || {};
        const verified=target.status==="verified" && Number.isFinite(Number(target.progressPercent));
        const pct=verified ? Number(target.progressPercent) : 0;
        const width=verified ? Math.max(0,Math.min(100,pct)) : 0;
        const stateLabel=verified ? (pct>=100?"Target quantity tercapai":"Actual quantity terverifikasi") : target.status==="no_accepted_evidence" ? "Belum ada quantity reconciliation yang diterima" : target.status==="unit_mismatch" ? "Unit evidence tidak cocok" : "Target atau source belum valid";
        return <div className="ux-project-progress" key={item.projectId}>
          <div className="ux-project-progress-head"><div><strong>{item.projectName || "Project"}</strong><span>{target.targetQuantity!=null ? "Target "+Number(target.targetQuantity).toLocaleString("id-ID")+" "+(target.unit||"") : "Target belum valid"}</span><small className="ux-stage-meta">{stateLabel}</small></div><strong>{verified ? pct.toLocaleString("id-ID")+"%" : "—"}</strong></div>
          <div className="ux-project-progress-track" role="progressbar" aria-label={"Verified quantity achievement "+(item.projectName||"Project")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={verified?width:0} aria-valuetext={verified?pct+" percent verified":stateLabel}><span style={{width:width+"%"}}/></div>
          <div className="ux-project-progress-foot"><span>{verified ? "Actual accepted: "+Number(target.actualQuantity).toLocaleString("id-ID")+" "+target.unit+" · Sisa: "+Number(target.remainingQuantity).toLocaleString("id-ID")+" "+target.unit : stateLabel}</span><span>{Number(item.blockers?.blocked||0)} blocked · {Number(item.blockers?.overdue||0)} overdue · {Number(item.blockers?.unassigned||0)} unassigned</span></div>
          {item.scheduleBaseline?.status!=="approved" ? <small className="ux-project-progress-note">Schedule health: UNCONFIGURED — baseline bertanggal dan bobot milestone belum disetujui.</small> : null}
        </div>;
      })}</div>}
    </UXPanel>
    <UXPanel title="Task workload by owner role" subtitle="Jumlah task per role pemilik; tidak menilai kinerja atau kapasitas tanpa target dan periode yang disetujui.">
      {!taskSourceAvailable ? <UXStateBadge state="unknown" label="Task source belum terverifikasi"/> : tasks.length===0 ? <UXEmpty title="No Data" description="Belum ada task pada seluruh Project aktif yang dikembalikan API."/> : <div className="ux-dashboard-chart">{taskRoleBreakdown.map(([role,count])=><div className="ux-dashboard-blocker-row" key={role}><span>{role.replaceAll('_',' ')}</span><div className="ux-dashboard-chart-bar"><span className="ux-dashboard-segment ux-dashboard-segment-1" style={{width:(Number(count)/tasks.length*100)+'%'}}/></div><strong>{count}</strong></div>)}</div>}
    </UXPanel>
        <UXPanel title="Task status distribution" subtitle="Hanya task dalam scope yang berhasil dimuat. Status yang berbeda tidak digabungkan menjadi progress proyek.">
      {!taskStatusesKnown ? <UXStateBadge state="unknown" label="Task source belum terverifikasi atau status tidak lengkap"/> : tasks.length===0 ? <UXEmpty title="No Data" description="Tidak ada task pada scope yang dimuat."/> : <div className="ux-dashboard-chart" role="img" aria-label={taskStatusBreakdown.map(([status,count])=>status+': '+count).join(', ')}>
        <div className="ux-dashboard-chart-bar">{taskStatusBreakdown.map(([status,count],i)=><span key={status} className={'ux-dashboard-segment ux-dashboard-segment-'+(i%5)} style={{width:(Number(count)/tasks.length*100)+'%'}} title={status+': '+count}/>)}</div>
        <div className="ux-dashboard-legend">{taskStatusBreakdown.map(([status,count],i)=><div key={status}><span className={'ux-dashboard-dot ux-dashboard-segment-'+(i%5)}/><span>{status.replaceAll('_',' ')}</span><strong>{count} ({(Number(count)/tasks.length*100).toFixed(0)}%)</strong></div>)}</div>
      </div>}
    </UXPanel>
    <UXPanel title="Blocker concentration by responsible role" subtitle="Jumlah task blocked atau overdue per owner role; satu task dihitung satu kali dalam kategori role-nya.">
      {!taskSourceAvailable ? <UXStateBadge state="unknown" label="Task source belum terverifikasi"/> : blockerTasks.length===0 ? <UXEmpty title="No Data" description="Tidak ada task blocked/overdue pada scope task yang dikembalikan API."/> : <div className="ux-dashboard-chart">{blockerByRole.map(([role,count])=><div className="ux-dashboard-blocker-row" key={role}><span>{role.replaceAll('_',' ')}</span><div className="ux-dashboard-chart-bar"><span className="ux-dashboard-segment ux-dashboard-segment-2" style={{width:(Number(count)/blockerMax*100)+'%'}}/></div><strong>{count}</strong></div>)}</div>}
    </UXPanel>
        <UXPanel title="Target vs actual schedule" subtitle="Status schedule belum dapat dihitung secara sah. Diperlukan baseline bertanggal, bobot milestone/work item, dan actual accepted progress."><UXStateBadge state="unknown" label="UNCONFIGURED · Baseline dan bobot aktual belum tersedia"/></UXPanel>
    
    <UXPanel title="Prioritas tindakan Admin" subtitle="Shortcut menuju sumber resmi untuk melakukan review atau tindakan; panel ini tidak mengubah status governance secara otomatis.">
      <div className="ux-exception-list">
        <div className="ux-exception ux-exception-critical"><div className="ux-exception-copy"><strong>Review akses & role governance</strong><span>Periksa akun, membership, role aktif/expired, penunjukan PM, dan status provisioning.</span></div>{canOpen('access') ? <Link className="ux-action-link" to="/access">Buka Access →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Portfolio & project lifecycle</strong><span>Review project status, target, owner, dan konfigurasi. Data PM assignment tidak diasumsikan jika belum disediakan sumber.</span></div>{canOpen('projects') ? <Link className="ux-action-link" to="/projects">Buka Projects →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Operational task exceptions {selectedProjectId ? '(Project terpilih)' : '(scope task tersedia)'}</strong><span>{workItems ? overdue.length+' overdue · '+blocked.length+' blocked · '+unassigned.length+' belum ditugaskan' : 'Task source belum dapat diverifikasi.'}</span></div>{canOpen('my-work') ? <Link className="ux-action-link" to="/my-work">Buka Work Queue →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Reports & portfolio risk</strong><span>Finance, compliance, committed/actual cost, dan risk metrics hanya ditampilkan jika API memberikan angka.</span></div>{canOpen('reports') ? <Link className="ux-action-link" to="/reports">Buka Reports →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Admin Export Control Tower</strong><span>Loncat ke panel P17 di dashboard ini; jika sumber AIS belum lolos release gate, status tetap unavailable.</span></div><Link className="ux-action-link" to="#p17-admin-export-control-tower">Buka Control Tower →</Link></div>
      </div>
    </UXPanel>
      <UXPanel title="Actionable task exceptions" subtitle="Distinct work items; an item may have more than one exception reason.">
        {taskSourceAvailable && uniqueExceptions.length === 0 ? <UXEmpty title="Tidak ada exception dari task source" description="Ini hanya mencerminkan task yang berhasil dimuat; tidak menggantikan audit atau monitoring operasional."/> : null}
        {!taskSourceAvailable ? <UXStateBadge state="unknown" label="Task source belum terverifikasi"/> : null}
        {taskSourceAvailable && uniqueExceptions.length > 0 ? <div className="ux-exception-list">{uniqueExceptions.slice(0,8).map(t=>{
          const reasons=[t.is_overdue===true?'Overdue':null,t.status==='blocked'?'Blocked':null,!t.assignee_user_id&&['open','in_progress','blocked','submitted'].includes(t.status)?'Unassigned':null].filter(Boolean);
          return <div className={`ux-exception ${t.is_overdue===true||t.status==='blocked'?'ux-exception-critical':''}`} key={t.id||t.title}>
            <div className="ux-exception-copy"><strong>{t.title||'Task tanpa judul'}</strong><span>{reasons.join(' · ')} · Status: {t.status||'unknown'}</span><small>{t.project_name ? 'Project: '+t.project_name+' · ' : ''}{t.id||'ID tidak tersedia'}{t.due_at?' · Due: '+t.due_at:''}</small></div>
            {canOpen('my-work') ? <Link className="ux-action-link" to="/my-work">Review task →</Link> : <span className="ux-stage-meta">Access not granted</span>}
          </div>;
        })}</div> : null}
        {uniqueExceptions.length>8 ? <p className="muted">Menampilkan 8 dari {uniqueExceptions.length} task exception unik. Buka Work Queue untuk daftar lengkap.</p> : null}
      </UXPanel>
    <UXPanel title="Project attention list" subtitle="Project yang dapat diakses API. Belum ada auto-judgement kesiapan operasional.">
      {projectSourceAvailable && projectRows.length ? <div className="ux-exception-list">{projectRows.slice(0,8).map((p,index)=><div className="ux-exception" key={p.id || p.name || index}><div className="ux-exception-copy"><strong>{p.name || 'Project tanpa nama'}</strong><span>Status: {p.status || 'unknown'} · Target: {p.target_quantity ?? '—'} {p.settlement_unit || 'MT'}</span><small>{p.id || 'ID tidak tersedia'}</small></div>{typeof p.id === 'string' && p.id ? canOpenProjectDetail && selectedProjectId === String(p.id) ? <Link className="ux-action-link" to={'/projects/'+encodeURIComponent(p.id)}>Review →</Link> : canOpen('projects') ? <Link className="ux-action-link" to="/projects">Pilih Project →</Link> : <span className="ux-stage-meta">Access not granted</span> : <span className="ux-stage-meta">ID Project tidak tersedia</span>}</div>)}</div> : projectSourceAvailable && projectRows.length===0 ? <UXEmpty title="Belum ada project dalam source" description="Project list API terverifikasi mengembalikan nol record."/> : <UXStateBadge state="unknown" label="Project source belum terverifikasi"/>}
    </UXPanel>
    <div className="ux-exception-list">
      <UXPanel title="Security & governance"><p className="muted">Review wajib tetap melalui Access page dan API audit. Panel tidak menyimpulkan akun/membership sehat tanpa hasil audit.</p><UXStateBadge state="unknown" label="Audit status belum dihitung"/>{canOpen('access') ? <Link className="ux-action-link" to="/access">Review governance →</Link> : <span className="ux-stage-meta">Access not granted</span>}</UXPanel>
      <UXPanel title="Integration & source health"><p className="muted">Health, provider freshness, rights/licensing, sync receipts dan service availability harus bersumber dari monitoring resmi.</p><UXStateBadge state="unavailable" label="Monitoring terpusat belum terverifikasi"/>{canOpen('reports') ? <Link className="ux-action-link" to="/reports">Lihat reports →</Link> : <span className="ux-stage-meta">Access not granted</span>}</UXPanel>
    </div>
  </div>;
}
