import * as THREE from 'three';
import type { TeamData } from '@/data/teams';
import type { MatchEngine } from '@/game/match/MatchEngine';
import { jurusOf, type JurusDef } from '@/systems/JurusSystem/jurus';
import { clamp } from '@/game/math';
import type { Effects } from './Effects';

/** Lambang tim sebagai roh bercahaya. Digambar sekali per laga dari path logo yang sama dengan lencana. */
function emblem(team: TeamData, d: JurusDef) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!, p = new Path2D(team.logo);
  g.translate(128, 128); g.scale(3.1, 3.1); g.translate(-32, -32);
  g.lineJoin = 'round'; g.shadowColor = d.colors[0]; g.shadowBlur = 34;
  g.strokeStyle = d.colors[0]; g.lineWidth = 7; g.stroke(p); g.stroke(p);
  g.shadowBlur = 0; g.fillStyle = d.colors[1]; g.fill(p, 'evenodd');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glow() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

/** Tampilan adegan jurus: roh di belakang penendang, cahaya dan jejak pada bola. */
export class JurusFx {
  readonly group = new THREE.Group();
  private spirits: THREE.Sprite[]; private halo: THREE.Sprite; private defs: JurusDef[];
  private rate = 0; private fade = 0; private last = 0; private warm = 5;
  private c = new THREE.Color(); private v = new THREE.Vector3();

  constructor(home: TeamData, away: TeamData) {
    this.defs = [jurusOf(home.id), jurusOf(away.id)];
    this.spirits = [home, away].map((t, i) => new THREE.Sprite(new THREE.SpriteMaterial({ map: emblem(t, this.defs[i]), transparent: true, depthWrite: false })));
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.group.add(...this.spirits, this.halo);
    // terlihat sekejap di balik layar muat supaya shader dan tekstur sudah siap
    for (const s of this.group.children) s.scale.setScalar(0.001);
  }

  dispose() { for (const s of [...this.spirits, this.halo]) { s.material.map?.dispose(); s.material.dispose(); } }

