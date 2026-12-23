/** Solar position: day of year, local clock (UTC+3). Returns [east, up, north]. */
export function sunVector(lat: number, lon: number, day: number, hour: number): [number, number, number] {
  const r = Math.PI / 180, B = ((day - 81) * 360) / 365, dec = 23.45 * Math.sin(B * r) * r, eot = 9.87 * Math.sin(2 * B * r) - 7.53 * Math.cos(B * r) - 1.5 * Math.sin(B * r), H = (hour + (4 * (lon - 45) + eot) / 60 - 12) * 15 * r, p = lat * r;
  return [-Math.cos(dec) * Math.sin(H), Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H), Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.sin(p) * Math.cos(H)];
}
