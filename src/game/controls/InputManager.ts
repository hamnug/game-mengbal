import { useSettings, type Action } from '@/store/settings';
import { noInput, type HumanInput, type Swipe } from './HumanInput';

/** Aksi pad virtual: aksi biasa ditambah dua aksi bertahan yang ditahan. */
export type PadAction = Action | 'press' | 'jockey';

const EDGES = ['pass', 'through', 'lob', 'tackle', 'switch', 'skill', 'jurus'] as const;
type Edge = (typeof EDGES)[number];

/** Satu sumber input. Tepi tombol dikunci sampai engine membacanya, jadi ketukan singkat tidak hilang. */
class InputManager {
  private down = new Set<Action>();
  private padDown = new Set<Action>();
  private touchDown = new Set<Action>();
  private edges = new Set<Edge | 'shoot'>();
  /** geseran saat tombol umpan/terobos/tembak dilepas */
  private swipe: Swipe | null = null;
  private hold = { press: false, teamPress: false, jockey: false };
  /** tombol pad yang sedang ditahan; dibaca bilah tenaga */
  padHeld: { a: PadAction; swipe: Swipe } | null = null;
  private skillMod = false;
  private skillAlt = false;
  private touchTackle = false;
  private flick: { x: number; z: number } | null = null;
  private stickArmed = true;
  private padStick = { x: 0, y: 0 };
  /** diisi joystick virtual */
  touchStick = { x: 0, y: 0 };
  /** jempol didorong melewati tepi joystick = lari */
  touchSprint = false;
  onPause: () => void = () => {};
  enabled = false;
  /** saat pengguna mengganti tombol, penerima menangkap kode berikutnya */
  capture: ((code: string) => void) | null = null;

  constructor() {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', this.key);
    window.addEventListener('keyup', this.key);
    window.addEventListener('blur', () => this.reset());
  }

  private key = (e: KeyboardEvent) => {
    const isDown = e.type === 'keydown';
    if (this.capture) {
      e.preventDefault(); e.stopPropagation();
      if (isDown && !e.repeat) { const c = this.capture; this.capture = null; c(e.code); }
      return;
    }
    const keys = useSettings.getState().keys;
    for (const a of Object.keys(keys) as Action[]) {
      if (keys[a] !== e.code && !(a === 'sprint' && keys.sprint === 'ShiftLeft' && e.code === 'ShiftRight')) continue;
      if (this.enabled) e.preventDefault();
      if (e.repeat) continue;
      if (a === 'pause') { if (isDown) this.onPause(); continue; }
      this.set(this.down, a, isDown);
    }
  };

  private set(src: Set<Action>, a: Action, on: boolean) {
    if (on === src.has(a)) return;
    if (on) src.add(a); else src.delete(a);
    if (!this.enabled) return;
    if (on && (EDGES as readonly string[]).includes(a)) this.edges.add(a as Edge);
    if (!on && a === 'shoot') this.edges.add('shoot');
  }

  /** Jempol turun. Umpan, terobos, dan trik baru berjalan saat dilepas karena menunggu geseran. */
  padDownAt(a: PadAction) {
    if (a === 'pass' || a === 'through' || a === 'shoot') this.padHeld = { a, swipe: 'tap' };
    if (a === 'tackle') this.touchTackle = true;
    if (a === 'press' || a === 'jockey') this.hold[a] = true;
    else if (a !== 'pass' && a !== 'through' && a !== 'skill') this.set(this.touchDown, a, true);
  }
  padSwipe(a: PadAction, swipe: Swipe) {
    if (this.padHeld?.a === a) this.padHeld.swipe = swipe;
    if (a === 'press') this.hold.teamPress = swipe === 'up';
  }
  /** Jempol naik. `cancel` = sentuhan dibatalkan sistem, lepas tanpa menendang. */
  padUp(a: PadAction, swipe: Swipe, cancel = false) {
    if (this.padHeld?.a === a) this.padHeld = null;
    if (a === 'press') { this.hold.press = this.hold.teamPress = false; return; }
    if (a === 'jockey') { this.hold.jockey = false; return; }
    if (cancel) { this.touchDown.delete(a); return; }
    if (a === 'pass' || a === 'through' || a === 'shoot') this.swipe = swipe;
    if (a === 'skill') { this.skillMod = swipe === 'up'; this.skillAlt = swipe === 'down'; }
    if (a === 'pass' || a === 'through' || a === 'skill') { if (this.enabled) this.edges.add(a); } else this.set(this.touchDown, a, false);
  }

