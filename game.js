/* CONFIGURACIÓN DE TIEMPO Y CONTRASEÑA */

// PONER LA CONTRASEÑA SEGÚN LA PISTA.
const SECRET_PASSWORD = "miClave123";

// Duración del timer en segundos (ej: 120 = 2 minutos)
const TIMER_DURATION = 120;

/* FIN DE LA CONFIGURACIÓN */

/* ==============================================
   ESTADO GLOBAL
============================================= */
let totalSeconds     = TIMER_DURATION;
let remainingSeconds = TIMER_DURATION;
let timerInterval    = null;
let running          = false;
let ended            = false;
let audioCtx         = null;
let sparkInterval    = null;

/* ==============================================
   AUDIO CONTEXT (lazy init)
============================================= */
function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audioCtx;
}

/* ==============================================
   SONIDO: TIC-TAC
============================================= */
let ticTacPhase = 0; // alterna 0=tic, 1=tac

function playTicTac() {
  const ctx  = getAudioCtx();
  const now  = ctx.currentTime;
  const freq = ticTacPhase === 0 ? 1200 : 900; // tic agudo, tac grave
  ticTacPhase = ticTacPhase === 0 ? 1 : 0;

  // Oscilador principal
  const osc  = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(0.18, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

  // Pequeño "click" de percusión
  const click     = ctx.createOscillator();
  const clickGain = ctx.createGain();
  click.type = 'square';
  click.frequency.setValueAtTime(2400, now);
  clickGain.gain.setValueAtTime(0.08, now);
  clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.015);

  osc.connect(gain);
  gain.connect(ctx.destination);
  click.connect(clickGain);
  clickGain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.08);
  click.start(now);
  click.stop(now + 0.02);
}

/* ==============================================
   SONIDO: VICTORIA 
============================================= */
function playVictory() {
  const ctx = getAudioCtx();
  const now = ctx.currentTime;

  // Notas de la fanfarria (frecuencias en Hz)
  const notes = [
    { freq: 523.25, start: 0.0,  dur: 0.18 }, // Do5
    { freq: 659.25, start: 0.18, dur: 0.18 }, // Mi5
    { freq: 783.99, start: 0.36, dur: 0.18 }, // Sol5
    { freq: 1046.5, start: 0.54, dur: 0.45 }, // Do6 (nota larga)
    { freq: 1318.5, start: 0.72, dur: 0.6  }, // Mi6 (remate brillante)
  ];

  notes.forEach(({ freq, start, dur }) => {
    const osc   = ctx.createOscillator();
    const gain  = ctx.createGain();
    const t     = now + start;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.02);
    gain.gain.setValueAtTime(0.25, t + dur - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    // Armónico que da brillo
    const osc2   = ctx.createOscillator();
    const gain2  = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t);
    gain2.gain.setValueAtTime(0.08, t);
    gain2.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    osc.start(t);  osc.stop(t + dur + 0.05);
    osc2.start(t); osc2.stop(t + dur + 0.05);
  });

  // Campanilla final
  const bell      = ctx.createOscillator();
  const bellGain  = ctx.createGain();
  bell.type = 'sine';
  bell.frequency.setValueAtTime(2093, now + 1.35); // Do7
  bellGain.gain.setValueAtTime(0.2, now + 1.35);
  bellGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
  bell.connect(bellGain);
  bellGain.connect(ctx.destination);
  bell.start(now + 1.35);
  bell.stop(now + 2.3);
}

/* ==============================================
   SONIDO: TROMPETA DE DERROTA
============================================= */
function playTrumpetFail() {
  const ctx = getAudioCtx();
  const now = ctx.currentTime;

  // Secuencia descendente: La-Fa#-Re-La (tono menor)
  const phrases = [
    { freq: 440,    start: 0.0,  dur: 0.22 }, // La4
    { freq: 369.99, start: 0.22, dur: 0.22 }, // Fa#4
    { freq: 293.66, start: 0.44, dur: 0.22 }, // Re4
    { freq: 220,    start: 0.66, dur: 0.8  }, // La3 (nota larga que cae)
  ];

  phrases.forEach(({ freq, start, dur }, i) => {
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    const t    = now + start;

    osc.type = 'sawtooth'; // timbre de trombón/trompeta
    osc.frequency.setValueAtTime(freq, t);

    // En la última nota dejamos que la frecuencia caiga (efecto "waaah")
    if (i === phrases.length - 1) {
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, t + dur);
    }

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.22, t + 0.03);
    gain.gain.setValueAtTime(0.2, t + dur - 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    // Filtro pasa-bajos para suavizar el diente de sierra (da cuerpo)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, t);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(t);
    osc.stop(t + dur + 0.1);
  });
}

