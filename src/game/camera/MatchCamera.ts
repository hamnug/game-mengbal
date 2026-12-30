import * as THREE from 'three';
import { attackSign, COURT } from '../constants';
import { clamp, damp, lerp } from '../math';
import type { JurusRun, MatchEngine } from '../match/MatchEngine';
import type { V3 } from '../ball/kicks';

/** Kamera pertandingan: mengikuti bola dari samping, zoom saat peluang, mengitari pencetak gol. */
export class MatchCamera {
  private fx = 0; private fz = 0; private fov = 40;
  private pos = new THREE.Vector3(-16, 9, 13); private look = new THREE.Vector3(0, 1, 0);
  private shake = 0; private punch = 0; private zoomIn = 0;
  private a = new THREE.Vector3(); private b = new THREE.Vector3();

  /** guncangan dan zoom singkat, mis. saat tendangan keras */
  kick(s: number) { this.shake = Math.max(this.shake, s); this.punch = Math.max(this.punch, s); }

  /** zoom halus tanpa guncangan untuk trik spesial */
  focus(s: number) { this.zoomIn = Math.max(this.zoomIn, s); }

  private was = '';

  /** Sudut kamera tiap babak jurus: wajah lalu bahu, kaki, mengejar bola, dan adu dengan kiper. */
  private jurus(j: JurusRun, b: V3, small: boolean) {
    const p = j.shooter.pos, t = j.t, n = { x: -j.dir.z, z: j.dir.x };
    if (j.stage === 'aim') {
      const q = clamp((t - 0.55) / 0.5, 0, 1), s = q * q * (3 - 2 * q), a = j.shooter.facing + lerp(0.55 - t * 0.2, Math.PI - 0.42, s), r = lerp(2.5, 3.5, s);
      this.a.set(p.x + Math.sin(a) * r, lerp(1.0, 1.75, s), p.z + Math.cos(a) * r);
      this.b.set(p.x + j.shooter.fx * lerp(0, 2.5, s), lerp(1.15, 1.05, s), p.z + j.shooter.fz * lerp(0, 2.5, s));
    } else if (j.stage === 'strike') {
      const f = j.shooter; this.a.set(p.x + f.fx * 1.5 + f.fz * 1.5, 0.45, p.z + f.fz * 1.5 - f.fx * 1.5); this.b.set(p.x + f.fx * 0.2, 0.65, p.z + f.fz * 0.2);
    } else if (j.stage === 'fly') {
      const back = lerp(2.6, 3.9, clamp(j.mark * 2, 0, 1));
      this.a.set(b.x - j.dir.x * back + n.x * 0.7, Math.max(0.95, b.y * 0.8 + 0.85), b.z - j.dir.z * back + n.z * 0.7); this.b.set(b.x + j.dir.x * 3, lerp(b.y, 1, 0.5), b.z + j.dir.z * 3);
    } else { this.a.set(b.x - j.dir.x * 2.3 + n.x * 1.7, 1.25, b.z - j.dir.z * 2.3 + n.z * 1.7); this.b.set(b.x + j.dir.x * 0.3, 1.05, b.z); }
    if (small && j.stage === 'aim') this.b.y -= 0.1;
    const m = COURT.open ? -1.5 : 0.5; // di gang, kamera tetap di dalam pagar
    this.a.x = clamp(this.a.x, m - COURT.halfL, COURT.halfL - m); this.a.z = clamp(this.a.z, m - COURT.halfW, COURT.halfW - m);
  }

