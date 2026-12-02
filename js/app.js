// Point d'entrée : relie les écrans, le GPS, la voix, l'ambiance et l'histoire.

import { Tracker } from './tracker.js';
import { Streets } from './streets.js';
import { Voice, Ambience } from './audio.js';
import { Engine } from './engine.js';
import { QUEST, ITEMS } from './quest.js';

const $ = id => document.getElementById(id);
const STORE = 'coursiers.hero.v1';
const PREFS = 'coursiers.prefs.v1';

// ---------- Sauvegarde ----------

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function saveJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage indisponible */ }
}

let hero = loadJSON(STORE, null) || { name: '', xp: 0, gold: 0, items: [], runs: [] };
const prefs = loadJSON(PREFS, { voice: '', km: 5 });
const level = xp => 1 + Math.floor(xp / 250);

// ---------- Écrans ----------

function show(name) {
  for (const s of ['taverne', 'course', 'fin']) $('screen-' + s).hidden = s !== name;
  window.scrollTo(0, 0);
}

function itemChips(container, items) {
  container.textContent = '';
  if (!items.length) {
    const e = document.createElement('span');
    e.className = 'empty';
    e.textContent = 'Aucun objet pour l\'instant.';
    container.append(e);
    return;
  }
  for (const it of items) {
    const c = document.createElement('span');
    c.className = 'item ' + (ITEMS[it]?.rarete || '');
    c.textContent = it;
    if (ITEMS[it]) c.title = ITEMS[it].effet;
    container.append(c);
  }
}

function renderTaverne() {
  $('hero-name').value = hero.name;
  $('hero-level').textContent = level(hero.xp);
  $('hero-gold').textContent = hero.gold;
  $('hero-runs').textContent = hero.runs.length;
  itemChips($('hero-items'), hero.items);
  const r = document.querySelector(`input[name=km][value="${prefs.km}"]`);
  if (r) r.checked = true;
}

// ---------- Voix ----------

const voice = new Voice();
const ambience = new Ambience();

async function setupVoices() {
  const sel = $('voice-select');
  if (voice.available) await voice.loadVoices();
  const list = voice.rankedVoices();
  sel.textContent = '';
  if (!list.length) {
    const o = document.createElement('option');
    o.textContent = 'Aucune voix française trouvée';
    sel.append(o);
    $('voice-hint').textContent = 'Ajoute une voix française dans Réglages, Accessibilité, Contenu énoncé, Voix.';
    return;
  }
  for (const v of list) {
    const o = document.createElement('option');
    o.value = v.name;
    o.textContent = `${v.name} (${v.lang})`;
    sel.append(o);
  }
  if (prefs.voice && list.some(v => v.name === prefs.voice)) sel.value = prefs.voice;
  voice.choose(sel.value);
  const good = list.some(v => /premium|amélior|enhanced/i.test(v.name));
  $('voice-hint').textContent = good ? '' :
    'Astuce : pour une voix plus belle, télécharge une voix française « améliorée » dans Réglages, Accessibilité, Contenu énoncé, Voix.';
}

$('voice-select').addEventListener('change', e => {
  prefs.voice = e.target.value;
  saveJSON(PREFS, prefs);
  voice.choose(prefs.voice);
});

$('voice-test').addEventListener('click', () => {
  voice.unlock();
  voice.stop();
  voice.say([
    { who: 'narrateur', text: 'Lanterneuve. La Nuit-Ferrée recouvre la cité, comme chaque nuit depuis trois siècles.' },
    { who: 'cliquet', text: 'Clic-clic ! Et moi, je suis Cliquet !' },
  ]);
});

// ---------- Course ----------

let tracker, streets, engine, wakeLock = null;

function fmtTime(s) {
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
function fmtKm(m) { return (m / 1000).toFixed(2).replace('.', ','); }
function fmtPace(speed) {
  if (!speed || speed < 0.8) return '–';
  const spk = 1000 / speed;
  return `${Math.floor(spk / 60)}:${String(Math.round(spk % 60)).padStart(2, '0')}`;
}

async function keepAwake() {
  try {
    if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
  } catch { /* refusé ou non pris en charge */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && engine && engine.state.phase !== 'fin') keepAwake();
});

