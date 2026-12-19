/**
 * Returns the Project ID encoded by a Project-scoped route.
 * null means the current route does not define a Project context.
 * An empty string means a malformed Project route and must fail closed.
 */
export function resolveProjectRouteId(pathname: string): string | null {
  const match = pathname.match(/^\/projects\/([^/]+)(?:\/|$)/);
  if (!match || match[1] === "create") return null;
  try {
    const projectId = decodeURIComponent(match[1]).trim();
    return projectId || "";
  } catch {
    return "";
  }
}
