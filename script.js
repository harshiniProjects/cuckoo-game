const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const WIDTH = 1100;
const HEIGHT = 618;
canvas.width = WIDTH;
canvas.height = HEIGHT;

// DOM Elements
const welcomeScreen = document.getElementById('welcome-screen');
const instructionsModal = document.getElementById('instructions-modal');
const levelCompleteOverlay = document.getElementById('level-complete-overlay');
const levelCompleteTitle = document.getElementById('level-complete-title');
const levelCompleteMsg = document.getElementById('level-complete-msg');
const playAgainBtn = document.getElementById('play-again-btn');
const gameOverOverlay = document.getElementById('game-over-overlay');
const hud = document.getElementById('hud');
const hudLevel = document.getElementById('hud-level');
const hudTimer = document.getElementById('hud-timer');
const timerBadge = document.querySelector('.timer-badge');
const batteryBadge = document.getElementById('battery-badge');
const batteryFill1 = document.getElementById('battery-fill-1');
const batteryFill2 = document.getElementById('battery-fill-2');
const muteBtn = document.getElementById('mute-btn');
const hudRestartBtn = document.getElementById('hud-restart-btn');

const playBtn = document.getElementById('play-btn');
const howToPlayBtn = document.getElementById('how-to-play-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const modalOkBtn = document.getElementById('modal-ok-btn');
const retryBtn = document.getElementById('retry-btn');

const LEVEL_TIMERS = { 1: 60, 2: 30 };

// Web Audio Synthesizer (Music Box + Clockwork SFX)
const audio = {
  ctx: null,
  muted: false,
  bgmInterval: null,
  noteIndex: 0,
  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },
  playTone(freq, duration = 0.12, type = 'triangle', vol = 0.08) {
    if (this.muted || !this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(vol, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },
  startBgm() {
    this.init();
    if (this.bgmInterval) return;
    const notes = [330, 392, 440, 392, 523, 494, 440, 392];
    this.bgmInterval = setInterval(() => {
      if (gameState.mode === 'playing' && !this.muted) {
        this.playTone(notes[this.noteIndex % notes.length], 0.22, 'sine', 0.035);
        this.noteIndex++;
      }
    }, 450);
  },
  toggleMute() {
    this.muted = !this.muted;
    muteBtn.textContent = this.muted ? '🔇' : '🔊';
  }
};

const keys = {
  ArrowLeft: false,
  ArrowRight: false,
  ArrowUp: false,
  KeyA: false,
  KeyD: false,
  KeyQ: false,
  KeyE: false,
  Space: false
};

const gameState = {
  mode: 'welcome', // 'welcome' | 'playing' | 'completed' | 'gameover'
  level: 1,
  timeLeft: LEVEL_TIMERS[1],
  lastTimestamp: 0,
  elapsed: 0,
  joltTimer: 3.5,
  joltFlash: 0
};

const gears = [
  { x: 140, y: 150, radius: 52, teeth: 12, speed: 0.4, color: '#c4933f' },
  { x: 225, y: 205, radius: 36, teeth: 9, speed: -0.58, color: '#a8782d' },
  { x: 930, y: 140, radius: 60, teeth: 14, speed: -0.35, color: '#b58435' },
  { x: 845, y: 210, radius: 34, teeth: 8, speed: 0.62, color: '#d4a84f' },
  { x: 540, y: 110, radius: 42, teeth: 10, speed: 0.45, color: '#9c6e27' }
];

let platforms = [];
let tiltingPlatforms = [];
let movingWeights = [];

const gyroscope = {
  x: 540,
  y: 180,
  outerControl: 0.22,
  innerControl: -0.24
};

const exitDoor = { x: 945, y: 410, w: 44, h: 70, unlocked: false };

const dustMotes = Array.from({ length: 28 }, () => ({
  x: Math.random() * WIDTH,
  y: Math.random() * HEIGHT,
  r: 1 + Math.random() * 2.2,
  speedY: -0.15 - Math.random() * 0.25,
  alpha: 0.2 + Math.random() * 0.45
}));

const cuckoo = {
  x: 150,
  y: 490,
  vx: 0,
  vy: 0,
  facing: 1,
  onGround: false,
  dashTimer: 0,
  battery: 2.0,
  maxBattery: 2.0,
  hitCooldown: 0
};

// Event Listeners
playBtn.addEventListener('click', () => {
  audio.startBgm();
  welcomeScreen.classList.add('hidden');
  instructionsModal.classList.add('hidden');
  hud.classList.remove('hidden');
  loadLevel(1);
});

muteBtn.addEventListener('click', () => audio.toggleMute());
hudRestartBtn.addEventListener('click', () => loadLevel(gameState.level));
retryBtn.addEventListener('click', () => loadLevel(gameState.level));
playAgainBtn.addEventListener('click', () => loadLevel(1));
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
    loadLevel(gameState.level);
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) keys[e.code] = false;
});