voice.onSpeaking = on => ambience.setDucked(on);
voice.onLine = (text, who) => {
  const names = { narrateur: 'Narrateur', gaude: 'Mère Gaude', cliquet: 'Cliquet', inconnu: 'Une voix', systeme: '' };
  $('subtitle-who').textContent = names[who] ?? '';
  $('subtitle-text').textContent = text;
  $('lock-status').textContent = text.length > 90 ? text.slice(0, 88) + '…' : text;
};

function renderRun(state) {
  const t = tracker;
  $('run-km').textContent = fmtKm(t.distance);
  $('lock-km').textContent = fmtKm(t.distance);
  $('run-time').textContent = fmtTime(t.elapsed);
  $('run-pace').textContent = fmtPace(t.speed);
  $('run-progress').style.width = Math.min(100, t.distance / engine.target * 100) + '%';
  if (!state) state = engine.state;
  $('run-status').textContent = t.stopped && state.status !== 'Trêve' && !engine.busy ? 'Trêve' : state.status;
  $('run-gold').textContent = state.gold;
  const hearts = $('hearts');
  hearts.textContent = '';
  for (let i = 0; i < 3; i++) {
    const h = document.createElement('span');
    h.textContent = '♥';
    if (i >= state.hearts) h.className = 'lost';
    hearts.append(h);
  }
  hearts.setAttribute('aria-label', `${state.hearts} cœurs sur 3`);
  $('trial').hidden = state.trialProgress == null;
  if (state.trialProgress != null) $('trial-fill').style.width = Math.round(state.trialProgress * 100) + '%';
  renderLog($('log'), state.log.slice(0, 6));
  if (t.simulate) {
    $('sim-info').textContent = `Cap ${Math.round(t.simHeading)}°. Les virages sont détectés après une vingtaine de mètres.`;
    $('gps-info').textContent = '';
  } else {
    const acc = t.accuracy ? `GPS ±${Math.round(t.accuracy)} m` : 'Recherche du GPS…';
    const map = streets.ready ? 'carte chargée' : streets.failures ? 'carte indisponible, virages détectés au cap' : 'chargement de la carte…';
    $('gps-info').textContent = `${acc} · ${map}`;
  }
}

function renderLog(ol, entries) {
  ol.textContent = '';
  for (const e of entries) {
    const li = document.createElement('li');
    li.className = e.kind;
    li.textContent = e.text;
    ol.append(li);
  }
}

$('start').addEventListener('click', async () => {
  const name = $('hero-name').value.trim();
  if (!name) {
    $('start-error').textContent = 'Donne d\'abord un nom à ton Coursier.';
    $('hero-name').focus();
    return;
  }
  hero.name = name;
  saveJSON(STORE, hero);
  const km = Number(document.querySelector('input[name=km]:checked').value);
  prefs.km = km;
  saveJSON(PREFS, prefs);
  $('start-error').textContent = '';

  // Le son doit être débloqué pendant ce toucher (règle de l'iPhone)
  voice.unlock();
  ambience.unlock();
  keepAwake();

  const simulate = $('simulate').checked;
  tracker = new Tracker({ simulate });
  streets = new Streets();
  $('start').disabled = true;
  $('start').textContent = simulate ? 'Préparation…' : 'Recherche du GPS…';
  try {
    await tracker.begin();
  } catch (e) {
    $('start-error').textContent = e.message;
    $('start').disabled = false;
    $('start').textContent = 'Partir';
    return;
  }
  if (!simulate) {
    // On attend un peu la carte des rues, sans bloquer trop longtemps
    await Promise.race([streets.ensureAround(tracker.pos), new Promise(r => setTimeout(r, 6000))]);
  }
  $('start').disabled = false;
  $('start').textContent = 'Partir';

  engine = new Engine({ tracker, streets, voice, ambience, quest: QUEST, hero, targetKm: km, onChange: s => renderRun(s) });
  $('run-target').textContent = km;
  $('sim-controls').hidden = !simulate;
  $('subtitle-text').textContent = '…';
  show('course');
  tracker.onUpdate(() => { engine.tick(); renderRun(); });
  engine.begin();
});

