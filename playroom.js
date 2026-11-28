const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const start = document.querySelector('#start');
const overlay = document.querySelector('#overlay');
const message = document.querySelector('#message');
const count = document.querySelector('#count');
const fly = document.querySelector('#fly');
const hint = document.querySelector('#hint');
const fullscreen = document.querySelector('#fullscreen');
const screen = document.querySelector('main');

const pile = { x: 252, y: 153, w: 216, h: 174 };
const pit = { left: 571, right: 623 };
const margin = 16;
const corners = [[230, 131], [490, 131], [490, 349], [230, 349]];
const toys = [
  { x: 135, y: 100, icon: '🧸' },
  { x: 535, y: 104, icon: '🚂' },
  { x: 535, y: 386, icon: '🚗' },
];
const feather = { x: 155, y: 244, icon: '🪶' };
const finish = { x: 632, y: 340, w: 50, h: 100 };
const keys = new Set();
const pointers = new Map();
const game = {};
const sprites = ['cat', 'person'].map(name => {
  const image = new Image();
  image.src = 'sprites/' + name + '-sprites.png';
  return image;
});
let previous = 0;

function reset(mode) {
  Object.assign(game, {
    mode, player: { x: 106, y: 382 }, cat: { x: 53, y: 429 },
    collected: new Set(), hasFeather: false, airborne: false, moving: false, grace: 1.4,
  });
  keys.clear();
  pointers.clear();
  count.textContent = 'Toys 0 / 3';
  fly.textContent = 'Find the feather';
  fly.disabled = true;
  hint.textContent = 'Move with the arrows or WASD. Hold Space or Fly once you find the feather.';
}

reset('ready');
fullscreen.hidden = !document.fullscreenEnabled;

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await screen.requestFullscreen();
  } catch {
    // Embedded browsers may reject fullscreen and can still use the viewport layout.
  }
}

fullscreen.addEventListener('click', toggleFullscreen);
document.addEventListener('fullscreenchange', () => {
  const active = document.fullscreenElement === screen;
  fullscreen.textContent = active ? 'Exit fullscreen' : 'Fullscreen';
  fullscreen.setAttribute('aria-pressed', String(active));
});

start.addEventListener('click', () => {
  if (game.mode === 'ready' && !fullscreen.hidden && !document.fullscreenElement) toggleFullscreen();
  reset('play');
  overlay.hidden = true;
  start.blur();
});

const shortcuts = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' };
function control(code) {
  return shortcuts[code] || code;
}
addEventListener('keydown', event => {
  if (game.mode !== 'play' || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(control(event.code))) return;
  event.preventDefault();
  keys.add(event.code);
});
addEventListener('keyup', event => keys.delete(event.code));
addEventListener('blur', () => {
  keys.clear();
  pointers.clear();
});
for (const button of document.querySelectorAll('[data-key]')) {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, button.dataset.key);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => pointers.delete(event.pointerId));
  }
}

function blocked(x, y) {
  return x > pile.x - margin && x < pile.x + pile.w + margin
    && y > pile.y - margin && y < pile.y + pile.h + margin;
}

