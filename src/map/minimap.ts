import type { Map as MLMap, Marker } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import type { Geo } from '../core/geo';
/** MapLibre is only the locator map. It loads after the 3D world, so there is never a second 3D city in memory. */
export class MiniMap {
  private map: MLMap | null = null; private mk: Marker | null = null; big = false; failed = false; private last = 0;
  constructor(private el: HTMLElement, private geo: Geo, private go: (x: number, y: number) => void) {}
  async init(x: number, y: number) {
    try {
      const [{ Map, Marker, AttributionControl, setWorkerUrl }] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]), c = this.geo.toLonLat(x, y); setWorkerUrl(new URL(workerUrl, location.href).href);
      this.map = new Map({ container: this.el, style: 'https://tiles.openfreemap.org/styles/positron', center: c, zoom: 15.6, attributionControl: false, pitchWithRotate: false, dragRotate: false }); this.map.addControl(new AttributionControl({ compact: true }), 'bottom-left');
      const m = document.createElement('div'); m.className = 'me'; m.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2 19 21 12 17 5 21Z"/></svg>'; this.mk = new Marker({ element: m, rotationAlignment: 'map' }).setLngLat(c).addTo(this.map);
      this.map.on('click', (e) => { if (this.big) { const [a, b] = this.geo.toLocal(e.lngLat.lng, e.lngLat.lat); this.go(a, b); } }); this.map.on('error', () => {}); const fold = () => { const a = this.el.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); }; fold(); this.map.once('load', () => setTimeout(fold, 50));
    } catch { this.failed = true; this.el.classList.add('off'); }
  }
  update(x: number, y: number, heading: number, t: number) { if (!this.map || !this.mk || t - this.last < 120) return; this.last = t; const c = this.geo.toLonLat(x, y); this.mk.setLngLat(c).setRotation(90 - (heading * 180) / Math.PI); if (!this.big) this.map.jumpTo({ center: c }); }
  toggle() { this.big = !this.big; this.el.parentElement!.classList.toggle('big', this.big); setTimeout(() => { this.map?.resize(); this.map?.setZoom(this.big ? 14.9 : 15.6); }, 30); return this.big; }
}
