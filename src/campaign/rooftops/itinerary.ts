// Workshop interludes play before the next roof opens.
export const itinerary = [
  { kind: 'crossing', index: 0 },
  { kind: 'machine', index: 0 },
  { kind: 'crossing', index: 1, interlude: 'workshop' },
  { kind: 'machine', index: 1 },
  { kind: 'crossing', index: 2, interlude: 'finale' },
  { kind: 'machine', index: 2 },
  { kind: 'crossing', index: 3 },
  { kind: 'fieldwork', index: 0 },
] as const;
export const stageCount = itinerary.length;
export function legAt(stage: number) {
  return stage >= 0 && stage < stageCount ? itinerary[stage] : undefined;
}
