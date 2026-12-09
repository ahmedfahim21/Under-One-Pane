import { barScore, eighth, score, type Carillon } from '../campaign/shutter/carillon.ts';

export function musicRoll() {
  const roll = document.getElementById('music-roll')!;
  const sheets = Array.from(roll.querySelectorAll('canvas')).map((canvas) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw Error('Cannot draw the carillon score');
    return { canvas, ctx };
  });
  function draw(s: Carillon) {
    roll.hidden = false;
    sheets.forEach(({ canvas, ctx }, side) => {
      const width = canvas.clientWidth,
        height = canvas.clientHeight,
        ratio = Math.min(2, devicePixelRatio);
      if (!width || !height) return;
      if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const accent = side ? '#a8cacc' : '#f0bb84',
        hitX = width * 0.2,
        step = width * 0.105;
      ctx.fillStyle = 'rgba(23,38,41,.94)';
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = '#657373';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.6);
      ctx.lineTo(width, height * 0.6);
      ctx.stroke();
      const t = s.time / eighth;
      for (let j = Math.floor(t) - 2; j < Math.ceil(t) + 9; j++) {
        const bar = s.bar + Math.floor(j / 8),
          beat = ((j % 8) + 8) % 8;
        if (bar < 0 || bar >= score.length) continue;
        const x = hitX + (j - t) * step,
          key = barScore(bar)[side][beat];
        if (x < 0 || x > width) continue;
        if (beat === 0) {
          ctx.fillStyle = '#7b725f';
          ctx.fillRect(x - 2, 4, 1, height - 8);
        }
        const played = bar < s.bar || (bar === s.bar && !!(s.hit[side] & (1 << beat)));
        if (key === '.') {
          ctx.fillStyle = '#708080';
          ctx.fillRect(x - 1.5, height * 0.6 - 1.5, 3, 3);
          continue;
        }
        const y = height * 0.6,
          r = Math.min(12, height * 0.24);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 2 * Math.PI);
        ctx.fillStyle = played ? '#65756e' : accent;
        ctx.fill();
        ctx.fillStyle = '#203235';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '16px sans-serif';
        ctx.fillText(key === 'L' ? '←' : key === 'R' ? '→' : '◆', x, y);
      }
      ctx.fillStyle = '#ffebc0';
      ctx.fillRect(hitX - 1, 4, 2, height - 8);
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillStyle = accent;
      ctx.fillText(side ? 'NELL · TREBLE' : 'IVO · BASS', 7, 4);
      ctx.textAlign = 'right';
      let mark = '';
      if (s.time < -0.06) mark = 'Count in   ' + Math.max(1, Math.ceil(-s.time / eighth));
      else if (s.missing[side] && s.time < 1.45) {
        const missed = Array.from({ length: 8 }, (_, i) => i).filter((i) => s.missing[side] & (1 << i));
        mark =
          'Repeat · missed ' + missed.map((i) => (i % 2 ? (i + 1) / 2 + ' &' : String(i / 2 + 1))).join(', ');
      } else mark = 'Bell   ' + ['←', '◆', '→'][s.selection[side]];
      ctx.fillText(mark, width - 8, 4);
      const beat = t - Math.floor(t);
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.68 * (1 - beat);
      ctx.fillRect(hitX - 5, height - 5, 10, 3);
      ctx.globalAlpha = 1;
    });
  }
  return {
    draw,
    hide() {
      roll.hidden = true;
    },
  };
}
