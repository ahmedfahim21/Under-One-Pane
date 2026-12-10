import { get } from './elements.ts';
import { serverUrl } from '../online/address.ts';
import { clockTime } from '../campaign/run-clock.ts';
import type { Board, BoardMode, Boards } from '../online/protocol.ts';

type Part = keyof Board;
let boards: Boards | undefined;
let mode: BoardMode = 'online';
let part: Part = 'overall';
const notes: Record<BoardMode, string> = {
  online: 'Timed by the game server. Pauses and films are off the clock.',
  local: 'Timed on the players’ own computer. Pauses and films are off the clock.',
};
const empty: Record<Part, string> = {
  overall: 'No pair has delivered the runner beans yet.',
  bridge: 'No pair has crossed the Vine Bridge yet.',
  cart: 'No pair has brought the cart in yet.',
  shutter: 'No pair has closed the last shutter yet.',
};

function render() {
  const status = get('standings-status'), table = get('standings-table');
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-board]')) button.setAttribute('aria-pressed', String(button.dataset.board === mode));
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-part]')) button.setAttribute('aria-pressed', String(button.dataset.part === part));
  if (!boards) return;
  const rows = boards[mode][part].map((entry) => {
    const row = document.createElement('tr');
    for (const value of [entry.place, entry.team, clockTime(entry.timeMs)]) row.insertCell().textContent = String(value);
    return row;
  });
  get('standings-body').replaceChildren(...rows);
  table.hidden = rows.length === 0;
  status.textContent = rows.length ? notes[mode] : empty[part];
}

export function boardControls() {
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-board]')) {
    button.addEventListener('click', () => { mode = button.dataset.board as BoardMode; render(); });
  }
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-part]')) {
    button.addEventListener('click', () => { part = button.dataset.part as Part; render(); });
  }
}

export async function loadStandings() {
  const status = get('standings-status');
  get('standings-table').hidden = true;
  boards = undefined;
  render();
  status.textContent = 'Loading team times…';
  try {
    const response = await fetch(serverUrl('/api/leaderboard'), { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    boards = (await response.json()) as Boards;
    render();
  } catch (error) {
    console.error('Could not load team standings', error);
    status.textContent = 'Team times could not be loaded. Reopen the leaderboard to retry.';
  }
}
