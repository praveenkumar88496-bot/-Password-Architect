(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // --- Virtual design coordinate system (scales cleanly to any desktop viewport) ---
  const BASE_W = 1280;
  const BASE_H = 720;
  let viewScale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // --- Color palette ---
  const COLORS = {
    bg: '#040914',
    grid: 'rgba(0, 180, 255, 0.08)',
    gridBright: 'rgba(0, 240, 255, 0.16)',
    panelBg: 'rgba(5, 15, 32, 0.82)',
    panelBorder: 'rgba(0, 240, 255, 0.45)',
    cyan: '#00f0ff',
    blue: '#0088ff',
    emerald: '#00ffaa',
    amber: '#ffb800',
    magenta: '#ff3ea5',
    danger: '#ff3355',
    text: '#e8f9ff',
    muted: '#6c95b8',
  };

  // --- Audio Synthesizer (Web Audio API, no external assets) ---
  class CyberAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    playTone(freq, duration = 0.08, type = 'sine', gainVal = 0.06, slideTo = null) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    collect() {
      this.playTone(540 + Math.random() * 140, 0.07, 'triangle', 0.06, 980);
    }

    key() {
      this.playTone(420 + Math.random() * 80, 0.045, 'square', 0.03, 620);
    }

    zap() {
      this.playTone(880, 0.1, 'sawtooth', 0.045, 220);
    }

    pulse() {
      this.playTone(220, 0.35, 'sawtooth', 0.07, 65);
      this.playTone(440, 0.28, 'sine', 0.06, 120);
    }

    hit() {
      this.playTone(135, 0.22, 'sawtooth', 0.08, 45);
    }

    waveClear() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.065), i * 85);
      });
    }

    error() {
      this.playTone(180, 0.12, 'square', 0.04, 120);
    }
  }

  const audio = new CyberAudio();

  // --- Wave Blueprints ---
  const WAVES = [
    {
      name: 'LAYER 01 // TRAINING',
      training: true,
      targetEntropy: 28,
      minLen: 6,
      needUpper: false,
      needLower: true,
      needDigit: true,
      needSymbol: false,
      threatSpeed: 0,
      spawnInterval: 999,
    },
    {
      name: 'LAYER 02 // PERIMETER',
      targetEntropy: 44,
      minLen: 8,
      needUpper: true,
      needLower: true,
      needDigit: true,
      needSymbol: true,
      threatSpeed: 48,
      spawnInterval: 2.3,
    },
    {
      name: 'LAYER 03 // FIREWALL',
      targetEntropy: 56,
      minLen: 10,
      needUpper: true,
      needLower: true,
      needDigit: true,
      needSymbol: true,
      noRepeat: true,
      threatSpeed: 60,
      spawnInterval: 1.9,
    },
    {
      name: 'LAYER 04 // QUANTUM VAULT',
      targetEntropy: 84,
      minLen: 12,
      needUpper: true,
      needLower: true,
      needDigit: true,
      needSymbol: true,
      noRepeat: true,
      threatSpeed: 84,
      spawnInterval: 1.45,
    },
  ];

  const TRAINING_OBJECTIVES = [
    {
      label: 'OBJ 1/3: LOWERCASE + NUMBER',
      minLen: 6,
      targetEntropy: 26,
      needLower: true,
      needUpper: false,
      needDigit: true,
      needSymbol: false,
    },
    {
      label: 'OBJ 2/3: ADD UPPERCASE [A-Z]',
      minLen: 7,
      targetEntropy: 34,
      needLower: true,
      needUpper: true,
      needDigit: true,
      needSymbol: false,
    },
    {
      label: 'OBJ 3/3: ADD SPECIAL [!@#]',
      minLen: 8,
      targetEntropy: 42,
      needLower: true,
      needUpper: true,
      needDigit: true,
      needSymbol: true,
    },
  ];

  const LEVEL2_OBJECTIVES = [
    {
      label: 'OBJ 1/3: PERIMETER KEY',
      minLen: 8,
      targetEntropy: 44,
      needLower: true,
      needUpper: true,
      needDigit: true,
      needSymbol: true,
      noRepeat: false,
      blockerMult: 1.0,
    },
    {
      label: 'OBJ 2/3: NO REPEATS',
      minLen: 10,
      targetEntropy: 56,
      needLower: true,
      needUpper: true,
      needDigit: true,
      needSymbol: true,
      noRepeat: true,
      blockerMult: 1.25,
    },
    {
      label: 'OBJ 3/3: HARDENED CIPHER',
      minLen: 12,
      targetEntropy: 68,
      needLower: true,
      needUpper: true,
      needDigit: true,
      needSymbol: true,
      noRepeat: true,
      blockerMult: 1.5,
    },
  ];

  function getWaveSpec(waveIndex) {
    if (waveIndex === 0) {
      const obj = TRAINING_OBJECTIVES[Math.min(state.trainingObj, TRAINING_OBJECTIVES.length - 1)];
      return {
        ...WAVES[0],
        ...obj,
        name: `LAYER 01 // ${obj.label}`,
      };
    }
    if (waveIndex === 1) {
      const obj = LEVEL2_OBJECTIVES[Math.min(state.level2Obj, LEVEL2_OBJECTIVES.length - 1)];
      return {
        ...WAVES[1],
        ...obj,
        name: `LAYER 02 // ${obj.label}`,
      };
    }
    if (waveIndex < WAVES.length) return WAVES[waveIndex];
    const extra = waveIndex - WAVES.length + 1;
    return {
      name: `LAYER ${String(waveIndex + 1).padStart(2, '0')} // OVERDRIVE`,
      targetEntropy: 84 + extra * 14,
      minLen: Math.min(18, 12 + extra),
      needUpper: true,
      needLower: true,
      needDigit: true,
      needSymbol: true,
      threatSpeed: 84 + extra * 10,
      spawnInterval: Math.max(0.85, 1.45 - extra * 0.12),
    };
  }

  // --- Password analysis helpers ---
  const WEAK_WORDS = ['123456', 'qwerty', 'password', 'admin', 'letmein', '0000', '1111'];
  const THREAT_LABELS = ['123456', 'BRUTE', 'QWERTY', 'CRACK', 'DICT', 'HASH', 'BOTNET', 'PHISH', 'SPRAY', 'FLOOD'];

  function analyzePassword(pwd) {
    const hasLower = /[a-z]/.test(pwd);
    const hasUpper = /[A-Z]/.test(pwd);
    const hasDigit = /[0-9]/.test(pwd);
    const hasSymbol = /[^a-zA-Z0-9]/.test(pwd);
    const len = pwd.length;

    let pool = 0;
    if (hasLower) pool += 26;
    if (hasUpper) pool += 26;
    if (hasDigit) pool += 10;
    if (hasSymbol) pool += 32;

    let entropy = 0;
    if (len > 0 && pool > 0) {
      entropy = len * Math.log2(pool);
      // Penalty for repeated characters
      const uniqueRatio = new Set(pwd.split('')).size / len;
      entropy *= 0.65 + 0.35 * uniqueRatio;
      // Penalty for common weak substrings
      const lower = pwd.toLowerCase();
      if (WEAK_WORDS.some((w) => lower.includes(w))) entropy *= 0.55;
    }

    entropy = Math.round(entropy);

    let tier = 'NONE';
    let color = COLORS.muted;
    if (entropy > 0 && entropy < 30) {
      tier = 'WEAK';
      color = COLORS.danger;
    } else if (entropy >= 30 && entropy < 55) {
      tier = 'MODERATE';
      color = COLORS.amber;
    } else if (entropy >= 55 && entropy < 80) {
      tier = 'STRONG';
      color = COLORS.cyan;
    } else if (entropy >= 80) {
      tier = 'FORTRESS';
      color = COLORS.emerald;
    }

    return { len, hasLower, hasUpper, hasDigit, hasSymbol, entropy, tier, color };
  }

  // --- Digital Rain background ---
  const rainColumns = [];
  const RAIN_GLYPHS = '01ABCDEF#$%&*+<>=/\\';

  function initRain() {
    rainColumns.length = 0;
    const count = 56;
    for (let i = 0; i < count; i++) {
      rainColumns.push({
        x: (i / count) * BASE_W + Math.random() * 14,
        y: Math.random() * BASE_H,
        speed: 45 + Math.random() * 110,
        len: 6 + Math.floor(Math.random() * 14),
        alpha: 0.08 + Math.random() * 0.16,
        chars: Array.from({ length: 20 }, () => RAIN_GLYPHS[Math.floor(Math.random() * RAIN_GLYPHS.length)]),
      });
    }
  }

  const PALETTES = {
    UPPER: { label: 'UPPER', chars: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), color: COLORS.cyan },
    LOWER: { label: 'LOWER', chars: 'abcdefghijklmnopqrstuvwxyz'.split(''), color: COLORS.blue },
    NUM: { label: 'NUM', chars: '0123456789'.split(''), color: COLORS.amber },
    SYM: { label: 'SYM', chars: '!@#$%^&*()-_=+[]{}?'.split(''), color: COLORS.magenta },
  };

  // --- Game state ---
  const state = {
    mode: 'TITLE', // TITLE | INSTRUCTIONS | LEVEL_SELECT | LEVEL1_COMPLETE | LEVEL2_INTRO | PLAYING | WAVE_CLEAR | GAME_OVER
    time: 0,
    elapsedTime: 0,
    levelTimer: 90,
    l1CompleteAnim: 0,
    score: 0,
    highScore: Number(localStorage.getItem('pa_highscore') || 0),
    wave: 0,
    trainingObj: 0,
    level2Obj: 0,
    waveTimer: 0,
    shield: 100,
    maxShield: 100,
    password: '',
    maxPasswordLen: 20,
    maxEntropySeen: 0,
    objMistakes: 0,
    paletteTab: 'UPPER',
    selectedChar: 'A',
    combo: 0,
    spawnTimer: 1.0,
    tokenTimer: 0.6,
    pulseCooldown: 0,
    shake: 0,
    flashAlpha: 0,
    flashColor: COLORS.cyan,
    mouseX: BASE_W / 2,
    mouseY: BASE_H / 2,
    hoveredButton: null,
    hoverAnim: {},
    coreX: 640,
    coreY: 325,
    coreRadius: 56,
    tokens: [],
    threats: [],
    blockers: [],
    blockerCooldown: 0,
    particles: [],
    shockwaves: [],
    floatingTexts: [],
    prevChecks: { len: false, upper: false, lower: false, digit: false, symbol: false },
    buttons: {},
  };

  initRain();

  // --- Resize handler ---
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    viewScale = Math.min(w / BASE_W, h / BASE_H);
    offsetX = (w - BASE_W * viewScale) / 2;
    offsetY = (h - BASE_H * viewScale) / 2;
  }

  window.addEventListener('resize', resize);
  resize();

  // --- Coordinate conversion ---
  function toGameCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - offsetX) / viewScale,
      y: (clientY - rect.top - offsetY) / viewScale,
    };
  }

  // --- Spawners ---
  function spawnParticles(x, y, color, count = 14, speed = 160) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.3 + Math.random() * 0.9) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        size: 1.5 + Math.random() * 3,
        color,
      });
    }
  }

  function spawnFloatingText(x, y, text, color = COLORS.cyan, size = 16) {
    state.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      life: 1.0,
      vy: -42,
    });
  }

  function spawnShockwave(x, y, maxRadius, color = COLORS.cyan, lineWidth = 4) {
    state.shockwaves.push({
      x,
      y,
      radius: 18,
      maxRadius,
      color,
      lineWidth,
      life: 0.55,
      maxLife: 0.55,
    });
  }

  function spawnToken() {
    if (state.tokens.length >= 10) return;
    const kinds = [
      { type: 'UPPER', chars: 'ABCDEFGHJKLMNPQRSTUVWXYZ', color: COLORS.cyan },
      { type: 'LOWER', chars: 'abcdefghijkmnpqrstuvwxyz', color: COLORS.blue },
      { type: 'DIGIT', chars: '23456789', color: COLORS.amber },
      { type: 'SYMBOL', chars: '!@#$%&*?', color: COLORS.magenta },
    ];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    const ch = kind.chars[Math.floor(Math.random() * kind.chars.length)];

    // Spawn in playable ring around the core, avoiding HUD panels
    const side = Math.random() < 0.5 ? -1 : 1;
    const x = state.coreX + side * (165 + Math.random() * 190);
    const y = 135 + Math.random() * 330;

    state.tokens.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 18,
      vy: (Math.random() - 0.5) * 18,
      radius: 22,
      char: ch,
      type: kind.type,
      color: kind.color,
      life: 9 + Math.random() * 4,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function spawnThreat() {
    const spec = getWaveSpec(state.wave);
    const edge = Math.floor(Math.random() * 4);
    let x, y;
    if (edge === 0) {
      x = 260 + Math.random() * 760;
      y = -30;
    } else if (edge === 1) {
      x = BASE_W + 30;
      y = 90 + Math.random() * 460;
    } else if (edge === 2) {
      x = 260 + Math.random() * 760;
      y = BASE_H + 30;
    } else {
      x = -30;
      y = 90 + Math.random() * 460;
    }

    const dx = state.coreX - x;
    const dy = state.coreY - y;
    const dist = Math.hypot(dx, dy) || 1;
    const spd = spec.threatSpeed * (0.85 + Math.random() * 0.35);
    const hp = state.wave >= 2 && Math.random() < 0.28 ? 2 : 1;

    state.threats.push({
      x,
      y,
      vx: (dx / dist) * spd,
      vy: (dy / dist) * spd,
      radius: hp === 2 ? 26 : 20,
      hp,
      maxHp: hp,
      label: THREAT_LABELS[Math.floor(Math.random() * THREAT_LABELS.length)],
      color: hp === 2 ? COLORS.magenta : COLORS.danger,
      angle: Math.atan2(dy, dx),
      pulse: Math.random() * Math.PI * 2,
    });
  }

  // --- Gameplay actions ---
  function startGame(startWave = 0) {
    audio.unlock();
    state.mode = 'PLAYING';
    state.score = 0;
    state.elapsedTime = 0;
    state.wave = startWave;
    state.trainingObj = 0;
    state.level2Obj = 0;
    state.shield = state.maxShield;
    state.password = '';
    state.maxEntropySeen = 0;
    state.objMistakes = 0;
    state.combo = 0;
    state.tokens = [];
    state.threats = [];
    state.particles = [];
    state.shockwaves = [];
    state.floatingTexts = [];
    state.spawnTimer = 0.9;
    state.tokenTimer = 0.4;
    state.prevChecks = { len: false, upper: false, lower: false, digit: false, symbol: false };
    for (let i = 0; i < 4; i++) spawnToken();
    spawnShockwave(state.coreX, state.coreY, 260, COLORS.cyan, 4);
    audio.pulse();
  }

  function appendChar(ch, sourceX = state.coreX, sourceY = 580, isToken = false) {
    if (state.mode === 'PLAYING' && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      state.mode = 'PAUSED';
      audio.key();
      return;
    }

    if (state.mode === 'PAUSED') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        state.mode = 'PLAYING';
        audio.key();
      }
      return;
    }

    if (state.mode !== 'PLAYING') return;
    if (state.password.length >= state.maxPasswordLen) {
      audio.error();
      spawnFloatingText(state.coreX, 540, 'MAX LENGTH REACHED', COLORS.amber, 14);
      return;
    }

    state.password += ch;
    const analysis = analyzePassword(state.password);
    if (analysis.entropy > state.maxEntropySeen) state.maxEntropySeen = analysis.entropy;

    if (isToken) {
      audio.collect();
      state.score += 15;
      spawnFloatingText(sourceX, sourceY - 12, `+${ch}`, COLORS.emerald, 18);
    } else {
      audio.key();
      state.score += 8;
    }

    spawnParticles(sourceX, sourceY, isToken ? COLORS.emerald : COLORS.cyan, isToken ? 16 : 6, 130);
    checkMilestones(analysis);
  }

  function checkMilestones(analysis) {
    const spec = getWaveSpec(state.wave);
    const checks = {
      len: analysis.len >= spec.minLen,
      upper: !spec.needUpper || analysis.hasUpper,
      lower: !spec.needLower || analysis.hasLower,
      digit: !spec.needDigit || analysis.hasDigit,
      symbol: !spec.needSymbol || analysis.hasSymbol,
    };

    let newMilestone = false;
    for (const key of Object.keys(checks)) {
      if (checks[key] && !state.prevChecks[key]) {
        newMilestone = true;
      }
    }
    state.prevChecks = checks;

    if (newMilestone) {
      // Mini firewall pulse clears closest threat(s)
      spawnShockwave(state.coreX, state.coreY, 220, COLORS.emerald, 3);
      state.threats.forEach((t) => {
        const d = Math.hypot(t.x - state.coreX, t.y - state.coreY);
        if (d < 220) {
          t.hp = 0;
          state.score += 40;
          spawnParticles(t.x, t.y, COLORS.cyan, 14, 170);
          spawnFloatingText(t.x, t.y, 'BLOCKED +40', COLORS.cyan, 14);
        }
      });
      state.threats = state.threats.filter((t) => t.hp > 0);
      spawnFloatingText(state.coreX, state.coreY - 82, 'RULE SATISFIED!', COLORS.emerald, 16);
      audio.zap();
    }
  }

  function deployPassword() {
    if (state.mode === 'PLAYING' && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      state.mode = 'PAUSED';
      audio.key();
      return;
    }

    if (state.mode === 'PAUSED') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        state.mode = 'PLAYING';
        audio.key();
      }
      return;
    }

    if (state.mode !== 'PLAYING') return;
    const spec = getWaveSpec(state.wave);
    const analysis = analyzePassword(state.password);

    const noRepeatOk = !spec.noRepeat || (analysis.len > 0 && new Set(state.password.split('')).size === analysis.len);
    const missing = [];
    if (analysis.len < spec.minLen) missing.push(`MIN ${spec.minLen} CHARS`);
    if (spec.needLower && !analysis.hasLower) missing.push('LOWERCASE');
    if (spec.needUpper && !analysis.hasUpper) missing.push('UPPERCASE');
    if (spec.needDigit && !analysis.hasDigit) missing.push('NUMBER');
    if (spec.needSymbol && !analysis.hasSymbol) missing.push('SYMBOL');
    if (spec.noRepeat && !noRepeatOk) missing.push('NO REPEATS');
    if (analysis.entropy < spec.targetEntropy) missing.push(`ENTROPY ${spec.targetEntropy}b`);

    if (missing.length === 0) {
      // Success! Massive Encryption Shockwave & Wave Clear
      const perfectBonus = state.objMistakes === 0 ? 150 : 0;
      const bonus = analysis.entropy * 10 + Math.round(state.shield * 3) + perfectBonus;
      state.score += bonus;
      state.objMistakes = 0;
      if (state.score > state.highScore) {
        state.highScore = state.score;
        localStorage.setItem('pa_highscore', String(state.highScore));
      }

      spawnShockwave(state.coreX, state.coreY, 900, COLORS.emerald, 8);
      spawnShockwave(state.coreX, state.coreY, 640, COLORS.cyan, 5);
      state.threats.forEach((t) => {
        spawnParticles(t.x, t.y, COLORS.emerald, 16, 220);
      });
      state.threats = [];
      state.flashAlpha = 0.35;
      state.flashColor = COLORS.emerald;
      state.shake = 12;
      state.shield = Math.min(state.maxShield, state.shield + 20);

      const perfectTag = perfectBonus > 0 ? ' (NO MISTAKES!)' : '';
      // Advance Level 1 sub-objectives, then show dedicated Level 1 Completion screen
      if (state.wave === 0 && state.trainingObj < TRAINING_OBJECTIVES.length - 1) {
        const doneNum = state.trainingObj + 1;
        state.trainingObj += 1;
        state.password = '';
        state.prevChecks = { len: false, upper: false, lower: false, digit: false, symbol: false };
        spawnFloatingText(state.coreX, state.coreY - 96, `OBJECTIVE ${doneNum}/3 COMPLETE! +${bonus}${perfectTag}`, COLORS.emerald, 19);
        audio.waveClear();
      } else if (state.wave === 0) {
        state.l1CompleteAnim = 0;
        state.mode = 'LEVEL1_COMPLETE';
        audio.waveClear();
      } else if (state.wave === 1 && state.level2Obj < LEVEL2_OBJECTIVES.length - 1) {
        const doneNum = state.level2Obj + 1;
        state.level2Obj += 1;
        state.password = '';
        state.levelTimer = Math.min(90, state.levelTimer + 25);
        state.prevChecks = { len: false, upper: false, lower: false, digit: false, symbol: false };
        const mult = LEVEL2_OBJECTIVES[state.level2Obj].blockerMult;
        state.blockers.forEach((b) => {
          b.vx = Math.sign(b.vx) * Math.min(260, Math.abs(b.vx) * (mult / LEVEL2_OBJECTIVES[doneNum - 1].blockerMult));
          b.vy = Math.sign(b.vy) * Math.min(240, Math.abs(b.vy) * (mult / LEVEL2_OBJECTIVES[doneNum - 1].blockerMult));
        });
        spawnFloatingText(state.coreX, state.coreY - 96, `L2 OBJ ${doneNum}/3 COMPLETE! +25s  +${bonus}${perfectTag}`, COLORS.emerald, 18);
        audio.waveClear();
      } else if (state.wave >= WAVES.length - 1) {
        state.mode = 'VICTORY';
        state.flashAlpha = 0.4;
        state.flashColor = COLORS.emerald;
        audio.waveClear();
      } else {
        state.mode = 'WAVE_CLEAR';
        state.waveTimer = 2.1;
        spawnFloatingText(state.coreX, state.coreY - 96, `ALL RULES MET! +${bonus}${perfectTag}`, COLORS.emerald, 20);
        audio.waveClear();
      }
    } else {
      // Prevent invalid password submission and show red warning feedback
      state.objMistakes += 1;
      audio.error();
      state.shake = 7;
      state.flashAlpha = 0.22;
      state.flashColor = COLORS.danger;
      const preview = missing.slice(0, 2).join(', ') + (missing.length > 2 ? ` +${missing.length - 2}` : '');
      spawnFloatingText(state.coreX, state.coreY - 88, `INVALID: ${preview}`, COLORS.danger, 15);
    }
  }

  function continueToLevel2() {
    audio.unlock();
    state.mode = 'LEVEL2_INTRO';
    state.wave = 1;
    state.password = '';
    state.objMistakes = 0;
    state.levelTimer = 90;
    state.prevChecks = { len: false, upper: false, lower: false, digit: false, symbol: false };
    state.tokens = [];
    state.threats = [];
    audio.key();
  }

  function initBlockers() {
    state.blockers = [
      { x: 380, y: 150, w: 96, h: 18, vx: 130, vy: 0, minX: 290, maxX: 900, color: COLORS.magenta, label: 'FW-H1' },
      { x: 760, y: 420, w: 96, h: 18, vx: -175, vy: 0, minX: 290, maxX: 900, color: COLORS.amber, label: 'FW-H2' },
      { x: 340, y: 210, w: 18, h: 86, vx: 0, vy: 115, minY: 110, maxY: 385, color: COLORS.danger, label: 'V1' },
      { x: 922, y: 260, w: 18, h: 86, vx: 0, vy: -155, minY: 110, maxY: 385, color: COLORS.cyan, label: 'V2' },
      { x: 590, y: 265, w: 72, h: 16, vx: 145, vy: 0, minX: 330, maxX: 880, waveY: 265, waveAmp: 58, waveFreq: 2.6, color: COLORS.emerald, label: 'SIN-1' },
    ];
  }

  function launchLevel2() {
    audio.unlock();
    state.mode = 'PLAYING';
    state.wave = 1;
    state.levelTimer = 90;
    state.spawnTimer = 1.1;
    state.blockerCooldown = 0;
    initBlockers();
    for (let i = 0; i < 4; i++) spawnToken();
    spawnShockwave(state.coreX, state.coreY, 320, COLORS.cyan, 4);
    audio.pulse();
  }

  function clearPassword() {
    state.password = '';
    state.prevChecks = { len: false, upper: false, lower: false, digit: false, symbol: false };
    audio.key();
  }

  // --- Input handling ---
  window.addEventListener('keydown', (e) => {
    if (state.mode === 'TITLE' || state.mode === 'GAME_OVER') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startGame(0);
      }
      return;
    }

    if (state.mode === 'LEVEL1_COMPLETE') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        continueToLevel2();
      }
      return;
    }

    if (state.mode === 'LEVEL2_INTRO') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        launchLevel2();
      }
      return;
    }

    if (state.mode === 'INSTRUCTIONS' || state.mode === 'LEVEL_SELECT') {
      if (e.key === 'Escape') {
        audio.key();
        state.mode = 'TITLE';
      }
      return;
    }

    if (state.mode === 'PLAYING' && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      state.mode = 'PAUSED';
      audio.key();
      return;
    }

    if (state.mode === 'PAUSED') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        state.mode = 'PLAYING';
        audio.key();
      }
      return;
    }

    if (state.mode !== 'PLAYING') return;

    audio.unlock();
    if (e.key === 'Backspace') {
      e.preventDefault();
      state.password = state.password.slice(0, -1);
      state.prevChecks = {
        len: state.password.length >= getWaveSpec(state.wave).minLen,
        upper: !getWaveSpec(state.wave).needUpper || /[A-Z]/.test(state.password),
        lower: !getWaveSpec(state.wave).needLower || /[a-z]/.test(state.password),
        digit: !getWaveSpec(state.wave).needDigit || /[0-9]/.test(state.password),
        symbol: !getWaveSpec(state.wave).needSymbol || /[^a-zA-Z0-9]/.test(state.password),
      };
      audio.key();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      deployPassword();
      return;
    }
    if (e.key === 'Escape') {
      clearPassword();
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (e.key === ' ') {
        e.preventDefault();
        deployPassword();
      } else {
        appendChar(e.key, state.coreX, 600, false);
      }
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const p = toGameCoords(e.clientX, e.clientY);
    state.mouseX = p.x;
    state.mouseY = p.y;
    state.hoveredButton = null;
    for (const [id, rect] of Object.entries(state.buttons)) {
      if (p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h) {
        state.hoveredButton = id;
        break;
      }
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    audio.unlock();
    const p = toGameCoords(e.clientX, e.clientY);
    state.mouseX = p.x;
    state.mouseY = p.y;

    // Check UI buttons first
    for (const [id, rect] of Object.entries(state.buttons)) {
      if (p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h) {
        if (id === 'start' || id === 'restart') startGame(0);
        else if (id === 'replay_level') {
          if (state.wave === 0) startGame(0);
          else if (state.wave === 1) {
            state.shield = state.maxShield;
            state.password = '';
            state.objMistakes = 0;
            state.level2Obj = 0;
            state.tokens = [];
            state.threats = [];
            launchLevel2();
          } else {
            startGame(state.wave);
          }
        }
        else if (id === 'instructions') {
          audio.key();
          state.mode = 'INSTRUCTIONS';
        } else if (id === 'levels') {
          audio.key();
          state.mode = 'LEVEL_SELECT';
        } else if (id === 'back') {
          audio.key();
          state.mode = 'TITLE';
        } else if (id === 'continue_l2') {
          continueToLevel2();
        } else if (id === 'launch_l2') {
          launchLevel2();
        } else if (id.startsWith('level_')) {
          const idx = Number(id.replace('level_', ''));
          startGame(idx);
        } else if (id === 'deploy') deployPassword();
        else if (id === 'add_char') {
          appendChar(state.selectedChar, state.coreX, 530, false);
        } else if (id === 'del_char') {
          if (state.password.length > 0) {
            state.password = state.password.slice(0, -1);
            const spec = getWaveSpec(state.wave);
            state.prevChecks = {
              len: state.password.length >= spec.minLen,
              upper: !spec.needUpper || /[A-Z]/.test(state.password),
              lower: !spec.needLower || /[a-z]/.test(state.password),
              digit: !spec.needDigit || /[0-9]/.test(state.password),
              symbol: !spec.needSymbol || /[^a-zA-Z0-9]/.test(state.password),
            };
            audio.key();
          }
        } else if (id === 'clear') clearPassword();
        else if (id.startsWith('tab_')) {
          const tabKey = id.replace('tab_', '');
          if (PALETTES[tabKey]) {
            state.paletteTab = tabKey;
            state.selectedChar = PALETTES[tabKey].chars[0];
            audio.key();
          }
        } else if (id.startsWith('char_')) {
          const ch = id.slice(5);
          state.selectedChar = ch;
          appendChar(ch, p.x, p.y, false);
        } else if (id === 'pause') {
          audio.key();
          state.mode = state.mode === 'PAUSED' ? 'PLAYING' : 'PAUSED';
        } else if (id === 'resume') {
          audio.key();
          state.mode = 'PLAYING';
        } else if (id === 'mute') audio.muted = !audio.muted;
        return;
      }
    }

    if (state.mode === 'PLAYING' && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      state.mode = 'PAUSED';
      audio.key();
      return;
    }

    if (state.mode === 'PAUSED') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        state.mode = 'PLAYING';
        audio.key();
      }
      return;
    }

    if (state.mode !== 'PLAYING') return;

    // 1. Check clicking a floating character token
    for (let i = state.tokens.length - 1; i >= 0; i--) {
      const t = state.tokens[i];
      if (Math.hypot(p.x - t.x, p.y - t.y) <= t.radius + 10) {
        appendChar(t.char, t.x, t.y, true);
        state.tokens.splice(i, 1);
        return;
      }
    }

    // 2. Check clicking an incoming threat packet (manual firewall zap)
    for (let i = state.threats.length - 1; i >= 0; i--) {
      const th = state.threats[i];
      if (Math.hypot(p.x - th.x, p.y - th.y) <= th.radius + 14) {
        th.hp -= 1;
        spawnParticles(th.x, th.y, th.color, 14, 180);
        audio.zap();
        if (th.hp <= 0) {
          state.score += 30;
          spawnFloatingText(th.x, th.y - 10, '+30', COLORS.cyan, 14);
          state.threats.splice(i, 1);
        } else {
          spawnFloatingText(th.x, th.y - 10, 'HIT!', COLORS.amber, 13);
        }
        return;
      }
    }
  });

  // --- Update loop ---
  function update(dt) {
    state.time += dt;

    // Smooth button hover animations
    for (const id of Object.keys(state.buttons)) {
      const target = state.hoveredButton === id ? 1 : 0;
      const cur = state.hoverAnim[id] || 0;
      state.hoverAnim[id] = cur + (target - cur) * Math.min(1, dt * 14);
    }

    // Update digital rain
    for (const col of rainColumns) {
      col.y += col.speed * dt;
      if (col.y - col.len * 18 > BASE_H) {
        col.y = -Math.random() * 140;
        col.speed = 45 + Math.random() * 110;
      }
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);
    if (state.flashAlpha > 0) state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.4);

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.96;
      pt.vy *= 0.96;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    // Update shockwaves
    for (let i = state.shockwaves.length - 1; i >= 0; i--) {
      const sw = state.shockwaves[i];
      sw.life -= dt;
      const t = 1 - sw.life / sw.maxLife;
      sw.radius = 18 + (sw.maxRadius - 18) * (1 - Math.pow(1 - t, 3));
      if (sw.life <= 0) state.shockwaves.splice(i, 1);
    }

    // Update floating texts
    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.life -= dt * 0.9;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }

    if (state.mode === 'LEVEL1_COMPLETE') {
      state.l1CompleteAnim = Math.min(1, state.l1CompleteAnim + dt * 2.8);
      return;
    }

    if (state.mode === 'WAVE_CLEAR') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) {
        state.wave += 1;
        state.password = '';
        state.prevChecks = { len: false, upper: false, lower: false, digit: false, symbol: false };
        state.mode = 'PLAYING';
        state.tokens = [];
        for (let i = 0; i < 4; i++) spawnToken();
        spawnShockwave(state.coreX, state.coreY, 260, COLORS.cyan, 4);
      }
      return;
    }

    if (state.mode === 'PLAYING' && (e.key === 'p' || e.key === 'P')) {
      e.preventDefault();
      state.mode = 'PAUSED';
      audio.key();
      return;
    }

    if (state.mode === 'PAUSED') {
      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        state.mode = 'PLAYING';
        audio.key();
      }
      return;
    }

    if (state.mode !== 'PLAYING') return;

    state.elapsedTime += dt;
    const spec = getWaveSpec(state.wave);

    // Countdown timer for advanced levels (Level 2+)
    if (!spec.training) {
      state.levelTimer = Math.max(0, state.levelTimer - dt);
      if (state.levelTimer <= 0) {
        state.mode = 'GAME_OVER';
        audio.hit();
        return;
      }
    }

    // Spawn tokens
    state.tokenTimer -= dt;
    if (state.tokenTimer <= 0) {
      spawnToken();
      state.tokenTimer = 1.65;
    }

    // Spawn threats (disabled during beginner training level)
    if (!spec.training) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        spawnThreat();
        state.spawnTimer = spec.spawnInterval;
      }
    }

    // Update tokens
    for (let i = state.tokens.length - 1; i >= 0; i--) {
      const t = state.tokens[i];
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.life -= dt;
      t.phase += dt * 3;
      if (t.x < 290 || t.x > 990) t.vx *= -1;
      if (t.y < 105 || t.y > 495) t.vy *= -1;
      if (t.life <= 0) state.tokens.splice(i, 1);
    }

    // Update moving cyber blockers (Level 2+) & check collision with player cursor drone
    if (state.blockerCooldown > 0) state.blockerCooldown -= dt;
    if (!spec.training && state.blockers.length > 0) {
      for (const b of state.blockers) {
        b.x += b.vx * dt;
        if (b.waveY !== undefined) {
          b.y = b.waveY + Math.sin(state.time * b.waveFreq) * b.waveAmp;
        } else {
          b.y += b.vy * dt;
        }
        if (b.vx !== 0 && (b.x <= b.minX || b.x >= b.maxX)) b.vx *= -1;
        if (b.vy !== 0 && b.waveY === undefined && (b.y <= b.minY || b.y >= b.maxY)) b.vy *= -1;

        // Circle-AABB collision with player's cursor drone (radius 10)
        const pr = 10;
        const nearX = Math.max(b.x, Math.min(state.mouseX, b.x + b.w));
        const nearY = Math.max(b.y, Math.min(state.mouseY, b.y + b.h));
        const dist = Math.hypot(state.mouseX - nearX, state.mouseY - nearY);
        if (dist <= pr && state.blockerCooldown <= 0) {
          state.blockerCooldown = 0.65;
          state.shield = Math.max(0, state.shield - 5);
          state.shake = 8;
          state.flashAlpha = 0.25;
          state.flashColor = COLORS.danger;
          spawnParticles(nearX, nearY, COLORS.danger, 14, 170);
          spawnFloatingText(nearX, nearY - 14, 'BLOCKER HIT -5%', COLORS.danger, 13);
          audio.hit();
        }
      }
    }

    // Update threats
    for (let i = state.threats.length - 1; i >= 0; i--) {
      const th = state.threats[i];
      th.x += th.vx * dt;
      th.y += th.vy * dt;
      th.pulse += dt * 6;

      if (Math.hypot(th.x - state.coreX, th.y - state.coreY) <= state.coreRadius + th.radius - 4) {
        const dmg = th.maxHp === 2 ? 22 : 14;
        state.shield = Math.max(0, state.shield - dmg);
        state.shake = 14;
        state.flashAlpha = 0.35;
        state.flashColor = COLORS.danger;
        spawnParticles(th.x, th.y, COLORS.danger, 22, 220);
        spawnFloatingText(state.coreX, state.coreY - 70, `BREACH -${dmg}%`, COLORS.danger, 18);
        audio.hit();
        state.threats.splice(i, 1);

        if (state.shield <= 0) {
          state.mode = 'GAME_OVER';
          if (state.score > state.highScore) {
            state.highScore = state.score;
            localStorage.setItem('pa_highscore', String(state.highScore));
          }
          break;
        }
      }
    }
  }

  // --- Drawing helpers ---
  function drawPanel(x, y, w, h, borderColor = COLORS.panelBorder, bg = COLORS.panelBg, radius = 10) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = borderColor;
    ctx.shadowColor = borderColor;
    ctx.shadowBlur = 14;
    ctx.stroke();
    ctx.restore();

    // Subtle corner brackets
    const b = 10;
    ctx.strokeStyle = COLORS.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + b); ctx.lineTo(x, y); ctx.lineTo(x + b, y);
    ctx.moveTo(x + w - b, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + b);
    ctx.moveTo(x, y + h - b); ctx.lineTo(x, y + h); ctx.lineTo(x + b, y + h);
    ctx.moveTo(x + w - b, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - b);
    ctx.stroke();
  }

  function drawButton(id, x, y, w, h, label, accent = COLORS.cyan, filled = false) {
    state.buttons[id] = { x, y, w, h };
    const t = state.hoverAnim[id] || 0;
    const scale = 1 + t * 0.03;
    const cx = x + w / 2;
    const cy = y + h / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-w / 2, -h / 2);

    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 9);
    if (filled) {
      ctx.fillStyle = t > 0.5 ? accent : 'rgba(0, 240, 255, 0.22)';
    } else {
      ctx.fillStyle = `rgba(0, 200, 255, ${0.06 + t * 0.2})`;
    }
    ctx.fill();

    // Outer glow & border
    ctx.lineWidth = 1.6 + t * 1.2;
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10 + t * 22;
    ctx.stroke();

    // Animated sheen sweep on hover
    if (t > 0.05) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(0, 0, w, h, 9);
      ctx.clip();
      const sweepX = ((state.time * 220) % (w + 120)) - 60;
      const grad = ctx.createLinearGradient(sweepX - 40, 0, sweepX + 40, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.5, `rgba(255,255,255,${0.22 * t})`);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.font = '700 14px "Orbitron", "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = t > 0.65 ? '#03101e' : '#f0fbff';
    ctx.shadowColor = accent;
    ctx.shadowBlur = t > 0.65 ? 0 : 8;
    ctx.fillText(label, w / 2, h / 2 + 1);
    ctx.restore();
  }

  function drawBackground() {
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    // Subtle radial aura behind the core
    const grad = ctx.createRadialGradient(state.coreX, state.coreY, 20, state.coreX, state.coreY, 520);
    grad.addColorStop(0, 'rgba(0, 140, 255, 0.14)');
    grad.addColorStop(0.5, 'rgba(0, 70, 160, 0.06)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    // Animated cyber grid
    const gridSize = 48;
    const driftY = (state.time * 16) % gridSize;
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= BASE_W; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, BASE_H);
    }
    for (let y = driftY; y <= BASE_H; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(BASE_W, y);
    }
    ctx.stroke();

    // Digital matrix rain
    ctx.font = '13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const col of rainColumns) {
      for (let i = 0; i < col.len; i++) {
        const y = col.y - i * 18;
        if (y < -20 || y > BASE_H + 20) continue;
        const fade = 1 - i / col.len;
        ctx.fillStyle =
          i === 0
            ? `rgba(180, 250, 255, ${col.alpha * 1.4})`
            : `rgba(0, 210, 255, ${col.alpha * fade})`;
        const ch = col.chars[(i + Math.floor(state.time * 4)) % col.chars.length];
        ctx.fillText(ch, col.x, y);
      }
    }
  }

  function drawCore(analysis) {
    const cx = state.coreX;
    const cy = state.coreY;
    const r = state.coreRadius;
    const accent = analysis.entropy > 0 ? analysis.color : COLORS.cyan;

    // Outer rotating dashed ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.time * 0.45);
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.32)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner counter-rotating ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-state.time * 0.75);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;
    ctx.setLineDash([28, 18]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Core hexagon vault
    ctx.save();
    ctx.translate(cx, cy);
    const pulse = 1 + Math.sin(state.time * 3.5) * 0.03;
    ctx.scale(pulse, pulse);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    const coreGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, r);
    coreGrad.addColorStop(0, 'rgba(0, 240, 255, 0.35)');
    coreGrad.addColorStop(1, 'rgba(4, 18, 42, 0.92)');
    ctx.fillStyle = coreGrad;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20;
    ctx.stroke();

    // Entropy readout inside core
    ctx.shadowBlur = 0;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 24px "Orbitron", monospace';
    ctx.fillText(`${analysis.entropy}`, 0, -6);
    ctx.fillStyle = accent;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText('BITS', 0, 16);
    ctx.restore();
  }

  function drawTokens() {
    for (const t of state.tokens) {
      const bob = Math.sin(t.phase) * 3;
      const y = t.y + bob;
      const alpha = Math.min(1, t.life / 1.5);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = t.x + Math.cos(a) * t.radius;
        const py = y + Math.sin(a) * t.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(6, 20, 42, 0.9)';
      ctx.fill();
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 14;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.char, t.x, y + 1);
      ctx.restore();
    }
  }

  function drawBlockers() {
    for (const b of state.blockers) {
      ctx.save();
      ctx.fillStyle = 'rgba(20, 6, 24, 0.88)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 4);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
      ctx.stroke();

      // Animated energy pulse line inside blocker
      ctx.shadowBlur = 0;
      const pulse = 0.45 + 0.45 * Math.sin(state.time * 8);
      ctx.fillStyle = b.color;
      ctx.globalAlpha = pulse;
      if (b.w > b.h) {
        ctx.fillRect(b.x + 6, b.y + b.h / 2 - 2, b.w - 12, 4);
      } else {
        ctx.fillRect(b.x + b.w / 2 - 2, b.y + 6, 4, b.h - 12);
      }
      ctx.restore();
    }
  }

  function drawThreats() {
    for (const th of state.threats) {
      ctx.save();
      ctx.translate(th.x, th.y);
      const scale = 1 + Math.sin(th.pulse) * 0.06;
      ctx.scale(scale, scale);

      // Diamond threat packet
      ctx.beginPath();
      ctx.moveTo(0, -th.radius);
      ctx.lineTo(th.radius * 1.15, 0);
      ctx.lineTo(0, th.radius);
      ctx.lineTo(-th.radius * 1.15, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(40, 6, 18, 0.9)';
      ctx.fill();
      ctx.strokeStyle = th.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = th.color;
      ctx.shadowBlur = 16;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffe5ea';
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(th.label, 0, 1);
      ctx.restore();
    }
  }

  function drawHUD(analysis) {
    const spec = getWaveSpec(state.wave);

    // Format timer: ∞ FREE in training, MM:SS countdown on Level 2+
    const totalSec = Math.ceil(spec.training ? 0 : state.levelTimer);
    const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    const timerStr = `${mins}:${secs}`;

    // Compute overall layer progress (rules met + entropy ratio)
    const specChecks = [
      analysis.len >= spec.minLen,
      !spec.needLower || analysis.hasLower,
      !spec.needUpper || analysis.hasUpper,
      !spec.needDigit || analysis.hasDigit,
      !spec.needSymbol || analysis.hasSymbol,
      analysis.entropy >= spec.targetEntropy,
    ];
    const metCount = specChecks.filter(Boolean).length;
    const progressRatio = Math.min(1, metCount / specChecks.length);
    const progressPct = Math.round(progressRatio * 100);
    const eRatio = Math.min(1, analysis.entropy / spec.targetEntropy);

    // --- TOP HUD BAR (Score | Level | Timer | Password Strength | Progress) ---
    drawPanel(20, 14, 1240, 68, 'rgba(0, 240, 255, 0.5)', 'rgba(4, 12, 26, 0.9)', 10);

    const drawHudDivider = (dx) => {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dx, 26);
      ctx.lineTo(dx, 70);
      ctx.stroke();
    };

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    // 1. SCORE
    ctx.font = '600 10px "Orbitron", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('SCORE', 42, 32);
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText(String(state.score).padStart(6, '0'), 42, 54);
    drawHudDivider(178);

    // 2. LEVEL
    ctx.font = '600 10px "Orbitron", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('LEVEL', 198, 32);
    ctx.font = '700 16px "Orbitron", monospace';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`LVL ${String(state.wave + 1).padStart(2, '0')}`, 198, 54);
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText(spec.name.split('//')[1]?.trim() || 'ACTIVE', 274, 54);
    drawHudDivider(384);

    // 3. TIMER
    ctx.font = '600 10px "Orbitron", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(spec.training ? 'TIMER' : 'COUNTDOWN', 404, 32);
    ctx.font = '700 17px "JetBrains Mono", monospace';
    ctx.fillStyle = spec.training ? COLORS.emerald : state.levelTimer <= 15 ? COLORS.danger : COLORS.amber;
    ctx.fillText(spec.training ? '∞ FREE' : timerStr, 404, 54);
    drawHudDivider(516);

    // 4. PASSWORD STRENGTH
    ctx.font = '600 10px "Orbitron", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('PASSWORD STRENGTH', 536, 32);
    ctx.font = '700 11px "Orbitron", monospace';
    ctx.fillStyle = analysis.color;
    ctx.textAlign = 'right';
    ctx.fillText(analysis.tier, 796, 32);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(0, 35, 70, 0.85)';
    ctx.beginPath();
    ctx.roundRect(536, 46, 260, 14, 4);
    ctx.fill();
    if (eRatio > 0) {
      ctx.save();
      ctx.fillStyle = analysis.color;
      ctx.shadowColor = analysis.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(536, 46, Math.max(8, 260 * eRatio), 14, 4);
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(536, 46, 260, 14, 4);
    ctx.stroke();
    drawHudDivider(818);

    // 5. PROGRESS
    ctx.font = '600 10px "Orbitron", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('LAYER PROGRESS', 838, 32);
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.fillStyle = progressPct === 100 ? COLORS.emerald : COLORS.cyan;
    ctx.textAlign = 'right';
    ctx.fillText(`${progressPct}%  (${metCount}/${specChecks.length})`, 1126, 32);
    ctx.textAlign = 'left';

    ctx.fillStyle = 'rgba(0, 35, 70, 0.85)';
    ctx.beginPath();
    ctx.roundRect(838, 46, 288, 14, 4);
    ctx.fill();
    if (progressRatio > 0) {
      ctx.save();
      const progColor = progressPct === 100 ? COLORS.emerald : COLORS.blue;
      ctx.fillStyle = progColor;
      ctx.shadowColor = progColor;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.roundRect(838, 46, Math.max(8, 288 * progressRatio), 14, 4);
      ctx.fill();
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(838, 46, 288, 14, 4);
    ctx.stroke();

    // Audio & Pause buttons on far right
    drawButton('pause', 1142, 30, 56, 36, state.mode === 'PAUSED' ? '▶' : 'II', COLORS.amber);
    drawButton('mute', 1204, 30, 44, 36, audio.muted ? '✕' : '♪', audio.muted ? COLORS.muted : COLORS.cyan);

    // Beginner-friendly on-screen coaching banner & helpful hints for Level 1 Training
    if (spec.training) {
      let tip = 'HINT: Click LOWER [a-z] below or type lowercase letters';
      if (spec.needLower && !analysis.hasLower) {
        tip = 'HINT: Add at least one lowercase letter (a-z)';
      } else if (spec.needUpper && !analysis.hasUpper) {
        tip = 'HINT: Switch to UPPER [A-Z] and add a capital letter';
      } else if (spec.needDigit && !analysis.hasDigit) {
        tip = 'HINT: Switch to NUM [0-9] and add a number';
      } else if (spec.needSymbol && !analysis.hasSymbol) {
        tip = 'HINT: Switch to SYM [!@#] and add a special character';
      } else if (analysis.len < spec.minLen) {
        tip = `HINT: Add ${spec.minLen - analysis.len} more character(s) to reach ${spec.minLen}`;
      } else if (analysis.entropy < spec.targetEntropy) {
        tip = `HINT: Add more variety to reach ${spec.targetEntropy} bits of entropy`;
      } else if (progressPct === 100) {
        tip = '✓ READY! Click DEPLOY or press ENTER to complete objective';
      }

      const glowPulse = progressPct === 100 ? 0.85 + Math.sin(state.time * 6) * 0.15 : 0.9;
      drawPanel(
        290,
        102,
        700,
        44,
        progressPct === 100 ? COLORS.emerald : COLORS.cyan,
        `rgba(4, 16, 36, ${glowPulse})`,
        8
      );
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.fillStyle = progressPct === 100 ? COLORS.emerald : COLORS.text;
      ctx.fillText(tip, BASE_W / 2, 124);
    }

    // Left Panel: Blueprint Requirements
    drawPanel(24, 98, 238, 280);
    ctx.textAlign = 'left';
    ctx.font = '700 13px "Orbitron", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText('SECURITY SPEC', 42, 126);

    const rules = [
      { label: `MIN ${spec.minLen} CHARS (${analysis.len})`, ok: analysis.len >= spec.minLen },
      { label: `ENTROPY >= ${spec.targetEntropy}b`, ok: analysis.entropy >= spec.targetEntropy },
      { label: 'LOWERCASE [a-z]', ok: !spec.needLower || analysis.hasLower, required: spec.needLower },
      { label: 'UPPERCASE [A-Z]', ok: !spec.needUpper || analysis.hasUpper, required: spec.needUpper },
      { label: 'NUMBER    [0-9]', ok: !spec.needDigit || analysis.hasDigit, required: spec.needDigit },
      { label: 'SPECIAL   [!@#]', ok: !spec.needSymbol || analysis.hasSymbol, required: spec.needSymbol },
    ];
    if (spec.noRepeat) {
      const noRepeatOk = analysis.len > 0 && new Set(state.password.split('')).size === analysis.len;
      rules.push({ label: 'NO REPEATS', ok: noRepeatOk, required: true });
    }

    let ry = 160;
    ctx.font = '600 12px "JetBrains Mono", monospace';
    for (const r of rules) {
      const rowColor = r.ok ? COLORS.emerald : COLORS.danger;
      ctx.fillStyle = r.ok ? 'rgba(0, 255, 170, 0.12)' : 'rgba(255, 51, 85, 0.08)';
      ctx.beginPath();
      ctx.roundRect(36, ry - 12, 214, 24, 5);
      ctx.fill();
      ctx.fillStyle = rowColor;
      ctx.fillText(r.ok ? '✓' : '✗', 46, ry);
      ctx.fillStyle = r.ok ? COLORS.emerald : '#ffd6de';
      ctx.fillText(r.label, 68, ry);
      ry += 30;
    }

    // Right Panel: Shield & Vault Status
    drawPanel(1018, 98, 238, 280);
    ctx.font = '700 13px "Orbitron", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.textAlign = 'left';
    ctx.fillText('VAULT STATUS', 1036, 126);

    // Shield bar
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`SHIELD INTEGRITY: ${Math.round(state.shield)}%`, 1036, 158);
    ctx.fillStyle = 'rgba(0, 40, 80, 0.7)';
    ctx.fillRect(1036, 172, 202, 16);
    const shieldColor = state.shield > 55 ? COLORS.cyan : state.shield > 25 ? COLORS.amber : COLORS.danger;
    ctx.fillStyle = shieldColor;
    ctx.fillRect(1036, 172, 202 * (state.shield / state.maxShield), 16);

    // High score readout
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`HIGH SCORE: ${String(state.highScore).padStart(6, '0')}`, 1036, 218);
    ctx.fillStyle = analysis.color;
    ctx.font = '700 12px "Orbitron", monospace';
    ctx.fillText(`ENTROPY: ${analysis.entropy} / ${spec.targetEntropy}b`, 1036, 250);

    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('• Type keys or click tokens', 1036, 294);
    ctx.fillText('• Click red threats to zap', 1036, 316);
    ctx.fillText('• ENTER/SPACE to deploy', 1036, 338);

    // --- Bottom Center Panel: Interactive Password Construction Interface ---
    drawPanel(180, 492, 920, 212, analysis.color, 'rgba(4, 13, 28, 0.92)', 12);

    // Header row + character-set tabs
    ctx.textAlign = 'left';
    ctx.font = '700 12px "Orbitron", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText('PASSWORD BUILDER', 202, 518);

    const tabKeys = ['UPPER', 'LOWER', 'NUM', 'SYM'];
    let tx = 416;
    for (const tk of tabKeys) {
      const pal = PALETTES[tk];
      const active = state.paletteTab === tk;
      drawButton(`tab_${tk}`, tx, 502, 96, 28, pal.label, pal.color, active);
      tx += 104;
    }

    ctx.textAlign = 'right';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`${state.password.length} / ${state.maxPasswordLen} CHARS`, 1076, 516);

    // Central Password Field
    ctx.fillStyle = 'rgba(2, 8, 20, 0.94)';
    ctx.beginPath();
    ctx.roundRect(200, 538, 520, 46, 6);
    ctx.fill();
    ctx.strokeStyle = analysis.color;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    const displayPwd = state.password || '';
    const cursor = Math.floor(state.time * 2) % 2 === 0 ? '▌' : '';
    ctx.fillText(displayPwd + cursor, 216, 562);

    if (!displayPwd) {
      ctx.font = '400 13px "JetBrains Mono", monospace';
      ctx.fillStyle = 'rgba(108, 149, 184, 0.65)';
      ctx.fillText('Empty password — click characters below or type...', 236, 562);
    }

    // Action Buttons: ADD | DELETE | CLEAR | DEPLOY
    drawButton('add_char', 732, 538, 86, 46, `ADD [${state.selectedChar}]`, COLORS.emerald, false);
    drawButton('del_char', 826, 538, 76, 46, 'DEL ⌫', COLORS.amber, false);
    drawButton('clear', 910, 538, 76, 46, 'CLEAR', COLORS.danger, false);
    drawButton('deploy', 994, 538, 88, 46, 'DEPLOY', analysis.entropy >= spec.targetEntropy ? COLORS.emerald : COLORS.cyan, false);

    // Selectable Character Palette Grid
    const activePal = PALETTES[state.paletteTab];
    const chars = activePal.chars;
    const cols = Math.min(13, chars.length);
    const gap = 6;
    const btnW = Math.floor((880 - gap * (cols - 1)) / cols);
    const btnH = chars.length > 13 ? 34 : 42;
    const startX = 200;
    const startY = 602;

    chars.forEach((ch, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const bx = startX + col * (btnW + gap);
      const by = startY + row * (btnH + 6);
      const isSelected = state.selectedChar === ch;
      drawButton(`char_${ch}`, bx, by, btnW, btnH, ch, isSelected ? COLORS.emerald : activePal.color, isSelected);
    });
  }

  function drawTitleOverlay() {
    ctx.fillStyle = 'rgba(2, 7, 16, 0.58)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    drawPanel(295, 118, 690, 486, COLORS.cyan, 'rgba(4, 14, 32, 0.88)', 16);

    // Subtle status pill
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.emerald;
    ctx.fillText('● SYSTEM ONLINE  //  ENTROPY DEFENSE PROTOCOL', BASE_W / 2, 158);

    // Main title
    ctx.font = '900 48px "Orbitron", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 28 + Math.sin(state.time * 3) * 6;
    ctx.fillText('PASSWORD', BASE_W / 2, 222);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = COLORS.blue;
    ctx.shadowBlur = 20;
    ctx.fillText('ARCHITECT', BASE_W / 2, 276);
    ctx.shadowBlur = 0;

    // Accent divider
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(420, 314);
    ctx.lineTo(860, 314);
    ctx.stroke();

    // Menu buttons with spacing
    drawButton('start', 465, 342, 350, 56, 'PLAY GAME', COLORS.cyan, false);
    drawButton('instructions', 465, 414, 350, 52, 'INSTRUCTIONS', COLORS.blue, false);
    drawButton('levels', 465, 482, 350, 52, 'LEVEL SELECTION', COLORS.emerald, false);

    // Footer best score
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`HIGH SCORE: ${String(state.highScore).padStart(6, '0')}`, BASE_W / 2, 568);
  }

  function drawInstructionsOverlay() {
    ctx.fillStyle = 'rgba(2, 7, 16, 0.72)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    drawPanel(250, 108, 780, 504, COLORS.blue, 'rgba(4, 14, 32, 0.92)', 16);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 30px "Orbitron", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 16;
    ctx.fillText('INSTRUCTIONS', BASE_W / 2, 158);
    ctx.shadowBlur = 0;

    const items = [
      { key: '01  BUILD YOUR PASSWORD', desc: 'Type directly on your keyboard or click floating hex character tokens.' },
      { key: '02  MEET THE SECURITY SPEC', desc: 'Match length, case, digits, symbols, and entropy target in the left panel.' },
      { key: '03  DEFEND THE VAULT CORE', desc: 'Click incoming red/magenta threat packets to zap them before impact.' },
      { key: '04  DEPLOY ENCRYPTION', desc: 'Press ENTER / SPACE or click DEPLOY to unleash a shockwave & clear the layer.' },
      { key: '05  CONTROLS', desc: 'BACKSPACE removes a char  •  ESC clears input  •  SFX button toggles audio.' },
    ];

    ctx.textAlign = 'left';
    let y = 218;
    for (const item of items) {
      ctx.font = '700 14px "Orbitron", monospace';
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText(item.key, 306, y);
      ctx.font = '400 13px "JetBrains Mono", monospace';
      ctx.fillStyle = '#cde6f7';
      ctx.fillText(item.desc, 306, y + 24);
      y += 62;
    }

    drawButton('back', 515, 536, 250, 48, 'BACK TO MENU', COLORS.cyan, false);
  }

  function drawLevelSelectOverlay() {
    ctx.fillStyle = 'rgba(2, 7, 16, 0.72)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    drawPanel(220, 108, 840, 504, COLORS.emerald, 'rgba(4, 14, 32, 0.92)', 16);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 30px "Orbitron", monospace';
    ctx.fillStyle = COLORS.emerald;
    ctx.shadowColor = COLORS.emerald;
    ctx.shadowBlur = 16;
    ctx.fillText('LEVEL SELECTION', BASE_W / 2, 158);
    ctx.shadowBlur = 0;

    ctx.font = '400 13px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('Choose a security layer to begin defense.', BASE_W / 2, 192);

    WAVES.forEach((spec, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = 266 + col * 384;
      const cy = 224 + row * 144;
      const cw = 364;
      const ch = 124;

      const btnId = `level_${idx}`;
      state.buttons[btnId] = { x: cx, y: cy, w: cw, h: ch };
      const t = state.hoverAnim[btnId] || 0;
      const accent = idx === 3 ? COLORS.emerald : idx === 2 ? COLORS.cyan : idx === 1 ? COLORS.blue : COLORS.amber;

      ctx.save();
      ctx.translate(cx + cw / 2, cy + ch / 2);
      ctx.scale(1 + t * 0.025, 1 + t * 0.025);
      ctx.translate(-cw / 2, -ch / 2);
      ctx.beginPath();
      ctx.roundRect(0, 0, cw, ch, 10);
      ctx.fillStyle = `rgba(6, 20, 42, ${0.88 + t * 0.1})`;
      ctx.fill();
      ctx.lineWidth = 1.5 + t * 1.4;
      ctx.strokeStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 8 + t * 20;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.textAlign = 'left';
      ctx.font = '700 14px "Orbitron", monospace';
      ctx.fillStyle = accent;
      ctx.fillText(spec.name, 20, 32);

      const reqs = [
        `LEN >= ${spec.minLen}`,
        `ENTROPY >= ${spec.targetEntropy}b`,
        spec.needUpper ? 'A-Z' : null,
        spec.needLower ? 'a-z' : null,
        spec.needDigit ? '0-9' : null,
        spec.needSymbol ? '!@#' : null,
      ]
        .filter(Boolean)
        .join('  •  ');

      ctx.font = '500 12px "JetBrains Mono", monospace';
      ctx.fillStyle = '#dcefff';
      ctx.fillText(reqs, 20, 68);

      ctx.font = '600 11px "Orbitron", monospace';
      ctx.fillStyle = t > 0.3 ? '#ffffff' : COLORS.muted;
      ctx.fillText('CLICK TO LAUNCH →', 20, 98);
      ctx.restore();
    });

    drawButton('back', 515, 536, 250, 48, 'BACK TO MENU', COLORS.cyan, false);
  }

  function drawVictoryOverlay() {
    ctx.fillStyle = 'rgba(2, 12, 18, 0.8)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    drawPanel(310, 140, 660, 440, COLORS.emerald, 'rgba(4, 20, 32, 0.95)', 16);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText('● ALL SECURITY LAYERS ENCRYPTED', BASE_W / 2, 184);

    ctx.font = '900 42px "Orbitron", monospace';
    ctx.fillStyle = COLORS.emerald;
    ctx.shadowColor = COLORS.emerald;
    ctx.shadowBlur = 24;
    ctx.fillText('VICTORY!', BASE_W / 2, 236);
    ctx.shadowBlur = 0;

    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`FINAL SCORE : ${state.score}`, BASE_W / 2, 304);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText(`BEST SCORE  : ${state.highScore}`, BASE_W / 2, 338);
    ctx.fillStyle = COLORS.emerald;
    ctx.fillText(`MAX ENTROPY : ${state.maxEntropySeen} BITS  |  TIME LEFT: ${Math.ceil(state.levelTimer)}s`, BASE_W / 2, 372);

    drawButton('restart', 390, 438, 230, 52, 'PLAY AGAIN', COLORS.emerald, false);
    drawButton('back', 660, 438, 230, 52, 'MAIN MENU', COLORS.cyan, false);
  }

  function drawGameOverOverlay() {
    ctx.fillStyle = 'rgba(12, 2, 8, 0.72)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    drawPanel(340, 165, 600, 380, COLORS.danger, 'rgba(16, 6, 16, 0.92)', 14);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 38px "Orbitron", monospace';
    ctx.fillStyle = COLORS.danger;
    ctx.shadowColor = COLORS.danger;
    ctx.shadowBlur = 20;
    ctx.fillText('VAULT BREACHED', BASE_W / 2, 238);
    ctx.shadowBlur = 0;

    const reason = state.levelTimer <= 0 && !getWaveSpec(state.wave).training ? 'COUNTDOWN TIMER EXPIRED' : 'SHIELD INTEGRITY DEPLETED';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.amber;
    ctx.fillText(reason, BASE_W / 2, 274);

    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`FINAL SCORE : ${state.score}`, BASE_W / 2, 316);
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText(`BEST SCORE  : ${state.highScore}`, BASE_W / 2, 348);
    ctx.fillStyle = COLORS.emerald;
    ctx.fillText(`MAX ENTROPY : ${state.maxEntropySeen} BITS  |  LAYER ${state.wave + 1}`, BASE_W / 2, 380);

    drawButton('restart', 358, 434, 176, 52, 'RESTART', COLORS.cyan, false);
    drawButton('replay_level', 550, 434, 180, 52, 'REPLAY LEVEL', COLORS.emerald, false);
    drawButton('back', 746, 434, 176, 52, 'MAIN MENU', COLORS.muted, false);
  }

  function drawLevel1CompleteOverlay() {
    const t = state.l1CompleteAnim;
    const ease = 1 - Math.pow(1 - t, 3);

    ctx.save();
    ctx.globalAlpha = ease;
    ctx.fillStyle = 'rgba(2, 12, 18, 0.78)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    ctx.translate(BASE_W / 2, BASE_H / 2);
    const scale = 0.9 + 0.1 * ease;
    ctx.scale(scale, scale);
    ctx.translate(-BASE_W / 2, -BASE_H / 2);

    drawPanel(290, 126, 700, 468, COLORS.emerald, 'rgba(4, 18, 30, 0.94)', 16);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.fillText('● LEVEL 01 // TRAINING PROTOCOL CLEARED', BASE_W / 2, 168);

    ctx.font = '900 36px "Orbitron", monospace';
    ctx.fillStyle = COLORS.emerald;
    ctx.shadowColor = COLORS.emerald;
    ctx.shadowBlur = 22;
    ctx.fillText('CONGRATULATIONS!', BASE_W / 2, 214);
    ctx.shadowBlur = 0;

    ctx.font = '600 15px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`FINAL SCORE: ${state.score}   |   BEST: ${state.highScore}`, BASE_W / 2, 260);

    // Completed objectives list
    ctx.textAlign = 'left';
    let oy = 310;
    TRAINING_OBJECTIVES.forEach((obj) => {
      ctx.fillStyle = 'rgba(0, 255, 170, 0.12)';
      ctx.beginPath();
      ctx.roundRect(356, oy - 15, 568, 32, 6);
      ctx.fill();
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillStyle = COLORS.emerald;
      ctx.fillText(`✓  ${obj.label}  —  COMPLETED`, 378, oy + 1);
      oy += 44;
    });

    drawButton('continue_l2', 455, 474, 370, 56, 'CONTINUE TO LEVEL 2 →', COLORS.emerald, false);
    ctx.restore();
  }

  function drawLevel2IntroOverlay() {
    ctx.fillStyle = 'rgba(2, 7, 16, 0.78)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);

    drawPanel(270, 124, 740, 472, COLORS.amber, 'rgba(10, 14, 28, 0.94)', 16);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 12px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.amber;
    ctx.fillText('⚠ ADVANCED CHALLENGE UNLOCKED', BASE_W / 2, 166);

    ctx.font = '900 32px "Orbitron", monospace';
    ctx.fillStyle = COLORS.cyan;
    ctx.shadowColor = COLORS.cyan;
    ctx.shadowBlur = 18;
    ctx.fillText('LEVEL 2 // PERIMETER', BASE_W / 2, 212);
    ctx.shadowBlur = 0;

    const briefings = [
      { title: 'COUNTDOWN TIMER (90s)', desc: 'You now have 90 seconds to build and deploy a valid password.', color: COLORS.amber },
      { title: 'MOVING THREAT OBSTACLES', desc: 'Red & magenta threat packets approach the core. Click them to zap!', color: COLORS.danger },
      { title: 'STRICTER PASSWORD SPEC', desc: 'Requires 8+ chars, Uppercase, Lowercase, Number, Symbol & 44b entropy.', color: COLORS.emerald },
    ];

    ctx.textAlign = 'left';
    let by = 276;
    for (const b of briefings) {
      ctx.fillStyle = 'rgba(0, 20, 44, 0.75)';
      ctx.beginPath();
      ctx.roundRect(330, by - 18, 620, 58, 8);
      ctx.fill();
      ctx.font = '700 14px "Orbitron", monospace';
      ctx.fillStyle = b.color;
      ctx.fillText(`• ${b.title}`, 350, by + 2);
      ctx.font = '400 13px "JetBrains Mono", monospace';
      ctx.fillStyle = '#d4ebff';
      ctx.fillText(b.desc, 350, by + 24);
      by += 74;
    }

    drawButton('launch_l2', 465, 506, 350, 54, 'START LEVEL 2 →', COLORS.cyan, false);
  }

  function drawPausedOverlay() {
    ctx.fillStyle = 'rgba(2, 7, 16, 0.72)';
    ctx.fillRect(0, 0, BASE_W, BASE_H);
    drawPanel(410, 220, 460, 250, COLORS.amber, 'rgba(6, 16, 34, 0.94)', 14);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 34px "Orbitron", monospace';
    ctx.fillStyle = COLORS.amber;
    ctx.shadowColor = COLORS.amber;
    ctx.shadowBlur = 18;
    ctx.fillText('PAUSED', BASE_W / 2, 286);
    ctx.shadowBlur = 0;
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.fillText('Countdown timer & threats are paused.', BASE_W / 2, 330);
    drawButton('resume', 505, 376, 270, 50, 'RESUME [P]', COLORS.cyan, false);
  }

  function drawWaveClearOverlay() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 40px "Orbitron", monospace';
    ctx.fillStyle = COLORS.emerald;
    ctx.shadowColor = COLORS.emerald;
    ctx.shadowBlur = 22;
    ctx.fillText(`LAYER ${state.wave + 1} SECURED`, BASE_W / 2, 210);
    ctx.shadowBlur = 0;
  }

  // --- Main render ---
  function render() {
    state.buttons = {};
    ctx.save();
    ctx.scale(dpr, dpr);

    // Letterbox fill
    ctx.fillStyle = '#02050b';
    ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);

    const sx = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const sy = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    ctx.translate(offsetX + sx, offsetY + sy);
    ctx.scale(viewScale, viewScale);

    // Clip to design frame
    ctx.beginPath();
    ctx.rect(0, 0, BASE_W, BASE_H);
    ctx.clip();

    drawBackground();

    const analysis = analyzePassword(state.password);

    // Shockwaves
    for (const sw of state.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawCore(analysis);
    if (!getWaveSpec(state.wave).training) drawBlockers();
    drawTokens();
    drawThreats();

    // Particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.shadowColor = pt.color;
      ctx.shadowBlur = 8;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      ctx.restore();
    }

    // Floating texts
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.font = `700 ${ft.size}px "Orbitron", "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    if (state.mode === 'PLAYING' || state.mode === 'PAUSED' || state.mode === 'WAVE_CLEAR') {
      drawHUD(analysis);
    }

    if (state.mode === 'PAUSED') drawPausedOverlay();
    if (state.mode === 'WAVE_CLEAR') drawWaveClearOverlay();
    if (state.mode === 'LEVEL1_COMPLETE') drawLevel1CompleteOverlay();
    if (state.mode === 'LEVEL2_INTRO') drawLevel2IntroOverlay();
    if (state.mode === 'TITLE') drawTitleOverlay();
    if (state.mode === 'INSTRUCTIONS') drawInstructionsOverlay();
    if (state.mode === 'LEVEL_SELECT') drawLevelSelectOverlay();
    if (state.mode === 'VICTORY') drawVictoryOverlay();
    if (state.mode === 'GAME_OVER') drawGameOverOverlay();

    // Screen flash
    if (state.flashAlpha > 0) {
      ctx.fillStyle = state.flashColor;
      ctx.globalAlpha = state.flashAlpha;
      ctx.fillRect(0, 0, BASE_W, BASE_H);
      ctx.globalAlpha = 1;
    }

    // Subtle scanlines overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let y = 0; y < BASE_H; y += 4) {
      ctx.fillRect(0, y, BASE_W, 1);
    }

    ctx.restore();
  }

  // --- Continuous game loop ---
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
