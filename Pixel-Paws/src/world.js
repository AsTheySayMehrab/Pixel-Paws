const canvas = document.getElementById('world');
const ctx = canvas.getContext('2d');
const hint = document.getElementById('hint');
let width = innerWidth;
let height = innerHeight;
let aiming = null;
let pointer = null;
let item = null;
let lastFrame = 0;
let aimFlight = 0;
const gravity = 1120;
const clamp = (n, low, high) => Math.max(low, Math.min(n, high));

function resize() {
  const ratio = Math.min(devicePixelRatio || 1, 2);
  width = innerWidth;
  height = innerHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}
addEventListener('resize', resize);
resize();

function flightTo(target) {
  const dx = target.x - aiming.start.x;
  const dy = target.y - aiming.start.y;
  aimFlight = clamp(Math.sqrt(Math.hypot(dx, dy) / 800), 0.62, 1.48);
  return {
    x: aiming.start.x, y: aiming.start.y,
    vx: dx / aimFlight,
    vy: (dy - 0.5 * gravity * aimFlight * aimFlight) / aimFlight
  };
}

function drawToy(x, y, angle, radius = 13) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = '#d35f72'; ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd2c5'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(-1, 0, radius * .62, -.8, 2.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-radius * .72, -radius * .4); ctx.quadraticCurveTo(0, radius * .1, radius * .72, radius * .42); ctx.stroke();
  ctx.fillStyle = '#a9475c'; ctx.beginPath(); ctx.arc(radius * .84, radius * .64, 2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFood(x, y, angle, radius = 13) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = '#e8a65f'; ctx.beginPath();
  ctx.moveTo(-radius, 0); ctx.lineTo(-radius * .5, -radius * .5); ctx.lineTo(radius * .35, -radius * .38);
  ctx.lineTo(radius, 0); ctx.lineTo(radius * .35, radius * .38); ctx.lineTo(-radius * .5, radius * .5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff0d6'; ctx.fillRect(-radius * .45, -1.5, 3, 3); ctx.fillRect(radius * .05, -1.5, 3, 3);
  ctx.fillStyle = '#bf7850'; ctx.fillRect(-radius * .78, -2, 3, 4);
  ctx.restore();
}

function drawAim() {
  const target = pointer || { x: width * .7, y: height * .45 };
  const origin = flightTo(target);
  ctx.save();
  ctx.setLineDash([3, 8]); ctx.strokeStyle = 'rgba(255,255,255,.92)'; ctx.lineWidth = 2;
  ctx.shadowColor = '#827267'; ctx.shadowBlur = 5;
  ctx.beginPath();
  for (let t = 0; t <= aimFlight; t += .035) {
    const x = origin.x + origin.vx * t;
    const y = origin.y + origin.vy * t + .5 * gravity * t * t;
    if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke(); ctx.setLineDash([]); ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,.46)'; ctx.beginPath(); ctx.arc(target.x, target.y, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(target.x, target.y, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawItem() {
  if (!item) return;
  ctx.save();
  ctx.globalAlpha = item.opacity;
  ctx.fillStyle = 'rgba(72,59,57,.16)'; ctx.beginPath(); ctx.ellipse(item.x + 5, item.y + 16, 11, 3, 0, 0, Math.PI * 2); ctx.fill();
  if (item.kind === 'food') drawFood(item.x, item.y, item.angle);
  else drawToy(item.x, item.y, item.angle);
  if (item.sparkle > 0) {
    ctx.globalAlpha = item.sparkle;
    ctx.fillStyle = '#fff0a9'; ctx.font = '17px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('✦', item.x, item.y - 20);
  }
  ctx.restore();
}

function frame(time) {
  const dt = Math.min((time - (lastFrame || time)) / 1000, .04);
  lastFrame = time;
  ctx.clearRect(0, 0, width, height);
  if (aiming) drawAim();
  if (item) {
    if (!item.landed) {
      item.age += dt;
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.vy += gravity * dt;
      item.angle += item.spin * dt;
      if (item.age >= item.flightTime) {
        item.landed = true;
        item.y = item.target.y;
        item.vy = -Math.max(90, Math.abs(item.vy) * .32);
      }
    } else {
      item.age += dt;
      item.vx *= Math.pow(.35, dt);
      item.x += item.vx * dt;
      item.y += item.vy * dt;
      item.vy += gravity * dt;
      item.angle += item.spin * dt;
      if (item.x < 14 || item.x > width - 14) { item.x = clamp(item.x, 14, width - 14); item.vx *= -.42; }
      if (item.y < 14) { item.y = 14; item.vy = Math.abs(item.vy) * .35; }
      if (item.y >= item.target.y) {
        item.y = item.target.y;
        if (item.bounces < (item.kind === 'food' ? 1 : 3) && Math.abs(item.vy) > 85) {
          item.vy = -Math.abs(item.vy) * (item.kind === 'food' ? .19 : .4);
          item.vx *= .68;
          item.bounces++;
        } else {
          item.vy = 0; item.vx *= Math.pow(.03, dt); item.spin *= Math.pow(.04, dt);
        }
      }
      if (item.kind === 'food' && item.age > item.flightTime + 4) item.opacity = Math.max(0, 1 - (item.age - item.flightTime - 4) * 2.6);
      if (item.kind === 'toy' && item.age > item.flightTime + 6.5) item.opacity = Math.max(0, 1 - (item.age - item.flightTime - 6.5) * 1.5);
      item.sparkle = item.age > item.flightTime ? Math.max(0, 1 - (item.age - item.flightTime) * 1.5) : 0;
      const duration = item.kind === 'food' ? item.flightTime + 4.4 : item.flightTime + 7.3;
      if (item.age > duration) {
        const completedKind = item.kind === 'food' ? 'food' : 'done';
        item = null;
        window.desktop.landed(completedKind);
      }
    }
    if (item) drawItem();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.desktop.onWorldAim((data) => {
  resize();
  lastFrame = 0;
  aiming = data;
  pointer = { x: width * .65, y: height * .45 };
  item = null;
  document.body.style.cursor = 'crosshair';
  hint.innerHTML = `<span>✦</span> Click where Miso should catch the ${data.kind === 'food' ? 'treat' : 'toy'} <small>ESC to cancel</small>`;
  hint.classList.add('show');
});

window.desktop.onWorldFly((data) => {
  if (!aiming) return;
  const target = { x: clamp(data.x, 16, width - 16), y: clamp(data.y, 24, height - 24) };
  const velocity = flightTo(target);
  item = { ...velocity, target, kind: data.kind, age: 0, flightTime: aimFlight, bounces: 0, angle: 0, spin: data.kind === 'food' ? 5 : 10, opacity: 1, sparkle: 0, landed: false };
  aiming = null;
  hint.classList.remove('show');
});

canvas.addEventListener('pointermove', (event) => { if (aiming) pointer = { x: event.clientX, y: event.clientY }; });
canvas.addEventListener('pointerdown', (event) => {
  if (!aiming || event.button !== 0) return;
  event.preventDefault();
  window.desktop.throwTarget({ x: event.clientX, y: event.clientY });
});
canvas.addEventListener('contextmenu', (event) => { event.preventDefault(); window.desktop.cancelAim(); });
addEventListener('keydown', (event) => { if (event.key === 'Escape' && aiming) window.desktop.cancelAim(); });
window.desktop.worldReady();
