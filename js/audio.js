// Son : voix du narrateur (synthèse vocale de l'iPhone) et ambiance générée en direct.

// ---------- Voix ----------

const PROFILES = {
  narrateur: { rate: 0.94, pitch: 0.9, alt: false },
  gaude:     { rate: 0.9,  pitch: 0.75, alt: true },
  cliquet:   { rate: 1.1,  pitch: 1.55, alt: true },
  inconnu:   { rate: 0.88, pitch: 0.65, alt: false },
  systeme:   { rate: 1.0,  pitch: 1.0, alt: false },
};

export class Voice {
  constructor() {
    this.synth = window.speechSynthesis;
    this.voices = [];
    this.main = null;
    this.alt = null;
    this.onLine = null;      // (texte, qui) => void, pour les sous-titres
    this.onSpeaking = null;  // (bool) => void, pour baisser l'ambiance
    this.queueToken = 0;
    this.last = [];
    this.speaking = false;
  }

  get available() { return !!this.synth; }

  loadVoices() {
    return new Promise(resolve => {
      if (!this.synth) return resolve([]);
      const done = () => {
        const all = this.synth.getVoices();
        this.voices = all.filter(v => v.lang && v.lang.toLowerCase().startsWith('fr'));
        resolve(this.voices);
      };
      if (this.synth.getVoices().length) return done();
      this.synth.onvoiceschanged = done;
      setTimeout(done, 1500);
    });
  }

  // Classe les voix : les "améliorées"/"premium" d'abord.
  rankedVoices() {
    const score = v => {
      const n = v.name.toLowerCase();
      let s = 0;
      if (/premium/.test(n)) s += 4;
      if (/amélioré|ameliore|enhanced|améliorée/.test(n)) s += 3;
      if (/fr-fr/i.test(v.lang)) s += 1;
      if (/google|thomas|audrey|aurélie|amélie|daniel/.test(n)) s += 1;
      return s;
    };
    return [...this.voices].sort((a, b) => score(b) - score(a));
  }

  choose(mainName) {
    const ranked = this.rankedVoices();
    this.main = ranked.find(v => v.name === mainName) || ranked[0] || null;
    // Une deuxième voix pour les personnages, si possible différente
    this.alt = ranked.find(v => v !== this.main && v.lang === this.main?.lang) ||
      ranked.find(v => v !== this.main) || this.main;
  }

  // À appeler pendant un toucher de l'utilisateur (exigence de l'iPhone).
  unlock() {
    if (!this.synth) return;
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    this.synth.speak(u);
  }

  stop() {
    this.queueToken += 1;
    if (this.synth) this.synth.cancel();
    this.#setSpeaking(false);
  }

  repeat() {
    if (this.last.length) return this.say(this.last);
  }

  // lines : texte, ou liste de {text, who}. Résout quand tout a été dit.
  async say(lines) {
    if (typeof lines === 'string') lines = [{ text: lines, who: 'narrateur' }];
    lines = lines.filter(l => l && l.text);
    if (!lines.length) return true;
    this.last = lines;
    const token = this.queueToken;
    this.#setSpeaking(true);
    for (const line of lines) {
      if (token !== this.queueToken) return false;
      if (this.onLine) this.onLine(line.text, line.who || 'narrateur');
      for (const chunk of splitSentences(line.text)) {
        if (token !== this.queueToken) return false;
        await this.#utter(chunk, line.who || 'narrateur');
      }
    }
    if (token === this.queueToken) this.#setSpeaking(false);
    return token === this.queueToken;
  }

  #utter(text, who) {
    return new Promise(resolve => {
      if (!this.synth) {
        // Pas de voix : on laisse le temps de lire le sous-titre
        return setTimeout(resolve, Math.min(9000, 1200 + text.length * 55));
      }
      const p = PROFILES[who] || PROFILES.narrateur;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'fr-FR';
      const v = p.alt ? this.alt : this.main;
      if (v) u.voice = v;
      u.rate = p.rate;
      u.pitch = p.pitch;
      let finished = false;
      const finish = () => { if (!finished) { finished = true; clearTimeout(guard); resolve(); } };
      // Sécurité : sur iPhone, la fin de phrase n'est pas toujours signalée
      const guard = setTimeout(finish, 2500 + text.length * 95 / p.rate);
      u.onend = finish;
      u.onerror = finish;
      this.synth.speak(u);
    });
  }

  #setSpeaking(on) {
    if (this.speaking === on) return;
    this.speaking = on;
    if (this.onSpeaking) this.onSpeaking(on);
  }
}

