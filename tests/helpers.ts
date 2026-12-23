import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import type { ChunkData, Manifest, Road } from '../src/core/types';
import { Heightfield } from '../src/terrain/heightfield';
import { CollisionWorld } from '../src/physics/world';
const D = new URL('../public/data/galata/', import.meta.url);
export const json = <T>(f: string): T => JSON.parse(readFileSync(new URL(f, D), 'utf8'));
export const bin = (f: string) => gunzipSync(readFileSync(new URL(f, D)));
export function loadWorld() {
  const m = json<Manifest>('manifest.json'), t = bin('terrain.bin'), roads = json<Road[]>('roads.json'), h = new Heightfield(m.grid, new Uint16Array(t.buffer.slice(t.byteOffset, t.byteOffset + t.length))), w = new CollisionWorld(m, h, roads), chunks: Record<string, ChunkData> = {};
  for (const f of readdirSync(new URL('chunks/', D))) if (f.endsWith('.json')) { const id = f.slice(0, -5); chunks[id] = json(`chunks/${f}`); w.addChunk(id, chunks[id], new Uint8Array(bin(`chunks/${id}.bin`))); }
  return { m, h, w, roads, chunks };
}