function move(actor, dx, dy, throughPile) {
  const x = Math.max(29, Math.min(691, actor.x + dx));
  const y = Math.max(36, Math.min(451, actor.y + dy));
  if (throughPile || !blocked(x, actor.y)) actor.x = x;
  if (throughPile || !blocked(actor.x, y)) actor.y = y;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clearPath(a, b) {
  const steps = Math.ceil(distance(a, b) / 5);
  for (let step = 1; step <= steps; step++) {
    const t = step / steps;
    if (blocked(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
  }
  return true;
}

function chase(dt) {
  const { cat, player } = game;
  if (game.grace > 0) {
    game.grace -= dt;
    return;
  }
  const destination = { x: Math.min(player.x, pit.left - 14), y: player.y };
  const points = [cat, ...corners.map(([x, y]) => ({ x, y })), destination];
  const costs = points.map(() => Infinity);
  const next = [];
  costs[5] = 0;
  // Relax the tiny visibility graph backwards from Violet.
  for (let pass = 0; pass < 5; pass++) {
    for (let i = 0; i < 5; i++) {
      for (let j = 1; j < 6; j++) {
        const cost = costs[j] + distance(points[i], points[j]);
        if (cost < costs[i] && clearPath(points[i], points[j])) {
          costs[i] = cost;
          next[i] = points[j];
        }
      }
    }
  }
  const target = next[0];
  if (!target) return;
  const range = distance(cat, target);
  if (range < 0.1) return;
  const travel = Math.min(range, 108 * dt);
  move(cat, (target.x - cat.x) * travel / range, (target.y - cat.y) * travel / range, false);
}

function complete(outcome, text) {
  game.mode = outcome;
  message.textContent = text;
  start.textContent = 'Play again';
  overlay.hidden = false;
  start.focus();
}

function update(dt) {
  if (game.mode !== 'play') return;
  const input = new Set([...Array.from(keys, control), ...pointers.values()]);
  const { player, cat } = game;
  const dx = Number(input.has('ArrowRight')) - Number(input.has('ArrowLeft'));
  const dy = Number(input.has('ArrowDown')) - Number(input.has('ArrowUp'));
  game.airborne = game.hasFeather && (input.has('Space') || blocked(player.x, player.y));
  game.moving = Boolean(dx || dy);
  const step = (game.airborne ? 225 : 195) * dt / (Math.hypot(dx, dy) || 1);
  move(player, dx * step, dy * step, game.airborne);
  if (!game.airborne && player.x >= pit.left && player.x < pit.right) {
    complete('fell', 'Violet fell into the pit! Grab the feather and hold Fly all the way across.');
    return;
  }

  for (const toy of toys) {
    if (game.collected.has(toy) || distance(player, toy) >= 30) continue;
    game.collected.add(toy);
    count.textContent = 'Toys ' + game.collected.size + ' / 3';
    if (game.collected.size === toys.length) hint.textContent = 'All toys found! Use the feather to fly over the pit.';
  }
  if (!game.hasFeather && distance(player, feather) < 30) {
    game.hasFeather = true;
    fly.disabled = false;
    fly.textContent = 'Hold to fly';
    if (game.collected.size < toys.length) hint.textContent = 'Feather found! Hold Fly or Space to cross the blocks and the pit.';
  }

  chase(dt);
  if (!game.airborne && distance(player, cat) < 25) complete('caught', 'The cat caught up! Give the playroom another try.');
  else if (game.collected.size === toys.length && player.x >= finish.x
    && player.x <= finish.x + finish.w && player.y >= finish.y && player.y <= finish.y + finish.h) {
    complete('won', 'You won! All three toys made it across.');
  }
}

function box(x, y, w, h, color, radius = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, radius);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}

function label(text, x, y, size, color) {
  ctx.font = 'bold ' + size + 'px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function room() {
  box(0, 0, 720, 480, '#9471ad', 22);
  box(13, 13, 694, 454, '#f6dfc4', 15);
  for (let y = 26; y < 460; y += 29) box(17, y, 686, 1, '#e9c7b2');
  box(pit.left, 13, pit.right - pit.left, 454, '#251836');
  box(pit.left, 13, 10, 454, '#684766');
  box(pit.right - 8, 13, 8, 454, '#4b3057');
  for (let y = 26; y < 456; y += 34) {
    box(pit.left, y, 6, 12, '#f7c477', 2);
    box(pit.right - 6, y, 6, 12, '#f7c477', 2);
  }
  label('PIT', (pit.left + pit.right) / 2, 320, 14, '#ffe5ba');
  box(193, 109, 334, 262, '#ae91d5', 32);
  box(201, 117, 318, 246, '#cbb0e8', 27);
  box(247, 150, 226, 186, '#7950a0', 14);
  const colors = ['#e989a0', '#ffcd78', '#79c4b7', '#bb98ee'];
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 4; column++) {
      const x = 253 + column * 54;
      const y = 153 + row * 58;
      box(x, y, 52, 56, colors[(row + column) % colors.length], 7);
      box(x + 8, y + 7, 36, 4, '#ffffff75', 2);
    }
  }
  const unlocked = game.collected.size === toys.length;
  const cell = 10;
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 5; x++) {
      box(finish.x + x * cell, finish.y + y * cell, cell, cell,
        (x + y) % 2 ? '#fff7e4' : unlocked ? '#397b64' : '#715886');
    }
  }
  label(unlocked ? 'FINISH!' : 'FINISH', 657, 322, 15, '#4a2c62');
}

function pickup(item, time, index) {
  const bob = Math.sin(time / 250 + index) * 3;
  box(item.x - 22, item.y - 22 + bob, 44, 44, '#fff7e4', 22);
  label(item.icon, item.x, item.y + bob + 1, 28, '#4a2c62');
}

function character(image, actor, moving, lift, time, fallback) {
  box(actor.x - 15, actor.y - 5, 30, 10, '#44265645', 5);
  if (!image.complete || !image.naturalWidth) {
    label(fallback, actor.x, actor.y - 19 - lift, 32, '#4a2c62');
    return;
  }
  const frame = Math.floor(time / (moving ? 60 : 135)) % 12;
  ctx.drawImage(image, frame * 192, moving ? 192 : 0, 192, 192, actor.x - 36, actor.y - 61 - lift, 72, 72);
}

function tick(time) {
  update(Math.min(0.035, (time - previous) / 1000));
  previous = time;
  room();
  toys.forEach((toy, index) => {
    if (!game.collected.has(toy)) pickup(toy, time, index);
  });
  if (!game.hasFeather) pickup(feather, time, 3);
  character(sprites[0], game.cat, game.mode === 'play' && game.grace <= 0, 0, time, '🐱');
  if (game.mode !== 'fell') {
    character(sprites[1], game.player, game.mode === 'play' && game.moving, game.airborne ? 27 : 0, time, '👧');
  }
  requestAnimationFrame(tick);
}

start.disabled = false;
requestAnimationFrame(tick);
