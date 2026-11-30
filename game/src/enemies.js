// Emberfall Vale — the threat. Shadewolves wake at nightfall, circle the
// vale and hunt Wren; by day they keep their distance. Fire holds them off:
// a wolf will not step inside a campfire's light.
import { CONFIG } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { blockedAt, clampToWorld, litFires } from './world.js';
import { hurtPlayer } from './player.js';

export function createWolf(x, y) {
  return {
    x, y,
    hp: CONFIG.wolfMaxHealth,
    speed: CONFIG.wolfSpeed,
    biteCooldown: 0,
    flash: 0,
    knockX: 0,
    knockY: 0,
    phase: Math.random() * Math.PI * 2,
    circling: Math.random() < 0.5 ? 1 : -1,
  };
}

// Spawn the night's pack at the vale's edges, away from the player's fire.
export function spawnNightPack(game, count) {
  const p = game.player;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 700 + Math.random() * 350;
    let x = p.x + Math.cos(angle) * r;
    let y = p.y + Math.sin(angle) * r;
    x = clamp(x, 60, CONFIG.worldWidth - 60);
    y = clamp(y, 60, CONFIG.worldHeight - 60);
    game.wolves.push(createWolf(x, y));
  }
}

export function updateWolves(game, dt) {
  const p = game.player;
  const fires = litFires(game.world);
  for (const w of game.wolves) {
    if (w.hp <= 0) continue;
    w.flash = Math.max(0, w.flash - dt);
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.phase += dt * 6;

    // Knockback from a spear hit decays fast.
    w.x += w.knockX * dt;
    w.y += w.knockY * dt;
    w.knockX *= Math.max(0, 1 - dt * 8);
    w.knockY *= Math.max(0, 1 - dt * 8);

    const d = dist(w.x, w.y, p.x, p.y);
    const speed = game.isNight ? CONFIG.wolfNightSpeed : CONFIG.wolfSpeed;

    // A wolf will not cross into a campfire's light: it circles outside it.
    let targetX = p.x;
    let targetY = p.y;
    for (const f of fires) {
      const fd = dist(w.x, w.y, f.x, f.y);
      if (fd < CONFIG.wolfFireAvoidRadius) {
        const away = angleTo(f.x, f.y, w.x, w.y);
        const orbit = away + w.circling * 0.9;
        targetX = f.x + Math.cos(orbit) * (CONFIG.wolfFireAvoidRadius + 30);
        targetY = f.y + Math.sin(orbit) * (CONFIG.wolfFireAvoidRadius + 30);
        break;
      }
    }

    const a = angleTo(w.x, w.y, targetX, targetY);
    const nx = w.x + Math.cos(a) * speed * dt;
    const ny = w.y + Math.sin(a) * speed * dt;
    if (!blockedAt(game.world, nx, w.y)) w.x = nx;
    if (!blockedAt(game.world, w.x, ny)) w.y = ny;
    const c = clampToWorld(w.x, w.y, 16);
    w.x = c.x;
    w.y = c.y;

    // Bite when close, then back off on a cooldown.
    if (d < 34 && w.biteCooldown <= 0 && p.health > 0) {
      w.biteCooldown = CONFIG.wolfBiteCooldownSec;
      hurtPlayer(game, CONFIG.wolfDamage);
      game.spawnHitSpark(p.x, p.y);
      w.knockX = Math.cos(a + Math.PI) * 120;
      w.knockY = Math.sin(a + Math.PI) * 120;
    }
  }
  // The dead are cleared so the field stays honest.
  game.wolves = game.wolves.filter((w) => w.hp > 0);
}
