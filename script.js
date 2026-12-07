/* SNIPER ARENA - game logic. Sections: data, save, UI helpers, game flow, shooting, loop, events. */
'use strict';

/* ---------- DATA ---------- */
const WEAPONS = [
  { name: 'Viper-9',     cost: 0,   accuracy: 70, stability: 60, reload: 70, zoom: 60 },
  { name: 'Falcon X',    cost: 150, accuracy: 80, stability: 75, reload: 55, zoom: 75 },
  { name: 'Reaper MK2',  cost: 400, accuracy: 90, stability: 85, reload: 45, zoom: 85 },
  { name: 'Phantom Zero',cost: 800, accuracy: 98, stability: 92, reload: 80, zoom: 95 }
];
const MODES = {
  classic: { label: 'Classic Shooting', time: 60, mag: 5, reserve: 5 },
  moving:  { label: 'Moving Target',    time: 45, mag: 5, reserve: 10 },
  attack:  { label: 'Time Attack',      time: 30, mag: 6, reserve: Infinity }
};
const RANKS = [[0, 'Recruit'], [40, 'Marksman'], [80, 'Sharpshooter'], [130, 'Sniper Elite'], [200, 'Legend']];
const ACHIEVEMENTS = [
  { id: 'first',   name: 'First Blood',   desc: 'Hit a target.',                   test: r => r.hits >= 1 },
  { id: 'bull',    name: 'Dead Center',   desc: 'Land a bullseye.',                test: r => r.bullseyes >= 1 },
  { id: 'score80', name: 'High Roller',   desc: 'Score 80 or more in one match.',  test: r => r.score >= 80 },
  { id: 'score200',name: 'Arena Legend',  desc: 'Score 200 or more in one match.', test: r => r.score >= 200 },
  { id: 'acc90',   name: 'Deadeye',       desc: '90%+ accuracy with 8+ shots.',    test: r => r.shots >= 8 && r.accuracy >= 90 },
  { id: 'combo5',  name: 'On Fire',       desc: 'Chain 5 hits in a row.',          test: r => r.bestCombo >= 5 },
  { id: 'arsenal', name: 'Arsenal',       desc: 'Own 3 rifles.',                   test: (r, s) => s.owned.length >= 3 },
  { id: 'lvl5',    name: 'Veteran',       desc: 'Reach level 5.',                  test: (r, s) => levelFromXp(s.xp) >= 5 }
];

/* ---------- SAVE / LOAD (localStorage) ---------- */
const STORAGE_KEY = 'sniperArenaSave';
let save = loadSave();

function loadSave() {
  const fresh = { best: 0, coins: 0, weapon: 0, owned: [0], xp: 0, achievements: [] };
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return data ? Object.assign(fresh, data) : fresh;
  } catch (e) { return fresh; }
}
function writeSave() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(save)); } catch (e) { /* storage blocked: game still works */ }
}

/* ---------- HELPERS ---------- */
const $ = id => document.getElementById(id);
const range = $('range'), targetEl = $('target'), crosshair = $('crosshair');

function levelFromXp(xp) { return Math.floor(Math.sqrt(xp / 60)) + 1; }
function rankFromScore(score) {
  let rank = RANKS[0][1];
  RANKS.forEach(r => { if (score >= r[0]) rank = r[1]; });
  return rank;
}
function toast(message) {
  const t = $('toast');
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 2200);
}
function setStatus(text) { $('status').textContent = text; }

/* Switch visible screen and refresh its content. */
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $('screen-' + name).classList.add('active');
  if (name === 'home') renderHome();
  if (name === 'weapons') renderWeapons();
  if (name === 'achievements') renderAchievements();
}

/* ---------- MENUS ---------- */
function renderHome() {
  const level = levelFromXp(save.xp);
  const start = 60 * (level - 1) ** 2, end = 60 * level ** 2;
  $('home-best').textContent = save.best;
  $('home-coins').textContent = save.coins;
  $('home-level').textContent = level;
  $('home-rank').textContent = rankFromScore(save.best);
  $('home-xp').style.width = ((save.xp - start) / (end - start) * 100) + '%';
}

function statRow(label, value) {
  return '<div class="stat-row"><span>' + label + '</span><div><i style="width:' + value + '%"></i></div></div>';
}

