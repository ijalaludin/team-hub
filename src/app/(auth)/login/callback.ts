// Where to go after signing in. Only a path on this site is kept: an open redirect would let a crafted link send
// people elsewhere. Auth.js passes an absolute URL (http://host/path), so keep just its path, whatever the host.
export function safeCallbackUrl(value: unknown): string {
  if (typeof value !== "string" || !value) return "/";
  let path: string;
  try {
    const url = new URL(value, "http://placeholder.invalid");
    path = `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\") || path.startsWith("/login") || path.startsWith("/api/")) return "/";
  return path;
}
