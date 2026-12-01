import type { Request, Response, NextFunction } from "express";
import { parseDemoToken, revokeDemoSession, demoPermissionsForRole, createDemoSession, listDemoUsers, getDemoState, canDemoUserAccessProject, activeDemoSessionCount, resetDemoState, type DemoRole } from "./store.ts";
import { DEMO_MODE_HEADER } from "./mode.ts";

function readBearer(req: Request): string | null {
  const value = req.header("authorization");
  if (!value) return null;
  const m = /^Bearer\s+(.+)$/i.exec(value.trim());
  return m?.[1] ?? null;
}

export function demoRequireAuth(req: Request, res: Response, next: NextFunction) {
  if ((req as any).user) return next();
  const token = readBearer(req);
  const session = parseDemoToken(token);
  if (!session) {
    return res.status(401).json({ error: "Unauthorized (demo)", code: "DEMO_AUTH_REQUIRED", demo: true });
  }
  const permissions = demoPermissionsForRole(session.role);
  const persona=listDemoUsers().find((u:any)=>u.id===session.userId);
  (req as any).user = {
    id: session.userId,
    email: session.email,
    name: session.name,
    role: session.role,
    personaKey: session.personaKey,
    buyerId: persona?.buyerId,
    supplierId: persona?.supplierId,
    isAdmin: session.isAdmin,
    isActive: true,
    mfaVerified: false,
    demo: true,
  };
  (req as any).demo = { mode: true, permissions, session };
  res.setHeader(DEMO_MODE_HEADER, "true");
  return next();
}

export function demoRequireAdmin(req: Request, res: Response, next: NextFunction) {
  if ((req as any).user?.isAdmin === true) return next();
  return res.status(403).json({ error: "Admin permission required (demo)", code: "DEMO_ADMIN_REQUIRED", demo: true });
}

/**
 * Enforce the synthetic Project boundary whenever a route carries Project context.
 * Project context may be supplied by route params, query, or mutation payload.
 * Routes with no Project context remain portfolio/global reads and must filter
 * their returned data by the caller's visible Project set where applicable.
 */
function demoProjectScopeAllowed(req: Request, res: Response): boolean {
  const user = (req as any).user;
  if (user?.isAdmin === true) return true;
  const routePath = String((req as any).route?.path || "");
  const rawProjectId =
    (req.params as any)?.projectId ??
    (req.query as any)?.projectId ??
    (req.query as any)?.project_id ??
    (req.body as any)?.projectId ??
    (req.body as any)?.project_id ??
    (routePath.includes("/projects/:id") ? (req.params as any)?.id : undefined);
  if (rawProjectId === undefined || rawProjectId === null || rawProjectId === "") return true;
  const projectId = Array.isArray(rawProjectId) ? rawProjectId[0] : String(rawProjectId);
  const project = getDemoState().projects.find((p: any) => p.id === projectId);
  if (!project || !canDemoUserAccessProject((req as any).demo?.session, project)) {
    res.status(404).json({ error: "Project not found", code: "DEMO_PROJECT_NOT_FOUND", demo: true });
    return false;
  }
  return true;
}

export function demoRequireProjectPermission(req: Request, res: Response, permissionCode: string): boolean {
  const user = (req as any).user;
  const perms: string[] = ((req as any).demo?.permissions) || [];
  if (!demoProjectScopeAllowed(req, res)) return false;
  if (user?.isAdmin === true) return true;
  if (perms.includes(permissionCode)) return true;
  res.status(403).json({ error: "Forbidden - demo project permission required", code: "DEMO_PERMISSION_REQUIRED", permission: permissionCode, demo: true });
  return false;
}

export function demoRequireAnyPermission(req: Request, res: Response, permissionCodes: string[]): boolean {
  const user = (req as any).user;
  const perms: string[] = ((req as any).demo?.permissions) || [];
  if (!demoProjectScopeAllowed(req, res)) return false;
  if (user?.isAdmin === true) return true;
  if (permissionCodes.some(code => perms.includes(code))) return true;
  res.status(403).json({ error: "Forbidden - demo permission required", code: "DEMO_PERMISSION_REQUIRED", permissions: permissionCodes, demo: true });
  return false;
}

export function registerDemoAuthRoutes(app: any) {
  app.get("/api/v1/demo/status", (_req: Request, res: Response) => {
    res.json({ demo: true, mode: "manual-trial", persistence: "in-memory-refresh-safe", storage: "in-memory-only", neon: "disabled" });
  });

  app.post("/api/v1/demo/logout", (req: Request, res: Response) => {
    const token = readBearer(req);
    const session = parseDemoToken(token);
    if (!session || !revokeDemoSession(token)) return res.status(401).json({ error: "Invalid demo session", code: "DEMO_AUTH_REQUIRED", demo: true });
    // Preserve the shared in-memory training state while another persona is active.
    // The final logout clears the simulation state and invalidates all remaining tokens.
    const reset = activeDemoSessionCount() === 0;
    if (reset) resetDemoState();
    res.json({ loggedOut: true, demo: true, reset });
  });

  app.get("/api/v1/demo/users", (_req: Request, res: Response) => {
    res.json({ users: listDemoUsers().map(u => ({ id: u.id, personaKey: u.personaKey, email: u.email, name: u.name, role: u.role })) });
  });

  app.post("/api/v1/demo/login", (req: Request, res: Response) => {
    const role = String(req.body?.role || "admin") as DemoRole;
    const allowed: DemoRole[] = ["admin", "warehouse", "pm_secondary", ...listDemoUsers().map(u => u.role as DemoRole)];
    if (!allowed.includes(role)) {
      return res.status(400).json({ error: "Invalid demo role", code: "DEMO_INVALID_ROLE", demo: true });
    }
    const session = createDemoSession(role);
    res.json({ token: session.token, user: { id: session.userId, personaKey: session.personaKey, email: session.email, name: session.name, role: session.role, isAdmin: session.isAdmin, isActive: true, demo: true } });
  });
}
