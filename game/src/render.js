// Emberfall Vale — rendering. One canvas, one art family: the vale, its
// day-night light, every creature, and a HUD drawn in the same palette so
// the screenshots read as one game at a glance.
import { CONFIG, PALETTE } from './config.js';
import { clamp } from './random.js';

// How dark the world is: 0 at noon, 1 at deep night. The sun/moon dial
// and the lighting share this one number.
export function darknessAt(dayProgress) {
  const nightStart = 1 - CONFIG.nightFraction;
  if (dayProgress < nightStart) {
    // Dusk ramps in over the last 8% of daylight.
    const dusk = (dayProgress - (nightStart - 0.08)) / 0.08;
    return clamp(dusk, 0, 1) * 0.85;
  }
  const nightT = (dayProgress - nightStart) / CONFIG.nightFraction;
  // Deepest in the middle of the night, easing toward dawn.
  return 0.85 + 0.15 * Math.sin(Math.min(nightT, 1) * Math.PI);
}

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function drawGame(game) {
  const { ctx } = game;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  const cam = game.camera;
  const dark = game.darkness;

  // --- sky-tinted ground.
  ctx.fillStyle = lerpColor(PALETTE.grassDay, PALETTE.grassNight, dark);
  ctx.fillRect(0, 0, W, H);

  // --- soft ground patches for texture.
  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  const world = game.world;
  for (let i = 0; i < world.tufts.length; i++) {
    const t = world.tufts[i];
    if (!onScreen(t.x, t.y, cam, 40)) continue;
    ctx.strokeStyle = lerpColor('#6f9a55', '#2c4a34', dark);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t.x - 4, t.y);
    ctx.lineTo(t.x - 5 + t.lean * 8, t.y - 9);
    ctx.moveTo(t.x + 3, t.y);
    ctx.lineTo(t.x + 4 + t.lean * 8, t.y - 8);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (!onScreen(f.x, f.y, cam, 20)) continue;
    ctx.fillStyle = f.hue;
    ctx.globalAlpha = 1 - dark * 0.55;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // --- ponds.
  for (const p of world.ponds) {
    ctx.fillStyle = lerpColor(PALETTE.waterDay, PALETTE.waterNight, dark);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx * 0.7, p.ry * 0.6, 0, 0.4, 1.6);
    ctx.stroke();
  }

  // --- home clearing: a ring of packed dirt where Wren's camp stands.
  const home = world.homeClearing;
  ctx.fillStyle = lerpColor('#a08056', '#4a3d2c', dark);
  ctx.beginPath();
  ctx.arc(home.x, home.y, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lerpColor('#96784e', '#423729', dark);
  ctx.beginPath();
  ctx.arc(home.x, home.y, 86, 0, Math.PI * 2);
  ctx.fill();

  // --- structures the player built.
  for (const s of world.structures) drawStructure(game, s);

  // --- resource nodes: bushes, rocks, trees (sorted with actors below).
  const actors = [];
  for (const b of world.bushes) actors.push({ y: b.y, draw: () => drawBush(game, b) });
  for (const r of world.rocks) actors.push({ y: r.y, draw: () => drawRock(game, r) });
  for (const t of world.trees) actors.push({ y: t.y, draw: () => drawTree(game, t) });
  for (const w of game.wolves) actors.push({ y: w.y, draw: () => drawWolf(game, w) });
  actors.push({ y: game.player.y, draw: () => drawPlayer(game) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  // --- floating sparks (pickups, hits).
  for (const s of game.sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // --- rain streaks.
  if (game.raining) {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.35)';
    ctx.lineWidth = 1.5;
    for (const drop of game.rainDrops) {
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 6, drop.y + 16);
      ctx.stroke();
    }
  }

  ctx.restore();

  // --- night darkness + pools of light (fire, torch, moon glow).
  // The darkness is composed on an offscreen canvas first: punching light
  // holes with destination-out on the main canvas would erase the game
  // underneath too, so the holes are cut from the darkness layer alone.
  if (dark > 0.03) {
    const dc = game.darkCanvas || (game.darkCanvas = document.createElement('canvas'));
    dc.width = W;
    dc.height = H;
    const dctx = dc.getContext('2d');
    dctx.clearRect(0, 0, W, H);
    const light = dctx.createRadialGradient(W / 2, H / 2, 60, W / 2, H / 2, Math.max(W, H) * 0.72);
    light.addColorStop(0, `rgba(6, 10, 26, ${0.62 * dark})`);
    light.addColorStop(1, `rgba(4, 8, 22, ${0.82 * dark})`);
    dctx.fillStyle = light;
    dctx.fillRect(0, 0, W, H);
    // Cut warm holes of light where fires and torches burn.
    dctx.globalCompositeOperation = 'destination-out';
    for (const s of world.structures) {
      if (s.kind === 'campfire' && s.fuel > 0) {
        const p = worldToScreen(s.x, s.y, cam);
        const g = dctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, CONFIG.campfireLightRadius * (0.9 + 0.1 * Math.sin(game.time * 7 + s.flicker)));
        g.addColorStop(0, 'rgba(0,0,0,0.95)');
        g.addColorStop(0.6, 'rgba(0,0,0,0.6)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g;
        dctx.beginPath();
        dctx.arc(p.x, p.y, CONFIG.campfireLightRadius, 0, Math.PI * 2);
        dctx.fill();
      }
      if (s.kind === 'torch') {
        const p = worldToScreen(s.x, s.y, cam);
        const g = dctx.createRadialGradient(p.x, p.y, 5, p.x, p.y, 130);
        g.addColorStop(0, 'rgba(0,0,0,0.85)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g;
        dctx.beginPath();
        dctx.arc(p.x, p.y, 130, 0, Math.PI * 2);
        dctx.fill();
      }
    }
    if (game.player.hasTorch) {
      const p = worldToScreen(game.player.x, game.player.y, cam);
      const g = dctx.createRadialGradient(p.x, p.y, 10, p.x, p.y, CONFIG.torchLightRadius);
      g.addColorStop(0, 'rgba(0,0,0,0.9)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath();
      dctx.arc(p.x, p.y, CONFIG.torchLightRadius, 0, Math.PI * 2);
      dctx.fill();
    }
    dctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(dc, 0, 0);
    // Warm glow tint inside the firelight.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of world.structures) {
      if (s.kind === 'campfire' && s.fuel > 0) {
        const p = worldToScreen(s.x, s.y, cam);
        const g = ctx.createRadialGradient(p.x, p.y, 5, p.x, p.y, 150);
        g.addColorStop(0, 'rgba(255, 170, 60, 0.20)');
        g.addColorStop(1, 'rgba(255, 170, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 150, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // --- vignette + hurt flash.
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.85);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
  if (game.player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200, 30, 30, ${game.player.hurtFlash * 0.45})`;
    ctx.fillRect(0, 0, W, H);
  }

  drawHud(game);
  if (game.state === 'title') drawTitle(game);
  if (game.state === 'dead') drawEndScreen(game, false);
  if (game.state === 'won') drawEndScreen(game, true);
}

function onScreen(x, y, cam, pad) {
  return x > cam.x - pad && x < cam.x + CONFIG.canvasWidth + pad && y > cam.y - pad && y < cam.y + CONFIG.canvasHeight + pad;
}

function worldToScreen(x, y, cam) {
  return { x: x - cam.x, y: y - cam.y };
}

function drawTree(game, t) {
  const { ctx } = game;
  const dark = game.darkness;
  if (t.wood <= 0) {
    // A stump where a tree was felled.
    ctx.fillStyle = lerpColor('#7a5a38', '#3a2c1c', dark);
    ctx.beginPath();
    ctx.arc(t.x, t.y, 12 * t.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = lerpColor('#a08056', '#54402a', dark);
    ctx.beginPath();
    ctx.arc(t.x, t.y, 8 * t.size, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const sway = Math.sin(game.time * 0.8 + t.sway) * 2;
  ctx.fillStyle = lerpColor(PALETTE.trunk, '#2c1e12', dark);
  ctx.fillRect(t.x - 5 * t.size, t.y - 26 * t.size, 10 * t.size, 30 * t.size);
  ctx.fillStyle = lerpColor(PALETTE.leafDay, PALETTE.leafNight, dark);
  ctx.beginPath();
  ctx.arc(t.x + sway, t.y - 44 * t.size, 26 * t.size, 0, Math.PI * 2);
  ctx.arc(t.x + sway - 16 * t.size, t.y - 26 * t.size, 18 * t.size, 0, Math.PI * 2);
  ctx.arc(t.x + sway + 16 * t.size, t.y - 26 * t.size, 18 * t.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(t.x + sway - 8 * t.size, t.y - 52 * t.size, 10 * t.size, 0, Math.PI * 2);
  ctx.fill();
}

function drawRock(game, r) {
  const { ctx } = game;
  const dark = game.darkness;
  if (r.stone <= 0) return;
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);
  ctx.fillStyle = lerpColor('#9a9aa2', '#3f3f46', dark);
  ctx.beginPath();
  ctx.moveTo(-18 * r.size, 8);
  ctx.lineTo(-10 * r.size, -14 * r.size);
  ctx.lineTo(10 * r.size, -16 * r.size);
  ctx.lineTo(20 * r.size, 6);
  ctx.lineTo(8 * r.size, 12);
  ctx.lineTo(-8 * r.size, 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(-10 * r.size, -14 * r.size);
  ctx.lineTo(10 * r.size, -16 * r.size);
  ctx.lineTo(4 * r.size, -4);
  ctx.lineTo(-6 * r.size, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBush(game, b) {
  const { ctx } = game;
  const dark = game.darkness;
  ctx.fillStyle = lerpColor('#2f6b2a', '#16351f', dark);
  ctx.beginPath();
  ctx.arc(b.x, b.y, 20 * b.size, 0, Math.PI * 2);
  ctx.arc(b.x - 14 * b.size, b.y + 6, 13 * b.size, 0, Math.PI * 2);
  ctx.arc(b.x + 14 * b.size, b.y + 6, 13 * b.size, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < b.berries; i++) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 12 * b.size, b.y + Math.sin(a) * 8 * b.size - 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStructure(game, s) {
  const { ctx } = game;
  const dark = game.darkness;
  if (s.kind === 'campfire') {
    ctx.fillStyle = lerpColor('#7d7d84', '#3c3c42', dark);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (s.fuel > 0) {
      const flick = Math.sin(game.time * 9 + s.flicker) * 3;
      ctx.fillStyle = PALETTE.fireEdge;
      ctx.beginPath();
      ctx.moveTo(s.x - 12, s.y + 4);
      ctx.quadraticCurveTo(s.x - 14, s.y - 22 - flick, s.x, s.y - 30 - flick);
      ctx.quadraticCurveTo(s.x + 14, s.y - 22 - flick, s.x + 12, s.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireMid;
      ctx.beginPath();
      ctx.moveTo(s.x - 7, s.y + 4);
      ctx.quadraticCurveTo(s.x - 8, s.y - 14 - flick, s.x, s.y - 20 - flick);
      ctx.quadraticCurveTo(s.x + 8, s.y - 14 - flick, s.x + 7, s.y + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.fireCore;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 2, 5 + flick * 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Fuel bar over a lit fire.
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(s.x - 20, s.y - 44, 40, 5);
      ctx.fillStyle = PALETTE.fireMid;
      ctx.fillRect(s.x - 19, s.y - 43, 38 * (s.fuel / CONFIG.campfireFuelMax), 3);
    } else {
      ctx.fillStyle = lerpColor('#5a4632', '#2c2118', dark);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (s.kind === 'spikes') {
    ctx.strokeStyle = lerpColor('#8a6b4a', '#4a3826', dark);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 22, s.y + 10);
    ctx.lineTo(s.x, s.y - 18);
    ctx.lineTo(s.x + 22, s.y + 10);
    ctx.stroke();
    ctx.fillStyle = lerpColor('#c9a86a', '#6b5636', dark);
    for (const dx of [-16, 0, 16]) {
      ctx.beginPath();
      ctx.moveTo(s.x + dx - 5, s.y + 10);
      ctx.lineTo(s.x + dx, s.y - 16);
      ctx.lineTo(s.x + dx + 5, s.y + 10);
      ctx.closePath();
      ctx.fill();
    }
    return;
  }
  // Torch stuck in the ground.
  ctx.strokeStyle = lerpColor('#6b4a2f', '#2c1e12', dark);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y + 8);
  ctx.lineTo(s.x, s.y - 14);
  ctx.stroke();
  const flick = Math.sin(game.time * 11 + s.x) * 2;
  ctx.fillStyle = PALETTE.fireMid;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 18 - flick * 0.4, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.beginPath();
  ctx.arc(s.x, s.y - 18, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawWolf(game, w) {
  const { ctx } = game;
  const dark = game.darkness;
  const bob = Math.sin(w.phase) * 2;
  const a = Math.atan2(game.player.y - w.y, game.player.x - w.x);
  ctx.save();
  ctx.translate(w.x, w.y);
  ctx.rotate(a);
  ctx.fillStyle = w.flash > 0 ? '#8a7a9a' : lerpColor(PALETTE.wolfFur, '#2c2838', dark * 0.5);
  // Body, head, ears, tail — a shadewolf reads at a glance.
  ctx.beginPath();
  ctx.ellipse(0, bob * 0.3, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(24, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(18, -9);
  ctx.lineTo(22, -18);
  ctx.lineTo(26, -8);
  ctx.moveTo(28, -9);
  ctx.lineTo(32, -18);
  ctx.lineTo(34, -8);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(-34, -6 + bob);
  ctx.lineTo(-32, 4 + bob);
  ctx.closePath();
  ctx.fill();
  // Legs mid-stride.
  ctx.strokeStyle = lerpColor(PALETTE.wolfFur, '#2c2838', dark * 0.5);
  ctx.lineWidth = 4;
  const stride = Math.sin(w.phase * 1.6) * 6;
  for (const [lx, ly] of [[-12, -8], [12, -8], [-12, 8], [12, 8]]) {
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + stride * (ly < 0 ? 1 : -1), ly + 10);
    ctx.stroke();
  }
  // Glowing eyes — the threat you spot first in the dark.
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(28, -4, 2.6, 0, Math.PI * 2);
  ctx.arc(28, 4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Health ticks over a wounded wolf.
  if (w.hp < CONFIG.wolfMaxHealth) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(w.x - 18, w.y - 34, 36, 5);
    ctx.fillStyle = '#e4572e';
    ctx.fillRect(w.x - 17, w.y - 33, 34 * (w.hp / CONFIG.wolfMaxHealth), 3);
  }
}

function drawPlayer(game) {
  const { ctx } = game;
  const p = game.player;
  const dark = game.darkness;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(game.time * 2) * 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 16 - bob * 0.4, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak, head, hood — Wren in ember orange.
  ctx.fillStyle = lerpColor(PALETTE.playerCoat, '#7a3d16', dark * 0.4);
  ctx.beginPath();
  ctx.moveTo(-12, 14);
  ctx.quadraticCurveTo(-14, -6, 0, -10);
  ctx.quadraticCurveTo(14, -6, 12, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = lerpColor(PALETTE.playerSkin, '#8a6a4a', dark * 0.4);
  ctx.beginPath();
  ctx.arc(0, -14, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lerpColor('#a34d1c', '#5c2a0e', dark * 0.4);
  ctx.beginPath();
  ctx.arc(0, -15, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  // Spear in hand, swinging when attacking.
  const swing = p.swingTimer > 0 ? Math.sin((p.swingTimer / 0.22) * Math.PI) * 0.9 : 0;
  const sa = p.facing + swing;
  ctx.strokeStyle = lerpColor('#8a6b4a', '#4a3826', dark * 0.3);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(Math.cos(sa) * 8, Math.sin(sa) * 8);
  ctx.lineTo(Math.cos(sa) * 34, Math.sin(sa) * 34);
  ctx.stroke();
  ctx.fillStyle = '#c9c9d2';
  ctx.beginPath();
  ctx.moveTo(Math.cos(sa) * 34, Math.sin(sa) * 34);
  ctx.lineTo(Math.cos(sa + 0.25) * 26, Math.sin(sa + 0.25) * 26);
  ctx.lineTo(Math.cos(sa - 0.25) * 26, Math.sin(sa - 0.25) * 26);
  ctx.closePath();
  ctx.fill();
  // Gathering progress ring.
  if (p.gathering) {
    const frac = p.gatherTimer / CONFIG.gatherTimeSec;
    ctx.strokeStyle = PALETTE.hudAccent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  // Cold shiver tint.
  if (p.cold) {
    ctx.fillStyle = 'rgba(120, 170, 255, 0.10)';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- HUD

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242, 234, 216, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, fill, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, Math.max(0, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
  ctx.fill();
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 8, y + h / 2 + 0.5);
}

function drawHud(game) {
  const { ctx } = game;
  const W = CONFIG.canvasWidth;
  const p = game.player;

  // --- top-left: health, hunger, cold warning.
  panel(ctx, 14, 14, 300, 86);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('WREN  ·  EMBERFALL VALE', 26, 36);
  bar(ctx, 26, 46, 276, 16, p.health / CONFIG.playerMaxHealth, '#d94f3d', `♥ ${Math.ceil(p.health)}`);
  bar(ctx, 26, 68, 276, 16, p.hunger / CONFIG.playerMaxHunger, '#e8a13c', `🍖 ${Math.ceil(p.hunger)}`);
  if (p.cold) {
    ctx.fillStyle = '#9ec8ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('❄ FREEZING — reach the fire!', 26, 96);
  }

  // --- top-right: day + sun/moon dial.
  panel(ctx, W - 214, 14, 200, 86);
  const dayLabel = game.state === 'won' ? 'SURVIVED!' : `DAY ${game.day} / ${CONFIG.daysToWin}`;
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(dayLabel, W - 114, 36);
  // Dial arc: sun travels left to right, moon takes the night.
  const cx = W - 114;
  const cy = 74;
  ctx.strokeStyle = 'rgba(242,234,216,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 22, Math.PI, 0);
  ctx.stroke();
  const prog = game.dayProgress;
  const ang = Math.PI + prog * Math.PI;
  const bx = cx + Math.cos(ang) * 22;
  const by = cy + Math.sin(ang) * 22;
  if (game.isNight) {
    ctx.fillStyle = '#e8e4f2';
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(6,10,26,0.9)';
    ctx.beginPath();
    ctx.arc(bx + 3, by - 2, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = game.isNight ? '#c9b8ff' : PALETTE.hudAccent;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(game.isNight ? 'NIGHT — wolves wake' : 'DAYLIGHT — gather!', cx, 96);

  // --- bottom: inventory + crafting.
  const inv = p.inventory;
  panel(ctx, 14, CONFIG.canvasHeight - 90, 560, 76);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('INVENTORY', 26, CONFIG.canvasHeight - 68);
  const slots = [
    [`🪵 Wood ${inv.wood}`, '#8a6b4a'],
    [`🪨 Stone ${inv.stone}`, '#9a9aa2'],
    [`🫐 Berries ${inv.berries}`, '#c94f6d'],
    [p.hasTorch ? '🔥 Torch lit' : '🔥 Torch —', '#ff9a3d'],
  ];
  let sx = 26;
  ctx.font = '13px system-ui, sans-serif';
  for (const [label] of slots) {
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    const w = ctx.measureText(label).width + 18;
    ctx.beginPath();
    ctx.roundRect(sx, CONFIG.canvasHeight - 58, w, 26, 7);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(label, sx + 9, CONFIG.canvasHeight - 40);
    sx += w + 8;
  }
  ctx.fillStyle = 'rgba(242,234,216,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('1 Campfire (5🪵 3🪨)   2 Spike Wall (4🪵)   3 Torch (2🪵)   E Gather / Stoke   Q Eat   Click / Space Attack', 26, CONFIG.canvasHeight - 20);

  // --- bottom-right: wolves + score.
  panel(ctx, W - 214, CONFIG.canvasHeight - 90, 200, 76);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`🐺 Wolves slain: ${game.stats.wolvesSlain}`, W - 202, CONFIG.canvasHeight - 64);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242,234,216,0.8)';
  ctx.fillText(`Gathered: ${game.stats.gathered}  ·  Built: ${game.stats.built}`, W - 202, CONFIG.canvasHeight - 42);

  // --- transient toast messages, newest on top.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  let ty = 120;
  for (let i = game.toasts.length - 1; i >= 0; i--) {
    const t = game.toasts[i];
    ctx.globalAlpha = clamp(t.life / 1.2, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const w = ctx.measureText(t.text).width + 24;
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, ty - 15, w, 26, 13);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(t.text, W / 2, ty + 3);
    ty += 30;
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawTitle(game) {
  const { ctx } = game;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = 'rgba(8, 10, 18, 0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffcf5c';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL VALE', W / 2, H / 2 - 90);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px Georgia, serif';
  ctx.fillText('A survival game — gather by day, keep the fire lit, outlast the night.', W / 2, H / 2 - 48);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(242,234,216,0.85)';
  ctx.fillText('WASD move  ·  Mouse aim  ·  E gather / stoke fire  ·  Click or Space attack', W / 2, H / 2 + 4);
  ctx.fillText('1 Campfire   2 Spike Wall   3 Torch   ·   Q eat a berry', W / 2, H / 2 + 30);
  ctx.fillStyle = '#ffcf5c';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Survive 5 days. Click to begin.', W / 2, H / 2 + 84);
  ctx.textAlign = 'left';
}

function drawEndScreen(game, won) {
  const { ctx } = game;
  const W = CONFIG.canvasWidth;
  const H = CONFIG.canvasHeight;
  ctx.fillStyle = won ? 'rgba(20, 40, 18, 0.72)' : 'rgba(24, 8, 10, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd76a' : '#e8a13c';
  ctx.font = 'bold 56px Georgia, serif';
  ctx.fillText(won ? 'THE VALE IS YOURS' : 'THE VALE CLAIMS WREN', W / 2, H / 2 - 70);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '20px Georgia, serif';
  ctx.fillText(
    won
      ? `Five dawns survived — the fire never went out.`
      : `Wren fell on day ${game.day}. The wolves keep the vale tonight.`,
    W / 2, H / 2 - 28,
  );
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(
    `Days: ${game.day}  ·  Wolves slain: ${game.stats.wolvesSlain}  ·  Gathered: ${game.stats.gathered}  ·  Built: ${game.stats.built}`,
    W / 2, H / 2 + 12,
  );
  ctx.fillStyle = '#ffcf5c';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to play again.', W / 2, H / 2 + 58);
  ctx.textAlign = 'left';
}
