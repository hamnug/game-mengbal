import type { StadiumId } from '@/data/stadiums';
import { useSettings } from '@/store/settings';

export type Sfx = 'kick' | 'shot' | 'bounce' | 'wall' | 'post' | 'step' | 'tackle' | 'save' | 'whistle' | 'whistleEnd'
  | 'count' | 'goal' | 'ooh' | 'hover' | 'select' | 'back' | 'trap'
  | 'skill' | 'combo' | 'bank' | 'lost' | 'concede' | 'tick' | 'win' | 'lose' | 'trophy' | 'firework' | 'net'
  | 'jurusUp' | 'jurusGo' | 'jurusClash' | 'jurusOk' | 'jurusReady';

type Lead = 'kecapi' | 'suling' | 'angklung' | 'marimba';
interface Theme {
  bpm: number; swing: number; drum: number; kick: [number[], number[]]; snare: number[]; hat: number; kendang: number[]; bass: number[];
  roots: number[]; scale: number[]; lead: Lead; mel: string[]; skank?: number[]; pad?: boolean;
}
const PELOG = [0, 2, 3, 7, 8, 12, 14, 15, 19], SALENDRO = [0, 2, 4, 7, 9, 12, 14, 16, 19];
/** Satu lagu 8 bar per stadion. Angka pada `mel` = indeks tangga nada, titik = diam. */
const THEMES: Record<StadiumId, Theme> = {
  // beat jalanan + kecapi
  jalanan: { bpm: 94, swing: 0.18, drum: 1, kick: [[0, 7, 10], [0, 3, 10]], snare: [4, 12], hat: 2, kendang: [2, 6, 9, 11, 15], bass: [0, 3, 6, 10], roots: [0, 0, -4, -5, 0, 0, -4, 2], scale: PELOG, lead: 'kecapi',
    mel: ['7.5.4.3.4...3.1.', '3.4.5...4.3.0...', '8.7.5.7.5.4.3...', '4.4.3.1.0.......', '7.5.4.3.4.5.7...', '3.4.5...7.8.7...', '8.7.5.4.5.4.3.1.', '3.1.0...0.......'] },
  // pelan dan luas: suling di atas dengung
  pegunungan: { bpm: 78, swing: 0.1, drum: 0.55, kick: [[0, 10], [0, 8]], snare: [], hat: 4, kendang: [4, 7, 11, 12, 14], bass: [0, 8], roots: [0, 0, -5, -5, -4, -4, -5, 0], scale: PELOG, lead: 'suling', pad: true,
    mel: ['5.....4...3.....', '4...3.1.0.......', '3.....4...5...7.', '5...............', '8.....7...5.....', '7...5.4.3.......', '4...3...1...0...', '0...............'] },
  // ceria: angklung
  pesawahan: { bpm: 104, swing: 0.08, drum: 0.7, kick: [[0, 8], [0, 6, 8]], snare: [4, 12], hat: 4, kendang: [3, 6, 7, 11, 14, 15], bass: [0, 6, 8, 14], roots: [0, 0, 5, 0, 7, 5, 0, 0], scale: SALENDRO, lead: 'angklung',
    mel: ['5...4...3...2...', '3...4...5.......', '7...5...4...3...', '4.......2.......', '3...4...5...7...', '5...4...3.......', '2...3...4...2...', '0...............'] },
  // reggae: petikan di ketukan lemah
  pantai: { bpm: 80, swing: 0.14, drum: 0.9, kick: [[8], [8]], snare: [8], hat: 2, kendang: [3, 11, 14], bass: [0, 3, 6, 11], roots: [0, 0, 5, 5, 7, 5, 0, 7], scale: SALENDRO, lead: 'marimba', skank: [0, 4, 7],
    mel: ['5...4.3...2...0.', '..2.3...........', '7...5.4...3...2.', '..3.4...........', '4...5.7...5...4.', '..3.2...3.......', '5.4.3.2.3.2.0...', '................'] },
  // koplo kampung: kendang rapat
  kampung: { bpm: 122, swing: 0.04, drum: 0.85, kick: [[0, 6, 8, 14], [0, 6, 8]], snare: [4, 12], hat: 2, kendang: [1, 3, 5, 7, 9, 10, 11, 13, 15], bass: [0, 4, 6, 8, 12, 14], roots: [0, 0, -2, -4, -5, -5, -4, 0], scale: [0, 2, 3, 7, 8, 12, 14, 15, 19], lead: 'suling',
    mel: ['5...7...5...4...', '3...4...5.......', '7...8...7...5...', '4.......3.......', '3...4...3...1...', '0...1...3.......', '4...3...1...3...', '0...............'] },
  // sore di lapang tarkam: kendang santai dan angklung
  lapang: { bpm: 112, swing: 0.1, drum: 0.75, kick: [[0, 8], [0, 6, 10]], snare: [4, 12], hat: 2, kendang: [2, 3, 6, 7, 10, 11, 14, 15], bass: [0, 3, 8, 11], roots: [0, 0, 5, 5, -2, -2, 0, 0], scale: SALENDRO, lead: 'angklung',
    mel: ['3...5...7.5.4...', '5.4.3.......3.4.', '5...7...8.7.5...', '7...5...........', '4...5...7.5.4...', '3.4.5.......4.3.', '2...3...4.3.2...', '0...............'] },
};
/** Bunyi langkah dan pantulan mengikuti bahan lapangan dan dindingnya. */
const FLOOR: Record<StadiumId, { step: [number, number, number]; wall: 'steel' | 'bamboo' | 'wood'; post: 'steel' | 'bamboo' | 'wood' }> = {
  jalanan: { step: [700, 0.05, 0.05], wall: 'steel', post: 'steel' }, pegunungan: { step: [420, 0.07, 0.06], wall: 'bamboo', post: 'bamboo' },
  pesawahan: { step: [900, 0.08, 0.05], wall: 'bamboo', post: 'bamboo' }, pantai: { step: [2400, 0.12, 0.035], wall: 'wood', post: 'steel' }, kampung: { step: [520, 0.06, 0.055], wall: 'wood', post: 'wood' },
  lapang: { step: [480, 0.07, 0.055], wall: 'wood', post: 'steel' },
};

