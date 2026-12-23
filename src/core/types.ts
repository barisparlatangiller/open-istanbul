/** Local frame everywhere: metres, x = east, y = north, z = up. Three.js uses (x, z, -y). */
export type P2 = [number, number];
export interface Building {
  i: string; p: P2[][]; e: number[][]; /** ground level at each corner */ z: number[][]; h: number; f: number; b: number; g: number; k: string;
  /** height source: m = measured, f = from floor count, e = estimated */
  hs: 'm' | 'f' | 'e'; s: number; d: 'O' | 'M'; u: string; n?: string; /** hand-built landmark model */ lm?: string;
}
export interface ChunkData {
  b: Building[]; trees: number[][]; lamps: number[][]; benches: number[][]; bollards: number[][]; cross: number[][]; stops: number[][];
  steps: { p: P2[]; w: number }[]; signs: [number, number, number, number, number, string][];
}
export interface Road { p: P2[]; c: string; w: number; s: 'a' | 's'; n: string | null; o?: 1 }
export interface Deck { id: string; name: string; a: P2; b: P2; w: number; z: number; ramp: number; walk: boolean; za: number; zb: number }
export interface Spawn { id: string; tr: string; en: string; x: number; y: number; h: number }
export interface Manifest {
  id: string; name: { tr: string; en: string }; origin: { lon: number; lat: number };
  grid: { minX: number; minY: number; chunk: number; nx: number; ny: number; terrainStep: number; tnx: number; tny: number; splat: number; splatPad: number };
  backdrop: { n: number; x0: number; y0: number; step: number; nx: number; ny: number; mosques: [number, number, number, number, number, string][] };
  decks: Deck[]; coast: P2[][]; trams: P2[][]; hoods: { n: string; p: P2[] }[]; spawns: Spawn[];
  data: { overtureRelease: string; downloaded: string; built: string; dem: string };
  quality: Record<string, any>;
}
export interface Poi { id: string; lon: number; lat: number; r: number; tr: string[]; en: string[]; src: string[] }
export type Mode = 'walk' | 'bike' | 'fly';
