/* ── Constants ── */
const CIRCUMFERENCE = 553; // 2 * PI * 88

const MODES = {
  focus:     { key: 'focus',     label: '专注',   settingKey: 'focusDuration' },
  shortBreak: { key: 'shortBreak', label: '短休', settingKey: 'shortBreakDuration' },
  longBreak:  { key: 'longBreak',  label: '长休', settingKey: 'longBreakDuration' },
};

const PHASE = {
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
};

const DEFAULT_SETTINGS = {
  focusDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  longBreakInterval: 4,
  soundEnabled: true,
  notificationEnabled: true,
};

/* ── State ── */
const settings = { ...DEFAULT_SETTINGS };

const state = {
  mode: 'focus',
  phase: PHASE.IDLE,
  timeRemaining: 25 * 60,
  totalTime: 25 * 60,
  sessionsCompleted: 0,
  intervalId: null,
};

/* ── DOM refs ── */
const $ = (sel) => document.querySelector(sel);
const timeEl = $('#time');
const timeLabel = $('#time-label');
const startBtn = $('#start-btn');
const startIcon = $('#start-icon');
const startText = $('#start-text');
const resetBtn = $('#reset-btn');
const sessionCount = $('#session-count');
const modeTabs = document.querySelectorAll('#mode-tabs button');
const progressEl = document.querySelector('.progress-ring .progress');
const settingsOverlay = $('#settings-overlay');
const settingsPanel = $('#settings-panel');
const settingsBtn = $('#settings-btn');
const closeSettingsBtn = $('#close-settings-btn');

/* ── Helpers ── */
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function isBreak() {
  return state.mode === 'shortBreak' || state.mode === 'longBreak';
}

function getModeDuration() {
  const modeDef = MODES[state.mode];
  return settings[modeDef.settingKey] * 60;
}

/* ── UI Updates ── */
function updateTimerDisplay() {
  timeEl.textContent = formatTime(state.timeRemaining);
  document.title = `${formatTime(state.timeRemaining)} — Pomodoro`;
}

function updateProgress() {
  const progress = 1 - state.timeRemaining / state.totalTime;
  const offset = CIRCUMFERENCE * progress;
  progressEl.style.strokeDashoffset = offset;
}

function updateSessionCount() {
  sessionCount.textContent = `🍅 ${state.sessionsCompleted}`;
}

function updateModeTabs() {
  modeTabs.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.mode);
  });
}

function updateAccent() {
  const isBreakMode = isBreak();
  document.body.classList.toggle('break-mode', isBreakMode);

  const accent = isBreakMode ? '--break-accent' : '--accent';
  const color = getComputedStyle(document.documentElement).getPropertyValue(accent).trim();
  timeEl.style.color = color;
  timeLabel.style.color = color;
  progressEl.style.stroke = `url(#progress-grad)`;
}

function updateStartButton() {
  if (state.phase === PHASE.RUNNING) {
    startIcon.textContent = '❚❚';
    startText.textContent = '暂停';
    startBtn.classList.add('running');
  } else {
    startIcon.textContent = '▶';
    startText.textContent = state.phase === PHASE.IDLE ? '开始' : '继续';
    startBtn.classList.remove('running');
  }
}

function updateTimeLabel() {
  const labels = {
    focus: '专注时间',
    shortBreak: '休息一下',
    longBreak: '长休息',
  };
  timeLabel.textContent = labels[state.mode];
}

function flashBackground() {
  document.body.classList.add('flash');
  setTimeout(() => document.body.classList.remove('flash'), 2000);
}

function updateUI() {
  updateTimerDisplay();
  updateProgress();
  updateSessionCount();
  updateStartButton();
}

/* ── Sound ── */
let audioCtx = null;

function playChime() {
  if (!settings.soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.value = freq;
      osc.type = 'sine';
      const t = now + i * 0.15;
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  } catch {
    // Web Audio not available
  }
}

/* ── Notifications ── */
let notifiedPermission = false;

async function notifyComplete() {
  if (!settings.notificationEnabled) return;

  const isFocus = state.mode === 'focus';
  const title = isFocus ? '专注完成！' : '休息结束！';
  const body = isFocus
    ? '做得好！休息一下吧 🎉'
    : '该继续工作了，加油 💪';

  // Electron native notification (via preload bridge)
  if (window.electronAPI) {
    window.electronAPI.sendNotification(title, body);
    return;
  }

  // Web Notification API fallback (browser dev)
  try {
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    } else if (Notification.permission !== 'denied') {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') new Notification(title, { body });
    }
  } catch {
    // notification not available
  }
}

/* ── Timer Logic ── */
function tick() {
  state.timeRemaining -= 1;
  updateUI();

  if (state.timeRemaining <= 0) {
    completeTimer();
  }
}

function startTimer() {
  if (state.phase === PHASE.RUNNING) return;
  if (state.timeRemaining <= 0) return;

  state.phase = PHASE.RUNNING;
  state.intervalId = setInterval(tick, 1000);
  updateUI();
}

function pauseTimer() {
  if (state.phase !== PHASE.RUNNING) return;
  state.phase = PHASE.PAUSED;
  clearInterval(state.intervalId);
  state.intervalId = null;
  updateUI();
}

