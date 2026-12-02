// Carte des rues autour du coureur, à partir d'OpenStreetMap (API Overpass, gratuite).
// Sert à repérer le prochain carrefour devant soi et les directions possibles.

import { distance, bearing, angleDiff, relativeDirection } from './geo.js';

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const RADIUS = 500;     // mètres chargés autour du coureur
const REFETCH = 280;    // on recharge quand on s'éloigne de plus de ça

const HIGHWAYS = 'primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|footway|path|cycleway|track|service|steps|primary_link|secondary_link|tertiary_link';

export class Streets {
  constructor() {
    this.nodes = new Map();   // id -> {lat, lon, nb: Set}
    this.center = null;
    this.loading = null;
    this.failures = 0;
    this.used = [];           // carrefours déjà utilisés {lat, lon}
  }

  get ready() { return this.nodes.size > 0; }

  // Charge les rues autour de pos si besoin (sans bloquer).
  ensureAround(pos) {
    if (!pos || this.loading || this.failures >= 4) return this.loading;
    if (this.center && distance(this.center, pos) < REFETCH) return null;
    this.loading = this.#fetch(pos).finally(() => { this.loading = null; });
    return this.loading;
  }

  async #fetch(pos) {
    const q = `[out:json][timeout:20];
way(around:${RADIUS},${pos.lat.toFixed(6)},${pos.lon.toFixed(6)})
  [highway~"^(${HIGHWAYS})$"]
  [footway!~"^(sidewalk|crossing)$"]
  [service!~"^(driveway|parking_aisle|drive-through)$"]
  [access!~"^(private|no)$"];
out body geom;`;
    for (const url of ENDPOINTS) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 15000);
        const res = await fetch(url, {
          method: 'POST',
          body: 'data=' + encodeURIComponent(q),
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const data = await res.json();
        this.#ingest(data);
        this.center = { ...pos };
        this.failures = 0;
        return true;
      } catch (e) {
        console.warn('Overpass', url, e);
      }
    }
    this.failures += 1;
    return false;
  }

  #ingest(data) {
    for (const el of data.elements || []) {
      if (el.type !== 'way' || !el.nodes || !el.geometry) continue;
      const ids = el.nodes;
      for (let i = 0; i < ids.length; i++) {
        const g = el.geometry[i];
        if (!g) continue;
        let n = this.nodes.get(ids[i]);
        if (!n) { n = { lat: g.lat, lon: g.lon, nb: new Set() }; this.nodes.set(ids[i], n); }
        if (i > 0) n.nb.add(ids[i - 1]);
        if (i < ids.length - 1) n.nb.add(ids[i + 1]);
      }
    }
  }

  markUsed(junction) {
    this.used.push({ lat: junction.lat, lon: junction.lon });
    if (this.used.length > 50) this.used.shift();
  }

  // Cherche le prochain carrefour devant le coureur.
  // Renvoie {lat, lon, distance, approach, branches: [{dir, bearing}]} ou null.
  junctionAhead(pos, heading, { min = 30, max = 110 } = {}) {
    if (!pos || heading == null || !this.ready) return null;
    let best = null;
    for (const [, n] of this.nodes) {
      if (n.nb.size < 3) continue;
      const d = distance(pos, n);
      if (d < min || d > max) continue;
      const b = bearing(pos, n);
      if (Math.abs(angleDiff(heading, b)) > 35) continue;
      if (this.used.some(u => distance(u, n) < 40)) continue;
      const branches = this.#branches(n, b);
      if (branches.length < 2) continue;
      if (!best || d < best.distance) best = { lat: n.lat, lon: n.lon, distance: d, approach: b, branches };
    }
    return best;
  }

  #branches(n, approach) {
    const byDir = new Map();
    for (const id of n.nb) {
      const m = this.nodes.get(id);
      if (!m) continue;
      const b = bearing(n, m);
      const rel = angleDiff(approach, b);
      const dir = relativeDirection(rel);
      if (dir === 'demi-tour') continue;
      const ideal = dir === 'tout droit' ? 0 : dir === 'droite' ? 90 : -90;
      const score = Math.abs(rel - ideal);
      const prev = byDir.get(dir);
      if (!prev || score < prev.score) byDir.set(dir, { dir, bearing: b, score });
    }
    return [...byDir.values()];
  }
}
