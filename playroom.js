const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const start = document.querySelector('#start');
const action = document.querySelector('#action');
const hint = document.querySelector('#hint');
const power = document.querySelector('#power');
const floor = 335;
const feather = 995;
const exit = 2260;
const toys = [
  { x: 410, w: 42, h: 42, art: '🧸' },
  { x: 666, w: 58, h: 38, art: '🚂' },
  { x: 1170, w: 105, h: 87, art: '🧱' },
  { x: 1450, w: 62, h: 45, art: '🚗' },
  { x: 1740, w: 120, h: 82, art: '🧱' },
  { x: 2010, w: 50, h: 40, art: '🏀' },
];

const game = { mode: 'ready', x: 165, lift: 0, velocity: 0, hasFeather: false, gap: 103, hit: 0 };
const held = new Set();
let sprites = [];
let lastTime = 0;

function begin() {
  Object.assign(game, { mode: 'play', x: 165, lift: 0, velocity: 0, hasFeather: false, gap: 103, hit: 0 });
  held.clear();
  start.textContent = 'Restart';
  power.textContent = 'Find the feather';
  hint.textContent = 'Jump over the toys. The feather is up ahead!';
}

function press(key) {
  if (held.has(key)) return;
  held.add(key);
  if (game.mode === 'play' && game.lift === 0) game.velocity = 345;
}

start.addEventListener('click', begin);
addEventListener('keydown', event => {
  if (!['Space', 'ArrowUp'].includes(event.code) || event.target.closest?.('button')) return;
  event.preventDefault();
  if (!event.repeat) press(event.code);
});
addEventListener('keyup', event => held.delete(event.code));
addEventListener('blur', () => held.clear());
action.addEventListener('pointerdown', event => {
  action.setPointerCapture(event.pointerId);
  press(event.pointerId);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  action.addEventListener(event, input => held.delete(input.pointerId));
}
action.addEventListener('keydown', event => {
  if (event.code === 'Space' || event.code === 'Enter') {
    event.preventDefault();
    press(event.code);
  }
});

function finish(won) {
  game.mode = won ? 'won' : 'caught';
  held.clear();
  start.textContent = 'Play again';
  hint.textContent = won ? 'You escaped the playroom!' : 'The cat caught up! Try jumping a little earlier.';
}

function update(dt) {
  if (game.mode !== 'play') return;
  const flying = game.hasFeather && held.size > 0;
  game.velocity = flying ? 245 : game.velocity - 920 * dt;
  game.lift = Math.max(0, Math.min(142, game.lift + game.velocity * dt));
  game.x += (game.hit > 0 ? 115 : 245) * dt;
  game.hit = Math.max(0, game.hit - dt);

  if (!game.hasFeather && game.x >= feather) {
    game.hasFeather = true;
    power.textContent = 'Feather found!';
    hint.textContent = 'Hold Space or Jump / Fly to fly over the block towers.';
  }

  const toy = toys.find(item => Math.abs(game.x - item.x) < item.w / 2 + 10 && game.lift < item.h);
  if (toy && game.hit === 0) {
    game.hit = 0.85;
    game.gap -= 31;
  }
  if (game.gap < 24) finish(false);
  else if (game.x >= exit) finish(true);
}

function block(x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function room(camera) {
  block(0, 0, 900, 420, '#efdcf8');
  for (let x = -(camera * 0.3) % 142; x < 900; x += 142) {
    block(x, 0, 34, 313, '#e8cbed');
    block(x + 20, 77, 76, 56, '#b88ad1');
    block(x + 25, 82, 66, 46, '#ffedc6');
    block(x + 52, 94, 15, 18, '#f29f97');
  }
  block(0, 306, 900, 29, '#ba96cd');
  block(0, 335, 900, 85, '#e5af8f');
  for (let x = -camera % 95; x < 900; x += 95) {
    block(x, 335, 2, 85, '#ce957d');
  }
  block(exit - camera - 29, 230, 72, 105, '#734b98');
  block(exit - camera - 21, 239, 56, 96, '#a77dca');
  block(exit - camera + 22, 283, 7, 7, '#ffe38d');
}

function drawCharacter(image, x, lift, running, time) {
  if (!image) return;
  const frame = Math.floor(time / (running ? 60 : 135)) % 12;
  ctx.drawImage(image, frame * 192, running ? 192 : 0, 192, 192, x - 58, floor - 103 - lift, 116, 116);
}

function draw(time) {
  const camera = Math.max(0, game.x - 235);
  const running = game.mode === 'play';
  room(camera);
  for (const toy of toys) {
    const left = toy.x - camera - toy.w / 2;
    if (toy.art === '🧱') {
      for (let row = 0; row < 3; row++) {
        const height = toy.h / 3;
        const width = toy.w / 3;
        for (let column = 0; column < 3; column++) {
          block(left + column * width, floor - (row + 1) * height, width - 2, height - 2,
            ['#ec8a9d', '#8260b7', '#e6ab58'][(row + column) % 3]);
        }
      }
    } else {
      ctx.font = '45px system-ui';
      ctx.fillText(toy.art, left, floor);
    }
  }
  if (!game.hasFeather) {
    const x = feather - camera;
    const y = 265 + Math.sin(time / 180) * 5;
    ctx.fillStyle = '#ffe8a1';
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '34px system-ui';
    ctx.fillText('🪶', x - 19, y + 12);
  }
  drawCharacter(sprites[0], game.x - game.gap - camera, 0, running, time);
  drawCharacter(sprites[1], game.x - camera, game.lift, running, time);
}

function tick(time) {
  update(Math.min(0.04, (time - lastTime) / 1000));
  lastTime = time;
  draw(time);
  requestAnimationFrame(tick);
}

Promise.all(['cat', 'person'].map(name => {
  const image = new Image();
  image.src = 'sprites/' + name + '-sprites.png';
  return image.decode().then(() => image);
})).then(images => {
  sprites = images;
  start.disabled = false;
  requestAnimationFrame(tick);
}).catch(() => {
  hint.textContent = 'The character sprites could not load. Keep the sprites folder next to index.html and reload.';
});
