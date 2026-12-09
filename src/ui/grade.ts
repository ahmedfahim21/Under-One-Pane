// Film grain for the stage. One small tile of soft noise, made once at start-up and tiled by CSS.
export function grainTile(size = 128, random = Math.random) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const image = g.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    const light = random() < 0.5 ? 255 : 0;
    image.data.set([light, light, light, Math.floor(random() * 46)], i);
  }
  g.putImageData(image, 0, 0);
  return canvas.toDataURL('image/png');
}

export function applyGrain(root: HTMLElement = document.documentElement) {
  root.style.setProperty('--grain', `url(${grainTile()})`);
}
