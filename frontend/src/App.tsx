import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useRef, useState, lazy, Suspense } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUpRight, Bell, Boxes, BriefcaseBusiness,
  BookOpen, CalendarClock, Check, CheckCircle2, ChevronDown, CircleAlert, CircleDollarSign,
  ClipboardCheck, Clock3, Edit, FileCheck2, FileText, Flag, Gauge, Globe2, LayoutDashboard,
  LogOut, Menu, Plus, RefreshCw, Search, Settings2, ShieldCheck, Ship, Truck,
  Users, Wallet, X, Building2, MapPin, PackageCheck, TrendingUp, Workflow, Home,
} from 'lucide-react';
import { authClient, getBearerToken, manualTrialRequested, manualTrialBlocked } from './auth-client';
import { api, get, patch, post, postPublic } from './api';
import AdminControlCenter from './AdminControlCenter';
import PMProject360 from './PMProject360';
import { permissionsForProject, resolveProjectRouteId } from './project-context';
import { UXEmpty, UXMetric } from './UXFoundation';
import { hasAnyProjectPermission, hasPageAccess, hasProjectPermission, visiblePageKeys } from './role-permissions';
import { formatCurrencyIDR as idr, formatDateTime as dateTime, formatNumber as number } from './formatters';
const RoleDashboardPage = lazy(() => import('./RoleDashboardPage'));
const P1WorkflowWorkbench = lazy(() => import('./P1WorkflowWorkbench'));
const MasterDataChangeRequests = lazy(() => import('./MasterDataChangeRequests'));
const PortNetworkPage = lazy(() => import('./PortNetworkPage'));
const MaritimeOperationsWorkspace = lazy(() => import('./MaritimeOperationsWorkspace'));
const RegulatoryCoreWorkspace = lazy(() => import('./RegulatoryCoreWorkspace'));
const FieldCapturePage = lazy(() => import('./FieldCapturePage'));
const AdminPeopleWorkCenter = lazy(() => import('./AdminPeopleWorkCenter'));

type AnyRecord = Record<string, any>;
type PageKey = 'dashboard' | 'field' | 'projects' | 'contracts' | 'operations' | 'finance' | 'compliance' | 'reports' | 'notifications' | 'access' | 'people-work' | 'journal-entries' | 'shipment-allocations' | 'cash-advances' | 'payment-instructions' | 'my-work' | 'buyer' | 'supplier' | 'transporter' | 'warehouse' | 'funder' | 'p1-workflows' | 'pks-sites' | 'port-network' | 'maritime-operations' | 'training';

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const persistentAuthUatUiEnabled = import.meta.env.VITE_PKE_PERSISTENT_AUTH_UAT === 'true';

const navItems: { to: string; key: PageKey; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { to: '/', key: 'dashboard', label: 'Ringkasan', icon: LayoutDashboard, group: 'WORKSPACE' },
  { to: '/projects', key: 'projects', label: 'Proyek', icon: BriefcaseBusiness, group: 'WORKSPACE' },
  { to: '/pks-sites', key: 'pks-sites', label: 'PKS & Supplier', icon: Building2, group: 'PARTNER PORTALS' },
  { to: '/port-network', key: 'port-network', label: 'Pelabuhan & Gudang', icon: Ship, group: 'PROJECT OPERATIONS' },
  { to: '/maritime-operations', key: 'maritime-operations', label: 'Voyage & Kapal', icon: Ship, group: 'PROJECT OPERATIONS' },
  { to: '/contracts', key: 'contracts', label: 'Program Kontrak', icon: FileText, group: 'PROJECT OPERATIONS' },
  { to: '/operations', key: 'operations', label: 'Operasional', icon: Truck, group: 'PROJECT OPERATIONS' },
  { to: '/p1-workflows', key: 'p1-workflows', label: 'Workflow Center', icon: Workflow, group: 'PROJECT OPERATIONS' },
  { to: '/my-work', key: 'my-work', label: 'Tugas Saya', icon: ClipboardCheck, group: 'PROJECT OPERATIONS' },
  { to: '/field', key: 'field', label: 'Field Capture (Offline)', icon: MapPin, group: 'PROJECT OPERATIONS' },
  { to: '/finance', key: 'finance', label: 'Keuangan & FX', icon: Wallet, group: 'CONTROL & INTELLIGENCE' },
  { to: '/compliance', key: 'compliance', label: 'Dokumen & Compliance', icon: ShieldCheck, group: 'CONTROL & INTELLIGENCE' },
  { to: '/journal-entries', key: 'journal-entries', label: 'Jurnal Umum', icon: BookOpen, group: 'CONTROL & INTELLIGENCE' },
  { to: '/shipment-allocations', key: 'shipment-allocations', label: 'Alokasi Pengiriman', icon: Ship, group: 'PROJECT OPERATIONS' },
  { to: '/cash-advances', key: 'cash-advances', label: 'Uang Muka Operasional', icon: Wallet, group: 'CONTROL & INTELLIGENCE' },
  { to: '/payment-instructions', key: 'payment-instructions', label: 'Instruksi Pembayaran', icon: FileText, group: 'CONTROL & INTELLIGENCE' },
  { to: '/reports', key: 'reports', label: 'Laporan', icon: TrendingUp, group: 'CONTROL & INTELLIGENCE' },
  { to: '/notifications', key: 'notifications', label: 'Notifikasi', icon: Bell, group: 'ADMINISTRATION' },
  { to: '/people-work', key: 'people-work', label: 'People & Work', icon: Users, group: 'ADMINISTRATION' },
  { to: '/access', key: 'access', label: 'Akses & Role', icon: ShieldCheck, group: 'ADMINISTRATION' },
  { to: '/training', key: 'training', label: 'Simulation & Training Center', icon: ClipboardCheck, group: 'ADMINISTRATION' },
  { to: '/buyer', key: 'buyer', label: 'Buyer Portal', icon: Building2, group: 'PARTNER PORTALS' },
  { to: '/supplier', key: 'supplier', label: 'Supplier / PKS', icon: PackageCheck, group: 'PARTNER PORTALS' },
  { to: '/transporter', key: 'transporter', label: 'Transporter', icon: Truck, group: 'PARTNER PORTALS' },
  { to: '/warehouse', key: 'warehouse', label: 'Warehouse', icon: Boxes, group: 'PARTNER PORTALS' },
  { to: '/funder', key: 'funder', label: 'Funder', icon: Flag, group: 'PARTNER PORTALS' },
];

const shortId = (value: unknown) => typeof value === 'string' ? `${value.slice(0, 8)}…` : '—';

function useLoad<T>(loader: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision(v => v + 1), []);
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    setData(null);
    loader().then(value => { if (alive) setData(value); })
      .catch(e => { if (alive) setError(e instanceof Error ? e.message : 'Data tidak dapat dimuat.'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // Loader is intentionally represented by explicit dependencies plus refresh revision.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, revision]);
  return { data, loading, error, refresh, setData };
}

function App() {
  const session = authClient.useSession();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileDrawerWasOpen = useRef(false);
  const [navSearch, setNavSearch] = useState('');
  const [collapsedNavGroups, setCollapsedNavGroups] = useState<Record<string, boolean>>({ 'WORKSPACE': false, 'PROJECT OPERATIONS': true, 'CONTROL & INTELLIGENCE': true, 'ADMINISTRATION': false, 'PARTNER PORTALS': false });
  const [notice, setNotice] = useState<{ kind: 'success' | 'error' | 'info'; text: string } | null>(null);
  const projectStorageKey = manualTrialRequested ? 'pke.manual-trial.projectId' : 'pke.projectId';
  const [projectId, setProjectId] = useState(() => sessionStorage.getItem(projectStorageKey) || '');
  const location = useLocation();
  const navigate = useNavigate();
  const routeProjectId = resolveProjectRouteId(location.pathname);
  const activeProjectId = routeProjectId === null ? projectId : routeProjectId;
  const user = session.data?.user as AnyRecord | undefined;
  const pkeIdentity = useLoad<{ user?: AnyRecord } | null>(() => user ? get('/me') : Promise.resolve(null), [user?.id]);
  const activeUser = pkeIdentity.data?.user || user;
  const globalPmAppointment = useLoad<{appointment?:AnyRecord|null;canCreateProject?:boolean} | null>(() => activeUser && !pkeIdentity.loading ? get('/pm/appointment/me') : Promise.resolve(null), [activeUser?.id,pkeIdentity.loading]);
  const projectAccess = useLoad<{ projectId?: string; permissions?: string[] }>(
    () => activeUser && !pkeIdentity.loading && activeProjectId
      ? get(`/projects/${encodeURIComponent(activeProjectId)}/my-permissions`)
      : Promise.resolve({ projectId: activeProjectId, permissions: [] }),
    [activeProjectId, activeUser?.id, pkeIdentity.loading],
  );
  const buyerAccess = useLoad<{ identityMapped?: boolean } | null>(
    () => activeUser && !pkeIdentity.loading ? get('/buyer/shipments') : Promise.resolve(null),
    [activeUser?.id, pkeIdentity.loading],
  );
  const workspaceUser: AnyRecord | undefined = activeUser ? {
    ...activeUser,
    selectedProjectId: activeProjectId,
    projectPermissions: permissionsForProject(projectAccess.data, activeProjectId),
    projectPermissionsLoading: Boolean(activeProjectId && (projectAccess.loading || projectAccess.data?.projectId !== activeProjectId)),
    projectPermissionsError: projectAccess.error,
    buyerPortalEnabled: buyerAccess.data?.identityMapped === true,
    globalPmAppointed: globalPmAppointment.data?.canCreateProject === true,
    manualTrialMode: manualTrialRequested,
  } : activeUser;
  const selectedMembership = workspaceUser?.projectMemberships?.find((membership: AnyRecord) => membership.projectId === activeProjectId && membership.isActive === true);
  const selectedProjectRoles = (selectedMembership?.roleAssignments || [])
    .filter((assignment: AnyRecord) => assignment.isActive === true && !assignment.revokedAt && assignment.roleIsActive === true
      && (!assignment.expiresAt || new Date(assignment.expiresAt).getTime() > Date.now()))
    .map((assignment: AnyRecord) => assignment.roleName || assignment.roleCode)
    .filter(Boolean);
  const roleSummary = workspaceUser?.platformAdmin === true ? 'Platform Admin'
    : activeProjectId ? (selectedProjectRoles.length ? [...new Set(selectedProjectRoles)].join(' · ') : 'Tidak ada role aktif di Project')
    : 'Pilih Project untuk melihat role';

  const notify = useCallback((kind: 'success' | 'error' | 'info', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(current => current?.text === text ? null : current), 4200);
  }, []);

  const buyerTrialLaunchRequested = manualTrialRequested && new URLSearchParams(location.search).get('pkeBuyerTrial') === '1';
  useEffect(() => {
    if (!buyerTrialLaunchRequested || !user?.id) return;
    const launchKey = 'pke.manual-trial.buyer-tab-started';
    if (sessionStorage.getItem(launchKey) === '1') return;
    sessionStorage.setItem(launchKey, '1');
    void (async () => {
      try {
        const result = await authClient.signIn.manualTrial('buyer');
        const errorMessage = (result as any)?.error?.message;
        if (errorMessage) throw new Error(errorMessage);
        await getBearerToken();
        navigate('/buyer', { replace: true });
      } catch (error) {
        sessionStorage.removeItem(launchKey);
        notify('error', error instanceof Error ? error.message : 'Buyer Trial tidak dapat dimulai.');
      }
    })();
  }, [buyerTrialLaunchRequested, user?.id, navigate, notify]);

  useEffect(() => {
    const sidebar = document.querySelector<HTMLElement>(".sidebar");
    if (!sidebar) return;
    const mobileViewport = window.matchMedia("(max-width: 820px)");
    const syncDrawerInertState = () => {
      sidebar.inert = mobileViewport.matches && !mobileOpen;
    };
    syncDrawerInertState();
    mobileViewport.addEventListener("change", syncDrawerInertState);
    window.addEventListener("resize", syncDrawerInertState, { passive: true });
    return () => {
      mobileViewport.removeEventListener("change", syncDrawerInertState);
      window.removeEventListener("resize", syncDrawerInertState);
    };
  }, [mobileOpen]);

  const activeNavGroup = navItems.find(item => item.to === location.pathname)?.group;
  useEffect(() => { if (activeNavGroup) setCollapsedNavGroups(current => ({ ...current, [activeNavGroup]: false })); }, [activeNavGroup]);
  useEffect(() => {
    if (!mobileOpen) {
      if (mobileDrawerWasOpen.current) {
        mobileDrawerWasOpen.current = false;
        const mobileTrigger = document.querySelector<HTMLElement>(".mobile-menu");
        const restoreTarget = mobileTrigger && window.getComputedStyle(mobileTrigger).display !== "none"
          ? mobileTrigger
          : document.querySelector<HTMLElement>(".sidebar .nav-active");
        restoreTarget?.focus();
      }
      return;
    }
    const mobileViewport = window.matchMedia("(max-width: 820px)");
    if (!mobileViewport.matches) return;
    mobileDrawerWasOpen.current = true;
    const sidebar = document.querySelector<HTMLElement>(".sidebar.sidebar-open");
    const focusableElements = () => Array.from(
      sidebar?.querySelectorAll<HTMLElement>(
        'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      ) ?? []
    ).filter(element => element.getClientRects().length > 0);
    const initialTarget = sidebar?.querySelector<HTMLElement>(".sidebar-close") ?? focusableElements()[0];
    initialTarget?.focus();

    const onDrawerKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = focusableElements();
      if (!focusable.length) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const focusOutsideDrawer = !sidebar?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || focusOutsideDrawer)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || focusOutsideDrawer)) {
        event.preventDefault();
        first.focus();
      }
    };
    const closeDrawerOnDesktopResize = () => {
      if (!mobileViewport.matches) setMobileOpen(false);
    };
    document.addEventListener("keydown", onDrawerKeyDown);
    mobileViewport.addEventListener("change", closeDrawerOnDesktopResize);
    return () => {
      document.removeEventListener("keydown", onDrawerKeyDown);
      mobileViewport.removeEventListener("change", closeDrawerOnDesktopResize);
    };
  }, [mobileOpen]);
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (routeProjectId !== null && routeProjectId !== projectId) setProjectId(routeProjectId);
  }, [routeProjectId, projectId]);
  useEffect(() => { if (projectId) sessionStorage.setItem(projectStorageKey, projectId); else sessionStorage.removeItem(projectStorageKey); }, [projectStorageKey, projectId]);
  useEffect(() => { const active = document.querySelector('.nav-active'); if (active && typeof (active as any).scrollIntoView === 'function') (active as any).scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [location.pathname]);

  const handleProjectContextChange = (nextProjectId: string) => {
    if (nextProjectId === activeProjectId) return;
    if (projectId && !window.confirm('Pindah Project context? Form atau detail yang sedang dibuka akan ditinggalkan. Data dan permission akan dimuat ulang untuk context baru.')) return;
    setProjectId(nextProjectId);
    navigate('/');
    notify('info', nextProjectId ? 'Project context berubah. Dashboard dimuat ulang untuk scope baru.' : 'Project context dikosongkan. Anda berada pada platform scope atau belum memilih Project.');
  };

  const signOut = async () => {
    await authClient.signOut();
    navigate('/login');
  };

  const resetManualTrial = async () => {
    if (!manualTrialRequested || activeUser?.isAdmin !== true) return;
    if (!window.confirm('Reset seluruh data sintetis Manual Trial? Semua sesi persona aktif akan dicabut dan Anda harus login kembali.')) return;
    try {
      await post('/demo/reset', {});
      await authClient.signOut();
      notify('success', 'Data simulasi di-reset. Semua sesi dicabut; silakan login kembali.');
      navigate('/login');
    } catch (error:any) {
      notify('error', error?.message || 'Reset simulasi gagal.');
    }
  };

  const switchManualTrialPersona = async () => {
    if (!manualTrialRequested) return;
    await signOut();
  };

  if (session.isPending) return <div className="screen-center"><div className="loader" /><span>Memuat sesi PKE…</span></div>;
  if (user && location.pathname === '/bootstrap-admin/complete' && persistentAuthUatUiEnabled && !manualTrialRequested) {
    return <BootstrapFirstAdminCompletion user={user} onNotice={notify} />;
  }
  if (!user) return (
    <Routes>
      <Route path="/login" element={<LoginPage onNotice={notify} />} />
      <Route path="/login/" element={<LoginPage onNotice={notify} />} />
      <Route path="/login." element={<Navigate to={{ pathname: '/login', search: window.location.search }} replace />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage onNotice={notify} />} />
      <Route path="/bootstrap-admin" element={persistentAuthUatUiEnabled ? <BootstrapFirstAdminPage onNotice={notify} /> : <Navigate to="/login" replace />} />
      <Route path="/bootstrap-admin/complete" element={<Navigate to="/bootstrap-admin" replace />} />
      <Route path="/reset-password" element={<ResetPasswordPage onNotice={notify} />} />
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
  if (pkeIdentity.loading) return <div className="screen-center"><div className="loader" /><span>Menghubungkan akun ke workspace PKE…</span></div>;
  if (pkeIdentity.error) return <IdentityLinkRequired message={pkeIdentity.error} onSignOut={signOut} />;

  return (
    <div className="app-frame">
      <a className="skip-to-content" href="#main-content">Lewati navigasi dan ke konten</a>
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Boxes size={21} strokeWidth={2.3} /></div>
          <div><strong>PKE<span>CTRL</span></strong><small>EXPORT INTELLIGENCE</small></div>
          <button type="button" className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Tutup menu" aria-controls="workspace-navigation"><X size={18} /></button>
        </div>
        <div className="sidebar-label">NAVIGASI WORKSPACE</div>
        <div className="sidebar-menu-search"><Search size={15}/><input value={navSearch} onChange={e => setNavSearch(e.target.value)} placeholder="Cari menu…" aria-label="Cari menu navigasi"/>{navSearch && <button type="button" onClick={() => setNavSearch("")} aria-label="Hapus pencarian"><X size={14}/></button>}</div>
        <nav className="sidebar-navigation" id="workspace-navigation" aria-label="Navigasi utama">
        {['WORKSPACE', 'PROJECT OPERATIONS', 'CONTROL & INTELLIGENCE', 'ADMINISTRATION', 'PARTNER PORTALS'].map(group => {
          const allowedKeys = visiblePageKeys(workspaceUser || {});
          const groupItems = navItems.filter(item => item.group === group && allowedKeys.includes(item.key) && (!navSearch.trim() || item.label.toLowerCase().includes(navSearch.trim().toLowerCase())));
          if (!groupItems.length) return null;
          return (
            <div className="nav-group" key={group}>
              <button type="button" className="nav-group-toggle" aria-expanded={!collapsedNavGroups[group]} onClick={() => setCollapsedNavGroups(current => ({ ...current, [group]: !current[group] }))}>
                <span>{({ 'WORKSPACE': 'IKHTISAR', 'PROJECT OPERATIONS': 'OPERASIONAL PROYEK', 'CONTROL & INTELLIGENCE': 'KONTROL & ANALISIS', 'ADMINISTRATION': 'ADMINISTRASI', 'PARTNER PORTALS': 'MITRA' } as Record<string, string>)[group] || group}</span>
                <ChevronDown size={14} className={collapsedNavGroups[group] ? 'is-collapsed' : ''}/>
              </button>
              {(!collapsedNavGroups[group] || navSearch.trim()) && groupItems.map(item => {
                  const Icon = item.icon;
                  return <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setMobileOpen(false)} className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}>
                    <Icon size={18} /><span>{item.label}</span>{item.key === 'notifications' ? <span className="nav-dot" /> : null}
                  </NavLink>;
                })}
            </div>
          );
        })}
        </nav>
        <div className="sidebar-bottom">
          <div className="environment"><span className="status-dot" /> {manualTrialRequested ? 'SIMULATION · In-memory synthetic data' : 'Authenticated session active'}</div>
          <div className="profile-row">
            <div className="avatar">{String(activeUser?.name || activeUser?.email || 'P').slice(0, 1).toUpperCase()}</div>
            <div className="profile-meta"><strong>{activeUser?.name || 'Pengguna PKE'}</strong><small>{activeUser?.email}</small><br /><small style={{ opacity: 0.7 }}>{roleSummary}</small></div>
            <button type="button" className="icon-button" onClick={signOut} title="Keluar" aria-label="Keluar dari akun"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
      {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Tutup menu" />}
      <main className="main-area" id="main-content" tabIndex={-1}>
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Buka menu" aria-controls="workspace-navigation" aria-expanded={mobileOpen}><Menu size={20} /></button>
            <div className="workspace-nav-controls" role="group" aria-label="Navigasi halaman">
              <button type="button" className="workspace-nav-button" onClick={() => { if (typeof window.history.state?.idx === "number" && window.history.state.idx > 0) navigate(-1); else navigate("/"); }} aria-label="Kembali ke halaman sebelumnya" title="Kembali"><ArrowLeft size={17}/></button>
              <button type="button" className="workspace-nav-button" onClick={() => navigate('/')} aria-label="Kembali ke beranda dashboard" title="Beranda"><Home size={17}/></button>
            </div>
            <div className="breadcrumb"><span>Workspace</span><b>/</b><strong>{navItems.find(item => item.to === location.pathname)?.label || 'PKE Platform'}</strong></div>
          </div>
          <div className="topbar-actions">
            <ProjectPicker value={activeProjectId} onChange={handleProjectContextChange} platformAdmin={workspaceUser?.platformAdmin === true} />
            <div className="topbar-divider" />
            <div className="top-user" aria-label={"Pengguna aktif: " + (activeUser?.name || activeUser?.email || "Pengguna PKE")}><div className="avatar avatar-small" aria-hidden="true">{String(activeUser?.name || activeUser?.email || 'P').slice(0, 1).toUpperCase()}</div><span>{activeUser?.name || activeUser?.email}</span></div>
          </div>
        </header>
        {manualTrialRequested && <div className="manual-trial-banner" role="status">
          <div><strong>SIMULATION ONLY</strong><span>Synthetic in-memory data · No Neon/Production, storage, payments or external providers</span></div>
          <div className="manual-trial-actions">
            <button type="button" className="secondary-button" onClick={switchManualTrialPersona}>Ganti Persona</button>
            {activeUser?.isAdmin === true && <button type="button" className="secondary-button trial-reset-button" onClick={resetManualTrial}><RefreshCw size={14}/> Reset Simulasi</button>}
          </div>
        </div>}
        <div className="page-content">
          <Suspense fallback={<div className="screen-center"><div className="loader" /><span>Memuat halaman workspace…</span></div>}><Routes>
            <Route path="/" element={<RoleGuard allowedKeys={['dashboard']} activeUser={workspaceUser}><RoleDashboardPage projectId={projectId} activeUser={workspaceUser} onOpenTask={(taskProjectId: string, workItemId: string) => { setProjectId(taskProjectId); navigate(`/my-work#work-item-${encodeURIComponent(workItemId)}`); }} /></RoleGuard>} />
            <Route path="/projects" element={<RoleGuard allowedKeys={['projects']} activeUser={workspaceUser}><ProjectsPage activeUser={workspaceUser} onNotice={notify} onSelectProject={handleProjectContextChange} /></RoleGuard>} />
            <Route path="/pks-sites" element={<RoleGuard allowedKeys={['pks-sites']} activeUser={workspaceUser}><PksSitesPage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/port-network" element={<RoleGuard allowedKeys={['port-network']} activeUser={workspaceUser}><PortNetworkPage projectId={projectId} activeUser={workspaceUser} /></RoleGuard>} />
            <Route path="/maritime-operations" element={<RoleGuard allowedKeys={['maritime-operations']} activeUser={workspaceUser}><MaritimeOperationsWorkspace projectId={projectId} activeUser={workspaceUser} /></RoleGuard>} />
            <Route path="/projects/create" element={<Navigate to="/projects" replace />} />
            <Route path="/projects/:id" element={<RoleGuard allowedKeys={['project-detail']} activeUser={workspaceUser}><ProjectDetailPage activeUser={workspaceUser} onNotice={notify} onSelectProjectContext={(nextProjectId: string) => setProjectId(nextProjectId)} /></RoleGuard>} />
            <Route path="/projects/:id/edit" element={<RoleGuard allowedKeys={['project-edit']} activeUser={workspaceUser}><ProjectEditPage onNotice={notify} /></RoleGuard>} />
            <Route path="/projects/:id/configuration" element={<RoleGuard allowedKeys={['project-configuration']} activeUser={workspaceUser}><ProjectConfigurationPage onNotice={notify} /></RoleGuard>} />
            <Route path="/projects/:id/roles" element={<RoleGuard allowedKeys={['project-roles']} activeUser={workspaceUser}><ProjectRolesPage onNotice={notify} /></RoleGuard>} />
            <Route path="/projects/:id/members" element={<RoleGuard allowedKeys={['project-members']} activeUser={workspaceUser}><ProjectMembersPage onNotice={notify} /></RoleGuard>} />
            <Route path="/contracts" element={<RoleGuard allowedKeys={['contracts']} activeUser={workspaceUser}><ContractsPage activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/operations" element={<RoleGuard allowedKeys={['operations']} activeUser={workspaceUser}><OperationsPage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/p1-workflows" element={<RoleGuard allowedKeys={['p1-workflows']} activeUser={workspaceUser}><P1WorkflowWorkbench projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/my-work" element={<RoleGuard allowedKeys={['my-work']} activeUser={workspaceUser}><MyWorkPage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/training" element={<RoleGuard allowedKeys={['training']} activeUser={workspaceUser}>{manualTrialRequested ? <TrainingCenterPage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /> : <ManualTrialUnavailablePage title="Simulation & Training Center" description="Training runs are isolated synthetic Manual Trial features." />}</RoleGuard>} />
            <Route path="/field" element={<RoleGuard allowedKeys={['field']} activeUser={workspaceUser}><FieldCapturePage projectId={projectId} activeUser={workspaceUser} manualTrialMode={manualTrialRequested} onNotice={notify} /></RoleGuard>} />
            <Route path="/finance" element={<RoleGuard allowedKeys={['finance']} activeUser={workspaceUser}><FinancePage projectId={activeProjectId} activeUser={activeUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/compliance" element={<RoleGuard allowedKeys={['compliance']} activeUser={workspaceUser}><CompliancePage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/journal-entries" element={<RoleGuard allowedKeys={['journal-entries']} activeUser={workspaceUser}><JournalEntriesPage projectId={activeProjectId} activeUser={activeUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/reports" element={<RoleGuard allowedKeys={['reports']} activeUser={workspaceUser}><ReportsPage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/notifications" element={<RoleGuard allowedKeys={['notifications']} activeUser={workspaceUser}><NotificationsPage onNotice={notify} onOpenTask={(taskProjectId: string, workItemId: string) => { setProjectId(taskProjectId); navigate(`/my-work#work-item-${encodeURIComponent(workItemId)}`); }} /></RoleGuard>} />
            <Route path="/people-work" element={<RoleGuard allowedKeys={['people-work']} activeUser={workspaceUser}><AdminPeopleWorkCenter activeUser={workspaceUser} onOpenProject={(nextProjectId: string, workItemId: string) => { setProjectId(nextProjectId); navigate(`/my-work#work-item-${encodeURIComponent(workItemId)}`); }} /></RoleGuard>} />
            <Route path="/access" element={<RoleGuard allowedKeys={['access']} activeUser={workspaceUser}><AccessPage activeUser={workspaceUser} projectId={projectId} onNotice={notify} /></RoleGuard>} />
            <Route path="/shipment-allocations" element={<RoleGuard allowedKeys={['shipment-allocations']} activeUser={workspaceUser}><ShipmentAllocationPage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/cash-advances" element={<RoleGuard allowedKeys={["cash-advances"]} activeUser={workspaceUser}><CashAdvancesPage projectId={projectId} onNotice={notify} /></RoleGuard>} />
            <Route path="/payment-instructions" element={<RoleGuard allowedKeys={['payment-instructions']} activeUser={workspaceUser}><PaymentInstructionsPage onNotice={notify} /></RoleGuard>} />
            <Route path="/buyer" element={<RoleGuard allowedKeys={['buyer']} activeUser={workspaceUser}><BuyerWorkspacePage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/supplier" element={<RoleGuard allowedKeys={['supplier']} activeUser={workspaceUser}><SupplierWorkspacePage projectId={projectId} onNotice={notify} /></RoleGuard>} />
            <Route path="/transporter" element={<RoleGuard allowedKeys={['transporter']} activeUser={workspaceUser}><TransporterWorkspacePage projectId={projectId} activeUser={workspaceUser} onNotice={notify} /></RoleGuard>} />
            <Route path="/warehouse" element={<RoleGuard allowedKeys={['warehouse_manager']} activeUser={workspaceUser}><WarehouseWorkspacePage projectId={projectId} onNotice={notify} /></RoleGuard>} />
            <Route path="/funder" element={<RoleGuard allowedKeys={['funder']} activeUser={workspaceUser}><FunderWorkspacePage projectId={projectId} onNotice={notify} /></RoleGuard>} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/login/" element={<Navigate to="/" replace />} />
            <Route path="/login." element={<Navigate to="/" replace />} />
            <Route path="/forgot-password" element={<Navigate to="/" replace />} />
            <Route path="/reset-password" element={<ResetPasswordPage onNotice={notify} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes></Suspense>
        </div>
        <footer className="app-footer"><span>PKE Export Intelligence & Project Control</span><span>Single-company workspace · IDR base currency</span></footer>
      </main>
      {notice && <div className={`toast toast-${notice.kind}`} role={notice.kind === 'error' ? 'alert' : 'status'} aria-live={notice.kind === 'error' ? 'assertive' : 'polite'} aria-atomic="true"><span aria-hidden="true">{notice.kind === 'success' ? <CheckCircle2 size={18} /> : notice.kind === 'error' ? <CircleAlert size={18} /> : <Activity size={18} />}</span>{notice.text}<button type="button" onClick={() => setNotice(null)} aria-label="Tutup notifikasi"><X size={15} /></button></div>}
    </div>
  );
}

function ProjectPicker({ value, onChange, platformAdmin }: { value: string; onChange: (id: string) => void; platformAdmin?: boolean }) {
  const { data } = useLoad<{ projects?: AnyRecord[] }>(() => get('/projects'), []);
  const projects = data?.projects || [];
  return <label className="project-picker"><span>PROJECT CONTEXT</span><select aria-label="Konteks Project" value={value} onChange={e => onChange(e.target.value)}>
    <option value="">{platformAdmin ? 'Platform-wide' : 'Pilih Project'}</option>
    {projects.map(project => <option value={project.id} key={project.id}>{project.name}</option>)}
  </select><ChevronDown size={14} /></label>;
}

function IdentityLinkRequired({ message, onSignOut }: { message: string; onSignOut: () => void }) {
  const [bootstrapBusy, setBootstrapBusy] = useState(false);
  const [bootstrapMessage, setBootstrapMessage] = useState('');
  const finalizeFirstAdmin = async () => {
    if (bootstrapBusy || manualTrialRequested) return;
    setBootstrapBusy(true);
    setBootstrapMessage('');
    try {
      const result: any = await post('/auth/bootstrap-first-admin', {});
      if (result?.error) throw new Error(result.error.message || 'Bootstrap belum dapat diselesaikan.');
      setBootstrapMessage('Admin UAT berhasil diaktifkan. Memuat ulang sesi PKE…');
      window.location.assign('/');
    } catch (error) {
      setBootstrapMessage(error instanceof Error ? error.message : 'Bootstrap Admin UAT belum dapat diselesaikan.');
    } finally {
      setBootstrapBusy(false);
    }
  };
  return <div className="identity-screen"><div className="identity-card"><div className="identity-icon"><ShieldCheck size={24} /></div><div className="eyebrow">ACCOUNT LINK REQUIRED</div><h1>Akun belum terhubung ke PKE</h1><p>Sesi Neon Auth terdeteksi, tetapi API PKE belum mengenali akun ini sebagai pengguna aktif. Untuk Admin pertama UAT, penyelesaian hanya dapat dilakukan setelah email diverifikasi dan identitas Neon Auth memiliki role Admin.</p><div className="identity-error">{message}</div>{!manualTrialRequested && persistentAuthUatUiEnabled && <button className="primary-button" disabled={bootstrapBusy} onClick={finalizeFirstAdmin}>{bootstrapBusy ? 'Memverifikasi…' : 'Selesaikan bootstrap Admin UAT'}</button>}{bootstrapMessage && <p role="status" className="muted">{bootstrapMessage}</p>}<button className="secondary-button" onClick={onSignOut}><LogOut size={16} /> Keluar</button></div></div>;
}

function LoginPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [demoRole, setDemoRole] = useState('admin');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationOtp, setVerificationOtp] = useState('');
  const [verificationBusy, setVerificationBusy] = useState(false);

  const requestEmailVerification = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      onNotice('error', 'Masukkan email akun PM terlebih dahulu.');
      return;
    }
    setVerificationBusy(true);
    try {
      const result: any = await authClient.emailOtp.sendVerificationOtp({ email: normalizedEmail });
      const error = result?.error?.message || result?.error;
      if (error) throw new Error(typeof error === 'string' ? error : 'Kode verifikasi tidak dapat dikirim.');
      setVerificationSent(true);
      onNotice('success', 'Permintaan OTP verifikasi dikirim. Periksa inbox dan folder spam email Anda.');
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Kode verifikasi tidak dapat dikirim.');
    } finally {
      setVerificationBusy(false);
    }
  };

  const verifyEmailAddress = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    const otp = verificationOtp.trim();
    if (!normalizedEmail || !/^\d{6,8}$/.test(otp)) {
      onNotice('error', 'Masukkan email dan kode OTP 6–8 digit yang valid.');
      return;
    }
    setVerificationBusy(true);
    try {
      const result: any = await authClient.emailOtp.verifyEmail({ email: normalizedEmail, otp });
      const error = result?.error?.message || result?.error;
      if (error) throw new Error(typeof error === 'string' ? error : 'Kode OTP tidak valid atau kedaluwarsa.');
      setVerificationSent(false);
      setVerificationOtp('');
      try {
        await getBearerToken();
        onNotice('success', 'Email terverifikasi dan sesi login tersedia.');
        navigate('/', { replace: true });
      } catch {
        onNotice('success', 'Email berhasil diverifikasi. Silakan masuk menggunakan password awal dari Admin.');
      }
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Verifikasi email gagal.');
    } finally {
      setVerificationBusy(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!manualTrialRequested) {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail || !password) {
        onNotice('error', 'Email dan password wajib diisi.');
        return;
      }
    }
    setBusy(true);
    try {
      const result = manualTrialRequested
        ? await authClient.signIn.manualTrial(demoRole)
        : await authClient.signIn.email({ email: email.trim().toLowerCase(), password });
      const errMsg = (result as any)?.error?.message || (result as any)?.error;
      if (errMsg) throw new Error(typeof errMsg === 'string' ? errMsg : 'Email atau password tidak sesuai, atau akun belum dapat digunakan.');
      await getBearerToken();
      onNotice('success', 'Berhasil masuk ke PKE.');
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login tidak berhasil. Periksa kredensial Anda.';
      onNotice('error', msg);
    } finally { setBusy(false); }
  };

  return <div className="login-screen">
    <div className="login-visual">
      <div className="login-brand"><div className="brand-mark"><Boxes size={22} /></div><strong>PKE<span>CTRL</span></strong></div>
      <div className="login-visual-copy"><div className="eyebrow"><span className="status-dot" /> EXPORT OPERATIONS PLATFORM</div><h1>One view.<br /><em>Every shipment.</em><br />Every decision.</h1><p>Kontrol operasional, keuangan, dan kepatuhan ekspor PKE dalam satu workspace.</p></div>
      <div className="login-visual-foot"><span>01 / CONTROL</span><span>02 / EXECUTION</span><span>03 / VISIBILITY</span></div>
    </div>
    <div className="login-form-side"><form className="login-card" onSubmit={submit}>
      <div className="login-kicker">{manualTrialRequested ? 'LOCAL SIMULATION' : 'WELCOME BACK'}</div><h2>{manualTrialRequested ? 'Masuk ke akun simulasi' : 'Masuk ke workspace'}</h2><p className="muted">{manualTrialRequested ? 'Manual Trial Mode: data sintetis, sesi lokal, dan tidak menggunakan Neon Auth.' : 'Gunakan akun PKE yang telah diaktifkan oleh Platform Admin.'}</p>
      {manualTrialRequested ? <>
        <div className="identity-error" style={{ marginBottom: 12, borderColor: '#d7a64b' }}>{manualTrialBlocked ? 'Mode simulasi diblokir. Jalankan frontend hanya pada localhost/127.0.0.1.' : 'SIMULATION ONLY · Tidak ada data Production/UAT yang diakses.'}</div>
        <label className="field"><span>Persona simulasi</span><select value={demoRole} onChange={e => setDemoRole(e.target.value)} disabled={manualTrialBlocked}>
<option value="admin">Simulation Trainer / Admin</option><option value="platform_admin">Platform Administrator (simulated)</option><option value="project_admin">Project Administrator</option><option value="pm">Project Manager</option><option value="pm_secondary">Project Manager — Persona 2</option><option value="internal_auditor">Internal Auditor</option><option value="procurement">Procurement Officer</option><option value="pks_site_manager">PKS Site Manager</option><option value="supplier">Supplier</option><option value="buyer">Buyer</option><option value="contract_manager">Contract Manager</option><option value="production_manager">Production Manager</option><option value="packing_supervisor">Packing Supervisor</option><option value="qc_officer">Quality Control Officer</option><option value="qa_manager">Quality Assurance Manager</option><option value="laboratory_officer">Laboratory Officer</option><option value="hse_officer">HSE Officer</option><option value="warehouse_manager">Warehouse Manager</option><option value="warehouse_officer">Warehouse Officer</option><option value="inventory_controller">Inventory Controller</option><option value="transport_manager">Transport Manager</option><option value="dispatcher">Dispatcher</option><option value="transporter">Transporter</option><option value="checker">Checker</option><option value="driver">Driver</option><option value="master_of_loading">Master of Loading</option><option value="loading_supervisor">Loading Supervisor</option><option value="loading_operator">Loading Operator</option><option value="terminal_representative">Terminal Representative</option><option value="shipping_agent">Shipping Agent</option><option value="marine_surveyor">Marine Surveyor</option><option value="ship_master">Ship Master</option><option value="finance">Finance Officer</option><option value="accounting">Accountant</option><option value="accounting_checker">Accounting Checker</option><option value="cashier">Cashier</option><option value="funder">Project Funder</option><option value="document_officer">Document Officer</option><option value="external_provider">External Provider</option><option value="field_manager">Field Manager</option><option value="regulatory_compliance_officer">Regulatory & Compliance Officer</option><option value="viewer">Viewer</option><option value="warehouse">Warehouse (legacy alias)</option>
        </select></label>
        <details className="manual-trial-account-directory" style={{ margin: "8px 0 12px", border: "1px solid var(--border, #d8dee8)", borderRadius: 10, padding: "10px 12px" }}>
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Daftar username seluruh akun trial (43 persona)</summary>
          <div style={{ maxHeight: 220, overflowY: "auto", marginTop: 10, paddingRight: 6 }}>
            <div key="admin" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Simulation Trainer / Admin</span><code>admin@demo.pke.local</code></div>
            <div key="platform_admin" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Platform Administrator</span><code>platform_admin@demo.pke.local</code></div>
            <div key="project_admin" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Project Administrator</span><code>project_admin@demo.pke.local</code></div>
            <div key="pm" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Project Manager</span><code>pm@demo.pke.local</code></div>
            <div key="pm_secondary" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Project Manager — Persona 2</span><code>pm.secondary@demo.pke.local</code></div>
            <div key="internal_auditor" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Internal Auditor</span><code>internal_auditor@demo.pke.local</code></div>
            <div key="procurement" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Procurement Officer</span><code>procurement@demo.pke.local</code></div>
            <div key="pks_site_manager" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>PKS Site Manager</span><code>pks_site_manager@demo.pke.local</code></div>
            <div key="supplier" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Supplier</span><code>supplier@demo.pke.local</code></div>
            <div key="buyer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Buyer</span><code>buyer@demo.pke.local</code></div>
            <div key="contract_manager" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Contract Manager</span><code>contract_manager@demo.pke.local</code></div>
            <div key="production_manager" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Production Manager</span><code>production_manager@demo.pke.local</code></div>
            <div key="packing_supervisor" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Packing Supervisor</span><code>packing_supervisor@demo.pke.local</code></div>
            <div key="qc_officer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Quality Control Officer</span><code>qc_officer@demo.pke.local</code></div>
            <div key="qa_manager" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Quality Assurance Manager</span><code>qa_manager@demo.pke.local</code></div>
            <div key="laboratory_officer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Laboratory Officer</span><code>laboratory_officer@demo.pke.local</code></div>
            <div key="hse_officer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>HSE Officer</span><code>hse_officer@demo.pke.local</code></div>
            <div key="warehouse_manager" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Warehouse Manager</span><code>warehouse_manager@demo.pke.local</code></div>
            <div key="warehouse_officer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Warehouse Officer</span><code>warehouse_officer@demo.pke.local</code></div>
            <div key="inventory_controller" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Inventory Controller</span><code>inventory_controller@demo.pke.local</code></div>
            <div key="transport_manager" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Transport Manager</span><code>transport_manager@demo.pke.local</code></div>
            <div key="dispatcher" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Dispatcher</span><code>dispatcher@demo.pke.local</code></div>
            <div key="transporter" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Transporter</span><code>transporter@demo.pke.local</code></div>
            <div key="checker" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Checker</span><code>checker@demo.pke.local</code></div>
            <div key="driver" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Driver</span><code>driver@demo.pke.local</code></div>
            <div key="master_of_loading" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Master of Loading</span><code>master_of_loading@demo.pke.local</code></div>
            <div key="loading_supervisor" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Loading Supervisor</span><code>loading_supervisor@demo.pke.local</code></div>
            <div key="loading_operator" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Loading Operator</span><code>loading_operator@demo.pke.local</code></div>
            <div key="terminal_representative" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Terminal Representative</span><code>terminal_representative@demo.pke.local</code></div>
            <div key="shipping_agent" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Shipping Agent</span><code>shipping_agent@demo.pke.local</code></div>
            <div key="marine_surveyor" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Marine Surveyor</span><code>marine_surveyor@demo.pke.local</code></div>
            <div key="ship_master" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Ship Master</span><code>ship_master@demo.pke.local</code></div>
            <div key="finance" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Finance Officer</span><code>finance@demo.pke.local</code></div>
            <div key="accounting" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Accountant</span><code>accounting@demo.pke.local</code></div>
            <div key="cashier" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Cashier</span><code>cashier@demo.pke.local</code></div>
            <div key="funder" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Project Funder</span><code>funder@demo.pke.local</code></div>
            <div key="document_officer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Document Officer</span><code>document_officer@demo.pke.local</code></div>
            <div key="external_provider" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>External Provider</span><code>external_provider@demo.pke.local</code></div>
            <div key="field_manager" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Field Manager</span><code>field_manager@demo.pke.local</code></div>
            <div key="regulatory_compliance_officer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Regulatory & Compliance Officer</span><code>regulatory_compliance_officer@demo.pke.local</code></div>
            <div key="viewer" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Viewer</span><code>viewer@demo.pke.local</code></div>
            <div key="warehouse" style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "6px 0", borderBottom: "1px solid var(--border, #e5e7eb)" }}><span>Warehouse (legacy alias)</span><code>warehouse.legacy@demo.pke.local</code></div>
          </div>
          <p className="muted" style={{ margin: "10px 0 0" }}>Password default: <strong>tidak diperlukan</strong>. Trial menggunakan pemilih persona; tidak ada password atau akun Neon Auth yang dibuat.</p>
        </details>
        <button type="submit" className="primary-button login-submit" disabled={busy || manualTrialBlocked}>{busy ? <><span className="button-spinner" /> Menghubungkan…</> : <>Masuk Simulasi <ArrowRight size={17} /></>}</button>
        <div className="login-security"><ShieldCheck size={16} /><span>Token simulasi terpisah, sesi lokal, dan tidak dapat dipakai untuk autentikasi Neon.</span></div>
      </> : <>
        <label className="field"><span>Email kerja</span><input autoComplete="username" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@perusahaan.com" required maxLength={254} /></label>
        <label className="field"><span>Password</span><div className="password-wrap"><input autoComplete="current-password" type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan password" required minLength={1} /><button type="button" className="text-button" onClick={() => setShowPassword(v => !v)}>{showPassword ? 'Sembunyikan' : 'Lihat'}</button></div></label>
        <button type="submit" className="primary-button login-submit" disabled={busy}>{busy ? <><span className="button-spinner" /> Menghubungkan…</> : <>Masuk <ArrowRight size={17} /></>}</button>
        <div className="login-links"><button type="button" className="text-button" onClick={() => navigate('/forgot-password')}>Lupa password?</button>{persistentAuthUatUiEnabled && <Link className="text-button" to="/bootstrap-admin">Pengujian Auth Admin (UAT)</Link>}</div>
        <div className="login-links"><button type="button" className="text-button" onClick={requestEmailVerification} disabled={verificationBusy}>{verificationBusy ? 'Memproses…' : verificationSent ? 'Kirim ulang kode verifikasi email' : 'Belum verifikasi email? Kirim kode OTP'}</button></div>
        {verificationSent && <div className="field"><span>Kode verifikasi email</span><div className="password-wrap"><input type="text" inputMode="numeric" autoComplete="one-time-code" value={verificationOtp} onChange={e => setVerificationOtp(e.target.value.replace(/\D/g, '').slice(0, 8))} placeholder="Masukkan kode OTP 6–8 digit" maxLength={8} /><button type="button" className="text-button" onClick={verifyEmailAddress} disabled={verificationBusy || verificationOtp.trim().length < 6}>{verificationBusy ? 'Memverifikasi…' : 'Verifikasi'}</button></div></div>}
        <div className="login-security"><ShieldCheck size={16} /><span>Autentikasi dikelola oleh Neon Auth. PKE tidak menyimpan password pengguna.</span></div>
        <div className="login-bottom">Akses hanya melalui undangan Admin · Self-registration dinonaktifkan</div>
      </>}
    </form></div>
  </div>;
}

function BootstrapFirstAdminPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [authAccountExists, setAuthAccountExists] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [provisionedEmailLoading, setProvisionedEmailLoading] = useState(true);
  const [provisionedEmailError, setProvisionedEmailError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const loadPendingAdmin = async () => {
      setProvisionedEmailLoading(true);
      setProvisionedEmailError('');
      try {
        const response = await fetch('/api/v1/auth/bootstrap-first-admin/pending-email', {
          method: 'GET', headers: { Accept: 'application/json' }, credentials: 'same-origin',
          cache: 'no-store', signal: controller.signal,
        });
        const payload: any = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload?.error || 'Alamat Admin UAT belum dapat dimuat dari database.');
        const pendingEmail = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : '';
        if (!/^[^@\s]+@[^\s@]+\.[^\s@]+$/.test(pendingEmail)) {
          throw new Error('Database UAT belum mengembalikan alamat email Admin pending yang valid.');
        }
        setEmail(pendingEmail);
        const hasAuthAccount = payload?.authAccountExists === true;
        const isEmailVerified = payload?.emailVerified === true;
        setAuthAccountExists(hasAuthAccount);
        setOtpSent(hasAuthAccount);
        setEmailVerified(hasAuthAccount && isEmailVerified);
        if (hasAuthAccount) {
          setStatusMessage(isEmailVerified
            ? 'Akun Admin UAT sudah dibuat dan email telah terverifikasi. Masukkan password akun tersebut untuk melanjutkan aktivasi.'
            : 'Akun Admin UAT sudah dibuat. Masukkan password yang tadi dibuat, lalu gunakan OTP dari email atau kirim ulang kode verifikasi.');
        }
      } catch (error) {
        if (!controller.signal.aborted) setProvisionedEmailError(error instanceof Error ? error.message : 'Alamat Admin UAT belum dapat dimuat.');
      } finally {
        if (!controller.signal.aborted) setProvisionedEmailLoading(false);
      }
    };
    void loadPendingAdmin();
    return () => controller.abort();
  }, []);

  if (manualTrialRequested || !persistentAuthUatUiEnabled) return <Navigate to="/login" replace />;

  const startEmailPasswordBootstrap = async () => {
    if (busy || !email) return;
    if ((authAccountExists || !otpSent) && password.length < 8) {
      const message = authAccountExists
        ? 'Masukkan password akun Admin UAT yang sudah dibuat.'
        : 'Password minimal 8 karakter.';
      setStatusMessage(message);
      onNotice('error', message);
      return;
    }
    setBusy(true);
    try {
      if (!otpSent) {
        setStatusMessage('Memeriksa akun Admin UAT yang telah disetujui…');
        const eligibility: any = await postPublic('/auth/bootstrap-first-admin/check-email', { email });
        if (eligibility?.eligible !== true) throw new Error('Email belum cocok dengan akun Admin UAT yang diprovisikan.');
        const result: any = await authClient.signUp.email({
          email,
          password,
          name: 'PKE Platform Admin',
          callbackURL: window.location.origin + '/bootstrap-admin/complete',
        });
        const signupError = result?.error?.message || result?.error;
        if (signupError) throw new Error(typeof signupError === 'string' ? signupError : 'Pendaftaran Email + Password ditolak oleh Neon Auth.');
        setAuthAccountExists(true);
        setOtpSent(true);
        setStatusMessage('Kode verifikasi telah diminta melalui email. Masukkan kode tersebut untuk mengaktifkan sesi Admin.');
        onNotice('info', 'Pendaftaran diterima. Periksa email Admin UAT untuk kode verifikasi.');
        return;
      }

      if (!emailVerified) {
        if (!/^\d{6,8}$/.test(otp.trim())) throw new Error('Masukkan kode verifikasi 6–8 digit.');
        setStatusMessage('Memverifikasi email dan membuat sesi login…');
        const verified: any = await authClient.emailOtp.verifyEmail({ email, otp: otp.trim() });
        const verifyError = verified?.error?.message || verified?.error;
        if (verifyError) throw new Error(typeof verifyError === 'string' ? verifyError : 'Kode verifikasi email tidak valid atau kedaluwarsa.');
        setEmailVerified(true);
      }

      let lastError = 'Sesi Neon Auth belum tersedia setelah verifikasi email.';
      for (let attempt = 0; attempt < 20; attempt += 1) {
        try {
          try {
            await getBearerToken();
          } catch {
            const login: any = await authClient.signIn.email({ email, password });
            const loginError = login?.error?.message || login?.error;
            if (loginError) throw new Error(typeof loginError === 'string' ? loginError : 'Login Email + Password setelah verifikasi gagal.');
            await getBearerToken();
          }
          const finalized: any = await post('/auth/bootstrap-first-admin', {});
          if (finalized?.ok === true && ['bootstrapped', 'already_bootstrapped'].includes(finalized?.state)) {
            setStatusMessage('Admin UAT berhasil diverifikasi dan diaktifkan. Membuka workspace…');
            onNotice('success', 'Aktivasi Admin UAT melalui Email + Password berhasil.');
            window.location.replace('/');
            return;
          }
          lastError = 'Database belum mengonfirmasi aktivasi Admin UAT.';
        } catch (error) {
          lastError = error instanceof Error ? error.message : 'Sesi atau webhook Neon Auth belum siap.';
        }
        await new Promise(resolve => window.setTimeout(resolve, 1000));
      }
      throw new Error(lastError);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Aktivasi Admin UAT melalui Email + Password gagal.';
      setStatusMessage(message);
      onNotice('error', message);
    } finally {
      setBusy(false);
    }
  };

  const resendVerificationCode = async () => {
    if (busy || !email) return;
    setBusy(true);
    try {
      const result: any = await authClient.emailOtp.sendVerificationOtp({ email });
      const error = result?.error?.message || result?.error;
      if (error) throw new Error(typeof error === 'string' ? error : 'Kode verifikasi tidak dapat dikirim ulang.');
      setStatusMessage('Permintaan pengiriman kode verifikasi ulang berhasil diterima.');
      onNotice('success', 'Permintaan kode verifikasi ulang dikirim.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Kode verifikasi tidak dapat dikirim ulang.';
      setStatusMessage(message);
      onNotice('error', message);
    } finally {
      setBusy(false);
    }
  };

  return <div className="identity-screen"><div className="identity-card">
    <div className="identity-icon"><ShieldCheck size={24} /></div>
    <div className="eyebrow">ISOLATED UAT AUTH TEST</div>
    <h1>Aktivasi Admin UAT</h1>
    <p>Gunakan Email + Password. Kode verifikasi email hanya untuk memastikan kepemilikan alamat sebelum akun Admin pertama diaktifkan. Google OAuth tidak digunakan.</p>
    <div className="form-grid">
      <label className="field"><span>Email Admin UAT yang diprovisikan</span><input type="email" autoComplete="email" value={email} readOnly required maxLength={254} placeholder={provisionedEmailLoading ? 'Memuat alamat Admin UAT…' : 'Email belum tersedia'} aria-busy={provisionedEmailLoading} /></label>
{(!otpSent || authAccountExists) && <label className="field"><span>{authAccountExists ? 'Password akun Admin UAT' : 'Password baru'}</span><input type="password" autoComplete={authAccountExists ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} required minLength={8} maxLength={128} placeholder={authAccountExists ? 'Masukkan password yang tadi dibuat' : 'Minimal 8 karakter'} /></label>}
      {otpSent && !emailVerified && <label className="field"><span>Kode verifikasi email</span><input type="text" inputMode="numeric" autoComplete="one-time-code" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))} required minLength={6} maxLength={8} placeholder="Masukkan kode dari email" /></label>}
      {provisionedEmailError && <p role="alert" className="muted">{provisionedEmailError}</p>}
      <button type="button" className="primary-button" onClick={startEmailPasswordBootstrap} disabled={busy || provisionedEmailLoading || !email || Boolean(provisionedEmailError)}>{busy ? 'Memproses…' : otpSent ? (emailVerified ? 'Masuk & aktifkan Admin' : 'Verifikasi dan aktifkan Admin') : 'Daftar dengan Email + Password'}</button>
      {otpSent && !emailVerified && <button type="button" className="secondary-button" onClick={resendVerificationCode} disabled={busy}>Kirim ulang kode verifikasi</button>}
      <button type="button" className="secondary-button" onClick={() => navigate('/login')}>Kembali</button>
    </div>
    {statusMessage && <p role="status" aria-live="polite" className="muted">{statusMessage}</p>}
  </div></div>;
}
function BootstrapFirstAdminCompletion({ user, onNotice }: { user: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const [statusMessage, setStatusMessage] = useState('Memeriksa identitas Email + Password dan menunggu webhook Neon Auth…');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const finishBootstrap = async () => {
      try {
        const sessionEmail = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
        if (!sessionEmail) throw new Error('Neon Auth tidak mengembalikan alamat email pada sesi terverifikasi.');
        const pendingResponse = await fetch('/api/v1/auth/bootstrap-first-admin/pending-email', {
          method: 'GET', headers: { Accept: 'application/json' }, credentials: 'same-origin', cache: 'no-store',
        });
        const pendingPayload: any = await pendingResponse.json().catch(() => ({}));
        if (!pendingResponse.ok) throw new Error(pendingPayload?.error || 'Status Admin UAT tidak dapat diverifikasi.');
        const pendingEmail = typeof pendingPayload?.email === 'string' ? pendingPayload.email.trim().toLowerCase() : '';
        if (!pendingEmail || sessionEmail !== pendingEmail) {
          throw new Error('Akun yang digunakan tidak sama dengan email Admin UAT yang diprovisikan. Tidak ada akun yang diaktifkan.');
        }
        let lastError = 'Webhook Neon Auth belum mencatat identitas.';
        for (let attempt = 0; attempt < 20; attempt += 1) {
          if (!active) return;
          try {
            const finalized: any = await post('/auth/bootstrap-first-admin', {});
            if (finalized?.ok !== true || !['bootstrapped', 'already_bootstrapped'].includes(finalized?.state)) {
              throw new Error('Database belum mengonfirmasi aktivasi Admin UAT.');
            }
            if (!active) return;
            setStatusMessage('Admin UAT berhasil diverifikasi dan diaktifkan. Memuat ulang workspace…');
            onNotice('success', 'Bootstrap Admin UAT melalui Email + Password berhasil.');
            window.location.replace('/');
            return;
          } catch (error) {
            lastError = error instanceof Error ? error.message : 'Webhook belum selesai diproses.';
          }
          await new Promise(resolve => window.setTimeout(resolve, 1000));
        }
        throw new Error(lastError);
      } catch (error) {
        if (!active) return;
        const message = error instanceof Error ? error.message : 'Bootstrap Admin UAT belum selesai.';
        setStatusMessage(message);
        setFailed(true);
        onNotice('error', message);
      }
    };
    void finishBootstrap();
    return () => { active = false; };
  }, [user?.email, onNotice]);

  return <div className="identity-screen"><div className="identity-card">
    <div className="identity-icon"><ShieldCheck size={24} /></div>
    <div className="eyebrow">ISOLATED UAT AUTH TEST</div>
    <h1>Memverifikasi Admin UAT</h1>
    <p>{statusMessage}</p>
    {failed && <button type="button" className="secondary-button" onClick={async () => { await authClient.signOut(); window.location.assign('/bootstrap-admin'); }}>Kembali ke aktivasi Admin UAT</button>}
  </div></div>;
}
function RoleGuard({ children, allowedKeys, activeUser }: { children: ReactNode; allowedKeys: string[]; activeUser: AnyRecord | undefined }) {
  if (!activeUser) return <div className="panel"><p>Memuat identitas pengguna…</p></div>;
  if (activeUser.projectPermissionsLoading) return <Loading text="Memverifikasi permission Project…" />;
  if (activeUser.projectPermissionsError && activeUser.selectedProjectId && activeUser.platformAdmin !== true) {
    return <ErrorState message="Hak akses Project tidak dapat diverifikasi. Akses ditutup sementara." />;
  }
  const allowed = allowedKeys.some(key => hasPageAccess(key, activeUser));
  if (!allowed) return <div className="panel"><p style={{ color: '#c45555' }}><CircleAlert size={18} /> Akses tidak diizinkan. Pastikan Project yang benar dipilih dan role Anda aktif pada Project tersebut.</p></div>;
  return <>{children}</>;
}

function PageTitle({ eyebrow, title, subtitle, actions }: { eyebrow: string; title: string; subtitle?: string; actions?: ReactNode }) {
  return <div className="page-title-row"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{actions && <div className="page-actions">{actions}</div>}</div>;
}
function Card({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) { return <section id={id} className={`panel ${className}`}>{children}</section>; }
function PanelHeading({ title, description, action }: { title: string; description?: string; action?: ReactNode }) { return <div className="panel-heading"><div><h3>{title}</h3>{description && <p>{description}</p>}</div>{action}</div>; }
function Loading({ text = 'Memuat data…' }: { text?: string }) { return <div className="loading-state"><div className="loader loader-small" />{text}</div>; }
function ErrorState({ message, retry }: { message: string; retry?: () => void }) { return <div className="error-state"><CircleAlert size={18} /><span>{message}</span>{retry && <button className="text-button" onClick={retry}>Coba lagi</button>}</div>; }
function EmptyState({ title, desc }: { title: string; desc: string }) { return <div className="empty-state"><div className="empty-icon"><Boxes size={21} /></div><strong>{title}</strong><span>{desc}</span></div>; }
function Metric({ label, value, foot, icon: Icon, tone = 'navy' }: { label: string; value: string; foot?: string; icon: typeof Activity; tone?: string }) {
  return <Card className="metric-card"><div className={`metric-icon tone-${tone}`}><Icon size={19} /></div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-foot">{foot || 'Belum ada data tercatat'}</div></Card>;
}
function DataTable({ columns, rows, rowKey = 'id', emptyTitle = 'Belum ada data', emptyText = 'Data akan muncul setelah dicatat di sistem.' }: { columns: { key: string; label: string; render?: (row: AnyRecord) => ReactNode; width?: string }[]; rows: AnyRecord[]; rowKey?: string; emptyTitle?: string; emptyText?: string }) {
  if (!rows.length) return <EmptyState title={emptyTitle} desc={emptyText} />;
  return <div className="table-wrap"><table><thead><tr>{columns.map(col => <th key={col.key} style={{ width: col.width }}>{col.label}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={row[rowKey] || index}>{columns.map(col => <td key={col.key}>{col.render ? col.render(row) : (row[col.key] ?? '—')}</td>)}</tr>)}</tbody></table></div>;
}
function StatusPill({ value }: { value: unknown }) {
  const raw = String(value || 'unknown'); const lower = raw.toLowerCase();
  const tone = ['active', 'completed', 'accepted', 'verified', 'settled', 'delivered', 'applied'].includes(lower) ? 'green' : ['pending', 'draft', 'requires_human_review', 'partial', 'processing'].includes(lower) ? 'amber' : ['failed', 'rejected', 'closed', 'inactive', 'expired'].includes(lower) ? 'red' : 'slate';
  return <span className={`status-pill pill-${tone}`}>{raw.replaceAll('_', ' ')}</span>;
}
function FormField({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) { return <label className={`form-field ${wide ? 'form-wide' : ''}`}><span>{label}</span>{children}</label>; }
function ActionButton({ children, onClick, variant = 'primary', disabled = false }: { children: ReactNode; onClick?: () => void; variant?: 'primary' | 'secondary' | 'ghost'; disabled?: boolean }) { return <button type="button" className={`${variant}-button`} disabled={disabled} onClick={onClick}>{children}</button>; }

function DashboardPage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const canViewTasks = hasProjectPermission('project.tasks.view', activeUser);
  const canViewContracts = hasProjectPermission('contract.view', activeUser);
  const canViewInventory = hasProjectPermission('inventory.view', activeUser);
  const canViewDocuments = hasProjectPermission('documents.view', activeUser);
  const canViewReports = hasProjectPermission('reports.view', activeUser);
  const portfolio = useLoad<AnyRecord>(() => activeUser?.platformAdmin === true ? get('/reports/portfolio') : Promise.resolve({}), [activeUser?.platformAdmin]);
  const projects = useLoad<{ projects?: AnyRecord[] }>(() => get('/projects'), []);
  const canViewLogistics = activeUser?.platformAdmin === true || activeUser?.projectPermissions?.includes('logistics.view') === true;
  const trips = useLoad<{ truckTrips?: AnyRecord[] }>(() => projectId && canViewLogistics ? get(`/truck-trips?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canViewLogistics]);
  const events = useLoad<{ trackingEvents?: AnyRecord[] }>(() => projectId && canViewLogistics ? get(`/tracking-events?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canViewLogistics]);
  const projectReport = useLoad<AnyRecord>(() => projectId && canViewTasks && canViewReports ? get(`/reports/project/${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canViewTasks, canViewReports]);
  const contractPrograms = useLoad<{ contractPrograms?: AnyRecord[] }>(() => projectId && canViewTasks && canViewContracts ? get(`/contract-programs?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canViewTasks, canViewContracts]);
  const contracts = useLoad<{ contracts?: AnyRecord[] }>(() => projectId && canViewTasks && canViewContracts ? get(`/contracts?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canViewTasks, canViewContracts]);
  const inventoryLots = useLoad<{ inventoryLots?: AnyRecord[] }>(() => projectId && canViewTasks && canViewInventory ? get(`/inventory-lots?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canViewTasks, canViewInventory]);
  const documentRequirements = useLoad<{ documentRequirements?: AnyRecord[] }>(() => projectId && canViewTasks && canViewDocuments ? get(`/projects/${encodeURIComponent(projectId)}/document-requirements`) : Promise.resolve({}), [projectId, canViewTasks, canViewDocuments]);
  const projectDocuments = useLoad<{ documents?: AnyRecord[] }>(() => projectId && canViewTasks && canViewDocuments ? get(`/projects/${encodeURIComponent(projectId)}/documents`) : Promise.resolve({}), [projectId, canViewTasks, canViewDocuments]);
  const workItems = useLoad<{ workItems?: AnyRecord[] }>(() => projectId && canViewTasks ? get(`/projects/${encodeURIComponent(projectId)}/work-items`) : Promise.resolve({}), [projectId, canViewTasks]);
  const p = portfolio.data || {};
  const projectRowsVerified = Array.isArray(projects.data?.projects) && !projects.error && !projects.loading;
  const allProjectRows = projectRowsVerified ? projects.data!.projects! : [];
  const visibleProjects = allProjectRows.filter(project => !projectId || project.id === projectId);
  const projectStatusVerified = projectRowsVerified && visibleProjects.every(project => typeof project.status === 'string');
  const projectTargetsVerified = projectRowsVerified && visibleProjects.every(project => project.target_quantity !== null && project.target_quantity !== undefined && Number.isFinite(Number(project.target_quantity)));
  const portfolioVerified = Boolean(portfolio.data && !portfolio.error && !portfolio.loading);
  const activeProjectCount = !projectId && portfolioVerified && p.activeProjects !== null && p.activeProjects !== undefined ? p.activeProjects : projectStatusVerified ? visibleProjects.filter(project => project.status === 'active').length : null;
  const visibleContractVolume = !projectId && portfolioVerified && p.contractVolume !== null && p.contractVolume !== undefined ? p.contractVolume : projectTargetsVerified ? visibleProjects.reduce((sum, project) => sum + Number(project.target_quantity), 0) : null;
  const tripRowsVerified = Boolean(projectId && canViewLogistics) && Array.isArray(trips.data?.truckTrips) && !trips.error && !trips.loading;
  const tripRows = tripRowsVerified ? trips.data!.truckTrips! : [];
  const visibleTripCount = tripRowsVerified ? tripRows.length : null;
  const recentTrips = tripRows.slice(0, 5);
  const countText = (rows: AnyRecord[] | null) => rows === null ? '—' : number(rows.length, 0);
  const verifiedRows = <T extends AnyRecord>(data: T | null, key: string, error: string, loading: boolean): AnyRecord[] | null => data && !error && !loading && Array.isArray((data as AnyRecord)[key]) ? (data as AnyRecord)[key] : null;
  const contractRows = verifiedRows(contracts.data, 'contracts', contracts.error, contracts.loading);
  const programRows = verifiedRows(contractPrograms.data, 'contractPrograms', contractPrograms.error, contractPrograms.loading);
  const lotRows = verifiedRows(inventoryLots.data, 'inventoryLots', inventoryLots.error, inventoryLots.loading);
  const documentRows = verifiedRows(projectDocuments.data, 'documents', projectDocuments.error, projectDocuments.loading);
  const requirementRows = verifiedRows(documentRequirements.data, 'documentRequirements', documentRequirements.error, documentRequirements.loading);
  const taskRows = verifiedRows(workItems.data, 'workItems', workItems.error, workItems.loading);
  const loading = portfolio.loading || projects.loading || trips.loading;
  const refresh = () => { portfolio.refresh(); projects.refresh(); trips.refresh(); events.refresh(); workItems.refresh(); projectReport.refresh(); contractPrograms.refresh(); contracts.refresh(); inventoryLots.refresh(); documentRequirements.refresh(); projectDocuments.refresh(); };
  return <>
    <PageTitle eyebrow="EXECUTIVE OVERVIEW" title="Ringkasan operasional" subtitle="Pantau portofolio ekspor dan aktivitas terbaru dari satu tempat." actions={<ActionButton variant="secondary" onClick={refresh}><RefreshCw size={16} /> Segarkan</ActionButton>} />
    {activeUser?.platformAdmin === true && <AdminControlCenter portfolio={portfolio.data || undefined} projects={projects.data?.projects} workItems={canViewTasks && !workItems.loading && !workItems.error ? workItems.data?.workItems : undefined} selectedProjectId={projectId} loading={portfolio.loading || projects.loading} errors={[portfolio.error, projects.error, canViewTasks && !workItems.loading ? workItems.error : ''].filter((value): value is string => Boolean(value))} freshness={p.dataFreshness} refresh={refresh} allowedPages={visiblePageKeys(activeUser || {})} canOpenProjectDetail={hasPageAccess('project-detail', activeUser || {})} />}
    {loading && <Loading />}
    <div className="metric-grid">
      <Metric label="Proyek aktif" value={activeProjectCount === null ? "—" : number(activeProjectCount, 0)} foot="Proyek yang terlihat oleh akun" icon={BriefcaseBusiness} tone="navy" />
      <Metric label="Target volume" value={visibleContractVolume === null ? "—" : `${number(visibleContractVolume)} MT`} foot="Akumulasi target proyek yang terlihat" icon={Boxes} tone="blue" />
      <Metric label="Anggaran RAB" value={activeUser?.platformAdmin === true && p.approvedBudget !== null && p.approvedBudget !== undefined && !portfolio.error ? idr(p.approvedBudget) : "—"} foot={activeUser?.platformAdmin === true ? "Nilai anggaran aktif" : "Ringkasan RAB tersedia di Finance Workspace"} icon={CircleDollarSign} tone="amber" />
      <Metric label="Perjalanan truk" value={visibleTripCount === null ? "—" : number(visibleTripCount, 0)} foot="Trip dalam cakupan yang dipilih" icon={Truck} tone="green" />
    </div>
    {!projectId && activeUser?.platformAdmin !== true && <div className="inline-warning"><CircleAlert size={17} /> Pilih Project pada bagian atas untuk membuka ringkasan operasional Project.</div>}
    {canViewTasks && <Card><PanelHeading title="PM Control Tower · Tindak lanjut" description="Tugas, instruksi dan exception yang tercatat pada Project aktif." action={<Link className="inline-link" to="/my-work">Buka work queue <ArrowRight size={14} /></Link>} />
      {workItems.loading ? <Loading /> : workItems.error ? <ErrorState message={workItems.error} retry={workItems.refresh} /> : <>
        <div className="metric-grid four"><Metric label="Open" value={taskRows === null ? "—" : number(taskRows.filter(t => t.status === "open").length, 0)} icon={ClipboardCheck} tone="blue" /><Metric label="Overdue" value={taskRows === null ? "—" : number(taskRows.filter(t => t.is_overdue).length, 0)} icon={Clock3} tone="amber" /><Metric label="Blocked" value={taskRows === null ? "—" : number(taskRows.filter(t => t.status === "blocked").length, 0)} icon={CircleAlert} tone="amber" /><Metric label="Menunggu review PM" value={taskRows === null ? "—" : number(taskRows.filter(t => t.status === "submitted").length, 0)} icon={CheckCircle2} tone="green" /></div>
        {(taskRows || []).slice(0, 5).map(task => <div className="activity-item" key={task.id}><div className="activity-icon"><ClipboardCheck size={16} /></div><div className="activity-copy"><strong>{task.title}</strong><span>{task.owner_role_code} · {task.status} · {task.priority}</span><small>{task.is_overdue ? "Terlambat · " : "Tenggat · "}{dateTime(task.due_at)}</small></div></div>)}
        {taskRows?.length === 0 && <EmptyState title="Belum ada tugas aktif" desc="Task source terverifikasi mengembalikan nol item pada scope ini." />}{taskRows === null && <div className="inline-warning">Payload task belum terverifikasi; angka 0 tidak ditampilkan.</div>}</>}</Card>}
    {canViewTasks && <Card><PanelHeading title="Kesiapan Project · sumber data" description="Status berikut hanya mencerminkan data yang tersedia pada aplikasi; keberadaan record bukan persetujuan atau readiness operasional." action={<span className="muted">Cut-off: {dateTime(projectReport.data?.dataFreshness)}</span>} />
      <div className="service-list">
        <div><span>Kontrak & Contract Program</span><strong>{countText(contractRows)} kontrak · {countText(programRows)} program</strong><small>{contracts.error || contractPrograms.error ? "Sumber tidak dapat diverifikasi" : contractRows === null || programRows === null ? "Payload belum terverifikasi" : (contractRows.length || programRows.length) ? "Data tersedia · perlu review siklus/CoB" : "Belum ada data kontrak/program"}</small></div>
        <div><span>Warehouse & inventory</span><strong>{countText(lotRows)} lot tercatat</strong><small>{inventoryLots.error ? "Sumber tidak dapat diverifikasi" : lotRows === null ? "Payload belum terverifikasi" : lotRows.length ? "Lot tersedia · status hold/reservation perlu diperiksa" : "Belum ada lot inventori"}</small></div>
        <div><span>Inland logistics</span><strong>{countText(tripRowsVerified ? tripRows : null)} perjalanan</strong><small>{trips.error ? "Sumber tidak dapat diverifikasi" : !tripRowsVerified ? "Payload belum terverifikasi" : tripRows.length ? "Trip tercatat · cek checkpoint dan keterlambatan" : "Belum ada trip tercatat"}</small></div>
        <div><span>Export documents</span><strong>{countText(documentRows)} dokumen / {countText(requirementRows)} persyaratan</strong><small>{projectDocuments.error?.includes("P16 document project-context") || documentRequirements.error?.includes("P16 document project-context") ? "Modul dokumen belum dirilis ke Production; resolver P16 menunggu migrasi dan UAT." : projectDocuments.error || documentRequirements.error ? "Sumber tidak dapat diverifikasi" : documentRows === null || requirementRows === null ? "Payload belum terverifikasi" : requirementRows.length ? "Checklist tersedia · verifikasi status dan bukti" : "Persyaratan dokumen belum dikonfigurasi"}</small></div>
        <div><span>Finance & RAB</span><strong>{projectReport.data?.approvedBudget !== undefined && projectReport.data?.approvedBudget !== null && !projectReport.error ? idr(projectReport.data.approvedBudget) : "—"}</strong><small>{projectReport.error ? "Sumber laporan tidak dapat diverifikasi" : projectReport.data?.approvedBudget === null || projectReport.data?.approvedBudget === undefined ? "Budget belum terverifikasi" : Number(projectReport.data.approvedBudget) > 0 ? "RAB tercatat · bukan bukti pembayaran/LC cair" : "Belum ada RAB yang tercatat"}</small></div>
        <div><span>Production & QA release</span><strong>Belum terintegrasi</strong><small>Belum tersedia sumber batch produksi, hasil QC/Lab dan keputusan QA release yang dapat dijadikan readiness.</small></div>
        <div><span>Vessel, loading & laytime</span><strong>Belum terintegrasi</strong><small>Vessel call, berth, shift loading, survey dan laytime planner belum tersedia sebagai workflow operasional.</small></div>
        <div><span>LC discrepancy & presentation</span><strong>Belum terintegrasi</strong><small>LC clause checker, discrepancy resolution dan deadline presentasi bank belum tersedia sebagai workflow.</small></div>
      </div>
    </Card>}
    <div className="dashboard-grid">
      <Card className="span-2"><PanelHeading title="Proyek berjalan" description="Ringkasan proyek aktif dalam portofolio." action={<Link className="inline-link" to="/projects">Lihat proyek <ArrowRight size={14} /></Link>} />
        {projects.loading ? <Loading /> : projects.error ? <ErrorState message={projects.error} retry={projects.refresh} /> : projects.data && Array.isArray(projects.data.projects) ? <DataTable rows={visibleProjects.slice(0, 6)} columns={[
          { key: 'name', label: 'Nama proyek', render: r => <div className="primary-cell"><strong>{r.name}</strong><small>{shortId(r.id)}</small></div> },
          { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> },
          { key: 'target_quantity', label: 'Target volume', render: r => `${r.target_quantity !== null && r.target_quantity !== undefined ? number(r.target_quantity) : '—'} ${r.settlement_unit || 'MT'}` },
          { key: 'created_at', label: 'Dibuat', render: r => dateTime(r.created_at) },
        ]} emptyTitle="Belum ada proyek" emptyText="Project source terverifikasi mengembalikan nol record." /> : <EmptyState title="Daftar proyek belum terverifikasi" desc="Payload Project belum tersedia atau tidak sesuai kontrak API." />}
      </Card>
      <Card><PanelHeading title="Aktivitas terakhir" description="Checkpoint perjalanan truk." />
        {events.loading ? <Loading /> : events.error ? <ErrorState message={events.error} retry={events.refresh} /> : events.data && Array.isArray(events.data.trackingEvents) ? <div className="activity-list">{events.data.trackingEvents.slice(0, 6).map((event, i) => <div className="activity-item" key={event.id || i}><div className="activity-icon"><MapPin size={16} /></div><div className="activity-copy"><strong>{event.event_type || 'Checkpoint'}</strong><span>{event.description || 'Pembaruan perjalanan'}</span><small>{dateTime(event.server_timestamp)}</small></div></div>)}{events.data.trackingEvents.length===0 && <EmptyState title="Belum ada checkpoint" desc="Tracking source terverifikasi mengembalikan nol event." />}</div> : <div className="inline-warning">Tracking event payload belum terverifikasi.</div>}
      </Card>
      <Card><PanelHeading title="Kesiapan sistem" description="Status service tidak dinyatakan connected/healthy tanpa health-check runtime yang terverifikasi." />
        <div className="service-list"><div><span>Database production</span><StatusPill value="unverified" /></div><div><span>Neon Auth</span><StatusPill value="unverified" /></div><div><span>PKE API</span><StatusPill value="unverified" /></div><div><span>Email / SMS</span><StatusPill value="not_configured" /></div></div>
        <p className="source-note">Database, Auth dan API perlu health check yang live. Status konfigurasi Email/SMS belum dikonfirmasi oleh runtime pada dashboard ini.</p>
      </Card>
      <Card className="span-2"><PanelHeading title="Ringkasan biaya & risiko" description="Angka yang belum tersedia pada API ditampilkan sebagai belum dihitung." />
        <div className="insight-grid"><div><span>Biaya committed</span><strong>{p.committedCost != null ? idr(p.committedCost) : 'Belum dihitung'}</strong></div><div><span>Biaya aktual</span><strong>{p.actualCost != null ? idr(p.actualCost) : 'Belum dihitung'}</strong></div><div><span>Piutang terbuka</span><strong>{p.outstandingReceivables != null ? idr(p.outstandingReceivables) : 'Belum dihitung'}</strong></div><div><span>Blocker compliance</span><strong>{p.criticalComplianceBlockers ?? 'Belum dihitung'}</strong></div></div>
        <div className="data-freshness"><Clock3 size={14} /> Data diperbarui {dateTime(p.dataFreshness)}</div>
      </Card>
    </div>
  </>;
}

function ProjectsPage({ activeUser, onNotice, onSelectProject }: { activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void; onSelectProject: (projectId: string) => void }) {
  const isAdmin = activeUser?.platformAdmin === true;
  const appointment = useLoad<{appointment?:AnyRecord|null;canCreateProject?:boolean}>(() => isAdmin ? Promise.resolve({}) : get('/pm/appointment/me'), [isAdmin,activeUser?.id]);
  const pmPortfolio = useLoad<{projects?:AnyRecord[];portfolioCount?:number}>(() => isAdmin ? Promise.resolve({projects:[]}) : get('/pm/portfolio'), [isAdmin,activeUser?.id]);
  const buyers = useLoad<{buyers?:AnyRecord[]}>(() => isAdmin || appointment.data?.canCreateProject ? get('/pm/buyers') : Promise.resolve({buyers:[]}), [isAdmin,appointment.data?.canCreateProject]);
  const pmCandidates = useLoad<{candidates?:AnyRecord[]}>(() => isAdmin && !manualTrialRequested ? get('/admin/pm-candidates') : Promise.resolve({candidates:[]}), [isAdmin,manualTrialRequested]);
  const users = useLoad<{users?:AnyRecord[]}>(() => isAdmin && manualTrialRequested ? get('/users') : Promise.resolve({users:[]}), [isAdmin,manualTrialRequested]);
  const adminAppointments = useLoad<{appointments?:AnyRecord[]}>(() => isAdmin ? get('/admin/pm-appointments') : Promise.resolve({appointments:[]}), [isAdmin]);
  const projects = useLoad<{projects?:AnyRecord[]}>(() => get('/projects'), [activeUser?.id,isAdmin]);
  const canCreateProject = appointment.data?.canCreateProject === true;
  const [showForm,setShowForm]=useState(false);
  const [form,setForm]=useState({name:'',description:'',buyerId:'',basisType:'buyer_agreement',basisReference:'',basisDate:'',contractReference:'',evidenceUrl:'',commercialTerms:'',settlementUnit:'MT',targetQuantity:'',exportCountryCode:''});
  const [creationKey,setCreationKey]=useState(()=>crypto.randomUUID());
  const [busy,setBusy]=useState(false);
  const [appointUserId,setAppointUserId]=useState('');
  const [appointReason,setAppointReason]=useState('');
  const [appointmentBusy,setAppointmentBusy]=useState(false);
  const [transferPmId,setTransferPmId]=useState<Record<string,string>>({});
  const save=async(e:FormEvent)=>{
    e.preventDefault();if(!canCreateProject)return;setBusy(true);
    try{
      await post('/pm/projects',{...form,targetQuantity:Number(form.targetQuantity),idempotencyKey:creationKey,commercialTerms:form.commercialTerms?{summary:form.commercialTerms}:{}});
      onNotice('success','Project berhasil dibuat dan otomatis masuk portfolio PM.');
      setShowForm(false);setCreationKey(crypto.randomUUID());setForm(v=>({...v,name:'',description:'',basisReference:'',contractReference:'',evidenceUrl:'',commercialTerms:'',targetQuantity:''}));
      projects.refresh();pmPortfolio.refresh();
    }catch(e){onNotice('error',e instanceof Error?e.message:'Project tidak dapat dibuat.');}
    finally{setBusy(false);}
  };
  const appoint=async()=>{
    if(!appointUserId||appointReason.trim().length<5)return;setAppointmentBusy(true);
    try{await post('/admin/pm-appointments',{userId:appointUserId,reason:appointReason});onNotice('success','PM berhasil ditunjuk secara global. PM sekarang dapat membuat Project.');setAppointUserId('');setAppointReason('');adminAppointments.refresh();}
    catch(e){onNotice('error',e instanceof Error?e.message:'Appointment gagal.');}
    finally{setAppointmentBusy(false);}
  };
  const setAppointmentStatus=async(row:AnyRecord,status:string)=>{
    const reason=window.prompt('Alasan '+status+' appointment PM (minimal 5 karakter):');
    if(!reason||reason.trim().length<5)return;
    try{await patch('/admin/pm-appointments/'+row.id,{status,reason});onNotice('success','Appointment PM '+status+'.');adminAppointments.refresh();}
    catch(e){onNotice('error',e instanceof Error?e.message:'Status appointment tidak dapat diubah.');}
  };
  const candidateRows=pmCandidates.data?.candidates||[];
  const availableUsers=(manualTrialRequested?(users.data?.users||[]).filter((u:AnyRecord)=>(u.isActive??u.is_active)===true).map((u:AnyRecord)=>({...u,id:u.id})):candidateRows.filter((u:AnyRecord)=>u.candidate_state==='ready_for_appointment').map((u:AnyRecord)=>({...u,id:u.user_id}))).filter((u:AnyRecord)=>!(adminAppointments.data?.appointments||[]).some((a:AnyRecord)=>a.user_id===u.id&&a.status==='active'));
  const activeAppointedPms=(adminAppointments.data?.appointments||[]).filter((a:AnyRecord)=>a.status==='active'&&a.is_active!==false);
  const transferPm=async(project:AnyRecord)=>{const target=transferPmId[project.id];if(!target)return;const reason=window.prompt((project.pm_user_id?'Alasan handover PM Project ':'Alasan appointment PM Project ')+project.name+' (minimal 5 karakter):');if(!reason||reason.trim().length<5)return;try{if(project.pm_user_id)await post('/admin/projects/'+project.id+'/pm-transfer',{userId:target,reason});else await post('/admin/projects/'+project.id+'/pm-appointment',{userId:target,reason});onNotice('success',project.pm_user_id?'PM Project berhasil ditransfer; history appointment dipertahankan.':'PM berhasil ditunjuk untuk Project legacy.');projects.refresh();adminAppointments.refresh();}catch(e){onNotice('error',e instanceof Error?e.message:'PM assignment gagal.');}};
  const portfolioRows=isAdmin?projects.data?.projects||[]:pmPortfolio.data?.projects||[];
  return <>
    <PageTitle eyebrow="PROJECT PORTFOLIO" title={isAdmin?"PM Governance & Project Portfolio":"Portfolio Project PM"} subtitle={isAdmin?"Platform Admin menunjuk PM terlebih dahulu. Project dibuat oleh PM dari kesepakatan Buyer atau kontrak.":"Semua Project yang menjadi tanggung jawab Anda; buat Project langsung dari basis komersial Buyer."} actions={canCreateProject?<ActionButton onClick={()=>setShowForm(v=>!v)}><Plus size={16}/> Buat Project</ActionButton>:undefined}/>
    {!isAdmin&&appointment.loading&&<Card><Loading/></Card>}
    {!isAdmin&&!appointment.loading&&!canCreateProject&&<Card><UXEmpty title="Appointment PM belum aktif" description="Project creation hanya tersedia setelah Platform Admin menunjuk Anda sebagai PM aktif. Hubungi Admin untuk appointment global."/></Card>}
    {showForm&&canCreateProject&&<Card className="form-panel"><PanelHeading title="Project baru dari Buyer agreement/contract" description="Project akan dibuat bersama Contract Program, PM ownership, role assignment, dan commercial-basis record dalam satu transaksi." action={<button className="icon-button" onClick={()=>setShowForm(false)}><X size={18}/></button>}/>
      <form className="form-grid" onSubmit={save}>
        <FormField label="Nama Project"><input value={form.name} onChange={e=>setForm(v=>({...v,name:e.target.value}))} required minLength={2} placeholder="PKE Buyer / Shipment cycle"/></FormField>
        <FormField label="Target quantity"><input type="number" min="0.01" step="0.01" value={form.targetQuantity} onChange={e=>setForm(v=>({...v,targetQuantity:e.target.value}))} required/></FormField>
        <FormField label="Settlement unit"><select value={form.settlementUnit} onChange={e=>setForm(v=>({...v,settlementUnit:e.target.value}))}><option>MT</option><option>Ton</option><option>Shipment</option><option>Tranche</option></select></FormField>
        {<FormField label="Buyer"><select value={form.buyerId} onChange={e=>setForm(v=>({...v,buyerId:e.target.value}))} required><option value="">Pilih Buyer…</option>{(buyers.data?.buyers||[]).map((b:AnyRecord)=><option key={b.id} value={b.id}>{b.name}{b.code?' · '+b.code:''}</option>)}</select></FormField>}
        {<FormField label="Basis komersial"><select value={form.basisType} onChange={e=>setForm(v=>({...v,basisType:e.target.value,contractReference:''}))}><option value="buyer_agreement">Kesepakatan Buyer</option><option value="executed_contract">Kontrak telah ditandatangani</option></select></FormField>}
        {<FormField label="Referensi kesepakatan / kontrak"><input value={form.basisReference} onChange={e=>setForm(v=>({...v,basisReference:e.target.value}))} required placeholder="Nomor, nama, atau referensi kesepakatan"/></FormField>}
        {form.basisType==='executed_contract'&&<FormField label="Nomor kontrak"><input value={form.contractReference} onChange={e=>setForm(v=>({...v,contractReference:e.target.value}))} required/></FormField>}
        {<FormField label="Tanggal basis komersial"><input type="date" value={form.basisDate} onChange={e=>setForm(v=>({...v,basisDate:e.target.value}))}/></FormField>}
        {<FormField label="Evidence URL (HTTPS)"><input type="url" value={form.evidenceUrl} onChange={e=>setForm(v=>({...v,evidenceUrl:e.target.value}))} placeholder="Link dokumen kontrak / kesepakatan"/></FormField>}
        <FormField label="Export country (ISO code)"><input maxLength={2} value={form.exportCountryCode} onChange={e=>setForm(v=>({...v,exportCountryCode:e.target.value.toUpperCase()}))} placeholder="CN"/></FormField>
        <FormField label="Deskripsi / commercial terms" wide><textarea rows={3} value={form.commercialTerms} onChange={e=>setForm(v=>({...v,commercialTerms:e.target.value}))} placeholder="Spesifikasi, harga/terms, tujuan, jadwal, catatan negosiasi…"/></FormField>
        <div className="form-actions"><ActionButton variant="secondary" onClick={()=>setShowForm(false)}>Batal</ActionButton><button className="primary-button" disabled={busy||(!isAdmin&&(!form.buyerId||!form.basisReference.trim()))}>{busy?'Menyimpan…':'Simpan Project'}</button></div>
      </form>
    </Card>}
    {isAdmin&&<Card><PanelHeading title="Global PM Appointment" description="Appoint PM before any Project exists. Appointment is user-level, independent of Project membership."/>
      {adminAppointments.loading||pmCandidates.loading||users.loading?<Loading/>:adminAppointments.error||pmCandidates.error||users.error?<ErrorState message={adminAppointments.error||pmCandidates.error||users.error} retry={()=>{adminAppointments.refresh();pmCandidates.refresh();users.refresh();}}/>:<>
        <p className="muted">Akun dibuat satu kali melalui Administration → Role & Permission → Pembuatan akun oleh Admin. Semua pengguna aktif dan terhubung dapat dipertimbangkan untuk Global PM Appointment; role operasional diberikan per Project setelah PM masuk.</p>
        <div className="form-grid">
          <FormField label={manualTrialRequested ? "Persona PM simulasi" : "User aktif, linked, dan ber-role PM"}><select value={appointUserId} onChange={e=>setAppointUserId(e.target.value)}><option value="">Pilih calon PM…</option>{availableUsers.map((u:AnyRecord)=><option key={u.id} value={u.id}>{u.name||u.email} · {u.email}</option>)}</select></FormField>
          <FormField label="Reason"><input value={appointReason} onChange={e=>setAppointReason(e.target.value)} placeholder="Dasar penunjukan PM"/></FormField>
          <div className="form-actions"><button className="primary-button" disabled={appointmentBusy||!appointUserId||appointReason.trim().length<5} onClick={appoint}>{appointmentBusy?'Menyimpan…':'Appoint PM'}</button></div>
        </div>
        <DataTable rows={adminAppointments.data?.appointments||[]} columns={[
          {key:'name',label:'PM',render:r=><div className="primary-cell"><strong>{r.name||r.email}</strong><small>{r.email}</small></div>},
          {key:'status',label:'Appointment',render:r=><StatusPill value={r.status}/>},
          {key:'owned_project_count',label:'Project owned',render:r=>number(r.owned_project_count,0)},
          {key:'appointed_at',label:'Appointed',render:r=>dateTime(r.appointed_at)},
          {key:'actions',label:'Governance',render:r=>r.status==='active'?<div className="inline-actions"><button className="secondary-button" onClick={()=>setAppointmentStatus(r,'suspended')}>Suspend</button><button className="secondary-button" onClick={()=>setAppointmentStatus(r,'revoked')}>Revoke</button></div>:<button className="secondary-button" onClick={()=>setAppointmentStatus(r,'active')}>Reactivate</button>}
        ]}/>
      </>}
    </Card>}
    {!isAdmin&&<Card><PanelHeading title="Portfolio overview" description="Project portfolio is sourced from PM ownership records, not inferred from membership." action={<button className="icon-button" onClick={()=>pmPortfolio.refresh()}><RefreshCw size={16}/></button>}/>
      {pmPortfolio.loading?<Loading/>:pmPortfolio.error?<ErrorState message={pmPortfolio.error} retry={pmPortfolio.refresh}/>:<div className="ux-metric-grid"><UXMetric label="Project portfolio" value={pmPortfolio.data?.portfolioCount??0} detail="Owned projects" state="available"/><UXMetric label="Active Projects" value={(portfolioRows||[]).filter((p:AnyRecord)=>p.project_status==='active'||p.status==='active').length} detail="Status active" state="available"/><UXMetric label="Total target" value={(portfolioRows||[]).reduce((sum:number,p:AnyRecord)=>sum+Number(p.target_quantity||0),0).toLocaleString('id-ID')} detail="Quantity target" state="available"/></div>}
    </Card>}
    <Card><PanelHeading title={isAdmin?"Daftar Project":"Project workspace"} description={isAdmin?"Project list untuk governance. PM ownership ditampilkan bila tersedia.":"Project Anda; pilih Project untuk masuk workspace operasional."} action={<button className="icon-button" onClick={()=>projects.refresh()} title="Refresh"><RefreshCw size={16}/></button>}/>
      {projects.loading?<Loading/>:projects.error?<ErrorState message={projects.error} retry={projects.refresh}/>:<DataTable rows={portfolioRows} columns={[
        {key:'name',label:'Project',render:r=><div className="primary-cell"><strong>{r.project_name||r.name}</strong><small>{shortId(r.project_id||r.id)}</small></div>},
        {key:'buyer_name',label:'Buyer',render:r=>r.buyer_name||'—'},
        {key:'pm_name',label:'Responsible PM',render:r=>r.pm_name||r.pm_email||'Belum ditetapkan'},
        {key:'status',label:'Status',render:r=><StatusPill value={r.project_status||r.status}/>},
        {key:'target_quantity',label:'Target',render:r=>number(r.target_quantity)+' '+(r.settlement_unit||'MT')},
        {key:'basis_reference',label:'Basis',render:r=>r.basis_reference||'—'},
        {key:'created_at',label:'Dibuat',render:r=>dateTime(r.created_at)},
        {key:'workspace',label:'Workspace',render:r=><button className="secondary-button" onClick={()=>onSelectProject(r.project_id||r.id)}>Buka Project</button>},
        ...(isAdmin?[{key:'pm-transfer',label:'Handover PM',render:(r:AnyRecord)=><div className="inline-actions"><select value={transferPmId[r.id]||''} onChange={e=>setTransferPmId(v=>({...v,[r.id]:e.target.value}))}><option value="">PM baru…</option>{activeAppointedPms.filter((a:AnyRecord)=>a.user_id!==r.pm_user_id).map((a:AnyRecord)=><option key={a.user_id} value={a.user_id}>{a.name||a.email}</option>)}</select><button className="secondary-button" disabled={!transferPmId[r.id]} onClick={()=>transferPm(r)}>{r.pm_user_id?'Transfer':'Appoint'}</button></div>}]:[])
      ]}/>}
    </Card>
  </>;
}

function PksSitesPage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const data = useLoad<{ participations?: AnyRecord[]; canManage?: boolean }>(
    () => projectId ? get(`/projects/${projectId}/pks-sites`) : Promise.resolve({ participations: [], canManage: false }),
    [projectId],
  );
  const candidates = useLoad<{ candidates?: AnyRecord[]; canManage?: boolean; canVerify?: boolean }>(
    () => projectId ? get(`/projects/${projectId}/pks-candidates`) : Promise.resolve({ candidates: [], canManage: false, canVerify: false }),
    [projectId],
  );
  const facilityCatalog = useLoad<{ facilities?: AnyRecord[] }>(
    () => projectId ? get(`/projects/${projectId}/pks-sites/catalog`) : Promise.resolve({ facilities: [] }),
    [projectId],
  );
  const productRequirements = useLoad<{ requirements?: AnyRecord[]; products?: AnyRecord[]; canManage?: boolean; canCreate?: boolean; canUpdate?: boolean; canApprove?: boolean }>(
    () => projectId ? get(`/projects/${projectId}/product-requirements`) : Promise.resolve({ requirements: [], products: [], canManage: false, canCreate: false, canUpdate: false, canApprove: false }),
    [projectId],
  );
  const [editingId, setEditingId] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedFacilityId, setSelectedFacilityId] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [form, setForm] = useState({
    projectFacilityLabel: '', projectLocationNotes: '',
    operationalContactName: '', operationalContactEmail: '', operationalContactPhone: '',
    contractedCapacityMtMonth: '', allocatedCapacityMtMonth: '',
    deliveryStart: '07:00', deliveryEnd: '17:00', deliveryDays: 'Monday, Tuesday, Wednesday, Thursday, Friday',
    projectTerms: '', notes: '', status: 'proposed',
  });
  const [candidateEditingId, setCandidateEditingId] = useState('');
  const [candidateFormOpen, setCandidateFormOpen] = useState(false);
  const [candidateBusy, setCandidateBusy] = useState(false);
  const [candidateForm, setCandidateForm] = useState({
    candidateType: 'organization', candidateName: '', candidateCategory: '',
    locationText: '', sourceName: '', sourceUrl: '', sourceReference: '',
    notes: '', verificationStatus: 'unverified',
  });
  const [requirementEditingId, setRequirementEditingId] = useState('');
  const [requirementFormOpen, setRequirementFormOpen] = useState(false);
  const [requirementBusy, setRequirementBusy] = useState(false);
  const [requirementForm, setRequirementForm] = useState({
    productId: '', requirementCode: '', specificationLabel: '',
    measurementBasis: 'qualitative_identity; buyer_numeric_limits_not_set',
    legalDefinition: '', tariffPositions: '', physicalForm: '', colour: '',
    numericLimitsNote: '', identityTestMethod: '', notes: '',
    sourceReference: '', approvalStatus: 'draft',
  });
  const canManage = data.data?.canManage === true;
  const canManageCandidates = candidates.data?.canManage === true;
  const canVerifyCandidates = candidates.data?.canVerify === true;
  const canCreateProducts = productRequirements.data?.canCreate === true;
  const canUpdateProducts = productRequirements.data?.canUpdate === true;
  const canApproveProducts = productRequirements.data?.canApprove === true;
  const linkExistingFacility = async (e: FormEvent) => {
    e.preventDefault();
    if (!projectId || !canManage || !selectedFacilityId) return;
    setLinkBusy(true);
    try {
      await post(`/projects/${projectId}/pks-sites`, { pksSiteId: selectedFacilityId, status: 'proposed' });
      onNotice('success', 'Fasilitas master berhasil ditautkan ke Project sebagai partisipasi usulan. Identitas global tidak diubah.');
      setSelectedFacilityId('');
      data.refresh();
      facilityCatalog.refresh();
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Fasilitas tidak dapat ditautkan ke Project.');
    } finally {
      setLinkBusy(false);
    }
  };
  const startEdit = (row: AnyRecord) => {
    const window = row.delivery_window || {};
    setEditingId(String(row.id));
    setForm({
      projectFacilityLabel: row.project_facility_label || '',
      projectLocationNotes: row.project_location_notes || '',
      operationalContactName: row.operational_contact_name || '',
      operationalContactEmail: row.operational_contact_email || '',
      operationalContactPhone: row.operational_contact_phone || '',
      contractedCapacityMtMonth: row.contracted_capacity_mt_month == null ? '' : String(row.contracted_capacity_mt_month),
      allocatedCapacityMtMonth: row.allocated_capacity_mt_month == null ? '' : String(row.allocated_capacity_mt_month),
      deliveryStart: window.start_local || '07:00',
      deliveryEnd: window.end_local || '17:00',
      deliveryDays: Array.isArray(window.days) ? window.days.join(', ') : 'Monday, Tuesday, Wednesday, Thursday, Friday',
      projectTerms: row.project_terms || '',
      notes: row.notes || '',
      status: row.status || 'proposed',
    });
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManage || !editingId) return;
    setBusy(true);
    try {
      await patch(`/projects/${projectId}/pks-sites/${editingId}`, {
        projectFacilityLabel: form.projectFacilityLabel || null,
        projectLocationNotes: form.projectLocationNotes || null,
        operationalContactName: form.operationalContactName || null,
        operationalContactEmail: form.operationalContactEmail || null,
        operationalContactPhone: form.operationalContactPhone || null,
        contractedCapacityMtMonth: form.contractedCapacityMtMonth === '' ? null : Number(form.contractedCapacityMtMonth),
        allocatedCapacityMtMonth: form.allocatedCapacityMtMonth === '' ? null : Number(form.allocatedCapacityMtMonth),
        deliveryWindow: {
          days: form.deliveryDays.split(',').map(day => day.trim()).filter(Boolean),
          start_local: form.deliveryStart,
          end_local: form.deliveryEnd,
          timezone: 'Asia/Makassar',
        },
        projectTerms: form.projectTerms || null,
        notes: form.notes || null,
        status: form.status,
      });
      onNotice('success', 'Data operasional PKS pada Project berhasil diperbarui.');
      setEditingId('');
      data.refresh();
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Perubahan data PKS tidak dapat disimpan.');
    } finally {
      setBusy(false);
    }
  };
  const startCandidateEdit = (row: AnyRecord) => {
    setCandidateEditingId(String(row.id));
    setCandidateFormOpen(true);
    setCandidateForm({
      candidateType: row.candidate_type || 'organization',
      candidateName: row.candidate_name || '',
      candidateCategory: row.candidate_category || '',
      locationText: row.location_text || '',
      sourceName: row.source_name || '',
      sourceUrl: row.source_url || '',
      sourceReference: row.source_reference || '',
      notes: row.notes || '',
      verificationStatus: row.verification_status || 'unverified',
    });
  };
  const resetCandidateForm = () => {
    setCandidateEditingId('');
    setCandidateFormOpen(false);
    setCandidateForm({
      candidateType: 'organization', candidateName: '', candidateCategory: '',
      locationText: '', sourceName: '', sourceUrl: '', sourceReference: '',
      notes: '', verificationStatus: 'unverified',
    });
  };
  const saveCandidate = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageCandidates) return;
    setCandidateBusy(true);
    const body: AnyRecord = {
      candidateType: candidateForm.candidateType,
      candidateName: candidateForm.candidateName,
      candidateCategory: candidateForm.candidateCategory || null,
      locationText: candidateForm.locationText || null,
      notes: candidateForm.notes || null,
    };
    try {
      if (candidateEditingId) {
        if (canVerifyCandidates) body.verificationStatus = candidateForm.verificationStatus;
        await patch(`/projects/${projectId}/pks-candidates/${candidateEditingId}`, body);
      } else {
        await post(`/projects/${projectId}/pks-candidates`, {
          ...body,
          sourceName: candidateForm.sourceName,
          sourceUrl: candidateForm.sourceUrl || null,
          sourceReference: candidateForm.sourceReference,
          sourceType: candidateForm.sourceUrl ? 'public_candidate' : 'manual',
          sourceSnapshot: {},
        });
      }
      onNotice('success', candidateEditingId ? 'Kandidat berhasil diperbarui.' : 'Kandidat baru berhasil ditambahkan dan berstatus belum terverifikasi.');
      resetCandidateForm();
      candidates.refresh();
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Data kandidat tidak dapat disimpan.');
    } finally {
      setCandidateBusy(false);
    }
  };
  const startRequirementEdit = (row: AnyRecord) => { if (!canUpdateProducts) return;
    const spec = row.specification_data || {};
    const methods = row.test_methods || {};
    setRequirementEditingId(String(row.id));
    setRequirementFormOpen(true);
    setRequirementForm({
      productId: String(row.product_id),
      requirementCode: row.requirement_code || '',
      specificationLabel: row.specification_label || '',
      measurementBasis: row.measurement_basis || 'as_received',
      legalDefinition: spec.legal_definition || '',
      tariffPositions: Array.isArray(spec.tariff_positions) ? spec.tariff_positions.join(', ') : '',
      physicalForm: spec.physical_form_at_25c || '',
      colour: spec.colour_description || '',
      numericLimitsNote: spec.numeric_limits_note || '',
      identityTestMethod: methods.identity || '',
      notes: row.notes || '',
      sourceReference: row.source_reference || '',
      approvalStatus: row.approval_status || 'draft',
    });
  };
  const resetRequirementForm = () => {
    setRequirementEditingId('');
    setRequirementFormOpen(false);
    setRequirementForm({
      productId: '', requirementCode: '', specificationLabel: '',
      measurementBasis: 'qualitative_identity; buyer_numeric_limits_not_set',
      legalDefinition: '', tariffPositions: '', physicalForm: '', colour: '',
      numericLimitsNote: '', identityTestMethod: '', notes: '',
      sourceReference: '', approvalStatus: 'draft',
    });
  };
  const saveProductRequirement = async (e: FormEvent) => {
    e.preventDefault();
    if (!(requirementEditingId ? canUpdateProducts : canCreateProducts)) return;
    setRequirementBusy(true);
    const specificationData = {
      legal_definition: requirementForm.legalDefinition || null,
      tariff_positions: requirementForm.tariffPositions.split(',').map(v => v.trim()).filter(Boolean),
      physical_form_at_25c: requirementForm.physicalForm || null,
      colour_description: requirementForm.colour || null,
      numeric_limits: null,
      numeric_limits_note: requirementForm.numericLimitsNote || 'Buyer/contract COA thresholds are not set.',
    };
    const testMethods = { identity: requirementForm.identityTestMethod || null };
    try {
      if (requirementEditingId) {
        const body: AnyRecord = {
          specificationLabel: requirementForm.specificationLabel,
          measurementBasis: requirementForm.measurementBasis,
          specificationData,
          testMethods,
          notes: requirementForm.notes || null,
        };
        if (canApproveProducts) body.approvalStatus = requirementForm.approvalStatus;
        await patch(`/projects/${projectId}/product-requirements/${requirementEditingId}`, body);
      } else {
        await post(`/projects/${projectId}/product-requirements`, {
          productId: requirementForm.productId,
          requirementCode: requirementForm.requirementCode,
          specificationLabel: requirementForm.specificationLabel,
          measurementBasis: requirementForm.measurementBasis,
          specificationData,
          testMethods,
          sourceType: 'manual',
          sourceReference: requirementForm.sourceReference,
          sourceSnapshot: {},
          notes: requirementForm.notes || null,
        });
      }
      onNotice('success', requirementEditingId ? 'Draft persyaratan produk berhasil diperbarui.' : 'Draft persyaratan produk berhasil ditambahkan.');
      resetRequirementForm();
      productRequirements.refresh();
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Draft persyaratan produk tidak dapat disimpan.');
    } finally {
      setRequirementBusy(false);
    }
  };
  return <>
    <PageTitle eyebrow="P2-A · P15 SUPPLY MASTER" title="PKS & Supplier Project" subtitle="Kelola partisipasi operasional, kandidat perusahaan/fasilitas, dan kapasitas Project. Identitas legal/fasilitas global tetap melalui verifikasi terpisah." />
    {!projectId ? <Card><EmptyState title="Pilih Project terlebih dahulu" desc="Pilih Project pada pemilih di bagian atas untuk melihat dan mengubah data PKS yang terkait." /></Card> : <>
      <Card><PanelHeading title="Batas data dan verifikasi" description="Kapasitas kontraktual bukan stok tersedia. Data seed/mock bukan penawaran pemasok. Kandidat publik bukan counterparty atau fasilitas yang telah diverifikasi." />
        <div className="insight-grid"><div><span>Hak akses</span><strong>{canManage ? 'Admin / PM · dapat mengedit' : 'Baca saja'}</strong></div><div><span>Identitas global</span><strong>Perlu verifikasi terpisah</strong></div><div><span>Audit</span><strong>Perubahan tercatat</strong></div><div><span>Kandidat publik</span><strong>Belum terverifikasi</strong></div></div>
      </Card>
      {editingId && canManage && <Card className="form-panel"><PanelHeading title="Edit partisipasi fasilitas" description="Perubahan berlaku pada Project terpilih. Alias dan catatan lokasi bersifat khusus Project; identitas legal/fasilitas global tidak diubah." action={<button className="icon-button" onClick={() => setEditingId('')}><X size={18} /></button>} />
        <form className="form-grid" onSubmit={save}>
          <FormField label="Nama tampilan fasilitas pada Project"><input value={form.projectFacilityLabel} onChange={e => setForm(v => ({ ...v, projectFacilityLabel: e.target.value }))} maxLength={200} /></FormField>
          <FormField label="Catatan lokasi Project"><input value={form.projectLocationNotes} onChange={e => setForm(v => ({ ...v, projectLocationNotes: e.target.value }))} maxLength={500} /></FormField>
          <FormField label="Nama kontak operasional"><input value={form.operationalContactName} onChange={e => setForm(v => ({ ...v, operationalContactName: e.target.value }))} maxLength={160} /></FormField>
          <FormField label="Email kontak"><input type="email" value={form.operationalContactEmail} onChange={e => setForm(v => ({ ...v, operationalContactEmail: e.target.value }))} maxLength={254} /></FormField>
          <FormField label="Telepon kontak"><input value={form.operationalContactPhone} onChange={e => setForm(v => ({ ...v, operationalContactPhone: e.target.value }))} maxLength={50} /></FormField>
          <FormField label="Kapasitas kontraktual (MT/bulan)"><input type="number" min="0" step="0.01" value={form.contractedCapacityMtMonth} onChange={e => setForm(v => ({ ...v, contractedCapacityMtMonth: e.target.value }))} /></FormField>
          <FormField label="Kapasitas dialokasikan (MT/bulan)"><input type="number" min="0" step="0.01" value={form.allocatedCapacityMtMonth} onChange={e => setForm(v => ({ ...v, allocatedCapacityMtMonth: e.target.value }))} /></FormField>
          <FormField label="Status partisipasi"><select value={form.status} onChange={e => setForm(v => ({ ...v, status: e.target.value }))}><option value="proposed">Proposed</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="closed">Closed</option></select></FormField>
          <FormField label="Jam mulai pengiriman"><input type="time" value={form.deliveryStart} onChange={e => setForm(v => ({ ...v, deliveryStart: e.target.value }))} /></FormField>
          <FormField label="Jam akhir pengiriman"><input type="time" value={form.deliveryEnd} onChange={e => setForm(v => ({ ...v, deliveryEnd: e.target.value }))} /></FormField>
          <FormField label="Hari pengiriman (pisahkan koma)" wide><input value={form.deliveryDays} onChange={e => setForm(v => ({ ...v, deliveryDays: e.target.value }))} placeholder="Monday, Tuesday, Wednesday" /></FormField>
          <FormField label="Ketentuan Project" wide><textarea rows={2} value={form.projectTerms} onChange={e => setForm(v => ({ ...v, projectTerms: e.target.value }))} /></FormField>
          <FormField label="Catatan" wide><textarea rows={3} value={form.notes} onChange={e => setForm(v => ({ ...v, notes: e.target.value }))} /></FormField>
          <div className="form-actions"><ActionButton variant="secondary" onClick={() => setEditingId('')}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button></div>
        </form>
      </Card>}
      <Card><PanelHeading title="Direktori master PKS / KCP" description="Pilih fasilitas yang sudah terdaftar pada master global untuk ditautkan ke Project. Pembuatan atau perubahan identitas global tetap melalui proses perubahan master dan verifikasi terpisah." action={<button className="icon-button" onClick={() => { facilityCatalog.refresh(); data.refresh(); }} title="Refresh direktori"><RefreshCw size={16} /></button>} />
        {facilityCatalog.loading ? <Loading /> : facilityCatalog.error ? <ErrorState message={facilityCatalog.error} retry={facilityCatalog.refresh} /> : <>
          <DataTable rows={facilityCatalog.data?.facilities || []} columns={[
            { key: 'name', label: 'Nama fasilitas', render: r => <div className="primary-cell"><strong>{r.name}</strong><small>{r.code || shortId(r.id)} · {String(r.facility_type || '').replaceAll('_', ' ')}</small></div> },
            { key: 'location', label: 'Lokasi', render: r => [r.city, r.province, r.country_code].filter(Boolean).join(', ') || 'Belum tersedia' },
            { key: 'status', label: 'Operasional', render: r => <StatusPill value={r.operating_status || 'unknown'} /> },
            { key: 'verification', label: 'Verifikasi', render: r => <StatusPill value={r.verification_status || 'unverified'} /> },
            { key: 'source', label: 'Sumber', render: r => r.source_reference || 'Belum dicantumkan' },
          ]} emptyTitle="Belum ada fasilitas master yang dapat ditautkan" emptyText="Direktori global tidak memiliki fasilitas aktif yang belum terhubung. Data kandidat tidak otomatis menjadi fasilitas master." />
          {canManage && (facilityCatalog.data?.facilities || []).length > 0 && <form className="form-grid" onSubmit={linkExistingFacility}>
            <FormField label="Tautkan fasilitas master ke Project" wide><select required value={selectedFacilityId} onChange={e => setSelectedFacilityId(e.target.value)}><option value="">Pilih PKS / KCP</option>{(facilityCatalog.data?.facilities || []).map(f => <option key={f.id} value={f.id}>{f.name} · {f.code || shortId(f.id)} · {String(f.facility_type || '').replaceAll('_', ' ')}</option>)}</select></FormField>
            <div className="form-actions"><button className="primary-button" disabled={linkBusy || !selectedFacilityId}>{linkBusy ? 'Menautkan…' : 'Tautkan sebagai usulan'}</button></div>
          </form>}
        </>}
      </Card>
      <Card><PanelHeading title="Daftar fasilitas pada Project" description="PKS (palm oil mill) dan KCP (kernel crushing plant) ditampilkan sebagai jenis fasilitas yang berbeda. Alias dan catatan lokasi dapat direvisi oleh Admin/PM tanpa mengubah identitas global." action={<button className="icon-button" onClick={() => data.refresh()} title="Refresh"><RefreshCw size={16} /></button>} />
        {data.loading ? <Loading /> : data.error ? <ErrorState message={data.error} retry={data.refresh} /> : <DataTable rows={data.data?.participations || []} columns={[
          { key: 'facility_name', label: 'Fasilitas', render: r => <div className="primary-cell"><strong>{r.project_facility_label || r.facility_name}</strong><small>{r.facility_name} · {r.facility_code || shortId(r.pks_site_id)} · {String(r.facility_type || '').replaceAll('_', ' ')}</small></div> },
          { key: 'supplier_name', label: 'Supplier / operator', render: r => r.supplier_name || (r.vendor_id ? shortId(r.vendor_id) : 'Belum ditautkan') },
          { key: 'capacity', label: 'Kapasitas kontraktual / alokasi', render: r => `${number(r.contracted_capacity_mt_month)} / ${number(r.allocated_capacity_mt_month)} MT/bulan` },
          { key: 'status', label: 'Status partisipasi', render: r => <StatusPill value={r.status} /> },
          { key: 'verification', label: 'Verifikasi fasilitas', render: r => <StatusPill value={r.facility_verification_status} /> },
          { key: 'source', label: 'Sumber', render: r => r.is_seed_data ? <span className="status-pill pill-amber">SEED / MOCK</span> : <StatusPill value={r.source_type} /> },
          { key: 'updated_at', label: 'Diperbarui', render: r => dateTime(r.updated_at) },
          { key: 'actions', label: 'Aksi', render: r => canManage ? <ActionButton variant="secondary" onClick={() => startEdit(r)}><Edit size={14} /> Edit</ActionButton> : 'Baca saja' },
        ]} emptyTitle="Belum ada partisipasi fasilitas" emptyText="Belum ada fasilitas yang ditautkan ke Project ini." />}
      </Card>
      <Card><PanelHeading title="Register kandidat supplier & fasilitas" description="Data dari direktori publik disimpan sebagai kandidat saja. PM dapat memperbaiki nama kerja, kategori, lokasi dan catatan; hanya Admin yang dapat mengubah keputusan verifikasi." action={canManageCandidates ? <ActionButton onClick={() => { setCandidateEditingId(''); setCandidateFormOpen(true); }}>Tambah kandidat</ActionButton> : undefined} />
        {candidateFormOpen && canManageCandidates && <form className="form-grid" onSubmit={saveCandidate}>
          <FormField label="Jenis kandidat"><select value={candidateForm.candidateType} disabled={!!candidateEditingId} onChange={e => setCandidateForm(v => ({ ...v, candidateType: e.target.value }))}><option value="organization">Perusahaan / organisasi</option><option value="facility">Fasilitas</option></select></FormField>
          <FormField label="Nama kandidat"><input required minLength={2} maxLength={240} value={candidateForm.candidateName} onChange={e => setCandidateForm(v => ({ ...v, candidateName: e.target.value }))} /></FormField>
          <FormField label="Kategori / tipe"><input value={candidateForm.candidateCategory} onChange={e => setCandidateForm(v => ({ ...v, candidateCategory: e.target.value }))} maxLength={160} /></FormField>
          <FormField label="Lokasi dari sumber"><input value={candidateForm.locationText} onChange={e => setCandidateForm(v => ({ ...v, locationText: e.target.value }))} maxLength={300} /></FormField>
          {!candidateEditingId && <>
            <FormField label="Nama sumber"><input required value={candidateForm.sourceName} onChange={e => setCandidateForm(v => ({ ...v, sourceName: e.target.value }))} maxLength={180} /></FormField>
            <FormField label="URL sumber"><input type="url" value={candidateForm.sourceUrl} onChange={e => setCandidateForm(v => ({ ...v, sourceUrl: e.target.value }))} placeholder="https://" /></FormField>
            <FormField label="Referensi sumber"><input required value={candidateForm.sourceReference} onChange={e => setCandidateForm(v => ({ ...v, sourceReference: e.target.value }))} maxLength={240} /></FormField>
          </>}
          {canVerifyCandidates && candidateEditingId && <FormField label="Status verifikasi"><select value={candidateForm.verificationStatus} onChange={e => setCandidateForm(v => ({ ...v, verificationStatus: e.target.value }))}><option value="unverified">Unverified</option><option value="submitted">Submitted</option><option value="under_review">Under review</option><option value="verified">Verified</option><option value="rejected">Rejected</option><option value="expired">Expired</option></select></FormField>}
          <FormField label="Catatan kerja" wide><textarea rows={3} value={candidateForm.notes} onChange={e => setCandidateForm(v => ({ ...v, notes: e.target.value }))} /></FormField>
          <div className="form-actions"><ActionButton variant="secondary" onClick={resetCandidateForm}>Batal</ActionButton><button className="primary-button" disabled={candidateBusy}>{candidateBusy ? 'Menyimpan…' : 'Simpan kandidat'}</button></div>
        </form>}
        {candidates.loading ? <Loading /> : candidates.error?.includes('P2A candidate register schema') ? <div className="empty-state"><strong>Register kandidat P2A belum dirilis ke Production</strong><span>Migration kandidat, guard verifikasi, trigger audit, dan kebijakan RLS belum tersedia di database Production. Pendaftaran kandidat dinonaktifkan sampai paket P2A lulus UAT dan disetujui untuk rilis.</span></div> : candidates.error ? <ErrorState message={candidates.error} retry={candidates.refresh} /> : <DataTable rows={candidates.data?.candidates || []} columns={[
          { key: 'candidate_name', label: 'Kandidat', render: r => <div className="primary-cell"><strong>{r.candidate_name}</strong><small>{r.candidate_type} · {r.candidate_category || 'Kategori belum dipastikan'}</small></div> },
          { key: 'location_text', label: 'Lokasi', render: r => r.location_text || 'Belum tersedia' },
          { key: 'source_name', label: 'Sumber', render: r => <div className="primary-cell"><strong>{r.source_name}</strong><small>{r.source_reference}</small></div> },
          { key: 'verification_status', label: 'Verifikasi', render: r => <StatusPill value={r.verification_status} /> },
          { key: 'seed', label: 'Penanda', render: r => r.is_seed_data ? <span className="status-pill pill-amber">SEED / MOCK</span> : r.source_type === 'public_candidate' ? <span className="status-pill pill-blue">PUBLIC CANDIDATE</span> : <StatusPill value={r.source_type} /> },
          { key: 'notes', label: 'Catatan', render: r => r.notes || '—' },
          { key: 'actions', label: 'Aksi', render: r => canManageCandidates ? <ActionButton variant="secondary" onClick={() => startCandidateEdit(r)}><Edit size={14} /> Edit</ActionButton> : 'Baca saja' },
        ]} emptyTitle="Belum ada kandidat" emptyText="Tambahkan kandidat perusahaan atau fasilitas dengan sumber yang dapat ditelusuri." />}
      </Card>
      <Card><PanelHeading title="Master produk & persyaratan Project" description="Katalog produk menjadi referensi; batas kualitas dan COA bersifat spesifik kontrak/buyer. Angka numerik tidak diisi otomatis dari sumber yang tidak menetapkannya." action={canCreateProducts ? <ActionButton onClick={() => { setRequirementEditingId(''); setRequirementFormOpen(true); }}>Tambah draft persyaratan</ActionButton> : undefined} />
        {requirementFormOpen && (requirementEditingId ? canUpdateProducts : canCreateProducts) && <form className="form-grid" onSubmit={saveProductRequirement}>
          {!requirementEditingId && <>
            <FormField label="Produk"><select required value={requirementForm.productId} onChange={e => setRequirementForm(v => ({ ...v, productId: e.target.value }))}><option value="">Pilih produk</option>{(productRequirements.data?.products || []).map(p => <option key={p.id} value={p.id}>{p.product_code} · {p.product_name}</option>)}</select></FormField>
            <FormField label="Kode requirement"><input required maxLength={120} value={requirementForm.requirementCode} onChange={e => setRequirementForm(v => ({ ...v, requirementCode: e.target.value }))} /></FormField>
            <FormField label="Referensi sumber"><input required value={requirementForm.sourceReference} onChange={e => setRequirementForm(v => ({ ...v, sourceReference: e.target.value }))} /></FormField>
          </>}
          <FormField label="Nama draft spesifikasi" wide><input required maxLength={240} value={requirementForm.specificationLabel} onChange={e => setRequirementForm(v => ({ ...v, specificationLabel: e.target.value }))} /></FormField>
          <FormField label="Basis pengukuran" wide><input value={requirementForm.measurementBasis} onChange={e => setRequirementForm(v => ({ ...v, measurementBasis: e.target.value }))} /></FormField>
          <FormField label="Definisi produk" wide><textarea rows={2} value={requirementForm.legalDefinition} onChange={e => setRequirementForm(v => ({ ...v, legalDefinition: e.target.value }))} /></FormField>
          <FormField label="Pos tarif (pisahkan koma)"><input value={requirementForm.tariffPositions} onChange={e => setRequirementForm(v => ({ ...v, tariffPositions: e.target.value }))} /></FormField>
          <FormField label="Bentuk fisik"><input value={requirementForm.physicalForm} onChange={e => setRequirementForm(v => ({ ...v, physicalForm: e.target.value }))} /></FormField>
          <FormField label="Deskripsi warna"><input value={requirementForm.colour} onChange={e => setRequirementForm(v => ({ ...v, colour: e.target.value }))} /></FormField>
          <FormField label="Catatan batas numerik" wide><textarea rows={2} value={requirementForm.numericLimitsNote} onChange={e => setRequirementForm(v => ({ ...v, numericLimitsNote: e.target.value }))} placeholder="Isi setelah buyer contract / COA menetapkan batas" /></FormField>
          <FormField label="Metode identifikasi / pengujian" wide><textarea rows={2} value={requirementForm.identityTestMethod} onChange={e => setRequirementForm(v => ({ ...v, identityTestMethod: e.target.value }))} /></FormField>
          <FormField label="Catatan kerja" wide><textarea rows={2} value={requirementForm.notes} onChange={e => setRequirementForm(v => ({ ...v, notes: e.target.value }))} /></FormField>
          {canApproveProducts && requirementEditingId && <FormField label="Status persetujuan"><select value={requirementForm.approvalStatus} onChange={e => setRequirementForm(v => ({ ...v, approvalStatus: e.target.value }))}><option value="draft">Draft</option><option value="submitted">Submitted</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="superseded">Superseded</option></select></FormField>}
          <div className="form-actions"><ActionButton variant="secondary" onClick={resetRequirementForm}>Batal</ActionButton><button className="primary-button" disabled={requirementBusy}>{requirementBusy ? 'Menyimpan…' : 'Simpan draft'}</button></div>
        </form>}
        {productRequirements.loading ? <Loading /> : productRequirements.error ? <ErrorState message={productRequirements.error} retry={productRequirements.refresh} /> : <DataTable rows={productRequirements.data?.requirements || []} columns={[
          { key: 'product', label: 'Produk', render: r => <div className="primary-cell"><strong>{r.product_code} · {r.product_name}</strong><small>{r.requirement_code} · v{r.version_no}</small></div> },
          { key: 'specification_label', label: 'Draft persyaratan', render: r => <div className="primary-cell"><strong>{r.specification_label}</strong><small>{r.measurement_basis}</small></div> },
          { key: 'approval_status', label: 'Persetujuan', render: r => <StatusPill value={r.approval_status} /> },
          { key: 'limits', label: 'Batas numerik', render: r => r.specification_data?.numeric_limits ? 'Terisi' : 'Belum ditetapkan' },
          { key: 'source', label: 'Sumber', render: r => <div className="primary-cell"><strong>{r.is_seed_data ? 'SEED / MOCK' : r.source_type}</strong><small>{r.source_reference}</small></div> },
          { key: 'actions', label: 'Aksi', render: r => canUpdateProducts ? <ActionButton variant="secondary" onClick={() => startRequirementEdit(r)}><Edit size={14} /> Edit</ActionButton> : 'Baca saja' },
        ]} emptyTitle="Belum ada draft persyaratan produk" emptyText="Tambahkan persyaratan Project berdasarkan buyer contract, COA, atau sumber resmi yang ditelusuri." />}
      </Card>
    </>}
    <MasterDataChangeRequests projectId={projectId} activeUser={activeUser} onNotice={onNotice} />
  </>;
}

function ContractsPage({ activeUser, onNotice }: { activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const canManagePrograms = hasProjectPermission('manage_contract_programs', activeUser);
  const canViewContracts = hasProjectPermission('contract.view', activeUser);
  const programs = useLoad<{ contractPrograms?: AnyRecord[] }>(() => canViewContracts ? get('/contract-programs') : Promise.resolve({}), [canViewContracts]);
  const cycles = useLoad<{ cyclePolicies?: AnyRecord[] }>(() => canViewContracts ? get('/cycle-policies') : Promise.resolve({ cyclePolicies: [] }), [canViewContracts]);
  const [mode, setMode] = useState<'program' | 'cycle'>('program');
  const [showForm, setShowForm] = useState(false); const [busy, setBusy] = useState(false);
  const [program, setProgram] = useState({ name: '', description: '', settlementUnit: 'MT', targetQuantity: '', cadence: 'monthly', generationMode: 'scheduled_draft' });
  const [cycle, setCycle] = useState({ contractProgramId: '', cadence: 'monthly', targetQuantity: '', generationMode: 'scheduled_draft' });
  useEffect(() => { if (!cycle.contractProgramId && programs.data?.contractPrograms?.[0]) setCycle(v => ({ ...v, contractProgramId: programs.data!.contractPrograms![0].id })); }, [programs.data, cycle.contractProgramId]);
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!canManagePrograms) return; setBusy(true);
    try {
      if (mode === 'program') await post('/contract-programs', { ...program, targetQuantity: Number(program.targetQuantity) });
      else await post('/cycle-policies', { ...cycle, targetQuantity: cycle.targetQuantity ? Number(cycle.targetQuantity) : null });
      onNotice('success', mode === 'program' ? 'Program kontrak berhasil dibuat.' : 'Kebijakan siklus berhasil dibuat.');
      setShowForm(false); programs.refresh(); cycles.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Data tidak dapat disimpan.'); }
    finally { setBusy(false); }
  };
  return <>
    <PageTitle eyebrow="COMMERCIAL FOUNDATION" title="Program kontrak" subtitle="Kelola kerangka kontrak buyer dan aturan recurring delivery cycle." actions={canManagePrograms ? <ActionButton onClick={() => setShowForm(v => !v)}><Plus size={16} /> Tambah data</ActionButton> : undefined} />
    <div className="segmented"><button className={mode === 'program' ? 'selected' : ''} onClick={() => setMode('program')}>Program kontrak</button><button className={mode === 'cycle' ? 'selected' : ''} onClick={() => setMode('cycle')}>Kebijakan siklus</button></div>
    {showForm && canManagePrograms && <Card className="form-panel"><PanelHeading title={mode === 'program' ? 'Program kontrak baru' : 'Kebijakan siklus baru'} action={<button className="icon-button" onClick={() => setShowForm(false)}><X size={18} /></button>} />
      <form className="form-grid" onSubmit={save}>
        {mode === 'program' ? <>
          <FormField label="Nama program"><input value={program.name} onChange={e => setProgram(v => ({ ...v, name: e.target.value }))} required placeholder="Framework PKE Buyer" /></FormField>
          <FormField label="Satuan settlement"><select value={program.settlementUnit} onChange={e => setProgram(v => ({ ...v, settlementUnit: e.target.value }))}><option>MT</option><option>Shipment</option><option>Tranche</option></select></FormField>
          <FormField label="Target kuantitas"><input type="number" min="0.01" step="0.01" value={program.targetQuantity} onChange={e => setProgram(v => ({ ...v, targetQuantity: e.target.value }))} required /></FormField>
          <FormField label="Cadence"><select value={program.cadence} onChange={e => setProgram(v => ({ ...v, cadence: e.target.value }))}><option value="monthly">Bulanan</option><option value="weekly">Mingguan</option><option value="quarterly">Triwulanan</option><option value="on_demand">Sesuai kebutuhan</option></select></FormField>
          <FormField label="Mode generasi"><select value={program.generationMode} onChange={e => setProgram(v => ({ ...v, generationMode: e.target.value }))}><option value="scheduled_draft">Scheduled draft</option><option value="admin_manual">Admin manual</option><option value="quantity_triggered_draft">Quantity triggered draft</option></select></FormField>
          <FormField label="Deskripsi" wide><textarea rows={2} value={program.description} onChange={e => setProgram(v => ({ ...v, description: e.target.value }))} /></FormField>
        </> : <>
          <FormField label="Program kontrak"><select value={cycle.contractProgramId} onChange={e => setCycle(v => ({ ...v, contractProgramId: e.target.value }))} required>{(programs.data?.contractPrograms || []).map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></FormField>
          <FormField label="Cadence"><select value={cycle.cadence} onChange={e => setCycle(v => ({ ...v, cadence: e.target.value }))}><option value="monthly">Bulanan</option><option value="weekly">Mingguan</option><option value="quarterly">Triwulanan</option><option value="on_demand">Sesuai kebutuhan</option></select></FormField>
          <FormField label="Target kuantitas"><input type="number" step="0.01" value={cycle.targetQuantity} onChange={e => setCycle(v => ({ ...v, targetQuantity: e.target.value }))} /></FormField>
          <FormField label="Mode generasi"><select value={cycle.generationMode} onChange={e => setCycle(v => ({ ...v, generationMode: e.target.value }))}><option value="scheduled_draft">Scheduled draft</option><option value="admin_manual">Admin manual</option><option value="quantity_triggered_draft">Quantity triggered draft</option></select></FormField>
        </>}
        <div className="form-actions"><ActionButton variant="secondary" onClick={() => setShowForm(false)}>Batal</ActionButton><button className="primary-button" disabled={busy || (mode === 'cycle' && !programs.data?.contractPrograms?.length)}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
      </form>
    </Card>}
    <Card><PanelHeading title={mode === 'program' ? 'Program kontrak terdaftar' : 'Kebijakan siklus'} description={activeUser?.manualTrialMode === true ? "Data simulasi tersimpan sementara pada memori Manual Trial; tidak ditulis ke Neon Production." : "Data tersimpan pada database production."} action={<button className="icon-button" onClick={() => { programs.refresh(); cycles.refresh(); }}><RefreshCw size={16} /></button>} />
      {mode === 'program' ? programs.loading ? <Loading /> : programs.error ? <ErrorState message={programs.error} retry={programs.refresh} /> : <DataTable rows={programs.data?.contractPrograms || []} columns={[
        { key: 'name', label: 'Nama program', render: r => <div className="primary-cell"><strong>{r.name}</strong><small>{shortId(r.id)}</small></div> },
        { key: 'settlement_unit', label: 'Settlement' }, { key: 'target_quantity', label: 'Target', render: r => number(r.target_quantity) },
        { key: 'cadence', label: 'Cadence' }, { key: 'generation_mode', label: 'Mode', render: r => <StatusPill value={r.generation_mode} /> },
      ]} /> : cycles.loading ? <Loading /> : cycles.error ? <ErrorState message={cycles.error} retry={cycles.refresh} /> : <DataTable rows={cycles.data?.cyclePolicies || []} columns={[
        { key: 'contract_program_id', label: 'Program', render: r => <span className="mono">{shortId(r.contract_program_id)}</span> }, { key: 'cadence', label: 'Cadence' },
        { key: 'target_quantity', label: 'Target', render: r => number(r.target_quantity) }, { key: 'generation_mode', label: 'Mode', render: r => <StatusPill value={r.generation_mode} /> },
      ]} />}
    </Card>
  </>;
}

function OperationsPage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const can = (permission: string) => hasProjectPermission(permission, activeUser);
  const canLogisticsView = can('logistics.view');
  const canWarehouseView = can('warehouse.view');
  const canInventoryView = can('inventory.view');
  const canShippingView = can('shipping.view');
  const trips = useLoad<{ truckTrips?: AnyRecord[] }>(() => projectId && canLogisticsView ? get(`/truck-trips?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canLogisticsView]);
  const events = useLoad<{ trackingEvents?: AnyRecord[] }>(() => projectId && canLogisticsView ? get(`/tracking-events?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canLogisticsView]);
  const receipts = useLoad<{ warehouseReceipts?: AnyRecord[] }>(() => projectId && canWarehouseView ? get(`/warehouse-receipts?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ warehouseReceipts: [] }), [projectId, canWarehouseView]);
  const lots = useLoad<{ inventoryLots?: AnyRecord[] }>(() => projectId && canInventoryView ? get(`/inventory-lots?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canInventoryView]);
  const movements = useLoad<{ inventoryMovements?: AnyRecord[] }>(() => projectId && canInventoryView ? get(`/inventory-movements?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ inventoryMovements: [] }), [projectId, canInventoryView]);
  const reservations = useLoad<{ inventoryReservations?: AnyRecord[] }>(() => projectId && canInventoryView ? get(`/inventory-reservations?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ inventoryReservations: [] }), [projectId, canInventoryView]);
  const holds = useLoad<{ inventoryHolds?: AnyRecord[] }>(() => projectId && canInventoryView ? get(`/inventory-holds?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ inventoryHolds: [] }), [projectId, canInventoryView]);
  const allocations = useLoad<{ shipmentAllocations?: AnyRecord[] }>(() => projectId && canShippingView ? get(`/shipment-allocations?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ shipmentAllocations: [] }), [projectId, canShippingView]);
  const legs = useLoad<{ transportLegs?: AnyRecord[] }>(() => projectId && canLogisticsView ? get(`/transport-legs?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ transportLegs: [] }), [projectId, canLogisticsView]);
  const [formOpen, setFormOpen] = useState(false); const [eventOpen, setEventOpen] = useState(false); const [busy, setBusy] = useState(false);
  const [trip, setTrip] = useState({ projectId: projectId || '', transportLegId: '', licensePlate: '', driverName: '', pksSiteId: '', vehicleId: '', departureTime: new Date().toISOString().slice(0, 16), arrivalTime: '' });
  const [event, setEvent] = useState({ truckTripId: '', eventType: 'checkpoint', checkerId: '', latitude: '', longitude: '', gpsAccuracy: '', source: 'checker_device', captureTimestamp: new Date().toISOString().slice(0, 16), notes: '' });
  const [receipt, setReceipt] = useState({ projectId: projectId || '', truckTripId: '', lotId: '', receivedQuantity: '', unit: 'MT', checkerId: '', conditionStatus: '', exceptionReason: '', weighbridgeTicketKey: '', checkTimestamp: new Date().toISOString().slice(0, 16), status: 'pending' });
  const [lot, setLot] = useState({ projectId: projectId || '', pksSiteId: '', quantity: '', unit: 'MT', location: '', status: 'incoming' });
  const [reservationOpen, setReservationOpen] = useState(false);
  const [reservation, setReservation] = useState({ projectId: projectId || '', lotId: '', reservedQuantity: '', unit: 'MT', referenceType: '', idempotencyKey: '' });
  const [reservationAvailableQty, setReservationAvailableQty] = useState(0);
  const [holdOpen, setHoldOpen] = useState(false);
  const [hold, setHold] = useState({ projectId: projectId || '', lotId: '', heldQuantity: '', unit: 'MT', reason: '', idempotencyKey: '' });
  const [allocationOpen, setAllocationOpen] = useState(false);
  const [allocation, setAllocation] = useState({ projectId: projectId || '', lotId: '', allocatedQuantity: '', unit: 'MT', idempotencyKey: '' });
  const [movementOpen, setMovementOpen] = useState(false);
  const [movement, setMovement] = useState({ projectId: projectId || '', lotId: '', movementType: 'receipt', quantity: '', unit: 'MT', warehouseReceiptId: '', sourceLocation: '', destinationLocation: '', reason: '', referenceId: '', referenceType: '' });
  useEffect(() => {
    setTrip(v => ({ ...v, projectId })); setReceipt(v => ({ ...v, projectId })); setLot(v => ({ ...v, projectId }));
    setReservation(v => ({ ...v, projectId })); setHold(v => ({ ...v, projectId })); setAllocation(v => ({ ...v, projectId })); setMovement(v => ({ ...v, projectId }));
  }, [projectId]);
  useEffect(() => { if (projectId) { setTrip(v => ({ ...v, projectId })); setReceipt(v => ({ ...v, projectId })); setLot(v => ({ ...v, projectId })); setReservation(v => ({ ...v, projectId })); setHold(v => ({ ...v, projectId })); setAllocation(v => ({ ...v, projectId })); setMovement(v => ({ ...v, projectId })); } }, [projectId]);
  useEffect(() => { if (!trip.transportLegId) setTrip(v => ({ ...v, transportLegId: '' })); }, []);
  useEffect(() => { if (!event.truckTripId && trips.data?.truckTrips?.[0]) setEvent(v => ({ ...v, truckTripId: trips.data!.truckTrips![0].id })); }, [trips.data, event.truckTripId]);
  useEffect(() => { if (!receipt.checkerId) setReceipt(v => ({ ...v, checkerId: '' })); }, []);
  useEffect(() => { if (!lot.pksSiteId) setLot(v => ({ ...v, pksSiteId: '' })); }, []);

  useEffect(() => {
    if (!reservation.lotId) { setReservationAvailableQty(0); return; }
    const lot = (lots.data?.inventoryLots || []).find(l => l.id === reservation.lotId);
    if (!lot) { setReservationAvailableQty(0); return; }
    const lotQty = Number(lot.quantity || 0);
    const res = (reservations.data?.inventoryReservations || [])
      .filter(r => r.lot_id === reservation.lotId && r.status === 'active');
    const used = res.reduce((sum, r) => sum + (Number(r.reserved_quantity || 0) - Number(r.fulfilled_quantity || 0)), 0);
    setReservationAvailableQty(Math.max(0, lotQty - used));
  }, [reservation.lotId, lots.data, reservations.data]);

  const saveTrip = async (e: FormEvent) => {
    e.preventDefault(); if (!can('record_truck_trips')) return; setBusy(true);
    try {
      await post('/truck-trips', { ...trip, departureTime: trip.departureTime ? new Date(trip.departureTime).toISOString() : null, arrivalTime: trip.arrivalTime ? new Date(trip.arrivalTime).toISOString() : null });
      onNotice('success', 'Perjalanan truk berhasil dicatat.'); setFormOpen(false); trips.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Trip gagal disimpan.'); }
    finally { setBusy(false); }
  };
  const saveEvent = async (e: FormEvent) => {
    e.preventDefault(); if (event.eventType === 'checkpoint' ? !can('verify_checkpoints') : !can('record_truck_trips')) return; setBusy(true);
    try {
      await post('/tracking-events', { ...event, latitude: event.latitude ? Number(event.latitude) : null, longitude: event.longitude ? Number(event.longitude) : null, gpsAccuracy: event.gpsAccuracy ? Number(event.gpsAccuracy) : null, captureTimestamp: event.captureTimestamp ? new Date(event.captureTimestamp).toISOString() : null });
      onNotice('success', 'Checkpoint berhasil dikirim.'); setEventOpen(false); events.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Checkpoint gagal disimpan.'); }
    finally { setBusy(false); }
  };
  const saveReceipt = async (e: FormEvent) => {
    e.preventDefault(); if (!can('warehouse.receipt.create')) return; setBusy(true);
    try {
      await post('/warehouse-receipts', { ...receipt, receivedQuantity: receipt.receivedQuantity ? Number(receipt.receivedQuantity) : null, checkTimestamp: receipt.checkTimestamp ? new Date(receipt.checkTimestamp).toISOString() : null });
      onNotice('success', 'Terima gudang berhasil dicatat.'); setReceipt(v => ({ ...v, receivedQuantity: '', conditionStatus: '', exceptionReason: '', weighbridgeTicketKey: '', status: 'pending' })); receipts.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Terima gudang gagal disimpan.'); }
    finally { setBusy(false); }
  };
  const saveLot = async (e: FormEvent) => {
    e.preventDefault(); if (!can('inventory.create')) return; setBusy(true);
    try {
      await post('/inventory-lots', { ...lot, quantity: lot.quantity ? Number(lot.quantity) : null });
      onNotice('success', 'Lot inventori berhasil dibuat.'); setFormOpen(false); lots.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Lot inventori gagal dibuat.'); }
    finally { setBusy(false); }
  };
  const saveReservation = async (e: FormEvent) => {
    e.preventDefault(); if (!can('inventory.reserve')) return; setBusy(true);
    try {
      const reservedQty = Number(reservation.reservedQuantity || 0);
      if (reservedQty > reservationAvailableQty) {
        onNotice('error', `Kuantitas reservasi melebihi stok tersedia (tersedia ${number(reservationAvailableQty)} ${reservation.unit || 'MT'}).`);
        return;
      }
      await post('/inventory-reservations', { ...reservation, reservedQuantity: reservedQty });
      onNotice('success', 'Reservasi inventori berhasil dibuat.'); setReservationOpen(false); reservations.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Reservasi gagal dibuat.'); }
    finally { setBusy(false); }
  };
  const saveHold = async (e: FormEvent) => {
    e.preventDefault(); if (!can('inventory.hold')) return; setBusy(true);
    try {
      await post('/inventory-holds', { ...hold, heldQuantity: Number(hold.heldQuantity) });
      onNotice('success', 'Tahanan inventori berhasil dibuat.'); setHoldOpen(false); holds.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Tahanan gagal dibuat.'); }
    finally { setBusy(false); }
  };
  const saveAllocation = async (e: FormEvent) => {
    e.preventDefault(); if (!can('shipping.update')) return; setBusy(true);
    try {
      await post('/shipment-allocations', { ...allocation, allocatedQuantity: Number(allocation.allocatedQuantity) });
      onNotice('success', 'Alokasi pengiriman berhasil dibuat.'); setAllocationOpen(false); allocations.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Alokasi gagal dibuat.'); }
    finally { setBusy(false); }
  };
  const saveMovement = async (e: FormEvent) => {
    e.preventDefault(); if (!can('inventory.update')) return; setBusy(true);
    try {
      await post('/inventory-movements', { ...movement, quantity: Number(movement.quantity) });
      onNotice('success', 'Gerakan inventori berhasil dicatat.'); setMovementOpen(false); movements.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gerakan inventori gagal dibuat.'); }
    finally { setBusy(false); }
  };
  const captureLocation = () => { if (!navigator.geolocation) { onNotice('error', 'Browser tidak mendukung geolocation.'); return; } navigator.geolocation.getCurrentPosition(pos => setEvent(v => ({ ...v, latitude: String(pos.coords.latitude), longitude: String(pos.coords.longitude), gpsAccuracy: String(Math.round(pos.coords.accuracy)) })), err => onNotice('error', `Lokasi tidak tersedia: ${err.message}`), { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }); };
  return <>
    <PageTitle eyebrow="FIELD & LOGISTICS" title="Operasional pengiriman" subtitle="Panel dan tindakan ditampilkan sesuai permission Project aktif." actions={<>{can("record_truck_trips") && <ActionButton onClick={() => setFormOpen(v => !v)}><Plus size={16} /> Perjalanan baru</ActionButton>}{(can("record_truck_trips") || can("verify_checkpoints")) && <ActionButton variant="secondary" onClick={() => setEventOpen(v => !v)}><MapPin size={16} /> Catat checkpoint</ActionButton>}{can("inventory.reserve") && <ActionButton variant="ghost" onClick={() => setReservationOpen(v => !v)}><Plus size={14} /> Reservasi</ActionButton>}{can("inventory.hold") && <ActionButton variant="ghost" onClick={() => setHoldOpen(v => !v)}><Plus size={14} /> Tahanan</ActionButton>}{can("shipping.update") && <ActionButton variant="ghost" onClick={() => setAllocationOpen(v => !v)}><Plus size={14} /> Alokasi</ActionButton>}{can("inventory.update") && <ActionButton variant="ghost" onClick={() => setMovementOpen(v => !v)}><Plus size={14} /> Gerakan</ActionButton>}</>} />
    <div className="metric-grid three"><Metric label="Total perjalanan" value={number(trips.data?.truckTrips?.length || 0, 0)} icon={Truck} tone="navy" /><Metric label="Checkpoint tercatat" value={number(events.data?.trackingEvents?.length || 0, 0)} icon={MapPin} tone="blue" /><Metric label="Proyek terhubung" value={number(new Set((trips.data?.truckTrips || []).map(t => t.project_id)).size, 0)} icon={BriefcaseBusiness} tone="green" /></div>
    {formOpen && can("record_truck_trips") && <Card className="form-panel"><PanelHeading title="Perjalanan truk baru" action={<button className="icon-button" onClick={() => setFormOpen(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveTrip}>
      <FormField label="Project aktif"><input value={projectId} readOnly /></FormField>
      {legs.error && <div className="inline-warning">Transport leg tidak dapat dimuat: {legs.error}</div>}
      <FormField label="Transport leg ID"><select value={trip.transportLegId} onChange={e => setTrip(v => ({ ...v, transportLegId: e.target.value }))} required><option value="">Pilih transport leg</option>{(legs.data?.transportLegs || []).map(l => <option key={l.id} value={l.id}>{l.origin} → {l.destination} ({l.status})</option>)}</select></FormField>
      <FormField label="Nomor polisi"><input value={trip.licensePlate} onChange={e => setTrip(v => ({ ...v, licensePlate: e.target.value.toUpperCase() }))} required /></FormField>
      <FormField label="Nama sopir"><input value={trip.driverName} onChange={e => setTrip(v => ({ ...v, driverName: e.target.value }))} /></FormField>
      <FormField label="PKS site ID"><input value={trip.pksSiteId} onChange={e => setTrip(v => ({ ...v, pksSiteId: e.target.value }))} /></FormField>
      <FormField label="Kendaraan ID"><input value={trip.vehicleId} onChange={e => setTrip(v => ({ ...v, vehicleId: e.target.value }))} /></FormField>
      <FormField label="Waktu keberangkatan"><input type="datetime-local" value={trip.departureTime} onChange={e => setTrip(v => ({ ...v, departureTime: e.target.value }))} required /></FormField>
      <FormField label="Waktu kedatangan"><input type="datetime-local" value={trip.arrivalTime} onChange={e => setTrip(v => ({ ...v, arrivalTime: e.target.value }))} /></FormField>
      {(legs.data?.transportLegs || []).length === 0 && <div className="inline-warning">Belum ada transport leg aktif pada Project ini. Buat atau aktifkan transport leg terlebih dahulu; sistem tidak akan membuat ID contoh.</div>}<div className="form-actions"><ActionButton variant="secondary" onClick={() => setFormOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy || !(legs.data?.transportLegs || []).length}>{busy ? 'Menyimpan…' : 'Simpan perjalanan'}</button></div>
    </form></Card>}
    {eventOpen && (can("record_truck_trips") || can("verify_checkpoints")) && <Card className="form-panel"><PanelHeading title="Checkpoint perjalanan" description="Ambil koordinat dari perangkat checker saat checkpoint terjadi." action={<button className="icon-button" onClick={() => setEventOpen(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveEvent}>
      <FormField label="Perjalanan"><select value={event.truckTripId} onChange={e => setEvent(v => ({ ...v, truckTripId: e.target.value }))} required>{(trips.data?.truckTrips || []).map(t => <option key={t.id} value={t.id}>{t.license_plate || shortId(t.id)}</option>)}</select></FormField>
      <FormField label="Checker ID"><input value={event.checkerId} onChange={e => setEvent(v => ({ ...v, checkerId: e.target.value }))} required /></FormField>
      <FormField label="Jenis event"><select value={event.eventType} onChange={e => setEvent(v => ({ ...v, eventType: e.target.value }))}>{can("record_truck_trips") && <><option value="departure">Departure</option><option value="arrival">Arrival</option><option value="weighbridge">Weighbridge</option><option value="exception">Exception</option></>}<option value="checkpoint">Checkpoint</option></select></FormField>
      <FormField label="Latitude"><input value={event.latitude} onChange={e => setEvent(v => ({ ...v, latitude: e.target.value }))} required /></FormField><FormField label="Longitude"><input value={event.longitude} onChange={e => setEvent(v => ({ ...v, longitude: e.target.value }))} required /></FormField><FormField label="Akurasi GPS (meter)"><input value={event.gpsAccuracy} onChange={e => setEvent(v => ({ ...v, gpsAccuracy: e.target.value }))} required /></FormField>
      <FormField label="Waktu capture"><input type="datetime-local" value={event.captureTimestamp} onChange={e => setEvent(v => ({ ...v, captureTimestamp: e.target.value }))} required /></FormField>
      <FormField label="Catatan" wide><textarea rows={2} value={event.notes} onChange={e => setEvent(v => ({ ...v, notes: e.target.value }))} /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={captureLocation}><MapPin size={15} /> Ambil GPS perangkat</ActionButton><ActionButton variant="secondary" onClick={() => setEventOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy || !event.truckTripId}>{busy ? 'Mengirim…' : 'Kirim checkpoint'}</button></div>
    </form><div className="source-note">Unggah foto bukti belum tersedia di endpoint saat ini. Koordinat dan catatan dapat dikirim melalui form ini.</div></Card>}
    {can("warehouse.receipt.create") && (<Card className="span-2"><PanelHeading title="Terima gudang baru" description="Catatan penerimaan barang dari perjalanan truk." action={<ActionButton onClick={() => setReceipt(v => ({ ...v, projectId: projectId || '', status: 'pending' }))}><Plus size={16} /> Terima baru</ActionButton>} /><form className="form-grid" onSubmit={saveReceipt}>
      <FormField label="Project aktif"><input value={projectId} readOnly /></FormField>
      <FormField label="Perjalanan ID"><input value={receipt.truckTripId} onChange={e => setReceipt(v => ({ ...v, truckTripId: e.target.value }))} /></FormField>
      <FormField label="Lot ID"><input value={receipt.lotId} onChange={e => setReceipt(v => ({ ...v, lotId: e.target.value }))} /></FormField>
      <FormField label="Kuantitas diterima"><input type="number" step="0.01" value={receipt.receivedQuantity} onChange={e => setReceipt(v => ({ ...v, receivedQuantity: e.target.value }))} required /></FormField>
      <FormField label="Satuan"><input value={receipt.unit} onChange={e => setReceipt(v => ({ ...v, unit: e.target.value }))} required /></FormField>
      <FormField label="Checker ID"><input value={receipt.checkerId} onChange={e => setReceipt(v => ({ ...v, checkerId: e.target.value }))} required /></FormField>
      <FormField label="Status kondisi"><input value={receipt.conditionStatus} onChange={e => setReceipt(v => ({ ...v, conditionStatus: e.target.value }))} /></FormField>
      <FormField label="No. tiket timbang"><input value={receipt.weighbridgeTicketKey} onChange={e => setReceipt(v => ({ ...v, weighbridgeTicketKey: e.target.value }))} /></FormField>
      <FormField label="Waktu check"><input type="datetime-local" value={receipt.checkTimestamp} onChange={e => setReceipt(v => ({ ...v, checkTimestamp: e.target.value }))} /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setReceipt(v => ({ ...v, receivedQuantity: '', conditionStatus: '', exceptionReason: '', weighbridgeTicketKey: '', status: 'pending' }))}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan terima gudang'}</button></div>
    </form></Card>)} 
    {can("inventory.create") && (<Card className="span-2"><PanelHeading title="Lot inventori baru" description="Buat lot inventori dari penerimaan yang sah." action={<ActionButton onClick={() => setLot(v => ({ ...v, projectId: projectId || '', status: 'incoming' }))}><Plus size={16} /> Lot baru</ActionButton>} /><form className="form-grid" onSubmit={saveLot}>
      <FormField label="Project aktif"><input value={projectId} readOnly /></FormField>
      <FormField label="PKS site ID"><input value={lot.pksSiteId} onChange={e => setLot(v => ({ ...v, pksSiteId: e.target.value }))} /></FormField>
      <FormField label="Kuantitas"><input type="number" step="0.01" value={lot.quantity} onChange={e => setLot(v => ({ ...v, quantity: e.target.value }))} required /></FormField>
      <FormField label="Satuan"><input value={lot.unit} onChange={e => setLot(v => ({ ...v, unit: e.target.value }))} required /></FormField>
      <FormField label="Lokasi"><input value={lot.location} onChange={e => setLot(v => ({ ...v, location: e.target.value }))} /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setLot(v => ({ ...v, quantity: '', location: '', status: 'incoming' }))}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan lot'}</button></div>
    </form></Card>)} 
    {reservationOpen && can("inventory.reserve") && <Card className="form-panel"><PanelHeading title="Reservasi inventori baru" action={<button className="icon-button" onClick={() => setReservationOpen(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveReservation}>
      <FormField label="Project aktif"><input value={projectId} readOnly /></FormField>
      <FormField label="Lot ID"><select value={reservation.lotId} onChange={e => setReservation(v => ({ ...v, lotId: e.target.value }))} required>{(lots.data?.inventoryLots || []).map(l => { const lqty = Number(l.quantity || 0); const used = (reservations.data?.inventoryReservations || []).filter(r => r.lot_id === l.id && r.status === 'active').reduce((s, r) => s + (Number(r.reserved_quantity || 0) - Number(r.fulfilled_quantity || 0)), 0); const avail = Math.max(0, lqty - used); return <option key={l.id} value={l.id} disabled={avail <= 0}>{l.id.slice(0, 8)}… (tersedia ${number(avail)} ${l.unit || 'MT'})</option>; })}</select></FormField>
      <FormField label="Kuantitas yang dipesan"><input type="number" step="0.01" value={reservation.reservedQuantity} onChange={e => setReservation(v => ({ ...v, reservedQuantity: e.target.value }))} required /></FormField>
      {reservation.lotId && <div className="source-note">Stok tersedia untuk lot ini: <strong>{number(reservationAvailableQty)}</strong> {reservation.unit || 'MT'}</div>}
      <FormField label="Satuan"><input value={reservation.unit} onChange={e => setReservation(v => ({ ...v, unit: e.target.value }))} required /></FormField>
      <FormField label="Tipe referensi"><input value={reservation.referenceType} onChange={e => setReservation(v => ({ ...v, referenceType: e.target.value }))} /></FormField>
      <FormField label="Idempotency key"><input value={reservation.idempotencyKey} onChange={e => setReservation(v => ({ ...v, idempotencyKey: e.target.value }))} required placeholder="Kunci unik untuk idempotensi" /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setReservationOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy || Number(reservation.reservedQuantity || 0) > reservationAvailableQty}>{busy ? 'Menyimpan…' : Number(reservation.reservedQuantity || 0) > reservationAvailableQty ? 'Kuantitas melebihi stok' : 'Simpan reservasi'}</button></div>
    </form></Card>}
    {holdOpen && can("inventory.hold") && <Card className="form-panel"><PanelHeading title="Tahanan inventori baru" action={<button className="icon-button" onClick={() => setHoldOpen(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveHold}>
      <FormField label="Project aktif"><input value={projectId} readOnly /></FormField>
      <FormField label="Lot ID"><input value={hold.lotId} onChange={e => setHold(v => ({ ...v, lotId: e.target.value }))} required /></FormField>
      <FormField label="Kuantitas yang ditahan"><input type="number" step="0.01" value={hold.heldQuantity} onChange={e => setHold(v => ({ ...v, heldQuantity: e.target.value }))} required /></FormField>
      <FormField label="Satuan"><input value={hold.unit} onChange={e => setHold(v => ({ ...v, unit: e.target.value }))} required /></FormField>
      <FormField label="Alasan"><input value={hold.reason} onChange={e => setHold(v => ({ ...v, reason: e.target.value }))} required /></FormField>
      <FormField label="Idempotency key"><input value={hold.idempotencyKey} onChange={e => setHold(v => ({ ...v, idempotencyKey: e.target.value }))} required placeholder="Kunci unik untuk idempotensi" /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setHoldOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan tahanan'}</button></div>
    </form></Card>}
    {allocationOpen && can("shipping.update") && <Card className="form-panel"><PanelHeading title="Alokasi pengiriman baru" action={<button className="icon-button" onClick={() => setAllocationOpen(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveAllocation}>
      <FormField label="Project aktif"><input value={projectId} readOnly /></FormField>
      <FormField label="Lot ID"><input value={allocation.lotId} onChange={e => setAllocation(v => ({ ...v, lotId: e.target.value }))} required /></FormField>
      <FormField label="Kuantitas dialokasikan"><input type="number" step="0.01" value={allocation.allocatedQuantity} onChange={e => setAllocation(v => ({ ...v, allocatedQuantity: e.target.value }))} required /></FormField>
      <FormField label="Satuan"><input value={allocation.unit} onChange={e => setAllocation(v => ({ ...v, unit: e.target.value }))} required /></FormField>
      <FormField label="Idempotency key"><input value={allocation.idempotencyKey} onChange={e => setAllocation(v => ({ ...v, idempotencyKey: e.target.value }))} required placeholder="Kunci unik untuk idempotensi" /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setAllocationOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan alokasi'}</button></div>
    </form></Card>}
    {movementOpen && can("inventory.update") && <Card className="form-panel"><PanelHeading title="Gerakan inventori baru" action={<button className="icon-button" onClick={() => setMovementOpen(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveMovement}>
      <FormField label="Project aktif"><input value={projectId} readOnly /></FormField>
      <FormField label="Lot ID"><select value={movement.lotId} onChange={e => setMovement(v => ({ ...v, lotId: e.target.value }))} required>{(lots.data?.inventoryLots || []).map(l => <option key={l.id} value={l.id}>{shortId(l.id)} ({l.quantity} {l.unit})</option>)}</select></FormField>
      <FormField label="Tipe gerakan"><select value={movement.movementType} onChange={e => setMovement(v => ({ ...v, movementType: e.target.value }))} required><option value="receipt">Penerimaan</option><option value="transfer">Transfer</option><option value="issue">Pengeluaran</option><option value="adjustment">Penyesuaian</option><option value="return">Retur</option></select></FormField>
      <FormField label="Kuantitas"><input type="number" step="0.01" min="0.01" value={movement.quantity} onChange={e => setMovement(v => ({ ...v, quantity: e.target.value }))} required /></FormField>
      <FormField label="Satuan"><input value={movement.unit} onChange={e => setMovement(v => ({ ...v, unit: e.target.value }))} required /></FormField>
      <FormField label="Warehouse receipt ID (opsional)"><input value={movement.warehouseReceiptId} onChange={e => setMovement(v => ({ ...v, warehouseReceiptId: e.target.value }))} /></FormField>
      <FormField label="Lokasi sumber"><input value={movement.sourceLocation} onChange={e => setMovement(v => ({ ...v, sourceLocation: e.target.value }))} /></FormField>
      <FormField label="Lokasi tujuan"><input value={movement.destinationLocation} onChange={e => setMovement(v => ({ ...v, destinationLocation: e.target.value }))} /></FormField>
      <FormField label="Alasan"><input value={movement.reason} onChange={e => setMovement(v => ({ ...v, reason: e.target.value }))} /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setMovementOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan gerakan'}</button></div>
    </form></Card>}
    {can("logistics.view") && (<Card><PanelHeading title="Daftar perjalanan" description="Perjalanan yang tercatat pada seluruh proyek." action={<button className="icon-button" onClick={trips.refresh}><RefreshCw size={16} /></button>} />{trips.loading ? <Loading /> : trips.error ? <ErrorState message={trips.error} retry={trips.refresh} /> : <DataTable rows={(trips.data?.truckTrips || []).filter(t => !projectId || t.project_id === projectId)} columns={[
      { key: 'id', label: 'Trip ID', render: r => <div className="primary-cell"><strong>{shortId(r.id)}</strong><small>{r.license_plate || '—'}</small></div> }, { key: 'driver_name', label: 'Sopir' }, { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> }, { key: 'departure_time', label: 'Berangkat', render: r => dateTime(r.departure_time) },
    ]} />}</Card>)} 
    {can("logistics.view") && (<Card><PanelHeading title="Riwayat checkpoint" description="Lokasi dan event yang dikirim checker." action={<button className="icon-button" onClick={events.refresh}><RefreshCw size={16} /></button>} />{events.loading ? <Loading /> : events.error ? <ErrorState message={events.error} retry={events.refresh} /> : <DataTable rows={(events.data?.trackingEvents || []).filter(e => !projectId || e.project_id === projectId || (trips.data?.truckTrips || []).some(t => t.id === e.truck_trip_id && t.project_id === projectId))} columns={[
      { key: 'event_type', label: 'Event', render: r => <StatusPill value={r.event_type} /> }, { key: 'checker_id', label: 'Checker', render: r => shortId(r.checker_id) }, { key: 'latitude', label: 'Koordinat', render: r => r.latitude != null && r.longitude != null ? `${r.latitude}, ${r.longitude}` : '—' }, { key: 'server_received_timestamp', label: 'Waktu server', render: r => dateTime(r.server_received_timestamp) },
    ]} />}</Card>)} 
    {can("warehouse.view") && (<Card><PanelHeading title="Terima gudang" description="Penerimaan barang dari perjalanan truk." action={<button className="icon-button" onClick={receipts.refresh}><RefreshCw size={16} /></button>} />{receipts.loading ? <Loading /> : receipts.error ? <ErrorState message={receipts.error} retry={receipts.refresh} /> : <DataTable rows={(receipts.data?.warehouseReceipts || []).filter(r => !projectId || r.project_id === projectId)} columns={[
      { key: 'id', label: 'Receipt ID', render: r => shortId(r.id) }, { key: 'received_quantity', label: 'Kuantitas', render: r => `${number(r.received_quantity)} ${r.unit || 'MT'}` }, { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> }, { key: 'check_timestamp', label: 'Waktu check', render: r => dateTime(r.check_timestamp) },
    ]} />}</Card>)} 
    {can("inventory.view") && (<Card><PanelHeading title="Lot inventori" description="Lot inventori yang tersedia per proyek." action={<button className="icon-button" onClick={lots.refresh}><RefreshCw size={16} /></button>} />{lots.loading ? <Loading /> : lots.error ? <ErrorState message={lots.error} retry={lots.refresh} /> : <DataTable rows={(lots.data?.inventoryLots || []).filter(l => !projectId || l.project_id === projectId)} columns={[
      { key: 'id', label: 'Lot ID', render: r => shortId(r.id) }, { key: 'quantity', label: 'Kuantitas', render: r => `${number(r.quantity)} ${r.unit || 'MT'}` }, { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> }, { key: 'created_at', label: 'Dibuat', render: r => dateTime(r.created_at) },
    ]} />}</Card>)} 
    {can("inventory.view") && (<Card><PanelHeading title="Gerakan inventori" description="Pencatan pergerakan stok antar lot." action={<button className="icon-button" onClick={movements.refresh}><RefreshCw size={16} /></button>} />{movements.loading ? <Loading /> : movements.error ? <ErrorState message={movements.error} retry={movements.refresh} /> : <DataTable rows={(movements.data?.inventoryMovements || []).filter(m => !projectId || m.project_id === projectId)} columns={[
      { key: 'id', label: 'Movement ID', render: r => shortId(r.id) }, { key: 'movement_type', label: 'Tipe', render: r => r.movement_type }, { key: 'quantity', label: 'Kuantitas', render: r => `${number(r.quantity)} ${r.unit || 'MT'}` }, { key: 'timestamp', label: 'Waktu', render: r => dateTime(r.timestamp) },
    ]} />}</Card>)} 
    {can("inventory.view") && (<Card><PanelHeading title="Reservasi inventori" description="Penguncian stok untuk alokasi pengiriman." action={<button className="icon-button" onClick={reservations.refresh}><RefreshCw size={16} /></button>} />{reservations.loading ? <Loading /> : reservations.error ? <ErrorState message={reservations.error} retry={reservations.refresh} /> : <DataTable rows={(reservations.data?.inventoryReservations || []).filter(r => !projectId || r.project_id === projectId)} columns={[
      { key: 'id', label: 'Reservation ID', render: r => shortId(r.id) }, { key: 'reserved_quantity', label: 'Dipesan', render: r => `${number(r.reserved_quantity)} ${r.unit || 'MT'}` }, { key: 'fulfilled_quantity', label: 'Terpenuhi', render: r => `${number(r.fulfilled_quantity || 0)} ${r.unit || 'MT'}` }, { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> },
    ]} />}</Card>)} 
    {can("inventory.view") && (<Card><PanelHeading title="Tahanan inventori (Hold)" description="Stok yang ditahan sementara untuk alasan tertentu." action={<button className="icon-button" onClick={holds.refresh}><RefreshCw size={16} /></button>} />{holds.loading ? <Loading /> : holds.error ? <ErrorState message={holds.error} retry={holds.refresh} /> : <DataTable rows={(holds.data?.inventoryHolds || []).filter(r => !projectId || r.project_id === projectId)} columns={[
      { key: 'id', label: 'Hold ID', render: r => shortId(r.id) }, { key: 'held_quantity', label: 'Ditahan', render: r => `${number(r.held_quantity)} ${r.unit || 'MT'}` }, { key: 'reason', label: 'Alasan' }, { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> },
    ]} />}</Card>)} 
    {can("shipping.view") && (<Card><PanelHeading title="Alokasi pengiriman" description="Alokasi stok yang tersedia untuk shipment." action={<button className="icon-button" onClick={allocations.refresh}><RefreshCw size={16} /></button>} />{allocations.loading ? <Loading /> : allocations.error ? <ErrorState message={allocations.error} retry={allocations.refresh} /> : <DataTable rows={(allocations.data?.shipmentAllocations || []).filter(r => !projectId || r.project_id === projectId)} columns={[
      { key: 'id', label: 'Allocation ID', render: r => shortId(r.id) }, { key: 'allocated_quantity', label: 'Dialokasikan', render: r => `${number(r.allocated_quantity)} ${r.unit || 'MT'}` }, { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> }, { key: 'created_at', label: 'Dibuat', render: r => dateTime(r.created_at) },
    ]} />}</Card>)} 
  </>;
}

function FinancePage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const projectAccess = useLoad<{ projectId?: string; permissions?: string[] }>(() => projectId ? get(`/projects/${encodeURIComponent(projectId)}/my-permissions`) : Promise.resolve({ projectId, permissions: [] }), [projectId]);
  const projectPermissions = permissionsForProject(projectAccess.data, projectId);
  const canCreateFinance = projectPermissions.includes('finance.create');
  const canManageGlobalReference = activeUser?.platformAdmin === true;
  const rab = useLoad<{ rab?: AnyRecord[] }>(() => projectId && !manualTrialRequested ? get(`/rab?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ rab: [] }), [projectId]);
  const fxRates = useLoad<{ fxRates?: AnyRecord[] }>(() => !manualTrialRequested ? get('/fx-rates') : Promise.resolve({ fxRates: [] }), []);
  const exposure = useLoad<{ fxExposure?: AnyRecord[] }>(() => projectId && !manualTrialRequested ? get(`/fx-exposure?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ fxExposure: [] }), [projectId]);
  const [form, setForm] = useState<'rab' | 'rate' | 'exposure' | null>(null); const [busy, setBusy] = useState(false);
  const [rabForm, setRabForm] = useState({ projectId: projectId || '', description: '', amount: '', category: 'fixed' });
  const [rateForm, setRateForm] = useState({ fromCurrency: 'USD', toCurrency: 'IDR', rate: '', rateType: 'reference', source: '', effectiveDate: new Date().toISOString().slice(0, 10) });
  const [exposureForm, setExposureForm] = useState({ projectId: projectId || '', amountIdr: '', amountFx: '', fxRate: '', exposureType: 'open' });
  useEffect(() => { if (projectId) { setRabForm(v => ({ ...v, projectId })); setExposureForm(v => ({ ...v, projectId })); } }, [projectId]);
  const save = async (e: FormEvent) => { e.preventDefault(); if (!form || (form === 'rate' ? !canManageGlobalReference : !canCreateFinance)) return; setBusy(true); try {
    if (form === 'rab') await post('/rab', { ...rabForm, amount: Number(rabForm.amount) });
    if (form === 'rate') await post('/fx-rates', { ...rateForm, rate: Number(rateForm.rate) });
    if (form === 'exposure') await post('/fx-exposure', { ...exposureForm, amountIdr: Number(exposureForm.amountIdr), amountFx: exposureForm.amountFx ? Number(exposureForm.amountFx) : null, fxRate: exposureForm.fxRate ? Number(exposureForm.fxRate) : null });
    onNotice('success', 'Data keuangan berhasil dicatat.'); setForm(null); rab.refresh(); fxRates.refresh(); exposure.refresh();
  } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Data keuangan tidak dapat disimpan.'); } finally { setBusy(false); } };
  const budget = (rab.data?.rab || []).filter(r => !projectId || r.project_id === projectId).reduce((s, r) => s + Number(r.amount || 0), 0);
  if (manualTrialRequested) return <>
    <PageTitle eyebrow="FINANCE CONTROL · SIMULATION ONLY" title="Keuangan & eksposur FX" subtitle="Workspace Finance Production tidak dijalankan dalam Manual Trial." />
    <Card><PanelHeading title="Belum tersedia pada simulasi" description="RAB, kurs FX, eksposur, AP/AR, cost obligations, dan profitability hanya dibaca atau ditulis melalui layanan Finance terotorisasi." /><div className="empty-state"><CircleAlert size={24}/><div className="empty-title">Finance Production tidak disimulasikan</div><div className="empty-desc">Manual Trial tidak memuat data Finance palsu dan tidak mengirim perubahan ke Neon Production. Gunakan akun dan Project yang berwenang pada workspace resmi untuk mengakses modul Finance.</div></div></Card>
  </>;
  return <>
    <PageTitle eyebrow="FINANCE CONTROL" title="Keuangan & eksposur FX" subtitle="RAB proyek, referensi kurs, dan eksposur mata uang asing." actions={<>{canManageGlobalReference && <ActionButton variant="secondary" onClick={() => setForm('rate')}><Plus size={15} /> Kurs FX</ActionButton>}{canCreateFinance && <><ActionButton onClick={() => setForm('rab')}><Plus size={15} /> Catat RAB</ActionButton><ActionButton variant="secondary" onClick={() => setForm('exposure')}><Plus size={15} /> Eksposur FX</ActionButton></>}</>} />
    <div className="metric-grid three"><Metric label="Total anggaran RAB" value={idr(budget)} foot="Sesuai filter proyek" icon={Wallet} tone="amber" /><Metric label="Data kurs aktif" value={number(fxRates.data?.fxRates?.length || 0, 0)} icon={Globe2} tone="blue" /><Metric label="Eksposur FX" value={number(exposure.data?.fxExposure?.length || 0, 0)} foot="Posisi tercatat" icon={TrendingUp} tone="green" /></div>
    {form && (form === 'rate' ? canManageGlobalReference : canCreateFinance) && <Card className="form-panel"><PanelHeading title={form === 'rab' ? 'Tambah RAB proyek' : form === 'rate' ? 'Catat kurs valuta' : 'Catat eksposur FX'} action={<button className="icon-button" onClick={() => setForm(null)}><X size={18} /></button>} />
      <form className="form-grid" onSubmit={save}>
        {form === 'rab' && <><FormField label="Proyek"><select value={rabForm.projectId} onChange={e => setRabForm(v => ({ ...v, projectId: e.target.value }))} required><ProjectOptions /></select></FormField><FormField label="Deskripsi"><input value={rabForm.description} onChange={e => setRabForm(v => ({ ...v, description: e.target.value }))} required /></FormField><FormField label="Nilai (IDR)"><input type="number" min="1" step="1" value={rabForm.amount} onChange={e => setRabForm(v => ({ ...v, amount: e.target.value }))} required /></FormField><FormField label="Kategori"><select value={rabForm.category} onChange={e => setRabForm(v => ({ ...v, category: e.target.value }))}><option value="fixed">Fixed</option><option value="variable">Variable</option><option value="contingency">Contingency</option><option value="tax">Tax</option><option value="overhead">Overhead</option></select></FormField></>}
        {form === 'rate' && <><FormField label="Dari mata uang"><select value={rateForm.fromCurrency} onChange={e => setRateForm(v => ({ ...v, fromCurrency: e.target.value }))}><option>USD</option><option>CNY</option><option>PKR</option><option>EUR</option><option>IDR</option></select></FormField><FormField label="Ke mata uang"><select value={rateForm.toCurrency} onChange={e => setRateForm(v => ({ ...v, toCurrency: e.target.value }))}><option>IDR</option><option>USD</option><option>CNY</option><option>PKR</option><option>EUR</option></select></FormField><FormField label="Nilai kurs"><input type="number" step="0.000001" value={rateForm.rate} onChange={e => setRateForm(v => ({ ...v, rate: e.target.value }))} required /></FormField><FormField label="Jenis kurs"><select value={rateForm.rateType} onChange={e => setRateForm(v => ({ ...v, rateType: e.target.value }))}><option value="reference">Reference</option><option value="buy">Buy</option><option value="sell">Sell</option><option value="transaction">Transaction</option></select></FormField><FormField label="Sumber"><input value={rateForm.source} onChange={e => setRateForm(v => ({ ...v, source: e.target.value }))} /></FormField><FormField label="Tanggal efektif"><input type="date" value={rateForm.effectiveDate} onChange={e => setRateForm(v => ({ ...v, effectiveDate: e.target.value }))} /></FormField></>}
        {form === 'exposure' && <><FormField label="Proyek"><select value={exposureForm.projectId} onChange={e => setExposureForm(v => ({ ...v, projectId: e.target.value }))} required><ProjectOptions /></select></FormField><FormField label="Nilai ekuivalen IDR"><input type="number" step="0.01" value={exposureForm.amountIdr} onChange={e => setExposureForm(v => ({ ...v, amountIdr: e.target.value }))} required /></FormField><FormField label="Nilai valuta asing"><input type="number" step="0.01" value={exposureForm.amountFx} onChange={e => setExposureForm(v => ({ ...v, amountFx: e.target.value }))} /></FormField><FormField label="Kurs pencatatan"><input type="number" step="0.000001" value={exposureForm.fxRate} onChange={e => setExposureForm(v => ({ ...v, fxRate: e.target.value }))} /></FormField><FormField label="Jenis exposure"><select value={exposureForm.exposureType} onChange={e => setExposureForm(v => ({ ...v, exposureType: e.target.value }))}><option value="open">Open</option><option value="revalued">Revalued</option><option value="realized">Realized</option><option value="unrealized">Unrealized</option></select></FormField></>}
        <div className="form-actions"><ActionButton variant="secondary" onClick={() => setForm(null)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan'}</button></div>
      </form>
    </Card>}
    <div className="content-two"><Card><PanelHeading title="RAB proyek" description="Anggaran yang telah dicatat." action={<button className="icon-button" onClick={rab.refresh}><RefreshCw size={16} /></button>} />{rab.loading ? <Loading /> : rab.error ? <ErrorState message={rab.error} retry={rab.refresh} /> : <DataTable rows={(rab.data?.rab || []).filter(r => !projectId || r.project_id === projectId)} columns={[{ key: 'description', label: 'Deskripsi' }, { key: 'category', label: 'Kategori' }, { key: 'amount', label: 'Nilai', render: r => idr(r.amount) }, { key: 'created_at', label: 'Tanggal', render: r => dateTime(r.created_at) }]} />}</Card>
      <Card><PanelHeading title="Kurs FX" description="Referensi kurs yang tercatat." action={<button className="icon-button" onClick={fxRates.refresh}><RefreshCw size={16} /></button>} />{fxRates.loading ? <Loading /> : fxRates.error ? <ErrorState message={fxRates.error} retry={fxRates.refresh} /> : <DataTable rows={(fxRates.data?.fxRates || []).slice(0, 12)} columns={[{ key: 'from_currency', label: 'Pasangan', render: r => <strong>{r.from_currency}/{r.to_currency}</strong> }, { key: 'rate', label: 'Kurs', render: r => number(r.rate, 6) }, { key: 'rate_type', label: 'Jenis' }, { key: 'effective_date', label: 'Efektif', render: r => dateTime(r.effective_date || r.rate_date) }]} />}</Card></div>
    <Card><PanelHeading title="Eksposur valuta asing" description="Posisi eksposur yang tercatat untuk tiap proyek." action={canCreateFinance ? <ActionButton variant="secondary" onClick={() => setForm('exposure')}><Plus size={15} /> Catat exposure</ActionButton> : undefined} />{exposure.loading ? <Loading /> : exposure.error ? <ErrorState message={exposure.error} retry={exposure.refresh} /> : <DataTable rows={(exposure.data?.fxExposure || []).filter(r => !projectId || r.project_id === projectId)} columns={[{ key: 'project_id', label: 'Proyek', render: r => shortId(r.project_id) }, { key: 'amount_idr', label: 'Nilai IDR', render: r => idr(r.amount_idr) }, { key: 'amount_fx', label: 'Nilai FX', render: r => number(r.amount_fx) }, { key: 'fx_rate', label: 'Kurs', render: r => number(r.fx_rate, 6) }, { key: 'exposure_type', label: 'Jenis', render: r => <StatusPill value={r.exposure_type} /> }]} />}</Card>
    <FinanceSubledgerPanel projectId={projectId} canCreateFinance={canCreateFinance} onNotice={onNotice} />
    <FinanceReadinessPanel
      projectId={projectId}
      canCreateFinance={canCreateFinance}
      canUpdateFinance={projectPermissions.includes('finance.update')}
      activeUser={activeUser}
      onNotice={onNotice}
    />
  </>;
}

function FinanceSubledgerPanel({ projectId, canCreateFinance, onNotice }: { projectId: string; canCreateFinance: boolean; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const ap = useLoad<{ apInvoices?: AnyRecord[] }>(() => projectId ? get(`/ap-invoices?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ apInvoices: [] }), [projectId]);
  const ar = useLoad<{ arInvoices?: AnyRecord[] }>(() => projectId ? get(`/ar-invoices?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ arInvoices: [] }), [projectId]);
  const vendors = useLoad<{ vendors?: AnyRecord[] }>(() => projectId ? get(`/vendors?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ vendors: [] }), [projectId]);
  const buyers = useLoad<{ buyers?: AnyRecord[] }>(() => projectId ? get(`/buyers?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ buyers: [] }), [projectId]);
  const [mode, setMode] = useState<'ap' | 'ar' | null>(null);
  const [busy, setBusy] = useState(false);
  const [apForm, setApForm] = useState({ supplierId: '', invoiceNumber: '', invoiceDate: new Date().toISOString().slice(0,10), dueDate: '', currencyCode: 'USD', invoiceAmount: '', taxAmount: '0' });
  const [arForm, setArForm] = useState({ buyerMasterId: '', invoiceNumber: '', invoiceDate: new Date().toISOString().slice(0,10), dueDate: '', currencyCode: 'USD', invoiceAmount: '', acceptedQuantity: '', unit: 'MT', sellingPrice: '', relatedShipmentId: '' });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!projectId || !mode) return;
    setBusy(true);
    try {
      if (mode === 'ap') await post('/ap-invoices', { ...apForm, projectId, invoiceAmount: Number(apForm.invoiceAmount), taxAmount: Number(apForm.taxAmount) });
      else await post('/ar-invoices', { ...arForm, projectId, invoiceAmount: Number(arForm.invoiceAmount), acceptedQuantity: arForm.acceptedQuantity ? Number(arForm.acceptedQuantity) : undefined, sellingPrice: arForm.sellingPrice ? Number(arForm.sellingPrice) : undefined, relatedShipmentId: arForm.relatedShipmentId || undefined });
      onNotice('success', mode === 'ap' ? 'Tagihan pemasok tersimpan dengan status pending.' : 'Tagihan buyer tersimpan dengan status pending.');
      setMode(null); ap.refresh(); ar.refresh();
    } catch (error) { onNotice('error', error instanceof Error ? error.message : 'Invoice tidak dapat disimpan.'); }
    finally { setBusy(false); }
  };
  return <>
    <div className="content-two">
      <Card><PanelHeading title="Accounts Payable" description="Tagihan pemasok per Project." action={canCreateFinance ? <ActionButton onClick={() => setMode('ap')}><Plus size={15} /> Catat AP</ActionButton> : undefined} />
        {ap.loading ? <Loading /> : ap.error ? <ErrorState message={ap.error} retry={ap.refresh} /> : <DataTable rows={ap.data?.apInvoices || []} columns={[
          { key: 'invoice_number', label: 'Invoice' }, { key: 'supplier_id', label: 'Pemasok', render: r => shortId(r.supplier_id) },
          { key: 'total_amount', label: 'Total', render: r => number(r.total_amount, 2) }, { key: 'outstanding_amount', label: 'Outstanding', render: r => number(r.outstanding_amount, 2) },
          { key: 'verification_status', label: 'Verifikasi', render: r => <StatusPill value={r.verification_status} /> },
        ]} />}
        <div className="inline-warning"><CircleAlert size={16} /> Verifikasi AP tetap dikunci sampai pencocokan Purchase Order, Goods Receipt, dan invoice pemasok dapat dibuktikan oleh sistem. Checkbox atau klaim dari browser tidak dianggap bukti.</div>
      </Card>
      <Card><PanelHeading title="Accounts Receivable" description="Tagihan buyer per Project." action={canCreateFinance ? <ActionButton onClick={() => setMode('ar')}><Plus size={15} /> Catat AR</ActionButton> : undefined} />
        {ar.loading ? <Loading /> : ar.error ? <ErrorState message={ar.error} retry={ar.refresh} /> : <DataTable rows={ar.data?.arInvoices || []} columns={[
          { key: 'invoice_number', label: 'Invoice' }, { key: 'buyer_master_id', label: 'Buyer', render: r => shortId(r.buyer_master_id) },
          { key: 'total_amount', label: 'Total', render: r => number(r.total_amount, 2) }, { key: 'approval_status', label: 'Approval', render: r => <StatusPill value={r.approval_status} /> },
          { key: 'settlement_status', label: 'Settlement', render: r => <StatusPill value={r.settlement_status} /> },
        ]} />}
      </Card>
    </div>
    {mode && <Card className="form-panel"><PanelHeading title={mode === 'ap' ? 'Buat AP Invoice' : 'Buat AR Invoice'} action={<button className="icon-button" onClick={() => setMode(null)}><X size={18} /></button>} />
      <form className="form-grid" onSubmit={save}>
        {mode === 'ap' ? <>
          <FormField label="Pemasok"><select value={apForm.supplierId} onChange={e => setApForm(v => ({ ...v, supplierId: e.target.value }))} required><option value="">Pilih pemasok</option>{(vendors.data?.vendors || []).map(v => <option key={v.id} value={v.id}>{v.name} {v.code ? `· ${v.code}` : ''}</option>)}</select></FormField>
          <FormField label="Nomor invoice"><input value={apForm.invoiceNumber} onChange={e => setApForm(v => ({ ...v, invoiceNumber: e.target.value }))} required /></FormField>
          <FormField label="Tanggal invoice"><input type="date" value={apForm.invoiceDate} onChange={e => setApForm(v => ({ ...v, invoiceDate: e.target.value }))} required /></FormField>
          <FormField label="Jatuh tempo"><input type="date" value={apForm.dueDate} onChange={e => setApForm(v => ({ ...v, dueDate: e.target.value }))} /></FormField>
          <FormField label="Mata uang"><select value={apForm.currencyCode} onChange={e => setApForm(v => ({ ...v, currencyCode: e.target.value }))}><option>USD</option><option>IDR</option><option>EUR</option><option>CNY</option><option>PKR</option></select></FormField>
          <FormField label="Nilai invoice"><input type="number" min="0.01" step="0.01" value={apForm.invoiceAmount} onChange={e => setApForm(v => ({ ...v, invoiceAmount: e.target.value }))} required /></FormField>
          <FormField label="Pajak"><input type="number" min="0" step="0.01" value={apForm.taxAmount} onChange={e => setApForm(v => ({ ...v, taxAmount: e.target.value }))} /></FormField>
        </> : <>
          <FormField label="Buyer"><select value={arForm.buyerMasterId} onChange={e => setArForm(v => ({ ...v, buyerMasterId: e.target.value }))} required><option value="">Pilih buyer</option>{(buyers.data?.buyers || []).map(b => <option key={b.id} value={b.id}>{b.name} {b.code ? `· ${b.code}` : ''}</option>)}</select></FormField>
          <FormField label="Nomor invoice"><input value={arForm.invoiceNumber} onChange={e => setArForm(v => ({ ...v, invoiceNumber: e.target.value }))} required /></FormField>
          <FormField label="Tanggal invoice"><input type="date" value={arForm.invoiceDate} onChange={e => setArForm(v => ({ ...v, invoiceDate: e.target.value }))} required /></FormField>
          <FormField label="Jatuh tempo"><input type="date" value={arForm.dueDate} onChange={e => setArForm(v => ({ ...v, dueDate: e.target.value }))} /></FormField>
          <FormField label="Mata uang"><select value={arForm.currencyCode} onChange={e => setArForm(v => ({ ...v, currencyCode: e.target.value }))}><option>USD</option><option>IDR</option><option>EUR</option><option>CNY</option><option>PKR</option></select></FormField>
          <FormField label="Nilai invoice"><input type="number" min="0.01" step="0.01" value={arForm.invoiceAmount} onChange={e => setArForm(v => ({ ...v, invoiceAmount: e.target.value }))} required /></FormField>
          <FormField label="Kuantitas diterima (MT)"><input type="number" min="0.01" step="0.01" value={arForm.acceptedQuantity} onChange={e => setArForm(v => ({ ...v, acceptedQuantity: e.target.value }))} /></FormField>
          <FormField label="Harga jual per unit"><input type="number" min="0" step="0.01" value={arForm.sellingPrice} onChange={e => setArForm(v => ({ ...v, sellingPrice: e.target.value }))} /></FormField>
          <FormField label="Shipment ID (opsional)"><input value={arForm.relatedShipmentId} onChange={e => setArForm(v => ({ ...v, relatedShipmentId: e.target.value }))} /></FormField>
        </>}
        <div className="form-actions"><ActionButton variant="secondary" onClick={() => setMode(null)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan invoice'}</button></div>
      </form>
    </Card>}
  </>;
}

function JournalEntriesPage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const projectAccess = useLoad<{ projectId?: string; permissions?: string[] }>(() => projectId ? get(`/projects/${encodeURIComponent(projectId)}/my-permissions`) : Promise.resolve({ projectId, permissions: [] }), [projectId]);
  const projectPermissions = permissionsForProject(projectAccess.data, projectId);
  const canCreateJournal = activeUser?.platformAdmin === true || projectPermissions.includes('accounting.create');
  const canPostJournal = activeUser?.platformAdmin === true || projectPermissions.includes('accounting.post');
  const entries = useLoad<{ journalEntries?: AnyRecord[] }>(() => projectId ? get(`/journal-entries?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ journalEntries: [] }), [projectId]);
  const accounts = useLoad<{ accounts?: AnyRecord[] }>(() => get('/chart-of-accounts'), []);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [entry, setEntry] = useState({ projectId: projectId || '', entryType: 'manual', description: '', entryDate: new Date().toISOString().slice(0, 10) });
  const [line, setLine] = useState({ journalEntryId: '', accountId: '', debit: '', credit: '', description: '', lineOrder: '' });
  const [draftLines, setDraftLines] = useState<AnyRecord[]>([]);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);

  const saveEntry = async (e: FormEvent) => {
    e.preventDefault(); if (!canCreateJournal) return; setBusy(true);
    try {
      const res: any = await post('/journal-entries', { ...entry, entryDate: entry.entryDate || new Date().toISOString() });
      setBusy(false);
      setEditingEntryId(res?.journalEntry?.id || null);
      setDraftLines([]);
      onNotice('success', 'Jurnal draft berhasil dibuat. Tambahkan baris debit/kredit sebelum posting.');
      setFormOpen(false); entries.refresh();
      setEntry({ projectId: projectId || '', entryType: 'manual', description: '', entryDate: new Date().toISOString().slice(0, 10) });
    } catch (e) { setBusy(false); onNotice('error', e instanceof Error ? e.message : 'Jurnal gagal dibuat.'); }
  };

  const addLine = (e: FormEvent) => {
    e.preventDefault(); if (!canCreateJournal) return;
    if (!line.accountId || line.debit === undefined || line.credit === undefined) {
      onNotice('error', 'Account, debit, dan credit wajib diisi.');
      return;
    }
    const d = Number(line.debit || 0);
    const c = Number(line.credit || 0);
    if (d > 0 && c > 0) { onNotice('error', 'Baris tidak boleh memiliki debit dan kredit sekaligus.'); return; }
    const newLine = { ...line, debit: d, credit: c, lineOrder: draftLines.length + 1 };
    setDraftLines([...draftLines, newLine]);
    setLine({ journalEntryId: '', accountId: '', debit: '', credit: '', description: '', lineOrder: '' });
  };

  const removeLine = (index: number) => {
    setDraftLines(draftLines.filter((_, i) => i !== index));
  };

  const saveLines = async () => {
    if (!canCreateJournal) return;
    if (!editingEntryId || draftLines.length < 2) { onNotice('error', 'Minimal dua baris jurnal diperlukan.'); return; }
    if (Math.abs(totalDebit - totalCredit) > 0.005) { onNotice('error', 'Total debit dan kredit harus seimbang.'); return; }
    setBusy(true);
    try {
      await post(`/journal-entries/${encodeURIComponent(editingEntryId)}/lines`, {
        lines: draftLines.map((line, index) => ({ accountId: line.accountId, debit: line.debit, credit: line.credit, description: line.description, lineOrder: index + 1 })),
      });
      onNotice('success', 'Baris jurnal tersimpan. Jurnal tetap berstatus draft sampai diposting oleh petugas berwenang.');
      setDraftLines([]); setEditingEntryId(null); entries.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Baris jurnal gagal disimpan.'); }
    finally { setBusy(false); }
  };

  const postEntry = async (entryId: string) => {
    if (!canPostJournal) return;
    setBusy(true);
    try {
      await post(`/journal-entries/${encodeURIComponent(entryId)}/post`, {});
      onNotice('success', 'Jurnal berhasil diposting.');
      entries.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gagal memposting jurnal.'); }
    finally { setBusy(false); }
  };

  const totalDebit = draftLines.reduce((s, l) => s + Number(l.debit || 0), 0);
  const totalCredit = draftLines.reduce((s, l) => s + Number(l.credit || 0), 0);

  return <>
    <PageTitle eyebrow="AKUNTANSI" title="Jurnal Umum" subtitle="Buat dan posting jurnal double-entry per proyek." actions={canCreateJournal ? <ActionButton variant="secondary" onClick={() => setFormOpen(true)}><Plus size={15} /> Buat Jurnal Draft</ActionButton> : undefined} />
    <div className="metric-grid three"><Metric label="Jurnal" value={number(entries.data?.journalEntries?.length || 0, 0)} icon={FileText} tone="navy" /><Metric label="Total Debit Draft" value={idr(totalDebit)} foot="Belum diposting" icon={CircleDollarSign} tone="amber" /><Metric label="Total Kredit Draft" value={idr(totalCredit)} foot="Belum diposting" icon={CircleDollarSign} tone="amber" /></div>
    {formOpen && canCreateJournal && <Card className="form-panel"><PanelHeading title="Jurnal Draft Baru" action={<button className="icon-button" onClick={() => setFormOpen(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveEntry}>
      <FormField label="Proyek"><select value={entry.projectId} onChange={e => setEntry(v => ({ ...v, projectId: e.target.value }))} required><ProjectOptions /></select></FormField>
      <FormField label="Tipe Jurnal"><select value={entry.entryType} onChange={e => setEntry(v => ({ ...v, entryType: e.target.value }))}><option value="manual">Manual</option><option value="adjustment">Adjustment</option><option value="closing">Closing</option></select></FormField>
      <FormField label="Deskripsi"><input value={entry.description} onChange={e => setEntry(v => ({ ...v, description: e.target.value }))} required placeholder="Contoh: Pembelian bahan baku" /></FormField>
      <FormField label="Tanggal Jurnal"><input type="date" value={entry.entryDate} onChange={e => setEntry(v => ({ ...v, entryDate: e.target.value }))} required /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setFormOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Draft'}</button></div>
    </form></Card>}
    {editingEntryId && canCreateJournal && <Card className="form-panel"><PanelHeading title="Tambah Baris Jurnal" action={<button className="icon-button" onClick={() => setEditingEntryId(null)}><X size={18} /></button>} /><form className="form-grid" onSubmit={addLine}>
      <FormField label="Akun"><select value={line.accountId} onChange={e => setLine(v => ({ ...v, accountId: e.target.value }))} required>{(accounts.data?.accounts || []).map(a => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select></FormField>
      <FormField label="Debit"><input type="number" step="0.01" min="0" value={line.debit} onChange={e => setLine(v => ({ ...v, debit: e.target.value }))} /></FormField>
      <FormField label="Kredit"><input type="number" step="0.01" min="0" value={line.credit} onChange={e => setLine(v => ({ ...v, credit: e.target.value }))} /></FormField>
      <FormField label="Deskripsi Baris"><input value={line.description} onChange={e => setLine(v => ({ ...v, description: e.target.value }))} /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setEditingEntryId(null)}>Batal</ActionButton><button className="primary-button" disabled={!line.accountId || (line.debit === undefined && line.credit === undefined)}>Tambah Baris</button></div>
    </form>
    <div className="inline-info"><strong>Baris draft:</strong> {draftLines.length} baris · Total Debit: {idr(totalDebit)} · Total Kredit: {idr(totalCredit)} · <span style={{ color: Math.abs(totalDebit - totalCredit) <= 0.005 ? '#16a34a' : '#dc2626' }}>{Math.abs(totalDebit - totalCredit) <= 0.005 ? 'Seimbang' : 'Tidak seimbang'}</span></div>
    <div className="table-wrap"><table><thead><tr><th>Akun</th><th>Debit</th><th>Kredit</th><th>Deskripsi</th><th>Aksi</th></tr></thead><tbody>{draftLines.map((l, i) => <tr key={i}><td>{l.accountId}</td><td>{number(l.debit)}</td><td>{number(l.credit)}</td><td>{l.description || '—'}</td><td><button className="text-button" onClick={() => removeLine(i)}>Hapus</button></td></tr>)}</tbody></table></div>
    <div className="form-actions"><ActionButton variant="secondary" onClick={() => setEditingEntryId(null)}>Batal</ActionButton><button className="primary-button" disabled={busy || Math.abs(totalDebit - totalCredit) > 0.005 || draftLines.length < 2} onClick={saveLines}>Simpan Baris Jurnal</button></div></Card>}
    <Card><PanelHeading title="Daftar Jurnal" description="Semua jurnal draft dan yang sudah diposting." action={<button className="icon-button" onClick={entries.refresh}><RefreshCw size={16} /></button>} />{entries.loading ? <Loading /> : entries.error ? <ErrorState message={entries.error} retry={entries.refresh} /> : <DataTable rows={(entries.data?.journalEntries || []).filter(r => !projectId || r.project_id === projectId)} columns={[{ key: 'id', label: 'ID', render: r => shortId(r.id) }, { key: 'entry_type', label: 'Tipe' }, { key: 'description', label: 'Deskripsi' }, { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> }, { key: 'created_at', label: 'Dibuat', render: r => dateTime(r.created_at) }, { key: 'actions', label: 'Aksi', render: r => <>{r.status === 'draft' && canCreateJournal && <button className="text-button" onClick={() => { setEditingEntryId(r.id); setDraftLines([]); }}>Tambah baris</button>}{r.status === 'draft' && canPostJournal && <button className="text-button" disabled={busy} onClick={() => postEntry(r.id)}>Posting</button>}</> }]} />}</Card>
    <div className="inline-warning"><CircleAlert size={17} /> Jurnal hanya dapat diposting setelah debit dan kredit seimbang. Hak posting memerlukan permission `accounting.update` yang diberikan secara terpisah; Finance dan Project Admin tidak otomatis memperoleh hak ini.</div>
  </>;
}

function ShipmentAllocationPage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const canUpdateShipping = hasProjectPermission('shipping.update', activeUser);
  const canReadInventory = hasProjectPermission('inventory.view', activeUser);
  const allocations = useLoad<{ shipmentAllocations?: AnyRecord[] }>(() => projectId ? get(`/shipment-allocations?projectId=${encodeURIComponent(projectId)}`) : get('/shipment-allocations'), [projectId]);
  const lots = useLoad<{ inventoryLots?: AnyRecord[] }>(() => projectId && canReadInventory ? get(`/inventory-lots?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({}), [projectId, canReadInventory]);
  const reservations = useLoad<{ inventoryReservations?: AnyRecord[] }>(() => projectId && canReadInventory ? get(`/inventory-reservations?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ inventoryReservations: [] }), [projectId, canReadInventory]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ projectId: projectId || '', lotId: '', allocatedQuantity: '', unit: 'MT', idempotencyKey: '' });

  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!canUpdateShipping || !canReadInventory) return; setBusy(true);
    try {
      await post('/shipment-allocations', { ...form, allocatedQuantity: Number(form.allocatedQuantity) });
      onNotice('success', 'Alokasi pengiriman berhasil dibuat.'); setOpen(false); allocations.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Alokasi gagal dibuat.'); }
    finally { setBusy(false); }
  };

  const reverse = async (id: string) => {
    if (!canUpdateShipping) return;
    if (!window.confirm('Batalkan alokasi ini?')) return;
    setBusy(true);
    try {
      await patch(`/shipment-allocations/${encodeURIComponent(id)}`, { status: 'reversed', reversalReason: 'Dibatalkan oleh pengguna' });
      onNotice('success', 'Alokasi dibatalkan.'); allocations.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gagal membatalkan alokasi.'); }
    finally { setBusy(false); }
  };

  return <>
    <PageTitle eyebrow="P06 OPERASI" title="Alokasi Pengiriman" subtitle="Alokasi stok dari reservasi ke shipment dengan pelacakan kuantitas dan idempotensi." actions={canUpdateShipping && canReadInventory ? <ActionButton onClick={() => setOpen(true)}><Plus size={15} /> Alokasi Baru</ActionButton> : undefined} />
    <div className="metric-grid three"><Metric label="Total alokasi" value={number(allocations.data?.shipmentAllocations?.length || 0, 0)} icon={Ship} tone="navy" /><Metric label="Kuantitas dialokasi" value={number((allocations.data?.shipmentAllocations || []).reduce((s, a) => s + Number(a.allocated_quantity || 0), 0), 2)} foot="MT" icon={Boxes} tone="blue" /><Metric label="Status aktif" value={number((allocations.data?.shipmentAllocations || []).filter(a => a.status === 'active').length, 0)} icon={CheckCircle2} tone="green" /></div>
    {open && canUpdateShipping && canReadInventory && <Card className="form-panel"><PanelHeading title="Alokasi Pengiriman Baru" action={<button type="button" className="icon-button" onClick={() => setOpen(false)} aria-label="Tutup form alokasi pengiriman"><X size={18} /></button>} /><form className="form-grid" onSubmit={save}>
      <FormField label="Proyek"><select value={form.projectId} onChange={e => setForm(v => ({ ...v, projectId: e.target.value }))} required><ProjectOptions /></select></FormField>
      <FormField label="Lot ID"><select value={form.lotId} onChange={e => setForm(v => ({ ...v, lotId: e.target.value }))} required>{(lots.data?.inventoryLots || []).map(l => <option key={l.id} value={l.id}>{shortId(l.id)} ({l.quantity} {l.unit})</option>)}</select></FormField>
      <FormField label="Kuantitas dialokasikan"><input type="number" step="0.01" min="0.01" value={form.allocatedQuantity} onChange={e => setForm(v => ({ ...v, allocatedQuantity: e.target.value }))} required /></FormField>
      <FormField label="Satuan"><input value={form.unit} onChange={e => setForm(v => ({ ...v, unit: e.target.value }))} required /></FormField>
      <FormField label="Idempotency key"><input value={form.idempotencyKey} onChange={e => setForm(v => ({ ...v, idempotencyKey: e.target.value }))} required placeholder="Kunci unik untuk idempotensi" /></FormField>
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Alokasi'}</button></div>
    </form></Card>}
    <Card><PanelHeading title="Daftar Alokasi" description="Setiap alokasi terikat ke lot dan reservasi inventori." action={<button className="icon-button" onClick={allocations.refresh}><RefreshCw size={16} /></button>} />{allocations.loading ? <Loading /> : allocations.error ? <ErrorState message={allocations.error} retry={allocations.refresh} /> : <DataTable rows={(allocations.data?.shipmentAllocations || []).filter(r => !projectId || r.project_id === projectId)} columns={[
      { key: 'id', label: 'ID', render: r => shortId(r.id) },
      { key: 'lot_id', label: 'Lot', render: r => shortId(r.lot_id) },
      { key: 'allocated_quantity', label: 'Kuantitas', render: r => `${number(r.allocated_quantity)} ${r.unit || 'MT'}` },
      { key: 'status', label: 'Status', render: r => <StatusPill value={r.status} /> },
      { key: 'idempotency_key', label: 'Idempotency', render: r => r.idempotency_key ? shortId(r.idempotency_key) : '—' },
      { key: 'created_at', label: 'Dibuat', render: r => dateTime(r.created_at) },
      { key: 'actions', label: 'Aksi', render: r => canUpdateShipping && r.status === 'active' ? <button className="text-button" onClick={() => reverse(r.id)}>Batalkan</button> : <span className="muted">—</span> },
    ]} />}</Card>
  </>;
}

function CashAdvancesPage({ projectId, onNotice }: { projectId: string; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const advances = useLoad<{ cashAdvances?: AnyRecord[]; canRequest?: boolean; canApprove?: boolean; canViewAll?: boolean }>(
    () => projectId ? get(`/cash-advances?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ cashAdvances: [], canRequest: false, canApprove: false, canViewAll: false }),
    [projectId],
  );
  const currencies = useLoad<{ currencies?: AnyRecord[] }>(() => get('/currencies'), []);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ amount: '', currencyId: '', purpose: '', advanceDate: new Date().toISOString().slice(0, 10) });
  useEffect(() => {
    const functional = currencies.data?.currencies?.find(c => c.is_functional);
    if (functional && !form.currencyId) setForm(v => ({ ...v, currencyId: functional.id }));
  }, [currencies.data, form.currencyId]);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!advances.data?.canRequest) return;
    if (!projectId) return onNotice('error', 'Pilih Project terlebih dahulu.');
    setBusy(true);
    try {
      await post('/cash-advances', { projectId, amount: Number(form.amount), currencyId: form.currencyId, purpose: form.purpose, advanceDate: form.advanceDate });
      onNotice('success', 'Cash Advance berhasil diajukan sebagai draft.');
      setOpen(false);
      setForm(v => ({ ...v, amount: '', purpose: '' }));
      advances.refresh();
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Cash Advance tidak dapat diajukan.');
    } finally { setBusy(false); }
  };

  const decide = async (row: AnyRecord, decision: 'approved' | 'rejected') => {
    if (!advances.data?.canApprove) return;
    setBusy(true);
    try {
      await patch(`/cash-advances/${row.id}/decision`, { decision });
      onNotice('success', decision === 'approved' ? 'Cash Advance disetujui.' : 'Cash Advance ditolak.');
      advances.refresh();
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Keputusan Finance gagal disimpan.');
    } finally { setBusy(false); }
  };

  return <>
    <PageTitle eyebrow="P07 FINANCE · CASH ADVANCE" title="Uang Muka Operasional"
      subtitle="Pengajuan dibuat oleh pemohon; keputusan hanya oleh Finance Project yang berbeda dari pemohon."
      actions={advances.data?.canRequest ? <ActionButton onClick={() => setOpen(v => !v)}><Plus size={15} /> Ajukan Cash Advance</ActionButton> : undefined} />
    {!projectId && <div className="inline-warning"><CircleAlert size={17} /> Pilih Project pada bagian atas untuk melihat atau mengajukan Cash Advance.</div>}
    {projectId && advances.error && <ErrorState message={advances.error} retry={advances.refresh} />}
    {projectId && advances.data && <div className="metric-grid three">
      <Metric label="Permohonan terlihat" value={number(advances.data.cashAdvances?.length || 0, 0)} icon={FileText} tone="blue" />
      <Metric label="Menunggu keputusan" value={number((advances.data.cashAdvances || []).filter(row => ['draft', 'pending'].includes(row.approval_status)).length, 0)} icon={Clock3} tone="amber" />
      <Metric label="Akses" value={advances.data.canViewAll ? 'Finance' : 'Pemohon'} foot={advances.data.canViewAll ? 'Daftar Project' : 'Permohonan sendiri'} icon={ShieldCheck} tone="slate" />
    </div>}
    {open && advances.data?.canRequest && <Card className="form-panel">
      <PanelHeading title="Ajukan uang muka" description="Identitas pemohon berasal dari akun aktif. Status pencairan dan saldo tidak dapat diubah dari formulir ini."
        action={<button className="icon-button" onClick={() => setOpen(false)}><X size={18} /></button>} />
      <form className="form-grid" onSubmit={submit}>
        <FormField label="Jumlah"><input type="number" min="0.01" step="0.01" required value={form.amount} onChange={e => setForm(v => ({ ...v, amount: e.target.value }))} /></FormField>
        <FormField label="Mata uang"><select required value={form.currencyId} onChange={e => setForm(v => ({ ...v, currencyId: e.target.value }))}>
          <option value="">Pilih mata uang</option>
          {(currencies.data?.currencies || []).map(currency => <option key={currency.id} value={currency.id}>{currency.code} — {currency.name}</option>)}
        </select></FormField>
        <FormField label="Tanggal pengajuan"><input type="date" required value={form.advanceDate} onChange={e => setForm(v => ({ ...v, advanceDate: e.target.value }))} /></FormField>
        <FormField label="Tujuan penggunaan"><textarea required minLength={3} maxLength={4000} value={form.purpose} onChange={e => setForm(v => ({ ...v, purpose: e.target.value }))} /></FormField>
        <div className="form-actions"><ActionButton variant="secondary" onClick={() => setOpen(false)}>Batal</ActionButton>
          <button className="primary-button" disabled={busy || !form.currencyId}>{busy ? 'Mengirim…' : 'Kirim Permohonan'}</button></div>
      </form>
    </Card>}
    <Card>
      <PanelHeading title="Permohonan Cash Advance"
        description={advances.data?.canViewAll ? "Daftar permohonan Project; Finance dapat memberi keputusan independen." : "Hanya permohonan yang dibuat oleh akun ini yang ditampilkan."}
        action={<button type="button" className="icon-button" onClick={advances.refresh} aria-label="Muat ulang permohonan cash advance"><RefreshCw size={16} /></button>} />
      {advances.loading ? <Loading /> : advances.error ? <ErrorState message={advances.error} retry={advances.refresh} /> :
        !projectId ? <div className="empty-state"><CircleAlert size={24} /><div className="empty-title">Project belum dipilih</div></div> :
        <DataTable rows={advances.data?.cashAdvances || []} columns={[
          { key: 'created_at', label: 'Diajukan', render: row => dateTime(row.created_at) },
          { key: 'requestor_email', label: 'Pemohon', render: row => row.requestor_email || shortId(row.requestor_id) },
          { key: 'amount', label: 'Jumlah', render: row => `${row.currency_code || '—'} ${number(row.amount)}` },
          { key: 'purpose', label: 'Tujuan', render: row => row.purpose },
          { key: 'approval_status', label: 'Persetujuan', render: row => <StatusPill value={row.approval_status} /> },
          { key: 'disbursement_status', label: 'Pencairan', render: row => <StatusPill value={row.disbursement_status} /> },
          { key: 'actions', label: 'Aksi', render: row => advances.data?.canApprove && ['draft', 'pending'].includes(row.approval_status)
            ? <div className="table-actions"><button className="text-button" disabled={busy || row.requestor_id === undefined} onClick={() => decide(row, 'approved')}>Setujui</button>
              <button className="text-button danger" disabled={busy} onClick={() => decide(row, 'rejected')}>Tolak</button></div>
            : <span className="muted">—</span> },
        ]} />}
    </Card>
    <div className="inline-warning"><ShieldCheck size={16} /> Persetujuan bukan pencairan. Pencairan, saldo, refund, dan settlement hanya berubah melalui workflow rekonsiliasi terkontrol.</div>
  </>;
}

function PaymentInstructionsPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const instructions = useLoad<{ paymentInstructions?: AnyRecord[] }>(() => get('/payment-instructions'), []);
  const concepts = [
    { name: 'RAB (anggaran)', table: 'rab', status: 'tersedia' },
    { name: 'Cost Obligation (komitmen)', table: 'cost_obligations', status: 'tersedia' },
    { name: 'Payment Obligation (kewajiban)', table: 'payment_obligations', status: 'tersedia' },
    { name: 'AP/AR Invoice', table: 'ap_invoices, ar_invoices', status: 'tersedia' },
    { name: 'Cash Advance / Schedule', table: 'cash_advances, cash_schedules', status: 'tersedia' },
    { name: 'Payment Instruction', table: 'payment_instructions', status: 'belum tersedia' },
    { name: 'Payment Execution', table: 'payments (belum ada)', status: 'disabled' },
  ];
  return <>
    <PageTitle eyebrow="P07 FINANCE" title="Instruksi Pembayaran" subtitle="Pengajuan instruksi pembayaran. Eksekusi pembayaran tetap tersedia setelah owner menyetujui data model pembayaran." actions={<ActionButton variant="secondary" disabled><Plus size={15} /> Instruksi Baru</ActionButton>} />
    <div className="inline-warning"><CircleAlert size={17} /> Eksekusi pembayaran tidak tersedia. Data model pembayaran membutuhkan persetujuan dan desain skema dari owner. Tidak ada tabel payments di Production. Instruksi pembayaran tidak dapat dibuat, diedit, atau dieksekusi sampai skema disetujui.</div>
    <div className="metric-grid three"><Metric label="Instruksi tercatat" value={number((instructions.data?.paymentInstructions || []).length, 0)} icon={FileText} tone="slate" /><Metric label="Eksekusi tersedia" value="Tidak" foot="Fail-closed" icon={CircleAlert} tone="red" /><Metric label="Skema pembayaran" value="Belum disetujui" foot="Owner approval diperlukan" icon={ShieldCheck} tone="amber" /></div>
    <Card><PanelHeading title="Status Eksekusi Pembayaran" description="Tabel payment_instructions akan tersedia setelah skema pembayaran disetujui owner." />{instructions.loading ? <Loading /> : instructions.error ? <ErrorState message={instructions.error} retry={instructions.refresh} /> : <div className="empty-state"><CircleAlert size={24} /><div className="empty-title">Belum ada instruksi pembayaran</div><div className="empty-desc">Jika skema pembayaran sudah disetujui owner, instruksi dapat diajukan melalui halaman ini.</div></div>}</Card>
    <Card><PanelHeading title="Perbedaan Konsep" description="PKE mempertahankan pemisahan antara anggaran, komitmen, kewajiban, dan pembayaran aktual." /><div className="concept-list">{concepts.map(c => <div key={c.name} className="concept-row"><div className="concept-name">{c.name}</div><div className="concept-table">{c.table}</div><div className="concept-status"><StatusPill value={c.status} /></div></div>)}</div></Card>
    <Card><PanelHeading title="Alur yang Telah Disetujui" description="Eksekusi pembayaran akan tersedia setelah skema dan owner approval selesai." /><ol className="workflow-list"><li>Request instruksi pembayaran → validasi → approval → Payment Instruction</li><li>Executor Acknowledgement → External Manual Execution → Evidence Upload</li><li>Finance Verification → Reconciliation → Accounting Journal</li><li>Setiap tahapan tercatat pada tabel Production yang sah</li></ol><div className="inline-warning"><CircleAlert size={16} /> Jangan membuat tabel payments secara sepihak, jangan menandai kewajiban sebagai paid tanpa bukti settlement, dan jangan mengeksekusi transfer bank dari sistem ini.</div></Card>
  </>;
}

function BuyerWorkspacePage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const [projects,setProjects]=useState<AnyRecord[]>([]);
  const [documents,setDocuments]=useState<AnyRecord[]>([]);
  const [documentsUnavailable,setDocumentsUnavailable]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{let active=true;setLoading(true);setError('');
    const load=()=>Promise.all([
      get<{shipments?:AnyRecord[];identityMapped?:boolean;accessGranted?:boolean}>('/buyer/shipments'),
      get<{documents?:AnyRecord[]}>('/buyer/documents').catch(()=>({documents:[],unavailable:true}))
    ]).then(([result,shared])=>{if(!active)return;setProjects(Array.isArray(result.shipments)?result.shipments:[]);setDocuments(Array.isArray(shared.documents)?shared.documents:[]);setDocumentsUnavailable((shared as AnyRecord).unavailable===true);if(result.identityMapped===false)setError('Identitas Buyer belum dipetakan ke entitas Buyer.');else if(result.accessGranted===false)setError('Akses Buyer belum diberikan atau sudah kedaluwarsa. Hubungi Admin untuk verifikasi visibility grant.');else setError('');})
      .catch(e=>{if(active){setDocuments([]);setDocumentsUnavailable(true);setError(e instanceof Error?e.message:'Buyer access belum tersedia.');}})
      .finally(()=>{if(active)setLoading(false);});
    void load();
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load();},15000);
    const onFocus=()=>{void load();};
    window.addEventListener('focus',onFocus);
    return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',onFocus);};
  },[projectId]);
  const selected=projects.find(p=>p.id===projectId)||projects[0];
  return <div className="buyer-workspace">
    <PageTitle eyebrow="BUYER PORTAL · EXTERNAL VIEW" title="Buyer Project Overview" subtitle="Satu workspace untuk melihat project, komitmen kontrak, dokumen, dan status pengiriman yang dibagikan kepada Buyer." actions={manualTrialRequested ? (activeUser?.isAdmin === true || activeUser?.platformAdmin === true || activeUser?.isTrainer === true || activeUser?.roleCode === 'trainer' ? <button type="button" className="secondary-button" onClick={() => { const url = new URL(window.location.href); url.pathname = '/'; url.searchParams.set('pkeBuyerTrial', '1'); const tab = window.open(url.toString(), '_blank'); if (!tab) onNotice('error', 'Tab Buyer Trial tidak terbuka. Izinkan pop-up untuk localhost lalu coba kembali.'); else { try { tab.opener = null; } catch { /* the isolated tab already has its own sessionStorage copy */ } onNotice('success', 'Buyer Trial dibuka pada tab terpisah. Sesi Admin/Trainer ini tetap aktif.'); } }}><Users size={16} /> Simulasikan sebagai Buyer</button> : <button type="button" className="secondary-button" onClick={async () => { try { await authClient.signOut(); window.close(); } catch { onNotice('error','Sesi Buyer Trial belum dapat ditutup.'); } }}>Tutup Buyer Trial</button>) : undefined} />
    {manualTrialRequested && activeUser?.isAdmin !== true && activeUser?.platformAdmin !== true && <div className="inline-warning"><CheckCircle2 size={17}/> MODE SIMULASI — BUYER · Data sintetis terisolasi. Tidak ada akses atau perubahan data Production.</div>}
    {error&&<div className="inline-warning"><CircleAlert size={17}/> Akses Buyer belum tersedia: {error}. Mapping identitas dilakukan server-side; Buyer ID tidak diterima dari URL atau input client.</div>}
    <div className="buyer-portal-summary">
      <div className="buyer-portal-summary__intro"><span className="buyer-portal-eyebrow">YOUR EXPORT PORTFOLIO</span><h2>{loading?'Memuat project…':error?'Access needs review':projects.length?'Project aktif Anda':'Belum ada project'}</h2><p>{error?'Data disembunyikan sampai mapping identitas tervalidasi.':projects.length?'Pantau progress dan informasi yang secara eksplisit dibagikan untuk kontrak Anda.':'Project akan muncul setelah PM menghubungkan Buyer ke basis komersial dan project.'}</p></div>
      <div className="buyer-portal-summary__metrics"><div><strong>{loading?'—':projects.length}</strong><span>Project linked</span></div><div><strong>{loading?'—':projects.reduce((n,p)=>n+(Array.isArray(p.milestones)?p.milestones.length:0),0)}</strong><span>Verified milestones</span></div><div><strong>{loading||documentsUnavailable?'—':documents.length}</strong><span>Documents shared</span></div></div>
    </div>
    <div className="buyer-portal-grid">
      <Card><PanelHeading title="Your Projects" description="Project list dibatasi oleh entity Buyer yang terverifikasi." />
        {loading?<div className="empty-state">Memuat project Buyer…</div>:error?<div className="empty-state">Project disembunyikan karena akses belum terverifikasi.</div>:projects.length?<div className="buyer-project-list">{projects.map(p=><article className={selected?.id===p.id?'buyer-project-card buyer-project-card--selected':'buyer-project-card'} key={p.id}><div className="buyer-project-card__top"><span className="buyer-project-status">{p.status||'status unavailable'}</span><small>{p.id}</small></div><h3>{p.projectName||p.name||shortId(p.id)}</h3><div className="buyer-project-facts"><div><span>Contract quantity</span><strong>{number(p.targetQuantity)} {p.settlementUnit||'unit'}</strong></div><div><span>Destination</span><strong>{p.exportCountryCode||'Not specified'}</strong></div><div><span>Project manager</span><strong>{p.pmName||'Assigned PM'}</strong></div><div><span>Commercial reference</span><strong>{p.contractReference||p.basisReference||'Not shared'}</strong></div></div><div className="buyer-project-card__footer"><span><CheckCircle2 size={14}/> Buyer access verified</span><span>Project details are read-only</span></div></article>)}</div>:<div className="buyer-portal-empty"><BriefcaseBusiness size={26}/><strong>No project shared yet</strong><p>When your PM creates and links a project to your Buyer entity, it will appear here.</p></div>}
      </Card>
      <div className="buyer-portal-side"><Card><PanelHeading title="Shipment & milestones" description="Verified operational updates shared for the selected contract."/><div className="buyer-portal-timeline">{(selected?.milestones||[]).length?(selected.milestones as AnyRecord[]).map((m:any)=><article className="buyer-portal-milestone" key={m.id}><div className="buyer-portal-milestone__marker"><CheckCircle2 size={16}/></div><div><strong>{m.label||m.eventType||'Operational milestone'}</strong><span>{m.status==='verified'?'Verified by project review':'Status: '+(m.status||'unavailable')}</span><small>{m.eventAt?dateTime(m.eventAt):'Event time unavailable'} · Server receipt {m.serverReceivedAt?dateTime(m.serverReceivedAt):'unavailable'}{m.quantity!==null&&m.quantity!==undefined?' · '+number(m.quantity)+' '+(m.unitCode||'unit'):''}</small></div></article>):<div className="buyer-portal-empty"><Truck size={25}/><strong>No verified milestones yet</strong><p>New field updates appear after the server receives them and an authorized reviewer accepts them. Offline drafts and unreviewed submissions are never shown as confirmed progress.</p></div>}</div><div className="buyer-portal-refresh-note">Updates refresh automatically while this tab is open.</div></Card><Card><PanelHeading title="Shared documents" description="Only approved, verified Project documents explicitly shared with your Buyer identity."/>
        {loading?<div className="empty-state">Memuat dokumen bersama…</div>:documentsUnavailable?<div className="buyer-portal-empty"><FileCheck2 size={25}/><strong>Dokumen belum tersedia</strong><p>Proyeksi dokumen belum aktif atau akses dokumen belum dapat diverifikasi. Informasi shipment tetap dimuat secara terpisah.</p></div>:error?<div className="buyer-portal-empty"><FileCheck2 size={25}/><strong>Dokumen disembunyikan</strong><p>Akses dokumen belum dapat diverifikasi.</p></div>:documents.length?<div className="stack-list">{documents.map((doc:AnyRecord)=><article className="list-row" key={doc.id}><strong>{doc.documentCode||doc.filename||'Export document'}</strong><p>{doc.filename||'Shared export document'} · v{doc.versionNo||1}{doc.expiryDate?' · Berlaku sampai '+dateTime(doc.expiryDate):''}</p><small>Disetujui {doc.reviewedAt?dateTime(doc.reviewedAt):'—'}</small>{doc.canDownload===true?<button type="button" className="secondary-button" onClick={async()=>{try{const result=await get<{downloadUrl?:string}>('/buyer/documents/'+encodeURIComponent(doc.id)+'/download');if(!result.downloadUrl)throw new Error('Tautan unduhan tidak tersedia.');const link=document.createElement('a');link.href=result.downloadUrl;link.target='_blank';link.rel='noopener noreferrer';link.click();}catch(e){onNotice('error',e instanceof Error?e.message:'Unduhan dokumen ditolak.');}}}>Unduh dokumen</button>:<span className="muted">Hanya dapat dilihat · izin unduh belum diberikan</span>}</article>)}</div>:<div className="buyer-portal-empty"><FileCheck2 size={25}/><strong>No documents shared</strong><p>Dokumen akan muncul setelah PM memberikan grant dokumen dan dokumen berstatus approved serta terverifikasi.</p></div>}
      </Card><Card><PanelHeading title="Need assistance?" description="Contact your assigned project manager."/><div className="buyer-portal-contact"><Users size={17}/><span>{selected?.pmName||'Project Manager'}<small>{selected?.pmEmail||'Contact details will appear with project assignment.'}</small></span></div></Card></div>
    </div>
  </div>;
}

function SupplierWorkspacePage({ projectId, onNotice }: { projectId: string; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const [projects,setProjects]=useState<AnyRecord[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  useEffect(()=>{let active=true;setLoading(true);setError('');
    get<{shipments?:AnyRecord[];identityMapped?:boolean}>('/supplier/shipments').then(result=>{if(active){setProjects(Array.isArray(result.shipments)?result.shipments:[]);if(result.identityMapped===false)setError('Identitas Supplier belum dipetakan ke entitas Supplier.');}})
      .catch(e=>{if(active)setError(e instanceof Error?e.message:'Supplier access belum tersedia.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[projectId]);
  return <>
    <PageTitle eyebrow="SUPPLIER PORTAL" title="Workspace Supplier / PKS" subtitle="Ringkasan Project yang secara eksplisit terkait dengan Supplier entity terverifikasi." />
    {error&&<div className="inline-warning"><CircleAlert size={17}/> Akses Supplier belum tersedia: {error}</div>}
    <div className="metric-grid three"><Metric label="Project terhubung" value={loading?'…':String(projects.length)} foot="Supplier linkage server-side" icon={Building2} tone="navy" /><Metric label="Produk & Kapasitas" value="—" foot="Belum ada data supplier product" icon={Boxes} tone="blue" /><Metric label="Alokasi" value="—" foot="Belum ada data alokasi sintetis" icon={PackageCheck} tone="green" /></div>
    <Card><PanelHeading title="Project Supplier" description="Project yang memiliki Supplier linkage eksplisit." />
      {loading?<div className="empty-state">Memuat Project…</div>:error?<div className="empty-state">Data tidak ditampilkan karena otorisasi belum tersedia.</div>:projects.length?<div className="stack-list">{projects.map(p=><div className="list-row" key={p.id}><strong>{p.projectName||p.name||shortId(p.id)}</strong><p>{p.status} · Target {number(p.targetQuantity)} {p.settlementUnit||''}</p><small>Negara ekspor: {p.exportCountryCode||'Belum ditentukan'} · Project ID {shortId(p.id)}</small></div>)}</div>:<div className="empty-state"><CircleAlert size={24}/><div className="empty-title">Belum ada Project terhubung</div><div className="empty-desc">Project hanya ditampilkan setelah Supplier linkage ditetapkan.</div></div>}
    </Card>
    <Card><PanelHeading title="Profil Supplier, Produk, Kapasitas & Alokasi" description={manualTrialRequested ? "Data ini belum tersedia dalam synthetic dataset." : "Profil fasilitas, produk, kapasitas, dan alokasi stok belum diaktifkan."} /><div className="empty-state">{manualTrialRequested ? "Profil fasilitas, produk, kapasitas, dan alokasi stok belum diaktifkan pada Manual Trial." : "Profil supplier, produk, kapasitas, dan alokasi stok akan tersedia setelah integrasi supplier master data diaktifkan."}</div></Card>
  </>;
}

function TransporterWorkspacePage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const trips=useLoad<{truckTrips?:AnyRecord[]}>(()=>projectId?get(`/truck-trips?projectId=${encodeURIComponent(projectId)}`):Promise.resolve({truckTrips:[]}),[projectId]);
  const [selectedTripId,setSelectedTripId]=useState('');
  const [eventType,setEventType]=useState('checkpoint');
  const [description,setDescription]=useState('');
  const [receiptQuantity,setReceiptQuantity]=useState('25');
  const events=useLoad<{trackingEvents?:AnyRecord[]}>(()=>selectedTripId?get(`/tracking-events/trip/${encodeURIComponent(selectedTripId)}`):Promise.resolve({trackingEvents:[]}),[selectedTripId]);
  const tripRows=trips.data?.truckTrips||[];
  useEffect(()=>{if(!tripRows.some(trip=>trip.id===selectedTripId))setSelectedTripId(tripRows[0]?.id||'');},[tripRows,selectedTripId]);
  const role=String(activeUser?.role||'');
  const canRecord=['transporter','driver','field_manager'].includes(role)||activeUser?.projectPermissions?.includes('record_truck_trips')===true;
  const canVerify=role==='checker'||activeUser?.projectPermissions?.includes('verify_checkpoints')===true;
  const canReceive=['warehouse_manager','warehouse_officer'].includes(role)||activeUser?.projectPermissions?.includes('warehouse.receipt.create')===true;
  const submitEvent=async(event:FormEvent)=>{
    event.preventDefault();
    if(!selectedTripId||!description.trim())return;
    try{
      if(eventType==='receipt'){
        const result=await post<{warehouseReceipt?:AnyRecord}>('/warehouse-receipts',{projectId,tripId:selectedTripId,quantity:Number(receiptQuantity),unit:'MT',idempotencyKey:crypto.randomUUID(),notes:description.trim()});
        const receipt=result.warehouseReceipt;
        onNotice(receipt?.status==='received'?'success':'info',receipt?.status==='received'?'Penerimaan sintetis tercatat dan sesuai toleransi kuantitas.':'Penerimaan tercatat tetapi selisih kuantitas memerlukan review independen.');
      }else{
        await post('/tracking-events',{projectId,tripId:selectedTripId,eventType,description:description.trim()});
        onNotice('success','Event perjalanan sintetis berhasil dicatat. Tidak menggunakan GPS atau bukti perangkat.');
      }
      setDescription('');
      await trips.refresh();await events.refresh();
    }catch(error){onNotice('error',error instanceof Error?error.message:'Event perjalanan gagal dicatat.');}
  };
  const refresh=()=>{trips.refresh();events.refresh();};
  return <>
    <PageTitle eyebrow={manualTrialRequested?'TRANSPORTER PORTAL · SIMULATION ONLY':'TRANSPORTER PORTAL'} title="Workspace Transporter" subtitle={manualTrialRequested?'Latihan trip dan checkpoint menggunakan data sintetis terisolasi.':'Trip, penugasan, checkpoint, dan status pengiriman sesuai otorisasi akun.'} actions={<ActionButton variant="secondary" onClick={refresh}><RefreshCw size={16}/> Segarkan</ActionButton>}/>
    {manualTrialRequested&&<div className="inline-warning"><CircleAlert size={17}/> SIMULATION ONLY — tanpa GPS perangkat, foto bukti, Neon, atau penyimpanan file.</div>}
    {trips.loading?<Loading/>:trips.error?<ErrorState message={trips.error} retry={trips.refresh}/>:<>
      <div className="metric-grid three">
        <Metric label="Trip terlihat" value={number(tripRows.length,0)} foot="Hanya trip dalam cakupan akun" icon={Truck} tone="navy"/>
        <Metric label="Checkpoint / event" value={number(tripRows.reduce((n,trip)=>n+(Array.isArray(trip.trackingEvents)?trip.trackingEvents.length:0),0),0)} foot="Event tercatat pada trip yang terlihat" icon={MapPin} tone="blue"/>
        <Metric label="Status tiba" value={number(tripRows.filter(trip=>trip.status==='arrived').length,0)} foot="Trip yang telah mencatat arrival" icon={CheckCircle2} tone="green"/>
      </div>
      <Card><PanelHeading title="Trip ditugaskan" description="Data diturunkan dari assignment transporter/driver; bukan daftar global."/>
        {tripRows.length===0?<EmptyState title="Belum ada trip yang ditugaskan" desc="Trip lain tidak ditampilkan kepada akun ini. Jika Anda dispatcher atau Transport Manager, periksa assignment Project."/>:
          <div className="stack-list">{tripRows.map(trip=><button type="button" key={trip.id} className={selectedTripId===trip.id?'list-row active':'list-row'} onClick={()=>setSelectedTripId(trip.id)}><strong>{trip.trip_code||trip.id}</strong><span>{trip.vehicle_registration||'Kendaraan belum ditetapkan'} · {trip.origin_label||'—'} → {trip.destination_label||'—'}</span><small>{number(trip.planned_quantity)} {trip.quantity_unit||'MT'} · <StatusPill value={trip.status}/></small></button>)}</div>}
      </Card>
      {selectedTripId&&<Card><PanelHeading title="Checkpoint & event perjalanan" description="Catatan dibuat oleh persona yang sedang masuk dan terikat pada trip yang ditugaskan."/>
        {events.loading?<Loading/>:events.error?<ErrorState message={events.error} retry={events.refresh}/>:<div className="stack-list">{(events.data?.trackingEvents||[]).map(event=><div className="list-row" key={event.id}><strong>{String(event.event_type||'event').replaceAll('_',' ')}</strong><span>{event.description}</span><small>{event.recorded_at?new Date(event.recorded_at).toLocaleString('id-ID'):'—'} · {event.actor_user_id||'—'}</small></div>)}{!(events.data?.trackingEvents||[]).length&&<EmptyState title="Belum ada event perjalanan" desc="Catat departure, checkpoint, arrival, atau exception sesuai kewenangan persona."/>}</div>}
        {(canRecord||canVerify||canReceive)&&<form className="form-grid" onSubmit={submitEvent}>
          <FormField label="Jenis event"><select value={eventType} onChange={e=>setEventType(e.target.value)}>{canRecord&&<><option value="departure">Departure</option><option value="checkpoint">Checkpoint</option><option value="arrival">Arrival</option><option value="weighbridge">Weighbridge</option><option value="exception">Exception</option></>}{canVerify&&<option value="checkpoint_verified">Verifikasi checkpoint (Checker)</option>}{canReceive&&<option value="receipt">Penerimaan gudang (Warehouse)</option>}</select></FormField>
          {canReceive&&eventType==='receipt'&&<FormField label="Jumlah diterima (MT)"><input type="number" min="0.001" max="37.5" step="0.001" value={receiptQuantity} onChange={e=>setReceiptQuantity(e.target.value)}/></FormField>}
          <FormField label="Catatan event" wide><textarea value={description} onChange={e=>setDescription(e.target.value)} maxLength={1000} required placeholder="Tuliskan catatan simulasi perjalanan…"/></FormField>
          <div className="form-actions"><button className="primary-button" type="submit" disabled={!description.trim()}>Catat event sintetis</button></div>
        </form>}
      </Card>}
    </>}
  </>;
}

function WarehouseWorkspacePage({ projectId, onNotice }: { projectId: string; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const receipts = useLoad<{ warehouseReceipts?: AnyRecord[] }>(
    () => projectId ? get(`/warehouse-receipts?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ warehouseReceipts: [] }),
    [projectId],
  );
  const lots = useLoad<{ inventoryLots?: AnyRecord[]; unavailable?: boolean }>(
    () => projectId && !manualTrialRequested ? get(`/inventory-lots?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ inventoryLots: [], unavailable: manualTrialRequested }),
    [projectId],
  );
  const movements = useLoad<{ inventoryMovements?: AnyRecord[]; unavailable?: boolean }>(
    () => projectId && !manualTrialRequested ? get(`/inventory-movements?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ inventoryMovements: [], unavailable: manualTrialRequested }),
    [projectId],
  );
  const receiptRows = receipts.data?.warehouseReceipts || [];
  const lotRows = lots.data?.inventoryLots || [];
  const movementRows = movements.data?.inventoryMovements || [];
  const needsReview = receiptRows.filter(row => ['pending', 'requires_review', 'exception'].includes(String(row.status || '').toLowerCase())).length;
  const refresh = () => { receipts.refresh(); lots.refresh(); movements.refresh(); };
  return <>
    <PageTitle eyebrow={manualTrialRequested ? 'WAREHOUSE PORTAL · SIMULATION ONLY' : 'WAREHOUSE PORTAL'} title="Workspace Gudang" subtitle="Pantau penerimaan, lot inventori, dan pergerakan stok dalam Project yang dipilih." actions={<ActionButton variant="secondary" onClick={refresh}><RefreshCw size={16}/> Segarkan</ActionButton>} />
    {manualTrialRequested && <div className="inline-warning"><CircleAlert size={17}/> SIMULATION ONLY — penerimaan dapat terlihat dari trip sintetis yang ditugaskan. Lot inventori dan pergerakan stok belum disimulasikan; tidak ada data Neon Production yang diubah.</div>}
    <div className="metric-grid three">
      <Metric label="Penerimaan tercatat" value={receipts.loading ? '…' : number(receiptRows.length, 0)} foot="Receipt dalam cakupan akun / Project" icon={PackageCheck} tone="navy" />
      <Metric label="Perlu review" value={receipts.loading ? '…' : number(needsReview, 0)} foot="Status pending atau exception" icon={ClipboardCheck} tone="amber" />
      <Metric label="Lot inventori" value={lots.loading ? '…' : lots.data?.unavailable ? '—' : number(lotRows.length, 0)} foot={lots.data?.unavailable ? 'Belum tersedia pada Manual Trial' : 'Lot pada Project terpilih'} icon={Boxes} tone="blue" />
    </div>
    <Card>
      <PanelHeading title="Penerimaan Gudang" description="Penerimaan ditampilkan setelah server mencatat receipt; status review tetap dibedakan dari status diterima." action={<button className="icon-button" onClick={receipts.refresh}><RefreshCw size={16}/></button>} />
      {receipts.loading ? <Loading/> : receipts.error ? <ErrorState message={receipts.error} retry={receipts.refresh}/> : receiptRows.length ? <div className="stack-list">{receiptRows.map(row => <div className="list-row" key={row.id}><strong>{row.receipt_code || shortId(row.id)}</strong><span>{number(row.received_quantity ?? row.quantity)} {row.unit || 'MT'} · Trip {shortId(row.trip_id || row.truck_trip_id)}</span><small>{row.received_at || row.created_at ? dateTime(row.received_at || row.created_at) + ' · ' : ''}<StatusPill value={row.status || 'pending'}/></small>{row.exception_reason && <small>Catatan: {row.exception_reason}</small>}</div>)}</div> : <EmptyState title="Belum ada penerimaan" desc="Receipt akan muncul setelah penerimaan dicatat oleh persona Gudang yang berwenang dan masuk ke cakupan Project ini."/>}
    </Card>
    <Card>
      <PanelHeading title="Lot Inventori" description="Lot yang berasal dari penerimaan sah atau pembukaan stok yang tercatat." action={!lots.data?.unavailable && <button className="icon-button" onClick={lots.refresh}><RefreshCw size={16}/></button>} />
      {lots.data?.unavailable ? <div className="empty-state"><CircleAlert size={22}/><div className="empty-title">Belum tersedia pada simulasi</div><div className="empty-desc">Manual Trial belum membuat lot inventori. Tampilan ini tidak menganggap receipt sebagai stok tersedia.</div></div> : lots.loading ? <Loading/> : lots.error ? <ErrorState message={lots.error} retry={lots.refresh}/> : lotRows.length ? <div className="stack-list">{lotRows.map(row => <div className="list-row" key={row.id}><strong>{row.lot_code || row.code || shortId(row.id)}</strong><span>{number(row.quantity)} {row.unit || 'MT'} · {row.location || 'Lokasi belum dicatat'}</span><small><StatusPill value={row.status || 'status unavailable'}/></small></div>)}</div> : <EmptyState title="Belum ada lot" desc="Lot hanya ditampilkan setelah dibuat melalui proses penerimaan atau inventory movement yang sah."/>}
    </Card>
    <Card>
      <PanelHeading title="Gerakan Stok" description="Mutasi stok yang tercatat dan terikat pada Project." action={!movements.data?.unavailable && <button className="icon-button" onClick={movements.refresh}><RefreshCw size={16}/></button>} />
      {movements.data?.unavailable ? <div className="empty-state"><CircleAlert size={22}/><div className="empty-title">Belum tersedia pada simulasi</div><div className="empty-desc">Manual Trial belum mensimulasikan inventory movement. Tidak ada saldo stok yang diinferensikan dari trip atau receipt.</div></div> : movements.loading ? <Loading/> : movements.error ? <ErrorState message={movements.error} retry={movements.refresh}/> : movementRows.length ? <div className="stack-list">{movementRows.map(row => <div className="list-row" key={row.id}><strong>{String(row.movement_type || 'movement').replaceAll('_', ' ')}</strong><span>{number(row.quantity)} {row.unit || 'MT'} · {row.source_location || '—'} → {row.destination_location || '—'}</span><small>{row.created_at ? dateTime(row.created_at) + ' · ' : ''}<StatusPill value={row.status || 'status unavailable'}/></small></div>)}</div> : <EmptyState title="Belum ada gerakan stok" desc="Gerakan stok hanya muncul setelah transaksi tercatat dan lolos validasi server."/>}
    </Card>
  </>;
}

function FunderWorkspacePage({ projectId, onNotice }: { projectId: string; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const reports = useLoad<{ reports?: AnyRecord[] }>(
    () => projectId
      ? get(`/funder/shared-reports?projectId=${encodeURIComponent(projectId)}`)
      : Promise.resolve({ reports: [] }),
    [projectId],
  );
  return <>
    <PageTitle eyebrow="FUNDER PORTAL" title="Workspace Funder" subtitle="Konteks Project dasar dan hanya artefak laporan yang dibagikan secara eksplisit kepada akun Funder ini." />
    <div className="metric-grid three"><Metric label="Dana dialokasikan" value="—" foot="Hanya tersedia melalui funding agreement yang disetujui." icon={Wallet} tone="navy" /><Metric label="Drawdown" value="—" foot="Tidak ada akses ke transaksi Finance internal." icon={ArrowDownRight} tone="blue" /><Metric label="Laporan dibagikan" value={String(reports.data?.reports?.length ?? 0)} foot="Artefak aktif yang dibagikan untuk Project terpilih." icon={Flag} tone="green" /></div>
    <Card><PanelHeading title="Dana & Milestone" description="Ringkasan dana dan milestone tidak dibuka dari data Finance internal." /><div className="empty-state"><CircleAlert size={24} /><div className="empty-title">Belum ada funding agreement view</div><div className="empty-desc">Data hanya akan muncul melalui artefak atau milestone yang disetujui dan dibagikan secara eksplisit.</div></div></Card>
    <Card><PanelHeading title="Laporan yang Dibagikan" description="Hanya report run completed yang dibagikan kepada akun Funder ini oleh pengelola Project." />
      {reports.loading ? <Loading /> : reports.error ? <ErrorState message={reports.error} retry={reports.refresh} /> : (reports.data?.reports || []).length === 0
        ? <EmptyState title="Belum ada laporan yang dibagikan" desc="PM atau pengelola Project dapat membagikan artefak laporan yang telah selesai." />
        : <div className="stack-list">{(reports.data?.reports || []).map(report => <Card key={report.id}>
            <PanelHeading title={String(report.templateId || 'Laporan Project')} description={`Dibagikan ${dateTime(report.sharedAt)} · dibuat ${dateTime(report.generatedAt)}`} />
            <div className="insight-grid"><div><span>Status artefak</span><strong>Completed</strong></div><div><span>Versi template</span><strong>{String(report.templateVersion || '—')}</strong></div><div><span>File reference</span><strong>{String(report.fileReference || '—')}</strong></div></div>
            {report.reportPayload && <JsonSummary data={report.reportPayload} />}
          </Card>)}</div>}
    </Card>
  </>;
}

function ProjectOptions() {
  const { data } = useLoad<{ projects?: AnyRecord[] }>(() => get('/projects'), []);
  return <>{(data?.projects || []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</>;
}

function CompliancePage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const can = (permission: string) => hasProjectPermission(permission, activeUser);
  const canViewDocuments = can('documents.view');
  const canCreateDocuments = can('documents.create') && canViewDocuments;
  const canUpdateDocuments = can('documents.update') && canViewDocuments;
  const canAdminRegulatory = activeUser?.platformAdmin === true;
  const canViewRegulatorySources = can('regulatory.source.view') || canAdminRegulatory;
  const canViewRegulatoryRules = can('regulatory.rule.view') || can('regulatory.rule.manage');
  const canViewRegulatoryDocuments = can('regulatory.document.view') || can('regulatory.document.manage');
  const canAssessRegulatory = can("compliance.assess") && Boolean(projectId);
  const knowledge = useLoad<{ regulatoryKnowledge?: AnyRecord[] }>(() => canAdminRegulatory ? get('/regulatory-knowledge') : Promise.resolve({ regulatoryKnowledge: [] }), [canAdminRegulatory]);
  const packs = useLoad<{ countryPacks?: AnyRecord[] }>(() => canAdminRegulatory ? get('/country-packs') : Promise.resolve({ countryPacks: [] }), [canAdminRegulatory]);
  const requirements = useLoad<{ documentRequirements?: AnyRecord[] }>(() => projectId && canViewDocuments ? get(`/projects/${encodeURIComponent(projectId)}/document-requirements`) : Promise.resolve({}), [projectId, canViewDocuments]);
  const docs = useLoad<{ documents?: AnyRecord[] }>(() => projectId && canViewDocuments ? get(`/projects/${encodeURIComponent(projectId)}/documents`) : Promise.resolve({}), [projectId, canViewDocuments]);
  const storage = useLoad<{ available: boolean; bucket: string; reason?: string }>(() => canCreateDocuments ? get('/storage/status') : Promise.resolve({ available: false, bucket: 'pke-private-documents', reason: 'Permission documents.create tidak tersedia.' }), [canCreateDocuments]);
  const [showForm, setShowForm] = useState(false); const [busy, setBusy] = useState(false);
  const [doc, setDoc] = useState({ projectRequirementId: '', originalFilename: '', mimeType: '', sha256Checksum: '', expiryDate: '', notes: '', objectKey: '', contentLength: 0 });
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [check, setCheck] = useState({ entityType: 'shipment', entityId: '' });
  const [checkResult, setCheckResult] = useState<AnyRecord | null>(null);
  const [editDocId, setEditDocId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState('');

  const saveDoc = async (e: FormEvent) => {
    e.preventDefault(); if (!canCreateDocuments) return onNotice('error', 'Permission documents.create diperlukan.'); setBusy(true);
    try {
      if (!doc.objectKey || !doc.contentLength || !doc.sha256Checksum) throw new Error('Unggah file terlebih dahulu.');
      await post(`/projects/${encodeURIComponent(projectId)}/documents`, {
        projectRequirementId: doc.projectRequirementId, fileReference: doc.objectKey, objectKey: doc.objectKey,
        originalFilename: doc.originalFilename, mimeType: doc.mimeType, contentLength: doc.contentLength,
        sha256Checksum: doc.sha256Checksum, expiryDate: doc.expiryDate || undefined, notes: doc.notes || undefined,
      });
      onNotice('success', 'Referensi dokumen berhasil tercatat.'); setShowForm(false); docs.refresh(); requirements.refresh();
      setDoc({ projectRequirementId: '', originalFilename: '', mimeType: '', sha256Checksum: '', expiryDate: '', notes: '', objectKey: '', contentLength: 0 });
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Dokumen gagal dicatat.'); }
    finally { setBusy(false); }
  };
  const requestUpload = async () => {
    if (!canCreateDocuments || !uploadFile || !projectId || !doc.projectRequirementId) return onNotice('error', 'Pilih persyaratan dokumen Project sebelum mengunggah file.');
    setUploadBusy(true);
    try {
      const digest = await crypto.subtle.digest('SHA-256', await uploadFile.arrayBuffer());
      const checksum = Array.from(new Uint8Array(digest)).map(byte => byte.toString(16).padStart(2, '0')).join('');
      const safeName = uploadFile.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-120) || 'document';
      const objectKey = `projects/${projectId}/documents/${doc.projectRequirementId}/${crypto.randomUUID()}-${safeName}`;
      const { upload } = await post<{ upload: { uploadUrl: string } }>('/storage/presigned-upload', {
        objectKey, mimeType: uploadFile.type || 'application/octet-stream', contentLength: uploadFile.size, filename: uploadFile.name,
      });
      const response = await fetch(upload.uploadUrl, { method: 'PUT', body: uploadFile, headers: { 'Content-Type': uploadFile.type || 'application/octet-stream' } });
      if (!response.ok) throw new Error(`Penyimpanan menolak unggahan (HTTP ${response.status}).`);
      setDoc(v => ({ ...v, objectKey, contentLength: uploadFile.size, sha256Checksum: checksum, originalFilename: uploadFile.name, mimeType: uploadFile.type || 'application/octet-stream' }));
      onNotice('success', 'File berhasil diunggah. Server akan memverifikasi ulang SHA-256 sebelum registrasi.');
      setUploadFile(null);
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Unggah file gagal.'); }
    finally { setUploadBusy(false); }
  };

  const updateDocStatus = async (id: string) => {
    if (!canUpdateDocuments || !editStatus) return;
    setBusy(true);
    try {
      await patch(`/documents/${encodeURIComponent(id)}`, { status: editStatus, notes: '' });
      onNotice('success', `Status dokumen diperbarui menjadi ${editStatus}.`);
      docs.refresh(); requirements.refresh();
      setEditDocId(null); setEditStatus('');
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gagal memperbarui status dokumen.'); }
    finally { setBusy(false); }
  };

  const runCheck = async (e: FormEvent) => {
    e.preventDefault();
    if (!canAssessRegulatory) return onNotice('error', 'Permission compliance.assess pada Project aktif diperlukan.');
    if (!check.entityId.trim()) return onNotice('error', 'ID entitas wajib diisi.');
    setBusy(true);
    try {
      const body = { entityType: 'shipment', entityId: check.entityId.trim() };
      const result = await post<{ assessment: AnyRecord; results: AnyRecord[]; ruleCount: number; disclaimer: string }>(
        `/projects/${encodeURIComponent(projectId)}/regulatory-assessments`, body,
      );
      setCheckResult({ ...result.assessment, results: result.results, ruleCount: result.ruleCount, message: result.disclaimer });
      onNotice('success', 'Assessment regulasi tersimpan. Periksa hasil dan status review manusia.');
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Pemeriksaan tidak dapat dibuat.'); }
    finally { setBusy(false); }
  };

  const statusLabel = (status: string) => {
    const labels: Record<string, string> = {
      uploaded: 'Uploaded', under_review: 'Under review', approved: 'Approved',
      rejected: 'Rejected', expired: 'Expired', superseded: 'Superseded',
      pending: 'Required', waived: 'Waived', not_applicable: 'Not applicable',
      completed: 'Completed',
    };
    return labels[status] || status;
  };

  const requirementRows = (requirements.data?.documentRequirements || []).map((r: any) => {
    const projectDocs = (docs.data?.documents || []).filter((d: any) => d.projectRequirementId === r.id);
    const latest = projectDocs.length ? projectDocs[0] : null;
    return {
      ...r,
      latestDocument: latest,
      documentStatus: latest ? latest.status : (r.is_required ? 'missing' : 'not_required'),
    };
  });

  return <>
    <PageTitle eyebrow="EXPORT COMPLIANCE" title="Dokumen & kepatuhan" subtitle="Persyaratan dokumen dan status siklus hidup sesuai hak akses Project." actions={<>{canCreateDocuments && <ActionButton onClick={() => setShowForm(v => !v)}><Plus size={16} /> Catat dokumen</ActionButton>}</>} />
    {canCreateDocuments && !storage.data?.available && <div className="inline-warning"><CircleAlert size={17} /> Penyimpanan objek pribadi ({storage.data?.bucket || 'pke-private-documents'}) belum tersedia: {storage.data?.reason || 'Kredensial server belum dikonfigurasi.'}. Unggah file fisik dinonaktifkan sampai kredensial penyimpanan disediakan.</div>}
    {canViewDocuments && <div className="metric-grid"><Metric label="Dokumen tercatat" value={number(docs.data?.documents?.length || 0, 0)} icon={FileCheck2} tone="amber" /></div>}
    {showForm && canCreateDocuments && <Card className="form-panel"><PanelHeading title="Catat referensi dokumen" description="Pilih persyaratan dokumen proyek dan berikan referensi berkas, checksum SHA-256, dan metadata. Unggah file fisik melalui penyimpanan pribadi saat tersedia." action={<button className="icon-button" onClick={() => setShowForm(false)}><X size={18} /></button>} /><form className="form-grid" onSubmit={saveDoc}>
      <FormField label="Persyaratan dokumen proyek"><select value={doc.projectRequirementId} onChange={e => setDoc(v => ({ ...v, projectRequirementId: e.target.value }))} required>{(requirements.data?.documentRequirements || []).map((r: any) => <option key={r.id} value={r.id}>{r.documentCode} · {r.countryName} ({r.status})</option>)}</select></FormField>
      <FormField label="Nama berkas asli"><input value={doc.originalFilename} onChange={e => setDoc(v => ({ ...v, originalFilename: e.target.value }))} required placeholder="Contoh: invoice-001.pdf" /></FormField>
      <FormField label="TIPE MIME"><input value={doc.mimeType} onChange={e => setDoc(v => ({ ...v, mimeType: e.target.value }))} placeholder="Contoh: application/pdf" /></FormField>
      <FormField label="Checksum SHA-256"><input value={doc.sha256Checksum} readOnly placeholder="Dihitung otomatis setelah unggah" /></FormField>
      <FormField label="Tanggal kedaluwarsa"><input type="date" value={doc.expiryDate} onChange={e => setDoc(v => ({ ...v, expiryDate: e.target.value }))} /></FormField>
      <FormField label="Catatan" wide><textarea rows={2} value={doc.notes} onChange={e => setDoc(v => ({ ...v, notes: e.target.value }))} /></FormField>
      {storage.data?.available ? <>
      <FormField label="Pilih berkas untuk diunggah"><input type="file" onChange={e => setUploadFile(e.target.files?.[0] ?? null)} /></FormField>
      <div className="form-actions" style={{ marginTop: 12 }}><ActionButton variant="secondary" onClick={() => requestUpload()} disabled={!uploadFile || uploadBusy}>{uploadBusy ? 'Mengunggah & memverifikasi…' : 'Unggah file & hitung checksum'}</ActionButton>{doc.objectKey && <span className="muted">File siap diregistrasi · {doc.contentLength.toLocaleString('id-ID')} byte</span>}</div>
      </> : <span className="muted">Unggah file fisik dinonaktifkan — kredensial penyimpanan belum dikonfigurasi.</span>}
      <div className="form-actions"><ActionButton variant="secondary" onClick={() => setShowForm(false)}>Batal</ActionButton><button className="primary-button" disabled={busy || !storage.data?.available || !doc.objectKey}>{busy ? 'Menyimpan…' : 'Verifikasi & simpan dokumen'}</button>{!storage.data?.available && <span style={{ marginLeft: 8, fontSize: '12px', color: '#dc2626' }}>Tidak tersedia</span>}</div>
    </form></Card>}
    {canAdminRegulatory && <Card><PanelHeading title="Paket negara tujuan" description="Persyaratan dokumen per negara tujuan dari katalog regulasi." />{packs.loading ? <Loading /> : packs.error ? <ErrorState message={packs.error} retry={packs.refresh} /> : <div className="country-list">{(packs.data?.countryPacks || []).map((pack, i) => <div className="country-card" key={pack.countryCode || i}><div className="country-flag">{pack.countryCode === 'CN' ? 'CN' : pack.countryCode === 'PK' ? 'PK' : 'ID'}</div><div className="country-copy"><strong>{pack.country}</strong><span>{pack.packName}</span><small>{(pack.requirements || []).map((r: AnyRecord) => r.documentName || r.documentCode).join(' · ')}</small></div><div className="country-tax">{number(Number(pack.taxRate || 0) * 100, 1)}%<small>indikatif</small></div></div>)}</div>}</Card>}
    {canAdminRegulatory && <Card><PanelHeading title="Pemeriksaan kepatuhan" description="Proyeksi metadata sumber regulasi untuk administrasi Platform." />{knowledge.loading ? <Loading /> : knowledge.error ? <ErrorState message={knowledge.error} retry={knowledge.refresh} /> : <div className="activity-list">{(knowledge.data?.regulatoryKnowledge || []).map((item, i) => <div className="activity-item" key={item.id || i}><div className="activity-icon"><Globe2 size={16} /></div><div className="activity-copy"><strong>{item.title}</strong><span>{item.issuingAuthority} · {item.jurisdiction}</span><small><StatusPill value={item.verificationStatus || item.status} /></small></div></div>)}</div>}</Card>}
    {canViewDocuments && <Card><PanelHeading title="Persyaratan dokumen proyek" description="Setiap baris menunjukkan dokumen yang diwajibkan untuk proyek ini dan status berkas terkait." action={<button className="icon-button" onClick={() => { requirements.refresh(); docs.refresh(); }}><RefreshCw size={16} /></button>} />
      {requirements.loading ? <Loading /> : requirements.error ? <ErrorState message={requirements.error} retry={requirements.refresh} /> : <div className="document-lifecycle">
        {requirementRows.length === 0 && <EmptyState title="Belum ada persyaratan dokumen" desc="Persyaratan dokumen akan muncul setelah negara tujuan dan produk proyek ditetapkan." />}
        {requirementRows.map((r: any) => {
          const latest = r.latestDocument;
          const tone = r.documentStatus === 'approved' ? 'green' : r.documentStatus === 'under_review' ? 'amber' : r.documentStatus === 'rejected' || r.documentStatus === 'expired' || r.documentStatus === 'superseded' ? 'red' : r.documentStatus === 'missing' ? 'slate' : 'slate';
          return <details className="document-requirement-row" key={r.id}>
              <summary className="document-requirement-summary">
                <span className="document-requirement-summary-title"><strong>{r.documentCode}</strong><span>{r.documentName}</span></span>
                <span className={`status-pill pill-${tone}`}>{statusLabel(r.documentStatus)}</span>
                <span className="document-requirement-summary-meta">{r.countryName} · {r.isRequired ? 'Wajib' : 'Opsional'}</span>
              </summary>
              <div className="document-requirement-detail">
                <div className="document-requirement-info">
                  <div className="document-requirement-meta">{r.documentCategory} · Sumber: {r.officialSourceUrl || '—'}</div>
                  {latest && <div className="document-requirement-file"><strong>Berkas:</strong> {latest.originalFilename} · <strong>Versi:</strong> {latest.versionNo} · <strong>Checksum:</strong> {latest.sha256Checksum ? latest.sha256Checksum.slice(0, 16) + '…' : '—'} · <strong>Diunggah:</strong> {dateTime(latest.uploaded_at)}</div>}
                  {!latest && r.isRequired && <div className="document-requirement-missing"><CircleAlert size={14} /> Berkas belum diunggah — referensi dokumen belum tercantum.</div>}
                </div>
                <div className="document-requirement-actions">
                  {latest && canUpdateDocuments && <div className="document-status-select"><label>Status</label><select value={editDocId === r.id ? editStatus : latest.status} onChange={e => { if (editDocId === r.id) setEditStatus(e.target.value); }} disabled={editDocId !== null && editDocId !== r.id}><option value="uploaded">Uploaded</option><option value="under_review">Under review</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="expired">Expired</option><option value="superseded">Superseded</option></select>{editDocId === r.id && <button className="text-button" onClick={() => updateDocStatus(latest.id)}>Simpan</button>}</div>}
                  {!latest && canCreateDocuments && <ActionButton variant="ghost" onClick={() => { setDoc(v => ({ ...v, projectRequirementId: r.id })); setShowForm(true); }}><Plus size={14} /> Catat berkas</ActionButton>}
                </div>
              </div>
            </details>
        })}
      </div>}
    </Card>}
    {(canViewRegulatorySources || canViewRegulatoryRules || canViewRegulatoryDocuments) && <RegulatoryCoreWorkspace projectId={projectId} activeUser={activeUser} onNotice={onNotice} />}
    {canAssessRegulatory && <Card><PanelHeading title="Regulatory assessment" description="Evaluasi deterministik atas rule yang sudah effective dan source yang sudah verified. Hasil tidak menggantikan keputusan legal atau clearance otoritas." /><form className="form-grid" onSubmit={runCheck}><FormField label="Jenis entitas"><select value={check.entityType} onChange={e => setCheck(v => ({ ...v, entityType: e.target.value }))}><option value="shipment">Shipment</option></select></FormField><FormField label="ID entitas"><input value={check.entityId} onChange={e => setCheck(v => ({ ...v, entityId: e.target.value }))} required placeholder="UUID Project / Shipment / Product" /></FormField><div className="form-field"><span>Negara tujuan</span><p>Diambil dari port tujuan yang country mapping-nya telah diverifikasi.</p></div><div className="form-actions"><button className="primary-button" disabled={busy || !projectId}>{busy ? 'Memproses…' : 'Jalankan assessment'}</button></div></form>{checkResult && <div className="review-result"><div className="review-result-head"><CircleAlert size={18} /><strong>Status: {checkResult.overall_status || checkResult.overallStatus || 'pending'}</strong></div><p>{checkResult.message}</p><small>Destination: verified shipment port · Entitas: {shortId(check.entityId)} · Rules: {checkResult.ruleCount ?? 0}</small>{(checkResult.coverageWarnings || []).map((warning: string, i: number) => <div key={i} className="document-requirement-meta">Coverage warning: {warning}</div>)}{(checkResult.results || []).map((item: AnyRecord) => <div key={item.ruleVersionId} className="document-requirement-meta">{item.ruleCode} [{item.reasonCode}]: {item.resultStatus} — {item.reason}</div>)}</div>}</Card>}
  </>;
}


function ReportsPage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const canGenerate = hasProjectPermission('reports.create', activeUser);
  const canProcess = Boolean(projectId) && hasProjectPermission('reports.create', activeUser);
  const canShare = Boolean(projectId) && hasProjectPermission('project.members.manage', activeUser);
  const portfolio = useLoad<AnyRecord>(() => projectId && hasProjectPermission('reports.view', activeUser)
    ? get(`/reports/project/${encodeURIComponent(projectId)}`)
    : Promise.resolve({}), [projectId, activeUser?.projectPermissions]);
  const templates = useLoad<{ templates?: AnyRecord[] }>(() => canGenerate ? get('/reports/templates') : Promise.resolve({ templates: [] }), [canGenerate]);
  const runs = useLoad<{ runs?: AnyRecord[] }>(() => get(projectId ? `/reports/runs?projectId=${encodeURIComponent(projectId)}` : '/reports/runs'), [projectId]);
  const members = useLoad<{ members?: AnyRecord[] }>(() => canShare ? get(`/projects/${encodeURIComponent(projectId)}/members`) : Promise.resolve({ members: [] }), [projectId, canShare]);
  const shares = useLoad<{ shares?: AnyRecord[] }>(() => canShare ? get(`/projects/${encodeURIComponent(projectId)}/funder/report-shares`) : Promise.resolve({ shares: [] }), [projectId, canShare]);
  const [busy, setBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [funderUserId, setFunderUserId] = useState('');
  const funderCandidates = (members.data?.members || []).filter(member =>
    member.is_active === true && !member.deactivated_at &&
    (member.role_assignments || []).some((assignment: AnyRecord) =>
      assignment.roleCode === 'funder' && assignment.isActive === true &&
      !assignment.revokedAt && (!assignment.expiresAt || new Date(assignment.expiresAt).getTime() > Date.now())
    )
  );
  const generate = async () => {
    if (!canGenerate || !projectId) return;
    setBusy(true);
    try {
      const tpl = templates.data?.templates?.[0]?.id;
      if (!tpl) {
        onNotice('error', 'Template laporan belum tersedia. Konfigurasi template laporan diperlukan sebelum generate.');
        return;
      }
      await post('/reports/generate', { templateId: tpl, projectId });
      onNotice('success', 'Permintaan laporan dibuat.');
      runs.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gagal generate laporan.'); }
    finally { setBusy(false); }
  };
  const processReport = async (report: AnyRecord) => {
    if (!canProcess || !projectId || !['queued', 'failed'].includes(String(report.status))) return;
    setBusy(true);
    try {
      await post(`/reports/runs/${encodeURIComponent(report.id)}/process`, { projectId });
      onNotice('success', 'Laporan selesai dibuat dan checksum private storage telah diverifikasi.');
      runs.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Worker laporan gagal memproses run.'); }
    finally { setBusy(false); }
  };
  const downloadReport = async (report: AnyRecord) => {
    if (!projectId || report.status !== 'completed' || !report.fileReference) return;
    setBusy(true);
    try {
      const result = await get<{ downloadUrl?: string; expiresInSeconds?: number }>(`/reports/runs/${encodeURIComponent(report.id)}/download?projectId=${encodeURIComponent(projectId)}`);
      if (!result?.downloadUrl) throw new Error('URL unduhan laporan tidak tersedia.');
      window.open(result.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Laporan tidak dapat diunduh.'); }
    finally { setBusy(false); }
  };
  const shareReport = async (reportRunId: string) => {
    if (!canShare || !funderUserId) return;
    setShareBusy(true);
    try {
      await post(`/projects/${encodeURIComponent(projectId)}/funder/report-shares`, { reportRunId, funderUserId });
      onNotice('success', 'Laporan completed berhasil dibagikan ke Funder terpilih.');
      shares.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Laporan gagal dibagikan.'); }
    finally { setShareBusy(false); }
  };
  const renderShareAction = (report: AnyRecord): ReactNode => {
    if (!canShare) return '—';
    return (
      <ActionButton
        variant="secondary"
        disabled={shareBusy || !funderUserId || report.status !== 'completed' || !report.fileReference}
        onClick={() => { void shareReport(report.id); }}
      >
        Bagikan
      </ActionButton>
    );
  };
  const revokeShare = async (shareId: string) => {
    const reason = window.prompt('Alasan pencabutan akses (minimal 5 karakter):') || '';
    if (reason.trim().length < 5) return;
    setShareBusy(true);
    try {
      await patch(`/projects/${encodeURIComponent(projectId)}/funder/report-shares/${encodeURIComponent(shareId)}/revoke`, { reason });
      onNotice('success', 'Akses laporan Funder berhasil dicabut.');
      shares.refresh();
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Akses laporan gagal dicabut.'); }
    finally { setShareBusy(false); }
  };
  return <>
    <PageTitle eyebrow="REPORTS" title="Laporan" subtitle="Ringkasan laporan dan riwayat report run dari API." actions={canGenerate ? <ActionButton onClick={generate} disabled={busy || templates.loading || !projectId}>{busy ? 'Memproses…' : 'Generate report'}</ActionButton> : undefined} />
    {canGenerate && <Card><PanelHeading title="Ringkasan" description="Ringkasan hanya ditampilkan jika role memiliki reports.view." />{portfolio.loading ? <Loading /> : portfolio.error ? <ErrorState message={portfolio.error} retry={portfolio.refresh} /> : <JsonSummary data={portfolio.data} />}</Card>}
    <Card><PanelHeading title="Report runs" description="Hanya laporan completed dengan file reference valid yang dapat dibagikan." />{runs.loading ? <Loading /> : runs.error ? <ErrorState message={runs.error} retry={runs.refresh} /> : <DataTable rows={runs.data?.runs || []} columns={[
      {key:'id',label:'ID',render:r=>shortId(r.id)},
      {key:'templateId',label:'Template',render:r=>r.templateId||'—'},
      {key:'status',label:'Status',render:r=><StatusPill value={r.status||'queued'}/>},
      {key:'generatedAt',label:'Dibuat',render:r=>dateTime(r.generatedAt)},
      {key:'fileReference',label:'File',render:r=>r.fileReference||'—'},
      {key:'worker',label:'Worker',render:r=>canProcess && ['queued','failed'].includes(String(r.status)) ? <ActionButton variant="secondary" disabled={busy} onClick={()=>void processReport(r)}>{r.status === 'failed' ? 'Retry' : 'Process'}</ActionButton> : '—'},
      {key:'download',label:'Unduh',render:r=>r.status === 'completed' && r.fileReference ? <ActionButton variant="secondary" disabled={busy} onClick={()=>void downloadReport(r)}>Download</ActionButton> : '—'},
      {key:'share',label:'Funder',render:renderShareAction},
    ]} emptyTitle="Belum ada run" emptyText="Belum ada report run pada Project terpilih." />}</Card>
    {canShare && <Card><PanelHeading title="Bagikan laporan ke Funder" description="Pilih penerima yang memiliki assignment Funder aktif di Project ini." />
      {members.loading ? <Loading /> : members.error ? <ErrorState message={members.error} retry={members.refresh} /> : funderCandidates.length === 0
        ? <EmptyState title="Belum ada Funder aktif" desc="Aktifkan assignment Funder pada Project sebelum membagikan laporan." />
        : <div className="form-grid"><FormField label="Penerima Funder"><select value={funderUserId} onChange={e=>setFunderUserId(e.target.value)}><option value="">Pilih akun Funder</option>{funderCandidates.map(member=><option key={member.user_id} value={member.user_id}>{member.name || member.email} · {member.email}</option>)}</select></FormField></div>}
      {shares.loading ? <Loading /> : shares.error ? <ErrorState message={shares.error} retry={shares.refresh} /> : <DataTable rows={shares.data?.shares || []} columns={[
        {key:'template_id',label:'Laporan',render:r=>r.template_id||shortId(r.report_run_id)},
        {key:'funder_email',label:'Funder'},
        {key:'shared_at',label:'Dibagikan',render:r=>dateTime(r.shared_at)},
        {key:'revoke',label:'Akses',render:r=><ActionButton variant="secondary" disabled={shareBusy} onClick={()=>void revokeShare(r.id)}>Cabut akses</ActionButton>},
      ]} emptyTitle="Belum ada laporan dibagikan" emptyText="Bagikan report run completed untuk memberi akses terbatas kepada Funder." />}
    </Card>}
  </>;
}

function JsonSummary({ data }: { data: AnyRecord | null }) {
  if (!data) return <EmptyState title="Belum ada data" desc="Tidak ada ringkasan yang dikembalikan API." />;
  const entries = Object.entries(data).filter(([, value]) => typeof value !== 'object' && value !== null);
  return <div className="insight-grid">{entries.slice(0, 12).map(([key, value]) => <div key={key}><span>{key.replaceAll('_', ' ')}</span><strong>{typeof value === 'number' ? number(value) : String(value)}</strong></div>)}</div>;
}

function MyWorkPage({ projectId, activeUser, onNotice }: { projectId: string; activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const canCreate = hasProjectPermission("project.tasks.create", activeUser);
  const canAssign = hasProjectPermission("project.tasks.assign", activeUser);
  const canResolve = hasProjectPermission("project.tasks.resolve", activeUser);
  const canEscalate = hasProjectPermission("project.tasks.escalate", activeUser);
  const selectedMembership = (activeUser?.projectMemberships || []).find((membership: AnyRecord) => membership.projectId === projectId && membership.isActive === true);
  const activeRoleCodes = new Set((selectedMembership?.roleAssignments || [])
    .filter((assignment: AnyRecord) => assignment.isActive === true && !assignment.revokedAt && assignment.roleIsActive === true
      && (!assignment.expiresAt || new Date(assignment.expiresAt).getTime() > Date.now()))
    .map((assignment: AnyRecord) => assignment.roleCode));
  const isTaskOwner = (task: AnyRecord) => activeRoleCodes.has(task.owner_role_code)
    && (!task.assignee_user_id || task.assignee_user_id === activeUser?.id);
  const detail = useLoad<{ roles?: AnyRecord[]; members?: AnyRecord[] }>(
    () => projectId && canCreate ? get("/projects/" + encodeURIComponent(projectId) + "/detail") : Promise.resolve({ roles: [], members: [] }),
    [projectId, canCreate],
  );
  const tasks = useLoad<{ workItems?: AnyRecord[]; scope?: string }>(
    () => projectId ? get("/projects/" + encodeURIComponent(projectId) + "/work-items") : Promise.resolve({ workItems: [], scope: "assigned" }),
    [projectId],
  );
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [actionReasons, setActionReasons] = useState<Record<string, string>>({});
  const [draft, setDraft] = useState({ title: "", description: "", ownerRoleCode: "", assigneeUserId: "", priority: "normal", dueAt: "" });
  const [assignDraft, setAssignDraft] = useState({ ownerRoleCode: "", assigneeUserId: "", dueAt: "", priority: "normal", reason: "" });
  const [assignTaskId, setAssignTaskId] = useState("");
  const events = useLoad<{ events?: AnyRecord[] }>(
    () => selectedTaskId && projectId
      ? get("/projects/" + encodeURIComponent(projectId) + "/work-items/" + encodeURIComponent(selectedTaskId) + "/events")
      : Promise.resolve({ events: [] }),
    [selectedTaskId, projectId],
  );
  const activeRoles = (detail.data?.roles || []).filter(role => role.is_active === true);
  const activeMembers = (detail.data?.members || []).filter(member => member.is_active === true);
  const eligibleMembers = (roleCode: string) => activeMembers.filter(member =>
    (member.role_assignments || []).some((assignment: AnyRecord) =>
      assignment.roleCode === roleCode && assignment.isActive === true && !assignment.revokedAt &&
      (!assignment.expiresAt || new Date(assignment.expiresAt).getTime() > Date.now())
    )
  );
  const createTask = async (event: FormEvent) => {
    event.preventDefault();
    if (!canCreate || !draft.ownerRoleCode) return;
    setBusy(true);
    try {
      await post("/projects/" + encodeURIComponent(projectId) + "/work-items", {
        ...draft, dueAt: draft.dueAt ? new Date(draft.dueAt).toISOString() : null,
        assigneeUserId: draft.assigneeUserId || null,
      });
      onNotice("success", "Tugas/instruksi berhasil dibuat dan notifikasi penugasan dikirim.");
      setDraft({ title: "", description: "", ownerRoleCode: "", assigneeUserId: "", priority: "normal", dueAt: "" });
      setShowCreate(false); tasks.refresh();
    } catch (error) { onNotice("error", error instanceof Error ? error.message : "Tugas gagal dibuat."); }
    finally { setBusy(false); }
  };
  const act = async (task: AnyRecord, action: string, extra: AnyRecord = {}) => {
    setBusy(true);
    try {
      await patch("/projects/" + encodeURIComponent(projectId) + "/work-items/" + encodeURIComponent(task.id), { action, ...extra });
      onNotice("success", "Status tugas diperbarui.");
      tasks.refresh();
      if (selectedTaskId === task.id) events.refresh();
      setActionReasons(previous => ({ ...previous, [task.id]: "" }));
      if (assignTaskId === task.id) setAssignTaskId("");
    } catch (error) { onNotice("error", error instanceof Error ? error.message : "Tindakan tugas gagal."); }
    finally { setBusy(false); }
  };
  const assign = async (task: AnyRecord) => {
    if (!assignDraft.ownerRoleCode) return;
    await act(task, "assign", {
      ownerRoleCode: assignDraft.ownerRoleCode,
      reason: assignDraft.reason,
      assigneeUserId: assignDraft.assigneeUserId || null,
      dueAt: assignDraft.dueAt ? new Date(assignDraft.dueAt).toISOString() : task.due_at,
      priority: assignDraft.priority || task.priority,
    });
  };
  const rowsKnown = !tasks.loading && !tasks.error && Array.isArray(tasks.data?.workItems);
  const rows = rowsKnown ? tasks.data!.workItems! : [];
  const location = useLocation();
  useEffect(() => {
    if (!rowsKnown || !location.hash.startsWith('#work-item-')) return;
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView({ block: 'start' });
  }, [location.hash, rowsKnown, rows]);
  return <>
    <PageTitle eyebrow="PROJECT WORK QUEUE" title="Tugas & instruksi" subtitle={tasks.data?.scope === "project" ? "Antrean seluruh Project untuk PM; penugasan, tenggat, eskalasi dan review." : "Tugas yang ditugaskan kepada Anda melalui role aktif pada Project ini."} actions={<>{canCreate && <ActionButton onClick={() => setShowCreate(v => !v)}><Plus size={16} /> Instruksi baru</ActionButton>}<ActionButton variant="secondary" onClick={() => tasks.refresh()}><RefreshCw size={16} /> Segarkan</ActionButton></>} />
    {showCreate && canCreate && <Card className="form-panel"><PanelHeading title="Buat tugas / instruksi PM" description="Tugas harus ditujukan ke role aktif dalam Project ini." action={<button className="icon-button" onClick={() => setShowCreate(false)}><X size={18} /></button>} />
      <form className="form-grid" onSubmit={createTask}>
        <FormField label="Judul tugas"><input value={draft.title} onChange={e => setDraft(v => ({ ...v, title: e.target.value }))} minLength={3} maxLength={240} required /></FormField>
        <FormField label="Role penanggung jawab"><select value={draft.ownerRoleCode} onChange={e => setDraft(v => ({ ...v, ownerRoleCode: e.target.value, assigneeUserId: "" }))} required><option value="">Pilih role aktif</option>{activeRoles.map(role => <option key={role.id} value={role.role_code}>{role.name}</option>)}</select></FormField>
        <FormField label="User tertentu (opsional)"><select value={draft.assigneeUserId} onChange={e => setDraft(v => ({ ...v, assigneeUserId: e.target.value }))}><option value="">Seluruh pemegang role</option>{eligibleMembers(draft.ownerRoleCode).map(member => <option key={member.user_id} value={member.user_id}>{member.name || member.email}</option>)}</select></FormField>
        <FormField label="Prioritas"><select value={draft.priority} onChange={e => setDraft(v => ({ ...v, priority: e.target.value }))}><option value="low">Rendah</option><option value="normal">Normal</option><option value="high">Tinggi</option><option value="critical">Kritis</option></select></FormField>
        <FormField label="Batas waktu"><input type="datetime-local" value={draft.dueAt} onChange={e => setDraft(v => ({ ...v, dueAt: e.target.value }))} /></FormField>
        <FormField label="Deskripsi / instruksi" wide><textarea rows={3} value={draft.description} onChange={e => setDraft(v => ({ ...v, description: e.target.value }))} /></FormField>
        <div className="form-actions"><ActionButton variant="secondary" onClick={() => setShowCreate(false)}>Batal</ActionButton><button className="primary-button" disabled={busy || !draft.ownerRoleCode || !draft.title.trim()}>{busy ? "Menyimpan…" : "Buat & tugaskan"}</button></div>
      </form>
    </Card>}
    <div className="metric-grid four">
      <Metric label="Total antrean" value={rowsKnown ? number(rows.length, 0) : "—"} icon={ClipboardCheck} tone="blue" />
      <Metric label="Terlambat" value={rowsKnown ? number(rows.filter(task => task.is_overdue).length, 0) : "—"} icon={Clock3} tone="amber" />
      <Metric label="Terblokir" value={rowsKnown ? number(rows.filter(task => task.status === "blocked").length, 0) : "—"} icon={CircleAlert} tone="red" />
      <Metric label="Menunggu review" value={rowsKnown ? number(rows.filter(task => task.status === "submitted").length, 0) : "—"} icon={CheckCircle2} tone="green" />
    </div>
    {tasks.loading ? <Loading /> : tasks.error ? <ErrorState message={tasks.error} retry={tasks.refresh} /> : rows.length === 0
      ? <EmptyState title="Belum ada tugas" desc="Tugas yang ditugaskan kepada role atau akun Anda akan muncul di sini." />
      : <div className="dashboard-grid">{rows.map(task => { const taskReason = actionReasons[task.id] || ""; return <Card key={task.id} id={`work-item-${task.id}`} className="work-queue-task-card">
        <div className="notification-head"><strong>{task.title}</strong><StatusPill value={task.priority} /></div>
        <p>{task.description || "Tidak ada deskripsi tambahan."}</p>
        <div className="service-list">
          <div><span>Penanggung jawab</span><strong>{task.owner_role_code}{task.assignee_user_id ? " · " + shortId(task.assignee_user_id) : " · seluruh role"}</strong></div>
          <div><span>Status</span><StatusPill value={task.status} /></div>
          <div><span>Tenggat</span><strong>{dateTime(task.due_at)}</strong></div>
          <div><span>Eskalasi</span><strong>{number(task.escalation_level, 0)}</strong></div>
        </div>
        {task.is_overdue && <div className="inline-warning"><Clock3 size={15} /> Melewati tenggat.</div>}
        <div className="form-actions">
          {task.status === "open" && isTaskOwner(task) && <ActionButton onClick={() => act(task, "acknowledge")} disabled={busy}>Akui tugas</ActionButton>}
          {["acknowledged","blocked"].includes(task.status) && isTaskOwner(task) && <ActionButton onClick={() => act(task, "start")} disabled={busy}>Mulai</ActionButton>}
          {["acknowledged","in_progress"].includes(task.status) && isTaskOwner(task) && <ActionButton variant="secondary" onClick={() => act(task, "submit")} disabled={busy}>Kirim selesai</ActionButton>}
          {["acknowledged","in_progress"].includes(task.status) && isTaskOwner(task) && <ActionButton variant="ghost" onClick={() => act(task, "block", { reason: taskReason })} disabled={busy || taskReason.trim().length < 5}>Blokir</ActionButton>}
          {task.status === "submitted" && canResolve && <ActionButton onClick={() => act(task, "resolve")} disabled={busy}>Setujui penyelesaian</ActionButton>}
          {task.status === "resolved" && canResolve && <ActionButton onClick={() => act(task, "close")} disabled={busy}>Tutup tugas</ActionButton>}
          {["resolved","closed"].includes(task.status) && canResolve && <ActionButton variant="ghost" onClick={() => act(task, "reopen", { reason: taskReason })} disabled={busy || taskReason.trim().length < 5}>Buka kembali</ActionButton>}
          {!["resolved","closed","cancelled"].includes(task.status) && (isTaskOwner(task) || canEscalate) && <ActionButton variant="ghost" onClick={() => act(task, "escalate", { reason: taskReason })} disabled={busy || taskReason.trim().length < 5}>Eskalasi ke PM</ActionButton>}
          {taskReason.trim().length >= 2 && (isTaskOwner(task) || hasProjectPermission("project.tasks.update", activeUser)) && <ActionButton variant="ghost" onClick={() => act(task, "comment", { comment: taskReason })} disabled={busy}>Catat komentar</ActionButton>}
          {canAssign && !["closed","cancelled"].includes(task.status) && <ActionButton variant="secondary" onClick={() => { setAssignTaskId(task.id); setAssignDraft({ ownerRoleCode: task.owner_role_code, assigneeUserId: task.assignee_user_id || "", dueAt: task.due_at ? new Date(task.due_at).toISOString().slice(0,16) : "", priority: task.priority, reason: "" }); }}>Alihkan</ActionButton>}
          <ActionButton variant="ghost" onClick={() => setSelectedTaskId(task.id)}>Riwayat</ActionButton>
        </div>
        {(isTaskOwner(task) || canResolve || canEscalate) && <FormField label="Catatan / alasan blokir / eskalasi / buka kembali"><input value={taskReason} onChange={e => setActionReasons(previous => ({ ...previous, [task.id]: e.target.value }))} placeholder="Minimal 5 karakter" /></FormField>}
        {assignTaskId === task.id && canAssign && <form className="form-grid" onSubmit={e => { e.preventDefault(); assign(task); }}>
          <FormField label="Role baru"><select value={assignDraft.ownerRoleCode} onChange={e => setAssignDraft(v => ({ ...v, ownerRoleCode: e.target.value, assigneeUserId: "" }))}>{activeRoles.map(role => <option key={role.id} value={role.role_code}>{role.name}</option>)}</select></FormField>
          <FormField label="User tertentu"><select value={assignDraft.assigneeUserId} onChange={e => setAssignDraft(v => ({ ...v, assigneeUserId: e.target.value }))}><option value="">Seluruh role</option>{eligibleMembers(assignDraft.ownerRoleCode).map(member => <option key={member.user_id} value={member.user_id}>{member.name || member.email}</option>)}</select></FormField>
          <FormField label="Tenggat baru"><input type="datetime-local" value={assignDraft.dueAt} onChange={e => setAssignDraft(v => ({ ...v, dueAt: e.target.value }))} /></FormField>
          <FormField label="Alasan pengalihan"><input value={assignDraft.reason} onChange={e => setAssignDraft(v => ({ ...v, reason: e.target.value }))} minLength={5} required /></FormField>
          <div className="form-actions"><ActionButton variant="secondary" onClick={() => setAssignTaskId("")}>Batal</ActionButton><button className="primary-button" disabled={busy || assignDraft.reason.trim().length < 5}>Simpan penugasan</button></div>
        </form>}
      </Card>; })}</div>}
    {selectedTaskId && <Card><PanelHeading title="Riwayat tugas" description="Event append-only untuk penugasan, acknowledgment dan penyelesaian." action={<button className="icon-button" onClick={() => setSelectedTaskId("")}><X size={16} /></button>} />
      {events.loading ? <Loading /> : events.error ? <ErrorState message={events.error} retry={events.refresh} /> : <div className="activity-list">{(events.data?.events || []).map(event => <div className="activity-item" key={event.id}><div className="activity-icon"><Clock3 size={16} /></div><div className="activity-copy"><strong>{event.event_type}</strong><span>{event.reason || (event.payload?.comment ? String(event.payload.comment) : "")}</span><small>{dateTime(event.occurred_at)} · {shortId(event.actor_user_id)}</small></div></div>)}</div>}
    </Card>}
  </>;
}

function NotificationsPage({ onNotice, onOpenTask }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void; onOpenTask: (projectId: string, workItemId: string) => void }) {
  const notifications = useLoad<{ notifications?: AnyRecord[]; unreadCount?: number }>(() => get('/notifications'), []);
  const providers = useLoad<AnyRecord>(() => get('/notifications/providers'), []);
  const unreadCount = notifications.data?.unreadCount;
  const unreadCountLabel = notifications.loading || Boolean(notifications.error) || typeof unreadCount !== 'number'
    ? '—'
    : number(unreadCount, 0);
  const markRead = async (id: string) => { try { await patch(`/notifications/${id}/read`, {}); notifications.refresh(); } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Notifikasi tidak dapat diperbarui.'); } };
  return <>
    <PageTitle eyebrow="SYSTEM FEED" title="Notifikasi" subtitle="Pesan sistem dan status provider yang dikembalikan backend." actions={<ActionButton variant="secondary" onClick={() => notifications.refresh()}><RefreshCw size={16} /> Segarkan</ActionButton>} />
    <div className="metric-grid three"><Metric label="Belum dibaca" value={unreadCountLabel} icon={Bell} tone="amber" /><Metric label="Email provider" value={String(providers.data?.email || '—')} icon={FileText} tone="blue" /><Metric label="In-app" value={String(providers.data?.inApp || '—')} icon={Activity} tone="green" /></div>
    <Card><PanelHeading title="Inbox" description="Notifikasi terbaru untuk akun yang sedang masuk." />{notifications.loading ? <Loading /> : notifications.error ? <ErrorState message={notifications.error} retry={notifications.refresh} /> : (notifications.data?.notifications || []).length ? <div className="notification-list">{notifications.data!.notifications!.map((item, i) => <div className={`notification-item ${item.readAt ? 'is-read' : ''}`} key={item.id || i}><div className="notification-icon"><Bell size={17} /></div><div className="notification-body"><div className="notification-head"><strong>{String(item.title || 'Notifikasi')}</strong><StatusPill value={item.priority || 'normal'} /></div><p>{String(item.message || '')}</p><small>{dateTime(item.createdAt)}</small>{item.workItemId && item.projectId && <button className="text-button" onClick={() => onOpenTask(String(item.projectId), String(item.workItemId))}>Buka tugas</button>}</div>{!item.readAt && item.id && <button className="text-button" onClick={() => markRead(String(item.id))}>Tandai dibaca</button>}</div>)}</div> : <EmptyState title="Inbox kosong" desc="Belum ada notifikasi untuk akun ini." />}</Card>
    <div className="inline-warning"><CircleAlert size={17} /> Provider email, SMS, dan WhatsApp belum dikonfigurasi. Notifikasi in-app disimpan di backend, tetapi pengiriman ke kanal eksternal dan jaminan delivery end-to-end belum tersedia.</div>
  </>;
}

function AccessPage({ activeUser, onNotice, projectId }: { activeUser?: AnyRecord; projectId: string; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const canPlatformAdmin = activeUser?.platformAdmin === true;
  const canManageProjectRoles = hasProjectPermission('project.roles.manage', activeUser);
  const canManageMemberships = hasProjectPermission('project.members.manage', activeUser);
  const roles = useLoad<{ roles?: AnyRecord[] }>(() => canPlatformAdmin ? get('/roles') : Promise.resolve({ roles: [] }), [canPlatformAdmin]);
  const roleTemplates = useLoad<{ templates?: AnyRecord[] }>(() => canPlatformAdmin ? get('/role-templates') : Promise.resolve({ templates: [] }), [canPlatformAdmin]);
  const permissionCatalogue = useLoad<{ permissions?: AnyRecord[] }>(() => canPlatformAdmin ? get('/permissions') : Promise.resolve({ permissions: [] }), [canPlatformAdmin]);
  const users = useLoad<{ users?: AnyRecord[] }>(() => canPlatformAdmin ? get('/users') : Promise.resolve({ users: [] }), [canPlatformAdmin]);
  const projects = useLoad<{ projects?: AnyRecord[] }>(() => get('/projects'), []);
  const globalPmAppointments = useLoad<{ appointments?: AnyRecord[] }>(
    () => canPlatformAdmin ? get('/admin/pm-appointments') : Promise.resolve({ appointments: [] }),
    [canPlatformAdmin],
  );
  const provisioning = useLoad<{ ready?: boolean; reason?: string | null }>(() => canPlatformAdmin && !manualTrialRequested ? get('/admin/provisioning/status') : Promise.resolve({ ready: false, reason: manualTrialRequested ? 'Neon Auth provisioning tidak tersedia dalam Manual Trial Mode.' : null }), [canPlatformAdmin, manualTrialRequested]);
  const [selectedProjectId, setSelectedProjectId] = useState(projectId || '');
  const [accessSection, setAccessSection] = useState<'people' | 'projects' | 'catalog'>(canPlatformAdmin ? 'people' : 'projects');
  const projectDetail = useLoad<{ members?: AnyRecord[]; roles?: AnyRecord[]; project?: AnyRecord }>(
    () => selectedProjectId
      ? get(canPlatformAdmin
          ? `/admin/projects/${selectedProjectId}/pm-governance`
          : `/projects/${selectedProjectId}/detail`)
      : Promise.resolve({ members: [], roles: [] }),
    [selectedProjectId],
  );
  const [resettingId, setResettingId] = useState('');
  const [membershipBusyId, setMembershipBusyId] = useState('');
  const [globalBusyId, setGlobalBusyId] = useState('');
  const [memberAddUserId, setMemberAddUserId] = useState('');
  const [memberAddRoleId, setMemberAddRoleId] = useState('');
  const [memberAddReason, setMemberAddReason] = useState('');
  const [memberAddExpiresAt, setMemberAddExpiresAt] = useState('');
  const [memberAddBusy, setMemberAddBusy] = useState(false);
  const [pmAppointUserId, setPmAppointUserId] = useState('');
  const [pmAppointReason, setPmAppointReason] = useState('');
  const [pmAppointBusy, setPmAppointBusy] = useState(false);
  const [provisionBusy, setProvisionBusy] = useState(false);
  const [provisionEmail, setProvisionEmail] = useState('');
  const [provisionName, setProvisionName] = useState('');
  const [provisionReason, setProvisionReason] = useState('');
  const [inviteSentEmail, setInviteSentEmail] = useState('');
  const [issuedCredential, setIssuedCredential] = useState<{ email: string; password: string } | null>(null);
  const globallyAppointedPmRows = (globalPmAppointments.data?.appointments || [])
    .filter((appointment: AnyRecord) =>
      appointment.status === 'active' &&
      (manualTrialRequested
        ? (appointment.isActive ?? appointment.is_active) !== false
        : appointment.is_active === true && !!appointment.neon_auth_user_id)
    )
    .map((appointment: AnyRecord) => ({
      id: String(appointment.user_id ?? appointment.pm_user_id ?? ''),
      name: String(appointment.pm_name || appointment.name || appointment.email || appointment.user_id || ''),
      email: String(appointment.pm_email || appointment.email || ''),
    }))
    .filter((appointment: AnyRecord) => appointment.id.length > 0);
  const globallyAppointedPmIds = new Set(globallyAppointedPmRows.map((appointment: AnyRecord) => appointment.id));
  const activePmAssignments = (projectDetail.data?.members || []).flatMap(member =>
    (member.role_assignments || [])
      .filter((assignment: AnyRecord) =>
        assignment.roleCode === 'pm' &&
        assignment.isActive === true &&
        !assignment.revokedAt &&
        (!assignment.expiresAt || new Date(assignment.expiresAt).getTime() > Date.now()) &&
        member.is_active === true &&
        !member.deactivated_at &&
        (!member.expires_at || new Date(member.expires_at).getTime() > Date.now())
      )
      .map((assignment: AnyRecord) => ({ member, assignment }))
  );

  useEffect(() => {
    // Keep the page-level project selector aligned with the global Project Context.
    // This prevents governance requests from using a stale or empty project id.
    if (projectId && selectedProjectId !== projectId) setSelectedProjectId(projectId);
  }, [projectId, selectedProjectId]);

  useEffect(() => {
    const availableProjects = projects.data?.projects || [];
    if (projectId && availableProjects.some((project: AnyRecord) => String(project.id) === projectId)) {
      if (selectedProjectId !== projectId) setSelectedProjectId(projectId);
      return;
    }
    if (!selectedProjectId && availableProjects[0]?.id) setSelectedProjectId(String(availableProjects[0].id));
  }, [projectId, projects.data, selectedProjectId]);

  const makeTemporaryPassword = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
    const bytes = new Uint8Array(28);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, value => alphabet[value % alphabet.length]).join('');
  };

  const createAccount = async (e: FormEvent) => {
    e.preventDefault(); if (!canPlatformAdmin) return;
    if (!provisioning.data?.ready) {
      onNotice('error', 'Provisioning belum diaktifkan pada environment ini.');
      return;
    }
    const email = provisionEmail.trim().toLowerCase();
    const name = provisionName.trim();
    const reason = provisionReason.trim() || `Admin onboarding: ${name}`;
    if (!email || name.length < 2) {
      onNotice('error', 'Email dan nama pengguna wajib diisi.');
      return;
    }
    if (!window.confirm(`Buat akun untuk ${email} dengan password awal sementara? Password ditampilkan satu kali kepada Admin untuk disampaikan melalui kanal aman. Neon Production mewajibkan verifikasi email OTP sebelum login; PM dapat meminta kode dari halaman Login.`)) return;

    setProvisionBusy(true);
    setInviteSentEmail('');
    setIssuedCredential(null);
    let pkeUserId = '';
    try {
      const provisioned: any = await post('/admin/users/provision', { email, name, reason });
      pkeUserId = String(provisioned?.user?.user_id || provisioned?.user?.id || '');
      if (!pkeUserId) throw new Error('Akun PKE pending dibuat tanpa ID pengguna yang valid.');

      // Neon Auth Admin requires an initial password. Generate a high-entropy temporary password;
      // reveal it once to the Platform Admin for secure out-of-band handoff. Never log or persist it.
      const temporaryPassword = makeTemporaryPassword();
      const authResult: any = await authClient.admin.createUser({
        email,
        name,
        password: temporaryPassword,
        role: 'user',
      });
      if (authResult?.error) throw new Error(authResult.error.message || 'Neon Auth menolak pembuatan identitas.');

      // The UAT webhook first persists a durable provider receipt; it deliberately
      // does not link the identity inline. Reconcile that receipt through the
      // Admin-only API before checking the global directory. Other environments
      // use the immediate signed-webhook linker and must not call the UAT-only SQL path.
      let linkedUser: AnyRecord | undefined;
      for (let attempt = 0; attempt < 20; attempt += 1) {
        if (persistentAuthUatUiEnabled) {
          try {
            await post('/admin/provisioning/reconcile', {});
          } catch {
            // Provider delivery and receipt visibility can race. Retry within the
            // bounded polling window; never activate without observing the Auth link.
          }
        }
        const directory: any = await get('/users');
        linkedUser = (directory?.users || []).find((user: AnyRecord) =>
          String(user.id) === pkeUserId && Boolean(user.neon_auth_user_id)
        );
        if (linkedUser) break;
        await new Promise(resolve => window.setTimeout(resolve, 1000));
      }
      if (!linkedUser) {
        throw new Error('Identitas Auth dibuat, tetapi webhook belum menghubungkan akun PKE. Akun tetap nonaktif; periksa delivery webhook sebelum mengulang.');
      }

      // Activate PKE only after the signed webhook has linked the provider identity.
      await patch(`/admin/users/${encodeURIComponent(pkeUserId)}/status`, {
        isActive: true,
        reason: 'Aktivasi setelah identitas Neon Auth terverifikasi melalui webhook.',
      });
      // Email verification/reset tokens are deliberately not part of this onboarding path.
      // Admin-created identities use a one-time temporary password; the recipient changes it after first login.
      setInviteSentEmail(email);
      setIssuedCredential({ email, password: temporaryPassword });
      setProvisionEmail('');
      setProvisionName('');
      setProvisionReason('');
      users.refresh();
      globalPmAppointments.refresh();
      onNotice('success', `Akun ${email} berhasil dibuat dan diaktifkan setelah identitas Auth terhubung. Sampaikan password awal melalui kanal aman; PM wajib memverifikasi email dengan OTP dari halaman Login sebelum masuk.`);
    } catch (e) {
      users.refresh();
      onNotice('error', e instanceof Error ? e.message : 'Provisioning atau pengiriman tautan aktivasi gagal.');
    } finally {
      setProvisionBusy(false);
    }
  };

  const updateGlobalStatus = async (user: AnyRecord) => {
    if (!canPlatformAdmin) return;
    if (manualTrialRequested) {
      onNotice('info', 'Perubahan status identitas Neon Auth tidak dijalankan dalam Manual Trial. Gunakan persona simulasi; pengelolaan akun global dilakukan pada environment live setelah provisioning diaktifkan.');
      return;
    }
    const id = String(user.id || '');
    const authUserId = String(user.neon_auth_user_id || '');
    if (!id || !authUserId) {
      onNotice('error', 'Akun belum memiliki identitas Neon Auth terverifikasi.');
      return;
    }
    const activate = user.is_active !== true;
    const reason = window.prompt(`Alasan ${activate ? 'mengaktifkan' : 'menonaktifkan'} akun global ${user.email || id}:`);
    if (!reason || reason.trim().length < 5) {
      onNotice('info', 'Perubahan dibatalkan. Alasan minimal 5 karakter wajib dicatat.');
      return;
    }
    setGlobalBusyId(id);
    try {
      if (activate) {
        const unban: any = await authClient.admin.unbanUser({ userId: authUserId });
        if (unban?.error) throw new Error(unban.error.message || 'Neon Auth tidak dapat mengaktifkan identitas.');
        await patch(`/admin/users/${id}/status`, { isActive: true, reason: reason.trim() });
        onNotice('success', 'Akun global berhasil diaktifkan. Role dan membership tiap proyek tidak berubah.');
      } else {
        // Disable PKE access first (fail-closed), then ban the Auth account and revoke its sessions.
        await patch(`/admin/users/${id}/status`, { isActive: false, reason: reason.trim() });
        const ban: any = await authClient.admin.banUser({ userId: authUserId, banReason: reason.trim() });
        const revoke: any = await authClient.admin.revokeUserSessions({ userId: authUserId });
        if (ban?.error || revoke?.error) {
          const detail = ban?.error?.message || revoke?.error?.message || 'operasi Auth belum terkonfirmasi';
          onNotice('error', `Akun PKE sudah nonaktif dan akses aplikasi ditolak, tetapi ban/pencabutan sesi Neon Auth perlu diperiksa: ${detail}`);
        } else {
          onNotice('success', 'Akun global dinonaktifkan; sesi Neon Auth dicabut. Membership proyek tetap tersimpan dan terpisah.');
        }
      }
      users.refresh();
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Perubahan status akun global gagal.');
      users.refresh();
    } finally {
      setGlobalBusyId('');
    }
  };

  const addMemberToProject = async (e: FormEvent) => {
    e.preventDefault(); if (!canPlatformAdmin) return;
    if (!selectedProjectId || !memberAddUserId || !memberAddRoleId || memberAddReason.trim().length < 5) {
      onNotice('error', 'Pilih akun aktif, role proyek, dan alasan minimal 5 karakter.');
      return;
    }
    setMemberAddBusy(true);
    try {
      await post(`/admin/projects/${selectedProjectId}/members`, {
        userId: memberAddUserId,
        projectRoleId: memberAddRoleId,
        reason: memberAddReason.trim(),
        ...(memberAddExpiresAt ? { expiresAt: new Date(memberAddExpiresAt).toISOString() } : {}),
      });
      setMemberAddReason('');
      setMemberAddExpiresAt('');
      onNotice('success', 'Role berhasil ditambahkan pada proyek ini. Role lain dan membership proyek lain tidak berubah.');
      projectDetail.refresh();
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Penetapan role proyek gagal.');
    } finally {
      setMemberAddBusy(false);
    }
  };

  const revokeRoleAssignment = async (member: AnyRecord, assignment: AnyRecord) => {
    if (!selectedProjectId || !member.user_id || !assignment.id) return;
    const reason = window.prompt(`Alasan menonaktifkan role ${assignment.roleCode || assignment.roleName} untuk ${member.email || member.user_id}:`);
    if (!reason || reason.trim().length < 5) {
      onNotice('info', 'Perubahan dibatalkan. Alasan minimal 5 karakter wajib dicatat.');
      return;
    }
    setMembershipBusyId(String(member.id));
    try {
      if (assignment.roleCode === 'pm') {
        await post(`/admin/projects/${selectedProjectId}/pm-appointment/${member.user_id}/deactivate`, { reason: reason.trim() });
      } else {
        await post(`/projects/${selectedProjectId}/role-assignments/${assignment.id}/revoke`, { reason: reason.trim() });
      }
      onNotice('success', `Role ${assignment.roleCode || assignment.roleName} berhasil dinonaktifkan. Keanggotaan dan role lain tetap dipertahankan.`);
      projectDetail.refresh();
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Penonaktifan role gagal.');
    } finally {
      setMembershipBusyId('');
    }
  };

  const appointProjectManager = async (e: FormEvent) => {
    e.preventDefault(); if (!canPlatformAdmin) return;
    if (!selectedProjectId || !pmAppointUserId || pmAppointReason.trim().length < 5) {
      onNotice('error', 'Pilih akun aktif dan isi alasan penunjukan PM minimal 5 karakter.');
      return;
    }
    setPmAppointBusy(true);
    try {
      await post(`/admin/projects/${selectedProjectId}/pm-appointment`, {
        userId: pmAppointUserId,
        reason: pmAppointReason.trim(),
      });
      setPmAppointUserId('');
      setPmAppointReason('');
      onNotice('success', 'Project Manager berhasil ditunjuk oleh Admin. Riwayat penunjukan tercatat.');
      projectDetail.refresh();
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Penunjukan Project Manager gagal.');
    } finally {
      setPmAppointBusy(false);
    }
  };

  const requestReset = async (user: AnyRecord) => {
    if (!canPlatformAdmin) return;
    if (manualTrialRequested) {
      onNotice('info', 'Password reset Neon Auth tidak dijalankan dalam Manual Trial. Uji reset hanya setelah akun Neon Auth live berhasil diprovisioning.');
      return;
    }
    const id = String(user.id || '');
    if (!id) return;
    const label = String(user.email || user.id || 'pengguna ini');
    if (!window.confirm(`Kirim permintaan reset password untuk ${label}?`)) return;
    setResettingId(id);
    try {
      const res = await post<{ ok?: boolean; message?: string }>(`/admin/users/${id}/password-reset`, {});
      onNotice('success', res?.message || 'Permintaan reset password diproses.');
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Permintaan reset password gagal.');
    } finally {
      setResettingId('');
    }
  };

  const updateMembership = async (member: AnyRecord, changes: AnyRecord) => {
    if (!selectedProjectId || !member.id) return;
    const action = changes.isActive === false ? 'menonaktifkan keanggotaan' : 'mengaktifkan kembali keanggotaan';
    const reason = window.prompt(`Alasan ${action} untuk ${member.email || member.user_id}:`);
    if (!reason || reason.trim().length < 3) {
      onNotice('info', 'Perubahan dibatalkan. Alasan minimal 3 karakter wajib dicatat.');
      return;
    }
    setMembershipBusyId(String(member.id));
    try {
      await patch(`/projects/${selectedProjectId}/members/${member.id}`, { ...changes, reason: reason.trim() });
      onNotice('success', 'Keanggotaan proyek berhasil diperbarui.');
      projectDetail.refresh();
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Keanggotaan proyek tidak dapat diperbarui.');
    } finally {
      setMembershipBusyId('');
    }
  };

  return <>
    <PageTitle eyebrow="ADMINISTRASI PENGGUNA" title="Pengguna & akses" subtitle="Kelola akun sekali, lalu atur peran dan keanggotaan secara terpisah pada setiap proyek." actions={<ActionButton variant="secondary" onClick={() => { roles.refresh(); roleTemplates.refresh(); permissionCatalogue.refresh(); users.refresh(); projects.refresh(); projectDetail.refresh(); provisioning.refresh(); }}><RefreshCw size={16} /> Segarkan</ActionButton>} />
    {canPlatformAdmin && <nav className="access-workspace-tabs" aria-label="Pengelolaan pengguna dan akses">
      <button type="button" className={accessSection === 'people' ? 'is-active' : ''} onClick={() => setAccessSection('people')}><Users size={16}/> Pengguna <span>Akun & onboarding</span></button>
      <button type="button" className={accessSection === 'projects' ? 'is-active' : ''} onClick={() => setAccessSection('projects')}><BriefcaseBusiness size={16}/> Keanggotaan & PM <span>Role Project · penunjukan PM</span></button>
      <button type="button" className={accessSection === 'catalog' ? 'is-active' : ''} onClick={() => setAccessSection('catalog')}><ShieldCheck size={16}/> Role & permission <span>Katalog sistem</span></button>
    </nav>}

    {canPlatformAdmin && accessSection === 'people' && <>
    <Card>
      <PanelHeading title="Tambah pengguna" description="Daftarkan seseorang satu kali. Akses proyek dan perannya dapat diatur setelah akun dibuat." />
      {provisioning.loading ? <Loading /> : provisioning.error ? <ErrorState message={provisioning.error} retry={provisioning.refresh} /> : !provisioning.data?.ready ? <div className="muted">{provisioning.data?.reason || 'Provisioning belum diaktifkan pada environment ini.'}</div> : <>
        <form className="form-grid" onSubmit={createAccount}>
          <FormField label="Email pengguna"><input type="email" autoComplete="off" value={provisionEmail} onChange={e => setProvisionEmail(e.target.value)} required placeholder="nama@perusahaan.com" /></FormField>
          <FormField label="Nama pengguna"><input value={provisionName} onChange={e => setProvisionName(e.target.value)} required minLength={2} maxLength={160} placeholder="Nama lengkap" /></FormField>
          <FormField label="Catatan internal (opsional)"><input value={provisionReason} onChange={e => setProvisionReason(e.target.value)} maxLength={500} placeholder="Contoh: PM untuk Project Delta" /></FormField>
          <div className="form-actions"><button className="primary-button" disabled={provisionBusy}>{provisionBusy ? 'Membuat akun…' : 'Buat akun baru'}</button></div>
        </form>
        <p className="muted">Password awal ditampilkan satu kali untuk disampaikan melalui kanal aman. Pengguna meminta kode OTP dari halaman masuk untuk memverifikasi email.</p>
      </>}
      {inviteSentEmail && issuedCredential && <div className="identity-success" role="status">
        <strong>Akun berhasil dibuat dan diaktifkan</strong>
        <p>{inviteSentEmail}</p>
        <label className="field"><span>Password awal sementara — tampil satu kali</span><input type="text" readOnly value={issuedCredential.password} onFocus={e => e.currentTarget.select()} /></label>
        <button type="button" className="secondary-button" onClick={() => { void navigator.clipboard?.writeText(issuedCredential.password); onNotice('success', 'Password sementara disalin. Sampaikan melalui kanal aman dan jangan kirim melalui grup.'); }}>Salin password sementara</button>
        <p className="muted">Sampaikan secara langsung melalui kanal aman. Pengguna harus menggantinya setelah login pertama. Password ini tidak dikirim lewat email dan tidak disimpan kembali setelah halaman ditutup.</p>
      </div>}
    </Card>
    <Card><PanelHeading title="Akun pengguna" description="Akun autentikasi global. Menonaktifkan membership proyek tidak menonaktifkan akun ini atau membership proyek lainnya." />{users.loading ? <Loading /> : users.error ? <ErrorState message={users.error} retry={users.refresh} /> : <DataTable rows={users.data?.users || []} columns={[
      { key: 'email', label: 'Email', render: r => <strong>{String(r.email || '—')}</strong> },
      { key: 'name', label: 'Nama', render: r => r.name || '—' },
      { key: 'role', label: 'Role global', render: r => <StatusPill value={r.role || 'viewer'} /> },
      { key: 'is_active', label: 'Akun', render: r => <StatusPill value={r.is_active ? 'active' : 'inactive'} /> },
      { key: 'neon_auth_user_id', label: 'Neon Auth', render: r => <span className="mono">{shortId(r.neon_auth_user_id)}</span> },
      { key: 'global_action', label: 'Akun global', render: r => manualTrialRequested ? <span className="muted">Unavailable in simulation</span> : <ActionButton variant="secondary" disabled={!!globalBusyId || !r.neon_auth_user_id} onClick={() => updateGlobalStatus(r)}>{globalBusyId === String(r.id) ? 'Memproses…' : r.is_active ? 'Nonaktifkan global' : 'Aktifkan global'}</ActionButton> },
      { key: 'action', label: 'Pemulihan', render: r => manualTrialRequested ? <span className="muted">Unavailable in simulation</span> : <ActionButton variant="secondary" disabled={!!resettingId || !r.neon_auth_user_id} onClick={() => requestReset(r)}>{resettingId === String(r.id) ? 'Memproses…' : 'Kirim reset password'}</ActionButton> }
    ]} />}</Card>
    </>}
    {(accessSection === 'projects' || !canPlatformAdmin) && <Card>
      <PanelHeading title="Role & status per proyek" description="Satu pengguna dapat mempunyai role berbeda dan status aktif/nonaktif yang independen pada setiap proyek." />
      {projects.loading ? <Loading /> : projects.error ? <ErrorState message={projects.error} retry={projects.refresh} /> : !projects.data?.projects?.length ? <EmptyState title="Belum ada proyek" desc="Keanggotaan proyek dapat dikelola setelah proyek tersedia." /> : <>
        <FormField label="Pilih proyek"><select value={selectedProjectId} onChange={e => setSelectedProjectId(e.target.value)}>{(projects.data?.projects || []).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField>
        {canPlatformAdmin && <p className="muted">Platform Admin hanya menunjuk atau mengganti Project Manager. Penetapan role anggota lainnya diputuskan dan dikelola oleh PM.</p>}
        {canPlatformAdmin && <div className="panel-subsection">
          <PanelHeading title="Status Project Manager" description="Template role PM adalah role sistem permanen. Admin hanya menunjuk orang untuk Project terpilih; role PM tidak perlu dibuat ulang." />
          {projectDetail.loading ? <Loading /> : activePmAssignments.length === 0
            ? <div className="inline-warning"><CircleAlert size={17} /> Belum ada Project Manager aktif. Project tetap dapat dikelola dengan status belum ditunjuk.</div>
            : <div className="insight-grid">
                <div><span>PM aktif</span><strong>{activePmAssignments.length === 1 ? (activePmAssignments[0].member.name || activePmAssignments[0].member.email) : `${activePmAssignments.length} penugasan aktif — perlu pemeriksaan`}</strong></div>
                <div><span>Project</span><strong>{projectDetail.data?.project?.name || 'Project terpilih'}</strong></div>
                <div><span>Role</span><strong>pm · template sistem</strong></div>
                <div><span>Penetapan</span><strong>Appointment Admin</strong></div>
              </div>}
        </div>}
        {canPlatformAdmin && <div className="panel-subsection">
          <PanelHeading title="Penunjukan Project Manager" description="Keputusan penunjukan dan penonaktifan PM sepenuhnya milik Admin. Jika Project masih memiliki PM aktif, nonaktifkan penugasan PM yang dipilih Admin terlebih dahulu." />
          <form className="form-grid" onSubmit={appointProjectManager}>
            <FormField label={manualTrialRequested ? "Persona PM simulasi" : "Akun PM"}><select value={pmAppointUserId} onChange={e => setPmAppointUserId(e.target.value)} required>
              <option value="">{manualTrialRequested ? "Pilih persona PM simulasi" : "Pilih akun PKE aktif"}</option>
              {globallyAppointedPmRows.map((appointment: AnyRecord) => <option key={appointment.id} value={appointment.id}>{appointment.name}{appointment.email ? ` — ${appointment.email}` : ''}</option>)}
            </select></FormField>
            <FormField label="Alasan penunjukan"><input value={pmAppointReason} onChange={e => setPmAppointReason(e.target.value)} minLength={5} maxLength={500} required placeholder="Dasar keputusan Admin" /></FormField>
            {!globalPmAppointments.loading && !globalPmAppointments.error && globallyAppointedPmIds.size === 0 && <p className="inline-warning"><CircleAlert size={16} /> Belum ada PM yang ditunjuk secara global. Buat/aktifkan akun terlebih dahulu, lalu lakukan Global PM Appointment pada halaman Project Portfolio.</p>}
            {globalPmAppointments.error && <ErrorState message={globalPmAppointments.error} retry={globalPmAppointments.refresh} />}
            <div className="form-actions"><button className="primary-button" disabled={pmAppointBusy || !selectedProjectId || globalPmAppointments.loading || !!globalPmAppointments.error || globallyAppointedPmIds.size === 0 || !pmAppointUserId}>{pmAppointBusy ? 'Menyimpan…' : 'Tunjuk Project Manager'}</button></div>
          </form>
        </div>}
        {projectDetail.loading ? <Loading /> : projectDetail.error ? <ErrorState message={projectDetail.error} retry={projectDetail.refresh} /> : <DataTable rows={projectDetail.data?.members || []} columns={[
          { key: 'email', label: 'Pengguna', render: r => <div className="primary-cell"><strong>{r.email || '—'}</strong><small>{r.name || shortId(r.user_id)}</small></div> },
          { key: 'role_assignments', label: 'Role assignments', render: r => <div className="stacked-cell">{(r.role_assignments || []).length ? (r.role_assignments || []).map((a: AnyRecord) => {
            const expired = !!a.expiresAt && new Date(a.expiresAt).getTime() <= Date.now();
            const active = a.isActive === true && !a.revokedAt && !expired && r.is_active === true && !r.deactivated_at;
            return <div key={a.id} className="inline-actions"><span>{a.roleName || a.roleCode} <StatusPill value={active ? 'active' : a.revokedAt ? 'revoked' : expired ? 'expired' : 'inactive'} /></span>{active && (a.roleCode === "pm" ? canPlatformAdmin : canManageProjectRoles && !manualTrialRequested) && <ActionButton variant="secondary" disabled={membershipBusyId === String(r.id)} onClick={() => revokeRoleAssignment(r, a)}>Nonaktifkan role</ActionButton>}</div>;
          }) : <span className="muted">Belum ada role</span>}</div> },
          { key: 'is_active', label: 'Status membership', render: r => <StatusPill value={r.is_active && !r.deactivated_at && (!r.expires_at || new Date(r.expires_at).getTime() > Date.now()) ? 'active' : 'inactive'} /> },
          { key: 'action', label: 'Membership', render: r => canManageMemberships && !manualTrialRequested ? <ActionButton variant="secondary" disabled={membershipBusyId === String(r.id)} onClick={() => {
            const currentlyActive = r.is_active && !r.deactivated_at && (!r.expires_at || new Date(r.expires_at).getTime() > Date.now());
            updateMembership(r, currentlyActive
              ? { isActive: false }
              : { isActive: true, ...(r.expires_at && new Date(r.expires_at).getTime() <= Date.now() ? { expiresAt: null } : {}) });
          }}>{membershipBusyId === String(r.id) ? 'Memproses…' : r.is_active && !r.deactivated_at && (!r.expires_at || new Date(r.expires_at).getTime() > Date.now()) ? 'Nonaktifkan membership' : 'Aktifkan membership'}</ActionButton> : <span className="muted">{manualTrialRequested && canManageMemberships ? 'Unavailable in simulation' : '—'}</span> }
        ]} emptyTitle="Belum ada anggota" emptyText="Belum ada keanggotaan untuk proyek ini." />}
      </>}
    </Card>}
    {canPlatformAdmin && accessSection === 'catalog' && <>
    <Card><PanelHeading title="Template role Project (canonical)" description="Template sistem yang menjadi sumber role dan permission Project. Template PM bersifat permanen dan hanya dapat diberikan melalui appointment Admin." />{roleTemplates.loading ? <Loading /> : roleTemplates.error ? <ErrorState message={roleTemplates.error} retry={roleTemplates.refresh} /> : <DataTable rows={roleTemplates.data?.templates || []} columns={[
      { key: 'code', label: 'Kode', render: r => <span className="mono">{r.code}</span> },
      { key: 'label', label: 'Role', render: r => <strong>{r.label}</strong> },
      { key: 'domain', label: 'Domain' },
      { key: 'assignmentMode', label: 'Metode penetapan' },
      { key: 'mandatory', label: 'Sistem', render: r => <StatusPill value={r.mandatory ? 'mandatory' : 'optional'} /> },
      { key: 'permissionCodes', label: 'Permission', render: r => `${(r.permissionCodes || []).length} permission` },
      { key: 'restrictions', label: 'Batasan', render: r => (r.restrictions || []).join(' ') || '—' },
    ]} emptyTitle="Template role belum tersedia" emptyText="Katalog canonical tidak dapat dimuat." />}</Card>
    <Card><PanelHeading title="Permission katalog" description="Daftar permission aktif yang menjadi dasar template dan policy; bukan izin untuk membuat kombinasi permission bebas." />{permissionCatalogue.loading ? <Loading /> : permissionCatalogue.error ? <ErrorState message={permissionCatalogue.error} retry={permissionCatalogue.refresh} /> : <DataTable rows={permissionCatalogue.data?.permissions || []} columns={[{ key: 'code', label: 'Code', render: r => <span className="mono">{String(r.code || '')}</span> }, { key: 'name', label: 'Permission' }, { key: 'description', label: 'Keterangan' }]} emptyTitle="Permission katalog kosong" emptyText="Tidak ada permission aktif yang dikembalikan API." />}</Card>
    <Card><PanelHeading title="Role katalog legacy" description="Katalog kompatibilitas lama. Gunakan template role Project canonical di atas untuk desain role dan assignment baru." />{roles.loading ? <Loading /> : roles.error ? <ErrorState message={roles.error} retry={roles.refresh} /> : <DataTable rows={roles.data?.roles || []} columns={[{ key: 'name', label: 'Role', render: r => <strong>{r.name}</strong> }, { key: 'description', label: 'Deskripsi' }, { key: 'is_active', label: 'Status', render: r => <StatusPill value={r.is_active ? 'active' : 'inactive'} /> }]} />}</Card>
    </>}
  </>;
}
function TrainingCenterPage({projectId,activeUser,onNotice}:{projectId:string;activeUser?:AnyRecord;onNotice:(kind:'success'|'error'|'info',text:string)=>void}) {
  const scenarios=useLoad<{scenarios?:AnyRecord[]}>(()=>get('/demo/training/scenarios'),[]);
  const runs=useLoad<{runs?:AnyRecord[]}>(()=>get('/demo/training/runs'),[activeUser?.id]);
  const projects=useLoad<{projects?:AnyRecord[]}>(()=>get('/projects'),[]);
  const [scenarioId,setScenarioId]=useState('export-readiness');
  const [selectedProjectId,setSelectedProjectId]=useState(projectId||'');
  const [busy,setBusy]=useState('');
  const scenarioRows=scenarios.data?.scenarios||[];
  const projectRows=projects.data?.projects||[];
  useEffect(()=>{if(!selectedProjectId&&projectRows.length)setSelectedProjectId(projectRows[0].id);},[selectedProjectId,projectRows]);
  const startRun=async()=>{
    if(!selectedProjectId||!scenarioId)return;
    setBusy('start');
    try{await post('/demo/training/runs',{scenarioId,projectId:selectedProjectId});runs.refresh();onNotice('success','Training run dimulai dengan data sintetis.');}
    catch(e:any){onNotice('error',e?.message||'Training run tidak dapat dimulai.');}
    finally{setBusy('');}
  };
  const completeStep=async(runId:string,stepId:string)=>{
    const key=runId+':'+stepId;setBusy(key);
    try{await post(`/demo/training/runs/${encodeURIComponent(runId)}/steps/${encodeURIComponent(stepId)}/complete`,{result:'pass'});runs.refresh();onNotice('success','Bukti langkah training tercatat.');}
    catch(e:any){onNotice('error',e?.message||'Langkah belum memenuhi prasyarat.');}
    finally{setBusy('');}
  };
  return <div className="role-dashboard">
    <PageTitle eyebrow="MANUAL TRIAL · SYNTHETIC ONLY" title="Simulation & Training Center" subtitle="Scenario training terisolasi dan hanya tersimpan di memori. Pertahankan sesi Trainer/Admin selama peserta lintas-role berlatih; logout sesi terakhir akan mereset seluruh simulasi. Neon, storage, dan proses produksi tidak disentuh." />
    <Card><PanelHeading title="Mulai skenario" description="Trainer/Admin memulai run untuk Project sintetis. Setiap langkah hanya dapat lulus jika prasyarat data aktual dalam simulasi terpenuhi." />
      <div className="form-grid">
        <FormField label="Project simulasi"><select value={selectedProjectId} onChange={e=>setSelectedProjectId(e.target.value)}><option value="">Pilih Project</option>{projectRows.map(p=><option key={p.id} value={p.id}>{p.name} · {p.id}</option>)}</select></FormField>
        <FormField label="Scenario"><select value={scenarioId} onChange={e=>setScenarioId(e.target.value)}>{scenarioRows.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></FormField>
      </div>
      {scenarioRows.find(s=>s.id===scenarioId)?.description&&<p className="muted">{scenarioRows.find(s=>s.id===scenarioId)?.description}</p>}
      <div className="form-actions"><ActionButton onClick={startRun} disabled={!selectedProjectId||!scenarioId||busy==='start'||activeUser?.isAdmin!==true}>{busy==='start'?'Memulai…':'Mulai Training Run'}</ActionButton></div>
    </Card>
    <Card><PanelHeading title="Scenario catalog" description="Step, role peserta, dan bukti yang akan dievaluasi server." />
      <DataTable columns={[{key:'title',label:'Scenario'},{key:'description',label:'Deskripsi'},{key:'stepCount',label:'Langkah'},{key:'steps',label:'Role',render:s=><span>{Array.from(new Set((s.steps||[]).flatMap((x:any)=>x.roleCodes))).join(', ')}</span>}]} rows={scenarioRows} emptyTitle="Scenario belum tersedia" emptyText="API training belum memuat catalog." />
    </Card>
    <Card><PanelHeading title="Training progress" description="Peserta menyelesaikan langkah dengan role yang sesuai. Tombol completion menjalankan evaluasi prasyarat di API." action={<ActionButton variant="secondary" onClick={()=>runs.refresh()}>Refresh</ActionButton>} />
      {(runs.data?.runs||[]).map((run:any)=>{
        const scenario=scenarioRows.find(s=>s.id===run.scenario_id);
        const results=run.step_results||[];
        return <div key={run.id} className="training-run-card">
          <div className="training-run-header"><div><strong>{run.scenario_title}</strong><p className="muted">{run.id} · {run.project_id}</p></div><StatusPill value={run.status}/></div>
          <div className="training-step-list">{(scenario?.steps||[]).map((step:any)=>{
            const prior=results.find((x:any)=>x.step_id===step.id&&x.result==='pass');
            const trainingRoleCode=activeUser?.role==='pm_secondary'?'pm':activeUser?.role==='warehouse'?'warehouse_manager':activeUser?.role;
            const roleCandidates=[activeUser?.role,activeUser?.roleCode,activeUser?.role_code,activeUser?.canonicalRoleCode,activeUser?.personaKey,...(activeUser?.projectMemberships||[]).flatMap((m:any)=>(m.roleAssignments||[]).flatMap((a:any)=>[a.roleCode,a.role_code,a.roleName]))].filter(Boolean).map((code:any)=>String(code).trim().toLowerCase().replace(/[\s-]+/g,"_"));
            const portalRoleMatches=(step.id==="portal-buyer-scope"&&roleCandidates.some((code:string)=>["buyer","external_buyer","buyer_portal"].includes(code)))||(step.id==="portal-supplier-scope"&&roleCandidates.some((code:string)=>["supplier","external_supplier","supplier_portal"].includes(code)))||(step.id==="portal-funder-scope"&&roleCandidates.some((code:string)=>["funder","external_funder","funder_portal"].includes(code)));
            // Manual Trial partner completion controls are intentionally optimistic; the API remains authoritative for persona, project, entity scope and evidence preconditions.
            const portalTrialStep=activeUser?.manualTrialMode===true&&["portal-buyer-scope","portal-supplier-scope","portal-funder-scope"].includes(step.id);
            const allowed=activeUser?.isAdmin===true||step.roleCodes.some((code:string)=>roleCandidates.includes(code))||step.roleCodes.includes(trainingRoleCode)||portalRoleMatches||portalTrialStep;
            return <div className="training-step-row" key={step.id}><div className="training-step-copy"><strong>{step.label}</strong><small>Role: {step.roleCodes.join(' / ')} · {step.evidenceHint}</small>{prior&&<small className="training-step-evidence">Lulus oleh {prior.actor_user_id} · {prior.completed_at}</small>}</div><div className="training-step-action">{prior?<StatusPill value="completed"/>:<ActionButton variant="secondary" disabled={!allowed||busy===run.id+':'+step.id||run.status==='completed'} onClick={()=>completeStep(run.id,step.id)}>{busy===run.id+':'+step.id?'Memproses…':'Catat lulus'}</ActionButton>}</div></div>;
          })}</div>
        </div>;
      })}
      {!runs.loading&&!runs.data?.runs?.length&&<EmptyState title="Belum ada training run" desc="Trainer/Admin dapat memulai skenario di atas."/>}
    </Card>
  </div>;
}

function ManualTrialUnavailablePage({title,description}:{title:string;description:string}) {
  return <div className="role-dashboard"><PageTitle eyebrow="MANUAL TRIAL · SYNTHETIC ONLY" title={title} subtitle={description}/><Card><PanelHeading title="Tidak disimulasikan pada Manual Trial" description="Halaman ini memerlukan perangkat lapangan, layanan eksternal, atau koneksi storage/live API yang sengaja tidak diaktifkan pada mode lokal."/><div className="identity-error"><strong>Acceptance boundary</strong><p>Manual Trial tidak mengakses kamera/GPS, Neon, object storage, provider eksternal, atau mengirim data real. Jangan menafsirkan halaman ini sebagai bukti field-capture atau sync berhasil.</p></div><div className="form-actions"><Link className="secondary-button" to="/my-work">Kembali ke Task Inbox</Link><Link className="secondary-button" to="/">Dashboard Simulasi</Link></div></Card></div>;
}

function ForgotPasswordPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = email.trim().toLowerCase();
    if (!normalized) { onNotice('error', 'Email wajib diisi.'); return; }
    setBusy(true);
    try {
      const res: any = await authClient.requestPasswordReset({ email: normalized, redirectTo: `${window.location.origin}/reset-password` });
      if (res?.error) throw new Error(res.error.message || 'Permintaan reset password gagal.');
      onNotice('success', res?.data?.message || 'Jika email terdaftar, instruksi reset password telah dikirim.');
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Permintaan reset password gagal.');
    } finally {
      setBusy(false);
    }
  };
  return <div className="login-screen">
    <div className="login-form-side" style={{ gridColumn: '1 / -1' }}>
      <form className="login-card" onSubmit={submit}>
        <div className="login-kicker">PASSWORD RECOVERY</div>
        <h2>Lupa password</h2>
        <p className="muted">Masukkan email akun PKE. Sistem akan mengirim instruksi reset jika akun terdaftar.</p>
        
        <FormField label="Email"><input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="nama@perusahaan.com" /></FormField>
        <div className="form-actions"><button type="button" className="secondary-button" onClick={() => navigate('/login')}>Kembali ke login</button><button className="primary-button" disabled={busy}>{busy ? 'Mengirim…' : 'Kirim instruksi'}</button></div>
      </form>
    </div>
  </div>;
}

function ResetPasswordPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) { onNotice('error', 'Token reset tidak ditemukan. Buka tautan dari email reset.'); return; }
    if (password.length < PASSWORD_MIN_LENGTH) { onNotice('error', `Password minimal ${PASSWORD_MIN_LENGTH} karakter.`); return; }
    if (password.length > PASSWORD_MAX_LENGTH) { onNotice('error', `Password maksimal ${PASSWORD_MAX_LENGTH} karakter.`); return; }
    if (password !== confirm) { onNotice('error', 'Konfirmasi password tidak cocok.'); return; }
    setBusy(true);
    try {
      const res: any = await authClient.resetPassword({ newPassword: password, token });
      if (res?.error) throw new Error(res.error.message || 'Reset password gagal.');
      onNotice('success', 'Password berhasil diubah. Silakan masuk kembali.');
      navigate('/login');
    } catch (e) {
      onNotice('error', e instanceof Error ? e.message : 'Reset password gagal.');
    } finally {
      setBusy(false);
    }
  };
  return <div className="login-screen">
    <div className="login-form-side" style={{ gridColumn: '1 / -1' }}>
      <form className="login-card" onSubmit={submit}>
        <div className="login-kicker">RESET PASSWORD</div>
        <h2>Atur password baru</h2>
        <p className="muted">Password minimal {PASSWORD_MIN_LENGTH} karakter, maksimal {PASSWORD_MAX_LENGTH} karakter.</p>
        {!token && <div className="identity-error">Token reset tidak ditemukan atau tidak valid. Buka tautan dari email reset.</div>}
        
        <FormField label="Password baru"><div className="password-field"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} placeholder="Minimal 8 karakter" /><button type="button" className="icon-button" onClick={() => setShowPassword(v => !v)} aria-label="Tampilkan/sembunyikan password">{showPassword ? 'Sembunyikan' : 'Tampilkan'}</button></div></FormField>
        <FormField label="Konfirmasi password"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required minLength={PASSWORD_MIN_LENGTH} maxLength={PASSWORD_MAX_LENGTH} placeholder="Ulangi password" /></FormField>
        {password && confirm && password !== confirm && <p className="muted">Konfirmasi password belum cocok.</p>}
        <div className="form-actions"><button type="button" className="secondary-button" onClick={() => navigate('/login')}>Kembali ke login</button><button className="primary-button" disabled={busy || !token}>{busy ? 'Menyimpan…' : 'Simpan password baru'}</button></div>
      </form>
    </div>
  </div>;
}
function ProjectDetailPage({ activeUser, onNotice, onSelectProjectContext }: { activeUser?: AnyRecord; onNotice: (kind: 'success' | 'error' | 'info', text: string) => void; onSelectProjectContext?: (projectId: string) => void }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const detail = useLoad<any>(() => id ? get('/projects/' + encodeURIComponent(id) + '/detail') : Promise.resolve({}), [id]);
  const canContracts = hasProjectPermission('contract.view', activeUser);
  const canTasks = hasProjectPermission('project.tasks.view', activeUser);
  const canOperations = hasProjectPermission('operations.view', activeUser);
  const canInventory = hasProjectPermission('inventory.view', activeUser);
  const canDocuments = hasProjectPermission('documents.view', activeUser);
  const canLogistics = hasProjectPermission('logistics.view', activeUser);
  const canPks = hasProjectPermission('pks.site.view', activeUser);
  const contracts = useLoad<any>(() => id && canContracts ? get('/contracts?projectId='+encodeURIComponent(id)) : Promise.resolve({contracts:[]}), [id,canContracts]);
  const programs = useLoad<any>(() => id && canContracts ? get('/contract-programs?projectId='+encodeURIComponent(id)) : Promise.resolve({contractPrograms:[]}), [id,canContracts]);
  const tasks = useLoad<any>(() => id && canTasks ? get('/projects/'+encodeURIComponent(id)+'/work-items') : Promise.resolve({workItems:[]}), [id,canTasks]);
  const inventory = useLoad<any>(() => id && canInventory ? get('/inventory-lots?projectId='+encodeURIComponent(id)) : Promise.resolve({inventoryLots:[]}), [id,canInventory]);
  const trips = useLoad<any>(() => id && canLogistics ? get('/truck-trips?projectId='+encodeURIComponent(id)) : Promise.resolve({truckTrips:[]}), [id,canLogistics]);
  const documents = useLoad<any>(() => id && canDocuments ? get('/projects/'+encodeURIComponent(id)+'/documents') : Promise.resolve({documents:[]}), [id,canDocuments]);
  const requirements = useLoad<any>(() => id && canDocuments ? get('/projects/'+encodeURIComponent(id)+'/document-requirements') : Promise.resolve({documentRequirements:[]}), [id,canDocuments]);
  const supply = useLoad<any>(() => id && canPks ? get('/projects/'+encodeURIComponent(id)+'/pks-sites') : Promise.resolve({participations:[]}), [id,canPks]);
  const progress = useLoad<any>(() => id && canTasks && canOperations ? get('/projects/'+encodeURIComponent(id)+'/progress-summary') : Promise.resolve(null), [id,canTasks,canOperations]);
  const sources = {
    contracts:{label:'Contracts',rows:contracts.loading ? [] : contracts.data?.contracts||[],loading:contracts.loading,error:contracts.error,available:true,authorized:canContracts,payloadValid:Array.isArray(contracts.data?.contracts)},
    programs:{label:'Contract Programs',rows:programs.loading ? [] : programs.data?.contractPrograms||[],loading:programs.loading,error:programs.error,available:true,authorized:canContracts,payloadValid:Array.isArray(programs.data?.contractPrograms)},
    tasks:{label:'Work Items',rows:tasks.loading ? [] : tasks.data?.workItems||[],loading:tasks.loading,error:tasks.error,available:true,authorized:canTasks,payloadValid:Array.isArray(tasks.data?.workItems)},
    inventory:{label:'Inventory Lots',rows:inventory.loading ? [] : inventory.data?.inventoryLots||[],loading:inventory.loading,error:inventory.error,available:true,authorized:canInventory,payloadValid:Array.isArray(inventory.data?.inventoryLots)},
    trips:{label:'Truck Trips',rows:trips.loading ? [] : trips.data?.truckTrips||[],loading:trips.loading,error:trips.error,available:true,authorized:canLogistics,payloadValid:Array.isArray(trips.data?.truckTrips)},
    documents:{label:'Documents',rows:documents.loading ? [] : documents.data?.documents||[],loading:documents.loading,error:documents.error,available:true,authorized:canDocuments,payloadValid:Array.isArray(documents.data?.documents)},
    requirements:{label:'Document Requirements',rows:requirements.loading ? [] : requirements.data?.documentRequirements||[],loading:requirements.loading,error:requirements.error,available:true,authorized:canDocuments,payloadValid:Array.isArray(requirements.data?.documentRequirements)},
    supply:{label:'PKS Participation',rows:supply.loading ? [] : supply.data?.participations||[],loading:supply.loading,error:supply.error,available:true,authorized:canPks,payloadValid:Array.isArray(supply.data?.participations)},
    production:{label:'Production',rows:[],available:false},
    qa:{label:'QA / Lab Release',rows:[],available:false},
    port:{label:'Port / Terminal',rows:[],available:false},
    loading:{label:'Loading / Survey',rows:[],available:false},
    voyage:{label:'Voyage',rows:[],available:false},
    finance:{label:'Finance / Settlement',rows:[],available:false},
  };
  const detailIsCurrent = String(detail.data?.project?.id || '') === String(id || '');
  const sourceFreshness = detailIsCurrent ? (detail.data?.dataFreshness || detail.data?.updatedAt || detail.data?.project?.updated_at || null) : null;
  return <div className="project-detail-page">
    <PageTitle eyebrow="PROJECT WORKSPACE" title={detailIsCurrent ? (detail.data?.project?.name || 'Project 360') : 'Project 360'} subtitle="Lifecycle, dependency, evidence and next-action view for the selected export project." actions={<button className="secondary-button" onClick={()=>navigate('/projects')}><ArrowLeft size={16}/> Kembali</button>}/>
    {detail.loading ? <Loading text="Memuat project dan source terkait…"/> : detail.error ? <ErrorState message={detail.error} retry={detail.refresh}/> : !detailIsCurrent ? <Loading text="Memuat project dan source terkait…"/> : <>
      <div className="form-actions project-detail-actions">{hasProjectPermission("project.update", activeUser) && <ActionButton onClick={() => navigate("/projects/" + id + "/edit")}>Edit Project</ActionButton>}{hasProjectPermission("project.configuration.manage", activeUser) && <ActionButton variant="secondary" onClick={() => navigate("/projects/" + id + "/configuration")}>Konfigurasi</ActionButton>}{hasAnyProjectPermission(["project.members.view", "project.members.manage"], activeUser) && <ActionButton variant="secondary" onClick={() => navigate("/projects/" + id + "/members")}>Anggota</ActionButton>}{hasProjectPermission("project.roles.manage", activeUser) && <ActionButton variant="secondary" onClick={() => navigate("/projects/" + id + "/roles")}>Role</ActionButton>}</div>
      <PMProject360 project={detail.data?.project} sources={sources} projectId={id||''} freshness={sourceFreshness} allowedPages={visiblePageKeys(activeUser || {})} progressSummary={progress.data} progressLoading={progress.loading} progressError={progress.error} progressAuthorized={canTasks && canOperations} manualTrialMode={manualTrialRequested} onOpenWorkspace={(path: string) => { if (id) onSelectProjectContext?.(id); navigate(path); }}/>
    </>}
  </div>;
};

// ============================================
// Project Roles Page
// ============================================
function ProjectRolesPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const roles = useLoad<{ roles?: AnyRecord[] }>(() => id ? get(`/projects/${id}/roles`) : Promise.resolve({}), [id]);
  const templates = useLoad<{ templates?: AnyRecord[] }>(() => get('/role-templates'), []);
  const [busyRole, setBusyRole] = useState('');
  const activateTemplate = async (roleCode: string) => {
    if (!id || !roleCode || roleCode === 'pm') return;
    setBusyRole(roleCode);
    try {
      await post(`/projects/${id}/role-templates/${encodeURIComponent(roleCode)}/activate`, {});
      onNotice('success', `Template role ${roleCode} diaktifkan pada Project ini. Tetapkan pengguna melalui Anggota Project.`);
      await roles.refresh();
    } catch (error) {
      onNotice('error', error instanceof Error ? error.message : 'Template role tidak dapat diaktifkan. Periksa permission Project dan katalog database.');
    } finally { setBusyRole(''); }
  };
  const activeCodes = new Set((roles.data?.roles || []).filter(r => r.is_active === true).map(r => r.role_code));
  return <>
    <PageTitle eyebrow="PROJECT ROLES" title="Role proyek" subtitle="Aktifkan template role sistem yang diperlukan oleh Project. Ini bukan pembuat custom role; permission setiap template dikendalikan oleh katalog canonical." actions={<ActionButton variant="secondary" onClick={() => navigate(`/projects/${id}`)}><ArrowLeft size={16} /> Kembali</ActionButton>} />
    <Card><PanelHeading title="Role yang sudah aktif" description="Role aktif menjadi pilihan untuk penetapan anggota Project. Role PM ditetapkan terpisah melalui appointment Platform Admin." action={<button className="icon-button" onClick={roles.refresh} title="Refresh"><RefreshCw size={16} /></button>} />
      {roles.loading ? <Loading /> : roles.error ? <ErrorState message={roles.error} retry={roles.refresh} /> : <DataTable rows={roles.data?.roles || []} columns={[{ key: 'role_code', label: 'Kode', render: r => <strong>{r.role_code}</strong> }, { key: 'name', label: 'Nama' }, { key: 'description', label: 'Deskripsi' }, { key: 'is_active', label: 'Status', render: r => <StatusPill value={r.is_active ? 'active' : 'inactive'} /> }]} emptyTitle="Belum ada role Project aktif" emptyText="Aktifkan template yang dibutuhkan dari katalog di bawah." />}
    </Card>
    <Card><PanelHeading title="Template role canonical" description="Template PM tidak dapat diaktifkan di sini karena penunjukannya harus melalui appointment Admin. Template lain diaktifkan sesuai kebutuhan Project." action={<button className="icon-button" onClick={templates.refresh} title="Refresh template"><RefreshCw size={16} /></button>} />
      {templates.loading ? <Loading /> : templates.error ? <ErrorState message={templates.error} retry={templates.refresh} /> : <DataTable rows={templates.data?.templates || []} columns={[
        { key: 'code', label: 'Kode', render: r => <strong className="mono">{r.code}</strong> },
        { key: 'label', label: 'Nama role' },
        { key: 'domain', label: 'Domain' },
        { key: 'permissionCodes', label: 'Permission', render: r => `${(r.permissionCodes || []).length} permission` },
        { key: 'assignmentMode', label: 'Penetapan' },
        { key: 'action', label: 'Aksi', render: r => r.code === 'pm' || r.assignmentMode === 'appointment'
          ? <StatusPill value="admin appointment" />
          : activeCodes.has(r.code) ? <StatusPill value="active" /> : <button type="button" className="primary-button" disabled={!!busyRole} onClick={() => void activateTemplate(r.code)}>{busyRole === r.code ? 'Mengaktifkan…' : 'Aktifkan template'}</button> },
      ]} emptyTitle="Template role tidak tersedia" emptyText="Katalog canonical tidak dapat dimuat." />}
    </Card>
  </>;
}

// ============================================
// Project Members Page
// ============================================
function ProjectMembersPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const members = useLoad<{ members?: AnyRecord[] }>(() => id ? get(`/projects/${id}/members`) : Promise.resolve({}), [id]);
  return <>
    <PageTitle eyebrow="PROJECT MEMBERS" title="Anggota proyek" subtitle="Anggota yang terdaftar pada proyek ini." actions={<ActionButton variant="secondary" onClick={() => navigate(`/projects/${id}`)}><ArrowLeft size={16} /> Kembali</ActionButton>} />
    {members.loading ? <Loading /> : members.error ? <ErrorState message={members.error} retry={members.refresh} /> : <Card><DataTable rows={members.data?.members || []} columns={[
      { key: 'name', label: 'Nama', render: r => <strong>{r.name || r.email}</strong> },
      { key: 'email', label: 'Email' },
      { key: 'role_assignments', label: 'Role', render: r => (r.role_assignments || []).filter((a: AnyRecord) => a.isActive && !a.revokedAt && (!a.expiresAt || new Date(a.expiresAt).getTime() > Date.now())).map((a: AnyRecord) => a.roleCode).join(', ') || '—' },
      { key: 'is_active', label: 'Membership', render: r => <StatusPill value={r.is_active ? 'active' : 'inactive'} /> }
    ]} /></Card>}
  </>;
}

// ============================================
// Project Edit Page
// ============================================
function ProjectEditPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const detail = useLoad<{ project?: AnyRecord }>(() => id ? get(`/projects/${id}/detail`) : Promise.resolve({}), [id]);
  const [form, setForm] = useState({ name: '', description: '', status: 'draft', settlementUnit: 'MT', targetQuantity: '', exportCountryCode: '' });
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (detail.data?.project && !form.name) setForm({ name: detail.data.project.name || '', description: detail.data.project.description || '', status: detail.data.project.status || 'draft', settlementUnit: detail.data.project.settlement_unit || 'MT', targetQuantity: String(detail.data.project.target_quantity || ''), exportCountryCode: detail.data.project.export_country_code || '' }); }, [detail.data]);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await patch(`/projects/${id}`, { ...form, targetQuantity: Number(form.targetQuantity) });
      onNotice('success', 'Proyek berhasil diperbarui.');
      navigate(`/projects/${id}`);
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gagal memperbarui proyek.'); }
    finally { setBusy(false); }
  };
  return <>
    <PageTitle eyebrow="EDIT PROJECT" title="Ubah proyek" subtitle="Ubah informasi proyek. Kontrak dan buyer tidak dihapus saat proyek diubah." actions={<ActionButton variant="secondary" onClick={() => navigate(`/projects/${id}`)}><ArrowLeft size={16} /> Kembali</ActionButton>} />
    <Card className="form-panel"><PanelHeading title="Informasi proyek" description="Simpan perubahan sebagai draft." />
      <form className="form-grid" onSubmit={save}>
        <FormField label="Nama proyek"><input value={form.name} onChange={e => setForm((v: any) => ({ ...v, name: e.target.value }))} required placeholder="Contoh: PKE China Cycle 01" /></FormField>
        <FormField label="Status"><select value={form.status} onChange={e => setForm((v: any) => ({ ...v, status: e.target.value }))}><option value="draft">Draft</option><option value="active">Active</option></select></FormField>
        <FormField label="Target kuantitas"><input type="number" min="0.01" step="0.01" value={form.targetQuantity} onChange={e => setForm((v: any) => ({ ...v, targetQuantity: e.target.value }))} required /></FormField>
        <FormField label="Satuan settlement"><select value={form.settlementUnit} onChange={e => setForm((v: any) => ({ ...v, settlementUnit: e.target.value }))}><option>MT</option><option>Ton</option><option>Shipment</option><option>Tranche</option></select></FormField>
        <FormField label="Kode negara tujuan (opsional)"><input value={form.exportCountryCode} onChange={e => setForm((v: any) => ({ ...v, exportCountryCode: e.target.value }))} maxLength={2} placeholder="Contoh: CN" /></FormField>
        <FormField label="Deskripsi" wide><textarea rows={2} value={form.description} onChange={e => setForm((v: any) => ({ ...v, description: e.target.value }))} /></FormField>
        <div className="form-actions"><ActionButton variant="secondary" onClick={() => navigate(`/projects/${id}`)}>Batal</ActionButton><button className="primary-button">{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button></div>
      </form>
    </Card>
  </>;
};

// ============================================
// Project Configuration Page (module configuration engine)
// ============================================
function ProjectConfigurationPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const profile = useLoad<{ configuration?: AnyRecord; configuration_version?: number }>(() => id ? get(`/projects/${id}/operating-profile`) : Promise.resolve({}), [id]);
  const readiness = useLoad<AnyRecord[]>(() => id ? get(`/projects/${id}/module-readiness`).then((r: any) => r.readiness || []) : Promise.resolve([]), [id]);
  const MODULES: { key: string; label: string; desc: string }[] = [
    { key: 'product_specs', label: 'Product Specifications', desc: 'Spesifikasi produk proyek.' },
    { key: 'documents', label: 'Documents', desc: 'Manajemen dokumen dan berkas.' },
    { key: 'compliance', label: 'Compliance', desc: 'Pemeriksaan kepatuhan ekspor.' },
    { key: 'workflow', label: 'Workflow', desc: 'Alur kerja dan persetujuan.' },
    { key: 'approvals', label: 'Approvals', desc: 'Manajemen persetujuan dokumen.' },
    { key: 'notifications', label: 'Notifications', desc: 'Notifikasi internal proyek.' },
    { key: 'pks', label: 'PKS', desc: 'Pusat pengolahan sawit.' },
    { key: 'supplier', label: 'Supplier', desc: 'Partisipasi supplier.' },
    { key: 'procurement', label: 'Procurement', desc: 'Pengadaan barang dan jasa.' },
    { key: 'inventory', label: 'Inventory', desc: 'Manajemen persediaan.' },
    { key: 'trucking', label: 'Trucking', desc: 'Angkutan darat.' },
    { key: 'warehouse', label: 'Warehouse', desc: 'Gudang dan penyimpanan.' },
    { key: 'port_operations', label: 'Port Operations', desc: 'Operasi pelabuhan.' },
    { key: 'loading', label: 'Loading', desc: 'Pemuatan kapal.' },
    { key: 'vessel', label: 'Vessel', desc: 'Manajemen kapal.' },
    { key: 'voyage', label: 'Voyage', desc: 'Perjalanan pelayaran.' },
    { key: 'shipment', label: 'Shipment', desc: 'Pengiriman barang.' },
    { key: 'tracking', label: 'Tracking', desc: 'Pelacakan pengiriman.' },
    { key: 'finance', label: 'Finance', desc: 'Keuangan proyek.' },
    { key: 'accounting', label: 'Accounting', desc: 'Akuntansi dan buku besar.' },
    { key: 'fx', label: 'FX', desc: 'Valuta asing.' },
    { key: 'financing', label: 'Financing', desc: 'Pembiayaan.' },
    { key: 'reporting', label: 'Reporting', desc: 'Laporan proyek.' },
    { key: 'visual_reporting', label: 'Visual Reporting', desc: 'Laporan visual.' }
  ];
  const DEPS: Record<string, string> = { procurement: 'pks', inventory: 'pks', trucking: 'logistics_mode', warehouse: 'inventory', port_operations: 'logistics_mode', loading: 'warehouse', vessel: 'port_operations', voyage: 'vessel', shipment: 'loading', tracking: 'shipment', finance: 'procurement', accounting: 'finance', fx: 'finance', financing: 'finance', reporting: 'documents', visual_reporting: 'reporting', workflow: 'documents', approvals: 'workflow' };
  const enabled = new Set(Object.entries(profile.data?.configuration?.modules || {}).filter(([_, v]: any) => v.enabled).map(([k]) => k));
  const isReady = (key: string) => readiness.data?.find((r: any) => r.module_name === key)?.readiness === 'ready';
  const toggle = async (key: string) => {
    const next = !enabled.has(key);
    const config = JSON.parse(JSON.stringify(profile.data?.configuration || { schema_version: 1, modules: {} }));
    config.modules[key] = { enabled: next };
    try {
      await patch(`/projects/${id}/operating-profile`, { configuration: config });
      onNotice('success', `Modul ${key} ${next ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gagal mengubah konfigurasi modul.'); }
  };
  return <>
    <PageTitle eyebrow="PROJECT CONFIGURATION" title="Konfigurasi modul" subtitle="Aktifkan/nonaktifkan modul per proyek. Beberapa modul bergantung pada modul lain." actions={<ActionButton variant="secondary" onClick={() => navigate(`/projects/${id}`)}><ArrowLeft size={16} /> Kembali</ActionButton>} />
    <div className="module-grid">
      {MODULES.map(m => {
        const on = enabled.has(m.key);
        const ready = isReady(m.key);
        const dep = DEPS[m.key];
        const blocked = !!dep && !enabled.has(dep);
        return <div className={`module-card ${blocked ? 'blocked' : ''}`} key={m.key}>
          <div className="module-head"><label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}><input type="checkbox" checked={on} disabled={blocked} onChange={() => toggle(m.key)} /><strong>{m.label}</strong>{dep && !blocked ? <span style={{ fontSize: '10px', color: '#758493' }}> · perlu {dep}</span> : null}</label><span className={`readiness-badge ${blocked ? 'blocked' : (ready ? 'ready' : 'disabled')}`}>{blocked ? 'blocked' : (ready ? 'ready' : 'disabled')}</span></div>
          <div className="module-body">{m.desc}</div>
        </div>;
      })}
    </div>
  </>;
};

// ============================================
// Project Wizard Page (9-step setup wizard)
// ============================================

function ProjectWizardPage({ onNotice }: { onNotice: (kind: 'success' | 'error' | 'info', text: string) => void }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const programs = useLoad<{ contractPrograms?: AnyRecord[] }>(() => get('/contract-programs'), []);
  const [form, setForm] = useState<any>({ contractProgramId: '', createContractProgram: null as any, buyerId: '', contractId: '', name: '', targetQuantity: '', settlementUnit: 'MT', exportCountryCode: '', description: '' });
  const steps = [
    { n: 1, label: 'Identitas & kontrak' }, { n: 2, label: 'Produk & spesifikasi' }, { n: 3, label: 'Sumber pasokan' },
    { n: 4, label: 'Logistik & pelabuhan' }, { n: 5, label: 'Jadwal target' }, { n: 6, label: 'Dokumen & compliance' },
    { n: 7, label: 'Akses & notifikasi' }, { n: 8, label: 'Operasional' }, { n: 9, label: 'Review & aktivasi' },
  ];
  const saveDraft = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (step === 1) {
        await post('/projects', { ...form, targetQuantity: Number(form.targetQuantity) });
        onNotice('success', 'Draft proyek disimpan.');
        setStep(2);
      } else {
        onNotice('error', 'Penyimpanan draft untuk langkah ini belum tersedia pada backend. Lengkapi detail lanjutan setelah proyek dibuat atau saat endpoint draft per-langkah tersedia.');
      }
    } catch (e) { onNotice('error', e instanceof Error ? e.message : 'Gagal menyimpan draft.'); }
    finally { setBusy(false); }
  };
  const prev = () => setStep(s => Math.max(1, s - 1));
  const next = () => { if (step < 9) setStep(s => s + 1); };
  return <>
    <PageTitle eyebrow="PROJECT WIZARD" title="Buat proyek baru" subtitle={"Langkah " + step + " dari 9 - " + (steps.find(s => s.n === step)?.label || "")} actions={<div className="page-actions"><ActionButton variant="secondary" onClick={() => navigate('/projects')}><ArrowLeft size={16} /> Kembali ke daftar</ActionButton></div>} />
    <div className="wizard-steps">{steps.map(s => <div className={s.n <= step ? 'wizard-step active' : 'wizard-step'} key={s.n}><span className="step-num">{s.n}</span><span className="step-label">{s.label}</span></div>)}</div>
    <Card className="form-panel"><PanelHeading title={steps.find(s => s.n === step)?.label || ''} description={`Simpan draft pada setiap langkah. Proyek awalnya berstatus draft, belum aktif.`} />
      {step === 1 && <form className="form-grid" onSubmit={saveDraft}>
        {!programs.data?.contractPrograms?.length ? <div className="inline-warning"><CircleAlert size={17} /> Buat program kontrak terlebih dahulu pada menu Program Kontrak, atau aktifkan opsi buat baru di bawah.</div> : null}
        <FormField label="Gunakan program kontrak existing"><select value={form.contractProgramId} onChange={e => setForm((v: any) => ({ ...v, contractProgramId: e.target.value, createContractProgram: e.target.value ? null : form.createContractProgram }))}><option value="">— Pilih program kontrak —</option>{(programs.data?.contractPrograms || []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></FormField>
        <FormField label="Atau buat program kontrak baru"><label style={{ display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" checked={!!form.createContractProgram} onChange={e => setForm((v: any) => ({ ...v, createContractProgram: e.target.checked ? {} : null, contractProgramId: e.target.checked ? '' : v.contractProgramId }))} /> Buat program baru saat project dibuat</label></FormField>
        {form.createContractProgram && <>
          <FormField label="Nama program baru"><input value={form.createContractProgram.name || ''} onChange={e => setForm((v: any) => ({ ...v, createContractProgram: { ...v.createContractProgram!, name: e.target.value } }))} placeholder="Contoh: Program China 01" /></FormField>
          <FormField label="Cadence"><select value={form.createContractProgram.cadence || 'scheduled'} onChange={e => setForm((v: any) => ({ ...v, createContractProgram: { ...v.createContractProgram!, cadence: e.target.value } }))}><option value="scheduled">scheduled</option><option value="monthly">monthly</option><option value="quarterly">quarterly</option></select></FormField>
          <FormField label="Buyer ID (opsional)"><input value={form.buyerId} onChange={e => setForm((v: any) => ({ ...v, buyerId: e.target.value }))} placeholder="UUID buyer" /></FormField>
          <FormField label="Contract ID (opsional)"><input value={form.contractId} onChange={e => setForm((v: any) => ({ ...v, contractId: e.target.value }))} placeholder="UUID kontrak" /></FormField>
        </>}
        <FormField label="Nama proyek"><input value={form.name} onChange={e => setForm((v: any) => ({ ...v, name: e.target.value }))} required placeholder="Contoh: PKE China Cycle 01" /></FormField>
        <FormField label="Target kuantitas"><input type="number" min="0.01" step="0.01" value={form.targetQuantity} onChange={e => setForm((v: any) => ({ ...v, targetQuantity: e.target.value }))} required /></FormField>
        <FormField label="Satuan settlement"><select value={form.settlementUnit} onChange={e => setForm((v: any) => ({ ...v, settlementUnit: e.target.value }))}><option>MT</option><option>Ton</option><option>Shipment</option><option>Tranche</option></select></FormField>
        <FormField label="Kode negara tujuan (opsional)"><input value={form.exportCountryCode} onChange={e => setForm((v: any) => ({ ...v, exportCountryCode: e.target.value }))} maxLength={2} placeholder="Contoh: CN" /></FormField>
        <FormField label="Deskripsi" wide><textarea rows={2} value={form.description} onChange={e => setForm((v: any) => ({ ...v, description: e.target.value }))} /></FormField>
        <div className="form-actions"><ActionButton variant="secondary" disabled={step === 1} onClick={prev}><ArrowLeft size={16} /> Sebelumnya</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : (step < 9 ? 'Lanjutkan' : 'Buat proyek dan aktifkan')}</button></div>
      </form>}
      {step > 1 && <div className="inline-warning"><CircleAlert size={17} /> Langkah {step} ({steps.find(s => s.n === step)?.label}) belum memiliki endpoint penyimpanan draft terintegrasi. Langkah 1 (pembuatan proyek) sudah tersimpan; detail lanjutan harus diisi melalui modul terkait setelah proyek tersedia.</div>}
      {step > 1 && <div className="form-actions" style={{ marginTop: 16 }}><ActionButton variant="secondary" onClick={prev}><ArrowLeft size={16} /> Sebelumnya</ActionButton></div>}
    </Card>
  </>;
}

export default App;


function FinanceReadinessPanel({ projectId, canCreateFinance, canUpdateFinance, activeUser, onNotice }: {
  projectId: string;
  canCreateFinance: boolean;
  canUpdateFinance: boolean;
  activeUser?: AnyRecord;
  onNotice: (kind: 'success' | 'error' | 'info', text: string) => void;
}) {
  const obligations = useLoad<{ costObligations?: AnyRecord[] }>(
    () => projectId ? get(`/cost-obligations?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ costObligations: [] }),
    [projectId],
  );
  const profitability = useLoad<{ profitability?: AnyRecord | null; snapshotAvailable?: boolean }>(
    () => projectId ? get(`/project-profitability?projectId=${encodeURIComponent(projectId)}`) : Promise.resolve({ profitability: null, snapshotAvailable: false }),
    [projectId],
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<{ id: string } | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    costCategory: 'operational',
    costSubcategory: '',
    description: '',
    basis: '',
    quantity: '1',
    unit: 'MT',
    unitPrice: '0',
    currencyCode: 'IDR',
    exchangeRate: '1',
    estimatedTotal: '0',
    plannedDate: '',
    responsibleRole: '',
    quotationRef: '',
    assumptions: '',
  });
  const obligationRows = obligations.data?.costObligations || [];
  const saveObligation = async (e: FormEvent) => {
    e.preventDefault();
    if (!canCreateFinance || !projectId) return;
    setBusy(true);
    try {
      await post('/cost-obligations', {
        projectId,
        ...form,
        quantity: Number(form.quantity),
        unitPrice: Number(form.unitPrice),
        exchangeRate: Number(form.exchangeRate),
        estimatedTotal: Number(form.estimatedTotal),
        plannedDate: form.plannedDate || null,
      });
      onNotice('success', 'Draft kewajiban biaya tersimpan. Persetujuan memerlukan Finance checker yang berbeda.');
      setCreateOpen(false);
      setForm(v => ({ ...v, description: '', basis: '', quantity: '1', unitPrice: '0', estimatedTotal: '0', quotationRef: '', assumptions: '' }));
      obligations.refresh();
    } catch (error) { onNotice('error', error instanceof Error ? error.message : 'Kewajiban biaya tidak dapat disimpan.'); }
    finally { setBusy(false); }
  };
  const submitReview = async (approvalStatus: 'approved' | 'rejected') => {
    if (!reviewTarget || !canUpdateFinance || reviewNote.trim().length < 5) return;
    setBusy(true);
    try {
      await patch(`/cost-obligations/${encodeURIComponent(reviewTarget.id)}/review`, {
        approvalStatus,
        reviewNote: reviewNote.trim(),
      });
      onNotice('success', approvalStatus === 'approved' ? 'Kewajiban biaya disetujui oleh checker independen.' : 'Kewajiban biaya ditolak oleh checker independen.');
      setReviewTarget(null);
      setReviewNote('');
      obligations.refresh();
    } catch (error) { onNotice('error', error instanceof Error ? error.message : 'Review kewajiban biaya gagal.'); }
    finally { setBusy(false); }
  };
  const snapshot = profitability.data?.profitability;
  return <div className="content-two">
    <Card>
      <PanelHeading
        title="Cost obligations"
        description="Draft kewajiban biaya; keputusan persetujuan dicatat terpisah dengan maker-checker."
        action={<>{canCreateFinance && <ActionButton onClick={() => setCreateOpen(v => !v)}><Plus size={15} /> Catat kewajiban</ActionButton>}<button type="button" className="icon-button" onClick={obligations.refresh} aria-label="Muat ulang kewajiban biaya"><RefreshCw size={16} /></button></>}
      />
      <Metric label="Catatan kewajiban" value={number(obligationRows.length, 0)} foot="Project aktif" icon={Wallet} tone="amber" />
      {createOpen && canCreateFinance && <form className="form-grid" onSubmit={saveObligation}>
        <FormField label="Kategori"><input value={form.costCategory} onChange={e => setForm(v => ({ ...v, costCategory: e.target.value }))} required maxLength={64} /></FormField>
        <FormField label="Subkategori"><input value={form.costSubcategory} onChange={e => setForm(v => ({ ...v, costSubcategory: e.target.value }))} maxLength={100} /></FormField>
        <FormField label="Deskripsi"><input value={form.description} onChange={e => setForm(v => ({ ...v, description: e.target.value }))} required maxLength={500} /></FormField>
        <FormField label="Dasar / referensi"><input value={form.basis} onChange={e => setForm(v => ({ ...v, basis: e.target.value }))} required maxLength={200} /></FormField>
        <FormField label="Kuantitas"><input type="number" min="0.000001" step="any" value={form.quantity} onChange={e => setForm(v => ({ ...v, quantity: e.target.value }))} required /></FormField>
        <FormField label="Satuan"><input value={form.unit} onChange={e => setForm(v => ({ ...v, unit: e.target.value }))} required maxLength={32} /></FormField>
        <FormField label="Harga satuan"><input type="number" min="0" step="any" value={form.unitPrice} onChange={e => setForm(v => ({ ...v, unitPrice: e.target.value }))} required /></FormField>
        <FormField label="Mata uang"><select value={form.currencyCode} onChange={e => setForm(v => ({ ...v, currencyCode: e.target.value }))}><option>IDR</option><option>USD</option><option>EUR</option><option>CNY</option><option>PKR</option></select></FormField>
        <FormField label="Kurs referensi"><input type="number" min="0.000001" step="any" value={form.exchangeRate} onChange={e => setForm(v => ({ ...v, exchangeRate: e.target.value }))} required /></FormField>
        <FormField label="Estimasi total (mata uang pilihan)"><input type="number" min="0" step="any" value={form.estimatedTotal} onChange={e => setForm(v => ({ ...v, estimatedTotal: e.target.value }))} required /></FormField>
        <FormField label="Tanggal rencana"><input type="date" value={form.plannedDate} onChange={e => setForm(v => ({ ...v, plannedDate: e.target.value }))} /></FormField>
        <FormField label="Peran penanggung jawab"><input value={form.responsibleRole} onChange={e => setForm(v => ({ ...v, responsibleRole: e.target.value }))} maxLength={100} /></FormField>
        <FormField label="Referensi penawaran"><input value={form.quotationRef} onChange={e => setForm(v => ({ ...v, quotationRef: e.target.value }))} maxLength={200} /></FormField>
        <FormField label="Asumsi"><input value={form.assumptions} onChange={e => setForm(v => ({ ...v, assumptions: e.target.value }))} maxLength={2000} /></FormField>
        <div className="form-actions"><ActionButton variant="secondary" onClick={() => setCreateOpen(false)}>Batal</ActionButton><button className="primary-button" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan draft'}</button></div>
      </form>}
      {obligations.loading ? <Loading /> : obligations.error ? <ErrorState message={obligations.error} retry={obligations.refresh} /> : <DataTable rows={obligationRows} columns={[
        { key: "description", label: "Deskripsi" },
        { key: "cost_category", label: "Kategori" },
        { key: "estimated_total", label: "Estimasi", render: r => `${number(r.estimated_total, 2)} ${r.currency_code || ""}` },
        { key: "created_by", label: "Maker", render: r => shortId(r.created_by) },
        { key: "approval_status", label: "Status", render: r => <StatusPill value={r.approval_status} /> },
        { key: "planned_date", label: "Rencana", render: r => dateTime(r.planned_date) },
        { key: "review", label: "Review", render: r => canUpdateFinance && r.approval_status === 'draft' && String(r.created_by || '') !== String(activeUser?.id || '') ? <ActionButton variant="secondary" disabled={busy} onClick={() => { setReviewTarget({ id: String(r.id) }); setReviewNote(''); }}>Review</ActionButton> : '—' },
      ]} />}
      {reviewTarget && <div className="form-panel">
        <PanelHeading title="Review keputusan" description="Checker harus berbeda dari pembuat draft." />
        <FormField label="Catatan reviewer"><textarea value={reviewNote} onChange={e => setReviewNote(e.target.value)} minLength={5} maxLength={1000} required /></FormField>
        <div className="form-actions">
          <ActionButton variant="secondary" onClick={() => setReviewTarget(null)}>Batal</ActionButton>
          <ActionButton variant="secondary" disabled={busy || reviewNote.trim().length < 5} onClick={() => void submitReview('rejected')}>Tolak</ActionButton>
          <button className="primary-button" disabled={busy || reviewNote.trim().length < 5} onClick={() => void submitReview('approved')}>{busy ? 'Menyimpan…' : 'Setujui'}</button>
        </div>
      </div>}
    </Card>
    <Card>
      <PanelHeading title="Profitability snapshot" description="Snapshot yang dihitung dan disimpan oleh proses Finance terotorisasi." action={<button className="icon-button" onClick={profitability.refresh}><RefreshCw size={16} /></button>} />
      {profitability.loading ? <Loading /> : profitability.error ? <ErrorState message={profitability.error} retry={profitability.refresh} /> : snapshot ? <div className="metric-grid two">
        <Metric label="Pendapatan kontrak" value={idr(snapshot.contract_revenue)} icon={Wallet} tone="blue" />
        <Metric label="Pendapatan diterima" value={idr(snapshot.accepted_revenue)} icon={TrendingUp} tone="green" />
        <Metric label="Biaya terakru" value={idr(snapshot.accrued_expenses)} icon={CircleAlert} tone="amber" />
        <Metric label="Margin realisasi" value={idr(snapshot.realized_margin)} icon={TrendingUp} tone="green" />
        <Metric label="Margin forecast" value={idr(snapshot.forecast_margin)} icon={TrendingUp} tone="blue" />
        <Metric label="Eksposur FX" value={idr(snapshot.fx_exposure)} icon={Globe2} tone="amber" />
        <Metric label="Snapshot" value={dateTime(snapshot.snapshot_date)} foot={snapshot.is_realized ? "Realisasi" : "Forecast"} icon={CalendarClock} />
      </div> : <EmptyState title="Belum ada snapshot profitability" desc="Belum tersedia hasil kalkulasi Finance yang disimpan untuk proyek ini. Tidak ada margin yang dihitung di browser." />}
    </Card>
  </div>;
}
