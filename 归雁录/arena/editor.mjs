// 归雁录 · 青溪演武堂 4V4 阵容自由搭配编辑器
// 原生 ECMAScript Module，无外部依赖，浏览器与 Node 兼容。

const STORAGE_KEY = 'guiyanlu_arena_lineup_slots_v1';
const SLOT_DEFS = [
  { index: 0, type: '套路', label: '套路', sub: '必选', required: true },
  { index: 1, type: '内功', label: '内功', sub: '可选', required: false },
  { index: 2, type: '轻功', label: '轻功', sub: '可选', required: false },
  { index: 3, type: '秘技', label: '秘技·左', sub: '先序', required: false },
  { index: 4, type: '秘技', label: '秘技·右', sub: '次序', required: false }
];
const POS_LABELS = ['壹·首位', '贰·次位', '叁·三位', '肆·末位'];
const SAVE_SLOT_NAMES = ['甲卷', '乙卷', '丙卷'];

// 每边四套有效预设（严格保证同边英雄与武学唯一、槽位类型匹配、套路非空）
const PRESETS = {
  left: [
    {
      id: 'L1',
      name: '渡口旧部 · 反击护卫',
      desc: '贺山舍身反击，唐绯趁势追击，沈孤舟藏锋蓄势，叶岚双疗护阵。',
      team: [
        { hero: 'H02', alt: false, slots: ['S04', 'S09', 'S19', 'S25', 'S27'], variants: [] },
        { hero: 'H04', alt: false, slots: ['S02', 'S11', 'S17', 'S28', 'S31'], variants: [] },
        { hero: 'H01', alt: false, slots: ['S01', 'S14', 'S21', 'S26', 'S37'], variants: ['S01'] },
        { hero: 'H03', alt: false, slots: ['S05', 'S12', 'S23', 'S38', 'S40'], variants: ['S05'] }
      ]
    },
    {
      id: 'L2',
      name: '霜刃疾风 · 先制速杀',
      desc: '白霜破盾燃薪，闻七满血突袭，燕三娘号令提速，江闻笛余音叠盾。',
      team: [
        { hero: 'H09', alt: false, slots: ['S01', 'S16', 'S17', 'S26', 'S31'], variants: ['S01', 'S16'] },
        { hero: 'H05', alt: true,  slots: ['S03', 'S11', 'S20', 'S36', 'S33'], variants: ['S03'] },
        { hero: 'H11', alt: false, slots: ['S08', 'S14', 'S22', 'S28', 'S30'], variants: [] },
        { hero: 'H08', alt: true,  slots: ['S07', 'S13', 'S21', 'S40', 'S34'], variants: [] }
      ]
    },
    {
      id: 'L3',
      name: '药庐缠毒 · 铜墙铁壁',
      desc: '净尘周渡固守前排，容紫双目标叠毒爆伤，叶岚济众续航耗敌。',
      team: [
        { hero: 'H06', alt: true,  slots: ['S04', 'S13', 'S18', 'S35', 'S39'], variants: ['S04'] },
        { hero: 'H10', alt: false, slots: ['S08', 'S09', 'S24', 'S25', 'S32'], variants: [] },
        { hero: 'H07', alt: true,  slots: ['S06', 'S15', 'S23', 'S30', 'S29'], variants: ['S06'] },
        { hero: 'H03', alt: true,  slots: ['S05', 'S12', 'S21', 'S38', 'S34'], variants: [] }
      ]
    },
    {
      id: 'L4',
      name: '孤舟藏锋 · 残血反扑',
      desc: '段魁破釜困兽吸血，燕三娘增益慢速重炮，沈孤舟二轮藏锋一剑定音。',
      team: [
        { hero: 'H12', alt: false, slots: ['S02', 'S10', 'S18', 'S39', 'S27'], variants: ['S02'] },
        { hero: 'H01', alt: true,  slots: ['S01', 'S16', 'S22', 'S37', 'S33'], variants: [] },
        { hero: 'H11', alt: true,  slots: ['S08', 'S14', 'S24', 'S36', 'S28'], variants: ['S08'] },
        { hero: 'H06', alt: false, slots: ['S04', 'S13', 'S21', 'S35', 'S40'], variants: ['S13'] }
      ]
    }
  ],
  right: [
    {
      id: 'R1',
      name: '黑风寨主 · 霸刀强攻',
      desc: '段魁先制压阵，周渡舍身抗伤，闻七飞燕点杀，容紫封脉施毒。',
      team: [
        { hero: 'H12', alt: false, slots: ['S02', 'S16', 'S18', 'S39', 'S26'], variants: ['S02'] },
        { hero: 'H10', alt: false, slots: ['S08', 'S09', 'S24', 'S25', 'S35'], variants: [] },
        { hero: 'H05', alt: false, slots: ['S03', 'S11', 'S17', 'S31', 'S36'], variants: ['S03'] },
        { hero: 'H07', alt: false, slots: ['S06', 'S15', 'S23', 'S30', 'S32'], variants: ['S06'] }
      ]
    },
    {
      id: 'R2',
      name: '剑院试锋 · 寒锋连追',
      desc: '净尘护盾反击，白霜藏锋破盾，唐绯破盾追击，江闻笛全队清毒。',
      team: [
        { hero: 'H06', alt: false, slots: ['S04', 'S13', 'S18', 'S25', 'S27'], variants: ['S13'] },
        { hero: 'H09', alt: false, slots: ['S01', 'S14', 'S21', 'S37', 'S31'], variants: ['S01'] },
        { hero: 'H04', alt: true,  slots: ['S02', 'S11', 'S17', 'S28', 'S26'], variants: [] },
        { hero: 'H08', alt: false, slots: ['S07', 'S12', 'S22', 'S40', 'S34'], variants: ['S07'] }
      ]
    },
    {
      id: 'R3',
      name: '水寨连环 · 破甲封脉',
      desc: '贺山高伤反击，燕三娘鸣镝破甲，周渡抗反击护盾，容紫试药封疗。',
      team: [
        { hero: 'H02', alt: true,  slots: ['S04', 'S09', 'S19', 'S27', 'S35'], variants: [] },
        { hero: 'H11', alt: false, slots: ['S08', 'S10', 'S22', 'S36', 'S28'], variants: [] },
        { hero: 'H10', alt: true,  slots: ['S02', 'S13', 'S24', 'S33', 'S40'], variants: [] },
        { hero: 'H07', alt: true,  slots: ['S06', 'S15', 'S20', 'S30', 'S32'], variants: [] }
      ]
    },
    {
      id: 'R4',
      name: '青溪擂台 · 素心双守',
      desc: '贺山净尘双铁卫叠盾保命，江闻笛清毒解围，叶岚素心双疗守局。',
      team: [
        { hero: 'H02', alt: false, slots: ['S04', 'S09', 'S19', 'S25', 'S39'], variants: [] },
        { hero: 'H06', alt: true,  slots: ['S08', 'S13', 'S18', 'S35', 'S27'], variants: [] },
        { hero: 'H08', alt: false, slots: ['S07', 'S15', 'S21', 'S40', 'S34'], variants: ['S15'] },
        { hero: 'H03', alt: false, slots: ['S05', 'S12', 'S23', 'S38', 'S29'], variants: ['S05'] }
      ]
    }
  ]
};

const cleanupRegistry = new WeakMap();

function escHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function cloneEntry(entry) {
  return {
    hero: String(entry.hero),
    alt: Boolean(entry.alt),
    slots: [
      entry.slots[0] || null,
      entry.slots[1] || null,
      entry.slots[2] || null,
      entry.slots[3] || null,
      entry.slots[4] || null
    ],
    variants: Array.isArray(entry.variants) ? entry.variants.slice() : []
  };
}

function cloneSide(side) {
  return side.map(cloneEntry);
}

function sanitizeSide(rawSide, heroes, books) {
  const heroMap = new Map(heroes.map((h) => [h.id, h]));
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const styleBooks = books.filter((b) => b.type === '套路');
  const usedHeroes = new Set();
  const usedBooks = new Set();
  const input = Array.isArray(rawSide) ? rawSide : [];
  const result = [];

  for (let i = 0; i < 4; i++) {
    const src = input[i] && typeof input[i] === 'object' ? input[i] : {};
    let heroId = typeof src.hero === 'string' && heroMap.has(src.hero) && !usedHeroes.has(src.hero)
      ? src.hero
      : null;
    if (!heroId) {
      const fallbackHero = heroes.find((h) => !usedHeroes.has(h.id)) || heroes[0];
      heroId = fallbackHero ? fallbackHero.id : '';
    }
    if (heroId) usedHeroes.add(heroId);

    const srcSlots = Array.isArray(src.slots) ? src.slots : [];
    const slots = [null, null, null, null, null];

    for (let s = 0; s < 5; s++) {
      const bid = typeof srcSlots[s] === 'string' ? srcSlots[s] : null;
      const b = bid ? bookMap.get(bid) : null;
      if (b && b.type === SLOT_DEFS[s].type && !usedBooks.has(b.id)) {
        slots[s] = b.id;
        usedBooks.add(b.id);
      }
    }

    // 套路不得为空
    if (!slots[0]) {
      const heroObj = heroMap.get(heroId);
      const preferred = heroObj && heroObj.style ? bookMap.get(heroObj.style) : null;
      if (preferred && preferred.type === '套路' && !usedBooks.has(preferred.id)) {
        slots[0] = preferred.id;
        usedBooks.add(preferred.id);
      } else {
        const availStyle = styleBooks.find((b) => !usedBooks.has(b.id)) || styleBooks[0];
        if (availStyle) {
          slots[0] = availStyle.id;
          usedBooks.add(availStyle.id);
        }
      }
    }

    const slotSet = new Set(slots.filter(Boolean));
    const variants = [];
    if (Array.isArray(src.variants)) {
      for (const vid of src.variants) {
        if (typeof vid === 'string' && slotSet.has(vid) && !variants.includes(vid)) {
          variants.push(vid);
        }
      }
    }

    result.push({
      hero: heroId,
      alt: Boolean(src.alt),
      slots,
      variants
    });
  }

  return result;
}

function isStrictValidSide(rawSide, heroMap, bookMap) {
  if (!Array.isArray(rawSide) || rawSide.length !== 4) return false;
  const usedHeroes = new Set();
  const usedBooks = new Set();
  for (let i = 0; i < 4; i++) {
    const e = rawSide[i];
    if (!e || typeof e !== 'object') return false;
    if (typeof e.hero !== 'string' || !heroMap.has(e.hero) || usedHeroes.has(e.hero)) return false;
    usedHeroes.add(e.hero);
    if (!Array.isArray(e.slots) || e.slots.length !== 5) return false;
    for (let s = 0; s < 5; s++) {
      const bid = e.slots[s];
      if (s === 0 && (typeof bid !== 'string' || !bid)) return false;
      if (bid !== null) {
        if (typeof bid !== 'string') return false;
        const b = bookMap.get(bid);
        if (!b || b.type !== SLOT_DEFS[s].type || usedBooks.has(bid)) return false;
        usedBooks.add(bid);
      }
    }
    const slotSet = new Set(e.slots.filter(Boolean));
    if (e.variants !== undefined) {
      if (!Array.isArray(e.variants)) return false;
      for (const v of e.variants) {
        if (typeof v !== 'string' || !slotSet.has(v)) return false;
      }
    }
  }
  return true;
}

function computeStatModifiers(entry) {
  let defDelta = 0;
  let spdDelta = 0;
  const lightBook = entry.slots[2];
  const isVar = lightBook ? entry.variants.includes(lightBook) : false;
  if (lightBook === 'S17') {
    spdDelta += isVar ? 22 : 12;
    if (isVar) defDelta -= 8;
  } else if (lightBook === 'S18') {
    spdDelta += isVar ? -25 : -15;
    defDelta += isVar ? 14 : 10;
  }
  return { defDelta, spdDelta };
}

