import * as THREE from 'three';

const MAX = 260;
interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grav: number; r: number; g: number; b: number }

/** Partikel (debu, konfeti, percikan) dan jejak bola. */
export class Effects {
  readonly group = new THREE.Group();
  dustColor: [number, number, number] = [0.3, 0.27, 0.27];
  private pool: P[] = [];
  private mesh: THREE.InstancedMesh; private o = new THREE.Object3D(); private c = new THREE.Color();
  private trail: THREE.Vector3[] = []; private trailGeo = new THREE.BufferGeometry(); private heat = 0;
  private trailMesh: THREE.Mesh;
  private rings: { m: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; t: number; size: number }[] = [];

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.5, 7), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.setColorAt(0, this.c);
    const n = 18;
    this.trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    const col = new Float32Array(n * 8), idx: number[] = [];
    for (let i = 0; i < n; i++) { const a = 1 - i / (n - 1); col.set([1, 0.62, 0.3, a * 0.75, 1, 0.62, 0.3, a * 0.75], i * 8); if (i < n - 1) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    this.trailGeo.setAttribute('color', new THREE.BufferAttribute(col, 4)); this.trailGeo.setIndex(idx);
    this.trailMesh = new THREE.Mesh(this.trailGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.trailMesh.frustumCulled = false;
    this.group.add(this.mesh, this.trailMesh);
    const geo = new THREE.RingGeometry(0.82, 1, 36);
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.visible = false; this.rings.push({ m, t: 1, size: 1 }); this.group.add(m);
    }
  }

  /** gelombang cincin di tanah: tembakan keras, tekel bersih, lawan terkecoh */
  ring(x: number, z: number, color: string, size = 1.4) {
    const r = this.rings.reduce((a, b) => (b.t > a.t ? b : a)); r.t = 0; r.size = size; r.m.material.color.set(color); r.m.position.set(x, 0.03, z);
  }
  /** kembang api; tingginya disesuaikan supaya masuk bingkai kamera */
  firework(x: number, z: number, y: number, colors: string[]) {
    for (let k = 0; k < 2; k++) {
      this.c.set(colors[k % colors.length]); const cx = x + (k ? -1.6 : 1.2), cy = y + Math.random() * 0.8, cz = z + (k ? -1 : 0.6);
      for (let i = 0; i < 34; i++) { const a = Math.random() * 6.28, u = Math.random() * 2 - 1, s = Math.sqrt(1 - u * u) * 3.8; this.add({ x: cx, y: cy, z: cz, vx: Math.cos(a) * s, vy: u * 3.8 + 0.8, vz: Math.sin(a) * s, life: 0.95, max: 0.95, size: 0.15, grav: 4, r: this.c.r, g: this.c.g, b: this.c.b }); }
    }
  }

  add(p: P) { if (this.pool.length >= MAX) this.pool.shift(); this.pool.push(p); }
  dust(x: number, z: number, n: number, force = 1) {
    for (let i = 0; i < n; i++) this.add({ x, y: 0.06, z, vx: (Math.random() - 0.5) * 2 * force, vy: Math.random() * 1.1, vz: (Math.random() - 0.5) * 2 * force, life: 0.55, max: 0.55, size: 0.08 + Math.random() * 0.12, grav: -0.4, r: this.dustColor[0], g: this.dustColor[1], b: this.dustColor[2] });
  }
  spark(x: number, y: number, z: number, n: number) {
    for (let i = 0; i < n; i++) this.add({ x, y, z, vx: (Math.random() - 0.5) * 7, vy: Math.random() * 4, vz: (Math.random() - 0.5) * 7, life: 0.35, max: 0.35, size: 0.07, grav: 8, r: 1, g: 0.75, b: 0.4 });
  }
  confetti(x: number, z: number, colors: string[]) {
    for (let i = 0; i < 150; i++) {
      this.c.set(colors[i % colors.length]);
      const l = 2.5 + Math.random() * 1.8;
      this.add({ x: x + (Math.random() - 0.5) * 7, y: 3.5 + Math.random() * 3, z: z + (Math.random() - 0.5) * 7, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2, vz: (Math.random() - 0.5) * 2, life: l, max: l, size: 0.11, grav: 1.7, r: this.c.r, g: this.c.g, b: this.c.b });
    }
  }
  /** warna jejak bola; tanpa argumen kembali ke jingga biasa */
  tint(color?: string) {
    const c = this.trailGeo.attributes.color as THREE.BufferAttribute;
    if (color) this.c.set(color); else this.c.setRGB(1, 0.62, 0.3);
    for (let i = 0; i < c.count; i++) c.setXYZ(i, this.c.r, this.c.g, this.c.b);
    c.needsUpdate = true;
  }
  ignite(h = 1) { this.heat = Math.max(this.heat, h); }
  /** cincin percikan di sekitar kaki saat trik berhasil */
  burst(x: number, z: number, color: string, n: number) {
    this.c.set(color);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.add({ x, y: 0.12, z, vx: Math.sin(a) * 3.4, vy: 1.6 + Math.random() * 1.4, vz: Math.cos(a) * 3.4, life: 0.5, max: 0.5, size: 0.1, grav: 5, r: this.c.r, g: this.c.g, b: this.c.b });
    }
  }

  update(dt: number, ball: THREE.Vector3, speed: number, cam: THREE.Camera) {
    let n = 0;
    this.pool = this.pool.filter((p) => (p.life -= dt) > 0);
    for (const p of this.pool) {
      p.vy -= p.grav * dt; p.x += p.vx * dt; p.y = Math.max(0.03, p.y + p.vy * dt); p.z += p.vz * dt;
      if (p.y <= 0.031) { p.vx *= 0.9; p.vz *= 0.9; }
      const k = p.life / p.max;
      this.o.position.set(p.x, p.y, p.z); this.o.quaternion.copy(cam.quaternion);
      if (p.max > 2) this.o.rotateX(p.life * 6 + p.size * 90);
      this.o.scale.setScalar(p.size * (p.max > 2 ? Math.min(1, k * 4) : p.grav < 0 ? (1.6 - k) * Math.min(1, k * 2) : k)); this.o.updateMatrix();
      this.mesh.setMatrixAt(n, this.o.matrix); this.mesh.setColorAt(n, this.c.setRGB(p.r, p.g, p.b)); n++;
    }
    this.mesh.count = n; this.mesh.instanceMatrix.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    for (const r of this.rings) { r.t = Math.min(1, r.t + dt * 2.6); r.m.visible = r.t < 1; r.m.scale.setScalar(0.2 + (1 - (1 - r.t) ** 3) * r.size); r.m.material.opacity = (1 - r.t) * 0.8; }

    this.heat = Math.max(0, this.heat - dt * (speed > 12 ? 0.7 : 1.4));
    if (this.trail.length && this.trail[0].distanceTo(ball) > 2.5) this.trail.length = 0; // bola dipindahkan, bukan bergerak
    this.trail.unshift(ball.clone()); if (this.trail.length > 18) this.trail.pop();
    this.trailMesh.visible = this.heat > 0.02 && this.trail.length > 2;
    if (!this.trailMesh.visible) return;
    const pos = this.trailGeo.attributes.position as THREE.BufferAttribute, dir = new THREE.Vector3(), side = new THREE.Vector3(), view = new THREE.Vector3();
    for (let i = 0; i < 18; i++) {
      const a = this.trail[Math.min(i, this.trail.length - 1)], b = this.trail[Math.min(i + 1, this.trail.length - 1)];
      dir.subVectors(a, b); view.subVectors(cam.position, a); side.crossVectors(dir, view);
      if (side.lengthSq() < 1e-8) side.set(0, 1, 0); side.normalize().multiplyScalar(0.11 * this.heat * (1 - i / 18));
      pos.setXYZ(i * 2, a.x + side.x, a.y + side.y, a.z + side.z); pos.setXYZ(i * 2 + 1, a.x - side.x, a.y - side.y, a.z - side.z);
    }
    pos.needsUpdate = true;
  }
}
