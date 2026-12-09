import { get } from './elements.ts';
import type { Standing } from '../online/protocol.ts';

export function finishTime(ms: number) {
  const tenths = Math.floor(ms / 100);
  return Math.floor(tenths / 600) + ':' + String(Math.floor(tenths / 10) % 60).padStart(2, '0') + '.' + tenths % 10;
}

export async function loadStandings() {
  const status = get('standings-status'), table = get('standings-table');
  table.hidden = true;
  if (location.protocol === 'file:') {
    status.textContent = 'Open the game on the online server to see team times.';
    return;
  }
  status.textContent = 'Loading team times…';
  try {
    const response = await fetch('/api/leaderboard', { cache: 'no-store' });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const { standings }: { standings: Standing[] } = await response.json();
    const rows = standings.map(entry => {
      const row = document.createElement('tr');
      for (const value of [entry.place, entry.team, finishTime(entry.timeMs)]) {
        const cell = row.insertCell();
        cell.textContent = String(value);
      }
      return row;
    });
    get('standings-body').replaceChildren(...rows);
    table.hidden = rows.length === 0;
    status.textContent = rows.length ? 'Fastest campaign finishes. Pauses and films are off the clock.' : 'The first pair to deliver the runner beans will open the board.';
  } catch (error) {
    console.error('Could not load team standings', error);
    status.textContent = 'Team times could not be loaded. Reopen the leaderboard to retry.';
  }
}
