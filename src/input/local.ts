import type { ControlMode } from '../campaign/session.ts';
import { holdSwitch, loadLayouts, type PadList } from './seats.ts';
import { bindings, keyLook } from './look.ts';
import { applyDash, newDash } from '../core/dash.ts';
import { type Control } from '../core/player.ts';
export function localInput(wakeAudio: () => void, enabled: () => boolean) {
  const emptyKeys = new Set<string>();
  const keys = new Set<string>();
  const layouts = loadLayouts(),
    switches = [holdSwitch(), holdSwitch()],
    folds = [holdSwitch(), holdSwitch()];
  const contexts = ['', ''];
  function clearControls() {
    keys.clear();
    switches.forEach((s) => s.clear());
    folds.forEach((s) => s.clear());
  }
  window.addEventListener('keydown', (e) => {
    if (
      enabled() &&
      (layouts.some((l) => l.keys.includes(e.code)) || bindings.flat().includes(e.code)) &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      keys.add(e.code);
      if (!e.repeat) wakeAudio();
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', clearControls);
  function keyAxis(positive: string, negative: string) {
    return Number(keys.has(positive)) - Number(keys.has(negative));
  }
  const inputDisplay: ['keys' | 'pad', 'keys' | 'pad'] = ['keys', 'keys'];
  const views = [0, 1].map(() => ({
    yaw: 0,
    pitch: 0,
    chart: false,
    centering: false,
    yawLimit: undefined as number | undefined,
    ...newDash(),
  }));
  const cameraMode = ['walk', 'walk'];
  const freeLook = [
    { yaw: 0, pitch: 0 },
    { yaw: 0, pitch: 0 },
  ];
  function setCameraMode(seat: number, mode: ControlMode) {
    const next = mode === 'roof' || mode === 'walk' || mode === 'vehicle' ? 'walk' : mode;
    if (cameraMode[seat] === next) return;
    const view = views[seat];
    view.centering = false;
    if (cameraMode[seat] === 'walk') freeLook[seat] = { yaw: view.yaw, pitch: view.pitch };
    Object.assign(view, next === 'walk' ? freeLook[seat] : { yaw: 0, pitch: 0 });
    view.yawLimit = next === 'walk' ? undefined : next === 'station' ? 0.58 : 0.39;
    view.chart = false;
    cameraMode[seat] = next;
  }
  function resetViews() {
    views.forEach((view, i) => {
      view.centering = false;
      cameraMode[i] = 'walk';
      freeLook[i] = { yaw: 0, pitch: 0 };
      Object.assign(view, freeLook[i], newDash(), { chart: false, yawLimit: undefined });
    });
  }
  function controls(
    index: number,
    pads: PadList,
    dt: number,
    walk: boolean,
    canDash: boolean,
    row = index,
    look = true,
    online = false,
    rooftop = false,
    keyboard = true,
    sustained = '',
  ): Control {
    const pad = pads[row];
    const layout = layouts[row],
      [left, right, forward, back, tool, jump, dash] = layout.keys;
    const raw = {
      x: keyboard ? keyAxis(right, left) : 0,
      z: keyboard ? keyAxis(back, forward) : 0,
      action: keyboard && keys.has(tool),
      jump: keyboard && keys.has(jump),
    };
    if (contexts[index] !== sustained) {
      contexts[index] = sustained;
      switches[index].clear();
      folds[index].clear();
    }
    if (!pad || raw.x || raw.z || raw.action || raw.jump) inputDisplay[index] = 'keys';
    else if (!keyboard || pad.axes.some((v) => Math.abs(v) > 0.2) || pad.buttons.some((b) => b.pressed))
      inputDisplay[index] = 'pad';
    const axis = (i: number) => (Math.abs(pad?.axes[i] ?? 0) > 0.17 ? pad!.axes[i] : 0);
    const view = views[index];

    const x = raw.x || axis(0),
      z = raw.z || axis(1);
    if (look)
      keyLook(
        keyboard ? keys : emptyKeys,
        view,
        row,
        dt,
        axis(2),
        axis(3),
        !!pad?.buttons[11]?.pressed,
        rooftop,
      );
    const [toolButton, jumpButton, dashButton] = layout.buttons;
    const pressed =
      raw.action ||
      !!pad?.buttons[toolButton]?.pressed ||
      (toolButton === 7 && !layout.buttons.includes(2) && !!pad?.buttons[2]?.pressed);
    const action = switches[index].sample(pressed, layout.toggle && !!sustained && sustained !== 'perch');

    const yaw = walk || (rooftop && !action) ? view.yaw : 0;
    const held = (keyboard && keys.has(dash)) || !!pad?.buttons[dashButton]?.pressed;
    const input = {
      x: x * Math.cos(yaw) + z * Math.sin(yaw),
      z: rooftop && action ? 0 : z * Math.cos(yaw) - x * Math.sin(yaw),
      toolZ: rooftop && action ? z : undefined,
      action,
      jump: folds[index].sample(
        raw.jump || !!pad?.buttons[jumpButton]?.pressed,
        layout.toggle && sustained === 'perch',
      ),
    };
    view.chart = cameraMode[index] === 'flight' ? held : input.jump;
    if (online) {
      view.held = held;
      return input;
    }
    return applyDash(view, input, held, canDash, dt);
  }

  return { keys, clearControls, layouts, inputDisplay, views, controls, setCameraMode, resetViews };
}