function loadLevel(lvl) {
  gameState.mode = 'playing';
  gameState.level = lvl;
  gameState.timeLeft = LEVEL_TIMERS[lvl];
  gameState.joltTimer = lvl === 1 ? 3.5 : 2.2;
  gameState.joltFlash = 0;

  cuckoo.x = 120;
  cuckoo.y = 490;
  cuckoo.vx = 0;
  cuckoo.vy = 0;
  cuckoo.facing = 1;
  cuckoo.onGround = false;
  cuckoo.dashTimer = 0;
  cuckoo.battery = 2.0;
  cuckoo.hitCooldown = 0;

  exitDoor.unlocked = false;
  levelCompleteOverlay.classList.add('hidden');
  playAgainBtn.classList.add('hidden');
  gameOverOverlay.classList.add('hidden');

  if (lvl === 1) {
    platforms = [
      { x: 70, y: 490, w: 230, h: 24 },
      { x: 780, y: 480, w: 250, h: 24 },
      { x: 190, y: 345, w: 160, h: 20 },
      { x: 730, y: 335, w: 170, h: 20 }
    ];
    gyroscope.outerControl = 0.22;
    gyroscope.innerControl = 0;
    tiltingPlatforms = [
      { cx: 540, cy: 430, w: 250, h: 22, angle: 0.22, stability: 0, ring: 'outer' }
    ];
    movingWeights = [];
    exitDoor.x = 945;
    exitDoor.y = 410;
  } else {
    platforms = [
      { x: 50, y: 500, w: 180, h: 24 },
      { x: 485, y: 445, w: 120, h: 22 },
      { x: 860, y: 470, w: 190, h: 24 }
    ];
    gyroscope.outerControl = 0.25;
    gyroscope.innerControl = -0.25;
    tiltingPlatforms = [
      { cx: 345, cy: 465, w: 190, h: 20, angle: 0.25, stability: 0, ring: 'outer' },
      { cx: 730, cy: 445, w: 190, h: 20, angle: -0.25, stability: 0, ring: 'inner' }
    ];
    movingWeights = [
      { x: 345, y: 260, baseX: 345, baseY: 290, rangeY: 95, speed: 1.9, phase: 0, r: 18 },
      { x: 545, y: 310, baseX: 545, baseY: 310, rangeY: 85, speed: 2.5, phase: 1.7, r: 18 },
      { x: 730, y: 270, baseX: 730, baseY: 280, rangeY: 95, speed: 2.2, phase: 3.1, r: 18 }
    ];
    exitDoor.x = 965;
    exitDoor.y = 400;
  }

  updateHud();
}

function triggerDash() {
  if (cuckoo.dashTimer <= 0 && cuckoo.battery >= 0.35) {
    cuckoo.dashTimer = 0.18;
    const dir = keys.ArrowLeft ? -1 : keys.ArrowRight ? 1 : cuckoo.facing;
    cuckoo.facing = dir;
    cuckoo.vx = dir * 560;
    cuckoo.battery = Math.max(0, cuckoo.battery - 0.5);
    audio.playTone(620, 0.12, 'sawtooth', 0.06);
    updateHud();
  }
}

function updateHud() {
  hudLevel.textContent = gameState.level;
  hudTimer.textContent = `${Math.ceil(gameState.timeLeft)}s`;
  timerBadge.classList.toggle('warning', gameState.timeLeft <= 10);

  const cell1 = Math.min(1, Math.max(0, cuckoo.battery));
  const cell2 = Math.min(1, Math.max(0, cuckoo.battery - 1));
  batteryFill1.style.width = `${cell1 * 100}%`;
  batteryFill2.style.width = `${cell2 * 100}%`;
  batteryFill1.style.backgroundColor = cell1 < 0.35 ? '#ff6b57' : '#69c96d';
  batteryFill2.style.backgroundColor = cell2 < 0.35 ? '#ff6b57' : '#69c96d';
  batteryBadge.classList.toggle('low-battery', cuckoo.battery < 0.5);
}

