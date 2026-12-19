// After signing in we send people back to the page they were trying to open.
// That address arrives in the URL, so we only accept plain paths on this site
// (like "/squad") and never a link to another website.

export function safeNextPath(value: string | null | undefined): string {
  if (!value) return "/";
  if (!value.startsWith("/")) return "/";
  if (value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}
