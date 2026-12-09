export type Graphics = 'auto' | 'high' | 'balanced' | 'low';
export const graphicsLevels: readonly Graphics[] = ['auto', 'high', 'balanced', 'low'];

// Both split-screen views share one drawing buffer, so each level caps its total pixel count.
const levels = {
  high: { pixels: 3840 * 2160, shadow: 2048 },
  balanced: { pixels: 2560 * 1440, shadow: 1024 },
  low: { pixels: 1600 * 900, shadow: 512 },
} as const;
export const graphicsLevel = (graphics: Graphics) => levels[graphics === 'auto' ? 'high' : graphics];

export function renderPixelRatio(width: number, height: number, displayRatio: number, pixels: number = levels.high.pixels, scale = 1) {
  return Math.min(displayRatio, Math.sqrt(pixels / (width * height))) * scale;
}

// Auto quality: each second of play is judged on its own mean frame time. A slow second lowers
// the render scale; after a calm spell it tries a step back up. A try that turns slow again
// doubles the next wait, so a machine at the edge settles instead of flickering between sizes.
export function resolutionGovernor({ slowMs = 20, min = 0.5, step = 0.85 } = {}) {
  let scale = 1;
  let window = 0;
  let frames = 0;
  let calmFor = 0;
  let wait = 4000;
  let raised = false;
  return {
    get scale() {
      return scale;
    },
    // Returns true when the scale changed. Frames over a quarter second (tab switches, loading) are ignored.
    frame(frameMs: number) {
      if (!(frameMs > 0) || frameMs > 250) return false;
      window += frameMs;
      frames++;
      if (window < 1000) return false;
      const slow = window / frames > slowMs;
      const span = window;
      window = frames = 0;
      if (slow) {
        calmFor = 0;
        if (scale <= min) return false;
        if (raised) wait = Math.min(wait * 2, 60000);
        raised = false;
        scale = Math.max(min, scale * step);
        return true;
      }
      calmFor += span;
      if (calmFor >= wait) raised = false;
      if (calmFor < wait || scale >= 1) return false;
      scale = Math.min(1, scale / step);
      raised = true;
      calmFor = 0;
      return true;
    },
    reset() {
      scale = 1;
      window = frames = calmFor = 0;
      wait = 4000;
      raised = false;
    },
  };
}
