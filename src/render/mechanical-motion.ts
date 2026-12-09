// Move quickly under load and settle more gently when the operator releases it.
export function brakeTravel() {
  let previous: number | undefined;
  let engaged = false;
  let travel = 0;
  return (speed: number, dt: number, forced = false) => {
    if (previous !== undefined) {
      const drop = previous - speed;
      const threshold = Math.max(0.001, dt * 0.45);
      if (drop > threshold && previous > 0.25) engaged = true;
      else if (drop < -threshold || speed <= 0.09) engaged = false;
    }
    previous = speed;
    const target = Number(forced || engaged);
    travel = target + (travel - target) * Math.exp(-dt * (target ? 18 : 8));
    return travel;
  };
}

// A resumed checkpoint starts with its hardware already seated.
export function seatAge() {
  let previous: boolean | undefined;
  let age = Infinity;
  return (seated: boolean, dt: number) => {
    age = seated && previous === false ? 0 : age + dt;
    if (!seated) age = Infinity;
    previous = seated;
    return age;
  };
}