function updateGameplay(dt) {
  gameState.timeLeft = Math.max(0, gameState.timeLeft - dt);
  if (gameState.timeLeft <= 0) {
    gameState.mode = 'gameover';
    audio.playTone(180, 0.35, 'sawtooth', 0.08);
    gameOverOverlay.classList.remove('hidden');
    updateHud();
    return;
  }

  const gyroSpeed = 0.95;
  if (keys.KeyA) gyroscope.outerControl -= gyroSpeed * dt;
  if (keys.KeyD) gyroscope.outerControl += gyroSpeed * dt;
  gyroscope.outerControl = Math.max(-0.45, Math.min(0.45, gyroscope.outerControl));

  if (keys.KeyQ) gyroscope.innerControl -= gyroSpeed * dt;
  if (keys.KeyE) gyroscope.innerControl += gyroSpeed * dt;
  gyroscope.innerControl = Math.max(-0.45, Math.min(0.45, gyroscope.innerControl));

  gameState.joltTimer -= dt;
  if (gameState.joltTimer <= 0) {
    gameState.joltTimer = gameState.level === 1 ? 4.0 + Math.random() * 2.5 : 2.4 + Math.random() * 1.8;
    gameState.joltFlash = 0.45;
    audio.playTone(110, 0.16, 'square', 0.05);
    tiltingPlatforms.forEach((tp) => {
      const strength = gameState.level === 1 ? 0.14 : 0.22;
      const impulse = (Math.random() < 0.5 ? -1 : 1) * (strength + Math.random() * 0.08);
      tp.angle = Math.max(-0.45, Math.min(0.45, tp.angle + impulse));
    });
  }
  if (gameState.joltFlash > 0) gameState.joltFlash = Math.max(0, gameState.joltFlash - dt);

  let allStabilized = true;
  tiltingPlatforms.forEach((tp) => {
    const target = tp.ring === 'outer' ? gyroscope.outerControl : gyroscope.innerControl;
    tp.angle += (target - tp.angle) * Math.min(1, dt * 5);

    if (!exitDoor.unlocked) {
      if (Math.abs(tp.angle) <= 0.08) {
        tp.stability = Math.min(1, tp.stability + dt * 0.7);
      } else {
        tp.stability = Math.max(0, tp.stability - dt * 0.2);
      }
      if (tp.stability < 1) allStabilized = false;
    }
  });
  if (allStabilized && !exitDoor.unlocked) {
    exitDoor.unlocked = true;
    audio.playTone(784, 0.25, 'triangle', 0.08);
  }

  if (cuckoo.hitCooldown > 0) cuckoo.hitCooldown -= dt;
  movingWeights.forEach((w) => {
    w.y = w.baseY + Math.sin(gameState.elapsed * w.speed + w.phase) * w.rangeY;
    const dx = cuckoo.x - w.x;
    const dy = (cuckoo.y - 26) - w.y;
    if (cuckoo.hitCooldown <= 0 && Math.hypot(dx, dy) < w.r + 18) {
      cuckoo.hitCooldown = 0.6;
      cuckoo.vx = dx >= 0 ? 280 : -280;
      cuckoo.vy = -220;
      audio.playTone(220, 0.14, 'square', 0.07);
    }
  });

  if (cuckoo.dashTimer <= 0 && cuckoo.battery < cuckoo.maxBattery) {
    cuckoo.battery = Math.min(cuckoo.maxBattery, cuckoo.battery + dt * 0.14);
  }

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

  if (keys.ArrowUp && cuckoo.onGround) {
    cuckoo.vy = -490;
    cuckoo.onGround = false;
    audio.playTone(440, 0.1, 'sine', 0.06);
  }

  cuckoo.vy += 1100 * dt;
  const prevY = cuckoo.y;
  cuckoo.x += cuckoo.vx * dt;
  cuckoo.y += cuckoo.vy * dt;

  cuckoo.x = Math.max(24, Math.min(WIDTH - 24, cuckoo.x));
  if (cuckoo.y > HEIGHT - 48) {
    cuckoo.y = HEIGHT - 48;
    cuckoo.vy = 0;
    cuckoo.onGround = true;
  } else {
    cuckoo.onGround = false;
  }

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

  tiltingPlatforms.forEach((tp) => {
    const halfW = tp.w / 2;
    if (cuckoo.vy >= 0 && cuckoo.x >= tp.cx - halfW - 8 && cuckoo.x <= tp.cx + halfW + 8) {
      const dx = cuckoo.x - tp.cx;
      const surfaceY = tp.cy + Math.tan(tp.angle) * dx - tp.h / 2;
      if (prevY <= surfaceY + 12 && cuckoo.y >= surfaceY) {
        cuckoo.y = surfaceY;
        cuckoo.vy = 0;
        cuckoo.onGround = true;
        cuckoo.vx += Math.sin(tp.angle) * 260 * dt;
      }
    }
  });

  if (
    exitDoor.unlocked &&
    cuckoo.x >= exitDoor.x - 10 &&
    cuckoo.x <= exitDoor.x + exitDoor.w + 10 &&
    cuckoo.y >= exitDoor.y &&
    cuckoo.y <= exitDoor.y + exitDoor.h + 15
  ) {
    gameState.mode = 'completed';
    audio.playTone(880, 0.3, 'triangle', 0.09);
    if (gameState.level === 1) {
      levelCompleteTitle.textContent = 'Level 1 Completed!';
      levelCompleteMsg.textContent = 'The attic clockwork is balanced. Advancing to Level 2...';
      levelCompleteOverlay.classList.remove('hidden');
      setTimeout(() => {
        if (gameState.mode === 'completed') loadLevel(2);
      }, 2000);
    } else {
      levelCompleteTitle.textContent = 'You Win!';
      levelCompleteMsg.textContent = 'Congratulations! You mastered the Cuckoo Gyroscope and conquered the Clockmaker\'s Attic!';
      playAgainBtn.classList.remove('hidden');
      levelCompleteOverlay.classList.remove('hidden');
    }
  }

  updateHud();
}

