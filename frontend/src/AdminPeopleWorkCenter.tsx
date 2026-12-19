import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, BriefcaseBusiness, CalendarClock, CircleAlert, ClipboardList, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";
import { get } from "./api";
import "./AdminPeopleWorkCenter.css";

type Row = Record<string, any>;
type Profile = {
  user?: Row;
  memberships?: Row[];
  pmAppointments?: Row[];
  pmAppointmentEvents?: Row[];
  ownershipEvents?: Row[];
  ownedProjects?: Row[];
  assignedWorkItems?: Row[];
  generatedAt?: string;
};
type Portfolio = { projects?: Row[]; workItems?: Row[]; dataFreshness?: string };

const dateLabel = (value: unknown) => {
  if (!value) return "—";
  const parsed = new Date(String(value));
  return Number.isFinite(parsed.getTime())
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(parsed)
    : "—";
};
const statusLabel = (value: unknown) => String(value || "unknown").replaceAll("_", " ").replaceAll("-", " ");

export default function AdminPeopleWorkCenter({ activeUser, onOpenProject }: {
  activeUser?: Row;
  onOpenProject: (projectId: string, workItemId: string) => void;
}) {
  const [section, setSection] = useState<"people" | "work">("people");
  const [users, setUsers] = useState<Row[]>([]);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [portfolioLoaded, setPortfolioLoaded] = useState(false);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedUserId, setSelectedUserId] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");

  const refresh = useCallback(() => setRevision(value => value + 1), []);
  useEffect(() => {
    if (activeUser?.platformAdmin !== true) return;
    let alive = true;
    setLoading(true);
    setError("");
    setDirectoryLoaded(false);
    setPortfolioLoaded(false);
    Promise.all([
      get<{ users?: Row[] }>("/users"),
      get<Portfolio>("/admin/portfolio-summary"),
    ]).then(([directory, summary]) => {
      if (!alive) return;
      setUsers(Array.isArray(directory.users) ? directory.users : []);
      setPortfolio(summary);
      setDirectoryLoaded(Array.isArray(directory.users));
      setPortfolioLoaded(Array.isArray(summary?.projects) && Array.isArray(summary?.workItems));
      if (!selectedUserId && directory.users?.[0]?.id) setSelectedUserId(String(directory.users[0].id));
    }).catch(reason => {
      if (alive) setError(reason instanceof Error ? reason.message : "Data People & Work tidak dapat dimuat.");
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [activeUser?.platformAdmin, revision]);

  useEffect(() => {
    if (activeUser?.platformAdmin !== true || !selectedUserId) {
      setProfile(null);
      return;
    }
    let alive = true;
    setProfileLoading(true);
    setProfileError("");
    get<Profile>("/admin/users/" + encodeURIComponent(selectedUserId) + "/profile")
      .then(value => { if (alive) setProfile(value); })
      .catch(reason => { if (alive) setProfileError(reason instanceof Error ? reason.message : "Profil pengguna tidak dapat dimuat."); })
      .finally(() => { if (alive) setProfileLoading(false); });
    return () => { alive = false; };
  }, [activeUser?.platformAdmin, selectedUserId, revision]);

  const userById = useMemo(() => new Map(users.map(user => [String(user.id), user])), [users]);
  const directoryKnown = !loading && !error && directoryLoaded;
  const portfolioKnown = !loading && !error && portfolioLoaded;
  const workItems = portfolioKnown ? portfolio!.workItems! : [];
  const projects = portfolioKnown ? portfolio!.projects! : [];
  const activePeople = users.filter(user => user.is_active === true).length;
  const activeProjects = projects.filter(project => project.status === "active").length;
  const overdue = workItems.filter(item => item.is_overdue === true).length;
  const blocked = workItems.filter(item => item.status === "blocked").length;
  const attention = workItems.filter(item => item.is_overdue === true || item.status === "blocked").length;
  const filteredPeople = users.filter(user => {
    const text = [user.name, user.email, user.role].join(" ").toLowerCase();
    return text.includes(query.toLowerCase()) && (statusFilter === "all" || (statusFilter === "active" ? user.is_active === true : user.is_active !== true));
  });
  const filteredWork = workItems.filter(item => {
    const assignee = userById.get(String(item.assignee_user_id));
    const text = [item.title, item.project_name, item.owner_role_code, assignee?.name, assignee?.email].join(" ").toLowerCase();
    const matchesStatus = statusFilter === "all" || (statusFilter === "overdue" ? item.is_overdue === true : statusFilter === "blocked" ? item.status === "blocked" : item.status === statusFilter);
    return text.includes(query.toLowerCase()) && matchesStatus;
  });

  if (activeUser?.platformAdmin !== true) {
    return <div className="pke-pw-shell"><section className="pke-pw-panel"><ShieldCheck/><h2>Akses Platform Admin diperlukan</h2><p>People & Work Center hanya tersedia bagi Platform Admin.</p></section></div>;
  }

  return <div className="pke-pw-shell">
    <header className="pke-pw-heading">
      <div><span className="pke-pw-eyebrow">ADMINISTRATION / CONTROL CENTER</span><h1>People & Work</h1><p>Satu pusat untuk melihat identitas, cakupan proyek, penugasan PM, dan pekerjaan lintas proyek.</p></div>
      <button className="pke-pw-refresh" onClick={refresh} disabled={loading}><RefreshCw size={16}/> Segarkan</button>
    </header>

    <section className="pke-pw-metrics">
      <article><span><Users size={16}/> Pengguna aktif</span><strong>{directoryKnown ? activePeople : "—"}</strong><small>{directoryKnown ? users.length + " identitas terdaftar" : "Directory belum dapat diverifikasi"}</small></article>
      <article><span><BriefcaseBusiness size={16}/> Proyek aktif</span><strong>{portfolioKnown ? activeProjects : "—"}</strong><small>{portfolioKnown ? projects.length + " proyek dalam cakupan Admin" : "Portfolio belum dapat diverifikasi"}</small></article>
      <article><span><ClipboardList size={16}/> Pekerjaan</span><strong>{portfolioKnown ? workItems.length : "—"}</strong><small>{portfolioKnown ? "Work item dari registry proyek" : "Work item belum dapat diverifikasi"}</small></article>
      <article className={portfolioKnown && attention > 0 ? "is-attention" : ""}><span><CircleAlert size={16}/> Perlu perhatian</span><strong>{portfolioKnown ? attention : "—"}</strong><small>{portfolioKnown ? overdue + " terlambat · " + blocked + " terhambat" : "Ringkasan pekerjaan belum dapat diverifikasi"}</small></article>
    </section>

    <nav className="pke-pw-tabs" aria-label="People and Work sections">
      <button className={section === "people" ? "is-active" : ""} onClick={() => { setSection("people"); setQuery(""); setStatusFilter("all"); }}><Users size={16}/> People Directory</button>
      <button className={section === "work" ? "is-active" : ""} onClick={() => { setSection("work"); setQuery(""); setStatusFilter("all"); }}><ClipboardList size={16}/> Work Overview</button>
    </nav>

    {error && <div className="pke-pw-error" role="alert"><CircleAlert size={17}/>{error}<button onClick={refresh}>Coba lagi</button></div>}
    {!loading && !error && !directoryLoaded && <div className="pke-pw-error" role="status">Directory belum mengembalikan daftar pengguna yang valid. Angka dan daftar tidak dianggap kosong.</div>}
    {!loading && !error && !portfolioLoaded && <div className="pke-pw-error" role="status">Portfolio belum mengembalikan daftar proyek dan pekerjaan yang valid. Ringkasan belum dapat diverifikasi.</div>}
    {loading && <section className="pke-pw-panel pke-pw-loading">Memuat data terotorisasi…</section>}

    {!loading && section === "people" && <section className="pke-pw-layout">
      <div className="pke-pw-panel">
        <div className="pke-pw-panel-head"><div><h2>People Directory</h2><p>Pilih satu identitas untuk membuka Person 360.</p></div><span>{filteredPeople.length} pengguna</span></div>
        <div className="pke-pw-controls">
          <label><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari nama, email, role…"/></label>
          <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">Semua akun</option><option value="active">Aktif</option><option value="inactive">Nonaktif</option></select>
        </div>
        <div className="pke-pw-people-list">
          {filteredPeople.map(user => <button key={user.id} className={"pke-pw-person " + (selectedUserId === String(user.id) ? "is-selected" : "")} onClick={() => setSelectedUserId(String(user.id))}>
            <span className="pke-pw-avatar">{String(user.name || user.email || "?").trim().slice(0,1).toUpperCase()}</span>
            <span className="pke-pw-person-copy"><strong>{user.name || "Tanpa nama"}</strong><small>{user.email || "Email tidak tersedia"}</small></span>
            <span className={"pke-pw-pill " + (user.is_active ? "is-active" : "is-inactive")}>{user.is_active ? "Aktif" : "Nonaktif"}</span>
          </button>)}
          {!filteredPeople.length && <div className="pke-pw-empty">Tidak ada pengguna yang cocok.</div>}
        </div>
      </div>

      <div className="pke-pw-panel pke-pw-profile">
        {profileLoading ? <div className="pke-pw-loading">Memuat Person 360…</div> : profileError ? <div className="pke-pw-error">{profileError}</div> : profile?.user ? <>
          <div className="pke-pw-profile-head"><div><span className="pke-pw-eyebrow">PERSON 360 / GLOBAL IDENTITY</span><h2>{profile.user.name || "Tanpa nama"}</h2><p>{profile.user.email}</p></div><span className={"pke-pw-pill " + (profile.user.is_active ? "is-active" : "is-inactive")}>{profile.user.is_active ? "Akun aktif" : "Akun nonaktif"}</span></div>
          <div className="pke-pw-profile-grid">
            <div><small>Role global</small><strong>{profile.user.role || "viewer"}</strong></div>
            <div><small>Neon Auth</small><strong>{profile.user.neon_auth_user_id ? "Terhubung" : "Belum terhubung"}</strong></div>
            <div><small>Bergabung</small><strong>{dateLabel(profile.user.created_at)}</strong></div>
            <div><small>PM appointment</small><strong>{(profile.pmAppointments || []).filter(row => row.status === "active").length ? "Aktif" : "Tidak aktif"}</strong></div>
          </div>
          <details className="pke-pw-subsection"><summary><h3><BriefcaseBusiness size={15}/> Keanggotaan proyek ({profile.memberships?.length || 0})</h3></summary>
            {(profile.memberships || []).map(member => {
              const active = member.is_active === true && !member.deactivated_at && (!member.expires_at || new Date(member.expires_at).getTime() > Date.now());
              const roles = active ? (member.role_assignments || []).filter((role: Row) => role.isActive === true && !role.revokedAt && (!role.expiresAt || new Date(role.expiresAt).getTime() > Date.now())).map((role: Row) => role.roleName || role.roleCode) : [];
              return <div className="pke-pw-membership" key={member.membership_id}><div><strong>{member.project_name}</strong><small>{roles.length ? roles.join(" · ") : "Tidak ada role aktif"}</small></div><span className={"pke-pw-pill " + (active ? "is-active" : "is-inactive")}>{active ? "Aktif" : "Tidak aktif"}</span></div>;
            })}
            {!profile.memberships?.length && <div className="pke-pw-empty">Belum ada membership proyek.</div>}
          </details>
          <details className="pke-pw-subsection"><summary><h3><ShieldCheck size={15}/> PM governance ({profile.pmAppointments?.length || 0})</h3></summary>
            {(profile.pmAppointments || []).map(row => <div className="pke-pw-membership" key={row.id}><div><strong>Global PM appointment</strong><small>{dateLabel(row.appointed_at)}{row.status_reason ? " · " + row.status_reason : ""}</small></div><span className={"pke-pw-pill " + (row.status === "active" ? "is-active" : "is-inactive")}>{statusLabel(row.status)}</span></div>)}
            {(profile.ownedProjects || []).map(row => <div className="pke-pw-membership" key={row.project_id}><div><strong>{row.project_name}</strong><small>PM project owner sejak {dateLabel(row.assigned_at)}</small></div><span className="pke-pw-pill is-active">Project owner</span></div>)}
            {!profile.pmAppointments?.length && !profile.ownedProjects?.length && <div className="pke-pw-empty">Tidak ada riwayat PM yang tercatat.</div>}
            {(profile.pmAppointmentEvents || []).map(row => <div className="pke-pw-membership" key={"appointment-" + row.id}><div><strong>{statusLabel(row.event_code)} · Global PM</strong><small>{dateLabel(row.created_at)} · {row.actor_name || "Admin"} · {row.reason}</small></div><span className="pke-pw-pill">Riwayat</span></div>)}
            {(profile.ownershipEvents || []).map(row => <div className="pke-pw-membership" key={"ownership-" + row.id}><div><strong>{row.project_name} · Perubahan PM</strong><small>{dateLabel(row.created_at)} · {row.actor_name || "Admin"} · {row.reason}</small></div><span className="pke-pw-pill">Handover</span></div>)}
          </details>
          <details className="pke-pw-subsection"><summary><h3><Activity size={15}/> Pekerjaan yang ditugaskan ({profile.assignedWorkItems?.length || 0})</h3></summary>
            {(profile.assignedWorkItems || []).slice(0,8).map(item => <div className="pke-pw-membership" key={item.id}><div><strong>{item.title}</strong><small>{item.project_name} · {statusLabel(item.status)} · {item.priority}</small></div><span className={"pke-pw-pill " + (item.is_overdue ? "is-inactive" : "is-active")}>{item.is_overdue ? "Terlambat" : "Tercatat"}</span></div>)}
            {!profile.assignedWorkItems?.length && <div className="pke-pw-empty">Tidak ada tugas yang ditugaskan langsung kepada pengguna ini.</div>}
          </details>
        </> : <div className="pke-pw-empty pke-pw-profile-empty"><Users size={24}/><strong>Pilih pengguna</strong><span>Detail identitas, keanggotaan, PM governance, dan tugas akan tampil di sini.</span></div>}
      </div>
    </section>}

    {!loading && section === "work" && <section className="pke-pw-panel">
      <div className="pke-pw-panel-head"><div><h2>Work Overview</h2><p>Ringkasan lintas proyek dari work item yang sudah ada. Halaman ini bersifat monitoring; perubahan penugasan tetap melalui Project Work Queue yang berwenang.</p></div><span>{filteredWork.length} pekerjaan</span></div>
      <div className="pke-pw-controls">
        <label><Search size={16}/><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Cari tugas, proyek, atau PIC…"/></label>
        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="all">Semua status</option><option value="overdue">Terlambat</option><option value="blocked">Terhambat</option><option value="open">Open</option><option value="acknowledged">Acknowledged</option><option value="in_progress">In progress</option><option value="submitted">Submitted</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select>
      </div>
      <div className="pke-pw-work-list">
        {filteredWork.map(item => {
          const assignee = userById.get(String(item.assignee_user_id));
          return <article className="pke-pw-work-row" key={item.id}>
            <div className="pke-pw-work-main"><div className="pke-pw-work-title"><strong>{item.title}</strong><span className={"pke-pw-pill " + (item.is_overdue || item.status === "blocked" ? "is-inactive" : "is-active")}>{item.is_overdue ? "Terlambat" : statusLabel(item.status)}</span></div><small>{item.project_name} · {item.owner_role_code || "Role belum diketahui"}</small><small>PIC: {assignee?.name || assignee?.email || (item.assignee_user_id ? "Pengguna tidak ditemukan di directory" : "Belum ditetapkan")}</small></div>
            <div className="pke-pw-work-meta"><span><CalendarClock size={14}/>{dateLabel(item.due_at)}</span><span>Prioritas: {statusLabel(item.priority)}</span><button onClick={() => onOpenProject(String(item.project_id), String(item.id))}>Buka tugas →</button></div>
          </article>;
        })}
        {!filteredWork.length && <div className="pke-pw-empty">Tidak ada pekerjaan pada filter ini.</div>}
      </div>
      <p className="pke-pw-footnote">Data diperbarui {dateLabel(portfolio?.dataFreshness)}. Daftar berasal dari ringkasan Admin yang dibatasi server. Transfer lintas proyek belum diaktifkan karena validasi relasi dan lifecycle harus diselesaikan terlebih dahulu.</p>
    </section>}
  </div>;
}
