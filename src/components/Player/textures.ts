import * as THREE from 'three';
import type { TeamData } from '@/data/teams';
import type { PlayerData } from '@/data/players/types';
import { EYE, facePixel, hairline, MOUTH, type Face } from './head';

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** u: 0.5 = depan, 0/1 = punggung. v: 0 = bawah baju. */
export function jerseyTexture(team: TeamData, p: PlayerData, q = 2) {
  const { secondary, accent } = team.colors, primary = p.look.topColor ?? team.colors.primary;
  const N = Math.round(256 * q);
  return canvasTexture(N, N, (g) => {
    g.scale(q, q);
    g.fillStyle = primary; g.fillRect(0, 0, 256, 256);
    g.fillStyle = secondary;
    switch (team.pattern) {
      case 'stripes': for (let x = 0; x < 256; x += 32) g.fillRect(x, 0, 16, 256); break;
      case 'hoops': for (let y = 20; y < 256; y += 64) g.fillRect(0, y, 256, 30); break;
      case 'halves': g.fillRect(64, 0, 128, 256); break;
      case 'sash': g.beginPath(); g.moveTo(76, 40); g.lineTo(112, 40); g.lineTo(190, 256); g.lineTo(148, 256); g.fill(); break;
      case 'claw':
        for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(84 + i * 24, 70); g.quadraticCurveTo(92 + i * 22, 160, 66 + i * 24, 236); g.quadraticCurveTo(104 + i * 22, 160, 84 + i * 24, 70); g.fill(); }
        g.fillRect(0, 232, 256, 24); break;
      case 'blocks': g.fillRect(64, 130, 64, 60); g.fillRect(128, 190, 64, 66); g.fillRect(0, 150, 40, 60); g.fillRect(216, 200, 40, 56); break;
    }
    // panel samping, lipatan kain
    g.fillStyle = accent; g.globalAlpha = 0.9;
    g.fillRect(60, 60, 5, 196); g.fillRect(191, 60, 5, 196);
    g.globalAlpha = 1;
    // jahitan samping dan bahu, gradasi tipis supaya kain tidak datar
    g.setLineDash([2.2, 1.6]); g.lineWidth = 0.7; g.strokeStyle = 'rgba(0,0,0,.4)';
    for (const x of [58.5, 66.5, 189.5, 197.5]) { g.beginPath(); g.moveTo(x, 62); g.lineTo(x, 256); g.stroke(); }
    for (const y of [9, 246]) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    g.setLineDash([]);
    const sh = g.createLinearGradient(0, 0, 0, 256); sh.addColorStop(0, 'rgba(255,255,255,.07)'); sh.addColorStop(0.45, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.2)');
    g.fillStyle = sh; g.fillRect(0, 0, 256, 256);
    if (p.look.top === 'hoodie') { // kantong depan dan tali tudung
      g.fillStyle = 'rgba(0,0,0,.18)'; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(100, 200); g.lineTo(156, 200); g.lineTo(168, 238); g.lineTo(88, 238); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = accent; g.lineWidth = 2.4; for (const x of [118, 138]) { g.beginPath(); g.moveTo(x, 12); g.quadraticCurveTo(x + (x < 128 ? -3 : 3), 40, x, 66); g.stroke(); }
    }
    const num = (x: number, y: number, s: number) => {
      g.font = `800 ${s}px "Barlow Condensed", Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.lineWidth = s * 0.14; g.lineJoin = 'round'; g.strokeStyle = primary; g.strokeText(String(p.number), x, y);
      g.fillStyle = accent; g.fillText(String(p.number), x, y);
    };
    num(p.look.top === 'hoodie' ? 108 : 128, p.look.top === 'hoodie' ? 92 : 140, p.look.top === 'hoodie' ? 34 : 58);
    num(0, 138, 98); num(256, 138, 98);
    for (const x of [0, 256]) { // nama punggung
      const t = p.name.toUpperCase(); let f = 24; g.font = `800 ${f}px "Barlow Condensed", Impact, sans-serif`;
      while (g.measureText(t).width > 82 && f > 9) g.font = `800 ${--f}px "Barlow Condensed", Impact, sans-serif`;
      g.lineWidth = f * 0.16; g.strokeStyle = primary; g.strokeText(t, x, 74); g.fillStyle = accent; g.fillText(t, x, 74);
    }
    // logo dada
    g.save(); g.translate(146, 72); g.scale(0.32, 0.32); g.fillStyle = accent; g.fill(new Path2D(team.logo), 'evenodd'); g.restore();
    // kerah
    g.fillStyle = accent; g.fillRect(0, 0, 256, 6);
  });
}

/** Wajah dilukis dalam koordinat azimut dan elevasi yang sama dengan mesh-nya. */
export function faceTexture(l: Face, q = 2) {
  const W = Math.round(512 * q), H = Math.round(384 * q), base = new THREE.Color(l.skin), f = l.f;
  const rgba = (c: THREE.Color, a: number) => { const k = c.clone().convertLinearToSRGB(); return `rgba(${Math.min(255, k.r * 255) | 0},${Math.min(255, k.g * 255) | 0},${Math.min(255, k.b * 255) | 0},${a})`; };
  const shade = (k: number, a = 1) => rgba(base.clone().multiplyScalar(k), a), blood = (a: number) => rgba(base.clone().lerp(new THREE.Color('#a8281c'), 0.55), a);
  let seed = 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const woman = l.jaw < 0.9;
  return canvasTexture(W, H, (g) => {
    const at = (az: number, el: number) => facePixel(az, el, W, H);
    const path = (pts: [number, number][], close = false) => { g.beginPath(); pts.forEach(([a, e], i) => { const [x, y] = at(a, e); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); if (close) g.closePath(); };
    const curve = (n: number, fn: (t: number) => [number, number]) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
    const oval = (az: number, el: number, ra: number, re: number) => curve(28, (t) => [az + Math.cos(t * 6.2832) * ra, el + Math.sin(t * 6.2832) * re]);
    const blob = (az: number, el: number, ra: number, re: number, c: string) => {
      const [x, y] = at(az, el), rx = Math.abs(at(az + ra, el)[0] - x), ry = Math.abs(at(az, el + re)[1] - at(az, el - re)[1]) / 2;
      g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, c); r.addColorStop(1, c.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
    };
    const hair = new THREE.Color(l.hairColor), hc = (a: number, k = 1) => rgba(hair.clone().multiplyScalar(k), a);
    g.fillStyle = l.skin; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1500 * q; i++) { const s = (0.5 + rnd() * 1.3) * q; g.fillStyle = rnd() > 0.5 ? shade(1.25, 0.09) : shade(0.6, 0.09); g.fillRect(rnd() * W, rnd() * H, s, s); } // pori
    // volume: bayangan rahang, pipi, dan leher
    for (const s of [-1, 1]) {
      blob(s * 0.5, -0.12, 0.34, 0.24, blood(0.24)); blob(s * 0.62, 0.0, 0.26, 0.12, shade(1.5, 0.28)); blob(s * 0.95, -0.55, 0.42, 0.32, shade(0.62, 0.45));
      blob(s * (0.38 + f.eye), 0.13, 0.27, 0.17, shade(0.5, 0.6)); blob(s * 0.17, 0.12, 0.1, 0.13, shade(0.5, 0.45)); blob(s * (0.4 + f.eye), -0.02, 0.17, 0.06, shade(0.62, 0.35));
      blob(s * 0.1, -0.14, 0.055, 0.2, shade(0.6, 0.35));
    }
    blob(0, -1.15, 1.2, 0.3, shade(0.45, 0.6)); blob(0, -0.05, 0.07, 0.22, shade(1.6, 0.35)); blob(0, -0.2, 0.09, 0.07, blood(0.25)); blob(0, -0.17, 0.045, 0.04, shade(1.8, 0.35));
    blob(0, 0.42, 0.4, 0.12, shade(1.3, 0.2)); blob(0, -0.33, 0.16, 0.05, shade(0.42, 0.6)); blob(0, -0.68, 0.2, 0.05, shade(0.5, 0.45)); blob(0, -0.88, 0.16, 0.1, shade(1.25, 0.22));

    for (const s of [-1, 1]) {
      const cx = s * (EYE.az + f.eye), wide = woman ? 0.162 : 0.152, open = woman ? 0.074 : 0.062;
      const lid = (up: number, h: number, w = wide) => curve(16, (t) => [cx + s * (t * 2 - 1) * w, EYE.el + (t - 0.5) * 2 * (0.004 + f.tilt * 0.4) + up * h * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.03)), 0.72)]);
      g.save(); path([...lid(1, open), ...lid(-1, open * 0.72).reverse()], true); g.clip();
      g.fillStyle = '#ddd3c8'; g.fillRect(0, 0, W, H);
      blob(cx - s * 0.13, EYE.el, 0.05, 0.05, 'rgba(190,95,85,.6)');
      g.fillStyle = f.iris; path(oval(cx - s * 0.006, EYE.el + 0.013, 0.07, 0.064), true); g.fill();
      blob(cx - s * 0.006, EYE.el - 0.016, 0.045, 0.028, rgba(new THREE.Color(f.iris).multiplyScalar(3.4), 0.75));
      g.fillStyle = '#060404'; path(oval(cx - s * 0.006, EYE.el + 0.013, 0.032, 0.03), true); g.fill();
      g.fillStyle = 'rgba(255,255,255,.95)'; path(oval(cx + 0.02, EYE.el + 0.026, 0.0115, 0.0105), true); g.fill();
      g.strokeStyle = 'rgba(20,8,5,.55)'; g.lineWidth = 7 * q; path(lid(1, open + 0.01)); g.stroke(); // bayangan kelopak
      g.restore();
      g.lineCap = g.lineJoin = 'round'; g.strokeStyle = 'rgba(16,9,6,.95)'; g.lineWidth = (woman ? 3 : 2.1) * q; path(lid(1, open)); g.stroke();
      if (woman) { path([[cx + s * wide * 0.9, EYE.el + 0.02], [cx + s * wide * 1.2, EYE.el + 0.045]]); g.stroke(); }
      g.strokeStyle = shade(0.3, 0.7); g.lineWidth = 1 * q; path(lid(-1, open * 0.74)); g.stroke();
      g.strokeStyle = shade(0.34, 0.7); g.lineWidth = 1.3 * q; path(lid(1, open + 0.035, wide * 0.98)); g.stroke();
      // alis: helai demi helai
      for (let i = 0; i < 300; i++) {
        const t = rnd(), th = (woman ? 0.026 : 0.052) * (0.6 + f.brow * 0.35) * (1 - t * 0.55), az = 0.12 + t * 0.44, el = 0.268 + Math.sin(t * 2.4) * (0.026 + f.tilt * 0.6) - (t > 0.75 ? (t - 0.75) * 0.12 : 0) + (rnd() - 0.5) * th;
        g.strokeStyle = hc(0.8, 0.7); g.lineWidth = (0.9 + rnd() * 0.7) * q; path([[s * az, el], [s * (az + 0.035), el + 0.012 * (1 - t * 2)]]); g.stroke();
      }
      g.fillStyle = shade(0.16, 0.9); path(oval(s * 0.075, -0.292, 0.034, 0.02), true); g.fill(); // lubang hidung
      g.strokeStyle = shade(0.5, 0.45); g.lineWidth = 2 * q; path(curve(8, (t) => [s * (0.2 + t * 0.12), -0.27 - t * 0.19])); g.stroke(); // garis senyum
    }
    // bibir; celahnya berisi gigi dan mulut gelap yang terbuka lewat morph
    const lw = 0.25 * f.mouth, lip = woman ? rgba(base.clone().lerp(new THREE.Color('#a03038'), 0.6), 0.9) : rgba(base.clone().lerp(new THREE.Color('#7a3a30'), 0.42), 0.85);
    g.fillStyle = lip;
    path([...curve(20, (t): [number, number] => [(t * 2 - 1) * lw, MOUTH + 0.012 + f.lip * 0.062 * Math.pow(Math.sin(Math.PI * t), 0.8) * (1 - 0.22 * Math.exp(-(((t - 0.5) / 0.07) ** 2)))]), ...curve(20, (t): [number, number] => [(1 - t * 2) * lw, MOUTH - 0.012 - f.lip * 0.082 * Math.pow(Math.sin(Math.PI * t), 0.85)])], true); g.fill();
    blob(0, MOUTH - 0.055, 0.12, 0.025, shade(1.9, 0.4));
    const inner = (a: number, b: number) => [...curve(12, (t): [number, number] => [(t * 2 - 1) * lw * 0.93, a]), ...curve(12, (t): [number, number] => [(1 - t * 2) * lw * 0.93, b])];
    g.fillStyle = '#2a0d0b'; path(inner(-0.4925, -0.5225), true); g.fill();
    g.fillStyle = '#ddd6c8'; path(inner(-0.4945, -0.5035).map(([a, e]): [number, number] => [a * 0.8, e]), true); g.fill();
    // janggut dan kumis dari helai pendek
    const strand = (n: number, a: number, inside: (az: number, el: number) => number) => {
      for (let i = 0; i < n; i++) {
        const az = (rnd() - 0.5) * 2.7, el = -1.35 + rnd() * 1.35, w = inside(az, el);
        if (rnd() > w) continue;
        g.strokeStyle = hc(a * (0.6 + rnd() * 0.4), 0.6 + rnd() * 0.7); g.lineWidth = (0.8 + rnd() * 0.9) * q; path([[az, el], [az * 1.02, el - 0.03 - rnd() * 0.025]]); g.stroke();
      }
    };
    const sm = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lips = (az: number, el: number) => (((az / (lw * 1.08)) ** 2 + ((el - MOUTH) / 0.115) ** 2) < 1 ? 0 : 1);
    const jaw = (az: number, el: number) => lips(az, el) * sm(0.05, -0.12, el + 0.52 - Math.abs(az) * 0.5) * sm(-1.4, -1.15, el);
    const stache = (az: number, el: number) => (Math.abs(az) < 0.4 && el < -0.345 - Math.abs(az) * 0.16 && el > -0.455 - Math.abs(az) * 0.42 ? 1 : 0) * (Math.abs(az) < 0.015 ? 0.5 : 1);
    if (l.beard === 'full') { strand(9000, 0.85, (a, e) => Math.max(jaw(a, e), stache(a, e))); }
    if (l.beard === 'stubble') { strand(4200, 0.34, (a, e) => Math.max(jaw(a, e), stache(a, e)) * 0.8); }
    if (l.beard === 'mustache' || l.beard === 'goatee') strand(9000, 0.9, stache);
    if (l.beard === 'goatee') strand(6000, 0.85, (a, e) => lips(a, e) * sm(0.32, 0.22, Math.hypot(a, (e + 0.85) * 0.75)));
    // kulit kepala: bayangan rambut dengan tepi garis cukur
    const k = l.hair === 'bald' ? 0.1 : 0.72;
    for (let i = 0; i < 7000; i++) { const az = (rnd() - 0.5) * Math.PI * 2, hl = hairline(az), el = hl - 0.03 + rnd() * (1.57 - hl); g.fillStyle = hc(k * (el < hl + 0.03 ? 0.4 : 0.75), 0.8); const [x, y] = at(az, el); g.fillRect(x, y, 3.4 * q, 3.4 * q); }
  });
}
