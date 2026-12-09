import type { Match } from '../campaign/match.ts';
import type { GardenerId } from '../input/seats.ts';
export const callouts = { ready: 'Ready here', wait: 'Wait for me', retry: 'Try again' } as const;
export type Callout = keyof typeof callouts;
export type Seat = GardenerId;
export type Standing = { place: number; team: string; timeMs: number };
export type Frame = { match: Match; finish?: Standing; seat: Seat; leftGardener: Seat; count: number; ready: [boolean, boolean]; started: boolean; paused: boolean; actions: [boolean, boolean] };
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
