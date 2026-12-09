export type Foot = {
  x: number;
  y: number;
  z: number;
  velocity: number;
  ground: boolean;
  moving: boolean;
  falls: number;
  dash: boolean;
};
export function footsteps() {
  let previous: Foot | undefined,
    travel = 0,
    calledFall = false;
  return (foot: Foot, material: string) => {
    const old = previous;
    previous = foot;
    const effects: string[] = [];
    if (!old) return effects;
    const distance = Math.hypot(foot.x - old.x, foot.z - old.z);
    if (foot.falls !== old.falls) {
      travel = 0;
      const fall = calledFall ? [] : ['fall-start'];
      calledFall = false;
      return [...fall, 'fall-retrieve'];
    }
    if (!foot.ground && !calledFall && foot.y < -1.35 && foot.velocity < -4) {
      calledFall = true;
      effects.push('fall-start');
    }
    if (foot.ground) calledFall = false;
    if (foot.velocity > 1 && foot.velocity - old.velocity > 1.5)
      effects.push(old.ground ? 'jump' : 'jump-double');
    if (foot.ground && !old.ground && old.velocity < 0) {
      effects.push('land');
      if (old.velocity < -6.1) effects.push('land-hard');
      travel = 0;
    }
    if (foot.dash && !old.dash) effects.push('dash');
    if (foot.moving && foot.ground && old.ground && !foot.dash && distance < 1.2) {
      travel += distance;
      if (travel > 0.86) {
        travel %= 0.86;
        effects.push('step-' + material);
      }
    }
    return effects;
  };
}
