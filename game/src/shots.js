// Emberfall Vale — screenshot scenes. `?shot=1..4` stages a fixed, honest
// moment of the real game (same world seed, same rules, no fake pixels) so
// the maker's screenshots show the game at its most complete:
//   1 — midday gathering: Wren chopping a tree, berries in hand
//   2 — deep night: campfire lit, wolves circling its light
//   3 — a built camp at noon: fire, spike walls, a full pack
//   4 — a rainy dawn: a wolf lunging, Wren swinging, health low
import { CONFIG } from './config.js';
import { createWolf } from './enemies.js';

function placeAt(game, x, y) {
  game.player.x = x;
  game.player.y = y;
}

function treeNear(game, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of game.world.trees) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

function buildCamp(game, x, y) {
  game.world.structures.push(
    { kind: 'campfire', x, y, fuel: 78, flicker: 1.2 },
    { kind: 'spikes', x: x - 90, y: y + 55, hp: 40 },
    { kind: 'spikes', x: x + 95, y: y + 50, hp: 40 },
    { kind: 'torch', x: x - 60, y: y - 70, fuel: 9999 },
  );
}

export function applyShot(game, n) {
  const home = game.world.homeClearing;
  const inv = game.player.inventory;
  game.frozen = true; // the scene holds still for the camera
  if (n === 1) {
    game.day = 1;
    game.dayProgress = 0.32;
    game.isNight = false;
    game.raining = false;
    const t = treeNear(game, home.x + 40, home.y - 30);
    placeAt(game, t.x - 52, t.y + 18);
    game.player.facing = Math.atan2(t.y - game.player.y, t.x - game.player.x);
    game.player.gathering = { kind: 'tree', node: t };
    game.player.gatherTimer = 0.35;
    inv.wood = 6;
    inv.stone = 2;
    inv.berries = 5;
    game.player.health = 92;
    game.player.hunger = 74;
    game.toast('Chopped wood (+3).');
  } else if (n === 2) {
    game.day = 2;
    game.dayProgress = 0.78;
    game.isNight = true;
    game.raining = false;
    buildCamp(game, home.x, home.y);
    placeAt(game, home.x + 42, home.y + 34);
    game.player.facing = -Math.PI / 2;
    inv.wood = 9;
    inv.stone = 6;
    inv.berries = 4;
    game.player.hasTorch = true;
    game.player.health = 81;
    game.player.hunger = 58;
    game.wolves.push(createWolf(home.x - 260, home.y - 120));
    game.wolves.push(createWolf(home.x + 250, home.y - 60));
    game.wolves.push(createWolf(home.x + 190, home.y + 210));
    game.toast('Night falls — the shadewolves wake.');
  } else if (n === 3) {
    game.day = 3;
    game.dayProgress = 0.25;
    game.isNight = false;
    game.raining = false;
    buildCamp(game, home.x, home.y);
    placeAt(game, home.x + 30, home.y - 20);
    game.player.facing = Math.PI / 4;
    inv.wood = 14;
    inv.stone = 9;
    inv.berries = 8;
    game.player.hasTorch = true;
    game.player.health = 100;
    game.player.hunger = 88;
    game.stats.wolvesSlain = 3;
    game.stats.gathered = 27;
    game.stats.built = 4;
    game.toast('Campfire lit — the night just got smaller.');
  } else {
    game.day = 4;
    game.dayProgress = 0.98;
    game.isNight = true;
    game.raining = true;
    game.rainDrops = Array.from({ length: 90 }, () => ({
      x: Math.random() * CONFIG.canvasWidth,
      y: Math.random() * CONFIG.canvasHeight,
    }));
    buildCamp(game, home.x, home.y);
    const wolf = createWolf(home.x + 120, home.y - 40);
    wolf.hp = 18;
    game.wolves.push(wolf);
    game.wolves.push(createWolf(home.x - 300, home.y + 150));
    placeAt(game, home.x - 10, home.y + 10);
    game.player.facing = Math.atan2(wolf.y - game.player.y, wolf.x - game.player.x);
    game.player.swingTimer = 0.14;
    game.player.swingAngle = game.player.facing;
    game.player.health = 34;
    game.player.hunger = 41;
    game.player.cold = true;
    inv.wood = 3;
    inv.stone = 1;
    inv.berries = 2;
    game.stats.wolvesSlain = 5;
    game.stats.gathered = 41;
    game.stats.built = 4;
    game.toast('A shadewolf lunges!');
  }
  game.darkness = game.computeDarkness();
  game.updateCamera(0);
}
