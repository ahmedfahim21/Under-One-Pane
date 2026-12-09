// Team names are public: up to 24 visible characters, blank for a generated one.
export function teamName(value: unknown, runId: string) {
  const name = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
  if (name.length > 24 || /[\p{Cc}\p{Cf}]/u.test(name)) return null;
  return name || 'Gardeners ' + runId.slice(0, 6).toUpperCase();
}
