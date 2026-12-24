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
const levelCompleteOverlay = document.getElementById('level-complete-overlay');
const gameOverOverlay = document.getElementById('game-over-overlay');
const hud = document.getElementById('hud');
const hudLevel = document.getElementById('hud-level');
const hudTimer = document.getElementById('hud-timer');
const timerBadge = document.querySelector('.timer-badge');
const batteryFill1 = document.getElementById('battery-fill-1');
const batteryFill2 = document.getElementById('battery-fill-2');

const playBtn = document.getElementById('play-btn');
const howToPlayBtn = document.getElementById('how-to-play-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalOkBtn = document.getElementById('modal-ok-btn');
const retryBtn = document.getElementById('retry-btn');

// Level Timer Configuration (Level 2 gameplay not implemented yet)
const LEVEL_TIMERS = {
  1: 60,
  2: 30
};

// Input State
const keys = {
  ArrowLeft: false,
  ArrowRight: false,
  ArrowUp: false,
  KeyA: false,
  KeyD: false,
  Space: false
};

// Game State
const gameState = {
  mode: 'welcome', // 'welcome' | 'playing' | 'completed' | 'gameover'
  level: 1,
  timeLeft: LEVEL_TIMERS[1],
  lastTimestamp: 0,
  elapsed: 0,
  joltTimer: 3.5,
  joltFlash: 0
};

// Decorative Gears
const gears = [
  { x: 140, y: 150, radius: 52, teeth: 12, speed: 0.4, color: '#c4933f' },
  { x: 225, y: 205, radius: 36, teeth: 9, speed: -0.58, color: '#a8782d' },
  { x: 930, y: 140, radius: 60, teeth: 14, speed: -0.35, color: '#b58435' },
  { x: 845, y: 210, radius: 34, teeth: 8, speed: 0.62, color: '#d4a84f' },
  { x: 540, y: 110, radius: 42, teeth: 10, speed: 0.45, color: '#9c6e27' }
];

// Static Wooden Platforms
const platforms = [
  { x: 70, y: 490, w: 230, h: 24 },
  { x: 780, y: 480, w: 250, h: 24 },
  { x: 190, y: 345, w: 160, h: 20 },
  { x: 730, y: 335, w: 170, h: 20 }
];

// Tilting Bridge Platform (responds to gyroscope)
const tiltingPlatform = {
  cx: 540,
  cy: 430,
  w: 250,
  h: 22,
  angle: 0.22, // Starts tilted; player must stabilize near 0
  targetStability: 0, // 0 to 1
  unlocked: false
};

// Two-Node Gyroscope
const gyroscope = {
  x: 540,
  y: 190,
  outerAngle: 0,
  innerAngle: 0,
  controlAngle: 0.22
};

// Exit Door (on the right platform)
const exitDoor = {
  x: 945,
  y: 410,
  w: 44,
  h: 70
};

// Floating Dust Motes
const dustMotes = Array.from({ length: 28 }, () => ({
  x: Math.random() * WIDTH,
  y: Math.random() * HEIGHT,
  r: 1 + Math.random() * 2.2,
  speedY: -0.15 - Math.random() * 0.25,
  alpha: 0.2 + Math.random() * 0.45
}));

// Cuckoo Bird Character
const cuckoo = {
  x: 150,
  y: 490,
  vx: 0,
  vy: 0,
  facing: 1,
  onGround: false,
  dashTimer: 0,
  battery: 2.0, // Dual-battery: 0.0 to 2.0 (two cells of 1.0 each)
  maxBattery: 2.0
};

// Event Listeners
playBtn.addEventListener('click', startGame);
retryBtn.addEventListener('click', resetLevel1);
howToPlayBtn.addEventListener('click', () => instructionsModal.classList.remove('hidden'));
closeModalBtn.addEventListener('click', () => instructionsModal.classList.add('hidden'));
modalOkBtn.addEventListener('click', () => instructionsModal.classList.add('hidden'));

window.addEventListener('keydown', (e) => {
  if (e.code in keys) {
    keys[e.code] = true;
    if (e.code === 'Space' && gameState.mode === 'playing') {
      e.preventDefault();
      triggerDash();
    }
  }
  if (e.code === 'KeyR' && (gameState.mode === 'playing' || gameState.mode === 'gameover')) {
    resetLevel1();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) {
    keys[e.code] = false;
  }
});

function startGame() {
  welcomeScreen.classList.add('hidden');
  instructionsModal.classList.add('hidden');
  hud.classList.remove('hidden');
  resetLevel1();
}

function resetLevel1() {
  gameState.mode = 'playing';
  gameState.level = 1;
  gameState.timeLeft = LEVEL_TIMERS[1];
  gameState.joltTimer = 3.5;
  gameState.joltFlash = 0;

  cuckoo.x = 150;
  cuckoo.y = 490;
  cuckoo.vx = 0;
  cuckoo.vy = 0;
  cuckoo.facing = 1;
  cuckoo.onGround = false;
  cuckoo.dashTimer = 0;
  cuckoo.battery = 2.0;

  gyroscope.controlAngle = 0.22;
  tiltingPlatform.angle = 0.22;
  tiltingPlatform.targetStability = 0;
  tiltingPlatform.unlocked = false;

  levelCompleteOverlay.classList.add('hidden');
  gameOverOverlay.classList.add('hidden');
  updateHud();
}

function triggerDash() {
  if (cuckoo.dashTimer <= 0 && cuckoo.battery >= 0.35) {
    cuckoo.dashTimer = 0.18;
    const dir = keys.ArrowLeft ? -1 : keys.ArrowRight ? 1 : cuckoo.facing;
    cuckoo.facing = dir;
    cuckoo.vx = dir * 560;
    cuckoo.battery = Math.max(0, cuckoo.battery - 0.5);
    updateHud();
  }
}

function updateHud() {
  hudLevel.textContent = gameState.level;
  hudTimer.textContent = `${Math.ceil(gameState.timeLeft)}s`;
  if (gameState.timeLeft <= 10) {
    timerBadge.classList.add('warning');
  } else {
    timerBadge.classList.remove('warning');
  }

  // Dual-battery gauge
  const cell1 = Math.min(1, Math.max(0, cuckoo.battery));
  const cell2 = Math.min(1, Math.max(0, cuckoo.battery - 1));
  batteryFill1.style.width = `${cell1 * 100}%`;
  batteryFill2.style.width = `${cell2 * 100}%`;
  batteryFill1.style.backgroundColor = cell1 < 0.3 ? '#ff6b57' : '#69c96d';
  batteryFill2.style.backgroundColor = cell2 < 0.3 ? '#ff6b57' : '#69c96d';
}

function updateGameplay(dt) {
  // Timer
  gameState.timeLeft = Math.max(0, gameState.timeLeft - dt);
  if (gameState.timeLeft <= 0) {
    gameState.mode = 'gameover';
    gameOverOverlay.classList.remove('hidden');
    updateHud();
    return;
  }

  // Gyroscope rotation via A / D
  const gyroSpeed = 0.9;
  if (keys.KeyA) gyroscope.controlAngle -= gyroSpeed * dt;
  if (keys.KeyD) gyroscope.controlAngle += gyroSpeed * dt;
  gyroscope.controlAngle = Math.max(-0.45, Math.min(0.45, gyroscope.controlAngle));

  // External Jolts that temporarily disturb platform balance
  gameState.joltTimer -= dt;
  if (gameState.joltTimer <= 0) {
    gameState.joltTimer = 4.0 + Math.random() * 2.5;
    gameState.joltFlash = 0.45;
    const joltImpulse = (Math.random() < 0.5 ? -1 : 1) * (0.14 + Math.random() * 0.08);
    tiltingPlatform.angle = Math.max(-0.45, Math.min(0.45, tiltingPlatform.angle + joltImpulse));
  }
  if (gameState.joltFlash > 0) {
    gameState.joltFlash = Math.max(0, gameState.joltFlash - dt);
  }

  // Tilting platform smoothly follows gyroscope control
  tiltingPlatform.angle += (gyroscope.controlAngle - tiltingPlatform.angle) * Math.min(1, dt * 5);

  // Check stabilization to unlock exit
  if (!tiltingPlatform.unlocked) {
    if (Math.abs(tiltingPlatform.angle) <= 0.07) {
      tiltingPlatform.targetStability = Math.min(1, tiltingPlatform.targetStability + dt * 0.65);
      if (tiltingPlatform.targetStability >= 1) {
        tiltingPlatform.unlocked = true;
      }
    } else {
      tiltingPlatform.targetStability = Math.max(0, tiltingPlatform.targetStability - dt * 0.25);
    }
  }

  // Battery slow passive recharge
  if (cuckoo.dashTimer <= 0 && cuckoo.battery < cuckoo.maxBattery) {
    cuckoo.battery = Math.min(cuckoo.maxBattery, cuckoo.battery + dt * 0.14);
  }

  // Bird horizontal movement
  if (cuckoo.dashTimer > 0) {
    cuckoo.dashTimer -= dt;
  } else {
    const moveAccel = 1400;
    const maxSpeed = 240;
    if (keys.ArrowLeft) {
      cuckoo.vx -= moveAccel * dt;
      cuckoo.facing = -1;
    } else if (keys.ArrowRight) {
      cuckoo.vx += moveAccel * dt;
      cuckoo.facing = 1;
    } else {
      cuckoo.vx *= Math.pow(0.001, dt);
    }
    cuckoo.vx = Math.max(-maxSpeed, Math.min(maxSpeed, cuckoo.vx));
  }

  // Jump
  if (keys.ArrowUp && cuckoo.onGround) {
    cuckoo.vy = -490;
    cuckoo.onGround = false;
  }

  // Gravity
  cuckoo.vy += 1100 * dt;

  const prevY = cuckoo.y;
  cuckoo.x += cuckoo.vx * dt;
  cuckoo.y += cuckoo.vy * dt;

  // Screen bounds
  cuckoo.x = Math.max(24, Math.min(WIDTH - 24, cuckoo.x));
  if (cuckoo.y > HEIGHT - 48) {
    cuckoo.y = HEIGHT - 48;
    cuckoo.vy = 0;
    cuckoo.onGround = true;
  } else {
    cuckoo.onGround = false;
  }

  // Static platform collisions (one-way from above)
  platforms.forEach((p) => {
    if (
      cuckoo.vy >= 0 &&
      cuckoo.x >= p.x - 10 &&
      cuckoo.x <= p.x + p.w + 10 &&
      prevY <= p.y + 6 &&
      cuckoo.y >= p.y
    ) {
      cuckoo.y = p.y;
      cuckoo.vy = 0;
      cuckoo.onGround = true;
    }
  });

  // Tilting platform collision
  const halfW = tiltingPlatform.w / 2;
  if (
    cuckoo.vy >= 0 &&
    cuckoo.x >= tiltingPlatform.cx - halfW - 8 &&
    cuckoo.x <= tiltingPlatform.cx + halfW + 8
  ) {
    const dx = cuckoo.x - tiltingPlatform.cx;
    const surfaceY = tiltingPlatform.cy + Math.tan(tiltingPlatform.angle) * dx - tiltingPlatform.h / 2;
    if (prevY <= surfaceY + 12 && cuckoo.y >= surfaceY) {
      cuckoo.y = surfaceY;
      cuckoo.vy = 0;
      cuckoo.onGround = true;
      // Gentle slope slide when tilted
      cuckoo.vx += Math.sin(tiltingPlatform.angle) * 260 * dt;
    }
  }

  // Exit door check
  if (
    tiltingPlatform.unlocked &&
    cuckoo.x >= exitDoor.x - 10 &&
    cuckoo.x <= exitDoor.x + exitDoor.w + 10 &&
    cuckoo.y >= exitDoor.y &&
    cuckoo.y <= exitDoor.y + exitDoor.h + 15
  ) {
    gameState.mode = 'completed';
    levelCompleteOverlay.classList.remove('hidden');
    setTimeout(() => {
      if (gameState.mode === 'completed') {
        document.getElementById('level-complete-msg').textContent =
          'Level 2 gameplay is coming in Phase 3! Press R to replay Level 1.';
      }
    }, 2000);
  }

  updateHud();
}

// Drawing Helpers
function drawAtticBackground() {
  const wallGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wallGrad.addColorStop(0, '#2a190e');
  wallGrad.addColorStop(0.55, '#3e2515');
  wallGrad.addColorStop(1, '#24140b');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.strokeStyle = 'rgba(20, 10, 4, 0.35)';
  ctx.lineWidth = 2;
  for (let x = 0; x < WIDTH; x += 75) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }

  ctx.fillStyle = '#2d1a0e';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(WIDTH, 0);
  ctx.lineTo(WIDTH, 70);
  ctx.lineTo(WIDTH / 2, 22);
  ctx.lineTo(0, 70);
  ctx.closePath();
  ctx.fill();

  // Attic Window
  const winX = WIDTH / 2;
  const winY = 190;
  const winR = 72;
  const glow = ctx.createRadialGradient(winX, winY, 10, winX, winY, 220);
  glow.addColorStop(0, 'rgba(245, 220, 155, 0.25)');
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
  ctx.restore();

  // Wooden Floor
  ctx.fillStyle = '#331d10';
  ctx.fillRect(0, HEIGHT - 48, WIDTH, 48);
  ctx.fillStyle = '#5c3820';
  ctx.fillRect(0, HEIGHT - 48, WIDTH, 6);
}