/** Semua suara disintesis langsung (WebAudio): orisinal, tanpa berkas berlisensi. */
class AudioSystem {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private sfx!: GainNode; private musicBus!: GainNode; private crowdBus!: GainNode;
  private noise!: AudioBuffer;
  private crowdGain!: GainNode; private crowdTone!: BiquadFilterNode;
  private nextT = 0; private stepN = 0;
  private place: StadiumId = 'jalanan'; private ambT = 0; private hum: GainNode | null = null;
  private excite = 0;
  private inMatch = false; private crowdOn = false;
  private last = new Map<Sfx, number>();

  /** Browser mewajibkan gesture pengguna sebelum audio menyala. */
  unlock = () => {
    if (this.ctx) { if (this.ctx.state !== 'running' && !document.hidden) void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    const comp = c.createDynamicsCompressor(); comp.connect(c.destination);
    const bus = (to: AudioNode) => { const g = c.createGain(); g.connect(to); return g; };
    this.master = bus(comp); this.sfx = bus(this.master); this.musicBus = bus(this.master); this.crowdBus = bus(this.master);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.buildCrowd();
    this.volumes(); useSettings.subscribe(() => this.volumes());
    this.nextT = c.currentTime + 0.1;
    window.setInterval(this.schedule, 60);
    document.addEventListener('visibilitychange', () => { void (document.hidden ? c.suspend() : c.resume()); });
  };

  private volumes() {
    if (!this.ctx) return;
    const s = useSettings.getState(), t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.master, t, 0.05); this.sfx.gain.setTargetAtTime(s.sfx, t, 0.05);
    this.musicBus.gain.setTargetAtTime(s.music * (this.inMatch ? 0.32 : 0.75), t, 0.4);
    this.hum?.gain.setTargetAtTime(this.place === 'jalanan' ? 0.35 : 0.08, t, 0.4);
    this.crowdBus.gain.setTargetAtTime(this.crowdOn ? s.crowd : 0, t, 0.5);
  }
  /** stadion aktif menentukan lagu, suara lingkungan, dan bunyi permukaan */
  setPlace(p: StadiumId) { if (p === this.place) return; this.place = p; this.stepN = 0; this.ambT = 0; this.volumes(); }
  setMatch(on: boolean) { this.ambT = 0; this.inMatch = on; this.crowdOn = on; this.volumes(); }