function formatTimeStamp(ts) {
  try {
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${m}-${day} ${hh}:${mm}`;
  } catch {
    return '';
  }
}

function createStorageAdapter(heroMap, bookMap) {
  let memorySlots = [null, null, null];
  let storageAvailable = true;
  let corruptedNotice = false;

  function probeStorage() {
    try {
      if (typeof globalThis === 'undefined' || !globalThis.localStorage) {
        storageAvailable = false;
        return null;
      }
      const ls = globalThis.localStorage;
      const testKey = '__gyl_ed_probe__';
      ls.setItem(testKey, '1');
      ls.removeItem(testKey);
      storageAvailable = true;
      return ls;
    } catch {
      storageAvailable = false;
      return null;
    }
  }

  function loadAll() {
    corruptedNotice = false;
    const ls = probeStorage();
    if (!ls) {
      return {
        slots: memorySlots.map((s) => (s ? { ...s, team: cloneSide(s.team) } : null)),
        storageAvailable: false,
        corruptedNotice: false
      };
    }
    try {
      const raw = ls.getItem(STORAGE_KEY);
      if (!raw) {
        return { slots: [null, null, null], storageAvailable: true, corruptedNotice: false };
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        corruptedNotice = true;
        return { slots: [null, null, null], storageAvailable: true, corruptedNotice: true };
      }
      const out = [null, null, null];
      for (let i = 0; i < 3; i++) {
        const item = parsed[i];
        if (item === null || item === undefined) {
          out[i] = null;
          continue;
        }
        if (
          typeof item === 'object' &&
          typeof item.name === 'string' &&
          isStrictValidSide(item.team, heroMap, bookMap)
        ) {
          out[i] = {
            name: item.name.slice(0, 24) || SAVE_SLOT_NAMES[i],
            savedAt: typeof item.savedAt === 'number' ? item.savedAt : Date.now(),
            sideHint: typeof item.sideHint === 'string' ? item.sideHint : '',
            team: cloneSide(item.team)
          };
        } else {
          corruptedNotice = true;
          out[i] = null;
        }
      }
      return { slots: out, storageAvailable: true, corruptedNotice };
    } catch {
      corruptedNotice = true;
      return { slots: [null, null, null], storageAvailable: true, corruptedNotice: true };
    }
  }

  function saveAt(slotIndex, payload) {
    const current = loadAll();
    const next = current.slots.slice();
    next[slotIndex] = payload
      ? {
          name: String(payload.name || SAVE_SLOT_NAMES[slotIndex]).trim().slice(0, 24) || SAVE_SLOT_NAMES[slotIndex],
          savedAt: Date.now(),
          sideHint: String(payload.sideHint || ''),
          team: cloneSide(payload.team)
        }
      : null;

    memorySlots = next.map((s) => (s ? { ...s, team: cloneSide(s.team) } : null));
    const ls = probeStorage();
    if (!ls) {
      return { ok: true, persisted: false };
    }
    try {
      ls.setItem(STORAGE_KEY, JSON.stringify(next));
      return { ok: true, persisted: true };
    } catch {
      storageAvailable = false;
      return { ok: true, persisted: false };
    }
  }

  return {
    loadAll,
    saveAt,
    isAvailable: () => storageAvailable,
    hasCorruptedNotice: () => corruptedNotice
  };
}

function buildStyles() {
  return `
.gyl-ed,
.gyl-ed *,
.gyl-ed *::before,
.gyl-ed *::after {
  box-sizing: border-box;
}

.gyl-ed {
  --ink: #123832;
  --pine: #20584c;
  --paper: #faf5e7;
  --paper-deep: #f2e9d2;
  --cinnabar: #9c3825;
  --cinnabar-dark: #7d2a1b;
  --gold: #c5a062;
  --gold-soft: rgba(197, 160, 98, 0.22);
  --line: rgba(18, 56, 50, 0.22);
  --line-strong: rgba(18, 56, 50, 0.42);
  --muted: rgba(18, 56, 50, 0.68);
  --font-title: "Songti SC", "STSong", "SimSun", "Noto Serif CJK SC", "Source Han Serif SC", Georgia, serif;
  --font-body: "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Noto Sans CJK SC", sans-serif;

  position: relative;
  width: 100%;
  min-height: 100%;
  background-color: var(--paper);
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 13px;
  line-height: 1.45;
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  overflow-y: auto;
}

.gyl-ed-veil {
  position: relative;
  z-index: 1;
  width: 100%;
  min-height: 100%;
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  background: linear-gradient(
    180deg,
    rgba(250, 245, 231, 0.84) 0%,
    rgba(250, 245, 231, 0.76) 52%,
    rgba(242, 233, 210, 0.88) 100%
  );
}

/* 美术精灵占位：仅设尺寸与盒模型，不覆写宿主 background-* */
.gyl-ed .portrait {
  display: block;
  flex-shrink: 0;
  width: 56px;
  height: 56px;
  border-radius: 2px;
}

.gyl-ed .portrait.gyl-p-lg {
  width: 104px;
  height: 104px;
}

.gyl-ed .portrait.gyl-p-md {
  width: 64px;
  height: 64px;
}

.gyl-ed .portrait.gyl-p-sm {
  width: 38px;
  height: 38px;
}

.gyl-ed .bookIcon {
  display: block;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 2px;
}

.gyl-ed .bookIcon.gyl-b-lg {
  width: 46px;
  height: 46px;
}

.gyl-ed .bookIcon.gyl-b-sm {
  width: 30px;
  height: 30px;
}

.gyl-ed-artframe {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background-color: rgba(18, 56, 50, 0.08);
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  padding: 2px;
  box-shadow: inset 0 0 0 1px rgba(250, 245, 231, 0.65);
}

.gyl-ed-artframe-gold {
  border-color: var(--gold);
  box-shadow: inset 0 0 0 1px rgba(197, 160, 98, 0.45), 0 2px 8px rgba(18, 56, 50, 0.12);
}

/* 顶栏 */
.gyl-ed-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 18px;
  background: rgba(250, 245, 231, 0.94);
  border-bottom: 1px solid var(--line-strong);
  box-shadow: 0 2px 10px rgba(18, 56, 50, 0.08);
  position: sticky;
  top: 0;
  z-index: 20;
}

.gyl-ed-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.gyl-ed-seal {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background-color: var(--cinnabar);
  color: var(--paper);
  font-family: var(--font-title);
  font-weight: 700;
  font-size: 13px;
  line-height: 1.05;
  letter-spacing: 1px;
  border: 1px solid #6e2214;
  box-shadow: inset 0 0 0 1px rgba(250, 245, 231, 0.4);
  border-radius: 2px;
  flex-shrink: 0;
}

.gyl-ed-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.gyl-ed-title {
  margin: 0;
  font-family: var(--font-title);
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--ink);
  line-height: 1.15;
}

.gyl-ed-subtitle {
  font-size: 11px;
  color: var(--muted);
  letter-spacing: 1px;
}

.gyl-ed-side-switch {
  display: inline-flex;
  align-items: center;
  background: rgba(18, 56, 50, 0.07);
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  padding: 2px;
  gap: 2px;
}

.gyl-ed-side-btn {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink);
  font-family: var(--font-title);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 1.5px;
  padding: 7px 16px;
  min-height: 36px;
  cursor: pointer;
  border-radius: 2px;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.gyl-ed-side-btn:hover {
  background: rgba(18, 56, 50, 0.08);
}

.gyl-ed-side-btn.is-active {
  background: var(--ink);
  color: var(--paper);
  border-color: var(--gold);
}

.gyl-ed-side-btn.is-active.is-right {
  background: var(--pine);
  border-color: var(--gold);
}

.gyl-ed-side-dot {
  width: 7px;
  height: 7px;
  border-radius: 1px;
  transform: rotate(45deg);
  background: var(--gold);
  opacity: 0.45;
}

.gyl-ed-side-btn.is-active .gyl-ed-side-dot {
  opacity: 1;
}

.gyl-ed-toolbar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.gyl-ed-btn {
  appearance: none;
  font-family: var(--font-body);
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
  background: rgba(250, 245, 231, 0.92);
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  padding: 7px 12px;
  min-height: 36px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  white-space: nowrap;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.gyl-ed-btn:hover:not(:disabled) {
  background: var(--paper-deep);
  border-color: var(--ink);
}

.gyl-ed-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.gyl-ed-btn-sm {
  font-size: 12px;
  padding: 4px 9px;
  min-height: 28px;
}

.gyl-ed-btn-pine {
  background: var(--pine);
  color: var(--paper);
  border-color: var(--ink);
}

.gyl-ed-btn-pine:hover:not(:disabled) {
  background: var(--ink);
  border-color: var(--gold);
}

.gyl-ed-btn-danger {
  color: var(--cinnabar);
  border-color: rgba(156, 56, 37, 0.45);
}

.gyl-ed-btn-danger:hover:not(:disabled) {
  background: rgba(156, 56, 37, 0.1);
  border-color: var(--cinnabar);
}

.gyl-ed-fight-btn {
  appearance: none;
  font-family: var(--font-title);
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 3px;
  color: var(--paper);
  background: linear-gradient(180deg, #ab412d 0%, var(--cinnabar) 60%, var(--cinnabar-dark) 100%);
  border: 1px solid #6b2114;
  box-shadow: inset 0 0 0 1px rgba(197, 160, 98, 0.65), 0 3px 10px rgba(156, 56, 37, 0.28);
  border-radius: 2px;
  padding: 8px 22px;
  min-height: 40px;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, filter 0.14s ease, box-shadow 0.14s ease;
}

.gyl-ed-fight-btn:hover {
  filter: brightness(1.06);
  box-shadow: inset 0 0 0 1px var(--gold), 0 4px 14px rgba(156, 56, 37, 0.36);
}

.gyl-ed-fight-btn:active {
  transform: translateY(1px);
}

/* 主体三栏 */
.gyl-ed-main {
  flex: 1 1 auto;
  width: 100%;
  max-width: 1480px;
  margin: 0 auto;
  padding: 12px 16px 16px;
  display: grid;
  grid-template-columns: 266px minmax(370px, 1.04fr) minmax(380px, 1.16fr);
  gap: 14px;
  align-items: start;
}

.gyl-ed-panel {
  background: rgba(250, 245, 231, 0.92);
  border: 1px solid var(--line-strong);
  border-radius: 3px;
  box-shadow: 0 3px 14px rgba(18, 56, 50, 0.08), inset 0 0 0 1px rgba(255, 255, 255, 0.45);
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.gyl-ed-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--line);
  background: linear-gradient(90deg, rgba(18, 56, 50, 0.06) 0%, rgba(197, 160, 98, 0.08) 100%);
}

.gyl-ed-panel-title {
  margin: 0;
  font-family: var(--font-title);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 1.5px;
  color: var(--ink);
  display: flex;
  align-items: center;
  gap: 6px;
}

.gyl-ed-panel-sub {
  font-size: 11px;
  color: var(--muted);
}

/* 左侧队列 */
.gyl-ed-roster {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.gyl-ed-hero-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 10px;
  background: rgba(250, 245, 231, 0.96);
  border: 1px solid var(--line);
  border-left: 3px solid rgba(18, 56, 50, 0.35);
  border-radius: 2px;
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease;
}

.gyl-ed-hero-card:hover {
  border-color: var(--pine);
  background: #fdfaf0;
}

.gyl-ed-hero-card.is-selected {
  border-color: var(--ink);
  border-left: 4px solid var(--cinnabar);
  background: linear-gradient(90deg, rgba(197, 160, 98, 0.16) 0%, rgba(250, 245, 231, 0.98) 70%);
  box-shadow: 0 2px 10px rgba(18, 56, 50, 0.12);
}

.gyl-ed-hero-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.gyl-ed-hero-meta {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.gyl-ed-hero-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}

.gyl-ed-hero-name {
  font-family: var(--font-title);
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
  letter-spacing: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gyl-ed-pos-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--pine);
  background: rgba(32, 88, 76, 0.1);
  border: 1px solid rgba(32, 88, 76, 0.25);
  padding: 0 5px;
  border-radius: 2px;
  flex-shrink: 0;
}

.gyl-ed-hero-sub {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 11px;
  color: var(--muted);
}

.gyl-ed-tag {
  display: inline-flex;
  align-items: center;
  font-size: 11px;
  line-height: 1.3;
  padding: 1px 6px;
  border-radius: 2px;
  border: 1px solid var(--line);
  background: rgba(18, 56, 50, 0.05);
  color: var(--ink);
  white-space: nowrap;
}

.gyl-ed-tag-gold {
  background: rgba(197, 160, 98, 0.22);
  border-color: var(--gold);
  color: #6b4e18;
  font-weight: 600;
}

.gyl-ed-tag-pine {
  background: rgba(32, 88, 76, 0.14);
  border-color: rgba(32, 88, 76, 0.45);
  color: var(--pine);
  font-weight: 600;
}

.gyl-ed-tag-red {
  background: rgba(156, 56, 37, 0.12);
  border-color: rgba(156, 56, 37, 0.42);
  color: var(--cinnabar);
  font-weight: 600;
}

.gyl-ed-hero-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  padding-top: 6px;
  border-top: 1px dashed rgba(18, 56, 50, 0.16);
}

.gyl-ed-order-btns {
  display: inline-flex;
  gap: 4px;
}

.gyl-ed-roster-foot {
  padding: 8px 10px 10px;
  border-top: 1px solid var(--line);
  font-size: 11px;
  color: var(--muted);
  background: rgba(18, 56, 50, 0.03);
}

