// Emberfall Vale — the world. Generates the vale (trees, rocks, berry
// bushes, ponds, flowers) from a seed, tracks every node the player can
// gather from, and owns the camp the player builds.
import { CONFIG } from './config.js';
import { makeRng, clamp } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const world = {
    seed,
    trees: [],
    rocks: [],
    bushes: [],
    ponds: [],
    flowers: [],
    tufts: [],
    structures: [], // campfires, spike walls, torches the player builds
    homeClearing: { x: CONFIG.worldWidth / 2, y: CONFIG.worldHeight / 2 },
  };

  const clear = world.homeClearing;
  const farFromHome = (x, y, r) => {
    const dx = x - clear.x;
    const dy = y - clear.y;
    return Math.sqrt(dx * dx + dy * dy) > r;
  };
  const scatter = (minEdge) => {
    for (let tries = 0; tries < 40; tries++) {
      const x = rng.range(70, CONFIG.worldWidth - 70);
      const y = rng.range(70, CONFIG.worldHeight - 70);
      if (farFromHome(x, y, minEdge)) return { x, y };
    }
    return { x: rng.range(120, CONFIG.worldWidth - 120), y: rng.range(120, CONFIG.worldHeight - 120) };
  };

  for (let i = 0; i < CONFIG.treeCount; i++) {
    const p = scatter(190);
    world.trees.push({ x: p.x, y: p.y, wood: 3, sway: rng.range(0, Math.PI * 2), size: rng.range(0.85, 1.25) });
  }
  for (let i = 0; i < CONFIG.rockCount; i++) {
    const p = scatter(170);
    world.rocks.push({ x: p.x, y: p.y, stone: 3, size: rng.range(0.8, 1.3), rot: rng.range(0, Math.PI * 2) });
  }
  for (let i = 0; i < CONFIG.bushCount; i++) {
    const p = scatter(160);
    world.bushes.push({ x: p.x, y: p.y, berries: 3, size: rng.range(0.85, 1.2) });
  }
  for (let i = 0; i < CONFIG.pondCount; i++) {
    const p = scatter(420);
    world.ponds.push({ x: p.x, y: p.y, rx: rng.range(120, 170), ry: rng.range(80, 115) });
  }
  for (let i = 0; i < CONFIG.flowerCount; i++) {
    const p = scatter(90);
    world.flowers.push({ x: p.x, y: p.y, hue: rng.pick(['#e8a0b4', '#f2d06b', '#b7a6e8', '#f2f2f2']) });
  }
  for (let i = 0; i < CONFIG.grassTuftCount; i++) {
    const p = scatter(60);
    world.tufts.push({ x: p.x, y: p.y, lean: rng.range(-0.4, 0.4) });
  }
  return world;
}

// The nearest gatherable node of any kind within range of a point.
export function nearestNode(world, x, y, range) {
  let best = null;
  let bestD = range;
  const consider = (list, kind, amountKey) => {
    for (const n of list) {
      if (n[amountKey] <= 0) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) {
        bestD = d;
        best = { kind, node: n, d };
      }
    }
  };
  consider(world.trees, 'tree', 'wood');
  consider(world.rocks, 'rock', 'stone');
  consider(world.bushes, 'bush', 'berries');
  return best;
}

// A point is blocked for walking when it is inside a solid node's trunk.
export function blockedAt(world, x, y) {
  for (const t of world.trees) {
    if (t.wood > 0 && Math.hypot(t.x - x, t.y - y) < 16 * t.size) return true;
  }
  for (const r of world.rocks) {
    if (r.stone > 0 && Math.hypot(r.x - x, r.y - y) < 20 * r.size) return true;
  }
  for (const s of world.structures) {
    if (s.kind === 'spikes' && Math.hypot(s.x - x, s.y - y) < 26) return true;
  }
  for (const p of world.ponds) {
    const dx = (x - p.x) / p.rx;
    const dy = (y - p.y) / p.ry;
    if (dx * dx + dy * dy < 1) return true;
  }
  return false;
}

// Keep a walker inside the vale.
export function clampToWorld(x, y, radius) {
  return {
    x: clamp(x, radius + 8, CONFIG.worldWidth - radius - 8),
    y: clamp(y, radius + 8, CONFIG.worldHeight - radius - 8),
  };
}

// Campfires the player has built (lit ones count for warmth and light).
export function litFires(world) {
  return world.structures.filter((s) => s.kind === 'campfire' && s.fuel > 0);
}

export function nearestLitFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const f of litFires(world)) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) {
      bestD = d;
      best = f;
    }
  }
  return best ? { fire: best, d: bestD } : null;
}
