import React from 'react';
import { FileText, Factory, FlaskConical, Warehouse, Truck, Anchor, PackageCheck, Ship, Wallet, Handshake } from 'lucide-react';
import { Link } from 'react-router-dom';
import { finiteNumber, formatNumber as safeFormatNumber } from './formatters';
import { UXPanel, UXMetric, UXStateBadge, UXFreshness, UXEmpty, UXDisclosure } from './UXFoundation';
import './UXFoundation.css';
import './PMProject360.css';
import CrossProcessDependencyPanel from './CrossProcessDependencyPanel';
import KnowledgeReviewQueuePanel from './KnowledgeReviewQueuePanel';

type Row = Record<string, any>;
type SourceBlock = { rows?: Row[]; loading?: boolean; error?: string; label: string; available?: boolean; authorized?: boolean; payloadValid?: boolean };
const stages = [
  { name:'Contract & Buyer', key:'contracts', page:'contracts', description:'Contract, buyer terms, quantity, pricing, and contract program.', link:'/contracts' },
  { name:'Supply & PKS', key:'supply', page:'pks-sites', description:'PKS participation, capacity, delivery commitments, and source traceability.', link:'/pks-sites' },
  { name:'Production', key:'production', page:'operations', description:'Production batches, genealogy, output, and yield are not confirmed by project metadata.', link:'/operations' },
  { name:'QA & Lab Release', key:'qa', page:'operations', description:'Quality checks, laboratory evidence, hold/release decision, and specification comparison.', link:'/operations' },
  { name:'Warehouse', key:'warehouse', page:'warehouse', description:'Inventory lots, quality status, reservations, and availability.', link:'/warehouse' },
  { name:'Allocation & Transport', key:'transport', page:'shipment-allocations', description:'Shipment allocation, dispatch, truck checkpoints, ETA, and handover.', link:'/shipment-allocations' },
  { name:'Port & Terminal', key:'port', page:'port-network', description:'Port suitability, berth/terminal readiness, vessel call, and source freshness.', link:'/port-network' },
  { name:'Loading & Survey', key:'loading', page:'maritime-operations', description:'Loading events, tally, survey, quantity reconciliation, and sign-off.', link:'/maritime-operations' },
  { name:'Export Documents', key:'documents', page:'compliance', description:'Checklist, document versions, evidence, expiry, and cross-checks.', link:'/compliance' },
  { name:'Shipment & Voyage', key:'voyage', page:'maritime-operations', description:'Vessel/voyage, shipment status, and independent source confirmation.', link:'/maritime-operations' },
  { name:'Finance & Settlement', key:'finance', page:'finance', description:'Budget, obligations, cash planning, FX, AP/AR, and settlement evidence.', link:'/finance' },
];
const stageIcons: Record<string, React.ComponentType<{size?:number}>> = { contracts: Handshake, supply: Factory, production: Factory, qa: FlaskConical, warehouse: Warehouse, transport: Truck, port: Anchor, loading: PackageCheck, voyage: Ship, finance: Wallet, documents: FileText };
export default function PMProject360({ project, sources, projectId, freshness, allowedPages, progressSummary, progressLoading, progressError, progressAuthorized = true, manualTrialMode = false, onOpenWorkspace }: { project?: Row; sources: Record<string,SourceBlock>; projectId: string; freshness?: string | null; allowedPages: string[]; progressSummary?: Row | null; progressLoading?: boolean; progressError?: string | null; progressAuthorized?: boolean; manualTrialMode?: boolean; onOpenWorkspace?: (path: string) => void }) {
  const sourceRows = (key:string) => sources[key]?.rows || [];
  const sourceVerified = (key:string) => Boolean(sources[key] && !sources[key].loading && !sources[key].error && sources[key].authorized!==false && sources[key].available!==false && sources[key].payloadValid!==false && Array.isArray(sources[key].rows));
  const safeSourceCount = (key:string, rows:Row[]) => sourceVerified(key) ? rows.length : '—';
  const canOpen = (page:string) => allowedPages.includes(page);
  const target = progressSummary?.target;
  const targetQuantity = finiteNumber(target?.targetQuantity);
  const actualQuantity = finiteNumber(target?.actualQuantity);
  const remainingQuantity = finiteNumber(target?.remainingQuantity);
  const progressPercent = finiteNumber(target?.progressPercent);
  const quantityVerified = target?.status === 'verified'
    && targetQuantity !== null && actualQuantity !== null
    && remainingQuantity !== null && progressPercent !== null;
  const progressWidth = quantityVerified && progressPercent !== null
    ? Math.max(0, Math.min(100, progressPercent))
    : null;
  const contracts=sourceRows('contracts'), programs=sourceRows('programs'), tasks=sourceRows('tasks'), lots=sourceRows('inventory'), trips=sourceRows('trips'), docs=sourceRows('documents'), requirements=sourceRows('requirements');
  const taskCount=safeSourceCount('tasks',tasks);
  const blockersVerified = Boolean(progressSummary?.blockers) &&
    ['workItems','blocked','overdue','unassigned'].every(key => {
      const value = progressSummary?.blockers?.[key];
      return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(value) && value >= 0;
    });
  const blockedOverdueCount = blockersVerified
    ? Number(progressSummary?.blockers?.blocked) + Number(progressSummary?.blockers?.overdue)
    : '—';
  const blockerMetricState = !blockersVerified ? 'unknown' : blockedOverdueCount !== '—' && blockedOverdueCount > 0 ? 'partial' : 'available';
  const documentCount=sources.documents && sources.requirements && sourceVerified('documents') && sourceVerified('requirements') ? docs.length+' / '+requirements.length : '—';
  const allErrors=Object.values(sources).filter(s=>s.error).map(s=>s.label+': '+s.error);
  const metricState=(key:string):'partial'|'unknown'|'unavailable' => { const s=sources[key]; if(!s||s.loading||s.error||s.authorized===false) return 'unknown'; return s.available===false?'unavailable':'partial'; };
  const evidenceSummary = [
    {label:'Contract',count:sources.contracts && sources.programs && sourceVerified('contracts') && sourceVerified('programs') ? contracts.length+programs.length : '—',key:'contracts'},
    {label:'Task / blocker',count:taskCount,key:'tasks'},
    {label:'Inventory lot',count:safeSourceCount('inventory',lots),key:'inventory'},
    {label:'Transport trip',count:safeSourceCount('trips',trips),key:'trips'},
    {label:'Document',count:documentCount,key:'documents'},
  ];
  const evidenceVerifiedEmpty = evidenceSummary.every(x=>x.count===0);
  const evidenceCounts = evidenceSummary.filter(x=>typeof x.count==='number') as Array<{label:string;count:number;key:string}>;
  const evidenceMax = evidenceCounts.length ? Math.max(1,...evidenceCounts.map(x=>x.count)) : 1;
  const sourceState=(key:string):'available'|'partial'|'unavailable'|'unknown' => {
    const s=sources[key]; if(!s||s.loading||s.error||s.authorized===false) return 'unknown'; if(s.available===false) return 'unavailable'; if(s.payloadValid===false||!Array.isArray(s.rows)) return 'unknown'; return s.rows.length>0?'partial':'unknown';
  };
  return <div className="pm-project-360">
    <UXPanel title="PM Project 360" subtitle="Single-project lifecycle view. Record existence is evidence of data, not proof of stage approval or readiness." >
      <div className="ux-metric-grid">
        <UXMetric label="Project status" value={project?.status || 'Unknown'} detail="Project metadata" state={project?.status?'available':'unknown'}/>
        <UXMetric label="Contract target" value={finiteNumber(project?.target_quantity) !== null ? safeFormatNumber(project?.target_quantity, 2)+' '+(project?.settlement_unit||'MT') : '—'} detail="Target baseline" state={finiteNumber(project?.target_quantity)!==null?'available':'unknown'}/>
        <UXMetric label="Task queue" value={taskCount} detail="Work items returned by source" state={metricState('tasks')}/>
        <UXMetric label="Document evidence" value={documentCount} detail="Documents / requirements" state={sources.documents?.error||sources.requirements?.error||!sourceVerified('documents')||!sourceVerified('requirements')?'unknown':'partial'}/>
      </div>
      <UXFreshness source="Project / related APIs" value={freshness}/>
      {allErrors.length>0 && <div className="inline-warning" role="status">Sebagian source gagal: {allErrors.join(' · ')}. Data dari source tersebut tidak digunakan untuk menyimpulkan kesiapan.</div>}
      <p className="source-note">Project ID: {projectId}. Tahap yang belum mempunyai integrasi verified akan ditandai, bukan dianggap selesai.</p>
    </UXPanel>
    <UXPanel title="Verified quantity & delivery blockers" subtitle="Quantity achievement is based on accepted survey/reconciliation evidence, not allocation or planned shipment. Schedule performance remains separate.">
      {!progressAuthorized ? <UXStateBadge state="unknown" label="Progress tidak tersedia untuk role ini"/> : progressLoading ? <p className="source-note">Memuat progress dan blocker dari Project API…</p> : progressError ? <div className="inline-warning" role="status">Progress tidak dapat diverifikasi: {progressError}</div> : progressSummary ? <>
        <div className="ux-metric-grid">
          <UXMetric label="Target Project" value={targetQuantity!==null ? safeFormatNumber(targetQuantity,2)+" "+(target?.unit||"") : "—"} detail="Project contract target" state={targetQuantity!==null?"available":"unknown"}/>
          <UXMetric label="Actual accepted" value={quantityVerified && actualQuantity!==null ? safeFormatNumber(actualQuantity,2)+" "+(target?.unit||"") : "—"} detail="Latest accepted quantity reconciliation" state={quantityVerified?"available":"unknown"}/>
          <UXMetric label="Target achievement" value={quantityVerified && progressPercent!==null ? safeFormatNumber(progressPercent,2)+"%" : "—"} detail={quantityVerified?"Evidence-backed quantity progress":"No accepted quantity evidence"} state={quantityVerified?"available":"unknown"}/>
          <UXMetric label="Blocked / overdue" value={blockedOverdueCount} detail={blockersVerified ? progressSummary.blockers.blocked+" blocked · "+progressSummary.blockers.overdue+" overdue" : "Blocker payload belum terverifikasi"} state={blockerMetricState}/>
        </div>
        {quantityVerified && progressWidth!==null ? <div className="ux-project-progress-track" role="progressbar" aria-label="Verified Project quantity achievement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressWidth} aria-valuetext={progressWidth+" percent verified"}><span style={{width:progressWidth+"%"}}/></div> : <UXStateBadge state="unknown" label={target?.status==="no_accepted_evidence"?"Belum ada accepted quantity reconciliation":"Quantity progress belum dapat diverifikasi"}/>}
        <div className="ux-project-progress-foot"><span>{blockersVerified ? progressSummary.blockers.workItems+" work items · "+progressSummary.blockers.unassigned+" unassigned" : "Work-item summary belum terverifikasi"}</span><span>Schedule health: UNCONFIGURED sampai baseline disetujui</span></div>
      </> : <UXStateBadge state="unknown" label="Progress source belum tersedia"/>}
    </UXPanel>
    <UXDisclosure title="Lifecycle & dependencies" subtitle="Buka bila ingin menelusuri tahapan proyek dan workspace terkait." icon={<PackageCheck size={18}/>}>
    <UXPanel title="Lifecycle & dependencies" subtitle="Klik tahap untuk membuka workspace terkait. Status disimpulkan hanya dari source yang diketahui; status approval tidak diinferensikan.">
      <div className="ux-stage-grid">{stages.map(stage=>{
        let sourceKey=stage.key;
        if(stage.key==='contracts') sourceKey='contracts';
        if(stage.key==='supply') sourceKey='supply';
        if(stage.key==='warehouse') sourceKey='inventory';
        if(stage.key==='transport') sourceKey='trips';
        if(stage.key==='documents') sourceKey='documents';
        if(stage.key==='production'||stage.key==='qa'||stage.key==='port'||stage.key==='loading'||stage.key==='voyage'||stage.key==='finance') sourceKey=stage.key;
        const source=sources[sourceKey];
        const state: 'available'|'partial'|'unavailable'|'unknown' = source ? sourceState(sourceKey) : 'unavailable';
        const stateLabel=source?.loading?'Memuat source…':source?.authorized===false?'Akses source tidak tersedia untuk role ini':source?.error?'Tidak dapat diverifikasi':source?.available===false?'Belum terintegrasi':(source?.rows?.length||0)>0?'Record tersedia · review diperlukan':'Belum ada record / belum diverifikasi';
        const StageIcon = stageIcons[stage.key] || PackageCheck;
        return <article className="ux-stage" key={stage.key}><span className="ux-stage-icon"><StageIcon size={22}/></span><h3>{stage.name}</h3><UXStateBadge state={state} label={stateLabel}/><p>{stage.description}</p><div className="ux-stage-meta">{source?.loading?'Loading source…':source?.error?'Source error':sourceVerified(sourceKey)?'Records: '+source.rows!.length:'No verified source'}</div>{canOpen(stage.page) ? <Link className="ux-action-link" to={stage.link} onClick={event => { if (onOpenWorkspace) { event.preventDefault(); onOpenWorkspace(stage.link); } }}>Open workspace →</Link> : <span className="ux-stage-meta">Workspace access not granted</span>}</article>;
      })}</div>
    </UXPanel>
    </UXDisclosure>
    {manualTrialMode && <CrossProcessDependencyPanel projectId={projectId} allowedPages={allowedPages} />}
    {manualTrialMode && <KnowledgeReviewQueuePanel />}
    <UXDisclosure title="Evidence snapshot" subtitle="Ringkasan jumlah record per domain; bukan indikator kesiapan." icon={<FileText size={18}/>}>
    <UXPanel title="Evidence snapshot" subtitle="Counts are source records only; no quality, quantity, release, or settlement conclusion is made from counts.">
      <div className="ux-metric-grid">{evidenceSummary.map(x=><UXMetric key={x.key} label={x.label} value={x.count} detail="Records found" state={metricState(x.key)}/>)}</div>
      <div className="pm-evidence-chart"><div className="pm-evidence-chart-heading"><strong>Volume evidence per domain</strong><span>Jumlah record terverifikasi; bukan progress atau readiness</span></div>
        {evidenceCounts.length ? evidenceCounts.map(item=><div className="pm-evidence-chart-row" key={item.key}><span>{item.label}</span><div className="pm-evidence-track" role="progressbar" aria-label={item.label+' record count'} aria-valuemin={0} aria-valuemax={evidenceMax} aria-valuenow={item.count}><span style={{width:(item.count/evidenceMax*100)+'%'}}/></div><strong>{item.count}</strong></div>) : <UXEmpty title="No Data terverifikasi" description="Tidak ada source yang saat ini mengembalikan jumlah record yang dapat diverifikasi."/>}
      </div>
      {evidenceVerifiedEmpty && <UXEmpty title="Evidence belum tersedia" description="Source belum mengembalikan record. Ini tidak berarti tahap gagal atau lulus; status harus diverifikasi dari workspace sumber."/>}
    </UXPanel>
    </UXDisclosure>
    <UXDisclosure title="PM next-action checklist" subtitle="Buka daftar tindak lanjut saat akan melakukan review." icon={<Wallet size={18}/>}>
    <UXPanel title="PM next-action checklist" subtitle="Action links membuka source of truth. Keputusan approval dan sign-off tetap pada role/authority yang berwenang.">
      <div className="ux-exception-list">
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Review contract & supply baseline</strong><span>Konfirmasi buyer, contract program, target, PKS, kapasitas, dan delivery commitment.</span></div>{canOpen('contracts') ? <Link className="ux-action-link" to="/contracts" onClick={event => { if (onOpenWorkspace) { event.preventDefault(); onOpenWorkspace("/contracts"); } }}>Review →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Resolve task blockers and handoffs</strong><span>{sourceVerified('tasks') ? tasks.filter(t=>t.status==='blocked').length : '—'} blocked task(s); {sourceVerified('tasks') ? tasks.filter(t=>t.is_overdue===true).length : '—'} overdue task(s) in returned scope.</span></div>{canOpen('my-work') ? <Link className="ux-action-link" to="/my-work" onClick={event => { if (onOpenWorkspace) { event.preventDefault(); onOpenWorkspace("/my-work"); } }}>Work queue →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Verify inventory, allocation, transport</strong><span>Check lot status, allocation, checkpoints, ETA and discrepancy evidence.</span></div>{canOpen('operations') ? <Link className="ux-action-link" to="/operations" onClick={event => { if (onOpenWorkspace) { event.preventDefault(); onOpenWorkspace("/operations"); } }}>Operations →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
        <div className="ux-exception"><div className="ux-exception-copy"><strong>Document completeness & cross-check</strong><span>Checklist, required documents, versions, source consistency and deadlines.</span></div>{canOpen('compliance') ? <Link className="ux-action-link" to="/compliance" onClick={event => { if (onOpenWorkspace) { event.preventDefault(); onOpenWorkspace("/compliance"); } }}>Compliance →</Link> : <span className="ux-stage-meta">Access not granted</span>}</div>
      </div>
    </UXPanel>
    </UXDisclosure>
  </div>;
}