function resetTimer() {
  clearInterval(state.intervalId);
  state.intervalId = null;
  state.phase = PHASE.IDLE;
  state.timeRemaining = state.totalTime;
  progressEl.style.transition = 'none';
  updateUI();
  requestAnimationFrame(() => {
    progressEl.style.transition = '';
  });
}

function switchMode(mode) {
  clearInterval(state.intervalId);
  state.intervalId = null;
  state.mode = mode;
  state.phase = PHASE.IDLE;
  state.totalTime = getModeDuration();
  state.timeRemaining = state.totalTime;
  progressEl.style.transition = 'none';
  updateAccent();
  updateModeTabs();
  updateTimeLabel();
  updateUI();
  requestAnimationFrame(() => {
    progressEl.style.transition = '';
  });
}

function getNextMode() {
  if (state.mode === 'focus') {
    // Check if it's time for a long break
    if (state.sessionsCompleted > 0 && state.sessionsCompleted % settings.longBreakInterval === 0) {
      return 'longBreak';
    }
    return 'shortBreak';
  }
  return 'focus';
}

function completeTimer() {
  clearInterval(state.intervalId);
  state.intervalId = null;
  state.phase = PHASE.IDLE;

  const wasFocus = state.mode === 'focus';
  if (wasFocus) {
    state.sessionsCompleted++;
    updateSessionCount();
    saveState();
  }

  playChime();
  notifyComplete();
  flashBackground();

  // Auto-switch to next mode after a short delay
  const nextMode = getNextMode();
  setTimeout(() => switchMode(nextMode), 1500);
}

/* ── Settings ── */
function loadSettings() {
  try {
    const saved = localStorage.getItem('pomodoro-settings');
    if (saved) Object.assign(settings, JSON.parse(saved));
  } catch { /* use defaults */ }
}

function saveSettings() {
  localStorage.setItem('pomodoro-settings', JSON.stringify(settings));
}

function loadState() {
  try {
    const saved = localStorage.getItem('pomodoro-state');
    if (saved) {
      const parsed = JSON.parse(saved);
      state.sessionsCompleted = parsed.sessionsCompleted || 0;
    }
  } catch { /* ignore */ }
}

function saveState() {
  localStorage.setItem('pomodoro-state', JSON.stringify({
    sessionsCompleted: state.sessionsCompleted,
  }));
}

function populateSettingsPanel() {
  const focusEl = $('#setting-focus');
  const shortEl = $('#setting-short');
  const longEl = $('#setting-long');
  const intervalEl = $('#setting-interval');
  const soundEl = $('#setting-sound');
  const notifEl = $('#setting-notification');

  focusEl.value = settings.focusDuration;
  shortEl.value = settings.shortBreakDuration;
  longEl.value = settings.longBreakDuration;
  intervalEl.value = settings.longBreakInterval;
  soundEl.checked = settings.soundEnabled;
  notifEl.checked = settings.notificationEnabled;
}

function applySettings() {
  const focusEl = $('#setting-focus');
  const shortEl = $('#setting-short');
  const longEl = $('#setting-long');
  const intervalEl = $('#setting-interval');
  const soundEl = $('#setting-sound');
  const notifEl = $('#setting-notification');

  settings.focusDuration = Math.max(1, parseInt(focusEl.value) || 25);
  settings.shortBreakDuration = Math.max(1, parseInt(shortEl.value) || 5);
  settings.longBreakDuration = Math.max(1, parseInt(longEl.value) || 15);
  settings.longBreakInterval = Math.max(1, parseInt(intervalEl.value) || 4);
  settings.soundEnabled = soundEl.checked;
  settings.notificationEnabled = notifEl.checked;

  saveSettings();

  // Update current timer if in IDLE state
  if (state.phase === PHASE.IDLE) {
    state.totalTime = getModeDuration();
    state.timeRemaining = state.totalTime;
    updateTimeLabel();
    updateUI();
  }
}

function openSettings() {
  populateSettingsPanel();
  settingsOverlay.classList.remove('hidden');
  settingsPanel.classList.remove('hidden');
}

function closeSettings() {
  applySettings();
  settingsOverlay.classList.add('hidden');
  settingsPanel.classList.add('hidden');
}

/* ── Event Binding ── */
function bindEvents() {
  // Mode tabs
  modeTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.phase === PHASE.RUNNING || state.phase === PHASE.PAUSED) return;
      switchMode(btn.dataset.mode);
    });
  });

  // Start / Pause
  startBtn.addEventListener('click', () => {
    if (state.phase === PHASE.RUNNING) {
      pauseTimer();
    } else {
      startTimer();
    }
  });

  // Reset
  resetBtn.addEventListener('click', resetTimer);

  // Settings
  settingsBtn.addEventListener('click', openSettings);
  closeSettingsBtn.addEventListener('click', closeSettings);
  settingsOverlay.addEventListener('click', closeSettings);

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === ' ' && e.target === document.body) {
      e.preventDefault();
      startBtn.click();
    }
    if (e.key === 'Escape') {
      if (!settingsPanel.classList.contains('hidden')) {
        closeSettings();
      }
    }
  });
}

/* ── Init ── */
function init() {
  loadSettings();
  loadState();
  state.totalTime = getModeDuration();
  state.timeRemaining = state.totalTime;
  updateAccent();
  updateTimeLabel();
  updateModeTabs();
  updateUI();
  bindEvents();
}

init();