/* 中央当前侠客与五槽 */
.gyl-ed-center-body {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.gyl-ed-showcase {
  display: flex;
  gap: 14px;
  align-items: stretch;
}

.gyl-ed-portrait-box {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.gyl-ed-portrait-plaque {
  position: relative;
  padding: 4px;
  border: 1px solid var(--ink);
  background: rgba(18, 56, 50, 0.07);
  box-shadow: inset 0 0 0 1px var(--gold), 0 3px 10px rgba(18, 56, 50, 0.12);
  border-radius: 2px;
}

.gyl-ed-portrait-plaque::before,
.gyl-ed-portrait-plaque::after {
  content: "";
  position: absolute;
  width: 8px;
  height: 8px;
  border-color: var(--cinnabar);
  border-style: solid;
  pointer-events: none;
}

.gyl-ed-portrait-plaque::before {
  top: -2px;
  left: -2px;
  border-width: 2px 0 0 2px;
}

.gyl-ed-portrait-plaque::after {
  bottom: -2px;
  right: -2px;
  border-width: 0 2px 2px 0;
}

.gyl-ed-hero-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.gyl-ed-hero-headline {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.gyl-ed-hero-title-group {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.gyl-ed-big-name {
  margin: 0;
  font-family: var(--font-title);
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 2px;
  color: var(--ink);
  line-height: 1.1;
}

.gyl-ed-lore {
  font-size: 12px;
  color: var(--muted);
  border-left: 2px solid var(--gold);
  padding-left: 8px;
  line-height: 1.4;
}

.gyl-ed-stats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.gyl-ed-stat-box {
  background: rgba(18, 56, 50, 0.045);
  border: 1px solid var(--line);
  border-radius: 2px;
  padding: 5px 6px;
  text-align: center;
}

.gyl-ed-stat-label {
  font-size: 11px;
  color: var(--muted);
  display: block;
}

.gyl-ed-stat-val {
  font-family: var(--font-title);
  font-size: 17px;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.2;
}

.gyl-ed-stat-delta {
  font-family: var(--font-body);
  font-size: 11px;
  font-weight: 600;
  margin-left: 2px;
}

.gyl-ed-stat-delta.is-pos {
  color: var(--pine);
}

.gyl-ed-stat-delta.is-neg {
  color: var(--cinnabar);
}

/* 天赋两支 */
.gyl-ed-section-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.gyl-ed-section-label {
  font-family: var(--font-title);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.gyl-ed-section-label::before {
  content: "";
  width: 3px;
  height: 13px;
  background: var(--cinnabar);
  display: inline-block;
}

.gyl-ed-talents {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.gyl-ed-talent-card {
  appearance: none;
  text-align: left;
  width: 100%;
  background: rgba(250, 245, 231, 0.9);
  border: 1px solid var(--line);
  border-radius: 2px;
  padding: 8px 10px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--ink);
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.gyl-ed-talent-card:hover {
  border-color: var(--pine);
  background: #fdfaf0;
}

.gyl-ed-talent-card.is-active {
  border-color: var(--pine);
  background: linear-gradient(180deg, rgba(32, 88, 76, 0.11) 0%, rgba(250, 245, 231, 0.96) 100%);
  box-shadow: inset 0 0 0 1px rgba(197, 160, 98, 0.55);
}

.gyl-ed-talent-card.is-active.is-alt {
  border-color: var(--gold);
  background: linear-gradient(180deg, rgba(197, 160, 98, 0.2) 0%, rgba(250, 245, 231, 0.96) 100%);
}

.gyl-ed-talent-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
}

.gyl-ed-talent-desc {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.4;
}

.gyl-ed-talent-card.is-active .gyl-ed-talent-desc {
  color: var(--ink);
}

/* 五个装备槽 */
.gyl-ed-slots-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.gyl-ed-slot-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  background: rgba(250, 245, 231, 0.95);
  border: 1px solid var(--line);
  border-radius: 2px;
  cursor: pointer;
  min-width: 0;
  transition: border-color 0.14s ease, background-color 0.14s ease, box-shadow 0.14s ease;
}

.gyl-ed-slot-card.is-slot-main {
  grid-column: 1 / -1;
}

.gyl-ed-slot-card:hover {
  border-color: var(--pine);
  background: #fdfaf0;
}

.gyl-ed-slot-card.is-selected {
  border-color: var(--cinnabar);
  background: linear-gradient(90deg, rgba(197, 160, 98, 0.18) 0%, rgba(250, 245, 231, 0.98) 85%);
  box-shadow: inset 0 0 0 1px rgba(197, 160, 98, 0.65), 0 2px 8px rgba(156, 56, 37, 0.12);
}

.gyl-ed-slot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.gyl-ed-slot-label {
  font-family: var(--font-title);
  font-size: 13px;
  font-weight: 700;
  color: var(--pine);
  letter-spacing: 0.5px;
}

.gyl-ed-slot-card.is-selected .gyl-ed-slot-label {
  color: var(--cinnabar);
}

.gyl-ed-slot-body {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.gyl-ed-slot-empty-icon {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--line-strong);
  border-radius: 2px;
  font-family: var(--font-title);
  font-size: 12px;
  color: var(--muted);
  background: rgba(18, 56, 50, 0.03);
}

.gyl-ed-slot-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.gyl-ed-slot-bookname {
  font-family: var(--font-title);
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}

.gyl-ed-slot-effect {
  font-size: 11.5px;
  color: var(--muted);
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* 右侧武学库 */
.gyl-ed-books-controls {
  padding: 9px 12px;
  border-bottom: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(18, 56, 50, 0.025);
}

.gyl-ed-filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.gyl-ed-tabs {
  display: inline-flex;
  gap: 4px;
  flex-wrap: wrap;
}

.gyl-ed-tab {
  appearance: none;
  border: 1px solid var(--line);
  background: rgba(250, 245, 231, 0.9);
  color: var(--ink);
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  min-height: 30px;
  border-radius: 2px;
  cursor: pointer;
}

.gyl-ed-tab:hover {
  border-color: var(--pine);
}

.gyl-ed-tab.is-active {
  background: var(--ink);
  color: var(--paper);
  border-color: var(--gold);
}

.gyl-ed-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
}

.gyl-ed-search {
  width: 100%;
  height: 32px;
  padding: 4px 10px;
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  background: #fffdf7;
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 12.5px;
}

.gyl-ed-search:focus {
  outline: none;
  border-color: var(--pine);
  box-shadow: 0 0 0 2px rgba(32, 88, 76, 0.14);
}

/* 选定武学详览卡 */
.gyl-ed-inspector {
  padding: 10px 12px;
  border-bottom: 1px solid var(--line-strong);
  background: linear-gradient(180deg, rgba(197, 160, 98, 0.12) 0%, rgba(250, 245, 231, 0.96) 100%);
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.gyl-ed-inspector-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.gyl-ed-inspector-id {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.gyl-ed-inspector-title {
  font-family: var(--font-title);
  font-size: 17px;
  font-weight: 700;
  color: var(--ink);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.gyl-ed-inspector-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  flex-wrap: wrap;
}

.gyl-ed-stance-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}

.gyl-ed-stance-box {
  appearance: none;
  text-align: left;
  width: 100%;
  padding: 6px 8px;
  border: 1px solid var(--line);
  border-radius: 2px;
  background: rgba(250, 245, 231, 0.92);
  color: var(--ink);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.gyl-ed-stance-box:hover {
  border-color: var(--pine);
}

.gyl-ed-stance-box.is-chosen {
  border-color: var(--pine);
  background: rgba(32, 88, 76, 0.1);
  box-shadow: inset 0 0 0 1px rgba(197, 160, 98, 0.45);
}

.gyl-ed-stance-box.is-chosen.is-var {
  border-color: var(--gold);
  background: rgba(197, 160, 98, 0.22);
}

.gyl-ed-stance-label {
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.gyl-ed-stance-text {
  font-size: 12px;
  line-height: 1.38;
  color: var(--ink);
}

/* 武学列表 */
.gyl-ed-book-list {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: calc(100vh - 335px);
  min-height: 260px;
  overflow-y: auto;
}

.gyl-ed-book-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px;
  border: 1px solid var(--line);
  border-radius: 2px;
  background: rgba(250, 245, 231, 0.96);
  cursor: pointer;
  transition: border-color 0.13s ease, background-color 0.13s ease, box-shadow 0.13s ease;
}

.gyl-ed-book-card:hover {
  border-color: var(--pine);
  background: #fdfaf0;
}

.gyl-ed-book-card.is-equipped-self {
  border-color: var(--pine);
  background: linear-gradient(90deg, rgba(32, 88, 76, 0.09) 0%, rgba(250, 245, 231, 0.98) 75%);
}

.gyl-ed-book-card.is-equipped-other {
  border-color: rgba(156, 56, 37, 0.38);
  background: rgba(156, 56, 37, 0.035);
}

.gyl-ed-book-card.is-focused {
  box-shadow: inset 0 0 0 1px var(--gold), 0 2px 8px rgba(18, 56, 50, 0.1);
}

.gyl-ed-book-top {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.gyl-ed-book-head-info {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.gyl-ed-book-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}

.gyl-ed-book-name {
  font-family: var(--font-title);
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.gyl-ed-book-effects {
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 12px;
  line-height: 1.38;
}

.gyl-ed-book-line {
  display: flex;
  gap: 5px;
  color: var(--ink);
}

.gyl-ed-book-line.is-var {
  color: var(--muted);
}

.gyl-ed-book-line.is-active-line {
  color: var(--ink);
  font-weight: 600;
}

.gyl-ed-book-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  padding-top: 5px;
  border-top: 1px dashed rgba(18, 56, 50, 0.14);
}

.gyl-ed-stance-pills {
  display: inline-flex;
  gap: 4px;
}

.gyl-ed-pill {
  appearance: none;
  border: 1px solid var(--line);
  background: rgba(250, 245, 231, 0.92);
  color: var(--ink);
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 9px;
  min-height: 26px;
  border-radius: 2px;
  cursor: pointer;
}

.gyl-ed-pill:hover {
  border-color: var(--pine);
}

.gyl-ed-pill.is-on {
  background: var(--pine);
  color: var(--paper);
  border-color: var(--ink);
}

.gyl-ed-pill.is-on-var {
  background: #8a6423;
  color: var(--paper);
  border-color: #6b4c17;
}

.gyl-ed-empty {
  text-align: center;
  padding: 28px 14px;
  color: var(--muted);
  font-size: 13px;
}

/* 弹窗 */
.gyl-ed-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(12, 30, 27, 0.56);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.gyl-ed-modal-backdrop.is-confirm-layer {
  z-index: 110;
  background: rgba(12, 30, 27, 0.66);
}

.gyl-ed-modal {
  width: 100%;
  max-width: 780px;
  max-height: 88vh;
  background: var(--paper);
  border: 1px solid var(--ink);
  box-shadow: inset 0 0 0 1px var(--gold), 0 14px 40px rgba(8, 24, 21, 0.36);
  border-radius: 3px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.gyl-ed-modal.is-sm {
  max-width: 480px;
}

.gyl-ed-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 16px;
  background: linear-gradient(90deg, var(--ink) 0%, var(--pine) 100%);
  color: var(--paper);
  border-bottom: 1px solid var(--gold);
}

.gyl-ed-modal-title {
  margin: 0;
  font-family: var(--font-title);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 2px;
}

.gyl-ed-modal-close {
  appearance: none;
  border: 1px solid rgba(250, 245, 231, 0.45);
  background: transparent;
  color: var(--paper);
  font-size: 13px;
  padding: 4px 10px;
  min-height: 30px;
  border-radius: 2px;
  cursor: pointer;
}

.gyl-ed-modal-close:hover {
  background: rgba(250, 245, 231, 0.16);
}

.gyl-ed-modal-body {
  padding: 14px 16px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.gyl-ed-modal-foot {
  padding: 10px 16px;
  border-top: 1px solid var(--line);
  background: rgba(18, 56, 50, 0.04);
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

/* 侠客图鉴/换人网格 */
.gyl-ed-hero-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.gyl-ed-pick-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 2px;
  background: #fdfaf0;
  cursor: pointer;
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}

.gyl-ed-pick-card:hover {
  border-color: var(--pine);
  box-shadow: 0 2px 8px rgba(18, 56, 50, 0.12);
}

.gyl-ed-pick-card.is-current {
  border-color: var(--gold);
  background: rgba(197, 160, 98, 0.16);
}

.gyl-ed-pick-card.is-deployed {
  border-color: rgba(156, 56, 37, 0.42);
}

.gyl-ed-pick-head {
  display: flex;
  gap: 10px;
  align-items: center;
}

.gyl-ed-pick-stats {
  font-size: 11.5px;
  color: var(--muted);
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.gyl-ed-pick-traits {
  font-size: 11.5px;
  color: var(--ink);
  line-height: 1.4;
  border-top: 1px dashed rgba(18, 56, 50, 0.15);
  padding-top: 5px;
}

/* 预设与阵簿卡片 */
.gyl-ed-card-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gyl-ed-preset-card {
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  padding: 10px 12px;
  background: #fdfaf0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.gyl-ed-preset-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.gyl-ed-preset-name {
  font-family: var(--font-title);
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
}

.gyl-ed-preset-desc {
  font-size: 12px;
  color: var(--muted);
}

.gyl-ed-mini-team {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.gyl-ed-mini-member {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border: 1px solid var(--line);
  background: var(--paper);
  border-radius: 2px;
  min-width: 0;
}

.gyl-ed-mini-member-text {
  min-width: 0;
  font-size: 11px;
  line-height: 1.25;
}

.gyl-ed-mini-member-name {
  font-weight: 700;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gyl-ed-notice {
  padding: 8px 10px;
  border: 1px solid var(--gold);
  background: rgba(197, 160, 98, 0.16);
  color: #6b4e18;
  border-radius: 2px;
  font-size: 12px;
}

.gyl-ed-confirm-box {
  padding: 10px 12px;
  border: 1px solid var(--line);
  background: #fdfaf0;
  border-radius: 2px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  line-height: 1.5;
}

.gyl-ed-input-inline {
  height: 32px;
  padding: 4px 8px;
  border: 1px solid var(--line-strong);
  border-radius: 2px;
  background: #fffdf7;
  color: var(--ink);
  font-family: var(--font-body);
  font-size: 13px;
  min-width: 150px;
  flex: 1 1 auto;
}

/* 轻量提示条 */
.gyl-ed-toast {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  z-index: 130;
  background: var(--ink);
  color: var(--paper);
  border: 1px solid var(--gold);
  box-shadow: 0 6px 20px rgba(8, 24, 21, 0.35);
  padding: 8px 16px;
  border-radius: 2px;
  font-size: 13px;
  letter-spacing: 0.5px;
  pointer-events: none;
}

/* 移动端三页签粘性导航（桌面隐藏，<=760px 启用） */
.gyl-ed-mobile-bar {
  display: none;
}

/* 响应式：中屏与窄屏兼容，避免裁切 */
@media (max-width: 1120px) {
  .gyl-ed-main {
    grid-template-columns: 245px minmax(0, 1fr);
  }
  .gyl-ed-books-panel {
    grid-column: 1 / -1;
  }
  .gyl-ed-book-list {
    max-height: none;
    min-height: 0;
  }
}

@media (max-width: 820px) {
  .gyl-ed-header {
    padding: 8px 12px;
  }
  .gyl-ed-main {
    grid-template-columns: minmax(0, 1fr);
    padding: 10px 10px 20px;
  }
  .gyl-ed-roster {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .gyl-ed-hero-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .gyl-ed-mini-team {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .gyl-ed-header {
    position: static;
    padding: 8px 10px;
    gap: 8px;
  }
  .gyl-ed-seal {
    width: 28px;
    height: 28px;
    font-size: 12px;
  }
  .gyl-ed-title {
    font-size: 18px;
    letter-spacing: 2px;
  }
  .gyl-ed-subtitle {
    display: none;
  }
  .gyl-ed-side-btn {
    padding: 5px 12px;
    min-height: 32px;
    font-size: 13px;
  }
  .gyl-ed-toolbar {
    width: 100%;
    gap: 5px;
  }
  .gyl-ed-toolbar .gyl-ed-btn {
    flex: 1 1 auto;
    padding: 5px 8px;
    min-height: 32px;
    font-size: 12px;
  }
  .gyl-ed-header .gyl-ed-fight-btn {
    display: none;
  }

  .gyl-ed-mobile-bar {
    display: flex;
    flex-direction: column;
    gap: 6px;
    position: sticky;
    top: 0;
    z-index: 25;
    padding: 7px 10px;
    background: rgba(250, 245, 231, 0.97);
    border-bottom: 1px solid var(--line-strong);
    box-shadow: 0 2px 10px rgba(18, 56, 50, 0.12);
  }
  .gyl-ed-mobile-ctx {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }
  .gyl-ed-mobile-ctx-info {
    display: flex;
    align-items: center;
    gap: 5px;
    min-width: 0;
    flex-wrap: wrap;
    font-size: 12px;
    color: var(--muted);
  }
  .gyl-ed-mobile-chip {
    appearance: none;
    border: 1px solid var(--line-strong);
    background: rgba(18, 56, 50, 0.06);
    color: var(--ink);
    font-family: var(--font-title);
    font-size: 13px;
    font-weight: 700;
    padding: 2px 8px;
    min-height: 26px;
    border-radius: 2px;
    cursor: pointer;
    white-space: nowrap;
  }
  .gyl-ed-mobile-chip.is-gold {
    border-color: var(--gold);
    background: rgba(197, 160, 98, 0.2);
    color: #6b4e18;
  }
  .gyl-ed-mobile-fight {
    appearance: none;
    font-family: var(--font-title);
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 2px;
    color: var(--paper);
    background: linear-gradient(180deg, #ab412d 0%, var(--cinnabar) 60%, var(--cinnabar-dark) 100%);
    border: 1px solid #6b2114;
    box-shadow: inset 0 0 0 1px rgba(197, 160, 98, 0.65);
    border-radius: 2px;
    padding: 5px 14px;
    min-height: 32px;
    cursor: pointer;
    flex-shrink: 0;
    white-space: nowrap;
  }
  .gyl-ed-mobile-tabs {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 5px;
  }
  .gyl-ed-mobile-tab {
    appearance: none;
    border: 1px solid var(--line-strong);
    background: rgba(250, 245, 231, 0.92);
    color: var(--ink);
    font-family: var(--font-title);
    font-size: 14px;
    font-weight: 700;
    letter-spacing: 1px;
    min-height: 36px;
    padding: 5px 6px;
    border-radius: 2px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }
  .gyl-ed-mobile-tab.is-active {
    background: var(--ink);
    color: var(--paper);
    border-color: var(--gold);
  }

  .gyl-ed-main {
    padding: 8px 10px 18px;
  }
  .gyl-ed-main[data-mobile-tab="roster"] .gyl-ed-pane-hero,
  .gyl-ed-main[data-mobile-tab="roster"] .gyl-ed-pane-books,
  .gyl-ed-main[data-mobile-tab="hero"] .gyl-ed-pane-roster,
  .gyl-ed-main[data-mobile-tab="hero"] .gyl-ed-pane-books,
  .gyl-ed-main[data-mobile-tab="books"] .gyl-ed-pane-roster,
  .gyl-ed-main[data-mobile-tab="books"] .gyl-ed-pane-hero {
    display: none;
  }

  .gyl-ed-roster {
    grid-template-columns: minmax(0, 1fr);
    padding: 8px;
    gap: 7px;
  }
  .gyl-ed-hero-card {
    padding: 8px 9px;
    gap: 6px;
  }
  .gyl-ed-center-body {
    padding: 10px;
    gap: 10px;
  }
  .gyl-ed-showcase {
    flex-direction: row;
    align-items: flex-start;
    text-align: left;
    gap: 10px;
  }
  .gyl-ed .portrait.gyl-p-lg {
    width: 72px;
    height: 72px;
  }
  .gyl-ed-big-name {
    font-size: 20px;
  }
  .gyl-ed-hero-headline {
    justify-content: flex-start;
  }
  .gyl-ed-stats {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
  }
  .gyl-ed-stat-box {
    padding: 4px 3px;
  }
  .gyl-ed-stat-val {
    font-size: 15px;
  }
  .gyl-ed-talents,
  .gyl-ed-slots-grid,
  .gyl-ed-stance-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
`;
}

export function mountEditor(root, options) {
  if (!root) return;
  const prevCleanup = cleanupRegistry.get(root);
  if (typeof prevCleanup === 'function') {
    prevCleanup();
  }

  const opts = options || {};
  const heroes = Array.isArray(opts.heroes) ? opts.heroes.slice() : [];
  const books = Array.isArray(opts.books) ? opts.books.slice() : [];
  const onFight = typeof opts.onFight === 'function' ? opts.onFight : () => {};

  const heroMap = new Map(heroes.map((h) => [h.id, h]));
  const bookMap = new Map(books.map((b) => [b.id, b]));

  // 严格以传入的 left / right 为初始配置，绝不自动从 localStorage 覆盖
  const initialLeft = sanitizeSide(opts.left, heroes, books);
  const initialRight = sanitizeSide(opts.right, heroes, books);

  const storage = createStorageAdapter(heroMap, bookMap);

  const state = {
    left: cloneSide(initialLeft),
    right: cloneSide(initialRight),
    activeSide: 'left',
    selectedHeroIndex: 0,
    selectedSlot: 0,
    mobileTab: 'roster', // 'roster' | 'hero' | 'books'
    focusedBookId: initialLeft[0] && initialLeft[0].slots[0] ? initialLeft[0].slots[0] : (books[0] ? books[0].id : null),
    bookFilter: 'slot', // 'slot' | 'all' | 'free' | 'equipped'
    bookSearch: '',
    heroModal: null, // null | { mode: 'pick' | 'gallery', search: '', role: 'all' }
    drawerModal: null, // null | 'presets' | 'storage'
    presetSideTab: 'left',
    saveSlotInputs: ['', '', ''],
    confirmModal: null, // null | { title, lines, confirmText, cancelText, danger, onConfirm, extraAction? }
    toast: null
  };

  let toastTimer = null;

  function getSide(sideKey) {
    return sideKey === 'right' ? state.right : state.left;
  }

  function currentSide() {
    return getSide(state.activeSide);
  }

  function currentEntry() {
    return currentSide()[state.selectedHeroIndex];
  }

  function sideTitle(sideKey) {
    return sideKey === 'right' ? '对手' : '我方';
  }

  function showToast(msg) {
    state.toast = msg;
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    const existing = root.querySelector('.gyl-ed-toast');
    if (existing) {
      existing.textContent = msg;
    } else {
      const container = root.querySelector('.gyl-ed');
      if (container && root.ownerDocument) {
        const el = root.ownerDocument.createElement('div');
        el.className = 'gyl-ed-toast';
        el.textContent = msg;
        container.appendChild(el);
      }
    }
    toastTimer = setTimeout(() => {
      state.toast = null;
      const el = root.querySelector('.gyl-ed-toast');
      if (el) el.remove();
    }, 2400);
  }

  function findBookHolder(side, bookId) {
    for (let hi = 0; hi < side.length; hi++) {
      const slots = side[hi].slots;
      for (let si = 0; si < slots.length; si++) {
        if (slots[si] === bookId) {
          return { heroIndex: hi, slotIndex: si };
        }
      }
    }
    return null;
  }

  function setEntryVariant(entry, bookId, useVariant) {
    const idx = entry.variants.indexOf(bookId);
    if (useVariant) {
      if (idx === -1 && entry.slots.includes(bookId)) {
        entry.variants.push(bookId);
      }
    } else if (idx !== -1) {
      entry.variants.splice(idx, 1);
    }
  }

  function syncFocusToSelectedSlot() {
    const entry = currentEntry();
    const equippedId = entry ? entry.slots[state.selectedSlot] : null;
    if (equippedId) {
      state.focusedBookId = equippedId;
    } else {
      const slotType = SLOT_DEFS[state.selectedSlot].type;
      const firstMatch = books.find((b) => b.type === slotType);
      state.focusedBookId = firstMatch ? firstMatch.id : null;
    }
  }

  function resolveTargetSlotForBook(book, entry) {
    if (SLOT_DEFS[state.selectedSlot].type === book.type) {
      return state.selectedSlot;
    }
    if (book.type === '套路') return 0;
    if (book.type === '内功') return 1;
    if (book.type === '轻功') return 2;
    if (book.type === '秘技') {
      if (entry.slots[3] === book.id) return 3;
      if (entry.slots[4] === book.id) return 4;
      if (entry.slots[3] === null) return 3;
      if (entry.slots[4] === null) return 4;
      return 3;
    }
    return state.selectedSlot;
  }

  function requestEquipBook(bookId, desiredVariant) {
    const book = bookMap.get(bookId);
    if (!book) return;
    const side = currentSide();
    const curIdx = state.selectedHeroIndex;
    const entry = side[curIdx];
    const targetSlot = resolveTargetSlotForBook(book, entry);
    state.selectedSlot = targetSlot;
    state.focusedBookId = bookId;

    const holder = findBookHolder(side, bookId);

    // 1. 无人持有：直接装配
    if (!holder) {
      const oldBookId = entry.slots[targetSlot];
      if (oldBookId) {
        setEntryVariant(entry, oldBookId, false);
      }
      entry.slots[targetSlot] = bookId;
      setEntryVariant(entry, bookId, Boolean(desiredVariant));
      state.mobileTab = 'hero';
      const heroObj = heroMap.get(entry.hero);
      showToast(`「${heroObj ? heroObj.name : ''}」已装「${book.name}」${desiredVariant ? '（变招）' : ''}`);
      render();
      return;
    }

    // 2. 当前侠客当前槽已持有：切换变招或聚焦
    if (holder.heroIndex === curIdx && holder.slotIndex === targetSlot) {
      if (desiredVariant !== undefined) {
        setEntryVariant(entry, bookId, Boolean(desiredVariant));
        showToast(`「${book.name}」已切为${desiredVariant ? '变招' : '本招'}`);
      }
      render();
      return;
    }

    // 3. 当前侠客另一秘技槽持有：自动互换两秘技位并保留双方变招
    if (holder.heroIndex === curIdx && holder.slotIndex !== targetSlot) {
      const otherSlot = holder.slotIndex;
      const temp = entry.slots[targetSlot];
      entry.slots[targetSlot] = entry.slots[otherSlot];
      entry.slots[otherSlot] = temp;
      if (desiredVariant !== undefined) {
        setEntryVariant(entry, bookId, Boolean(desiredVariant));
      }
      state.mobileTab = 'hero';
      const heroObj = heroMap.get(entry.hero);
      showToast(`已互换「${heroObj ? heroObj.name : ''}」的左右秘技槽位`);
      render();
      return;
    }

    // 4. 同边其他队友持有：清晰确认交换/移装，保留变招配置
    const otherEntry = side[holder.heroIndex];
    const otherSlot = holder.slotIndex;
    const otherHero = heroMap.get(otherEntry.hero);
    const curHero = heroMap.get(entry.hero);
    const curBookId = entry.slots[targetSlot];
    const curBook = curBookId ? bookMap.get(curBookId) : null;
    const otherHadVar = otherEntry.variants.includes(bookId);
    const curHadVar = curBookId ? entry.variants.includes(curBookId) : false;
    const finalVarForIncoming = desiredVariant !== undefined ? Boolean(desiredVariant) : otherHadVar;

    const lines = [
      `「${book.name}」（当前${otherHadVar ? '变招' : '本招'}）已装备在「${otherHero ? otherHero.name : ''}」的${SLOT_DEFS[otherSlot].label}。`
    ];
    if (curBook) {
      lines.push(
        `确认交换后：「${curHero ? curHero.name : ''}」获得「${book.name}」（${finalVarForIncoming ? '变招' : '本招'}），「${otherHero ? otherHero.name : ''}」换得「${curBook.name}」（保留${curHadVar ? '变招' : '本招'}）。`
      );
    } else {
      lines.push(
        `确认移装后：「${curHero ? curHero.name : ''}」装入「${book.name}」（${finalVarForIncoming ? '变招' : '本招'}），「${otherHero ? otherHero.name : ''}」的${SLOT_DEFS[otherSlot].label}将置空。`
      );
    }

    state.confirmModal = {
      title: curBook ? '同书冲突 · 确认交换' : '同书冲突 · 确认移装',
      lines,
      confirmText: curBook ? '确认交换' : '确认移装',
      cancelText: '取消',
      danger: false,
      onConfirm: () => {
        setEntryVariant(otherEntry, bookId, false);
        if (curBookId) {
          setEntryVariant(entry, curBookId, false);
        }
        otherEntry.slots[otherSlot] = curBookId || null;
        entry.slots[targetSlot] = bookId;
        if (curBookId && curHadVar) {
          setEntryVariant(otherEntry, curBookId, true);
        }
        if (finalVarForIncoming) {
          setEntryVariant(entry, bookId, true);
        }
        state.confirmModal = null;
        state.mobileTab = 'hero';
        showToast(curBook ? `已交换「${book.name}」与「${curBook.name}」` : `已移装「${book.name}」`);
        render();
      }
    };
    render();
  }

  function unequipSlot(slotIndex) {
    if (slotIndex === 0) {
      showToast('套路为必选槽位，不可卸空');
      return;
    }
    const entry = currentEntry();
    const bookId = entry.slots[slotIndex];
    if (!bookId) return;
    const book = bookMap.get(bookId);
    setEntryVariant(entry, bookId, false);
    entry.slots[slotIndex] = null;
    showToast(`已卸下「${book ? book.name : ''}」`);
    render();
  }

  function swapSecretSlots() {
    const entry = currentEntry();
    if (!entry.slots[3] && !entry.slots[4]) {
      showToast('两处秘技槽均为空，无需互换');
      return;
    }
    const tmp = entry.slots[3];
    entry.slots[3] = entry.slots[4];
    entry.slots[4] = tmp;
    const heroObj = heroMap.get(entry.hero);
    showToast(`已互换「${heroObj ? heroObj.name : ''}」的秘技·左与秘技·右`);
    render();
  }

  function moveHeroOrder(index, delta) {
    const target = index + delta;
    const side = currentSide();
    if (target < 0 || target >= side.length) return;
    const tmp = side[index];
    side[index] = side[target];
    side[target] = tmp;
    if (state.selectedHeroIndex === index) {
      state.selectedHeroIndex = target;
    } else if (state.selectedHeroIndex === target) {
      state.selectedHeroIndex = index;
    }
    showToast(`已调整队位至${POS_LABELS[target]}`);
    render();
  }

  function requestPickHero(newHeroId) {
    const side = currentSide();
    const curIdx = state.selectedHeroIndex;
    const curEntry = side[curIdx];
    const newHero = heroMap.get(newHeroId);
    const curHero = heroMap.get(curEntry.hero);
    if (!newHero) return;

    if (curEntry.hero === newHeroId) {
      state.heroModal = null;
      render();
      return;
    }

    const existingIdx = side.findIndex((e) => e.hero === newHeroId);
    if (existingIdx !== -1) {
      state.confirmModal = {
        title: '重人冲突 · 确认互换队位',
        lines: [
          `「${newHero.name}」已在当前阵容的 ${POS_LABELS[existingIdx]}。`,
          `确认将 ${POS_LABELS[curIdx]} 的「${curHero ? curHero.name : ''}」与 ${POS_LABELS[existingIdx]} 的「${newHero.name}」互换队位？`,
          '互换后将完整保留双方已装配的武学、变招与天赋分支。'
        ],
        confirmText: '确认交换',
        cancelText: '取消',
        danger: false,
        onConfirm: () => {
          const tmp = side[curIdx];
          side[curIdx] = side[existingIdx];
          side[existingIdx] = tmp;
          state.confirmModal = null;
          state.heroModal = null;
          state.mobileTab = 'hero';
          syncFocusToSelectedSlot();
          showToast(`已互换「${newHero.name}」与「${curHero ? curHero.name : ''}」队位`);
          render();
        }
      };
      render();
      return;
    }

    curEntry.hero = newHeroId;
    curEntry.alt = false;
    state.heroModal = null;
    state.mobileTab = 'hero';
    showToast(`已改派「${newHero.name}」镇守${POS_LABELS[curIdx]}`);
    render();
  }

  function swapBothSides() {
    const tmp = state.left;
    state.left = state.right;
    state.right = tmp;
    syncFocusToSelectedSlot();
    showToast('已互换我方与对手阵容');
    render();
  }

  function openResetConfirm() {
    const curName = sideTitle(state.activeSide);
    state.confirmModal = {
      title: '重置阵容 · 二次确认',
      lines: [
        `重置操作将放弃当前未保存的搭配改动，还原为进入演武堂时的初始阵容。`,
        `可仅重置「${curName}」，或同时还原双方阵容。`
      ],
      confirmText: `重置${curName}`,
      cancelText: '取消',
      danger: true,
      extraAction: {
        text: '重置双方全部',
        onClick: () => {
          state.left = cloneSide(initialLeft);
          state.right = cloneSide(initialRight);
          state.selectedHeroIndex = 0;
          state.selectedSlot = 0;
          state.confirmModal = null;
          syncFocusToSelectedSlot();
          showToast('已重置我方与对手为初始阵容');
          render();
        }
      },
      onConfirm: () => {
        if (state.activeSide === 'right') {
          state.right = cloneSide(initialRight);
        } else {
          state.left = cloneSide(initialLeft);
        }
        state.selectedHeroIndex = 0;
        state.selectedSlot = 0;
        state.confirmModal = null;
        syncFocusToSelectedSlot();
        showToast(`已重置${curName}为初始阵容`);
        render();
      }
    };
    render();
  }

  function applyPreset(presetSide, presetId) {
    const list = PRESETS[presetSide] || [];
    const found = list.find((p) => p.id === presetId);
    if (!found) return;
    const sanitized = sanitizeSide(found.team, heroes, books);
    if (state.activeSide === 'right') {
      state.right = sanitized;
    } else {
      state.left = sanitized;
    }
    state.selectedHeroIndex = 0;
    state.selectedSlot = 0;
    state.drawerModal = null;
    syncFocusToSelectedSlot();
    showToast(`已为${sideTitle(state.activeSide)}套用预设「${found.name}」`);
    render();
  }

  function triggerFight() {
    const leftClean = sanitizeSide(state.left, heroes, books);
    const rightClean = sanitizeSide(state.right, heroes, books);
    state.left = cloneSide(leftClean);
    state.right = cloneSide(rightClean);
    onFight({
      left: cloneSide(leftClean),
      right: cloneSide(rightClean)
    });
  }

  function getFilteredBooks() {
    const side = currentSide();
    const slotType = SLOT_DEFS[state.selectedSlot].type;
    const kw = state.bookSearch.trim().toLowerCase();

    return books.filter((b) => {
      if (state.bookFilter === 'slot' && b.type !== slotType) return false;
      const holder = findBookHolder(side, b.id);
      if (state.bookFilter === 'free' && holder !== null) return false;
      if (state.bookFilter === 'equipped' && holder === null) return false;

      if (kw) {
        const hay = `${b.name} ${b.id} ${b.type} ${b.source || ''} ${b.effect || ''} ${b.variant || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });
  }

  function renderBookListHtml() {
    const side = currentSide();
    const curIdx = state.selectedHeroIndex;
    const curEntry = side[curIdx];
    const curHero = heroMap.get(curEntry.hero);
    const filtered = getFilteredBooks();

    if (filtered.length === 0) {
      return `<div class="gyl-ed-empty">未找到符合条件的武学秘籍，可清空搜索词或切至「全部40卷」查看。</div>`;
    }

    return filtered
      .map((book) => {
        const holder = findBookHolder(side, book.id);
        const isSelf = holder && holder.heroIndex === curIdx;
        const isOther = holder && holder.heroIndex !== curIdx;
        const isFocused = state.focusedBookId === book.id;
        const isSignature = curHero && curHero.style === book.id;

        const holderEntry = holder ? side[holder.heroIndex] : null;
        const holderHero = holderEntry ? heroMap.get(holderEntry.hero) : null;
        const isVarActive = holderEntry ? holderEntry.variants.includes(book.id) : false;

        let statusTag = `<span class="gyl-ed-tag">未装</span>`;
        if (isSelf) {
          statusTag = `<span class="gyl-ed-tag gyl-ed-tag-pine">已装·${SLOT_DEFS[holder.slotIndex].label}</span>`;
        } else if (isOther) {
          statusTag = `<span class="gyl-ed-tag gyl-ed-tag-red">已装·${escHtml(holderHero ? holderHero.name : '')}</span>`;
        }

        const cardCls = [
          'gyl-ed-book-card',
          isSelf ? 'is-equipped-self' : '',
          isOther ? 'is-equipped-other' : '',
          isFocused ? 'is-focused' : ''
        ]
          .filter(Boolean)
          .join(' ');

        const actionLabel = isSelf
          ? (holder.slotIndex !== state.selectedSlot && book.type === '秘技' ? '换至本槽' : '已装备')
          : isOther
          ? '交换装配'
          : '点击装配';

        return `
          <div class="${cardCls}" data-book="${escHtml(book.id)}" role="button" tabindex="0">
            <div class="gyl-ed-book-top">
              <span class="gyl-ed-artframe ${isSelf ? 'gyl-ed-artframe-gold' : ''}">
                <i class="bookIcon" style="--tile:${Number(book.tile) || 0}"></i>
              </span>
              <div class="gyl-ed-book-head-info">
                <div class="gyl-ed-book-name-row">
                  <span class="gyl-ed-book-name">
                    ${escHtml(book.name)}
                    <span class="gyl-ed-tag">${escHtml(book.type)}</span>
                    ${isSignature ? `<span class="gyl-ed-tag gyl-ed-tag-gold">本命</span>` : ''}
                  </span>
                  <span>${statusTag}</span>
                </div>
                <div class="gyl-ed-hero-sub">
                  <span>出处：${escHtml(book.source || '江湖')}</span>
                  ${holder ? `<span>· ${isVarActive ? '变招' : '本招'}</span>` : ''}
                </div>
              </div>
            </div>
            <div class="gyl-ed-book-effects">
              <div class="gyl-ed-book-line ${holder && !isVarActive ? 'is-active-line' : ''}">
                <span class="gyl-ed-tag">本招</span>
                <span>${escHtml(book.effect)}</span>
              </div>
              <div class="gyl-ed-book-line is-var ${holder && isVarActive ? 'is-active-line' : ''}">
                <span class="gyl-ed-tag gyl-ed-tag-gold">变招</span>
                <span>${escHtml(book.variant)}</span>
              </div>
            </div>
            <div class="gyl-ed-book-foot">
              <div class="gyl-ed-stance-pills">
                <button type="button" class="gyl-ed-pill ${isSelf && !isVarActive ? 'is-on' : ''}" data-book-stance="${escHtml(book.id)}" data-stance="base">
                  ${isSelf ? '本招' : '装本招'}
                </button>
                <button type="button" class="gyl-ed-pill ${isSelf && isVarActive ? 'is-on-var' : ''}" data-book-stance="${escHtml(book.id)}" data-stance="variant">
                  ${isSelf ? '变招' : '装变招'}
                </button>
              </div>
              <div style="display:inline-flex;align-items:center;gap:6px;">
                ${
                  isSelf && holder.slotIndex > 0
                    ? `<button type="button" class="gyl-ed-btn gyl-ed-btn-sm gyl-ed-btn-danger" data-unequip-slot="${holder.slotIndex}">卸下</button>`
                    : ''
                }
                <span class="gyl-ed-panel-sub">${escHtml(actionLabel)}</span>
              </div>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderInspectorHtml() {
    const side = currentSide();
    const curIdx = state.selectedHeroIndex;
    const curEntry = side[curIdx];
    const book = state.focusedBookId ? bookMap.get(state.focusedBookId) : null;

    if (!book) {
      return `
        <div class="gyl-ed-inspector">
          <div class="gyl-ed-panel-sub">点选下方任意武学即可查看本招与变招详效，并一键装配。</div>
        </div>
      `;
    }

    const holder = findBookHolder(side, book.id);
    const isSelf = holder && holder.heroIndex === curIdx;
    const isOther = holder && holder.heroIndex !== curIdx;
    const holderHero = holder ? heroMap.get(side[holder.heroIndex].hero) : null;
    const isVarActive = holder ? side[holder.heroIndex].variants.includes(book.id) : false;

    let actionBtnHtml = '';
    if (isSelf) {
      if (holder.slotIndex > 0) {
        actionBtnHtml = `<button type="button" class="gyl-ed-btn gyl-ed-btn-sm gyl-ed-btn-danger" data-unequip-slot="${holder.slotIndex}">卸下此卷</button>`;
      } else {
        actionBtnHtml = `<span class="gyl-ed-tag gyl-ed-tag-pine">必选套路·已装</span>`;
      }
    } else if (isOther) {
      actionBtnHtml = `<button type="button" class="gyl-ed-btn gyl-ed-btn-sm gyl-ed-btn-pine" data-equip-focused="${escHtml(book.id)}">与${escHtml(holderHero ? holderHero.name : '')}交换</button>`;
    } else {
      actionBtnHtml = `<button type="button" class="gyl-ed-btn gyl-ed-btn-sm gyl-ed-btn-pine" data-equip-focused="${escHtml(book.id)}">装配到当前侠客</button>`;
    }

    return `
      <div class="gyl-ed-inspector">
        <div class="gyl-ed-inspector-top">
          <div class="gyl-ed-inspector-id">
            <span class="gyl-ed-artframe gyl-ed-artframe-gold">
              <i class="bookIcon gyl-b-lg" style="--tile:${Number(book.tile) || 0}"></i>
            </span>
            <div>
              <div class="gyl-ed-inspector-title">
                <span>${escHtml(book.name)}</span>
                <span class="gyl-ed-tag">${escHtml(book.type)}</span>
                <span class="gyl-ed-tag">出处·${escHtml(book.source || '江湖')}</span>
              </div>
              <div class="gyl-ed-panel-sub">
                ${
                  isSelf
                    ? `已装于「${SLOT_DEFS[holder.slotIndex].label}」`
                    : isOther
                    ? `「${escHtml(holderHero ? holderHero.name : '')}」已装`
                    : '未装配'
                }
              </div>
            </div>
          </div>
          <div class="gyl-ed-inspector-actions">${actionBtnHtml}</div>
        </div>
        <div class="gyl-ed-stance-grid">
          <button type="button" class="gyl-ed-stance-box ${isSelf && !isVarActive ? 'is-chosen' : ''}" data-book-stance="${escHtml(book.id)}" data-stance="base">
            <span class="gyl-ed-stance-label">
              <span>本招</span>
              ${isSelf && !isVarActive ? `<span class="gyl-ed-tag gyl-ed-tag-pine">生效中</span>` : ''}
            </span>
            <span class="gyl-ed-stance-text">${escHtml(book.effect)}</span>
          </button>
          <button type="button" class="gyl-ed-stance-box is-var ${isSelf && isVarActive ? 'is-chosen' : ''}" data-book-stance="${escHtml(book.id)}" data-stance="variant">
            <span class="gyl-ed-stance-label">
              <span>变招</span>
              ${isSelf && isVarActive ? `<span class="gyl-ed-tag gyl-ed-tag-gold">生效中</span>` : ''}
            </span>
            <span class="gyl-ed-stance-text">${escHtml(book.variant)}</span>
          </button>
        </div>
      </div>
    `;
  }

  function renderHeroModalHtml() {
    if (!state.heroModal) return '';
    const side = currentSide();
    const curIdx = state.selectedHeroIndex;
    const curEntry = side[curIdx];
    const kw = (state.heroModal.search || '').trim().toLowerCase();
    const roleFilter = state.heroModal.role || 'all';
    const roles = Array.from(new Set(heroes.map((h) => h.role)));

    const list = heroes.filter((h) => {
      if (roleFilter !== 'all' && h.role !== roleFilter) return false;
      if (kw) {
        const hay = `${h.name} ${h.role} ${h.trait} ${h.effect} ${h.alternate} ${h.desire || ''}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    const modalTitle =
      state.heroModal.mode === 'gallery'
        ? `江湖群侠图鉴 · 十二侠客（可派驻${POS_LABELS[curIdx]}）`
        : `更换侠客 · ${sideTitle(state.activeSide)} ${POS_LABELS[curIdx]}`;

    return `
      <div class="gyl-ed-modal-backdrop" data-modal-backdrop="main">
        <div class="gyl-ed-modal" role="dialog" aria-modal="true">
          <div class="gyl-ed-modal-head">
            <h3 class="gyl-ed-modal-title">${escHtml(modalTitle)}</h3>
            <button type="button" class="gyl-ed-modal-close" data-close-modal="main">关闭 (Esc)</button>
          </div>
          <div class="gyl-ed-modal-body">
            <div class="gyl-ed-filter-row">
              <div class="gyl-ed-tabs">
                <button type="button" class="gyl-ed-tab ${roleFilter === 'all' ? 'is-active' : ''}" data-hero-role="all">全部(${heroes.length})</button>
                ${roles
                  .map(
                    (r) =>
                      `<button type="button" class="gyl-ed-tab ${roleFilter === r ? 'is-active' : ''}" data-hero-role="${escHtml(r)}">${escHtml(r)}</button>`
                  )
                  .join('')}
              </div>
              <input type="text" class="gyl-ed-input-inline" data-hero-search="1" placeholder="搜索侠客名、天赋或定位..." value="${escHtml(state.heroModal.search || '')}" />
            </div>
            <div class="gyl-ed-hero-grid">
              ${list
                .map((h) => {
                  const pos = side.findIndex((e) => e.hero === h.id);
                  const isCurrent = h.id === curEntry.hero;
                  const isDeployed = pos !== -1 && !isCurrent;
                  const sigBook = bookMap.get(h.style);
                  const cls = [
                    'gyl-ed-pick-card',
                    isCurrent ? 'is-current' : '',
                    isDeployed ? 'is-deployed' : ''
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return `
                    <div class="${cls}" data-pick-hero="${escHtml(h.id)}" role="button" tabindex="0">
                      <div class="gyl-ed-pick-head">
                        <span class="gyl-ed-artframe ${isCurrent ? 'gyl-ed-artframe-gold' : ''}">
                          <i class="portrait gyl-p-md" style="--tile:${Number(h.tile) || 0}"></i>
                        </span>
                        <div style="flex:1;min-width:0;">
                          <div class="gyl-ed-hero-top">
                            <span class="gyl-ed-hero-name">${escHtml(h.name)} <span class="gyl-ed-tag">${escHtml(h.role)}</span></span>
                            ${
                              isCurrent
                                ? `<span class="gyl-ed-tag gyl-ed-tag-gold">当前位</span>`
                                : isDeployed
                                ? `<span class="gyl-ed-tag gyl-ed-tag-red">已在${POS_LABELS[pos]}</span>`
                                : `<span class="gyl-ed-tag gyl-ed-tag-pine">可派驻</span>`
                            }
                          </div>
                          <div class="gyl-ed-pick-stats">
                            <span>血 ${h.hp}</span>
                            <span>攻 ${h.atk}</span>
                            <span>防 ${h.def}</span>
                            <span>速 ${h.spd}</span>
                            ${sigBook ? `<span>本命·${escHtml(sigBook.name)}</span>` : ''}
                          </div>
                          <div class="gyl-ed-panel-sub" style="margin-top:2px;">${escHtml(h.desire || '')}</div>
                        </div>
                      </div>
                      <div class="gyl-ed-pick-traits">
                        <div><strong>天赋·${escHtml(h.trait)}（本脉）：</strong>${escHtml(h.effect)}</div>
                        <div style="color:var(--muted);margin-top:2px;"><strong>别传：</strong>${escHtml(h.alternate)}</div>
                      </div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
          <div class="gyl-ed-modal-foot">
            <button type="button" class="gyl-ed-btn" data-close-modal="main">返回演武堂</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderDrawerModalHtml() {
    if (!state.drawerModal) return '';

    if (state.drawerModal === 'presets') {
      const tab = state.presetSideTab;
      const list = PRESETS[tab] || [];
      return `
        <div class="gyl-ed-modal-backdrop" data-modal-backdrop="main">
          <div class="gyl-ed-modal" role="dialog" aria-modal="true">
            <div class="gyl-ed-modal-head">
              <h3 class="gyl-ed-modal-title">演武阵法预设 · 套用至${escHtml(sideTitle(state.activeSide))}</h3>
              <button type="button" class="gyl-ed-modal-close" data-close-modal="main">关闭 (Esc)</button>
            </div>
            <div class="gyl-ed-modal-body">
              <div class="gyl-ed-filter-row">
                <div class="gyl-ed-tabs">
                  <button type="button" class="gyl-ed-tab ${tab === 'left' ? 'is-active' : ''}" data-preset-tab="left">我方预设（4套）</button>
                  <button type="button" class="gyl-ed-tab ${tab === 'right' ? 'is-active' : ''}" data-preset-tab="right">对手预设（4套）</button>
                </div>
              </div>
              <div class="gyl-ed-card-list">
                ${list
                  .map((p) => {
                    return `
                      <div class="gyl-ed-preset-card">
                        <div class="gyl-ed-preset-top">
                          <div>
                            <div class="gyl-ed-preset-name">${escHtml(p.name)}</div>
                            <div class="gyl-ed-preset-desc">${escHtml(p.desc)}</div>
                          </div>
                          <button type="button" class="gyl-ed-btn gyl-ed-btn-pine" data-apply-preset-side="${escHtml(tab)}" data-apply-preset-id="${escHtml(p.id)}">
                            套用至${escHtml(sideTitle(state.activeSide))}
                          </button>
                        </div>
                        <div class="gyl-ed-mini-team">
                          ${p.team
                            .map((m) => {
                              const h = heroMap.get(m.hero);
                              const sb = bookMap.get(m.slots[0]);
                              return `
                                <div class="gyl-ed-mini-member">
                                  <span class="gyl-ed-artframe">
                                    <i class="portrait gyl-p-sm" style="--tile:${h ? Number(h.tile) || 0 : 0}"></i>
                                  </span>
                                  <div class="gyl-ed-mini-member-text">
                                    <div class="gyl-ed-mini-member-name">${escHtml(h ? h.name : m.hero)}</div>
                                    <div style="color:var(--muted);">${escHtml(sb ? sb.name : '')}</div>
                                  </div>
                                </div>
                              `;
                            })
                            .join('')}
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
            <div class="gyl-ed-modal-foot">
              <button type="button" class="gyl-ed-btn" data-close-modal="main">关闭</button>
            </div>
          </div>
        </div>
      `;
    }

    if (state.drawerModal === 'storage') {
      const loaded = storage.loadAll();
      return `
        <div class="gyl-ed-modal-backdrop" data-modal-backdrop="main">
          <div class="gyl-ed-modal" role="dialog" aria-modal="true">
            <div class="gyl-ed-modal-head">
              <h3 class="gyl-ed-modal-title">演武阵簿 · 三卷存取（当前：${escHtml(sideTitle(state.activeSide))}）</h3>
              <button type="button" class="gyl-ed-modal-close" data-close-modal="main">关闭 (Esc)</button>
            </div>
            <div class="gyl-ed-modal-body">
              ${
                !loaded.storageAvailable
                  ? `<div class="gyl-ed-notice">当前浏览器环境禁用了本地存储，阵簿已降级为本次会话暂存，不影响正常配阵与存取。</div>`
                  : ''
              }
              ${
                loaded.corruptedNotice
                  ? `<div class="gyl-ed-notice">检测到旧阵簿存在损坏或不合规数据，已安全忽略损坏条目；重新存入即可恢复。</div>`
                  : ''
              }
              <div class="gyl-ed-panel-sub">
                可存入或载入当前「${escHtml(sideTitle(state.activeSide))}」阵容。
              </div>
              <div class="gyl-ed-card-list">
                ${[0, 1, 2]
                  .map((slotIdx) => {
                    const saved = loaded.slots[slotIdx];
                    const defaultLabel = state.saveSlotInputs[slotIdx] || (saved ? saved.name : `${SAVE_SLOT_NAMES[slotIdx]}·${sideTitle(state.activeSide)}`);
                    return `
                      <div class="gyl-ed-preset-card">
                        <div class="gyl-ed-preset-top">
                          <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:220px;flex-wrap:wrap;">
                            <span class="gyl-ed-tag gyl-ed-tag-gold">${SAVE_SLOT_NAMES[slotIdx]}</span>
                            <input
                              type="text"
                              class="gyl-ed-input-inline"
                              maxlength="24"
                              data-save-name-idx="${slotIdx}"
                              value="${escHtml(defaultLabel)}"
                              placeholder="输入阵簿名称..."
                            />
                            ${
                              saved
                                ? `<span class="gyl-ed-panel-sub">存录于 ${escHtml(formatTimeStamp(saved.savedAt))}</span>`
                                : `<span class="gyl-ed-panel-sub">空卷</span>`
                            }
                          </div>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            <button type="button" class="gyl-ed-btn gyl-ed-btn-sm gyl-ed-btn-pine" data-save-slot="${slotIdx}">存入当前阵</button>
                            <button type="button" class="gyl-ed-btn gyl-ed-btn-sm" data-load-slot="${slotIdx}" ${saved ? '' : 'disabled'}>载入当前阵</button>
                            <button type="button" class="gyl-ed-btn gyl-ed-btn-sm gyl-ed-btn-danger" data-clear-slot="${slotIdx}" ${saved ? '' : 'disabled'}>清空</button>
                          </div>
                        </div>
                        ${
                          saved
                            ? `
                              <div class="gyl-ed-mini-team">
                                ${saved.team
                                  .map((m) => {
                                    const h = heroMap.get(m.hero);
                                    const sb = bookMap.get(m.slots[0]);
                                    return `
                                      <div class="gyl-ed-mini-member">
                                        <span class="gyl-ed-artframe">
                                          <i class="portrait gyl-p-sm" style="--tile:${h ? Number(h.tile) || 0 : 0}"></i>
                                        </span>
                                        <div class="gyl-ed-mini-member-text">
                                          <div class="gyl-ed-mini-member-name">${escHtml(h ? h.name : m.hero)}</div>
                                          <div style="color:var(--muted);">${escHtml(sb ? sb.name : '')}</div>
                                        </div>
                                      </div>
                                    `;
                                  })
                                  .join('')}
                              </div>
                            `
                            : `<div class="gyl-ed-panel-sub">尚未存录阵容，点击「存入当前阵」记录当前四侠与武学配置。</div>`
                        }
                      </div>
                    `;
                  })
                  .join('')}
              </div>
            </div>
            <div class="gyl-ed-modal-foot">
              <button type="button" class="gyl-ed-btn" data-close-modal="main">关闭</button>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

  function renderConfirmModalHtml() {
    if (!state.confirmModal) return '';
    const cm = state.confirmModal;
    return `
      <div class="gyl-ed-modal-backdrop is-confirm-layer" data-modal-backdrop="confirm">
        <div class="gyl-ed-modal is-sm" role="dialog" aria-modal="true">
          <div class="gyl-ed-modal-head">
            <h3 class="gyl-ed-modal-title">${escHtml(cm.title)}</h3>
            <button type="button" class="gyl-ed-modal-close" data-modal-cancel="true">关闭</button>
          </div>
          <div class="gyl-ed-modal-body">
            <div class="gyl-ed-confirm-box">
              ${cm.lines.map((line) => `<div>${escHtml(line)}</div>`).join('')}
            </div>
          </div>
          <div class="gyl-ed-modal-foot">
            <button type="button" class="gyl-ed-btn" data-modal-cancel="true">${escHtml(cm.cancelText || '取消')}</button>
            ${
              cm.extraAction
                ? `<button type="button" class="gyl-ed-btn gyl-ed-btn-danger" data-modal-extra="true">${escHtml(cm.extraAction.text)}</button>`
                : ''
            }
            <button type="button" class="gyl-ed-btn ${cm.danger ? 'gyl-ed-btn-danger' : 'gyl-ed-btn-pine'}" data-modal-confirm="true">${escHtml(cm.confirmText || '确认')}</button>
          </div>
        </div>
      </div>
    `;
  }

  function renderBookListOnly() {
    const listEl = root.querySelector('.gyl-ed-book-list');
    if (listEl) {
      listEl.innerHTML = renderBookListHtml();
    }
  }

  function render() {
    const prevBookList = root.querySelector('.gyl-ed-book-list');
    const prevScrollTop = prevBookList ? prevBookList.scrollTop : 0;

    const side = currentSide();
    const curIdx = state.selectedHeroIndex;
    const entry = side[curIdx];
    const hero = heroMap.get(entry.hero) || heroes[0];
    const mods = computeStatModifiers(entry);
    const activeSlotDef = SLOT_DEFS[state.selectedSlot];

    const leftSummary = state.left.map((e) => (heroMap.get(e.hero) || {}).name || e.hero).join('·');
    const rightSummary = state.right.map((e) => (heroMap.get(e.hero) || {}).name || e.hero).join('·');

    const slotCountByType = books.filter((b) => b.type === activeSlotDef.type).length;

    root.innerHTML = `
      <style>${buildStyles()}</style>
      <div class="gyl-ed paperScene">
        <div class="gyl-ed-veil">
          <header class="gyl-ed-header">
            <div class="gyl-ed-brand">
              <div class="gyl-ed-seal" aria-hidden="true">演武</div>
              <div class="gyl-ed-title-wrap">
                <h1 class="gyl-ed-title">青溪演武堂</h1>
                <span class="gyl-ed-subtitle">青溪点兵 · 四侠演武</span>
              </div>
            </div>

            <div class="gyl-ed-side-switch" role="tablist" aria-label="切换编辑阵营">
              <button type="button" class="gyl-ed-side-btn ${state.activeSide === 'left' ? 'is-active' : ''}" data-side="left" title="${escHtml(leftSummary)}">
                <span class="gyl-ed-side-dot"></span>
                <span>我方</span>
              </button>
              <button type="button" class="gyl-ed-side-btn ${state.activeSide === 'right' ? 'is-active is-right' : ''}" data-side="right" title="${escHtml(rightSummary)}">
                <span class="gyl-ed-side-dot"></span>
                <span>对手</span>
              </button>
            </div>

            <div class="gyl-ed-toolbar">
              <button type="button" class="gyl-ed-btn" data-action="swap-sides" title="互换我方与对手阵容">互换双方</button>
              <button type="button" class="gyl-ed-btn" data-open-drawer="presets">阵法预设</button>
              <button type="button" class="gyl-ed-btn" data-open-drawer="storage">阵簿存取</button>
              <button type="button" class="gyl-ed-btn" data-open-hero-modal="gallery">侠客图鉴</button>
              <button type="button" class="gyl-ed-btn gyl-ed-btn-danger" data-action="reset">重置</button>
              <button type="button" class="gyl-ed-fight-btn" data-action="fight">点兵出战</button>
            </div>
          </header>

          <nav class="gyl-ed-mobile-bar" aria-label="窄屏页签导航">
            <div class="gyl-ed-mobile-ctx">
              <div class="gyl-ed-mobile-ctx-info">
                <span>${escHtml(sideTitle(state.activeSide))}</span>
                <button type="button" class="gyl-ed-mobile-chip" data-mobile-tab-btn="hero">${escHtml(hero.name)}</button>
                <span>·</span>
                <button type="button" class="gyl-ed-mobile-chip is-gold" data-mobile-tab-btn="books">${escHtml(activeSlotDef.label)}</button>
              </div>
              <button type="button" class="gyl-ed-mobile-fight" data-action="fight">出战</button>
            </div>
            <div class="gyl-ed-mobile-tabs" role="tablist">
              <button type="button" class="gyl-ed-mobile-tab ${state.mobileTab === 'roster' ? 'is-active' : ''}" data-mobile-tab-btn="roster" role="tab" aria-selected="${state.mobileTab === 'roster'}">队伍</button>
              <button type="button" class="gyl-ed-mobile-tab ${state.mobileTab === 'hero' ? 'is-active' : ''}" data-mobile-tab-btn="hero" role="tab" aria-selected="${state.mobileTab === 'hero'}">配招</button>
              <button type="button" class="gyl-ed-mobile-tab ${state.mobileTab === 'books' ? 'is-active' : ''}" data-mobile-tab-btn="books" role="tab" aria-selected="${state.mobileTab === 'books'}">藏书</button>
            </div>
          </nav>

          <main class="gyl-ed-main" data-mobile-tab="${escHtml(state.mobileTab)}">
            <!-- 左侧：四位队列侠客 -->
            <section class="gyl-ed-panel gyl-ed-pane-roster" aria-label="队伍序列">
              <div class="gyl-ed-panel-head">
                <h2 class="gyl-ed-panel-title">${escHtml(sideTitle(state.activeSide))} · 四侠</h2>
                <span class="gyl-ed-panel-sub">首位迎锋</span>
              </div>
              <div class="gyl-ed-roster">
                ${side
                  .map((m, idx) => {
                    const mh = heroMap.get(m.hero) || {};
                    const styleBook = bookMap.get(m.slots[0]);
                    const equippedCount = m.slots.filter(Boolean).length;
                    const isSel = idx === curIdx;
                    return `
                      <div class="gyl-ed-hero-card ${isSel ? 'is-selected' : ''}" data-hero-index="${idx}" role="button" tabindex="0">
                        <div class="gyl-ed-hero-row">
                          <span class="gyl-ed-artframe ${isSel ? 'gyl-ed-artframe-gold' : ''}">
                            <i class="portrait" style="--tile:${Number(mh.tile) || 0}"></i>
                          </span>
                          <div class="gyl-ed-hero-meta">
                            <div class="gyl-ed-hero-top">
                              <span class="gyl-ed-hero-name">${escHtml(mh.name || m.hero)}</span>
                              <span class="gyl-ed-pos-tag">${POS_LABELS[idx]}</span>
                            </div>
                            <div class="gyl-ed-hero-sub">
                              <span class="gyl-ed-tag">${escHtml(mh.role || '')}</span>
                              <span class="gyl-ed-tag ${m.alt ? 'gyl-ed-tag-gold' : 'gyl-ed-tag-pine'}">${escHtml(mh.trait || '')}·${m.alt ? '别传' : '本脉'}</span>
                            </div>
                            <div class="gyl-ed-hero-sub">
                              <span>${escHtml(styleBook ? styleBook.name : '未装套路')}</span>
                              <span>· 已装 ${equippedCount}/5</span>
                            </div>
                          </div>
                        </div>
                        <div class="gyl-ed-hero-actions">
                          <div class="gyl-ed-order-btns">
                            <button type="button" class="gyl-ed-btn gyl-ed-btn-sm" data-move-hero="${idx}" data-move-dir="-1" ${idx === 0 ? 'disabled' : ''} title="上移一位">上移</button>
                            <button type="button" class="gyl-ed-btn gyl-ed-btn-sm" data-move-hero="${idx}" data-move-dir="1" ${idx === 3 ? 'disabled' : ''} title="下移一位">下移</button>
                          </div>
                          <button type="button" class="gyl-ed-btn gyl-ed-btn-sm" data-change-hero="${idx}">换人</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>
              <div class="gyl-ed-roster-foot">
                我方：${escHtml(leftSummary)} ｜ 对手：${escHtml(rightSummary)}
              </div>
            </section>

            <!-- 中央：当前侠客肖像、属性、天赋分支与所习武学 -->
            <section class="gyl-ed-panel gyl-ed-pane-hero" aria-label="当前侠客配置">
              <div class="gyl-ed-panel-head">
                <h2 class="gyl-ed-panel-title">侠客卷宗 · ${POS_LABELS[curIdx]}</h2>
                <span class="gyl-ed-panel-sub">${escHtml(sideTitle(state.activeSide))}</span>
              </div>
              <div class="gyl-ed-center-body">
                <div class="gyl-ed-showcase">
                  <div class="gyl-ed-portrait-box">
                    <div class="gyl-ed-portrait-plaque">
                      <i class="portrait gyl-p-lg" style="--tile:${Number(hero.tile) || 0}"></i>
                    </div>
                    <button type="button" class="gyl-ed-btn gyl-ed-btn-sm" data-open-hero-modal="pick" style="width:100%;">更换侠客</button>
                  </div>
                  <div class="gyl-ed-hero-info">
                    <div class="gyl-ed-hero-headline">
                      <div class="gyl-ed-hero-title-group">
                        <h3 class="gyl-ed-big-name">${escHtml(hero.name)}</h3>
                        <span class="gyl-ed-tag gyl-ed-tag-pine">${escHtml(hero.role)}</span>
                      </div>
                      <span class="gyl-ed-panel-sub">本命：${escHtml((bookMap.get(hero.style) || {}).name || '')}</span>
                    </div>
                    <div class="gyl-ed-lore">
                      ${escHtml(hero.desire || '')}${hero.join ? ` · ${escHtml(hero.join)}` : ''}
                    </div>
                    <div class="gyl-ed-stats">
                      <div class="gyl-ed-stat-box">
                        <span class="gyl-ed-stat-label">气血</span>
                        <span class="gyl-ed-stat-val">${hero.hp}</span>
                      </div>
                      <div class="gyl-ed-stat-box">
                        <span class="gyl-ed-stat-label">攻击</span>
                        <span class="gyl-ed-stat-val">${hero.atk}</span>
                      </div>
                      <div class="gyl-ed-stat-box">
                        <span class="gyl-ed-stat-label">防御</span>
                        <span class="gyl-ed-stat-val">
                          ${hero.def}${
                            mods.defDelta !== 0
                              ? `<span class="gyl-ed-stat-delta ${mods.defDelta > 0 ? 'is-pos' : 'is-neg'}">${mods.defDelta > 0 ? `+${mods.defDelta}` : mods.defDelta}</span>`
                              : ''
                          }
                        </span>
                      </div>
                      <div class="gyl-ed-stat-box">
                        <span class="gyl-ed-stat-label">速度</span>
                        <span class="gyl-ed-stat-val">
                          ${hero.spd}${
                            mods.spdDelta !== 0
                              ? `<span class="gyl-ed-stat-delta ${mods.spdDelta > 0 ? 'is-pos' : 'is-neg'}">${mods.spdDelta > 0 ? `+${mods.spdDelta}` : mods.spdDelta}</span>`
                              : ''
                          }
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- 天赋两支 -->
                <div>
                  <div class="gyl-ed-section-bar">
                    <span class="gyl-ed-section-label">天赋 · ${escHtml(hero.trait)}</span>
                  </div>
                  <div class="gyl-ed-talents">
                    <button type="button" class="gyl-ed-talent-card ${!entry.alt ? 'is-active' : ''}" data-alt="false">
                      <span class="gyl-ed-talent-head">
                        <span>本脉 · ${escHtml(hero.trait)}</span>
                        ${!entry.alt ? `<span class="gyl-ed-tag gyl-ed-tag-pine">已选</span>` : `<span class="gyl-ed-tag">切换</span>`}
                      </span>
                      <span class="gyl-ed-talent-desc">${escHtml(hero.effect)}</span>
                    </button>
                    <button type="button" class="gyl-ed-talent-card is-alt ${entry.alt ? 'is-active' : ''}" data-alt="true">
                      <span class="gyl-ed-talent-head">
                        <span>别传 · ${escHtml(hero.trait)}</span>
                        ${entry.alt ? `<span class="gyl-ed-tag gyl-ed-tag-gold">已选</span>` : `<span class="gyl-ed-tag">切换</span>`}
                      </span>
                      <span class="gyl-ed-talent-desc">${escHtml(hero.alternate)}</span>
                    </button>
                  </div>
                </div>

                <!-- 五个装备槽 -->
                <div>
                  <div class="gyl-ed-section-bar">
                    <span class="gyl-ed-section-label">所习武学</span>
                    <button
                      type="button"
                      class="gyl-ed-btn gyl-ed-btn-sm"
                      data-action="swap-secrets"
                      ${entry.slots[3] || entry.slots[4] ? '' : 'disabled'}
                      title="同阶段效果先结算秘技·左，再结算秘技·右"
                    >
                      互换两秘技位
                    </button>
                  </div>
                  <div class="gyl-ed-slots-grid">
                    ${SLOT_DEFS.map((sd) => {
                      const bid = entry.slots[sd.index];
                      const b = bid ? bookMap.get(bid) : null;
                      const isVar = b ? entry.variants.includes(b.id) : false;
                      const isSel = state.selectedSlot === sd.index;
                      const cls = [
                        'gyl-ed-slot-card',
                        sd.index === 0 ? 'is-slot-main' : '',
                        isSel ? 'is-selected' : ''
                      ]
                        .filter(Boolean)
                        .join(' ');
                      return `
                        <div class="${cls}" data-slot="${sd.index}" role="button" tabindex="0">
                          <div class="gyl-ed-slot-head">
                            <span class="gyl-ed-slot-label">${escHtml(sd.label)} <span class="gyl-ed-panel-sub">(${escHtml(sd.sub)})</span></span>
                            <div style="display:inline-flex;align-items:center;gap:4px;">
                              ${
                                b
                                  ? `<span class="gyl-ed-tag ${isVar ? 'gyl-ed-tag-gold' : 'gyl-ed-tag-pine'}">${isVar ? '变招' : '本招'}</span>`
                                  : `<span class="gyl-ed-tag">空槽</span>`
                              }
                              ${
                                b && !sd.required
                                  ? `<button type="button" class="gyl-ed-btn gyl-ed-btn-sm gyl-ed-btn-danger" data-unequip-slot="${sd.index}">卸下</button>`
                                  : ''
                              }
                            </div>
                          </div>
                          <div class="gyl-ed-slot-body">
                            ${
                              b
                                ? `<span class="gyl-ed-artframe ${isSel ? 'gyl-ed-artframe-gold' : ''}"><i class="bookIcon" style="--tile:${Number(b.tile) || 0}"></i></span>`
                                : `<span class="gyl-ed-slot-empty-icon">${escHtml(sd.type.slice(0, 2))}</span>`
                            }
                            <div class="gyl-ed-slot-info">
                              <div class="gyl-ed-slot-bookname">
                                ${b ? escHtml(b.name) : `<span style="color:var(--muted);font-weight:400;">未装配${escHtml(sd.type)}</span>`}
                              </div>
                              <div class="gyl-ed-slot-effect">
                                ${b ? escHtml(isVar ? b.variant : b.effect) : '点击选书'}
                              </div>
                            </div>
                          </div>
                        </div>
                      `;
                    }).join('')}
                  </div>
                </div>
              </div>
            </section>

            <!-- 右侧：当前槽可用武学与四十卷图鉴 -->
            <section class="gyl-ed-panel gyl-ed-books-panel gyl-ed-pane-books" aria-label="武学秘籍列表">
              <div class="gyl-ed-panel-head">
                <h2 class="gyl-ed-panel-title">藏书 · ${escHtml(activeSlotDef.label)}</h2>
                <span class="gyl-ed-panel-sub">${slotCountByType}/${books.length} 卷</span>
              </div>

              <div class="gyl-ed-books-controls">
                <div class="gyl-ed-filter-row">
                  <div class="gyl-ed-tabs">
                    <button type="button" class="gyl-ed-tab ${state.bookFilter === 'slot' ? 'is-active' : ''}" data-book-filter="slot">本槽(${slotCountByType})</button>
                    <button type="button" class="gyl-ed-tab ${state.bookFilter === 'all' ? 'is-active' : ''}" data-book-filter="all">全部${books.length}卷</button>
                    <button type="button" class="gyl-ed-tab ${state.bookFilter === 'free' ? 'is-active' : ''}" data-book-filter="free">未装</button>
                    <button type="button" class="gyl-ed-tab ${state.bookFilter === 'equipped' ? 'is-active' : ''}" data-book-filter="equipped">已装</button>
                  </div>
                </div>
                <div class="gyl-ed-search-wrap">
                  <input
                    type="text"
                    class="gyl-ed-search"
                    data-book-search="1"
                    placeholder="搜索书名、效果或出处..."
                    value="${escHtml(state.bookSearch)}"
                  />
                  ${
                    state.bookSearch
                      ? `<button type="button" class="gyl-ed-btn gyl-ed-btn-sm" data-clear-book-search="1">清空</button>`
                      : ''
                  }
                </div>
              </div>

              ${renderInspectorHtml()}

              <div class="gyl-ed-book-list">
                ${renderBookListHtml()}
              </div>
            </section>
          </main>
        </div>

        ${renderHeroModalHtml()}
        ${renderDrawerModalHtml()}
        ${renderConfirmModalHtml()}
        ${state.toast ? `<div class="gyl-ed-toast">${escHtml(state.toast)}</div>` : ''}
      </div>
    `;

    const nextBookList = root.querySelector('.gyl-ed-book-list');
    if (nextBookList && prevScrollTop > 0) {
      nextBookList.scrollTop = prevScrollTop;
    }
  }

  function handleClick(e) {
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;

    // 确认弹窗按钮优先
    if (target.closest('[data-modal-confirm]')) {
      if (state.confirmModal && typeof state.confirmModal.onConfirm === 'function') {
        state.confirmModal.onConfirm();
      }
      return;
    }
    if (target.closest('[data-modal-extra]')) {
      if (state.confirmModal && state.confirmModal.extraAction && typeof state.confirmModal.extraAction.onClick === 'function') {
        state.confirmModal.extraAction.onClick();
      }
      return;
    }
    if (target.closest('[data-modal-cancel]')) {
      state.confirmModal = null;
      render();
      return;
    }

    // 弹窗关闭按钮或背景点击
    const closeBtn = target.closest('[data-close-modal]');
    if (closeBtn) {
      state.heroModal = null;
      state.drawerModal = null;
      render();
      return;
    }
    if (target.hasAttribute && target.hasAttribute('data-modal-backdrop')) {
      const layer = target.getAttribute('data-modal-backdrop');
      if (layer === 'confirm') {
        state.confirmModal = null;
      } else {
        state.heroModal = null;
        state.drawerModal = null;
      }
      render();
      return;
    }

    // 窄屏三页签切换
    const mobileTabBtn = target.closest('[data-mobile-tab-btn]');
    if (mobileTabBtn) {
      const nextTab = mobileTabBtn.getAttribute('data-mobile-tab-btn');
      if (nextTab === 'roster' || nextTab === 'hero' || nextTab === 'books') {
        state.mobileTab = nextTab;
        render();
      }
      return;
    }

    // 顶栏阵营切换
    const sideBtn = target.closest('[data-side]');
    if (sideBtn) {
      const nextSide = sideBtn.getAttribute('data-side');
      if (nextSide === 'left' || nextSide === 'right') {
        state.activeSide = nextSide;
        state.selectedHeroIndex = 0;
        state.selectedSlot = 0;
        syncFocusToSelectedSlot();
        render();
      }
      return;
    }

    // 顶栏工具与出战
    const actionBtn = target.closest('[data-action]');
    if (actionBtn) {
      const act = actionBtn.getAttribute('data-action');
      if (act === 'fight') {
        triggerFight();
      } else if (act === 'swap-sides') {
        swapBothSides();
      } else if (act === 'reset') {
        openResetConfirm();
      } else if (act === 'swap-secrets') {
        swapSecretSlots();
      }
      return;
    }

    const openDrawer = target.closest('[data-open-drawer]');
    if (openDrawer) {
      const which = openDrawer.getAttribute('data-open-drawer');
      state.drawerModal = which;
      if (which === 'presets') {
        state.presetSideTab = state.activeSide;
      }
      if (which === 'storage') {
        const loaded = storage.loadAll();
        state.saveSlotInputs = [0, 1, 2].map((i) =>
          loaded.slots[i] ? loaded.slots[i].name : `${SAVE_SLOT_NAMES[i]}·${sideTitle(state.activeSide)}`
        );
      }
      render();
      return;
    }

    const openHeroModalBtn = target.closest('[data-open-hero-modal]');
    if (openHeroModalBtn) {
      state.heroModal = {
        mode: openHeroModalBtn.getAttribute('data-open-hero-modal') || 'pick',
        search: '',
        role: 'all'
      };
      render();
      return;
    }

    // 预设弹窗操作
    const presetTabBtn = target.closest('[data-preset-tab]');
    if (presetTabBtn) {
      state.presetSideTab = presetTabBtn.getAttribute('data-preset-tab') === 'right' ? 'right' : 'left';
      render();
      return;
    }
    const applyPresetBtn = target.closest('[data-apply-preset-id]');
    if (applyPresetBtn) {
      applyPreset(
        applyPresetBtn.getAttribute('data-apply-preset-side'),
        applyPresetBtn.getAttribute('data-apply-preset-id')
      );
      return;
    }

    // 阵簿存取操作
    const saveSlotBtn = target.closest('[data-save-slot]');
    if (saveSlotBtn) {
      const idx = Number(saveSlotBtn.getAttribute('data-save-slot'));
      const inputEl = root.querySelector(`[data-save-name-idx="${idx}"]`);
      const name = inputEl ? inputEl.value : state.saveSlotInputs[idx];
      const res = storage.saveAt(idx, {
        name: name || `${SAVE_SLOT_NAMES[idx]}·${sideTitle(state.activeSide)}`,
        sideHint: state.activeSide,
        team: currentSide()
      });
      state.saveSlotInputs[idx] = name || `${SAVE_SLOT_NAMES[idx]}·${sideTitle(state.activeSide)}`;
      showToast(res.persisted ? `已将${sideTitle(state.activeSide)}存入${SAVE_SLOT_NAMES[idx]}` : `已暂存至${SAVE_SLOT_NAMES[idx]}（当前环境无本地存储）`);
      render();
      return;
    }
    const loadSlotBtn = target.closest('[data-load-slot]');
    if (loadSlotBtn) {
      const idx = Number(loadSlotBtn.getAttribute('data-load-slot'));
      const loaded = storage.loadAll();
      const saved = loaded.slots[idx];
      if (saved && saved.team) {
        const sanitized = sanitizeSide(saved.team, heroes, books);
        if (state.activeSide === 'right') {
          state.right = sanitized;
        } else {
          state.left = sanitized;
        }
        state.selectedHeroIndex = 0;
        state.selectedSlot = 0;
        state.drawerModal = null;
        syncFocusToSelectedSlot();
        showToast(`已从${SAVE_SLOT_NAMES[idx]}「${saved.name}」载入至${sideTitle(state.activeSide)}`);
        render();
      }
      return;
    }
    const clearSlotBtn = target.closest('[data-clear-slot]');
    if (clearSlotBtn) {
      const idx = Number(clearSlotBtn.getAttribute('data-clear-slot'));
      storage.saveAt(idx, null);
      state.saveSlotInputs[idx] = `${SAVE_SLOT_NAMES[idx]}·${sideTitle(state.activeSide)}`;
      showToast(`已清空${SAVE_SLOT_NAMES[idx]}`);
      render();
      return;
    }

    // 侠客弹窗筛选与选择
    const roleBtn = target.closest('[data-hero-role]');
    if (roleBtn && state.heroModal) {
      state.heroModal.role = roleBtn.getAttribute('data-hero-role') || 'all';
      render();
      return;
    }
    const pickHeroEl = target.closest('[data-pick-hero]');
    if (pickHeroEl) {
      requestPickHero(pickHeroEl.getAttribute('data-pick-hero'));
      return;
    }

    // 左侧队列内部按钮（必须在卡片选中之前拦截）
    const moveBtn = target.closest('[data-move-hero]');
    if (moveBtn) {
      e.stopPropagation();
      const idx = Number(moveBtn.getAttribute('data-move-hero'));
      const dir = Number(moveBtn.getAttribute('data-move-dir'));
      moveHeroOrder(idx, dir);
      return;
    }
    const changeHeroBtn = target.closest('[data-change-hero]');
    if (changeHeroBtn) {
      e.stopPropagation();
      state.selectedHeroIndex = Number(changeHeroBtn.getAttribute('data-change-hero'));
      state.heroModal = { mode: 'pick', search: '', role: 'all' };
      render();
      return;
    }
    const heroCard = target.closest('[data-hero-index]');
    if (heroCard) {
      const idx = Number(heroCard.getAttribute('data-hero-index'));
      if (idx >= 0 && idx < 4) {
        state.selectedHeroIndex = idx;
        state.mobileTab = 'hero';
        syncFocusToSelectedSlot();
        render();
      }
      return;
    }

    // 天赋分支切换
    const altBtn = target.closest('[data-alt]');
    if (altBtn) {
      const nextAlt = altBtn.getAttribute('data-alt') === 'true';
      const entry = currentEntry();
      entry.alt = nextAlt;
      const h = heroMap.get(entry.hero);
      showToast(`「${h ? h.name : ''}」天赋已切至${nextAlt ? '别传' : '本脉'}`);
      render();
      return;
    }

    // 卸下非必选槽（必须在槽位和书卡点击之前拦截）
    const unequipBtn = target.closest('[data-unequip-slot]');
    if (unequipBtn) {
      e.stopPropagation();
      const slotIdx = Number(unequipBtn.getAttribute('data-unequip-slot'));
      unequipSlot(slotIdx);
      return;
    }

    // 五个装备槽点击选槽
    const slotCard = target.closest('[data-slot]');
    if (slotCard) {
      const slotIdx = Number(slotCard.getAttribute('data-slot'));
      if (slotIdx >= 0 && slotIdx < 5) {
        state.selectedSlot = slotIdx;
        if (state.bookFilter !== 'all') {
          state.bookFilter = 'slot';
        }
        state.mobileTab = 'books';
        syncFocusToSelectedSlot();
        render();
      }
      return;
    }

    // 右侧筛选与清空搜索
    const filterBtn = target.closest('[data-book-filter]');
    if (filterBtn) {
      state.bookFilter = filterBtn.getAttribute('data-book-filter') || 'slot';
      render();
      return;
    }
    if (target.closest('[data-clear-book-search]')) {
      state.bookSearch = '';
      render();
      return;
    }

    // 武学本招/变招切换按钮（在书卡与详览区通用）
    const stanceBtn = target.closest('[data-book-stance]');
    if (stanceBtn) {
      e.stopPropagation();
      const bid = stanceBtn.getAttribute('data-book-stance');
      const wantVar = stanceBtn.getAttribute('data-stance') === 'variant';
      requestEquipBook(bid, wantVar);
      return;
    }

    // 详览区直接装配/交换按钮
    const equipFocusedBtn = target.closest('[data-equip-focused]');
    if (equipFocusedBtn) {
      const bid = equipFocusedBtn.getAttribute('data-equip-focused');
      requestEquipBook(bid, undefined);
      return;
    }

    // 右侧武学卡片点击直接装配/交换
    const bookCard = target.closest('[data-book]');
    if (bookCard) {
      const bid = bookCard.getAttribute('data-book');
      requestEquipBook(bid, undefined);
    }
  }

  function handleInput(e) {
    const target = e.target;
    if (!target || !target.getAttribute) return;

    if (target.getAttribute('data-book-search')) {
      state.bookSearch = target.value || '';
      renderBookListOnly();
      return;
    }

    if (target.getAttribute('data-hero-search') && state.heroModal) {
      state.heroModal.search = target.value || '';
      const pos = target.selectionStart;
      render();
      const nextInput = root.querySelector('[data-hero-search]');
      if (nextInput) {
        nextInput.focus();
        if (typeof pos === 'number') {
          try {
            nextInput.setSelectionRange(pos, pos);
          } catch {}
        }
      }
      return;
    }

    const saveNameIdx = target.getAttribute('data-save-name-idx');
    if (saveNameIdx !== null) {
      const idx = Number(saveNameIdx);
      if (idx >= 0 && idx < 3) {
        state.saveSlotInputs[idx] = target.value || '';
      }
    }
  }

  function handleKeydown(e) {
    if (e.key === 'Escape') {
      if (state.confirmModal) {
        state.confirmModal = null;
        render();
        return;
      }
      if (state.heroModal || state.drawerModal) {
        state.heroModal = null;
        state.drawerModal = null;
        render();
      }
    }
  }

  function handleRootKeydown(e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const target = e.target;
    if (!target || target.tagName === 'BUTTON' || target.tagName === 'INPUT') return;
    if (
      target.hasAttribute('data-hero-index') ||
      target.hasAttribute('data-slot') ||
      target.hasAttribute('data-book') ||
      target.hasAttribute('data-pick-hero')
    ) {
      e.preventDefault();
      target.click();
    }
  }

  root.addEventListener('click', handleClick);
  root.addEventListener('input', handleInput);
  root.addEventListener('keydown', handleRootKeydown);

  const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('keydown', handleKeydown);
  }

  cleanupRegistry.set(root, () => {
    root.removeEventListener('click', handleClick);
    root.removeEventListener('input', handleInput);
    root.removeEventListener('keydown', handleRootKeydown);
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('keydown', handleKeydown);
    }
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
  });

  render();
}
