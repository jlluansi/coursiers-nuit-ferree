// Suivi de la course : GPS réel ou simulation.
// Fournit chaque seconde : position, vitesse lissée, cap, distance, temps actif, arrêt.

import { distance, bearing, destination } from './geo.js';

const DEFAULT_START = { lat: 48.8566, lon: 2.3522 };

export class Tracker {
  constructor({ simulate = false } = {}) {
    this.simulate = simulate;
    this.listeners = [];
    this.reset();
    // Commandes de la simulation
    this.simSpeed = 0;      // m/s
    this.simHeading = 0;    // degrés
  }

  reset() {
    this.pos = null;
    this.start = null;
    this.accuracy = null;
    this.speed = 0;            // m/s, lissée
    this.heading = null;       // cap de déplacement, degrés
    this.distance = 0;         // mètres parcourus
    this.elapsed = 0;          // secondes depuis le départ
    this.activeTime = 0;       // secondes en mouvement (hors trêve)
    this.movingDistance = 0;
    this.stopped = false;
    this.slowFor = 0;
    this.fastFor = 0;
    this.lastFixAt = 0;
    this.trail = [];           // derniers points acceptés {lat, lon, t}
    this.lastAccepted = null;
    this.gpsError = null;
  }

  onUpdate(fn) { this.listeners.push(fn); }

  // Vitesse moyenne de référence pour calibrer les épreuves.
  get avgSpeed() {
    if (this.activeTime < 60 || this.movingDistance < 150) return 2.7;
    return Math.min(5.5, Math.max(1.6, this.movingDistance / this.activeTime));
  }

  async begin() {
    this.reset();
    if (this.simulate) {
      this.pos = await this.#guessStart();
      this.start = { ...this.pos };
      this.accuracy = 5;
      this.simHeading = 0;
      this.simSpeed = 2.8;
    } else {
      await this.#startGps();
    }
    this.timer = setInterval(() => this.#tick(), 1000);
  }

  end() {
    clearInterval(this.timer);
    if (this.watchId != null) navigator.geolocation.clearWatch(this.watchId);
    this.watchId = null;
  }

  // Simulation : tourner de +/- 90 degrés.
  simTurn(delta) {
    this.simHeading = (this.simHeading + delta + 360) % 360;
  }

  #guessStart() {
    return new Promise(resolve => {
      if (!navigator.geolocation) return resolve({ ...DEFAULT_START });
      navigator.geolocation.getCurrentPosition(
        p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
        () => resolve({ ...DEFAULT_START }),
        { enableHighAccuracy: false, timeout: 4000, maximumAge: 600000 });
    });
  }

  #startGps() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('GPS indisponible sur cet appareil.'));
      let first = true;
      this.watchId = navigator.geolocation.watchPosition(
        p => {
          this.#onFix(p);
          if (first) { first = false; resolve(); }
        },
        err => {
          this.gpsError = err.message || 'Erreur GPS';
          if (first) { first = false; reject(new Error(err.code === 1
            ? 'Accès à la position refusé. Autorise la localisation pour Safari dans Réglages.'
            : 'Position introuvable. Réessaie à découvert.')); }
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    });
  }

  #onFix(p) {
    const c = p.coords;
    const pt = { lat: c.latitude, lon: c.longitude, t: p.timestamp || Date.now() };
    this.accuracy = c.accuracy;
    this.lastFixAt = Date.now();
    this.gpsError = null;
    if (!this.start) {
      this.start = { lat: pt.lat, lon: pt.lon };
      this.lastAccepted = pt;
      this.trail = [pt];
    }
    this.pos = { lat: pt.lat, lon: pt.lon };
    if (c.accuracy > 45) return; // trop imprécis pour mesurer

    const last = this.lastAccepted;
    const d = distance(last, pt);
    const dt = Math.max(0.5, (pt.t - last.t) / 1000);
    let measured = (c.speed != null && c.speed >= 0) ? c.speed : d / dt;
    if (measured > 9) measured = this.speed; // saut GPS, ignoré
    this.speed = this.speed * 0.65 + measured * 0.35;

    if (d >= Math.max(4, c.accuracy * 0.25)) {
      if (d / dt < 10) this.distance += d; // ignore les sauts aberrants
      this.lastAccepted = pt;
      this.trail.push(pt);
      if (this.trail.length > 30) this.trail.shift();
      this.#updateHeading();
    }
  }

  #updateHeading() {
    const cur = this.trail[this.trail.length - 1];
    for (let i = this.trail.length - 2; i >= 0; i--) {
      if (distance(this.trail[i], cur) >= 18) {
        this.heading = bearing(this.trail[i], cur);
        return;
      }
    }
  }

  #tick() {
    this.elapsed += 1;
    if (this.simulate) {
      const v = this.simSpeed;
      this.speed = this.speed * 0.5 + v * 0.5;
      if (v > 0) {
        const next = destination(this.pos, this.simHeading, v);
        this.distance += v;
        this.pos = next;
        this.trail.push({ ...next, t: Date.now() });
        if (this.trail.length > 30) this.trail.shift();
        this.#updateHeading();
      }
    } else if (Date.now() - this.lastFixAt > 8000) {
      // Plus de signal : on considère qu'on ralentit doucement
      this.speed *= 0.8;
    }

    // Détection de l'arrêt (feu rouge, lacet…)
    if (this.speed < 0.8) { this.slowFor += 1; this.fastFor = 0; }
    else if (this.speed > 1.2) { this.fastFor += 1; this.slowFor = 0; }
    if (!this.stopped && this.slowFor >= 6) this.stopped = true;
    if (this.stopped && this.fastFor >= 3) this.stopped = false;

    if (!this.stopped) {
      this.activeTime += 1;
      this.movingDistance = this.distance;
    }
    for (const fn of this.listeners) fn(this);
  }

  distanceToStart() {
    return this.pos && this.start ? distance(this.pos, this.start) : 0;
  }

  bearingToStart() {
    return this.pos && this.start ? bearing(this.pos, this.start) : 0;
  }
}