  // ---------- blok bangunan ----------
  private tone(freq: number, t: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number, bus: AudioNode = this.sfx, attack = 0.004) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  private hiss(t: number, dur: number, vol: number, freq: number, q = 1, type: BiquadFilterType = 'bandpass', bus: AudioNode = this.sfx, attack = 0.002) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 2); s.stop(t + dur + 0.02);
  }

  play(n: Sfx, power = 1) {
    const c = this.ctx; if (!c || c.state !== 'running') return;
    const t = c.currentTime, gap = n === 'step' ? 0.05 : 0.03;
    if (t - (this.last.get(n) ?? -1) < gap) return;
    this.last.set(n, t);
    const p = Math.max(0.05, Math.min(1, power));
    switch (n) {
      case 'kick': this.tone(170, t, 0.12, 0.55 * p + 0.15, 'sine', 60); this.hiss(t, 0.05, 0.3 * p, 1400); break;
      case 'shot': this.tone(150, t, 0.2, 0.95, 'sine', 42); this.hiss(t, 0.09, 0.7, 1000); this.hiss(t + 0.03, 0.35, 0.12 * p, 2600, 0.6); break;
      case 'trap': this.tone(200, t, 0.07, 0.25, 'sine', 90); break;
      case 'bounce': this.tone(210, t, 0.1, 0.4 * p, 'sine', 95); this.hiss(t, 0.03, 0.12 * p, 900); break;
      case 'wall': {
        const w = FLOOR[this.place].wall; this.tone(110, t, 0.16, 0.6 * p, 'triangle', 55);
        if (w === 'steel') { this.hiss(t, 0.3, 0.35 * p, 3200, 3); this.tone(1240, t, 0.25, 0.04 * p, 'square', 900); }
        else if (w === 'bamboo') for (const [d, f] of [[0, 620], [0.035, 780], [0.08, 540]]) this.tone(f, t + d, 0.09, 0.28 * p, 'triangle', f * 0.8);
        else { this.tone(260, t, 0.14, 0.45 * p, 'triangle', 170); this.hiss(t, 0.09, 0.3 * p, 800, 1.2); }
        break;
      }
      case 'post': if (FLOOR[this.place].post !== 'steel') { const f = FLOOR[this.place].post === 'bamboo' ? 700 : 410; this.tone(f, t, 0.24, 0.6, 'triangle', f * 0.85); this.tone(f * 2.4, t, 0.08, 0.22, 'sine'); this.hiss(t, 0.05, 0.3, 1400); } else for (const [f, v] of [[830, 0.4], [1370, 0.25], [2210, 0.15]]) this.tone(f, t, 0.9, v); break;
      case 'step': { const [f, d, v] = FLOOR[this.place].step; this.hiss(t, d, v * p, f * (1 + Math.random() * 0.6), 1.2); break; }
      case 'tackle': this.hiss(t, 0.22, 0.4 * p, 500, 0.8); this.tone(120, t, 0.12, 0.4, 'sine', 50); break;
      case 'save': this.hiss(t, 0.09, 0.6, 700); this.tone(130, t, 0.13, 0.6, 'sine', 60); break;
      case 'whistle': this.whistle(t, 0.35); break;
      case 'whistleEnd': this.whistle(t, 0.22); this.whistle(t + 0.32, 0.22); this.whistle(t + 0.64, 0.8); break;
      case 'count': this.tone(440, t, 0.18, 0.35, 'square', 430); break;
      case 'goal': this.roar(t, 3.6, 0.95); this.horn(t + 0.1); break;
      case 'concede': this.roar(t, 1.7, 0.5, 380); this.tone(300, t, 0.9, 0.05, 'triangle', 190, this.crowdBus, 0.1); break;
      case 'net': this.hiss(t, 0.3, 0.3 * p, 2600, 0.8, 'bandpass', this.sfx, 0.02); break;
      case 'tick': this.tone(1050, t, 0.05, 0.16, 'square'); break;
      case 'firework': this.tone(900, t, 0.25, 0.05, 'sine', 2200); this.hiss(t + 0.25, 0.7, 0.32, 900, 0.5, 'bandpass', this.sfx, 0.004); this.tone(90, t + 0.25, 0.3, 0.35, 'sine', 40); break;
      case 'jurusUp': this.tone(70, t, 1.3, 0.4, 'sawtooth', 240, this.sfx, 0.25); this.hiss(t, 1.4, 0.3, 700, 1.2, 'bandpass', this.sfx, 0.9); this.tone(48, t, 0.5, 0.6, 'sine', 38); [330, 392, 494, 587].forEach((f, i) => this.tone(f, t + 0.15 + i * 0.16, 0.3, 0.09, 'triangle')); break;
      case 'jurusGo': this.tone(120, t, 0.55, 1, 'sine', 30); this.hiss(t, 0.16, 0.8, 900); this.hiss(t + 0.05, 1.1, 0.38, 1700, 0.7, 'bandpass', this.sfx, 0.12); break;
      case 'jurusClash': this.tone(85, t, 0.6, 0.9, 'sine', 34); this.hiss(t, 0.5, 0.6, 1200, 0.6); this.tone(1480, t, 0.4, 0.1, 'square', 700); break;
      case 'jurusOk': [880, 1175, 1760].forEach((f, i) => this.tone(f, t + i * 0.05, 0.28, 0.2 * p, 'triangle')); break;
      case 'jurusReady': [440, 587, 880].forEach((f, i) => this.tone(f, t + i * 0.09, 0.3, 0.13, 'triangle')); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => { this.tone(f, t + i * 0.12, i === 3 ? 0.9 : 0.2, 0.2, 'triangle'); this.tone(f / 2, t + i * 0.12, i === 3 ? 0.9 : 0.2, 0.09, 'sawtooth'); }); break;
      case 'lose': [440, 415, 370, 294].forEach((f, i) => this.tone(f, t + i * 0.2, i === 3 ? 0.9 : 0.24, 0.18, 'triangle', i === 3 ? 277 : undefined)); break;
      case 'trophy': [523, 523, 523, 784, 698, 784, 1047].forEach((f, i) => { const d = [0, 0.14, 0.28, 0.42, 0.75, 0.92, 1.08][i], l = i === 6 ? 1.5 : i === 3 ? 0.32 : 0.15; for (const k of [1, 1.26, 1.5]) this.tone(f * k, t + d, l, 0.11, 'triangle'); this.tone(f / 2, t + d, l, 0.1, 'sawtooth'); }); this.roar(t + 0.4, 3, 0.4); break;
      case 'ooh': this.roar(t, 1.1, 0.45, 520); break;
      case 'skill': this.hiss(t, 0.22, 0.32 * p, 1500, 1.4, 'bandpass', this.sfx, 0.07); this.tone(240, t, 0.12, 0.12 * p, 'sine', 420); break;
      // nada naik di laras pelog mengikuti panjang combo
      case 'combo': { const i = Math.min(7, Math.round(p * 8) - 1), f = 440 * 2 ** ([0, 2, 3, 7, 8, 12, 14, 15][Math.max(0, i)] / 12); this.tone(f, t, 0.35, 0.22, 'triangle'); this.tone(f * 2, t + 0.04, 0.25, 0.08, 'square'); break; }
      case 'bank': [659, 880, 1319].forEach((f, i) => this.tone(f, t + i * 0.07, 0.3, 0.18, 'triangle')); break;
      case 'lost': this.tone(330, t, 0.35, 0.18, 'sawtooth', 110); break;
      case 'hover': this.hiss(t, 0.03, 0.12, 4200, 2); this.tone(620, t, 0.03, 0.05, 'square'); break;
      case 'select': this.hiss(t, 0.16, 0.28, 5200, 0.8, 'highpass'); this.tone(330, t, 0.07, 0.16, 'square', 660); break;
      case 'back': this.tone(420, t, 0.09, 0.14, 'square', 210); break;
    }
  }
  private whistle(t: number, dur: number) {
    const c = this.ctx!, o = c.createOscillator(), m = c.createOscillator(), mg = c.createGain(), g = c.createGain();
    o.type = 'square'; o.frequency.value = 2350; m.frequency.value = 34; mg.gain.value = 130; m.connect(mg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.11, t + 0.02); g.gain.setValueAtTime(0.11, t + dur - 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx); o.start(t); m.start(t); o.stop(t + dur); m.stop(t + dur);
  }
  private roar(t: number, dur: number, vol: number, base = 850) {
    for (const k of [0.7, 1, 1.6]) this.hiss(t + Math.random() * 0.08, dur * (0.8 + k * 0.15), vol * 0.6, base * k, 0.9, 'bandpass', this.crowdBus, 0.16);
  }
  private horn(t: number) { // terompet tahun baru khas tribun kampung
    [0, 0.24, 0.48, 0.6, 0.84].forEach((d, i) => { for (const f of [466, 470]) this.tone(f, t + d, i === 4 ? 0.7 : 0.17, 0.1, 'sawtooth', undefined, this.crowdBus, 0.02); });
  }

  private buildCrowd() {
    const c = this.ctx!;
    this.crowdGain = c.createGain(); this.crowdGain.gain.value = 0.1; this.crowdGain.connect(this.crowdBus);
    this.crowdTone = c.createBiquadFilter(); this.crowdTone.type = 'bandpass'; this.crowdTone.frequency.value = 600; this.crowdTone.Q.value = 0.7;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const wob = c.createGain(); wob.gain.value = 0.7;
    for (const [f, a] of [[0.23, 0.2], [0.61, 0.14], [3.7, 0.06]]) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = f; lg.gain.value = a; l.connect(lg).connect(wob.gain); l.start(); }
    s.connect(this.crowdTone).connect(wob).connect(this.crowdGain); s.start();
    // dengung kota
    const h = c.createBufferSource(), hf = c.createBiquadFilter(), hg = c.createGain();
    h.buffer = this.noise; h.loop = true; hf.type = 'lowpass'; hf.frequency.value = 130; hg.gain.value = 0.35; h.connect(hf).connect(hg).connect(this.crowdBus); h.start(); this.hum = hg;
  }
  /** 0..1: suasana tribun mengikuti situasi permainan */
  setExcite(e: number) {
    this.excite = e;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.crowdGain.gain.setTargetAtTime(0.09 + e * 0.4, t, 0.25); this.crowdTone.frequency.setTargetAtTime(560 + e * 620, t, 0.3);
  }

  // ---------- suara lingkungan tiap stadion; mengembalikan jeda sampai bunyi berikutnya ----------
  private chirp(t: number, f: number, n: number, v = 0.03) { for (let i = 0; i < n; i++) this.tone(f * (1 + Math.random() * 0.12), t + i * 0.13, 0.09, v, 'sine', f * (1.2 + Math.random() * 0.3), this.crowdBus, 0.015); }
  private ambience(t: number): number {
    const k = Math.random(), b = this.crowdBus;
    switch (this.place) {
      case 'jalanan': // klakson jauh atau motor lewat
        if (k < 0.5) for (const d of [0, 0.2]) for (const f of [392, 494]) this.tone(f, t + d, 0.13, 0.025, 'square', undefined, b, 0.01);
        else this.tone(62, t, 2.6, 0.12, 'sawtooth', 118, b, 1.1);
        return 5 + Math.random() * 7;
      case 'pegunungan': // jangkrik bersahutan, sesekali burung malam
        for (let i = 0; i < 9; i++) this.tone(4300 + (i % 3) * 60, t + i * 0.055, 0.04, 0.022, 'sine', undefined, b, 0.01);
        if (k < 0.18) for (const d of [0, 0.42]) this.tone(520, t + d, 0.32, 0.05, 'sine', 430, b, 0.06);
        return 0.75 + Math.random() * 0.8;
      case 'pesawahan': // angin di padi, pipit, dan kerbau
        this.hiss(t, 2.6, 0.05, 2600, 0.5, 'bandpass', b, 1.1); if (k < 0.7) this.chirp(t + 0.4, 2900, 2 + Math.floor(k * 6));
        if (k > 0.88) this.tone(150, t, 1.3, 0.13, 'sawtooth', 96, b, 0.25);
        return 1.8 + Math.random() * 1.6;
      case 'pantai': // ombak datang lalu surut, camar
        this.hiss(t, 4.6, 0.3, 620, 0.4, 'lowpass', b, 1.9); this.hiss(t + 1.5, 3, 0.07, 3400, 0.5, 'bandpass', b, 0.6);
        if (k < 0.35) for (const d of [0, 0.3, 0.55]) this.tone(1500, t + 1 + d, 0.24, 0.03, 'triangle', 1050, b, 0.03);
        return 3.4 + Math.random() * 1.2;
      default: // ayam jago, pipit, dan kentongan
        if (k < 0.2) [[620, 0.16, 700], [820, 0.16, 860], [980, 0.75, 560]].forEach(([f, d, to], i) => this.tone(f, t + i * 0.19, d, 0.06, 'sawtooth', to, b, 0.03));
        else if (k < 0.36) for (let i = 0; i < 4; i++) this.tone(340, t + i * 0.2, 0.1, 0.12, 'sine', 300, b);
        else this.chirp(t, 3100, 2 + Math.floor(k * 4));
        return 1.6 + Math.random() * 2.6;
    }
  }

  // ---------- musik: beat jalanan + petikan kecapi laras pelog degung ----------
  private schedule = () => {
    const c = this.ctx!; if (c.state !== 'running') { this.nextT = c.currentTime + 0.1; return; }
    if (this.crowdOn && c.currentTime > this.ambT) this.ambT = c.currentTime + this.ambience(c.currentTime + 0.05);
    if (this.nextT < c.currentTime - 0.5) this.nextT = c.currentTime + 0.05;
    while (this.nextT < c.currentTime + 0.2) {
      const th = THEMES[this.place], s16 = 60 / th.bpm / 4;
      this.beat(this.stepN, this.nextT + (this.stepN % 2 ? s16 * th.swing : 0));
      this.nextT += s16; this.stepN = (this.stepN + 1) % 128;
    }
  };
  private beat(n: number, t: number) {
    const s = n % 16, bar = (n / 16) | 0, b = this.musicBus, m = THEMES[this.place], hz = (semi: number) => 220 * 2 ** (semi / 12);
    if (m.kick[bar % 2].includes(s)) this.tone(120, t, 0.24, 0.85 * m.drum, 'sine', 40, b);
    if (m.snare.includes(s)) { this.hiss(t, 0.16, 0.42 * m.drum, 1900, 0.7, 'bandpass', b); this.tone(210, t, 0.09, 0.25 * m.drum, 'triangle', 130, b); }
    if (s % m.hat === 0) this.hiss(t, s === 14 ? 0.14 : 0.035, s % 4 ? 0.13 : 0.08, 8500, 1, 'highpass', b);
    if (m.kendang.includes(s) && bar % 4 !== 3) { const hi = s % 4 === 3; this.tone(hi ? 330 : 190, t, 0.1, 0.22, 'sine', hi ? 250 : 120, b); if (hi) this.hiss(t, 0.03, 0.08, 1500, 1, 'bandpass', b); }
    const root = m.roots[bar];
    if (m.bass.includes(s)) this.tone(hz(root - 24), t, 0.28, 0.42, 'triangle', undefined, b, 0.01);
    if (m.skank && s % 4 === 2) for (const k of m.skank) this.tone(hz(root + k), t, 0.09, 0.07, 'square', undefined, b, 0.003);
    if (m.pad && s === 0) for (const k of [0, 7]) this.tone(hz(root - 12 + k), t, (60 / m.bpm) * 4, 0.07, 'triangle', undefined, b, 0.7);
    const c = m.mel[bar][s];
    if (c !== '.') this.lead(m.lead, hz(m.scale[+c]), t);
    // suling tipis tiap paruh kedua
    if (m.lead === 'kecapi' && bar >= 4 && (s === 0 || s === 8)) this.lead('suling', hz(m.scale[[5, 4, 7, 5, 5, 3, 4, 3][(bar % 4) * 2 + (s ? 1 : 0)]] + 12), t, 0.5);
    // tribun: bedug dan tepuk tangan mengikuti ketukan, makin ramai saat seru
    if (this.crowdOn && (bar % 4 === 3 || this.excite > 0.35) && [0, 4, 8, 10, 12].includes(s)) {
      const v = 0.12 + this.excite * 0.2; this.tone(95, t, 0.2, v * 1.4, 'sine', 55, this.crowdBus); this.hiss(t, 0.07, v, 1500, 0.8, 'bandpass', this.crowdBus); this.hiss(t + 0.012, 0.06, v * 0.7, 1900, 0.8, 'bandpass', this.crowdBus);
    }
  }
  private lead(kind: Lead, f: number, t: number, k = 1) {
    const b = this.musicBus;
    if (kind === 'kecapi') { this.tone(f, t, 0.5, 0.15 * k, 'triangle', undefined, b, 0.002); this.tone(f * 2.01, t, 0.22, 0.05 * k, 'sawtooth', undefined, b, 0.002); }
    else if (kind === 'suling') { this.tone(f, t, 0.75, 0.12 * k, 'sine', f * 1.004, b, 0.08); this.hiss(t, 0.6, 0.024 * k, f, 9, 'bandpass', b, 0.08); }
    else if (kind === 'angklung') for (let i = 0; i < 4; i++) { this.tone(f, t + i * 0.055, 0.12, 0.09 * k, 'triangle', undefined, b, 0.004); this.tone(f * 2, t + i * 0.055 + 0.02, 0.1, 0.05 * k, 'sine', undefined, b, 0.004); }
    else { this.tone(f, t, 0.34, 0.17 * k, 'sine', undefined, b, 0.002); this.tone(f * 3.9, t, 0.06, 0.05 * k, 'sine', undefined, b, 0.001); }
  }
}
export const audio = new AudioSystem();
