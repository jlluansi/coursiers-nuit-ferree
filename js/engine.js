// Moteur d'histoire : décide quand raconter quoi, selon la course.

import { angleDiff, bearing, distance, describeRelative, spokenDistance } from './geo.js';
import { ITEMS } from './quest.js';

const MAX_HEARTS = 3;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Distribue les éléments d'une liste sans répétition, puis recommence.
class Deck {
  constructor(items) { this.items = items; this.pile = []; }
  draw() {
    if (!this.pile.length) this.pile = shuffle(this.items);
    return this.pile.pop();
  }
}

export class Engine {
  constructor({ tracker, streets, voice, ambience, quest, hero, targetKm, onChange }) {
    Object.assign(this, { tracker, streets, voice, ambience, quest, hero, onChange });
    this.target = targetKm * 1000;
    this.state = {
      phase: 'taverne',       // taverne, aller, retour, fin
      hearts: MAX_HEARTS,
      gold: hero.gold,
      items: [...hero.items],
      newItems: [],
      goldStart: hero.gold,
      xp: 0,
      flags: new Set(),
      wounded: false,
      log: [],
      status: 'À la taverne',
      outcome: null,
    };
    this.busy = false;
    this.nextEventAt = 75;
    this.lastHintAt = 0;
    this.lastTruceAt = -999;
    this.truceSpoken = false;
    this.cycle = 0;
    this.decks = {
      choice: { aller: new Deck(quest.choices.outbound), retour: new Deck(quest.choices.return) },
      trial: { aller: new Deck(quest.trials.outbound), retour: new Deck(quest.trials.return) },
      flavor: { aller: new Deck(quest.flavor.outbound), retour: new Deck(quest.flavor.return) },
      truce: new Deck(quest.truce),
      hint: new Deck(quest.homeHints),
    };
  }

  // ---------- Outils ----------

  fill(text) {
    const t = this.tracker;
    const rel = t.heading == null ? 'tout près' : describeRelative(angleDiff(t.heading, t.bearingToStart()));
    return text
      .replaceAll('{nom}', this.hero.name)
      .replaceAll('{retour}', rel)
      .replaceAll('{distanceRetour}', spokenDistance(t.distanceToStart()));
  }

  async say(lines) {
    if (typeof lines === 'string') lines = [{ who: 'narrateur', text: lines }];
    return this.voice.say(lines.map(l => ({ ...l, text: this.fill(l.text) })));
  }

  log(text, kind = 'recit') {
    this.state.log.unshift({ text: this.fill(text), kind, km: this.tracker.distance / 1000 });
    this.emit();
  }

  status(text) { this.state.status = text; this.emit(); }

  emit() { if (this.onChange) this.onChange(this.state); }

  has(item) { return this.state.items.includes(item); }

  // ---------- Déroulé ----------

  async begin() {
    this.busy = true;
    this.ambience.setMood('taverne');
    this.status('Au Fanal Boiteux');
    await this.say(this.quest.intro);
    if (this.state.phase === 'fin') return;
    this.ambience.setMood('route');
    this.state.phase = 'aller';
    this.status('En route vers le Relais des Saules');
    await this.say(this.quest.departure);
    this.log('Tu quittes Lanterneuve avec le pli scellé.');
    this.nextEventAt = this.tracker.activeTime + 60;
    this.busy = false;
  }

  // Appelé chaque seconde par le suivi GPS.
  tick() {
    const t = this.tracker;
    if (!t.simulate) this.streets.ensureAround(t.pos);
    if (this.state.phase === 'fin' || this.state.phase === 'taverne') return;
    this.#handleTruce();
    if (this.busy) return;

    const s = this.state;
    if (s.phase === 'aller' && t.distance >= this.target * 0.5) return this.#run(() => this.#midpoint());
    if (s.phase === 'retour') {
      const home = t.distanceToStart();
      if (t.distance >= this.target * 0.85 && home < 200) return this.#run(() => this.finish(s.wounded ? 'wounded' : 'success'));
      if (t.distance >= this.target * 1.4) return this.#run(() => this.finish('bivouac'));
      if (t.activeTime - this.lastHintAt > 150 && home > 300 && t.heading != null) {
        this.lastHintAt = t.activeTime;
        return this.#run(() => this.say([{ who: 'cliquet', text: this.decks.hint.draw() }]));
      }
    }
    if (t.stopped || t.activeTime < this.nextEventAt) return;

    const pattern = s.wounded ? ['choice', 'flavor'] : ['choice', 'flavor', 'trial'];
    const kind = pattern[this.cycle % pattern.length];
    this.cycle += 1;
    const phase = s.phase;
    if (kind === 'choice') return this.#run(() => this.#choice(this.decks.choice[phase].draw()));
    if (kind === 'trial') return this.#run(() => this.#trial(this.decks.trial[phase].draw()));
    return this.#run(() => this.say(this.decks.flavor[phase].draw()));
  }

