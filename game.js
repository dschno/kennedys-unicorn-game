// Kennedy's Unicorn Game

const SHOP_ITEMS = [
  { id: 'default', name: 'Classic',  cost: 0,   cssClass: ''              },
  { id: 'golden',  name: 'Golden',   cost: 50,  cssClass: 'style-golden'  },
  { id: 'rainbow', name: 'Rainbow',  cost: 100, cssClass: 'style-rainbow' },
  { id: 'sparkle', name: 'Sparkle',  cost: 150, cssClass: 'style-sparkle' },
  { id: 'crystal', name: 'Crystal',  cost: 200, cssClass: 'style-crystal' },
  { id: 'shadow',  name: 'Shadow',   cost: 300, cssClass: 'style-shadow'  },
];

const UNICORN_SIZE    = 48;   // approximate px footprint of the emoji
const NEEDED_PER_LEVEL = 10;
const BASE_SPEED      = 2.5;  // px per frame at level 1
const SPEED_STEP      = 0.55; // added each level

const state = {
  level:          1,
  collected:      0,
  coins:          0,
  unicorns:       [],
  running:        false,
  unlockedStyles: new Set(['default']),
  rafId:          null,
};

// ── Persistence ──────────────────────────────────────────────────────────────

function loadSave() {
  try {
    const raw = localStorage.getItem('kennedyUnicornSave');
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (typeof saved.coins === 'number') state.coins = saved.coins;
    if (Array.isArray(saved.unlockedStyles)) {
      saved.unlockedStyles.forEach(s => state.unlockedStyles.add(s));
    }
  } catch (_) {}
}

