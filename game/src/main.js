// Emberfall Vale — the game loop. Owns the clock (day and night), the
// camera, the win/lose states, and the wiring between player, wolves,
// world and renderer.
import { CONFIG } from './config.js';
import { createWorld, litFires } from './world.js';
import { createInput, endFrameInput } from './input.js';
import { createPlayer, updatePlayer } from './player.js';
import { updateWolves, spawnNightPack } from './enemies.js';
import { createAudio } from './audio.js';
import { drawGame, darknessAt } from './render.js';
import { applyShot } from './shots.js';

const SEED = 20261130;

export function startGame(canvas) {
  const ctx = canvas.getContext('2d');
  const game = {
    canvas,
    ctx,
    input: createInput(canvas),
    audio: createAudio(),
    world: createWorld(SEED),
    player: null,
    wolves: [],
    sparks: [],
    rainDrops: [],
    state: 'title', // title | playing | dead | won
    day: 1,
    dayProgress: 0.08,
    isNight: false,
    darkness: 0,
    raining: false,
    rainTimer: 0,
    time: 0,
    frozen: false, // screenshot scenes hold still
    camera: { x: 0, y: 0 },
    toasts: [],
    stats: { wolvesSlain: 0, gathered: 0, built: 0 },
    nightSpawned: false,
  };
  game.player = createPlayer(game.world.homeClearing.x, game.world.homeClearing.y + 40);
  // Debug handle for the maker's own screenshot and playtest tooling.
  window.__game = game;

  game.computeDarkness = () => darknessAt(game.dayProgress);

  game.toast = (text) => {
    game.toasts.push({ text, life: 4 });
    if (game.toasts.length > 3) game.toasts.shift();
  };

  game.spawnPickupSpark = (x, y) => {
    game.stats.gathered += 1;
    for (let i = 0; i < 10; i++) {
      game.sparks.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 24,
        life: 0.6,
        maxLife: 0.6,
        size: 2 + Math.random() * 3,
        color: '#ffd76a',
      });
    }
  };

  game.spawnHitSpark = (x, y) => {
    for (let i = 0; i < 12; i++) {
      game.sparks.push({
        x: x + (Math.random() - 0.5) * 30,
        y: y + (Math.random() - 0.5) * 30,
        life: 0.5,
        maxLife: 0.5,
        size: 2 + Math.random() * 3,
        color: '#ff6a4a',
      });
    }
  };

  game.screenToWorld = (sx, sy) => ({ x: sx + game.camera.x, y: sy + game.camera.y });

  game.updateCamera = () => {
    const p = game.player;
    const tx = p.x - CONFIG.canvasWidth / 2;
    const ty = p.y - CONFIG.canvasHeight / 2;
    game.camera.x = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.canvasWidth, tx));
    game.camera.y = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.canvasHeight, ty));
  };

  // --- the day clock: progress, dusk, nightfall, dawn, and the win.
  game.advanceClock = (dt) => {
    const before = game.dayProgress;
    game.dayProgress += dt / CONFIG.dayLengthSec;
    const nightStart = 1 - CONFIG.nightFraction;
    if (before < nightStart && game.dayProgress >= nightStart && !game.isNight) {
      game.isNight = true;
      game.nightSpawned = false;
      game.toast('Night falls — the shadewolves wake.');
      game.audio.nightfall();
    }
    if (game.isNight && !game.nightSpawned) {
      game.nightSpawned = true;
      spawnNightPack(game, CONFIG.wolfSpawnPerNight + game.day);
    }
    if (game.dayProgress >= 1) {
      game.dayProgress = 0;
      game.isNight = false;
      game.day += 1;
      game.wolves = [];
      game.audio.dawn();
      if (game.day > CONFIG.daysToWin) {
        game.state = 'won';
        game.toast('Five dawns survived!');
      } else {
        game.toast(`Dawn of day ${game.day} — the vale is yours again.`);
      }
      // A new day may bring rain.
      game.raining = Math.random() < CONFIG.rainChancePerDay;
      game.rainTimer = game.raining ? CONFIG.rainLengthSec : 0;
    }
    game.darkness = game.computeDarkness();
  };

  game.updateWeather = (dt) => {
    if (game.raining) {
      game.rainTimer -= dt;
      if (game.rainTimer <= 0) game.raining = false;
      if (game.rainDrops.length < 90) {
        game.rainDrops.push({ x: Math.random() * CONFIG.canvasWidth, y: Math.random() * CONFIG.canvasHeight });
      }
      for (const d of game.rainDrops) {
        d.y += 520 * dt;
        d.x -= 60 * dt;
        if (d.y > CONFIG.canvasHeight) {
          d.y = -20;
          d.x = Math.random() * (CONFIG.canvasWidth + 60);
        }
      }
    }
    // Campfires burn down; rain hurries them.
    for (const s of game.world.structures) {
      if (s.kind === 'campfire' && s.fuel > 0) {
        s.fuel -= CONFIG.campfireFuelBurnPerSec * dt * (game.raining ? 1.8 : 1);
        if (s.fuel <= 0) {
          s.fuel = 0;
          game.toast('The campfire has gone out — stoke it with wood (E).');
        }
      }
    }
  };

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.time += dt;

    if (game.state === 'title') {
      // The title idles over the vale at a gentle dawn.
      game.dayProgress = 0.12;
      game.darkness = game.computeDarkness();
      game.updateCamera();
      if (game.input.clicked || game.input.pressedKeys.has('Enter') || game.input.pressedKeys.has('Space')) {
        game.state = 'playing';
        game.toast('Gather wood, stone and berries — build before dark.');
      }
    } else if (game.state === 'playing' && !game.frozen) {
      game.advanceClock(dt);
      game.updateWeather(dt);
      const msgs = updatePlayer(game, dt);
      for (const m of msgs) game.toast(m);
      updateWolves(game, dt);
      game.updateCamera();
      if (game.player.health <= 0) game.state = 'dead';
    } else if ((game.state === 'dead' || game.state === 'won') && game.input.pressedKeys.has('KeyR')) {
      location.reload();
    }

    // Sparks and toasts fade even on a frozen scene.
    for (const s of game.sparks) s.life -= dt;
    game.sparks = game.sparks.filter((s) => s.life > 0);
    for (const t of game.toasts) t.life -= dt;
    game.toasts = game.toasts.filter((t) => t.life > 0);

    drawGame(game);
    endFrameInput(game.input);
    requestAnimationFrame(frame);
  }

  // Screenshot scenes: `?shot=1..4` stages a moment of the real game.
  const params = new URLSearchParams(location.search);
  const shot = Number(params.get('shot') || 0);
  if (shot >= 1 && shot <= 4) {
    game.state = 'playing';
    applyShot(game, shot);
  }
  game.updateCamera();
  game.darkness = game.computeDarkness();
  requestAnimationFrame(frame);
  return game;
}
