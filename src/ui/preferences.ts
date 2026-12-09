export type Preferences = {
  master: number;
  effects: number;
  ambience: number;
  voice: number;
  music: number;
  sensitivity: number;
  captions: boolean;
  largeText: boolean;
};
export const defaults: Preferences = {
  master: 90,
  effects: 83,
  ambience: 72,
  voice: 95,
  music: 67,
  sensitivity: 100,
  captions: true,
  largeText: false,
};
const key = 'under-one-pane.preferences.v1';
export function decodePreferences(data: string | null): Preferences {
  const out = { ...defaults };
  if (!data) return out;
  const found: unknown = JSON.parse(data);
  if (!found || typeof found !== 'object') throw Error('Invalid player preferences');
  for (const prop of ['master', 'effects', 'ambience', 'voice', 'music', 'sensitivity'] as const) {
    const value = Reflect.get(found, prop);
    if (typeof value === 'number' && Number.isFinite(value))
      out[prop] = Math.round(
        Math.min(prop === 'sensitivity' ? 200 : 100, Math.max(prop === 'sensitivity' ? 25 : 0, value)),
      );
  }
  for (const prop of ['captions', 'largeText'] as const) {
    const v = Reflect.get(found, prop);
    if (typeof v === 'boolean') out[prop] = v;
  }
  return out;
}
export function savedPreferences() {
  try {
    return decodePreferences(localStorage.getItem(key));
  } catch (e) {
    console.warn('Could not read player preferences', e);
    return { ...defaults };
  }
}
export function storePreferences(p: Preferences) {
  localStorage.setItem(key, JSON.stringify(p));
}
