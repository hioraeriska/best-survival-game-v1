// Emberfall Vale — tuning constants. One place for every number the game
// balances on, so a balance pass touches this file and nothing else.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 800,
  worldWidth: 2600,
  worldHeight: 1900,
  tileSize: 64,

  // A full day lasts this long in seconds; night is the last 40% of it.
  dayLengthSec: 120,
  nightFraction: 0.42,
  daysToWin: 5,

  playerSpeed: 235,
  playerRadius: 18,
  playerMaxHealth: 100,
  playerMaxHunger: 100,
  hungerDrainPerSec: 0.55,
  starveDamagePerSec: 2.5,
  fedRegenPerSec: 1.6,
  nightColdDamagePerSec: 1.4,
  coldSafeRadius: 320,

  gatherRange: 78,
  gatherTimeSec: 0.55,
  treeWoodYield: 3,
  rockStoneYield: 3,
  bushBerryYield: 3,

  wolfMaxHealth: 30,
  wolfSpeed: 132,
  wolfNightSpeed: 168,
  wolfDamage: 9,
  wolfBiteCooldownSec: 1.1,
  wolfSpawnPerNight: 4,
  wolfFireAvoidRadius: 210,

  spearDamage: 12,
  spearRange: 86,
  spearArcRad: 1.15,
  spearCooldownSec: 0.38,

  campfireFuelMax: 100,
  campfireFuelBurnPerSec: 0.55,
  campfireLightRadius: 330,
  campfireWarmRadius: 320,
  torchLightRadius: 190,

  // Recipes: what each build costs and what key places it.
  recipes: {
    campfire: { wood: 5, stone: 3, key: '1', name: 'Campfire' },
    spikes: { wood: 4, stone: 0, key: '2', name: 'Spike Wall' },
    torch: { wood: 2, stone: 0, key: '3', name: 'Torch' },
  },

  berryFood: 26,
  berryHeal: 6,

  // World dressing counts (seeded, so every fresh world feels the same).
  treeCount: 46,
  rockCount: 26,
  bushCount: 22,
  flowerCount: 90,
  grassTuftCount: 260,
  pondCount: 2,

  rainChancePerDay: 0.45,
  rainLengthSec: 26,
};

// Palette: one dusk-to-dawn family so the HUD and the world share an art.
export const PALETTE = {
  grassDay: '#5d8a4a',
  grassDusk: '#4a6b45',
  grassNight: '#233d2e',
  dirt: '#8a6b4a',
  waterDay: '#4f8fb5',
  waterNight: '#1d3a52',
  trunk: '#6b4a2f',
  leafDay: '#3f7a33',
  leafNight: '#1d4026',
  rock: '#8d8d94',
  berry: '#c94f6d',
  fireCore: '#ffd76a',
  fireMid: '#ff9a3d',
  fireEdge: '#e4572e',
  wolfFur: '#4a4456',
  wolfEye: '#ffcf5c',
  playerCoat: '#d97b2f',
  playerSkin: '#e8b98a',
  hudPanel: 'rgba(20, 24, 18, 0.72)',
  hudText: '#f2ead8',
  hudAccent: '#ffcf5c',
};