function splitSentences(text) {
  const parts = text.match(/[^.!?…]+[.!?…]+["»]?|[^.!?…]+$/g) || [text];
  // Regroupe les morceaux trop courts pour garder un débit naturel
  const out = [];
  for (const p of parts.map(s => s.trim()).filter(Boolean)) {
    if (out.length && (out[out.length - 1].length + p.length) < 140) out[out.length - 1] += ' ' + p;
    else out.push(p);
  }
  return out;
}

// ---------- Ambiance ----------

export class Ambience {
  constructor() {
    this.ctx = null;
    this.mood = 'silence';
    this.volume = 0.8;
  }

  // À appeler pendant un toucher de l'utilisateur.
  unlock() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) { /* non pris en charge */ }
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.duck = ctx.createGain();
    this.duck.gain.value = 1;
    this.duck.connect(this.master).connect(ctx.destination);
    this.#buildWind();
    this.#buildDrone();
    this.#buildTension();
    this.#buildHearth();
  }

  #noiseBuffer(seconds = 3) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02; // bruit "brun", plus doux
      d[i] = last * 3.5;
    }
    return buf;
  }

  #lfo(freq, depth, target) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = freq;
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
    return o;
  }

  #buildWind() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(4);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 0.7;
    this.#lfo(0.07, 260, bp.frequency);
    this.wind = ctx.createGain();
    this.wind.gain.value = 0;
    const swell = ctx.createGain();
    swell.gain.value = 0.7;
    this.#lfo(0.11, 0.3, swell.gain);
    src.connect(bp).connect(swell).connect(this.wind).connect(this.duck);
    src.start();
  }

  #buildDrone() {
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    this.#lfo(0.05, 140, lp.frequency);
    this.drone = ctx.createGain();
    this.drone.gain.value = 0;
    // Accord mineur grave : la, do, mi
    [[55, 'sine', 0.5], [65.4, 'triangle', 0.25], [82.4, 'sawtooth', 0.12], [110.2, 'sawtooth', 0.06]]
      .forEach(([f, type, g]) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.detune.value = (Math.random() - 0.5) * 12;
        const og = ctx.createGain();
        og.gain.value = g;
        o.connect(og).connect(lp);
        o.start();
      });
    lp.connect(this.drone).connect(this.duck);
  }

  #buildTension() {
    const ctx = this.ctx;
    this.tension = ctx.createGain();
    this.tension.gain.value = 0;
    // Battement sourd, comme un cœur ou des tambours lointains
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 48;
    const beat = ctx.createGain();
    beat.gain.value = 0;
    const lfo = ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 1.5;
    const lg = ctx.createGain();
    lg.gain.value = 0.5;
    lfo.connect(lg).connect(beat.gain);
    o.connect(beat).connect(this.tension);
    o.start(); lfo.start();
    // Note aiguë inquiétante, qui tremble
    const hi = ctx.createOscillator();
    hi.type = 'triangle';
    hi.frequency.value = 622;
    const hg = ctx.createGain();
    hg.gain.value = 0.025;
    this.#lfo(5.5, 0.02, hg.gain);
    hi.connect(hg).connect(this.tension);
    hi.start();
    this.tension.connect(this.duck);
  }

  #buildHearth() {
    const ctx = this.ctx;
    this.hearth = ctx.createGain();
    this.hearth.gain.value = 0;
    // Accord majeur chaud (taverne)
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    [[98, 0.3], [123.5, 0.2], [146.8, 0.18], [196, 0.08]].forEach(([f, g]) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.value = g;
      o.connect(og).connect(lp);
      o.start();
    });
    // Crépitement du feu
    const src = ctx.createBufferSource();
    src.buffer = this.#noiseBuffer(3);
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2500;
    const cg = ctx.createGain();
    cg.gain.value = 0.15;
    src.connect(hp).connect(cg).connect(this.hearth);
    src.start();
    lp.connect(this.hearth);
    this.hearth.connect(this.duck);
  }

  setMood(mood) {
    if (!this.ctx) return;
    this.mood = mood;
    const t = this.ctx.currentTime;
    const levels = {
      silence: [0, 0, 0, 0],
      route:   [0.35, 0.14, 0, 0],
      tension: [0.22, 0.1, 0.55, 0],
      treve:   [0.18, 0.06, 0, 0],
      taverne: [0.04, 0, 0, 0.12],
      mystere: [0.25, 0.2, 0.12, 0],
    }[mood] || [0, 0, 0, 0];
    const [w, d, te, h] = levels;
    this.wind.gain.setTargetAtTime(w, t, 1.5);
    this.drone.gain.setTargetAtTime(d, t, 2);
    this.tension.gain.setTargetAtTime(te, t, 1);
    this.hearth.gain.setTargetAtTime(h, t, 2);
  }

  setDucked(on) {
    if (!this.ctx) return;
    this.duck.gain.setTargetAtTime(on ? 0.3 : 1, this.ctx.currentTime, 0.4);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  // Effets sonores courts
  sfx(kind) {
    if (!this.ctx) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const tone = (f, start, dur, type = 'sine', gain = 0.25) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t + start);
      g.gain.exponentialRampToValueAtTime(gain, t + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + start + dur);
      o.connect(g).connect(this.master);
      o.start(t + start);
      o.stop(t + start + dur + 0.05);
    };
    if (kind === 'gong') {
      [[196, 3], [293.7 * 1.01, 2.4], [415, 1.8], [587 * 1.02, 1.2]].forEach(([f, d], i) => tone(f, 0, d, 'sine', 0.22 / (i + 1)));
    } else if (kind === 'succes') {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.9, 'triangle', 0.16));
    } else if (kind === 'echec') {
      tone(98, 0, 1.4, 'sawtooth', 0.18);
      tone(92, 0.05, 1.4, 'sawtooth', 0.14);
    } else if (kind === 'tic') {
      tone(880, 0, 0.12, 'square', 0.08);
    } else if (kind === 'go') {
      tone(1320, 0, 0.35, 'square', 0.1);
    } else if (kind === 'butin') {
      [1568, 2093, 2637].forEach((f, i) => tone(f, i * 0.07, 0.5, 'sine', 0.1));
    }
  }
}