  async #run(fn) {
    this.busy = true;
    try { await fn(); } catch (e) { console.error(e); }
    this.busy = false;
    this.nextEventAt = this.tracker.activeTime + 130 + Math.random() * 90;
    if (this.state.phase !== 'fin') this.status(this.state.phase === 'aller' ? 'En route vers le Relais des Saules' : 'Retour vers Lanterneuve');
  }

  #handleTruce() {
    const t = this.tracker;
    if (!t.stopped) {
      if (this.truceSpoken) { this.truceSpoken = false; if (!this.busy) this.ambience.setMood('route'); }
      return;
    }
    if (this.busy || this.truceSpoken || t.slowFor < 10 || t.elapsed - this.lastTruceAt < 120) return;
    this.truceSpoken = true;
    this.lastTruceAt = t.elapsed;
    this.ambience.setMood('treve');
    this.status('Trêve');
    this.#run(() => this.say(this.decks.truce.draw()));
  }

  async #midpoint() {
    this.ambience.setMood('mystere');
    this.status('Le Relais des Saules');
    this.ambience.sfx('gong');
    await this.say(this.quest.midpoint);
    this.state.flags.add('relais');
    this.state.phase = 'retour';
    this.log('Le Relais des Saules est abandonné. Le Concile cherche le porteur du pli.', 'lore');
    this.ambience.setMood('route');
    this.lastHintAt = this.tracker.activeTime;
    await this.say([{ who: 'cliquet', text: this.quest.returnStart[0].text }]);
  }

  // ---------- Choix aux carrefours ----------

  async #choice(scene) {
    const t = this.tracker;
    this.status('Un carrefour approche…');
    // On attend un carrefour repéré sur la carte (au plus 75 secondes)
    let junction = null;
    if (!t.simulate) {
      const until = t.activeTime + 75;
      while (t.activeTime < until && this.state.phase !== 'fin') {
        junction = this.streets.junctionAhead(t.pos, t.heading, { min: 35, max: 110 });
        if (junction) break;
        await sleep(1000);
      }
    }
    const opts = scene.options;
    let mapping; // dir -> option (ou null = passer son chemin)
    if (junction) {
      mapping = this.#assign(junction.branches, scene);
      this.streets.markUsed(junction);
    } else {
      mapping = new Map([['gauche', opts[0]], ['droite', opts[1]], ['tout droit', null]]);
      if (scene.home) this.#homeFallback(mapping, scene);
    }

    this.ambience.sfx('gong');
    const parts = [];
    for (const dir of ['gauche', 'droite', 'tout droit']) {
      if (!mapping.has(dir)) continue;
      const o = mapping.get(dir);
      const what = o ? o.label : 'tu passes ton chemin';
      parts.push(dir === 'tout droit' ? `Tout droit : ${what}.` : `À ${dir} : ${what}.`);
    }
    const lead = junction ? 'Un carrefour, juste devant toi.' : this.quest.fallbackChoiceIntro;
    await this.say([...scene.setup, { who: 'narrateur', text: `${lead} ${parts.join(' ')}` }]);
    this.status('Choisis ta route : ' + [...mapping.keys()].join(', '));

    const dir = junction ? await this.#detectAtJunction(junction) : await this.#detectTurn();
    const picked = mapping.get(dir) ?? null;
    if (!picked) {
      await this.say('Tu passes ton chemin.');
      this.log('Tu as passé ton chemin.');
      return;
    }
    this.log(`Choix : ${picked.label}.`, 'choix');
    await this.say(picked.outcome);
    await this.#apply(picked.effects);
  }

  // Associe les options de la scène aux directions disponibles.
  #assign(branches, scene) {
    const map = new Map();
    const opts = scene.options;
    if (scene.home) {
      const homeB = this.tracker.bearingToStart();
      const sorted = [...branches].sort((a, b) =>
        Math.abs(angleDiff(a.bearing, homeB)) - Math.abs(angleDiff(b.bearing, homeB)));
      map.set(sorted[0].dir, opts[0]);
      map.set(sorted[1].dir, opts[1]);
      if (sorted[2]) map.set(sorted[2].dir, null);
    } else {
      const dirs = shuffle(branches.map(b => b.dir));
      // On préfère proposer gauche et droite, et laisser tout droit neutre
      dirs.sort((a, b) => (a === 'tout droit') - (b === 'tout droit'));
      map.set(dirs[0], opts[0]);
      map.set(dirs[1], opts[1]);
      if (dirs[2]) map.set(dirs[2], null);
    }
    return map;
  }

  // Sans carte : la direction de Lanterneuve décide quel côté ramène à la maison.
  #homeFallback(mapping, scene) {
    const t = this.tracker;
    if (t.heading == null) return;
    const rel = angleDiff(t.heading, t.bearingToStart());
    if (Math.abs(rel) < 45) { // la ville est devant : tout droit ramène
      mapping.set('tout droit', scene.options[0]);
      mapping.set('gauche', scene.options[1]);
      mapping.delete('droite');
    } else if (rel < 0) {
      mapping.set('gauche', scene.options[0]);
      mapping.set('droite', scene.options[1]);
    } else {
      mapping.set('droite', scene.options[0]);
      mapping.set('gauche', scene.options[1]);
    }
  }

  // Avec carte : on regarde par quelle branche le coureur quitte le carrefour.
  async #detectAtJunction(j) {
    const t = this.tracker;
    const startDist = t.distance;
    const until = t.activeTime + 240;
    let closest = Infinity;
    while (this.state.phase !== 'fin') {
      await sleep(1000);
      const d = distance(t.pos, j);
      closest = Math.min(closest, d);
      if (closest < 30 && d > 32 && d > closest + 15) {
        const b = bearing(j, t.pos);
        let best = null;
        for (const br of j.branches) {
          const diff = Math.abs(angleDiff(br.bearing, b));
          if (!best || diff < best.diff) best = { dir: br.dir, diff };
        }
        if (best && best.diff < 60) return best.dir;
        return 'tout droit';
      }
      // Le coureur a tourné avant le carrefour : on se fie à son cap
      if (closest >= 30 && d > 150) return this.#dirFromHeading(j.approach);
      if (t.activeTime > until || t.distance - startDist > 600) return 'tout droit';
    }
    return 'tout droit';
  }

  // Sans carte : on attend un virage franc et maintenu.
  async #detectTurn() {
    const t = this.tracker;
    const h0 = t.heading ?? 0;
    const startDist = t.distance;
    const until = t.activeTime + 240;
    let held = 0, side = 0;
    while (this.state.phase !== 'fin') {
      await sleep(1000);
      if (t.heading == null || t.stopped) continue;
      const delta = angleDiff(h0, t.heading);
      const s = Math.abs(delta) > 55 ? Math.sign(delta) : 0;
      if (s !== 0 && s === side) held += 1; else { held = s !== 0 ? 1 : 0; side = s; }
      if (held >= 5) return side > 0 ? 'droite' : 'gauche';
      if (t.activeTime > until || t.distance - startDist > 450) return 'tout droit';
    }
    return 'tout droit';
  }

  #dirFromHeading(h0) {
    const h = this.tracker.heading;
    if (h == null) return 'tout droit';
    const delta = angleDiff(h0, h);
    if (Math.abs(delta) <= 40) return 'tout droit';
    return delta > 0 ? 'droite' : 'gauche';
  }

  // ---------- Épreuves ----------

  async #trial(trial) {
    const t = this.tracker;
    const s = this.state;
    this.ambience.setMood('tension');
    this.status('Épreuve !');
    await this.say(trial.intro);
    if (s.phase === 'fin') return;

    let duration = trial.duration;
    if (trial.kind === 'fuite' && this.has('bottes de coursier')) duration -= 5;
    const need = Math.round(duration * (trial.kind === 'fondu' ? 0.75 : 0.7));
    const windowMax = duration + (trial.kind === 'velours' ? 20 : 12);
    const avg = t.avgSpeed;
    const slowLimit = avg * (this.has('cape de suie') ? 0.8 : 0.7);
    const label = { fuite: 'Fuite : sprinte !', fondu: 'Fondu : ralentis, marche…', velours: 'Pas de velours : allure régulière' }[trial.kind];

    for (const n of ['Trois.', 'Deux.', 'Un.']) {
      this.ambience.sfx('tic');
      await this.voice.say([{ who: 'systeme', text: n }]);
    }
    this.ambience.sfx('go');
    this.status(label);
    this.voice.say([{ who: 'systeme', text: trial.kind === 'fuite' ? 'Cours !' : trial.kind === 'fondu' ? 'Ralentis.' : 'Tiens le rythme.' }]);

    let ok = 0, clock = 0, warned = false, halfSaid = false;
    while (clock < windowMax && ok < need && s.phase !== 'fin') {
      await sleep(1000);
      // Pendant une fuite, un arrêt (feu rouge) met l'épreuve en pause
      if (trial.kind !== 'fondu' && t.stopped) continue;
      clock += 1;
      const v = t.speed;
      const good = trial.kind === 'fuite' ? v >= Math.max(avg * 1.15, 2.2)
        : trial.kind === 'fondu' ? v <= slowLimit
        : (!t.stopped && Math.abs(v - avg) <= avg * 0.17);
      if (good) ok += 1;
      this.state.trialProgress = Math.min(1, ok / need);
      this.emit();
      if (!halfSaid && clock >= Math.floor(duration / 2) && trial.kind !== 'velours') {
        halfSaid = true;
        const onTrack = ok >= clock * 0.6;
        const cue = onTrack ? 'Continue comme ça !'
          : trial.kind === 'fuite' ? 'Plus vite !' : 'Plus lentement !';
        this.voice.say([{ who: 'systeme', text: cue }]);
      }
      if (!warned && trial.kind === 'velours' && clock > 20 && ok < clock * 0.5) {
        warned = true;
        this.voice.say([{ who: 'systeme', text: v > avg ? 'Moins vite, garde ton allure.' : 'Un peu plus vite, garde ton allure.' }]);
      }
    }
    this.state.trialProgress = null;
    const success = ok >= need;
    this.ambience.setMood('route');
    this.ambience.sfx(success ? 'succes' : 'echec');
    if (success) {
      await this.say(trial.success);
      this.log(`Épreuve réussie.`, 'succes');
      await this.#apply(trial.reward);
    } else {
      await this.say(trial.fail);
      this.log(`Épreuve ratée.`, 'echec');
      await this.#apply(trial.penalty);
    }
  }

  // ---------- Effets ----------

  async #apply(fx = {}) {
    const s = this.state;
    if (fx.xp) s.xp += fx.xp;
    if (fx.gold) {
      s.gold = Math.max(0, s.gold + fx.gold);
      if (fx.gold > 0) { this.ambience.sfx('butin'); this.log(`+${fx.gold} pièces d'or`, 'butin'); }
    }
    if (fx.item) {
      s.items.push(fx.item);
      s.newItems.push(fx.item);
      this.ambience.sfx('butin');
      const info = ITEMS[fx.item];
      this.log(`Objet trouvé : ${fx.item}${info ? ' (' + info.rarete + ')' : ''}`, 'butin');
    }
    if (fx.flag) s.flags.add(fx.flag);
    if (fx.hearts) {
      s.hearts = Math.max(0, Math.min(MAX_HEARTS, s.hearts + fx.hearts));
      if (fx.hearts < 0) this.log(`Tu perds un cœur (${s.hearts} restant${s.hearts > 1 ? 's' : ''}).`, 'echec');
      else this.log('Tu regagnes un cœur.', 'succes');
      if (s.hearts === 0) await this.#zeroHearts();
    }
    this.emit();
  }

  async #zeroHearts() {
    const s = this.state;
    const i = s.items.indexOf('fiole de braise');
    if (i >= 0) {
      s.items.splice(i, 1);
      s.hearts = 1;
      this.log('Tu bois la fiole de braise : un cœur retrouvé.', 'succes');
      await this.say('Tes forces t\'abandonnent… Tu portes la fiole de braise à tes lèvres. Un feu doux coule dans tes veines. Tu te relèves.');
      return;
    }
    s.wounded = true;
    this.log('Tu es blessé. Il faut rentrer.', 'echec');
    await this.say([
      { who: 'narrateur', text: 'Tu tombes à genoux. Le monde tangue. Tu es blessé, {nom}.' },
      { who: 'cliquet', text: 'Relève-toi, relève-toi ! On rentre. Doucement. Je te guide.' },
    ]);
    if (s.phase === 'aller') {
      s.phase = 'retour';
      this.status('Retour difficile vers Lanterneuve');
    }
  }

  // ---------- Fin de sortie ----------

  async finish(kind) {
    const s = this.state;
    if (s.phase === 'fin') return;
    s.phase = 'fin';
    s.outcome = kind;
    this.busy = true;
    this.voice.stop();
    this.ambience.setMood('taverne');
    this.status(kind === 'bivouac' ? 'Bivouac' : 'De retour au Fanal Boiteux');
    const km = this.tracker.distance / 1000;
    s.xp += Math.round(km * 10);
    if (kind === 'wounded') {
      // Le butin de la sortie est perdu, ainsi que 25 % de l'or d'avant
      s.items = s.items.filter(it => !s.newItems.includes(it));
      s.gold = Math.floor(s.goldStart * 0.75);
    }
    this.emit();
    const lines = this.quest.ending[kind] || this.quest.ending.success;
    await this.say(lines);
    this.ambience.setMood('silence');
    this.emit();
  }
}
