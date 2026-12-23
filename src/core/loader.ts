/** Fetching with real byte progress. .bin files are gzip and are unpacked in the browser. */
export type Progress = (bytes: number) => void;
export async function fetchBytes(url: string, onBytes?: Progress): Promise<ArrayBuffer> {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`);
  if (!r.body || !onBytes) return r.arrayBuffer();
  const rd = r.body.getReader(), parts: Uint8Array[] = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}
export async function gunzip(buf: ArrayBuffer): Promise<ArrayBuffer> {
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
export const fetchBin = async (url: string, cb?: Progress) => gunzip(await fetchBytes(url, cb));
export const fetchJson = async <T>(url: string, cb?: Progress): Promise<T> => JSON.parse(new TextDecoder().decode(await fetchBytes(url, cb)));
