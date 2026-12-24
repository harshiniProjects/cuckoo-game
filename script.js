const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

// Virtual resolution for consistent 16:9 rendering
const WIDTH = 1100;
const HEIGHT = 618;
canvas.width = WIDTH;
canvas.height = HEIGHT;

// DOM Elements
const welcomeScreen = document.getElementById('welcome-screen');
const instructionsModal = document.getElementById('instructions-modal');
const hud = document.getElementById('hud');
const hudLevel = document.getElementById('hud-level');
const hudTimer = document.getElementById('hud-timer');
const timerBadge = document.querySelector('.timer-badge');

const playBtn = document.getElementById('play-btn');
const howToPlayBtn = document.getElementById('how-to-play-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalOkBtn = document.getElementById('modal-ok-btn');

// Level Timer Configuration (Level 2 gameplay not implemented in Phase 1)
const LEVEL_TIMERS = {
  1: 60,
  2: 30
};

// Game State
const gameState = {
  mode: 'welcome', // 'welcome' | 'playing'
  level: 1,
  timeLeft: LEVEL_TIMERS[1],
  lastTimestamp: 0,
  elapsed: 0
};

// Decorative Gears
const gears = [
  { x: 140, y: 150, radius: 52, teeth: 12, speed: 0.4, color: '#c4933f' },
  { x: 225, y: 205, radius: 36, teeth: 9, speed: -0.58, color: '#a8782d' },
  { x: 930, y: 140, radius: 60, teeth: 14, speed: -0.35, color: '#b58435' },
  { x: 845, y: 210, radius: 34, teeth: 8, speed: 0.62, color: '#d4a84f' },
  { x: 540, y: 110, radius: 42, teeth: 10, speed: 0.45, color: '#9c6e27' }
];

// Wooden Platforms
const platforms = [
  { x: 90, y: 490, w: 260, h: 24 },
  { x: 420, y: 420, w: 250, h: 24 },
  { x: 740, y: 480, w: 260, h: 24 },
  { x: 240, y: 310, w: 180, h: 20 },
  { x: 670, y: 295, w: 190, h: 20 }
];

// Floating Dust Motes for Attic Atmosphere
const dustMotes = Array.from({ length: 28 }, () => ({
  x: Math.random() * WIDTH,
  y: Math.random() * HEIGHT,
  r: 1 + Math.random() * 2.2,
  speedY: -0.15 - Math.random() * 0.25,
  alpha: 0.2 + Math.random() * 0.45
}));

// Cuckoo Bird Character (standing on the left wooden platform)
const cuckoo = {
  x: 195,
  y: 490,
  bobOffset: 0
};

// Event Listeners
playBtn.addEventListener('click', startGame);
howToPlayBtn.addEventListener('click', () => {
  instructionsModal.classList.remove('hidden');
});
closeModalBtn.addEventListener('click', () => {
  instructionsModal.classList.add('hidden');
});
modalOkBtn.addEventListener('click', () => {
  instructionsModal.classList.add('hidden');
});

function startGame() {
  gameState.mode = 'playing';
  gameState.level = 1;
  gameState.timeLeft = LEVEL_TIMERS[gameState.level];

  welcomeScreen.classList.add('hidden');
  instructionsModal.classList.add('hidden');
  hud.classList.remove('hidden');
  updateHud();
}

function updateHud() {
  hudLevel.textContent = gameState.level;
  hudTimer.textContent = `${Math.ceil(gameState.timeLeft)}s`;
  if (gameState.timeLeft <= 10) {
    timerBadge.classList.add('warning');
  } else {
    timerBadge.classList.remove('warning');
  }
}

// Drawing Helpers
function drawAtticBackground() {
  // Warm attic wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wallGrad.addColorStop(0, '#2a190e');
  wallGrad.addColorStop(0.55, '#3e2515');
  wallGrad.addColorStop(1, '#24140b');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Vertical wooden planks
  ctx.strokeStyle = 'rgba(20, 10, 4, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < WIDTH; x += 75) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }

  // Slanted attic roof beams
  ctx.fillStyle = '#2d1a0e';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(WIDTH, 0);
  ctx.lineTo(WIDTH, 70);
  ctx.lineTo(WIDTH / 2, 22);
  ctx.lineTo(0, 70);
  ctx.closePath();
  ctx.fill();

  // Attic Window (Moonlight / Warm Glow)
  const winX = WIDTH / 2;
  const winY = 175;
  const winR = 72;

  const glow = ctx.createRadialGradient(winX, winY, 10, winX, winY, 220);
  glow.addColorStop(0, 'rgba(245, 220, 155, 0.28)');
  glow.addColorStop(1, 'rgba(245, 220, 155, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(winX - 220, winY - 220, 440, 440);

  ctx.save();
  ctx.beginPath();
  ctx.arc(winX, winY, winR, 0, Math.PI * 2);
  ctx.fillStyle = '#1e2b42';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#4a2c18';
  ctx.stroke();

  // Window panes
  ctx.strokeStyle = '#4a2c18';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(winX - winR, winY);
  ctx.lineTo(winX + winR, winY);
  ctx.moveTo(winX, winY - winR);
  ctx.lineTo(winX, winY + winR);
  ctx.stroke();
  ctx.restore();

  // Wooden Floor
  ctx.fillStyle = '#331d10';
  ctx.fillRect(0, HEIGHT - 48, WIDTH, 48);
  ctx.fillStyle = '#5c3820';
  ctx.fillRect(0, HEIGHT - 48, WIDTH, 6);
}

function drawGear(gear, time) {
  const angle = time * gear.speed;
  ctx.save();
  ctx.translate(gear.x, gear.y);
  ctx.rotate(angle);

  ctx.fillStyle = gear.color;
  ctx.strokeStyle = '#5c3c10';
  ctx.lineWidth = 2;

  // Gear teeth
  const outerR = gear.radius + 9;
  const innerR = gear.radius;
  const step = (Math.PI * 2) / gear.teeth;

  ctx.beginPath();
  for (let i = 0; i < gear.teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.75;
    ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner hub
  ctx.beginPath();
  ctx.arc(0, 0, gear.radius * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#3b2314';
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#f3d27a';
  ctx.fill();

  ctx.restore();
}

function drawPendulum(x, y, length, time, phase = 0) {
  const angle = Math.sin(time * 2.1 + phase) * 0.28;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Rod
  ctx.strokeStyle = '#d4a84f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, length);
  ctx.stroke();

  // Bob
  ctx.beginPath();
  ctx.arc(0, length, 18, 0, Math.PI * 2);
  ctx.fillStyle = '#f3d27a';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#7a5418';
  ctx.stroke();

  ctx.restore();
}

function drawWallClock(x, y, radius, time) {
  ctx.save();
  ctx.translate(x, y);

  // Clock frame
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#f5e6c8';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#8a5736';
  ctx.stroke();

  // Clock hands
  ctx.strokeStyle = '#2b1a0e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 0.5) * (radius * 0.65), Math.sin(time * 0.5) * (radius * 0.65));
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 2.5) * (radius * 0.8), Math.sin(time * 2.5) * (radius * 0.8));
  ctx.stroke();

  ctx.restore();
}

function drawWoodenPlatforms() {
  platforms.forEach((p) => {
    // Platform body
    ctx.fillStyle = '#734526';
    ctx.fillRect(p.x, p.y, p.w, p.h);

    // Top highlight
    ctx.fillStyle = '#9c633b';
    ctx.fillRect(p.x, p.y, p.w, 5);

    // Border
    ctx.strokeStyle = '#3b2314';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);

    // Brass rivets
    ctx.fillStyle = '#d4a84f';
    ctx.beginPath();
    ctx.arc(p.x + 12, p.y + p.h / 2, 3, 0, Math.PI * 2);
    ctx.arc(p.x + p.w - 12, p.y + p.h / 2, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawCuckooBird(time) {
  const bob = Math.sin(time * 4) * 2.5;
  const x = cuckoo.x;
  const y = cuckoo.y + bob;

  ctx.save();
  ctx.translate(x, y);

  // Legs
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-8, -12);
  ctx.lineTo(-10, -2);
  ctx.moveTo(8, -12);
  ctx.lineTo(10, -2);
  ctx.stroke();

  // Cute little shoes
  ctx.fillStyle = '#5c2c16';
  ctx.beginPath();
  ctx.ellipse(-12, -2, 8, 4.5, 0, 0, Math.PI * 2);
  ctx.ellipse(12, -2, 8, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail feathers
  ctx.fillStyle = '#4e7a9e';
  ctx.beginPath();
  ctx.moveTo(-18, -28);
  ctx.lineTo(-34, -36);
  ctx.lineTo(-28, -20);
  ctx.closePath();
  ctx.fill();

  // Body
  ctx.fillStyle = '#6da3ce';
  ctx.beginPath();
  ctx.ellipse(0, -28, 22, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly patch
  ctx.fillStyle = '#f5e6c8';
  ctx.beginPath();
  ctx.ellipse(4, -24, 13, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing
  ctx.fillStyle = '#4e7a9e';
  ctx.beginPath();
  ctx.ellipse(-6, -27, 11, 7, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#6da3ce';
  ctx.beginPath();
  ctx.arc(8, -48, 14, 0, Math.PI * 2);
  ctx.fill();

  // Eye
  ctx.fillStyle = '#1a110b';
  ctx.beginPath();
  ctx.arc(13, -50, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(14, -51, 1, 0, Math.PI * 2);
  ctx.fill();

  // Beak
  ctx.fillStyle = '#f3a833';
  ctx.beginPath();
  ctx.moveTo(20, -49);
  ctx.lineTo(31, -46);
  ctx.lineTo(20, -43);
  ctx.closePath();
  ctx.fill();

  // Small Clockmaker Hat
  ctx.fillStyle = '#3b2314';
  ctx.fillRect(-4, -63, 24, 4); // Brim
  ctx.fillRect(1, -76, 14, 13); // Crown
  ctx.fillStyle = '#d4a84f';
  ctx.fillRect(1, -66, 14, 3); // Hat band

  ctx.restore();
}

function drawDustMotes() {
  dustMotes.forEach((m) => {
    m.y += m.speedY;
    if (m.y < 0) {
      m.y = HEIGHT;
      m.x = Math.random() * WIDTH;
    }
    ctx.fillStyle = `rgba(245, 226, 175, ${m.alpha})`;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  });
}

// Main Animation Loop
function gameLoop(timestamp) {
  if (!gameState.lastTimestamp) gameState.lastTimestamp = timestamp;
  const dt = (timestamp - gameState.lastTimestamp) / 1000;
  gameState.lastTimestamp = timestamp;
  gameState.elapsed += dt;

  // Only count down timer when Play has been clicked
  if (gameState.mode === 'playing' && gameState.timeLeft > 0) {
    gameState.timeLeft = Math.max(0, gameState.timeLeft - dt);
    updateHud();
  }

  // Render Scene
  drawAtticBackground();
  gears.forEach((g) => drawGear(g, gameState.elapsed));
  drawPendulum(335, 95, 130, gameState.elapsed, 0);
  drawPendulum(760, 85, 145, gameState.elapsed, 1.4);
  drawWallClock(145, 340, 38, gameState.elapsed);
  drawWallClock(960, 355, 42, gameState.elapsed + 2);
  drawWoodenPlatforms();
  drawCuckooBird(gameState.elapsed);
  drawDustMotes();

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