/* Build weapon cards. Static data only, so innerHTML is safe here. */
function renderWeapons() {
  $('weapon-coins').textContent = save.coins;
  const list = $('weapon-list');
  list.innerHTML = '';
  WEAPONS.forEach((w, index) => {
    const owned = save.owned.includes(index);
    const card = document.createElement('button');
    card.className = 'card' + (save.weapon === index ? ' selected' : '') + (owned ? '' : ' locked');
    card.dataset.weapon = index;
    card.innerHTML = '<h3>' + w.name + '</h3><div class="rifle"></div>' +
      statRow('Accuracy', w.accuracy) + statRow('Stability', w.stability) +
      statRow('Reload', w.reload) + statRow('Zoom', w.zoom) +
      '<span class="tag">' + (save.weapon === index ? 'EQUIPPED' : owned ? 'Tap to equip' : 'Unlock: ' + w.cost + ' coins') + '</span>';
    list.appendChild(card);
  });
}

function chooseWeapon(index) {
  const w = WEAPONS[index];
  if (!save.owned.includes(index)) {
    if (save.coins < w.cost) { toast('Need ' + (w.cost - save.coins) + ' more coins'); return; }
    save.coins -= w.cost;
    save.owned.push(index);
    toast(w.name + ' unlocked!');
  }
  save.weapon = index;
  writeSave();
  renderWeapons();
}

function renderAchievements() {
  const list = $('achievement-list');
  list.innerHTML = '';
  ACHIEVEMENTS.forEach(a => {
    const done = save.achievements.includes(a.id);
    const card = document.createElement('div');
    card.className = 'card' + (done ? ' done' : '');
    const title = document.createElement('h3'); title.textContent = a.name;
    const text = document.createElement('p'); text.textContent = a.desc;
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = done ? 'Unlocked' : 'Locked';
    card.append(title, text, tag);
    list.appendChild(card);
  });
}

/* ---------- GAME STATE ---------- */
let game = null;      // current match
let pointer = { x: 0, y: 0 };  // raw aim position inside the range
let lastMode = 'classic';
let lastFrame = 0;

function startGame(modeKey) {
  lastMode = modeKey;
  const mode = MODES[modeKey];
  game = {
    modeKey, mode, running: true, paused: false, over: false,
    score: 0, shots: 0, hits: 0, bullseyes: 0, combo: 0, bestCombo: 0,
    time: mode.time, mag: mode.mag, reserve: mode.reserve,
    reloading: false, reloadLeft: 0, reloadTotal: 1,
    target: { x: 0, y: 0, r: 60, dir: 1, speed: 160 }, clock: 0
  };
  showScreen('game');
  $('pause-overlay').classList.add('hidden');
  range.querySelectorAll('.impact,.popup').forEach(n => n.remove());
  pointer = { x: range.clientWidth / 2, y: range.clientHeight / 2 };
  setupTarget();
  updateHud();
  setStatus('Fire at will!');
  lastFrame = performance.now();
  requestAnimationFrame(loop);
}

/* Size the target from the weapon zoom and place it. */
function setupTarget() {
  const t = game.target, w = range.clientWidth, h = range.clientHeight;
  const zoomScale = 0.7 + WEAPONS[save.weapon].zoom / 200;
  t.r = Math.max(34, Math.min(w * 0.22, h * 0.3) * zoomScale * (game.modeKey === 'attack' ? 0.8 : 1));
  t.x = w / 2;
  t.y = h * 0.42;
  t.dir = Math.random() < 0.5 ? -1 : 1;
  t.speed = 150;
  const colors = ['#ff3d1f', '#ff8a1f', '#f2f2f2', '#f2f2f2', '#222', '#222', '#f2f2f2', '#f2f2f2', '#222', '#222'];
  const stops = colors.map((c, i) => c + ' ' + (i * 10) + '% ' + ((i + 1) * 10 - 0.8) + '%, #000 ' + ((i + 1) * 10 - 0.8) + '% ' + ((i + 1) * 10) + '%');
  targetEl.style.background = 'radial-gradient(circle closest-side, ' + stops.join(', ') + ')';
  targetEl.style.width = targetEl.style.height = (t.r * 2) + 'px';
  placeTarget();
}
function placeTarget() {
  const t = game.target;
  targetEl.style.left = (t.x - t.r) + 'px';
  targetEl.style.top = (t.y - t.r) + 'px';
}
/* Move target to a random spot inside the range (Time Attack and bounces). */
function randomTargetPosition(keepX) {
  const t = game.target, w = range.clientWidth, h = range.clientHeight;
  if (!keepX) t.x = t.r + 10 + Math.random() * (w - 2 * t.r - 20);
  t.y = t.r + 10 + Math.random() * (h * 0.62 - 2 * t.r);
  if (t.y < t.r + 10) t.y = t.r + 10;
  placeTarget();
}

function updateHud() {
  $('hud-score').textContent = game.score;
  $('hud-time').textContent = Math.ceil(game.time);
  $('hud-ammo').textContent = game.mag + '/' + (game.reserve === Infinity ? '\u221E' : game.reserve);
  $('hud-combo').textContent = 'x' + game.combo;
}