// Commandes de simulation
document.querySelectorAll('[data-speed]').forEach(b => b.addEventListener('click', () => {
  tracker.simSpeed = Number(b.dataset.speed);
  document.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', x === b));
}));
document.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', () => {
  tracker.simTurn(Number(b.dataset.turn));
}));

$('btn-repeat').addEventListener('click', () => { voice.stop(); voice.repeat(); });

$('btn-end').addEventListener('click', () => {
  $('btn-end').textContent = $('btn-end').dataset.confirm ? 'Terminer' : 'Confirmer ?';
  if (!$('btn-end').dataset.confirm) {
    $('btn-end').dataset.confirm = '1';
    setTimeout(() => { delete $('btn-end').dataset.confirm; $('btn-end').textContent = 'Terminer'; }, 3000);
    return;
  }
  delete $('btn-end').dataset.confirm;
  endRun();
});

async function endRun() {
  const s = engine.state;
  let kind = 'bivouac';
  if (s.phase === 'retour' && tracker.distanceToStart() < 300) kind = s.wounded ? 'wounded' : 'success';
  if (s.phase !== 'fin') await engine.finish(kind);
}

// Quand l'histoire se termine, on affiche le bilan.
setInterval(() => {
  if (!engine || engine.state.phase !== 'fin' || engine.saved) return;
  engine.saved = true;
  tracker.end();
  const s = engine.state;
  hero.xp += s.xp;
  hero.gold = s.gold;
  hero.items = s.items;
  hero.runs.push({
    date: new Date().toISOString(),
    km: Math.round(tracker.distance) / 1000,
    seconds: tracker.elapsed,
    quest: QUEST.id,
    outcome: s.outcome,
  });
  saveJSON(STORE, hero);
  try { wakeLock?.release(); } catch { /* déjà libéré */ }

  const titles = { success: 'De retour au Fanal Boiteux', wounded: 'Blessé, mais vivant', bivouac: 'Bivouac' };
  $('fin-title').textContent = titles[s.outcome] || 'Fin de la sortie';
  $('fin-km').textContent = fmtKm(tracker.distance);
  $('fin-time').textContent = fmtTime(tracker.elapsed);
  $('fin-xp').textContent = s.xp;
  $('fin-gold').textContent = s.gold;
  itemChips($('fin-items'), s.outcome === 'wounded' ? [] : s.newItems);
  renderLog($('fin-log'), s.log);
  $('lock').hidden = true;
  show('fin');
}, 1000);

$('btn-home').addEventListener('click', () => {
  voice.stop();
  ambience.setMood('silence');
  engine = null;
  renderTaverne();
  show('taverne');
});

// ---------- Verrou anti-touches ----------

$('btn-lock').addEventListener('click', () => { $('lock').hidden = false; });
let holdTimer = null, holdStart = 0;
function holdTick() {
  const p = Math.min(1, (Date.now() - holdStart) / 1500);
  $('lock-fill').style.width = p * 100 + '%';
  if (p >= 1) { stopHold(); $('lock').hidden = true; return; }
  holdTimer = requestAnimationFrame(holdTick);
}
function stopHold() {
  cancelAnimationFrame(holdTimer);
  holdTimer = null;
  $('lock-fill').style.width = '0';
}
$('lock-hold').addEventListener('pointerdown', e => { e.preventDefault(); holdStart = Date.now(); holdTick(); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => $('lock-hold').addEventListener(ev, stopHold));
$('lock').addEventListener('touchmove', e => e.preventDefault(), { passive: false });

// ---------- Démarrage ----------

renderTaverne();
setupVoices();

// Accès de débogage (console du navigateur)
window.coursiers = { get tracker() { return tracker; }, get engine() { return engine; } };
