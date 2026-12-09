// Named workshops in visiting order.
export type Machine =
  'orchard' | 'prism' | 'ferry' | 'points' | 'gears' | 'coupler' | 'locks' | 'bells' | 'iris';
export type WorkOrder = { name: string; kind: Machine; line: string };
export type { Chapter as District } from '../types.ts';
import type { Chapter as District } from '../types.ts';
const order = (name: string, kind: Machine, line: string): WorkOrder => ({
  name,
  kind,
  line,
});
export const orders: Record<District, WorkOrder[]> = {
  bridge: [
    order('The cold espalier', 'orchard', 'Clip the ripe pears and catch them in the packing apron.'),
    order(
      'The western heliostat',
      'prism',
      'Bring sunlight and a living graft together to grow the crossing.',
    ),
    order(
      'The pollinator ferry',
      'ferry',
      'Get the finch, moth and beans to the dry bank. The moth eats beans. The finch eats moths.',
    ),
  ],
  cart: [
    order('The cable exchange', 'points', 'Deliver the waybills to the three sidings.'),
    order('The winding house', 'gears', 'Recover the winding pins from the inspection cage.'),
    order('The coupling shed', 'coupler', 'Heat and rivet three drawbars for the freight chain.'),
  ],
  shutter: [
    order('The header tanks', 'locks', 'Blend rain and mineral water for the roof gardens.'),
    order('The storm carillon', 'bells', 'Strike the written calls and catch their answering echoes.'),
    order('The lantern iris', 'iris', 'Light a path to each latch inside the lantern.'),
  ],
};
