import { boardControls, loadStandings } from './standings.ts';
import { get } from './elements.ts';
import { defaults, storePreferences, type Preferences } from './preferences.ts';
type Page = 'privacy' | 'consent' | 'standings' | 'options' | 'restart' | 'settings' | 'credits' | 'controls' | 'network' | 'seats';
export function menuPages(p: Preferences, change: (p: Preferences) => void, stopPreview: () => void, opened: (page: Page) => void = () => {}) {
  let active: Page | undefined;
  const keys = [
    'master',
    'effects',
    'ambience',
    'voice',
    'music',
    'sensitivity',
    'captions',
    'largeText',
  ] as const;
  function apply() {
    for (const k of keys) {
      const input = get<HTMLInputElement>('opt-' + k),
        v = p[k];
      if (typeof v === 'number') {
        input.value = String(v);
        get('amount-' + k).textContent = v + '%';
      } else input.checked = v;
    }
    document.body.classList.toggle('no-captions', !p.captions);
    document.body.classList.toggle('large-captions', p.largeText);
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-graphics]')) {
      button.setAttribute('aria-pressed', String(button.dataset.graphics === p.graphics));
    }
    change(p);
  }
  function save() {
    apply();
    try {
      storePreferences(p);
      get('settings-status').textContent = '';
    } catch (e) {
      console.warn('Could not store preferences', e);
      get('settings-status').textContent =
        'Settings apply for this session. This browser could not save them.';
    }
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-graphics]')) {
    button.addEventListener('click', () => {
      p.graphics = button.dataset.graphics as Preferences['graphics'];
      save();
    });
  }
  for (const k of keys) {
    const el = get<HTMLInputElement>('opt-' + k);
    el.addEventListener('input', () => {
      if (k === 'captions' || k === 'largeText') p[k] = el.checked;
      else p[k] = el.valueAsNumber;
      save();
    });
  }
  const home = get('menu-home');
  boardControls();
  const pages = ['privacy', 'consent', 'options', 'standings', 'restart', 'settings', 'credits', 'controls', 'network', 'seats'] as const;
  const inOptions = (page?: Page) => page === 'privacy' || page === 'consent' || page === 'settings' || page === 'controls' || page === 'credits' || page === 'standings';
  function show(next?: Page, focus = true) {
    if (active !== next) stopPreview();
    const prior = active;
    active = next;
    home.hidden = !!next;
    get('menu-detail').hidden = !next;
    document.body.classList.toggle('menu-detail-open', !!next);
    for (const id of pages)
      get('page-' + id).hidden = id !== next;
    if (next) {
      get('detail-title').textContent = {
        privacy: 'Privacy', consent: 'Voice consent',
        options: 'Options',
        standings: 'Leaderboard',
        restart: 'Restart game?',
        seats: 'Player setup',
        settings: 'Settings',
        credits: 'Credits',
        controls: 'Player controls',
        network: 'Online co-op',
      }[next];
      if (next === 'standings') void loadStandings();
      opened(next);
      if (focus) (next === 'options' && inOptions(prior) ? get('open-' + prior) : get('page-back')).focus();
    } else if (focus && prior) {
      const trigger = get('open-' + prior);
      (trigger.offsetParent ? trigger : get('menu-play')).focus();
    }
  }
  for (const id of pages)
    get('open-' + id).addEventListener('click', () => show(id));
  function back() {
    if (active === 'network' && !get('online').dispatchEvent(new Event('lobby-back', { cancelable: true }))) return;
    show(inOptions(active) ? 'options' : undefined);
  }
  get('page-back').addEventListener('click', back);
  get('restore-settings').addEventListener('click', () => {
    Object.assign(p, defaults);
    save();
  });
  apply();
  return {
    show, back,
    get active() {
      return active;
    },
  };
}
