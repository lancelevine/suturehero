// Development-only switches that browser checks set on `window` (e.g. `window.__forceCenter = true`).
// They replace rewriting served source text, which broke whenever the patched code moved.
// In production builds `import.meta.env.DEV` is false, so every flag reads false.
export function devTestFlag(name: string, scope: object = globalThis): boolean {
  const dev = (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV;
  if (!dev) return false;
  return Boolean((scope as Record<string, unknown>)[name]);
}