  update(cam: THREE.PerspectiveCamera, e: MatchEngine, dt: number, zoom: number, sens: number, small: boolean, shake = true) {
    const b = e.ballPos, me = e.controlled;
    const k = 2.2 + sens * 4;
    const lead = clamp(e.ballVel.x * 0.12, -1.6, 1.6);
    const tx = me ? lerp(b.x, me.pos.x, 0.22) + lead : b.x + lead, tz = me ? lerp(b.z, me.pos.z, 0.22) : b.z;
    this.fx = damp(this.fx, clamp(tx, 4.5 - COURT.halfL, COURT.halfL - 4.5), k, dt);
    this.fz = damp(this.fz, clamp(tz, 2 - COURT.halfW, COURT.halfW - 2), k * 0.8, dt);

    const far = lerp(11.8, 17, zoom) - (small ? 0.6 : 0);
    const danger = clamp(1 - (COURT.halfL - Math.abs(b.x)) / 7, 0, 1); // dekat gawang: lebih rapat dan rendah
    const d = far - danger * 1.4, h = lerp(6.4, 9.4, zoom) - danger * 0.9;
    this.a.set(this.fx * 0.93, h, Math.max(this.fz * 0.55 + d, COURT.halfW + 1.6));
    this.b.set(this.fx, 0.7, this.fz * 0.8 - 0.4);
    // layar sentuh: geser aksi ke kiri-atas supaya tidak tertutup tombol
    if (small) { this.a.x += 1.9; this.b.x += 1.9; this.b.z += 1.5; }
    if (COURT.open) { // lapangan luas: kamera tinggi, ikut bergeser bersama bola
      const D = lerp(16.5, 23, zoom) - (small ? 1 : 0) - danger * 1.6, H = lerp(10.5, 14.5, zoom) - danger;
      this.a.set(this.fx * 0.95, H, this.fz * 0.92 + D); this.b.set(this.fx, 0.4, this.fz * 0.92 - 0.6);
      if (small) { this.a.x += 1.8; this.b.x += 1.8; this.a.z += 1; this.b.z += 1; }
    }
    let fov = 40, pk = 7;
    const j = e.jurus, now = j ? `jurus-${j.stage}` : e.phase;
    // adegan jurus berpindah sudut dengan potongan, bukan geseran
    const cut = now !== this.was && ((COURT.open && this.was === 'intro') || now.startsWith('jurus') || this.was.startsWith('jurus')); this.was = now;

    if (j) { this.jurus(j, b, small); fov = j.stage === 'fly' ? 52 : 42; pk = j.stage === 'fly' ? 14 : 9; }
    else if (e.phase === 'intro' && COURT.open) { // barisan pemain, kamera menyusuri dari samping
      const q = clamp(e.phaseT / 4.2, 0, 1), x = lerp(-2.6, 1.1, 1 - (1 - q) ** 2);
      this.a.set(x, 1.45, lerp(8.6, 10.1, q)); this.b.set(x * 0.55, 0.86, 3); pk = 30;
    } else if (e.phase === 'intro') {
      // perkenalan: menyusuri wajah pemain andalan, lalu terbang ke posisi laga
      const q = clamp(e.phaseT / 1.7, 0, 1), t = clamp((e.phaseT - 1.5) / 1.5, 0, 1), s = t * t * (3 - 2 * t);
      const p = me ?? e.players[1], hx = p.pos.x, hz = p.pos.z, f = attackSign(p.team);
      this.a.set(lerp(hx + f * lerp(1.9, 2.5, q), 0, s), lerp(lerp(1.1, 1.62, q), h, s), lerp(hz + lerp(2.3, 1.1, q), d, s));
      this.b.set(lerp(hx - f * 0.1, 0, s), lerp(1.42, 0.7, s), lerp(hz, 0, s));
      fov = lerp(34, 40, s); pk = 30;
    } else if (e.phase === 'goal' && e.scorer && e.phaseT > 0.7) {
      const p = e.scorer.pos, t = e.phaseT, ang = 0.4 * attackSign(e.scorer.team) * -1 + (t - 1) * 0.16;
      // mendekat ke wajah pencetak gol begitu selebrasi mulai, lalu mundur saat rekan bergabung
      const close = clamp((t - 2) / 0.7, 0, 1) * (1 - clamp((t - 3.4) / 0.8, 0, 1)), r = lerp(5.8, 4.3, clamp((t - 1) / 1.5, 0, 1)) - (close * close * (3 - 2 * close)) * 1.1;
      // jangan menembus pagar saat selebrasi di pinggir lapangan
      this.a.set(clamp(p.x + Math.sin(ang) * r, -COURT.halfL + 0.6, COURT.halfL - 0.6), 1.55 + (COURT.open ? 0 : Math.max(0, p.z + Math.cos(ang) * r - 8.4) * 0.5), COURT.open ? p.z + Math.cos(ang) * r : Math.min(p.z + Math.cos(ang) * r, 8.4)); this.b.set(p.x, 1.45, p.z);
      fov = 42; pk = 4.5;
    } else if (e.phase === 'finished') {
      const hero = e.winner !== null && e.phaseT < 5.5 ? e.best : null, t = e.phaseT * 0.09;
      if (hero) { // momen kemenangan: kamera rendah mengitari pemain terbaik
        const a = hero.facing + 0.5 - e.phaseT * 0.22, r = 4.6 - clamp(e.phaseT / 4, 0, 1) * 0.6;
        this.a.set(clamp(hero.pos.x + Math.sin(a) * r, -COURT.halfL + 0.6, COURT.halfL - 0.6), 0.95, clamp(hero.pos.z + Math.cos(a) * r, -COURT.halfW + 0.6, COURT.halfW - 0.6)); this.b.set(hero.pos.x, 1.85, hero.pos.z); pk = 3.2; // kepala di bawah tulisan BERES
      } else { this.a.set(Math.sin(t) * 13, 4.2, Math.cos(t) * 13.5); this.b.set(0, 0.9, 0); pk = 1.6; }
    }
    this.pos.x = damp(this.pos.x, this.a.x, pk, dt); this.pos.y = damp(this.pos.y, this.a.y, pk, dt); this.pos.z = damp(this.pos.z, this.a.z, pk, dt);
    this.look.x = damp(this.look.x, this.b.x, pk * 1.2, dt); this.look.y = damp(this.look.y, this.b.y, pk, dt); this.look.z = damp(this.look.z, this.b.z, pk * 1.2, dt);
    if (cut) { this.pos.copy(this.a); this.look.copy(this.b); if (j) this.fov = cam.aspect < 1.65 ? Math.min(62, fov * (1.65 / cam.aspect)) : fov; }
    this.shake = Math.max(0, this.shake - dt * 2.6); this.punch = Math.max(0, this.punch - dt * 1.8); this.zoomIn = Math.max(0, this.zoomIn - dt * 0.9);
    // layar sempit: lebarkan fov vertikal supaya cakupan samping tetap
    if (cam.aspect < 1.65) fov = Math.min(62, (Math.atan(Math.tan((fov * Math.PI) / 360) * (1.65 / cam.aspect)) * 360) / Math.PI);
    this.fov = damp(this.fov, fov - this.punch * 4 - Math.min(1, this.zoomIn) * 7, 9, dt);
    const s = shake ? this.shake ** 2 * 0.22 : 0, t = performance.now() * 0.05;
    cam.position.set(this.pos.x + Math.sin(t * 1.7) * s, this.pos.y + Math.sin(t * 2.3) * s, this.pos.z);
    cam.lookAt(this.look);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
