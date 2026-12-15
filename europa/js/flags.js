// Drapeaux des 27 États membres (ordre protocolaire : nom dans la langue du pays) et de l'UE,
// dessinés sur canvas, en version simplifiée (armoiries réduites à un écusson).
export const MEMBER_FLAGS = ['BE', 'BG', 'CZ', 'DK', 'DE', 'EE', 'IE', 'GR', 'ES', 'FR', 'HR', 'IT', 'CY', 'LV', 'LT', 'LU', 'HU', 'MT', 'NL', 'AT', 'PL', 'PT', 'RO', 'SI', 'SK', 'FI', 'SE'];

const W = '#ffffff';
const H = (...c) => ({ h: c }), V = (...c) => ({ v: c });
const SPEC = {
  BE: V('#111111', '#FDDA24', '#EF3340'), BG: H(W, '#00966E', '#D62612'), DE: H('#111111', '#DD0000', '#FFCE00'),
  EE: H('#0072CE', '#111111', W), IE: V('#169B62', W, '#FF883E'), FR: V('#0055A4', W, '#EF4135'),
  IT: V('#009246', W, '#CE2B37'), LV: H('#9E3039', '#9E3039', W, '#9E3039', '#9E3039'), LT: H('#FDB913', '#006A44', '#C1272D'),
  LU: H('#EF3340', W, '#00A3E0'), HU: H('#CE2939', W, '#477050'), NL: H('#AE1C28', W, '#21468B'),
  AT: H('#C8102E', W, '#C8102E'), PL: H(W, '#DC143C'), RO: V('#002B7F', '#FCD116', '#CE1126'),
  ES: H('#AA151B', '#F1BF00', '#F1BF00', '#AA151B'), HR: H('#FF0000', W, '#171796'),
  SI: H(W, '#005DA4', '#ED1C24'), SK: H(W, '#0B4EA2', '#EE1C25'),
};

export function drawFlag(code, w = 240, h = 360) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  const s = SPEC[code];
  if (s?.h) s.h.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, h * i / s.h.length, w, h / s.h.length + 1); });
  if (s?.v) s.v.forEach((c, i) => { g.fillStyle = c; g.fillRect(w * i / s.v.length, 0, w / s.v.length + 1, h); });
  const nordic = (bg, cross, inner) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const t = h * .2; g.fillStyle = cross; g.fillRect(0, h / 2 - t / 2, w, t); g.fillRect(w * .3, 0, t * .7, h);
    if (inner) { const t2 = t * .5; g.fillStyle = inner; g.fillRect(0, h / 2 - t2 / 2, w, t2); g.fillRect(w * .3 + t * .175, 0, t * .35, h); }
  };
  const shield = (x, y, sw, sh, fill, draw) => {
    g.save(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw, y); g.lineTo(x + sw, y + sh * .6);
    g.quadraticCurveTo(x + sw, y + sh, x + sw / 2, y + sh); g.quadraticCurveTo(x, y + sh, x, y + sh * .6); g.closePath();
    g.fillStyle = fill; g.fill(); g.clip(); draw?.(); g.restore();
    g.strokeStyle = W; g.lineWidth = 3; g.stroke();
  };
  switch (code) {
    case 'CZ':
      g.fillStyle = W; g.fillRect(0, 0, w, h / 2); g.fillStyle = '#D7141A'; g.fillRect(0, h / 2, w, h / 2);
      g.fillStyle = '#11457E'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w * .5, h / 2); g.lineTo(0, h); g.fill(); break;
    case 'DK': nordic('#C8102E', W); break;
    case 'FI': nordic(W, '#002F6C'); break;
    case 'SE': nordic('#006AA7', '#FECC02'); break;
    case 'GR': {
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? W : '#0D5EAF'; g.fillRect(0, h * i / 9, w, h / 9 + 1); }
      const c = h * 5 / 9; g.fillStyle = '#0D5EAF'; g.fillRect(0, 0, Math.min(w, c), c);
      g.fillStyle = W; g.fillRect(0, c * .4, Math.min(w, c), c * .2); g.fillRect(Math.min(w, c) * .4, 0, Math.min(w, c) * .2, c); break;
    }
    case 'ES': shield(w * .18, h * .32, w * .26, h * .3, '#AA151B', () => { g.fillStyle = '#F1BF00'; g.fillRect(w * .31, h * .32, w * .13, h * .15); }); break;
    case 'HR': shield(w * .32, h * .26, w * .36, h * .4, W, () => {
      const n = 5, cw = w * .36 / n, ch = h * .4 / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if ((i + j) % 2 === 0) { g.fillStyle = '#FF0000'; g.fillRect(w * .32 + i * cw, h * .26 + j * ch, cw, ch); }
    }); break;
    case 'SI': shield(w * .14, h * .16, w * .3, h * .3, '#005DA4', () => { g.fillStyle = W; g.beginPath(); g.moveTo(w * .17, h * .4); g.lineTo(w * .29, h * .24); g.lineTo(w * .41, h * .4); g.fill(); }); break;
    case 'SK': shield(w * .18, h * .28, w * .34, h * .44, '#EE1C25', () => {
      g.fillStyle = W; g.fillRect(w * .33, h * .32, w * .04, h * .3); g.fillRect(w * .25, h * .38, w * .2, h * .035); g.fillRect(w * .27, h * .46, w * .16, h * .035);
      g.fillStyle = '#0B4EA2'; g.beginPath(); g.ellipse(w * .35, h * .68, w * .17, h * .07, 0, 0, Math.PI * 2); g.fill();
    }); break;
    case 'CY':
      g.fillStyle = W; g.fillRect(0, 0, w, h);
      g.fillStyle = '#D57800'; g.beginPath(); g.ellipse(w * .5, h * .42, w * .32, h * .09, -.15, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#4E5B31'; g.lineWidth = 6;
      for (const sx of [-1, 1]) { g.beginPath(); g.arc(w * .5 + sx * w * .12, h * .5, w * .16, sx > 0 ? Math.PI * .35 : Math.PI * .4, sx > 0 ? Math.PI * .6 : Math.PI * .65); g.stroke(); }
      break;
    case 'MT':
      g.fillStyle = W; g.fillRect(0, 0, w / 2, h); g.fillStyle = '#CF142B'; g.fillRect(w / 2, 0, w / 2, h);
      g.fillStyle = '#A0A3A6'; g.fillRect(w * .1, h * .08, w * .14, w * .04); g.fillRect(w * .15, h * .08 - w * .05, w * .04, w * .14); break;
    case 'PT':
      g.fillStyle = '#006600'; g.fillRect(0, 0, w * .4, h); g.fillStyle = '#FF0000'; g.fillRect(w * .4, 0, w * .6, h);
      g.strokeStyle = '#FFE900'; g.lineWidth = 8; g.beginPath(); g.arc(w * .4, h * .5, w * .2, 0, Math.PI * 2); g.stroke();
      g.fillStyle = W; g.fillRect(w * .34, h * .44, w * .12, h * .12); g.fillStyle = '#FF0000'; g.fillRect(w * .36, h * .46, w * .08, h * .08); break;
    case 'EU': {
      g.fillStyle = '#003399'; g.fillRect(0, 0, w, h); g.fillStyle = '#FFCC00';
      const R = Math.min(w, h) * .33, r = R * .17;
      for (let k = 0; k < 12; k++) star(g, w / 2 + Math.cos(k / 12 * Math.PI * 2) * R, h / 2 + Math.sin(k / 12 * Math.PI * 2) * R, r);
      break;
    }
  }
  return cv;
}

function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .4 : r;
    g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  g.closePath(); g.fill();
}