/* ---------- SHOOTING ---------- */
/* Fire at the crosshair position. Returns nothing; updates score and effects. */
function shoot() {
  if (!game || !game.running || game.paused || game.over) return;
  if (game.reloading) { setStatus('Reloading...'); return; }
  if (game.mag <= 0) { setStatus('Empty! Press R to reload'); return; }

  const weapon = WEAPONS[save.weapon];
  game.mag--; game.shots++;

  // Accuracy decides random spread around the crosshair (pixels).
  const spread = (100 - weapon.accuracy) / 100 * 40;
  const angle = Math.random() * Math.PI * 2, push = Math.random() * spread;
  const shotX = aim().x + Math.cos(angle) * push;
  const shotY = aim().y + Math.sin(angle) * push;

  // Distance from shot to target center decides the ring (1 = bullseye).
  const t = game.target;
  const distance = Math.hypot(shotX - t.x, shotY - t.y);
  const ring = Math.ceil(distance / (t.r / 10));
  const hit = distance <= t.r;

  range.classList.remove('flash'); void range.offsetWidth; range.classList.add('flash');
  crosshair.classList.remove('recoil'); void crosshair.offsetWidth; crosshair.classList.add('recoil');

  if (hit) {
    let points = 11 - Math.max(ring, 1);
    if (ring === 1) { game.bullseyes++; }
    game.combo++; game.bestCombo = Math.max(game.bestCombo, game.combo);
    if (game.modeKey === 'attack' && game.combo > 1) points += Math.min(game.combo - 1, 5);   // combo bonus
    if (game.modeKey === 'moving' && ring <= 2) points += 5;                                  // accuracy bonus
    game.score += points; game.hits++;
    spawnImpact(shotX, shotY, false);
    spawnPopup(shotX, shotY, '+' + points, ring === 1 ? 'gold' : '');
    setStatus(ring === 1 ? 'BULLSEYE!' : ring <= 3 ? 'Great hit!' : 'Hit');
    targetEl.classList.remove('pop'); void targetEl.offsetWidth; targetEl.classList.add('pop');
    if (game.modeKey === 'attack') randomTargetPosition(false);
  } else {
    game.combo = 0;
    spawnImpact(shotX, shotY, true);
    spawnPopup(shotX, shotY, 'MISS', 'miss');
    setStatus('Miss');
  }
  updateHud();
  if (game.mag === 0 && game.reserve === 0) setTimeout(() => endGame(), 700);   // out of bullets
}

function spawnImpact(x, y, isMiss) {
  const mark = document.createElement('div');
  mark.className = 'impact' + (isMiss ? ' miss' : '');
  mark.style.left = x + 'px'; mark.style.top = y + 'px';
  mark.addEventListener('animationend', () => mark.remove());
  range.appendChild(mark);
}
function spawnPopup(x, y, text, extraClass) {
  const pop = document.createElement('div');
  pop.className = 'popup ' + extraClass;
  pop.textContent = text;
  pop.style.left = x + 'px'; pop.style.top = (y - 20) + 'px';
  pop.addEventListener('animationend', () => pop.remove());
  range.appendChild(pop);
}

function startReload() {
  if (!game || !game.running || game.paused || game.over || game.reloading) return;
  if (game.mag >= game.mode.mag || game.reserve <= 0) return;
  game.reloading = true;
  game.reloadTotal = game.reloadLeft = 2400 - WEAPONS[save.weapon].reload * 20;   // ms
  $('reload-bar').classList.add('on');
  setStatus('Reloading...');
}
function finishReload() {
  const needed = game.mode.mag - game.mag;
  const taken = Math.min(needed, game.reserve);
  game.mag += taken;
  if (game.reserve !== Infinity) game.reserve -= taken;
  game.reloading = false;
  $('reload-bar').classList.remove('on');
  setStatus('Ready');
  updateHud();
}

function setPaused(value) {
  if (!game || !game.running || game.over) return;
  game.paused = value;
  $('pause-overlay').classList.toggle('hidden', !value);
  if (!value) { lastFrame = performance.now(); requestAnimationFrame(loop); }
}

/* ---------- MAIN LOOP ---------- */
/* Current crosshair position = pointer + weapon sway (low stability sways more). */
function aim() {
  const amp = game ? (100 - WEAPONS[save.weapon].stability) / 100 * 16 : 0;
  const t = game ? game.clock / 1000 : 0;
  return { x: pointer.x + Math.sin(t * 2.1) * amp, y: pointer.y + Math.cos(t * 2.7) * amp };
}