// Drawing Helpers
function drawAtticBackground() {
  const isLvl2 = gameState.level === 2;
  const wallGrad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  wallGrad.addColorStop(0, isLvl2 ? '#161426' : '#2a190e');
  wallGrad.addColorStop(0.55, isLvl2 ? '#271e38' : '#3e2515');
  wallGrad.addColorStop(1, isLvl2 ? '#140f1d' : '#24140b');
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

  ctx.fillStyle = isLvl2 ? '#1d162b' : '#2d1a0e';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(WIDTH, 0);
  ctx.lineTo(WIDTH, 70);
  ctx.lineTo(WIDTH / 2, 22);
  ctx.lineTo(0, 70);
  ctx.closePath();
  ctx.fill();

  const winX = WIDTH / 2;
  const winY = 180;
  const winR = 72;
  const glow = ctx.createRadialGradient(winX, winY, 10, winX, winY, 220);
  glow.addColorStop(0, isLvl2 ? 'rgba(155, 190, 255, 0.25)' : 'rgba(245, 220, 155, 0.25)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(winX - 220, winY - 220, 440, 440);

  ctx.save();
  ctx.beginPath();
  ctx.arc(winX, winY, winR, 0, Math.PI * 2);
  ctx.fillStyle = isLvl2 ? '#121b33' : '#1e2b42';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#4a2c18';
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = isLvl2 ? '#23192e' : '#331d10';
  ctx.fillRect(0, HEIGHT - 48, WIDTH, 48);
  ctx.fillStyle = isLvl2 ? '#4d3559' : '#5c3820';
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

  ctx.save();
  ctx.rotate(gyroscope.outerControl + Math.sin(time * 1.5) * 0.04);
  ctx.strokeStyle = '#d4a84f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  const outerBalanced = tiltingPlatforms[0] && Math.abs(tiltingPlatforms[0].angle) <= 0.08;
  ctx.fillStyle = outerBalanced ? '#69c96d' : '#ff6b57';
  ctx.beginPath();
  ctx.arc(-56, 0, 7, 0, Math.PI * 2);
  ctx.arc(56, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.rotate(gyroscope.innerControl + Math.cos(time * 1.4) * 0.04);
  ctx.strokeStyle = '#f3d27a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 38, 22, 0, 0, Math.PI * 2);
  ctx.stroke();

  const innerBalanced = tiltingPlatforms[1]
    ? Math.abs(tiltingPlatforms[1].angle) <= 0.08
    : outerBalanced;
  ctx.fillStyle = innerBalanced ? '#69c96d' : '#ff6b57';
  ctx.beginPath();
  ctx.arc(-38, 0, 5, 0, Math.PI * 2);
  ctx.arc(38, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#f3d27a';
  ctx.fill();
  ctx.restore();
}

function drawMovingWeights() {
  movingWeights.forEach((w) => {
    ctx.strokeStyle = 'rgba(212, 168, 79, 0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w.baseX, w.baseY - w.rangeY - 12);
    ctx.lineTo(w.baseX, w.baseY + w.rangeY + 12);
    ctx.stroke();

    ctx.fillStyle = '#b83b2b';
    ctx.strokeStyle = '#f3d27a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f3d27a';
    ctx.beginPath();
    ctx.arc(w.x, w.y, 5, 0, Math.PI * 2);
    ctx.fill();
  });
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

function drawTiltingPlatforms() {
  tiltingPlatforms.forEach((tp) => {
    ctx.save();
    ctx.translate(tp.cx, tp.cy);
    ctx.rotate(tp.angle);

    const hw = tp.w / 2;
    const hh = tp.h / 2;
    ctx.fillStyle = exitDoor.unlocked ? '#5a7a42' : '#8a5736';
    ctx.fillRect(-hw, -hh, tp.w, tp.h);
    ctx.strokeStyle = exitDoor.unlocked ? '#69c96d' : '#d4a84f';
    ctx.lineWidth = 3;
    ctx.strokeRect(-hw, -hh, tp.w, tp.h);

    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#f3d27a';
    ctx.fill();
    ctx.restore();

    if (!exitDoor.unlocked) {
      ctx.fillStyle = 'rgba(20, 12, 7, 0.75)';
      ctx.fillRect(tp.cx - 50, tp.cy - 40, 100, 9);
      ctx.fillStyle = '#69c96d';
      ctx.fillRect(tp.cx - 48, tp.cy - 38, 96 * tp.stability, 5);
    } else {
      ctx.fillStyle = '#69c96d';
      ctx.font = 'bold 12px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText('STABLE!', tp.cx, tp.cy - 28);
    }
  });
}

function drawExitDoor() {
  ctx.save();
  ctx.fillStyle = exitDoor.unlocked ? '#69c96d' : '#4a2c18';
  ctx.strokeStyle = '#d4a84f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h, [22, 22, 0, 0]);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#f5e6c8';
  ctx.font = 'bold 11px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(exitDoor.unlocked ? 'EXIT' : 'LOCKED', exitDoor.x + exitDoor.w / 2, exitDoor.y - 8);
  ctx.restore();
}

function drawCuckooBird(time) {
  const walkBob = cuckoo.onGround && Math.abs(cuckoo.vx) > 20 ? Math.sin(time * 16) * 2.5 : Math.sin(time * 4) * 1.2;
  ctx.save();
  ctx.translate(cuckoo.x, cuckoo.y + walkBob);
  ctx.scale(cuckoo.facing, 1);

  if (cuckoo.dashTimer > 0) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#f3d27a';
    ctx.beginPath();
    ctx.ellipse(-18, -26, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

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

  ctx.fillStyle = '#6da3ce';
  ctx.beginPath();
  ctx.ellipse(0, -26, 20, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f5e6c8';
  ctx.beginPath();
  ctx.ellipse(4, -23, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated wing
  ctx.fillStyle = '#4e7a9e';
  ctx.beginPath();
  ctx.ellipse(-5, -26 + Math.sin(time * 10) * 2, 10, 6, -0.2, 0, Math.PI * 2);
  ctx.fill();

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
  drawMovingWeights();
  drawWoodenPlatforms();
  drawTiltingPlatforms();
  drawExitDoor();
  drawCuckooBird(gameState.elapsed);
  drawDustMotes();

  ctx.restore();
  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
