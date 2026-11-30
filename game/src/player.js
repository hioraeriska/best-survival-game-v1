// Emberfall Vale — the player. Wren the forager: walks the vale, gathers
// wood, stone and berries, swings a spear at shadewolves, and spends the
// day's haul on fire and walls before the dark comes.
import { CONFIG } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { blockedAt, clampToWorld, nearestNode, nearestLitFire } from './world.js';
import { tryBuild, eatBerry } from './craft.js';

export function createPlayer(x, y) {
  return {
    x, y,
    facing: -Math.PI / 2,
    health: CONFIG.playerMaxHealth,
    hunger: CONFIG.playerMaxHunger,
    inventory: { wood: 0, stone: 0, berries: 0 },
    hasTorch: false,
    swingTimer: 0,
    swingCooldown: 0,
    swingAngle: 0,
    gatherTimer: 0,
    gathering: null,
    walkPhase: 0,
    moving: false,
    hurtFlash: 0,
    cold: false,
  };
}

// One tick of player logic. Returns HUD messages raised this tick.
export function updatePlayer(game, dt) {
  const p = game.player;
  const input = game.input;
  const msgs = [];
  if (p.health <= 0) return msgs;

  // --- movement (WASD / arrows), blocked by trunks, rocks and water.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    mx /= len;
    my /= len;
    p.facing = Math.atan2(my, mx);
    p.walkPhase += dt * 9;
    const nx = p.x + mx * CONFIG.playerSpeed * dt;
    const ny = p.y + my * CONFIG.playerSpeed * dt;
    if (!blockedAt(game.world, nx, p.y)) p.x = nx;
    if (!blockedAt(game.world, p.x, ny)) p.y = ny;
    const clamped = clampToWorld(p.x, p.y, CONFIG.playerRadius);
    p.x = clamped.x;
    p.y = clamped.y;
  }

  // --- aim: the mouse sets where Wren looks and swings.
  const aim = game.screenToWorld(input.mouseX, input.mouseY);
  if (Math.hypot(aim.x - p.x, aim.y - p.y) > 30) {
    p.facing = angleTo(p.x, p.y, aim.x, aim.y);
  }

  // --- hunger always falls; a full belly slowly heals, an empty one bites.
  p.hunger = Math.max(0, p.hunger - CONFIG.hungerDrainPerSec * dt);
  if (p.hunger <= 0) {
    p.health -= CONFIG.starveDamagePerSec * dt;
    if (Math.random() < dt * 0.5) msgs.push('Starving! Eat berries (Q).');
  } else if (p.hunger > 55 && p.health < CONFIG.playerMaxHealth) {
    p.health = Math.min(CONFIG.playerMaxHealth, p.health + CONFIG.fedRegenPerSec * dt);
  }

  // --- night cold: away from a lit fire, the dark drains health.
  const nearFire = nearestLitFire(game.world, p.x, p.y);
  p.cold = game.isNight && (!nearFire || nearFire.d > CONFIG.coldSafeRadius);
  if (p.cold) {
    p.health -= CONFIG.nightColdDamagePerSec * dt;
    if (Math.random() < dt * 0.4) msgs.push('Freezing! Get to the campfire.');
  }

  // --- gathering: hold E (or click a node) near wood, stone or berries.
  const wantGather = input.pressedKeys.has('KeyE') || input.clicked;
  const target = nearestNode(game.world, p.x, p.y, CONFIG.gatherRange);
  if (wantGather && target && !p.gathering) {
    p.gathering = target;
    p.gatherTimer = 0;
  }
  if (p.gathering) {
    const still = nearestNode(game.world, p.x, p.y, CONFIG.gatherRange);
    const sameNode = still && still.node === p.gathering.node && still.kind === p.gathering.kind;
    p.gatherTimer += dt;
    if (!sameNode) {
      p.gathering = null;
    } else if (p.gatherTimer >= CONFIG.gatherTimeSec) {
      const n = p.gathering.node;
      if (p.gathering.kind === 'tree') {
        n.wood -= 1;
        p.inventory.wood += CONFIG.treeWoodYield;
        msgs.push(`Chopped wood (+${CONFIG.treeWoodYield}).`);
        game.audio.chop();
      } else if (p.gathering.kind === 'rock') {
        n.stone -= 1;
        p.inventory.stone += CONFIG.rockStoneYield;
        msgs.push(`Mined stone (+${CONFIG.rockStoneYield}).`);
        game.audio.chop();
      } else {
        n.berries -= 1;
        p.inventory.berries += CONFIG.bushBerryYield;
        msgs.push(`Picked berries (+${CONFIG.bushBerryYield}).`);
        game.audio.pickup();
      }
      game.spawnPickupSpark(n.x, n.y);
      p.gathering = null;
      p.gatherTimer = 0;
    }
  }

  // --- spear swing: click or Space, hits wolves in front of Wren.
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.swingTimer = Math.max(0, p.swingTimer - dt);
  if ((input.clicked || input.pressedKeys.has('Space')) && p.swingCooldown <= 0 && !p.gathering) {
    p.swingCooldown = CONFIG.spearCooldownSec;
    p.swingTimer = 0.22;
    p.swingAngle = p.facing;
    game.audio.swing();
    for (const w of game.wolves) {
      if (w.hp <= 0) continue;
      const d = dist(p.x, p.y, w.x, w.y);
      if (d < CONFIG.spearRange + 14) {
        let diff = Math.atan2(w.y - p.y, w.x - p.x) - p.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < CONFIG.spearArcRad) {
          w.hp -= CONFIG.spearDamage;
          w.flash = 0.15;
          w.knockX = Math.cos(p.facing) * 190;
          w.knockY = Math.sin(p.facing) * 190;
          game.audio.hit();
          game.spawnHitSpark(w.x, w.y);
          if (w.hp <= 0) {
            game.stats.wolvesSlain += 1;
            msgs.push('Shadewolf driven off!');
          }
        }
      }
    }
  }

  // --- build keys: 1 campfire, 2 spike wall, 3 torch — placed at the mouse.
  for (const [kind, recipe] of Object.entries(CONFIG.recipes)) {
    if (input.pressedKeys.has('Digit' + recipe.key)) {
      const at = game.screenToWorld(input.mouseX, input.mouseY);
      const msg = tryBuild(game.world, kind, at.x, at.y, p);
      if (msg) msgs.push(msg);
      if (kind === 'campfire' && msg && msg.startsWith('Campfire lit')) game.audio.build();
    }
  }

  // --- eat a berry with Q; stoke a fire with E while standing beside it.
  if (input.pressedKeys.has('KeyQ')) {
    const msg = eatBerry(p);
    if (msg) {
      msgs.push(msg);
      if (msg.startsWith('Ate')) game.audio.eat();
    }
  }
  if (input.pressedKeys.has('KeyE')) {
    const fire = nearestLitFire(game.world, p.x, p.y);
    if (fire && fire.d < 110 && p.inventory.wood > 0 && !p.gathering) {
      p.inventory.wood -= 1;
      fire.fire.fuel = Math.min(CONFIG.campfireFuelMax, fire.fire.fuel + 35);
      msgs.push('Stoked the fire (+fuel).');
    }
  }

  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  if (p.health <= 0) {
    p.health = 0;
    msgs.push('Wren has fallen...');
  }
  return msgs;
}

// Damage the player (called by wolves). Returns true when it lands.
export function hurtPlayer(game, amount) {
  const p = game.player;
  if (p.health <= 0) return false;
  p.health = Math.max(0, p.health - amount);
  p.hurtFlash = 0.35;
  game.audio.hurt();
  return true;
}
