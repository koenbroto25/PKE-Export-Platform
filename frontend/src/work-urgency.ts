export type WorkUrgency = { level: 'critical' | 'high'; score: number; reason: string; label: string; icon: 'alert' | 'blocked' | 'clock' };

export function getWorkUrgency(item: Record<string, unknown>, now = Date.now()): WorkUrgency | null {
  const status = String(item.status || '').trim().toLowerCase().replace(/[ -]+/g, '_');
  if (['completed', 'complete', 'done', 'resolved', 'cancelled', 'canceled', 'rejected', 'closed', 'approved'].includes(status)) return null;
  const priority = String(item.priority || '').trim().toLowerCase();
  const due = item.due_at ? Date.parse(String(item.due_at)) : NaN;
  const overdue = item.is_overdue === true || (Number.isFinite(due) && due < now);
  const blocked = ['blocked', 'on_hold', 'waiting_blocker'].includes(status);
  const critical = ['critical', 'urgent', 'emergency'].includes(priority);
  const high = ['high', 'important'].includes(priority);
  const hoursLeft = Number.isFinite(due) ? (due - now) / 3600000 : Infinity;
  if (overdue || critical) return { level: 'critical', score: 100 + (overdue ? 20 : 0) + (critical ? 10 : 0), reason: overdue ? 'Tenggat terlewati' : 'Prioritas kritis', label: overdue ? 'Terlambat' : 'Kritis', icon: 'alert' };
  if (blocked) return { level: 'critical', score: 90, reason: 'Pekerjaan terblokir dan perlu tindak lanjut', label: 'Terblokir', icon: 'blocked' };
  if (high || hoursLeft <= 24) return { level: 'high', score: 70 + (high ? 10 : 0) + (hoursLeft <= 24 ? 5 : 0), reason: high ? 'Prioritas tinggi' : 'Tenggat dalam 24 jam', label: 'Prioritas tinggi', icon: 'clock' };
  return null;
}
