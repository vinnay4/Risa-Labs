/** The published host sets one of these. Local smoke and the dev server do not. */
export function publishedHost(): boolean {
  return Boolean(process.env.CURSOR_APP_ID?.trim() || process.env.VERCEL?.trim());
}
