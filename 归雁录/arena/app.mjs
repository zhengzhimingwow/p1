import { resolveBattle } from './engine.mjs';
import { mountEditor } from './editor.mjs';
import { mountReplay } from './replay.mjs';

const STORAGE_KEY = 'guiyanlu.p1.arena.lineup.v1';
const STORAGE_VERSION = 1;
const SLOT_TYPES = ['套路', '内功', '轻功', '秘技', '秘技'];

const cloneUnit = (u) => {
  const raw = Array.isArray(u?.slots) ? u.slots.slice(0, 5) : [];
  while (raw.length < 5) raw.push(null);
  const slots = raw.map((s) => (s == null || s === '' ? null : String(s)));
  const slotSet = new Set(slots.filter(Boolean));
  const variants = Array.isArray(u?.variants)
    ? [...new Set(u.variants.filter((v) => typeof v === 'string' && slotSet.has(v)))]
    : [];
  return { hero: typeof u?.hero === 'string' ? u.hero : '', alt: Boolean(u?.alt), slots, variants };
};

const cloneConfig = (cfg) => ({
  left: Array.isArray(cfg?.left) ? cfg.left.map(cloneUnit) : [],
  right: Array.isArray(cfg?.right) ? cfg.right.map(cloneUnit) : [],
});

function isValidSide(side, heroIds, bookTypes) {
  if (!Array.isArray(side) || side.length !== 4) return false;
  const usedHeroes = new Set();
  const usedBooks = new Set();
  for (const u of side) {
    if (!u || typeof u !== 'object' || typeof u.hero !== 'string' || !u.hero || usedHeroes.has(u.hero)) return false;
    if ((heroIds.size > 0 && !heroIds.has(u.hero)) || typeof u.alt !== 'boolean') return false;
    usedHeroes.add(u.hero);
    if (!Array.isArray(u.slots) || u.slots.length !== 5 || typeof u.slots[0] !== 'string' || !u.slots[0]) return false;
    const ownBooks = new Set();
    for (let i = 0; i < 5; i++) {
      const id = u.slots[i];
      if (id === null) continue;
      if (typeof id !== 'string' || !id || usedBooks.has(id)) return false;
      if (bookTypes.size > 0 && (!bookTypes.has(id) || (bookTypes.get(id) && bookTypes.get(id) !== SLOT_TYPES[i]))) {
        return false;
      }
      usedBooks.add(id);
      ownBooks.add(id);
    }
    if (!Array.isArray(u.variants) || u.variants.some((v) => typeof v !== 'string' || !ownBooks.has(v))) return false;
  }
  return true;
}

const getStorage = () => {
  try {
    const s = globalThis?.localStorage;
    return s && typeof s.getItem === 'function' && typeof s.setItem === 'function' ? s : null;
  } catch { return null; }
};

function loadSavedConfig(heroes, books) {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const parsed = JSON.parse(storage.getItem(STORAGE_KEY) || '');
    if (!parsed || typeof parsed !== 'object' || parsed.version !== STORAGE_VERSION) return null;
    const heroIds = new Set((Array.isArray(heroes) ? heroes : []).map((h) => h?.id).filter(Boolean));
    const bookTypes = new Map((Array.isArray(books) ? books : []).filter((b) => b?.id).map((b) => [b.id, b.type || '']));
    return isValidSide(parsed.left, heroIds, bookTypes) && isValidSide(parsed.right, heroIds, bookTypes)
      ? cloneConfig(parsed)
      : null;
  } catch {
    return null;
  }
}

function saveConfig(cfg) {
  const s = getStorage();
  if (!s) return;
  try { s.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, left: cfg.left, right: cfg.right })); } catch {}
}

function resetScroll(root) {
  try {
    if (typeof globalThis?.scrollTo === 'function') globalThis.scrollTo(0, 0);
    if (typeof document !== 'undefined') {
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }
    if (root && typeof root.scrollTop === 'number') root.scrollTop = 0;
  } catch {}
}

const clearError = (root) => { try { root?.querySelector?.('[data-arena-error="1"]')?.remove?.(); } catch {} };

function showError(root, title, err) {
  const text = `${title}：${err instanceof Error ? err.message : String(err || '未知错误')}`;
  console?.error?.('[归雁录]', text, err);
  if (typeof document === 'undefined' || !root || typeof root.prepend !== 'function') return;
  clearError(root);
  const el = document.createElement('div');
  el.setAttribute('role', 'alert');
  el.setAttribute('data-arena-error', '1');
  el.style.cssText = 'margin:8px 0 12px;padding:10px 14px;border:1px solid #d9534f;border-radius:6px;background:#fff2f0;color:#a8071a;font-size:14px;display:flex;justify-content:space-between;align-items:center;gap:12px;';
  const msg = document.createElement('span');
  msg.textContent = text;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '关闭';
  btn.style.cssText = 'border:none;background:transparent;color:#a8071a;cursor:pointer;font-weight:bold;';
  btn.onclick = () => el.remove();
  el.append(msg, btn);
  root.prepend(el);
  resetScroll(root);
}

export function startArena(root, { heroes, books, left, right } = {}) {
  if (!root) throw new Error('缺少挂载容器 root');

  let currentConfig = loadSavedConfig(heroes, books) || cloneConfig({ left, right });
  let unmountCurrent = null;
  let viewToken = 0;
  let busy = false;
  let destroyed = false;

  const unmountView = () => {
    const fn = unmountCurrent;
    unmountCurrent = null;
    if (typeof fn === 'function') {
      try { fn(); } catch (err) { console?.error?.('[归雁录] 卸载视图异常：', err); }
    }
    if (typeof root.replaceChildren === 'function') root.replaceChildren();
    else if ('innerHTML' in root) root.innerHTML = '';
  };

  const guard = (token, fn) => (...args) => {
    if (destroyed || token !== viewToken || busy) return;
    busy = true;
    try { fn(...args); } finally { busy = false; }
  };

  const mountView = (mountFn) => {
    unmountView();
    resetScroll(root);
    const token = ++viewToken;
    const cleanup = mountFn(token);
    if (destroyed || token !== viewToken) { if (typeof cleanup === 'function') cleanup(); }
    else unmountCurrent = cleanup;
  };

  const runBattle = (config, errTitle) => {
    clearError(root);
    const snapshot = cloneConfig(config);
    let result;
    try {
      const input = cloneConfig(snapshot);
      result = resolveBattle({ left: input.left, right: input.right, heroes, books });
    } catch (err) {
      showError(root, errTitle, err);
      return;
    }
    currentConfig = snapshot;
    saveConfig(snapshot);
    showReplay(result);
  };

  const showEditor = () => mountView((token) => {
    const cfg = cloneConfig(currentConfig);
    return mountEditor(root, {
      heroes, books, left: cfg.left, right: cfg.right,
      onFight: guard(token, (nextConfig) => {
        if (!nextConfig || !Array.isArray(nextConfig.left) || !Array.isArray(nextConfig.right)) {
          showError(root, '开战失败', '阵容配置不完整');
          return;
        }
        runBattle(nextConfig, '战斗计算失败');
      }),
    });
  });

  const showReplay = (result) => mountView((token) => {
    const cfg = cloneConfig(currentConfig);
    return mountReplay(root, {
      heroes, books, left: cfg.left, right: cfg.right, result,
      onBack: guard(token, () => showEditor()),
      onRematch: guard(token, () => runBattle(currentConfig, '重战计算失败')),
    });
  });

  showEditor();

  return function destroyArena() {
    if (destroyed) return;
    destroyed = true;
    viewToken++;
    unmountView();
  };
}
