import RAPIER from '@dimforge/rapier3d-compat';
import { BALL_R, COURT, DT, GRAVITY, PLAYER_R } from '../constants';

let ready: Promise<void> | null = null;
export const initPhysics = () => (ready ??= RAPIER.init());

// Grup tabrakan: [anggota << 16 | filter]
const G_WORLD = 0x0001, G_BALL = 0x0002, G_PLAYER = 0x0004, G_PLAYER_WALL = 0x0008;
const groups = (member: number, filter: number) => (member << 16) | filter;

/** Dunia Rapier: lantai, papan, pagar, gawang + jaring, bola dan kapsul pemain. */
export class PhysicsWorld {
  readonly world: RAPIER.World;
  readonly ball: RAPIER.RigidBody;

  constructor(bounce = 0.72) {
    this.world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
    this.world.timestep = DT;
    this.buildCourt(bounce);
    this.ball = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(0, BALL_R, 0).setCcdEnabled(true)
        .setLinearDamping(0.08).setAngularDamping(0.6).setCanSleep(false));
    this.world.createCollider(
      RAPIER.ColliderDesc.ball(BALL_R).setRestitution(bounce).setFriction(0.5).setMass(0.43)
        .setCollisionGroups(groups(G_BALL, G_WORLD)), this.ball);
  }

  private box(hx: number, hy: number, hz: number, x: number, y: number, z: number, rest = 0.6, group = G_WORLD) {
    this.world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z)
      .setRestitution(rest).setFriction(0.3)
      .setCollisionGroups(groups(group, G_BALL | G_PLAYER)));
  }

  /** Lapangan tanpa tembok: pembatas jauh di luar garis, gawang berdiri sendiri. */
  private buildOpen(bounce: number) {
    const { halfL: L, halfW: W, goalHalfW: gw, goalH: gh, goalDepth: gd, run } = COURT, H = 10, T = 0.5, X = L + run, Z = W + run;
    this.box(X + 2, T, Z + 2, 0, -T, 0, bounce); this.box(X + 2, T, Z + 2, 0, H * 2 + T, 0, 0.1);
    for (const s of [-1, 1]) {
      this.box(X + 2, H, T, 0, H, s * (Z + T), 0.2); this.box(T, H, Z + 2, s * (X + T), H, 0, 0.2);
      this.box(0.12, gh / 2, gw, s * (L + gd), gh / 2, 0, 0.02); // jaring belakang
      this.box(gd / 2, 0.06, gw, s * (L + gd / 2), gh, 0, 0.02);
      for (const k of [-1, 1]) {
        this.box(gd / 2, gh / 2, 0.06, s * (L + gd / 2), gh / 2, k * (gw + 0.06), 0.02);
        this.world.createCollider(RAPIER.ColliderDesc.cylinder(gh / 2, 0.06).setTranslation(s * L, gh / 2, k * gw).setRestitution(0.8).setCollisionGroups(groups(G_WORLD, G_BALL | G_PLAYER)));
      }
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(gw, 0.06).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setTranslation(s * L, gh, 0).setRestitution(0.8).setCollisionGroups(groups(G_WORLD, G_BALL)));
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.4, 2, gw).setTranslation(s * (L + 0.9), 2, 0).setFriction(0).setCollisionGroups(groups(G_PLAYER_WALL, G_PLAYER)));
    }
  }

  private buildCourt(bounce: number) {
    const { halfL: L, halfW: W, goalHalfW: gw, goalH: gh, goalDepth: gd } = COURT;
    if (COURT.open) { this.buildOpen(bounce); return; }
    const H = 8, T = 0.5; // dinding tebal supaya bola cepat tidak tembus
    this.box(L + 4, T, W + 4, 0, -T, 0, bounce);
    this.box(L + 4, T, W + 4, 0, H * 2 + T, 0, 0.1);
    for (const s of [-1, 1]) {
      this.box(L + 4, H, T, 0, H, s * (W + T), 0.62);
      const side = (W - gw) / 2;
      for (const k of [-1, 1]) this.box(T, H, side, s * (L + T), H, k * (gw + side), 0.62);
      this.box(T, H - gh / 2, gw, s * (L + T), gh + H - gh / 2, 0, 0.62);
      // jaring: pantulan nyaris nol supaya bola "mati" di dalam gawang
      this.box(0.3, gh, gw + 1, s * (L + gd + 0.3), gh, 0, 0.02);
      // atap jaring: menutup celah di belakang mistar supaya bola tidak naik lalu keluar arena
      this.box(gd / 2 + 0.3, 0.3, gw + 0.4, s * (L + gd / 2 + 0.3), gh + 0.3, 0, 0.02);
      for (const k of [-1, 1]) this.box(gd / 2, gh, 0.2, s * (L + gd / 2), gh, k * (gw + 0.2), 0.02);
      for (const k of [-1, 1]) {
        this.world.createCollider(RAPIER.ColliderDesc.cylinder(gh / 2, 0.06)
          .setTranslation(s * L, gh / 2, k * gw).setRestitution(0.8)
          .setCollisionGroups(groups(G_WORLD, G_BALL | G_PLAYER)));
      }
      this.world.createCollider(RAPIER.ColliderDesc.cylinder(gw, 0.06)
        .setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
        .setTranslation(s * L, gh, 0).setRestitution(0.8)
        .setCollisionGroups(groups(G_WORLD, G_BALL)));
      // penutup mulut gawang khusus pemain
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(T, 2, gw)
        .setTranslation(s * (L + T + 0.1), 2, 0).setFriction(0)
        .setCollisionGroups(groups(G_PLAYER_WALL, G_PLAYER)));
    }
  }

  addPlayer(x: number, z: number, strength: number) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 0.9, z).lockRotations()
        .enabledTranslations(true, false, true).setCanSleep(false));
    this.world.createCollider(
      RAPIER.ColliderDesc.capsule(0.55, PLAYER_R).setFriction(0).setRestitution(0)
        .setMass(60 + strength * 0.5)
        .setCollisionGroups(groups(G_PLAYER, G_WORLD | G_PLAYER | G_PLAYER_WALL)), body);
    return body;
  }

  step() { this.world.step(); }
  dispose() { this.world.free(); }
}
