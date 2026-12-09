import type { Match } from '../campaign/match.ts';
import type { GardenerId } from '../input/seats.ts';
export const callouts = { ready: 'Ready here', wait: 'Wait for me', retry: 'Try again' } as const;
export type Callout = keyof typeof callouts;
export type Seat = GardenerId;
export type Standing = { place: number; team: string; timeMs: number };
export type BoardMode = 'online' | 'local';
export type Board = { overall: Standing[]; bridge: Standing[]; cart: Standing[]; shutter: Standing[] };
export type Boards = Record<BoardMode, Board>;
// The room's clock, shown to both players: campaign time and each finished chapter's time.
export type RunTimes = { ms: number; chapterMs: number; chapters: Partial<Record<'bridge' | 'cart' | 'shutter', number>> };
export type Frame = { match: Match; finish?: Standing; run: RunTimes; seat: Seat; leftGardener: Seat; count: number; ready: [boolean, boolean]; started: boolean; paused: boolean; actions: [boolean, boolean] };
export type Intent = { x: number; z: number; action: boolean; jump: boolean; dash: boolean; toolZ?: number };
export function validIntent(v: unknown): v is Intent {
  if (!v || typeof v !== 'object') return false;
  const i = v as Intent;
  return (
    Number.isFinite(i.x) &&
    Math.abs(i.x) <= 1.42 &&
    Number.isFinite(i.z) &&
    Math.abs(i.z) <= 1.42 &&
    (i.toolZ === undefined || (Number.isFinite(i.toolZ) && Math.abs(i.toolZ) <= 1)) &&
    typeof i.action === 'boolean' &&
    typeof i.jump === 'boolean' &&
    typeof i.dash === 'boolean'
  );
}

// What an invitation link offers before joining: the host's team name, if they chose one, and the open seat.
export type Invitation = { team: string | null; open: Seat | null };
