export type Look = {
  yaw: number;
  pitch: number;
  yawLimit?: number;
  chart?: boolean;
  sensitivity?: number;
  centering?: boolean;
};
export const bindings = [
  ['KeyQ', 'KeyE', 'KeyR', 'KeyC', 'KeyZ'],
  ['KeyJ', 'Semicolon', 'KeyI', 'Comma', 'KeyM'],
];
export function rotate(view: Look, yaw: number, pitch: number) {
  if (yaw || pitch) delete view.centering;
  yaw *= view.sensitivity ?? 1;
  pitch *= view.sensitivity ?? 1;
  view.yaw =
    view.yawLimit === undefined
      ? Math.atan2(Math.sin(view.yaw + yaw), Math.cos(view.yaw + yaw))
      : Math.max(-view.yawLimit, Math.min(view.yawLimit, view.yaw + yaw));
  view.pitch = Math.max(-0.22, Math.min(0.88, view.pitch + pitch));
}
export function keyLook(
  keys: Set<string>,
  view: Look,
  row: number,
  dt: number,
  horizontal: number,
  vertical: number,
  centerButton = false,
  easeCenter = false,
) {
  const [left, right, up, down, center] = bindings[row];
  const home = keys.has(center) || centerButton;
  const axis = (a: string, b: string) => Number(keys.has(a)) - Number(keys.has(b));
  const yaw = axis(right, left) + horizontal,
    pitch = axis(up, down) - vertical;
  if (home && !easeCenter) {
    view.yaw = view.pitch = 0;
    delete view.centering;
    return;
  }
  if (home || (view.centering && !yaw && !pitch)) {
    const angle = Math.hypot(view.yaw, view.pitch);
    // A half-turn uses the same maximum speed as a smaller recenter.
    const fraction = angle ? Math.min(-Math.expm1(-12 * dt), (4.5 * dt) / angle) : 1;
    view.yaw *= 1 - fraction;
    view.pitch *= 1 - fraction;
    if (Math.max(Math.abs(view.yaw), Math.abs(view.pitch)) < 0.003) {
      view.yaw = view.pitch = 0;
      delete view.centering;
    } else view.centering = true;
    return;
  }
  rotate(view, yaw * dt * 2, pitch * dt * 1.25);
}
export function dragLook(
  canvas: HTMLCanvasElement,
  views: Look[],
  active: (role: number) => boolean,
  ownSeat: () => number | undefined,
  roleAt: (side: number) => number = (side) => side,
) {
  let drag: { id: number; seat: number; x: number; y: number } | undefined;
  const release = () => {
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = undefined;
  };
  function pointedRole(clientX: number) {
    const rect = canvas.getBoundingClientRect();
    return ownSeat() ?? roleAt(Number(clientX - rect.left >= Math.floor(rect.width / 2)));
  }
  canvas.addEventListener('pointerdown', (e) => {
    const seat = pointedRole(e.clientX);
    if (drag || !active(seat) || (e.button !== 0 && e.button !== 2)) return;
    drag = {
      id: e.pointerId,
      seat,
      x: e.clientX,
      y: e.clientY,
    };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!active(drag.seat)) {
      release();
      return;
    }
    rotate(views[drag.seat], -(e.clientX - drag.x) * 0.006, (e.clientY - drag.y) * 0.004);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', () => {
    drag = undefined;
  });
  canvas.addEventListener('contextmenu', (e) => {
    if (active(pointedRole(e.clientX))) e.preventDefault();
  });
  window.addEventListener('blur', release);
  return release;
}