  pollGamepad() {
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (!pad) { this.padStick.x = this.padStick.y = 0; if (this.padDown.size) this.padDown.clear(); return; }
    const map = useSettings.getState().pad;
    for (const a of Object.keys(map) as Action[]) {
      const b = pad.buttons[map[a]!], on = !!b && (b.pressed || b.value > 0.4);
      if (a === 'pause') { if (on && !this.padDown.has(a)) { this.padDown.add(a); this.onPause(); } else if (!on) this.padDown.delete(a); continue; }
      this.set(this.padDown, a, on);
    }
    // right stick: sekali sentak = satu trik; L2/shield ditahan = trik spesial
    const rx = pad.axes[2] ?? 0, ry = pad.axes[3] ?? 0, rm = Math.hypot(rx, ry);
    if (rm < 0.35) this.stickArmed = true;
    else if (rm > 0.75 && this.stickArmed && this.enabled) { this.stickArmed = false; this.flick = { x: rx / rm, z: ry / rm }; }
    let x = pad.axes[0] ?? 0, y = pad.axes[1] ?? 0;
    const m = Math.hypot(x, y), dead = 0.16;
    if (m < dead) x = y = 0; else { const k = (Math.min(1, m) - dead) / (1 - dead) / m; x *= k; y *= k; }
    x += (pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0);
    y += (pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0);
    this.padStick.x = x; this.padStick.y = y;
  }

  /** getaran singkat di gamepad atau HP */
  rumble(power: number, ms: number) {
    if (!useSettings.getState().rumble) return;
    const pad = navigator.getGamepads?.().find((p) => p?.connected);
    if (pad) void pad.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: power, weakMagnitude: power * 0.6 }).catch(() => {});
    else if (matchMedia('(pointer: coarse)').matches) navigator.vibrate?.(ms * power);
  }

  /** ketukan layar selama adegan jurus */
  tap() { if (this.enabled) this.edges.add('jurus'); }

  private has(a: Action) { return this.down.has(a) || this.padDown.has(a) || this.touchDown.has(a); }

  /** Dipanggil sekali per langkah simulasi. Layar atas = -Z dunia. */
  consume(): HumanInput {
    const i = noInput();
    let x = (this.down.has('right') ? 1 : 0) - (this.down.has('left') ? 1 : 0) + this.padStick.x + this.touchStick.x;
    let y = (this.down.has('down') ? 1 : 0) - (this.down.has('up') ? 1 : 0) + this.padStick.y + this.touchStick.y;
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    i.mx = x; i.mz = y;
    i.sprint = this.has('sprint') || this.touchSprint; i.shield = this.has('shield');
    i.modifier = this.has('modifier');
    i.swipe = this.swipe ?? (this.touchDown.has('shoot') ? this.padHeld?.swipe ?? 'tap' : null);
    i.press = this.hold.press; i.teamPress = this.hold.teamPress; i.jockey = this.hold.jockey;
    i.shootHeld = this.has('shoot');
    i.shoot = this.edges.has('shoot');
    i.pass = this.edges.has('pass'); i.through = this.edges.has('through'); i.lob = this.edges.has('lob');
    i.tackle = this.edges.has('tackle'); i.touchTackle = this.touchTackle; this.touchTackle = false; i.switchPlayer = this.edges.has('switch'); i.jurus = this.edges.has('jurus');
    i.skill = this.edges.has('skill') || !!this.flick; i.skillDir = this.flick;
    i.skillMod = this.skillMod || (!!this.flick && i.shield);
    i.skillAlt = this.skillAlt;
    this.edges.clear(); this.swipe = null; this.skillMod = this.skillAlt = false; this.flick = null;
    return i;
  }

  reset() {
    this.down.clear(); this.touchDown.clear(); this.edges.clear(); this.flick = null;
    this.touchStick.x = this.touchStick.y = 0; this.touchSprint = false;
    this.swipe = this.padHeld = null; this.touchTackle = false; this.hold = { press: false, teamPress: false, jockey: false };
  }
}
export const input = new InputManager();

export const keyName = (code: string) => code
  .replace(/^Key/, '').replace(/^Digit/, '').replace('ShiftLeft', 'Shift').replace('ShiftRight', 'Shift kanan')
  .replace('Space', 'Spasi').replace('Escape', 'Esc').replace(/^Arrow/, 'Panah ').replace('Control', 'Ctrl ');