function loop(now) {
  if (!game || !game.running || game.paused || game.over) return;
  const dt = Math.min(now - lastFrame, 50);
  lastFrame = now;
  game.clock += dt;
  game.time -= dt / 1000;

  if (game.reloading) {
    game.reloadLeft -= dt;
    $('reload-bar').firstElementChild.style.width = (100 - game.reloadLeft / game.reloadTotal * 100) + '%';
    if (game.reloadLeft <= 0) finishReload();
  }
  if (game.modeKey === 'moving') moveTarget(dt);

  const p = aim();
  crosshair.style.left = p.x + 'px'; crosshair.style.top = p.y + 'px';
  $('hud-time').textContent = Math.max(0, Math.ceil(game.time));
  if (game.time <= 0) { endGame(); return; }
  requestAnimationFrame(loop);
}

/* Slide target left/right; pick a new height at each edge. */
function moveTarget(dt) {
  const t = game.target, w = range.clientWidth;
  t.x += t.dir * t.speed * dt / 1000;
  if (t.x < t.r + 5) { t.x = t.r + 5; t.dir = 1; t.speed += 20; randomTargetPosition(true); }
  if (t.x > w - t.r - 5) { t.x = w - t.r - 5; t.dir = -1; t.speed += 20; randomTargetPosition(true); }
  placeTarget();
}

/* ---------- RESULTS ---------- */
function endGame() {
  if (!game || game.over) return;
  game.over = true; game.running = false;
  $('reload-bar').classList.remove('on');

  const accuracy = game.shots ? Math.round(game.hits / game.shots * 100) : 0;
  const coins = Math.floor(game.score / 5) + game.hits;
  const oldLevel = levelFromXp(save.xp);
  const notes = [];

  if (game.score > save.best) { save.best = game.score; notes.push('New best score!'); }
  save.coins += coins;
  save.xp += game.score + game.hits * 5;
  if (levelFromXp(save.xp) > oldLevel) notes.push('Level up! You are level ' + levelFromXp(save.xp) + '.');

  const summary = { score: game.score, shots: game.shots, hits: game.hits, bullseyes: game.bullseyes, accuracy, bestCombo: game.bestCombo };
  ACHIEVEMENTS.forEach(a => {
    if (!save.achievements.includes(a.id) && a.test(summary, save)) {
      save.achievements.push(a.id);
      notes.push('Achievement: ' + a.name);
    }
  });
  writeSave();

  $('res-score').textContent = game.score;
  $('res-shots').textContent = game.shots;
  $('res-hits').textContent = game.hits;
  $('res-misses').textContent = game.shots - game.hits;
  $('res-acc').textContent = accuracy + '%';
  $('res-coins').textContent = '+' + coins;
  $('res-rank').textContent = rankFromScore(game.score);
  $('res-note').textContent = notes.join('  |  ');
  showScreen('results');
}

/* ---------- EVENTS (each registered once) ---------- */
function relativePoint(event) {
  const box = range.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

// Aiming: pointermove covers mouse and touch drag.
range.addEventListener('pointermove', e => { pointer = relativePoint(e); });
// Shooting: click or tap.
range.addEventListener('pointerdown', e => {
  if (e.target.closest('.overlay')) return;
  pointer = relativePoint(e);
  shoot();
});
range.addEventListener('contextmenu', e => e.preventDefault());

// One delegated click handler for all menu buttons.
document.addEventListener('click', e => {
  const goto = e.target.closest('[data-goto]');
  const modeCard = e.target.closest('[data-mode]');
  const weaponCard = e.target.closest('[data-weapon]');
  if (goto) { if (game) game.running = false; showScreen(goto.dataset.goto); }
  else if (modeCard) startGame(modeCard.dataset.mode);
  else if (weaponCard) chooseWeapon(Number(weaponCard.dataset.weapon));
});
$('btn-reload').addEventListener('click', startReload);
$('btn-pause').addEventListener('click', () => setPaused(true));
$('btn-resume').addEventListener('click', () => setPaused(false));
$('btn-quit').addEventListener('click', () => { game.running = false; showScreen('home'); });
$('btn-again').addEventListener('click', () => startGame(lastMode));

// Keyboard: R = reload, ESC = pause / resume.
document.addEventListener('keydown', e => {
  if (!game || !game.running || game.over || !$('screen-game').classList.contains('active')) return;
  if (e.key === 'r' || e.key === 'R') startReload();
  if (e.key === 'Escape') setPaused(!game.paused);
});

// Keep the target inside the range if the window is resized or rotated.
window.addEventListener('resize', () => {
  if (game && game.running) { setupTarget(); pointer = { x: range.clientWidth / 2, y: range.clientHeight / 2 }; }
});

renderHome();