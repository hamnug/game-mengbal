/** Combo freestyle satu tim. Poin "menggantung" sampai diamankan; hilang bila bola direbut. */
export const COMBO_WINDOW = 3.5;
export const MAX_MULT = 5;

export class Combo {
  pending = 0;
  count = 0;
  /** sisa waktu untuk menyambung trik */
  t = 0;
  banked = 0;
  best = 0;
  skills = 0;
  last = '';
  lastPoints = 0;
  private used = new Map<string, number>();

  /** x1, x1.5, x2 ... maksimal x5 */
  get mult() { return this.count ? Math.min(MAX_MULT, 1 + (this.count - 1) * 0.5) : 1; }

  /** Mengulang trik yang sama dalam satu combo nilainya terus dibagi dua. */
  add(name: string, points: number) {
    const n = this.used.get(name) ?? 0;
    this.used.set(name, n + 1);
    this.count++; this.skills++;
    const got = Math.round((points / 2 ** n) * this.mult / 5) * 5;
    this.pending += got; this.t = COMBO_WINDOW; this.last = name; this.lastPoints = got;
    return got;
  }

  /** Mengembalikan poin yang diamankan (0 bila kosong). */
  bank(factor = 1) {
    const p = Math.round(this.pending * factor);
    this.banked += p; this.best = Math.max(this.best, p); this.clear();
    return p;
  }
  lose() { const p = this.pending; this.clear(); return p; }
  private clear() { this.pending = 0; this.count = 0; this.t = 0; this.used.clear(); }

  /** true saat jendela waktu habis */
  tick(dt: number, busy: boolean) {
    if (!this.count || busy) return false;
    this.t -= dt;
    return this.t <= 0;
  }
}