  update(dt: number, e: MatchEngine, ball: THREE.Vector3, cam: THREE.Camera, fx: Effects) {
    if (this.warm > 0) { this.warm--; return; }
    const j = e.jurus;
    if (!j) { // sisa roh memudar setelah adegan
      this.fade = Math.max(0, this.fade - dt * 2.2);
      this.halo.visible = false;
      this.spirits.forEach((s, i) => { s.visible = this.fade > 0 && i === this.last; if (s.visible) { s.material.opacity = this.fade; s.scale.multiplyScalar(1 + dt * 1.6); } });
      return;
    }
    const s = this.spirits[j.team], d = this.defs[j.team], [a, b] = d.colors, p = j.shooter.pos;
    this.last = j.team; this.fade = 0.9;
    this.spirits[1 - j.team].visible = false; s.visible = this.halo.visible = true;
    this.halo.material.color.set(a); this.halo.position.copy(ball);
    this.rate += dt;
    const n = Math.min(4, Math.floor(this.rate * 60)); this.rate -= n / 60;
    if (j.stage === 'aim' || j.stage === 'strike') {
      const k = clamp(j.t / 0.7, 0, 1), up = j.stage === 'strike' ? 1 : 1 - (1 - k) ** 3;
      // selalu di sisi jauh penendang dari kamera, jadi tidak pernah menutupi wajahnya
      this.v.set(p.x - cam.position.x, 0, p.z - cam.position.z).normalize();
      s.position.set(p.x + this.v.x * 1.3, 1.1 + up * 0.95 + Math.sin(e.phaseT * 3) * 0.06, p.z + this.v.z * 1.3);
      s.scale.setScalar(0.4 + up * 2.5); s.material.opacity = up * 0.85;
      this.halo.scale.setScalar(0.5 + up * 0.6 + Math.sin(e.phaseT * 18) * 0.08); this.halo.material.opacity = up * 0.8;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 6.28, r = 0.6 + Math.random() * 0.8; this.c.set(i % 2 ? a : b);
        fx.add({ x: p.x + Math.cos(w) * r, y: 0.05, z: p.z + Math.sin(w) * r, vx: -Math.cos(w) * 0.5, vy: 2 + Math.random() * 2, vz: -Math.sin(w) * 0.5, life: 0.6, max: 0.6, size: 0.05 + Math.random() * 0.09, grav: -1, r: this.c.r, g: this.c.g, b: this.c.b });
      }
      return;
    }
    const clash = j.stage === 'clash', q = clash ? j.t / 0.5 : 0;
    s.position.set(ball.x - j.dir.x * 0.35, ball.y + 0.25, ball.z - j.dir.z * 0.35);
    s.scale.setScalar(clash ? 1.1 + q * 1.5 : 1.05 + Math.sin(e.phaseT * 14) * 0.06); s.material.opacity = clash ? 0.85 - q * 0.35 : 0.72;
    this.halo.scale.setScalar(clash ? 1.6 + Math.sin(e.phaseT * 50) * 0.35 : 1.15); this.halo.material.opacity = 0.9;
    fx.ignite(1.3);
    if (clash) { if (n) fx.spark(ball.x, ball.y, ball.z, 3); return; }
    for (let i = 0; i < n; i++) this.trail(d, ball, j.dir, e.phaseT, fx, i);
  }

  /** Jejak khas tiap jurus. */
  private trail(d: JurusDef, o: THREE.Vector3, dir: { x: number; z: number }, t: number, fx: Effects, i: number) {
    const [a, b] = d.colors, R = () => Math.random() - 0.5, nx = -dir.z, nz = dir.x;
    const put = (col: string, side: number, y: number, v: [number, number, number], life: number, size: number, grav: number) => {
      this.c.set(col);
      fx.add({ x: o.x + nx * side - dir.x * i * 0.12, y: Math.max(0.05, o.y + y), z: o.z + nz * side - dir.z * i * 0.12, vx: v[0], vy: v[1], vz: v[2], life, max: life, size, grav, r: this.c.r, g: this.c.g, b: this.c.b });
    };
    switch (d.style) {
      case 'flame': put(Math.random() < 0.5 ? a : b, R() * 0.2, 0, [R(), 1.2 + Math.random() * 1.6, R()], 0.45, 0.2, -1); put('#ff2a00', R() * 0.25, -0.05, [R(), 0.6, R()], 0.35, 0.14, -1); break;
      case 'claw': for (const k of [-0.34, 0, 0.34]) put(k ? a : b, k, k ? -0.05 : 0.12, [0, 0, 0], 0.6, 0.15, 0); break;
      case 'oil': put(a, Math.cos(t * 22) * 0.35, Math.sin(t * 22) * 0.35, [R() * 2, 1, R() * 2], 0.7, 0.16, 7); put(b, 0, 0, [R(), 0, R()], 0.35, 0.12, 2); break;
      case 'rock': put('#8d8a86', R() * 0.7, -0.2, [R() * 4, 2.5 + Math.random() * 3, R() * 4], 0.75, 0.2, 12); put(a, 0, 0, [0, 0.2, 0], 0.35, 0.22, 0); if (Math.random() < 0.12) fx.ring(o.x, o.z, b, 1.4); break;
      case 'ribbon': put(i % 2 ? a : b, Math.sin(t * 16) * 0.32, Math.cos(t * 16) * 0.12, [0, -0.2, 0], 0.9, 0.16, 0); break;
      case 'water': for (const k of [-1, 1]) put(k > 0 ? a : b, k * 0.15, 0, [nx * k * 2, 2.6 + Math.random(), nz * k * 2], 0.6, 0.18, 9); break;
      case 'leaf': put(i % 2 ? a : '#3f8f2a', R() * 0.4, R() * 0.3, [R() * 2.5, 0.8, R() * 2.5], 0.95, 0.17, 1.6); break;
      case 'ring': put(Math.random() < 0.5 ? a : b, R() * 0.3, R() * 0.3, [R(), 0.5, R()], 0.5, 0.15, 0); if (Math.random() < 0.1) fx.ring(o.x, o.z, a, 1.8); break;
    }
  }
}
