// Emberfall Vale — crafting. Recipes turn gathered stock into survival:
// a campfire answers the night, spike walls answer the wolves, a torch
// answers the dark. Costs are paid from the player's inventory.
import { CONFIG } from './config.js';

export function canAfford(inventory, recipe) {
  return (inventory.wood || 0) >= recipe.wood && (inventory.stone || 0) >= recipe.stone;
}

export function payCost(inventory, recipe) {
  inventory.wood -= recipe.wood;
  inventory.stone -= recipe.stone;
}

// Try to place a structure at a world point. Returns a message for the HUD
// or null when placement is impossible (too far, on water, on a node).
export function tryBuild(world, kind, x, y, player) {
  const recipe = CONFIG.recipes[kind];
  if (!recipe) return 'Nothing to build.';
  if (!canAfford(player.inventory, recipe)) {
    const missing = [];
    if (player.inventory.wood < recipe.wood) missing.push(`${recipe.wood - player.inventory.wood} more wood`);
    if (player.inventory.stone < recipe.stone) missing.push(`${recipe.stone - player.inventory.stone} more stone`);
    return `Need ${missing.join(' and ')} for a ${recipe.name}.`;
  }
  const d = Math.hypot(x - player.x, y - player.y);
  if (d > 260) return 'Too far away — build closer to Wren.';
  for (const p of world.ponds) {
    const dx = (x - p.x) / p.rx;
    const dy = (y - p.y) / p.ry;
    if (dx * dx + dy * dy < 1.1) return 'Too wet to build there.';
  }
  for (const s of world.structures) {
    if (Math.hypot(s.x - x, s.y - y) < 48) return 'Something is already built there.';
  }
  payCost(player.inventory, recipe);
  if (kind === 'campfire') {
    world.structures.push({ kind, x, y, fuel: CONFIG.campfireFuelMax, flicker: Math.random() * 10 });
    return 'Campfire lit — the night just got smaller.';
  }
  if (kind === 'spikes') {
    world.structures.push({ kind, x, y, hp: 40 });
    return 'Spike wall raised — wolves will think twice.';
  }
  world.structures.push({ kind, x, y, fuel: 9999 });
  player.hasTorch = true;
  return 'Torch lit — carry the light with you.';
}

// Eating: berries are food and a little medicine.
export function eatBerry(player) {
  if ((player.inventory.berries || 0) <= 0) return 'No berries — pick some from a bush (E).';
  player.inventory.berries -= 1;
  player.hunger = Math.min(CONFIG.playerMaxHunger, player.hunger + CONFIG.berryFood);
  player.health = Math.min(CONFIG.playerMaxHealth, player.health + CONFIG.berryHeal);
  return 'Ate a berry. Sweet, and a little warm.';
}