/* ==============================================
   SONIDO: ALARMA DE TIEMPO AGOTADO
============================================= */
function playAlarm() {
  const ctx = getAudioCtx();

  function beep(freq, startTime, duration, vol = 0.25) {
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(vol, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  const now = ctx.currentTime;

  // Primera oleada
  for (let i = 0; i < 6; i++) {
    beep(880, now + i * 0.5,        0.2);
    beep(660, now + i * 0.5 + 0.25, 0.2);
  }

  // Segunda oleada más intensa
  setTimeout(() => {
    const t = ctx.currentTime;
    for (let i = 0; i < 8; i++) {
      beep(1047, t + i * 0.35,        0.15, 0.28);
      beep(784,  t + i * 0.35 + 0.18, 0.15, 0.22);
    }
  }, 3200);
}

/* ==============================================
   INICIAR TIMER
============================================= */
function startTimer() {
  if (running || ended) return;
  running = true;

  getAudioCtx(); // inicializar audio context con gesto del usuario

  document.getElementById('btnStart').disabled = true;
  document.getElementById('passwordZone').classList.add('active');
  document.getElementById('statusDot').classList.add('running');
  document.getElementById('statusLabel').textContent = 'Corriendo...';

  timerInterval = setInterval(tick, 1000);
}

/* ==============================================
   TICK CADA SEGUNDO
============================================= */
function tick() {
  remainingSeconds--;
  updateDisplay();
  playTicTac();

  if (remainingSeconds <= 0) {
    clearInterval(timerInterval);
    triggerLose();
  }
}

/* ==============================================
   ACTUALIZAR DISPLAY Y BARRA
============================================= */
function updateDisplay() {
  const m       = Math.floor(remainingSeconds / 60);
  const s       = remainingSeconds % 60;
  const display = document.getElementById('timerDisplay');
  const bar     = document.getElementById('progressBar');

  display.textContent = `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;

  const pct = (remainingSeconds / totalSeconds) * 100;
  bar.style.width = pct + '%';

  display.classList.remove('warning', 'danger');
  bar.classList.remove('warning', 'danger');

  if (remainingSeconds <= 10) {
    display.classList.add('danger');
    bar.classList.add('danger');
  } else if (remainingSeconds <= 30) {
    display.classList.add('warning');
    bar.classList.add('warning');
  }
}

/* ==============================================
   VERIFICAR CONTRASEÑA
============================================= */
function checkPassword() {
  if (!running || ended) return;

  const input = document.getElementById('passwordInput');
  const val   = input.value;

  if (val === SECRET_PASSWORD) {
    clearInterval(timerInterval);
    ended   = false; // se vuelve true en triggerWin
    running = false;
    triggerWin();
  } else {
    // Sonido de trompeta al fallar
    playTrumpetFail();

    input.classList.add('error');
    document.getElementById('errorMsg').textContent = '✗ Contraseña incorrecta';
    setTimeout(() => {
      input.classList.remove('error');
      document.getElementById('errorMsg').textContent = '';
    }, 1200);
    input.value = '';
  }
}

/* ==============================================
   VICTORIA
============================================= */
function triggerWin() {
  ended = true;

  const display = document.getElementById('timerDisplay');
  display.classList.remove('warning', 'danger');
  display.classList.add('win');

  document.getElementById('mainPanel').classList.add('win');
  document.getElementById('statusDot').classList.remove('running');
  document.getElementById('statusDot').classList.add('stopped');
  document.getElementById('statusLabel').textContent = '¡Detenido!';

  playVictory();

  setTimeout(() => {
    document.getElementById('overlayWin').classList.add('show');
    launchConfetti();
  }, 300);
}

/* ==============================================
   DERROTA
============================================= */
function triggerLose() {
  ended   = true;
  running = false;

  document.getElementById('timerDisplay').textContent = '00:00';
  document.getElementById('progressBar').style.width  = '0%';
  document.getElementById('mainPanel').classList.add('lose');
  document.getElementById('statusDot').classList.remove('running');
  document.getElementById('statusDot').classList.add('stopped');
  document.getElementById('statusLabel').textContent = 'Tiempo agotado';

  buildFlames();
  document.getElementById('flamesContainer').classList.add('show');
  startSparks();
  playAlarm();

  setTimeout(() => {
    document.getElementById('overlayLose').classList.add('show');
  }, 1000);
}

/* ==============================================
   CONFETI
============================================= */
const CONFETTI_COLORS = [
  '#ffd600','#00e5ff','#ff3c6e',
  '#69ff47','#b39ddb','#ff9100','#fff'
];

function launchConfetti() {
  for (let i = 0; i < 160; i++) {
    setTimeout(() => spawnConfetti(), Math.random() * 2500);
  }
}

function spawnConfetti() {
  const el = document.createElement('div');
  el.className = 'confetti-piece';
  el.style.left       = Math.random() * 100 + 'vw';
  el.style.background = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
  el.style.width      = (8  + Math.random() * 8)  + 'px';
  el.style.height     = (12 + Math.random() * 10) + 'px';
  el.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';

  const duration = 2.5 + Math.random() * 2.5;
  el.style.animation = `confetti-fall ${duration}s linear forwards`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), (duration + 0.2) * 1000);
}

/* ==============================================
   LLAMAS
============================================= */
function buildFlames() {
  const container = document.getElementById('flamesContainer');
  container.innerHTML = '';
  const count = Math.ceil(window.innerWidth / 80);
  for (let i = 0; i < count; i++) {
    const f = document.createElement('div');
    f.className = 'flame';
    f.style.animationDelay = (Math.random() * 0.5) + 's';
    f.style.transform = `scaleY(${0.6 + Math.random() * 0.8})`;
    container.appendChild(f);
  }
}

function startSparks() {
  sparkInterval = setInterval(() => {
    for (let i = 0; i < 3; i++) spawnSpark();
  }, 200);
}

function spawnSpark() {
  const el = document.createElement('div');
  el.className = 'spark';
  el.style.left   = Math.random() * 100 + 'vw';
  el.style.bottom = (50 + Math.random() * 80) + 'px';
  el.style.setProperty('--dx', (Math.random() * 60 - 30) + 'px');
  el.style.background = Math.random() > 0.5 ? '#ffaa00' : '#ff6b00';

  const dur = 0.8 + Math.random() * 0.8;
  el.style.animation = `spark-rise ${dur}s linear forwards`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), dur * 1000 + 100);
}

/* ==============================================
   RESET
============================================= */
function resetGame() {
  clearInterval(timerInterval);
  clearInterval(sparkInterval);

  running          = false;
  ended            = false;
  remainingSeconds = TIMER_DURATION;
  totalSeconds     = TIMER_DURATION;
  ticTacPhase      = 0;

  const display = document.getElementById('timerDisplay');
  display.classList.remove('warning', 'danger', 'win');
  display.textContent = formatTime(TIMER_DURATION);

  const bar = document.getElementById('progressBar');
  bar.style.width = '100%';
  bar.classList.remove('warning', 'danger');

  document.getElementById('btnStart').disabled = false;
  document.getElementById('passwordZone').classList.remove('active');
  document.getElementById('passwordInput').value = '';
  document.getElementById('passwordInput').classList.remove('error');
  document.getElementById('errorMsg').textContent = '';

  document.getElementById('mainPanel').classList.remove('win', 'lose');

  document.getElementById('statusDot').classList.remove('running', 'stopped');
  document.getElementById('statusLabel').textContent = 'Esperando inicio';

  document.getElementById('overlayWin').classList.remove('show');
  document.getElementById('overlayLose').classList.remove('show');

  document.getElementById('flamesContainer').classList.remove('show');
  document.getElementById('flamesContainer').innerHTML = '';

  document.querySelectorAll('.confetti-piece').forEach(e => e.remove());
  document.querySelectorAll('.spark').forEach(e => e.remove());
}

/* ==============================================
   UTILIDADES
============================================= */
function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

/* ==============================================
   INICIALIZACIÓN
============================================= */
document.getElementById('timerDisplay').textContent = formatTime(TIMER_DURATION);
document.getElementById('progressBar').style.width  = '100%';
