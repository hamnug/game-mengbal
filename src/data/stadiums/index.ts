/** Sifat permukaan lapangan; memengaruhi simulasi, jadi tiap stadion terasa beda. */
export interface Surface {
  /** hambatan gelinding bola */
  drag: number;
  /** pantulan bola */
  bounce: number;
  /** pengali kecepatan lari */
  speed: number;
}
export type StadiumId = 'jalanan' | 'pegunungan' | 'pesawahan' | 'pantai' | 'kampung' | 'lapang';
export interface StadiumData {
  id: StadiumId;
  name: string;
  place: string;
  description: string;
  feel: string;
  surface: Surface;
  /** warna debu saat bola dan sepatu menghantam tanah */
  dust: [number, number, number];
  /** lapangan luas tanpa dinding, 6 lawan 6 */
  open?: boolean;
}
export const STADIUMS: StadiumData[] = [
  { id: 'jalanan', name: 'Jalanan', place: 'Gang Layang, Kota', description: 'Lapangan beton di bawah lampu natrium. Tembok penuh coretan.', feel: 'Bola cepat', surface: { drag: 0.5, bounce: 0.72, speed: 1 }, dust: [0.3, 0.27, 0.27] },
  { id: 'pegunungan', name: 'Pegunungan', place: 'Leuweung Gede', description: 'Tanah padat di tepi hutan, matahari hampir tenggelam. Gawang bambu.', feel: 'Seimbang', surface: { drag: 0.62, bounce: 0.64, speed: 1 }, dust: [0.4, 0.27, 0.16] },
  { id: 'pesawahan', name: 'Pesawahan', place: 'Sawah Mang Karta', description: 'Sawah habis panen di siang bolong, ditonton kerbau. Gawang bambu.', feel: 'Bola agak berat', surface: { drag: 0.78, bounce: 0.54, speed: 0.98 }, dust: [0.5, 0.4, 0.22] },
  { id: 'pantai', name: 'Pantai', place: 'Basisir Kidul', description: 'Pasir putih, pohon kelapa, dan ombak di pinggir lapangan.', feel: 'Bola berat, lari pelan', surface: { drag: 0.95, bounce: 0.44, speed: 0.95 }, dust: [0.85, 0.7, 0.45] },
  { id: 'kampung', name: 'Perkampungan', place: 'RW 07', description: 'Satu kampung menonton. Papan kayu, jaring, dan gawang kayu.', feel: 'Pantulan tinggi', surface: { drag: 0.56, bounce: 0.76, speed: 1 }, dust: [0.55, 0.4, 0.26] },
  { id: 'lapang', name: 'Lapang Tarkam', place: 'Kebon Awi', description: 'Tanah merah luas di tepi kebun, tanpa tembok. Bola bisa keluar.', feel: '6 lawan 6', surface: { drag: 0.6, bounce: 0.62, speed: 1 }, dust: [0.62, 0.36, 0.2], open: true },
];
export const stadiumById = (id: string | undefined) => STADIUMS.find((s) => s.id === id) ?? STADIUMS[0];