function persist() {
  try {
    localStorage.setItem('kennedyUnicornSave', JSON.stringify({
      coins:          state.coins,
      unlockedStyles: [...state.unlockedStyles],
    }));
  } catch (_) {}
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function currentSpeed() {
  return BASE_SPEED + (state.level - 1) * SPEED_STEP;
}

function unicornsOnScreen() {
  // starts at 3, +1 every 2 levels, capped at 7
  return Math.min(3 + Math.floor((state.level - 1) / 2), 7);
}

function bgClass() {
  return `bg-${((state.level - 1) % 5) + 1}`;
}

function randomStyle() {
  const styles = [...state.unlockedStyles];
  return styles[Math.floor(Math.random() * styles.length)];
}

// ── DOM references ────────────────────────────────────────────────────────────

const gameArea          = document.getElementById('game-area');
const hudLevel          = document.getElementById('hud-level');
const hudProgress       = document.getElementById('hud-progress');
const hudBar            = document.getElementById('hud-bar');
const hudCoins          = document.getElementById('hud-coins');
const startOverlay      = document.getElementById('start-overlay');
const levelupOverlay    = document.getElementById('levelup-overlay');
const shopOverlay       = document.getElementById('shop-overlay');
const shopGrid          = document.getElementById('shop-grid');
const shopCoinsDisplay  = document.getElementById('shop-coins-display');

// ── HUD ───────────────────────────────────────────────────────────────────────

function updateHUD() {
  hudLevel.textContent    = `Level ${state.level}`;
  hudProgress.textContent = `⭐ ${state.collected} / ${NEEDED_PER_LEVEL}`;
  hudBar.style.width      = `${(state.collected / NEEDED_PER_LEVEL) * 100}%`;
  hudCoins.textContent    = `🪙 ${state.coins}`;
}

// ── Unicorn spawning ──────────────────────────────────────────────────────────

function spawnUnicorn() {
  const styleId = randomStyle();
  const item    = SHOP_ITEMS.find(i => i.id === styleId);

  const el = document.createElement('div');
  el.className = 'unicorn' + (item.cssClass ? ` ${item.cssClass}` : '');
  el.textContent = '🦄';

  const areaW = gameArea.offsetWidth;
  const areaH = gameArea.offsetHeight;

  const x = Math.random() * (areaW - UNICORN_SIZE);
  const y = Math.random() * (areaH - UNICORN_SIZE);

  // Random direction, ensure meaningful movement in both axes
  const angle = Math.random() * 2 * Math.PI;
  const speed = currentSpeed();
  let dx = Math.cos(angle) * speed;
  let dy = Math.sin(angle) * speed;
  if (Math.abs(dx) < 0.6) dx = 0.6 * (dx < 0 ? -1 : 1);
  if (Math.abs(dy) < 0.6) dy = 0.6 * (dy < 0 ? -1 : 1);

  el.style.left = `${x}px`;
  el.style.top  = `${y}px`;

  const unicorn = { x, y, dx, dy, el };
  el.addEventListener('click', () => collectUnicorn(unicorn));
  gameArea.appendChild(el);
  state.unicorns.push(unicorn);
}

function removeAllUnicorns() {
  for (const u of state.unicorns) {
    if (u.el.parentNode) u.el.parentNode.removeChild(u.el);
  }
  state.unicorns = [];
}

// ── Collection & leveling ─────────────────────────────────────────────────────

function collectUnicorn(unicorn) {
  if (!state.running) return;

  const idx = state.unicorns.indexOf(unicorn);
  if (idx === -1) return; // already collected (guard against double-click)
  state.unicorns.splice(idx, 1);

  // Animate removal
  unicorn.el.classList.remove('flip');
  unicorn.el.classList.add('collected');
  setTimeout(() => {
    if (unicorn.el.parentNode) unicorn.el.parentNode.removeChild(unicorn.el);
  }, 320);

  // Award coins: 1 per click + 1 bonus per level above 1
  state.coins    += state.level;
  state.collected += 1;
  updateHUD();
  persist();

  if (state.collected >= NEEDED_PER_LEVEL) {
    triggerLevelUp();
  } else {
    spawnUnicorn(); // keep the count steady
  }
}

function triggerLevelUp() {
  state.running = false;
  cancelAnimationFrame(state.rafId);

  levelupOverlay.classList.remove('hidden');

  setTimeout(() => {
    levelupOverlay.classList.add('hidden');

    state.level    += 1;
    state.collected = 0;

    // Swap background
    gameArea.className = bgClass();

    removeAllUnicorns();

    const count = unicornsOnScreen();
    for (let i = 0; i < count; i++) spawnUnicorn();

    updateHUD();
    state.running = true;
    loop();
  }, 1800);
}

// ── Game loop ─────────────────────────────────────────────────────────────────

function loop() {
  if (!state.running) return;

  const areaW = gameArea.offsetWidth;
  const areaH = gameArea.offsetHeight;

  for (const u of state.unicorns) {
    u.x += u.dx;
    u.y += u.dy;

    // Bounce off walls
    if (u.x <= 0)               { u.x = 0;               u.dx =  Math.abs(u.dx); }
    if (u.x >= areaW - UNICORN_SIZE) { u.x = areaW - UNICORN_SIZE; u.dx = -Math.abs(u.dx); }
    if (u.y <= 0)               { u.y = 0;               u.dy =  Math.abs(u.dy); }
    if (u.y >= areaH - UNICORN_SIZE) { u.y = areaH - UNICORN_SIZE; u.dy = -Math.abs(u.dy); }

    // Face direction of travel
    if (u.dx < 0) {
      u.el.classList.add('flip');
    } else {
      u.el.classList.remove('flip');
    }

    u.el.style.left = `${u.x}px`;
    u.el.style.top  = `${u.y}px`;
  }

  state.rafId = requestAnimationFrame(loop);
}

// ── Start ─────────────────────────────────────────────────────────────────────

function startGame() {
  startOverlay.classList.add('hidden');
  gameArea.className = bgClass();

  const count = unicornsOnScreen();
  for (let i = 0; i < count; i++) spawnUnicorn();

  updateHUD();
  state.running = true;
  loop();
}

// ── Shop ──────────────────────────────────────────────────────────────────────

function renderShop() {
  shopCoinsDisplay.textContent = `🪙 ${state.coins} coins`;
  shopGrid.innerHTML = '';

  for (const item of SHOP_ITEMS) {
    const owned     = state.unlockedStyles.has(item.id);
    const canAfford = state.coins >= item.cost;

    const card = document.createElement('div');
    card.className = `shop-card ${owned ? 'owned' : 'locked'}`;

    // Emoji preview with the style applied
    const emojiSpan = document.createElement('span');
    emojiSpan.className = 'shop-card-emoji' + (item.cssClass ? ` ${item.cssClass}` : '');
    emojiSpan.textContent = '🦄';

    const nameEl = document.createElement('div');
    nameEl.className   = 'shop-card-name';
    nameEl.textContent = item.name;

    const costEl = document.createElement('div');
    costEl.className   = 'shop-card-cost';
    costEl.textContent = item.cost === 0 ? 'Free' : `🪙 ${item.cost}`;

    const btn = document.createElement('button');
    btn.className = 'shop-card-btn';

    if (owned) {
      btn.textContent = '✓ Owned';
      btn.classList.add('btn-owned');
      btn.disabled = true;
    } else if (canAfford) {
      btn.textContent = 'Buy';
      btn.classList.add('btn-buy');
      btn.addEventListener('click', () => buyItem(item));
    } else {
      const need = item.cost - state.coins;
      btn.textContent = `Need 🪙${need} more`;
      btn.disabled = true;
    }

    card.append(emojiSpan, nameEl, costEl, btn);
    shopGrid.appendChild(card);
  }
}

function buyItem(item) {
  if (state.coins < item.cost || state.unlockedStyles.has(item.id)) return;
  state.coins -= item.cost;
  state.unlockedStyles.add(item.id);
  persist();
  renderShop();
  updateHUD();
}

// ── Event listeners ───────────────────────────────────────────────────────────

document.getElementById('start-btn').addEventListener('click', startGame);

document.getElementById('shop-btn').addEventListener('click', () => {
  renderShop();
  shopOverlay.classList.remove('hidden');
});

document.getElementById('shop-close').addEventListener('click', () => {
  shopOverlay.classList.add('hidden');
});

// ── Init ──────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  loadSave();
  updateHUD();
});
