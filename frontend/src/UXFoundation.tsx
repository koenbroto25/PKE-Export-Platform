import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, CheckCircle2, ChevronDown, Clock3, Database, Info, ShieldAlert } from 'lucide-react';

export type UXState = 'available' | 'partial' | 'stale' | 'unavailable' | 'blocked' | 'unknown';

const STATE_LABEL: Record<UXState, string> = {
  available: 'Data tersedia',
  partial: 'Data parsial',
  stale: 'Data stale',
  unavailable: 'Belum terintegrasi',
  blocked: 'Terblokir',
  unknown: 'Belum diverifikasi',
};

export function UXStateBadge({ state, label }: { state: UXState; label?: string }) {
  const icon = state === 'available' ? <CheckCircle2 size={14}/> : state === 'blocked' ? <ShieldAlert size={14}/> : state === 'stale' ? <Clock3 size={14}/> : state === 'unavailable' ? <Database size={14}/> : state === 'unknown' ? <Info size={14}/> : <AlertCircle size={14}/>;
  return <span className={`ux-state-badge ux-state-${state}`}>{icon}{label || STATE_LABEL[state]}</span>;
}

export function UXPanel({ title, subtitle, action, children, className = '' }: { title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={`ux-panel ${className}`}><header className="ux-panel-header"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{action}</header>{children}</section>;
}

export function UXMetric({ label, value, detail, state = 'unknown' }: { label: string; value: React.ReactNode; detail?: string; state?: UXState }) {
  return <div className="ux-metric"><span className="ux-metric-label">{label}</span><strong>{value}</strong>{detail && <small>{detail}</small>}<UXStateBadge state={state}/></div>;
}

export function UXEmpty({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return <div className="ux-empty"><Info size={20}/><strong>{title}</strong><p>{description}</p>{action}</div>;
}

export function UXError({ title = 'Data tidak dapat diverifikasi', detail, retry }: { title?: string; detail?: string; retry?: () => void }) {
  return <div className="ux-error" role="alert"><AlertCircle size={18}/><div><strong>{title}</strong>{detail && <p>{detail}</p>}</div>{retry && <button type="button" onClick={retry}>Coba lagi</button>}</div>;
}

export function UXFreshness({ value, source }: { value?: string | null; source?: string }) {
  const parsed = value ? new Date(value) : null;
  const valid = parsed !== null && Number.isFinite(parsed.getTime());
  return <div className="ux-freshness" aria-label={`Kesegaran data${source ? ' · ' + source : ''}`}>
    <Clock3 size={13} aria-hidden="true"/>
    <span>{source ? source + ' · ' : ''}Cut-off: {valid
      ? <time dateTime={value || undefined}>{parsed!.toLocaleString('id-ID')}</time>
      : 'tidak tersedia'}</span>
  </div>;
}


export function UXLoading({ label = 'Memuat data…' }: { label?: string }) { return <div className="ux-loading" role="status"><span className="ux-spinner" aria-hidden="true"/><span>{label}</span></div>; }

export function UXDenied({ title = 'Akses tidak tersedia', detail = 'Permission atau scope Project tidak mengizinkan tindakan ini.' }: { title?: string; detail?: string }) { return <div className="ux-denied" role="status"><ShieldAlert size={18}/><div><strong>{title}</strong><p>{detail}</p></div></div>; }

export function UXConflict({ title = 'Data berubah', detail = 'Data perlu dimuat ulang sebelum melanjutkan.' , refresh }: { title?: string; detail?: string; refresh?: () => void }) { return <div className="ux-conflict" role="alert"><AlertCircle size={18}/><div><strong>{title}</strong><p>{detail}</p></div>{refresh && <button type="button" onClick={refresh}>Muat ulang</button>}</div>; }

export function UXActionLink({ to, label }: { to: string; label: string }) {
  return <Link className="ux-action-link" to={to}>{label}<ArrowRight size={15}/></Link>;
}


/** Progressive disclosure: keep dense review and input sections closed until requested. */
export function UXDisclosure({ title, subtitle, badge, icon, defaultOpen = false, children, className = '' }: {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return <details className={`ux-disclosure ${className}`} open={defaultOpen}>
    <summary className="ux-disclosure__summary">
      <span className="ux-disclosure__icon">{icon || <Info size={18}/>}</span>
      <span className="ux-disclosure__copy"><strong>{title}</strong>{subtitle && <small>{subtitle}</small>}</span>
      {badge && <span className="ux-disclosure__badge">{badge}</span>}
      <ChevronDown className="ux-disclosure__chevron" size={17}/>
    </summary>
    <div className="ux-disclosure__body">{children}</div>
  </details>;
}

/** Numbered review/input card for ordered checklists and multi-step workflows. */
export function UXStepCard({ step, title, description, status = 'pending', children }: {
  step: number | string;
  title: string;
  description?: string;
  status?: 'pending' | 'active' | 'complete' | 'blocked';
  children?: React.ReactNode;
}) {
  return <article className={`ux-step-card ux-step-card--${status}`}>
    <div className="ux-step-card__number">{status === 'complete' ? <CheckCircle2 size={17}/> : step}</div>
    <div className="ux-step-card__content"><strong>{title}</strong>{description && <small>{description}</small>}{children && <div className="ux-step-card__body">{children}</div>}</div>
  </article>;
}