function drawGear(gear, time) {
  ctx.save();
  ctx.translate(gear.x, gear.y);
  ctx.rotate(time * gear.speed);
  ctx.fillStyle = gear.color;
  ctx.strokeStyle = '#5c3c10';
  ctx.lineWidth = 2;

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

  ctx.beginPath();
  ctx.arc(0, 0, gear.radius * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = '#3b2314';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawPendulum(x, y, length, time, phase = 0) {
  const angle = Math.sin(time * 2.1 + phase) * 0.28;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = '#d4a84f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, length);
  ctx.stroke();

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
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#f5e6c8';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#8a5736';
  ctx.stroke();

  ctx.strokeStyle = '#2b1a0e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(time * 0.5) * (radius * 0.65), Math.sin(time * 0.5) * (radius * 0.65));
  ctx.stroke();
  ctx.restore();
}

function drawTwoNodeGyroscope(time) {
  ctx.save();
  ctx.translate(gyroscope.x, gyroscope.y);

  // Outer Gimbal Ring
  ctx.save();
  ctx.rotate(gyroscope.controlAngle + Math.sin(time * 1.5) * 0.05);
  ctx.strokeStyle = '#d4a84f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  // Two Nodes on Outer Ring
  ctx.fillStyle = Math.abs(tiltingPlatform.angle) <= 0.07 ? '#69c96d' : '#ff6b57';
  ctx.beginPath();
  ctx.arc(-56, 0, 7, 0, Math.PI * 2);
  ctx.arc(56, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Inner Gimbal Ring
  ctx.save();
  ctx.rotate(-gyroscope.controlAngle * 1.4 + time * 0.8);
  ctx.strokeStyle = '#f3d27a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 38, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Center Core
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = '#f3d27a';
  ctx.fill();
  ctx.restore();
}

function drawWoodenPlatforms() {
  platforms.forEach((p) => {
    ctx.fillStyle = '#734526';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#9c633b';
    ctx.fillRect(p.x, p.y, p.w, 5);
    ctx.strokeStyle = '#3b2314';
    ctx.lineWidth = 2;
    ctx.strokeRect(p.x, p.y, p.w, p.h);
  });
}

function drawTiltingPlatform() {
  ctx.save();
  ctx.translate(tiltingPlatform.cx, tiltingPlatform.cy);
  ctx.rotate(tiltingPlatform.angle);

  const hw = tiltingPlatform.w / 2;
  const hh = tiltingPlatform.h / 2;
  ctx.fillStyle = tiltingPlatform.unlocked ? '#5a7a42' : '#8a5736';
  ctx.fillRect(-hw, -hh, tiltingPlatform.w, tiltingPlatform.h);
  ctx.strokeStyle = '#d4a84f';
  ctx.lineWidth = 3;
  ctx.strokeRect(-hw, -hh, tiltingPlatform.w, tiltingPlatform.h);

  // Pivot hub
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f3d27a';
  ctx.fill();
  ctx.restore();

  // Stabilization progress bar above tilting platform
  if (!tiltingPlatform.unlocked) {
    ctx.fillStyle = 'rgba(20, 12, 7, 0.75)';
    ctx.fillRect(tiltingPlatform.cx - 60, tiltingPlatform.cy - 42, 120, 10);
    ctx.fillStyle = '#69c96d';
    ctx.fillRect(tiltingPlatform.cx - 58, tiltingPlatform.cy - 40, 116 * tiltingPlatform.targetStability, 6);
  }
}

function drawExitDoor() {
  ctx.save();
  ctx.fillStyle = tiltingPlatform.unlocked ? '#69c96d' : '#4a2c18';
  ctx.strokeStyle = '#d4a84f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h, [22, 22, 0, 0]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2b1a0e';
  ctx.font = 'bold 11px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(tiltingPlatform.unlocked ? 'EXIT' : 'LOCKED', exitDoor.x + exitDoor.w / 2, exitDoor.y - 8);
  ctx.restore();
}

function drawCuckooBird(time) {
  const bob = cuckoo.onGround ? Math.sin(time * 4) * 1.5 : 0;
  ctx.save();
  ctx.translate(cuckoo.x, cuckoo.y + bob);
  ctx.scale(cuckoo.facing, 1);

  // Legs & Shoes
  ctx.strokeStyle = '#d9822b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.lineTo(-8, -2);
  ctx.moveTo(6, -12);
  ctx.lineTo(8, -2);
  ctx.stroke();

  ctx.fillStyle = '#5c2c16';
  ctx.beginPath();
  ctx.ellipse(-10, -2, 7, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(10, -2, 7, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body & Belly
  ctx.fillStyle = '#6da3ce';
  ctx.beginPath();
  ctx.ellipse(0, -26, 20, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f5e6c8';
  ctx.beginPath();
  ctx.ellipse(4, -23, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head & Eye & Beak
  ctx.fillStyle = '#6da3ce';
  ctx.beginPath();
  ctx.arc(8, -45, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1a110b';
  ctx.beginPath();
  ctx.arc(13, -47, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f3a833';
  ctx.beginPath();
  ctx.moveTo(19, -46);
  ctx.lineTo(29, -43);
  ctx.lineTo(19, -40);
  ctx.closePath();
  ctx.fill();

  // Small Hat
  ctx.fillStyle = '#3b2314';
  ctx.fillRect(-3, -59, 22, 4);
  ctx.fillRect(2, -71, 13, 12);
  ctx.fillStyle = '#d4a84f';
  ctx.fillRect(2, -62, 13, 3);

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

// Main Loop
function gameLoop(timestamp) {
  if (!gameState.lastTimestamp) gameState.lastTimestamp = timestamp;
  const dt = Math.min(0.05, (timestamp - gameState.lastTimestamp) / 1000);
  gameState.lastTimestamp = timestamp;
  gameState.elapsed += dt;

  if (gameState.mode === 'playing') {
    updateGameplay(dt);
  }

  ctx.save();
  if (gameState.joltFlash > 0) {
    ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
  }

  drawAtticBackground();
  gears.forEach((g) => drawGear(g, gameState.elapsed));
  drawPendulum(335, 95, 130, gameState.elapsed, 0);
  drawPendulum(760, 85, 145, gameState.elapsed, 1.4);
  drawWallClock(145, 340, 38, gameState.elapsed);
  drawWallClock(960, 355, 42, gameState.elapsed + 2);
  drawTwoNodeGyroscope(gameState.elapsed);
  drawWoodenPlatforms();
  drawTiltingPlatform();
  drawExitDoor();
  drawCuckooBird(gameState.elapsed);
  drawDustMotes();

  ctx.restore();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
