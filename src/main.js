const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const debug = document.getElementById('debug');
const STEP = 1 / 120; // fixed physics step, so the feel doesn't depend on frame rate

let last = performance.now();
let pending = 0;

function frame(now) {
  // Cap the gap so a background tab doesn't teleport the player.
  pending += Math.min((now - last) / 1000, 0.1);
  last = now;
  if (menu.paused) pending = 0;
  while (pending >= STEP) {
    player.update(STEP);
    orb.update(STEP);
    objects.update();
    debris.update(STEP);
    pending -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}

function cameraX() {
  return Math.round(Math.max(0, Math.min(
    player.x + player.w / 2 - canvas.width / 2,
    level.width - canvas.width)));
}

function draw() {
  const camera = cameraX();

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(-camera, 0);

  ctx.fillStyle = '#6b6f7a';
  for (const rect of level.solids) ctx.fillRect(...rect);
  drawObjects();

  for (const c of level.checkpoints) {
    ctx.fillStyle = player.checkpoint === c ? '#8fe3e8' : '#4a4e59';
    ctx.fillRect(c.x, c.y - 28, 4, 28);
    ctx.fillRect(c.x + 4, c.y - 28, 12, 9);
  }

  ctx.fillStyle = '#9a9ca6';
  ctx.font = '16px system-ui, sans-serif';
  for (const s of level.signs) ctx.fillText((menu.touch && s.touch) || s.text, s.x, s.y);

  drawDebris();
  if (!player.dead) drawPlayer();
  drawOrb();
  ctx.restore();

  if (objects.memoryFound) {
    ctx.fillStyle = 'rgba(21, 23, 28, 0.85)';
    ctx.fillRect(0, 60, canvas.width, 80);
    ctx.fillStyle = '#ffe3a3';
    ctx.font = 'italic 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(level.memory.text, canvas.width / 2, 108);
    ctx.textAlign = 'left';
  }

  debug.textContent =
    `grounded: ${player.grounded}\n` +
    `coyote:   ${player.coyote.toFixed(2)}\n` +
    `buffer:   ${player.buffer.toFixed(2)}\n` +
    `orb:      ${orb.state}`;
}

function drawObjects() {
  ctx.fillStyle = '#d9705a';
  for (const [x, y, w, h] of level.hazards) {
    for (let left = x; left < x + w; left += 12) {
      ctx.beginPath();
      ctx.moveTo(left, y + h);
      ctx.lineTo(left + 6, y);
      ctx.lineTo(left + 12, y + h);
      ctx.fill();
    }
  }

  if (!objects.memoryFound) { // a small diamond waiting on the last ledge
    const [x, y, w, h] = level.memory.rect;
    ctx.fillStyle = '#ffe3a3';
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w, y + h / 2);
    ctx.lineTo(x + w / 2, y + h);
    ctx.lineTo(x, y + h / 2);
    ctx.fill();
  }

  for (const p of objects.hidden) {
    const [x, y, w, h] = p.rect;
    if (p.lit) {
      ctx.fillStyle = '#8fe3e8';
      ctx.fillRect(x, y, w, h);
    } else { // a faint glint, so an attentive player has a clue
      ctx.fillStyle = 'rgba(143, 227, 232, 0.22)';
      ctx.fillRect(x, y, 3, 3);
      ctx.fillRect(x + w - 3, y, 3, 3);
    }
  }
  for (const door of objects.doors) {
    const s = objects.switches[door.switchIndex];
    const [x, y, w, h] = door.rect;
    const [sx, sy, sw, sh] = s.rect;

    // A line along the floor shows which plate works which door.
    ctx.fillStyle = s.pressed ? '#8fe3e8' : '#4a4e59';
    ctx.fillRect(sx + sw, sy + sh + 8, x - sx - sw + w / 2, 3);

    if (door.open) { // only an outline is left
      ctx.strokeStyle = '#8fe3e8';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
    } else {
      ctx.fillStyle = '#a8895a';
      ctx.fillRect(x, y, w, h);
    }
  }
  for (const s of objects.switches) {
    const [x, y, w, h] = s.rect;
    ctx.fillStyle = s.pressed ? '#8fe3e8' : '#a8895a';
    ctx.fillRect(x, s.pressed ? y + h - 3 : y, w, s.pressed ? 3 : h);
  }
}

function drawDebris() {
  ctx.fillStyle = '#c4673c'; // same colour as the hero
  for (const p of debris.pieces) {
    ctx.globalAlpha = Math.min(1, p.life); // fade out during the last second
    ctx.fillRect(p.x, p.y, DEBRIS_SIZE - 0.5, DEBRIS_SIZE - 0.5);
  }
  ctx.globalAlpha = 1;
}

function drawGlow(x, y, radius) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, 'rgba(143, 227, 232, 0.35)');
  glow.addColorStop(1, 'rgba(143, 227, 232, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// This ring is the cursor while a throw is possible.
function drawAimPoint(point) {
  ctx.strokeStyle = ctx.fillStyle = '#d9fbff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillRect(point.x - 1, point.y - 1, 2, 2);
}

function drawPlayer() {
  const { x, y, w, h, facing } = player;
  // Without the orb the hero has only a faint light.
  if (orb.state !== 'held') drawGlow(x + w / 2, y + h / 2, 40);

  ctx.fillStyle = '#c4673c'; // hero
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#15171c'; // eyes
  ctx.fillRect(x + w / 2 + facing * 3 - 5, y + 9, 3, 6);
  ctx.fillRect(x + w / 2 + facing * 3 + 3, y + 9, 3, 6);
}

function drawOrb() {
  const held = orb.state === 'held';
  const x = held ? player.x + player.w / 2 + player.facing * 18 : orb.x;
  const y = held ? player.y + 18 : orb.y;

  const aim = held && input.aiming ? orb.preview() : null;
  // The ring replaces the system cursor; without a path the normal one is back.
  canvas.style.cursor = aim ? 'none' : 'crosshair';
  if (aim) {
    ctx.fillStyle = 'rgba(217, 251, 255, 0.5)';
    for (const p of aim.points) ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    drawAimPoint(aim.point);
  }
  drawGlow(x, y, held ? 90 : config.lightRadius);
  if (orb.state === 'resting') {
    ctx.strokeStyle = 'rgba(143, 227, 232, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, config.lightRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#d9fbff';
  ctx.beginPath();
  ctx.arc(x, y, held ? 7 : orb.r, 0, Math.PI * 2);
  ctx.fill();
}

player.respawn();
canvas.focus();
requestAnimationFrame(frame);
