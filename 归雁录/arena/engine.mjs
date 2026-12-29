const SUPPORTED_HERO_IDS = new Set([
  'H01', 'H02', 'H03', 'H04', 'H05', 'H06',
  'H07', 'H08', 'H09', 'H10', 'H11', 'H12',
]);

const SUPPORTED_BOOK_IDS = new Set([
  'S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08',
  'S09', 'S10', 'S11', 'S12', 'S13', 'S14', 'S15', 'S16',
  'S17', 'S18', 'S19', 'S20', 'S21', 'S22', 'S23', 'S24',
  'S25', 'S26', 'S27', 'S28', 'S29', 'S30', 'S31', 'S32',
  'S33', 'S34', 'S35', 'S36', 'S37', 'S38', 'S39', 'S40',
]);

const SLOT_TYPES = ['套路', '内功', '轻功', '秘技', '秘技'];
const SLOT_NAMES = ['套路槽位（第1槽）', '内功槽位（第2槽）', '轻功槽位（第3槽）', '秘技左槽（第4槽）', '秘技右槽（第5槽）'];

const MAX_ROUNDS = 8;
const MAX_ROOT_EVENTS = 64;
const MAX_DMG_UP_BP = 15000;   // 150%
const MAX_DMG_DOWN_BP = 8000;  // 80%
const MAX_POISON = 5;
const POISON_DMG_PER_LAYER = 18;
const BP_ONE = 10000n;
const BP_CUBE = 1000000000000n;

function formatBpPercent(bp) {
  if (bp % 100 === 0) return `${bp / 100}%`;
  return `${(bp / 100).toFixed(2).replace(/\.?0+$/, '')}%`;
}

function validateAndIndexData(heroes, books) {
  if (!Array.isArray(heroes) || heroes.length === 0) {
    throw new Error('heroes 必须是非空数组');
  }
  if (!Array.isArray(books) || books.length === 0) {
    throw new Error('books 必须是非空数组');
  }

  const heroMap = new Map();
  for (const h of heroes) {
    if (!h || typeof h !== 'object' || typeof h.id !== 'string') {
      throw new Error('heroes 数组中存在无效的侠客定义');
    }
    if (heroMap.has(h.id)) {
      throw new Error(`heroes 数组中存在重复侠客ID：${h.id}`);
    }
    for (const key of ['hp', 'atk', 'def', 'spd']) {
      if (typeof h[key] !== 'number' || !Number.isFinite(h[key])) {
        throw new Error(`侠客 ${h.id} 缺少合法数值属性 ${key}`);
      }
    }
    heroMap.set(h.id, h);
  }

  const bookMap = new Map();
  for (const b of books) {
    if (!b || typeof b !== 'object' || typeof b.id !== 'string') {
      throw new Error('books 数组中存在无效的武学定义');
    }
    if (bookMap.has(b.id)) {
      throw new Error(`books 数组中存在重复武学ID：${b.id}`);
    }
    bookMap.set(b.id, b);
  }

  return { heroMap, bookMap };
}

function validateSide(sideArr, sideLabel, heroMap, bookMap) {
  if (!Array.isArray(sideArr) || sideArr.length !== 4) {
    throw new Error(`${sideLabel}阵容必须为包含4名侠客的数组`);
  }

  const seenHeroes = new Set();
  const seenBooks = new Set();

  for (let i = 0; i < 4; i++) {
    const cfg = sideArr[i];
    const memberLabel = `${sideLabel}第${i + 1}位`;
    if (!cfg || typeof cfg !== 'object') {
      throw new Error(`${memberLabel}配置必须为对象`);
    }
    if (typeof cfg.hero !== 'string' || !heroMap.has(cfg.hero)) {
      throw new Error(`${memberLabel}指定了不存在的侠客ID：${String(cfg.hero)}`);
    }
    if (!SUPPORTED_HERO_IDS.has(cfg.hero)) {
      throw new Error(`${memberLabel}指定了未受支持的侠客ID：${cfg.hero}`);
    }
    const heroDef = heroMap.get(cfg.hero);
    if (seenHeroes.has(cfg.hero)) {
      throw new Error(`${sideLabel}存在重复侠客：${cfg.hero}（${heroDef.name}）`);
    }
    seenHeroes.add(cfg.hero);

    if (cfg.alt !== undefined && typeof cfg.alt !== 'boolean') {
      throw new Error(`${memberLabel}（${heroDef.name}）的 alt 字段必须为布尔值`);
    }

    if (!Array.isArray(cfg.slots) || cfg.slots.length !== 5) {
      throw new Error(`${memberLabel}（${heroDef.name}）的 slots 必须为长度为5的数组`);
    }

    const equippedSet = new Set();
    for (let s = 0; s < 5; s++) {
      const bookId = cfg.slots[s];
      if (bookId === null) {
        if (s === 0) {
          throw new Error(`${memberLabel}（${heroDef.name}）的${SLOT_NAMES[0]}为必选，不能为空`);
        }
        continue;
      }
      if (typeof bookId !== 'string' || !bookMap.has(bookId)) {
        throw new Error(`${memberLabel}（${heroDef.name}）的${SLOT_NAMES[s]}包含不存在的武学ID：${String(bookId)}`);
      }
      if (!SUPPORTED_BOOK_IDS.has(bookId)) {
        throw new Error(`${memberLabel}（${heroDef.name}）的${SLOT_NAMES[s]}包含未受支持的武学ID：${bookId}`);
      }
      const bookDef = bookMap.get(bookId);
      const expectedType = SLOT_TYPES[s];
      if (bookDef.type !== expectedType) {
        throw new Error(
          `${memberLabel}（${heroDef.name}）的${SLOT_NAMES[s]}需要「${expectedType}」，但装备了「${bookDef.type}」武学 ${bookId}（${bookDef.name}）`
        );
      }
      if (seenBooks.has(bookId)) {
        throw new Error(`${sideLabel}存在重复武学：${bookId}（${bookDef.name}）`);
      }
      seenBooks.add(bookId);
      equippedSet.add(bookId);
    }

    if (cfg.variants !== undefined) {
      if (!Array.isArray(cfg.variants)) {
        throw new Error(`${memberLabel}（${heroDef.name}）的 variants 必须为数组`);
      }
      const seenVariants = new Set();
      for (const vId of cfg.variants) {
        if (typeof vId !== 'string' || !bookMap.has(vId)) {
          throw new Error(`${memberLabel}（${heroDef.name}）的变招列表包含不存在的武学ID：${String(vId)}`);
        }
        if (!equippedSet.has(vId)) {
          const bName = bookMap.get(vId).name;
          throw new Error(`${memberLabel}（${heroDef.name}）的变招 ${vId}（${bName}）未装备在当前侠客槽位中`);
        }
        if (seenVariants.has(vId)) {
          const bName = bookMap.get(vId).name;
          throw new Error(`${memberLabel}（${heroDef.name}）的变招列表存在重复武学：${vId}（${bName}）`);
        }
        seenVariants.add(vId);
      }
    }
  }
}

export function resolveBattle(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('resolveBattle 参数必须为包含 left、right、heroes、books 的对象');
  }
  const { left, right, heroes, books } = input;
  const { heroMap, bookMap } = validateAndIndexData(heroes, books);
  validateSide(left, '左方', heroMap, bookMap);
  validateSide(right, '右方', heroMap, bookMap);

  const bookName = (id) => {
    if (id === 'BASIC') return '普攻';
    if (id === 'POISON') return '剧毒';
    const b = bookMap.get(id);
    if (b) return b.name;
    const h = heroMap.get(id);
    if (h) return h.trait || h.name;
    return String(id ?? '');
  };

  const units = [];
  const buildSide = (sideArr, side) => {
    const baseIdx = side === 'left' ? 0 : 4;
    const sideCn = side === 'left' ? '左' : '右';
    for (let pos = 0; pos < 4; pos++) {
      const cfg = sideArr[pos];
      const hDef = heroMap.get(cfg.hero);
      const slots = cfg.slots.slice();
      const variants = new Set(cfg.variants ? cfg.variants : []);
      const bookSlotSet = new Set(slots.filter((x) => x !== null));

      let permSpd = hDef.spd;
      let permDef = hDef.def;
      if (bookSlotSet.has('S17')) {
        if (variants.has('S17')) {
          permSpd += 22;
          permDef -= 8;
        } else {
          permSpd += 12;
        }
      }
      if (bookSlotSet.has('S18')) {
        if (variants.has('S18')) {
          permSpd -= 25;
          permDef += 14;
        } else {
          permSpd -= 15;
          permDef += 10;
        }
      }

      const index = baseIdx + pos;
      units.push({
        index,
        side,
        pos,
        hero: hDef.id,
        name: hDef.name,
        label: `${sideCn}${pos + 1}·${hDef.name}`,
        trait: hDef.trait || hDef.id,
        alt: Boolean(cfg.alt),
        slots,
        books: bookSlotSet,
        variants,

        maxHp: hDef.hp,
        hp: hDef.hp,
        atk: hDef.atk,
        def: permDef,
        baseSpd: permSpd,
        spd: Math.max(1, permSpd),
        alive: true,

        shield: 0,
        poison: 0,
        armorBreak: 0,
        armorBreakExpire: -1,
        seal: 0,
        sealExpire: -1,

        // Battle-long persistent states
        h01Stacks: 0,
        s14Charged: false,
        s20Used: false,
        s31vUsed: false,
        s37BuffRound: -1,
        s38Used: false,
        s39Used: false,

        // Per-round reset states
        h02CountersUsed: 0,
        h04Used: false,
        h07BaseUsed: false,
        h07AltUsed: false,
        h08Used: false,
        h10Used: false,
        h11DmgUpBp: 0,
        h11SourceLabel: '',
        s11Stacks: 0,
        s11vUsed: false,
        s16TurnBonusBp: 0,
        s19FirstUsed: false,
        s23ActiveHitsTaken: 0,
        s27CountersUsed: 0,
        s28Used: false,
        s30Used: false,
        s32Used: false,
      });
    }
  };

  buildSide(left, 'left');
  buildSide(right, 'right');

  const hasBook = (u, id) => u.books.has(id);
  const isVar = (u, id) => u.books.has(id) && u.variants.has(id);
  const isBase = (u, id) => u.books.has(id) && !u.variants.has(id);

  const takeSnapshot = () => units.map((u) => ({
    hero: u.hero,
    hp: u.hp,
    maxHp: u.maxHp,
    shield: u.shield,
    poison: u.poison,
    armorBreak: u.armorBreak,
    seal: u.seal,
    spd: u.spd,
    side: u.side,
    pos: u.pos,
    name: u.name,
    atk: u.atk,
    def: u.def,
    alive: u.alive,
  }));

  const initial = takeSnapshot();
  const events = [];
  let seq = 0;
  let rootSeq = 0;
  let currentRound = 0;
  let currentRoot = 0;
  let currentRootDerived = 0;
  let battleWinner = null;
  let battleEnded = false;
  let overflowError = null;

  const startRoot = () => {
    rootSeq += 1;
    currentRoot = rootSeq;
    currentRootDerived = 0;
    return currentRoot;
  };

  const emit = ({ type, actor = null, target = null, skill = null, text, amount = 0, causes = [] }) => {
    if (overflowError) return;
    currentRootDerived += 1;
    if (currentRootDerived > MAX_ROOT_EVENTS) {
      overflowError = new Error(`第${currentRound}轮根动作#${currentRoot}派生事件超过${MAX_ROOT_EVENTS}条上限，终止推演`);
      return;
    }
    seq += 1;
    const uniqueCauses = Array.from(new Set(causes.filter(Boolean)));
    events.push({
      seq,
      round: currentRound,
      root: currentRoot,
      type,
      actor,
      target,
      skill,
      text,
      amount: Math.abs(Math.trunc(amount)),
      causes: uniqueCauses,
      state: takeSnapshot(),
    });
  };

  // --- Team & Targeting Helpers ---

  const alliesOf = (side, excludeIndex = -1) =>
    units.filter((u) => u.side === side && u.alive && u.index !== excludeIndex);

  const enemiesOf = (side) =>
    units.filter((u) => u.side !== side && u.alive);

  const compareHpRatio = (a, b) => {
    const diff = a.hp * b.maxHp - b.hp * a.maxHp;
    if (diff !== 0) return diff;
    return a.pos - b.pos;
  };

  const pickFrontmost = (list) => {
    if (list.length === 0) return null;
    return list.slice().sort((a, b) => a.pos - b.pos)[0];
  };

  const pickLowestHp = (list, count = 1) => {
    if (list.length === 0) return [];
    return list.slice().sort(compareHpRatio).slice(0, count);
  };

  const pickHighestAtk = (list) => {
    if (list.length === 0) return null;
    return list.slice().sort((a, b) => (b.atk - a.atk) || (a.pos - b.pos))[0];
  };

  const pickHighestDef = (list) => {
    if (list.length === 0) return null;
    return list.slice().sort((a, b) => (b.def - a.def) || (a.pos - b.pos))[0];
  };

  const pickFastest = (list) => {
    if (list.length === 0) return null;
    return list.slice().sort((a, b) => (b.spd - a.spd) || (a.pos - b.pos))[0];
  };

  const pickSlowest = (list) => {
    if (list.length === 0) return null;
    return list.slice().sort((a, b) => (a.spd - b.spd) || (a.pos - b.pos))[0];
  };

  const pickHeaviestPoison = (list) => {
    const poisoned = list.filter((u) => u.poison > 0);
    if (poisoned.length === 0) return null;
    return poisoned.sort((a, b) => (b.poison - a.poison) || (a.pos - b.pos))[0];
  };

  const sortOrderForRound = (round) => {
    const leftFirstOnTie = (round % 2 === 1);
    return units.slice().sort((a, b) => {
      if (b.spd !== a.spd) return b.spd - a.spd;
      if (a.pos !== b.pos) return a.pos - b.pos;
      if (a.side === b.side) return 0;
      if (leftFirstOnTie) return a.side === 'left' ? -1 : 1;
      return a.side === 'right' ? -1 : 1;
    });
  };

  const checkImmediateWipe = () => {
    if (battleEnded) return true;
    const leftAlive = units.some((u) => u.side === 'left' && u.alive);
    const rightAlive = units.some((u) => u.side === 'right' && u.alive);
    if (!leftAlive && !rightAlive) {
      battleWinner = 'draw';
      battleEnded = true;
      return true;
    }
    if (!rightAlive) {
      battleWinner = 'left';
      battleEnded = true;
      return true;
    }
    if (!leftAlive) {
      battleWinner = 'right';
      battleEnded = true;
      return true;
    }
    return false;
  };

  // --- Core Effect Primitives ---

  const addShield = (source, target, rawPoints, skillId, reasonNote = '') => {
    if (!target.alive) return 0;
    const cap = Math.floor(target.maxHp / 2);
    const oldShield = target.shield;
    const newShield = Math.min(cap, oldShield + rawPoints);
    const gained = newShield - oldShield;
    const overflow = rawPoints - gained;
    target.shield = newShield;
    const notePart = reasonNote ? `（${reasonNote}）` : '';
    const overflowPart = overflow > 0 ? `，溢出${overflow}` : '';
    emit({
      type: 'shield',
      actor: source ? source.index : null,
      target: target.index,
      skill: skillId,
      amount: gained,
      causes: [skillId],
      text: `${source ? source.label : '系统'}发动${bookName(skillId)}${notePart}，为${target.label}增加护盾${rawPoints}（上限${cap}，实加${gained}${overflowPart}，护盾${oldShield}→${newShield}）`,
    });
    return gained;
  };

  const applyPoison = (source, target, baseLayers, skillId, isHitEffect = true) => {
    if (!target.alive || baseLayers <= 0 || battleEnded) return;
    let layers = baseLayers;
    const causes = [skillId];
    let extraNote = '';

    if (source && source.hero === 'H07' && !source.alt && !source.h07BaseUsed) {
      source.h07BaseUsed = true;
      layers += 1;
      causes.push('H07');
      extraNote = '（试药本轮首次施毒+1层）';
    }

    const before = target.poison;
    const after = Math.min(MAX_POISON, before + layers);
    const added = after - before;
    target.poison = after;

    emit({
      type: 'status',
      actor: source ? source.index : null,
      target: target.index,
      skill: skillId,
      amount: added,
      causes,
      text: `${source ? source.label : ''}以${bookName(skillId)}向${target.label}施加剧毒${layers}层${extraNote}（毒层${before}→${after}，上限${MAX_POISON}）`,
    });

    // H07 alt: first time reaching full 5 layers from <5 triggers 40 true damage (once per round)
    if (
      source && source.hero === 'H07' && source.alt &&
      !source.h07AltUsed && before < MAX_POISON && after === MAX_POISON &&
      target.alive && !battleEnded
    ) {
      source.h07AltUsed = true;
      applyTrueDamage(source, target, 40, 'H07', ['H07'], '试药分支：毒初次叠满触发40真伤');
    }
  };

  const applyArmorBreak = (source, target, value, skillId) => {
    if (!target.alive || value <= 0 || battleEnded) return;
    if (isBase(target, 'S24')) {
      emit({
        type: 'status',
        actor: source ? source.index : null,
        target: target.index,
        skill: 'S24',
        amount: 0,
        causes: [skillId, 'S24'],
        text: `${target.label}的浮萍渡免疫破甲，抵挡了${source ? source.label : ''}${bookName(skillId)}的破甲${value}`,
      });
      return;
    }
    const oldVal = target.armorBreak;
    const nextVal = Math.max(oldVal, value);
    const expireRound = currentRound === 0 ? 1 : currentRound + 1;
    target.armorBreak = nextVal;
    target.armorBreakExpire = expireRound;
    emit({
      type: 'status',
      actor: source ? source.index : null,
      target: target.index,
      skill: skillId,
      amount: nextVal,
      causes: [skillId],
      text: `${source ? source.label : ''}以${bookName(skillId)}对${target.label}施加破甲${value}（破甲${oldVal}→${nextVal}，持续至第${expireRound}轮末）`,
    });
  };

  const applySeal = (source, target, pct, skillId) => {
    if (!target.alive || pct <= 0 || battleEnded) return;
    if (isVar(target, 'S24')) {
      emit({
        type: 'status',
        actor: source ? source.index : null,
        target: target.index,
        skill: 'S24',
        amount: 0,
        causes: [skillId, 'S24'],
        text: `${target.label}的浮萍渡变招免疫封脉，抵挡了${source ? source.label : ''}${bookName(skillId)}的封脉${pct}%`,
      });
      return;
    }
    const oldVal = target.seal;
    const nextVal = Math.max(oldVal, pct);
    const expireRound = currentRound === 0 ? 1 : currentRound + 1;
    target.seal = nextVal;
    target.sealExpire = expireRound;
    emit({
      type: 'status',
      actor: source ? source.index : null,
      target: target.index,
      skill: skillId,
      amount: nextVal,
      causes: [skillId],
      text: `${source ? source.label : ''}以${bookName(skillId)}对${target.label}施加封脉（受疗减${pct}%，封脉${oldVal}%→${nextVal}%，持续至第${expireRound}轮末）`,
    });
  };

  const applyHeal = (healer, target, opts) => {
    // opts: { skillId, rateBp, fixed, lifestealHpLoss, extraCauses, isS38Bonus }
    if (!target.alive || battleEnded) return 0;
    const { skillId, rateBp = 0, fixed = null, lifestealHpLoss = null, extraCauses = [], isS38Bonus = false } = opts;

    // S38 variant: before first heal of battle, cleanse target's poison
    if (!isS38Bonus && healer && isVar(healer, 'S38') && !healer.s38Used) {
      healer.s38Used = true;
      if (target.poison > 0) {
        const cleared = target.poison;
        target.poison = 0;
        emit({
          type: 'status',
          actor: healer.index,
          target: target.index,
          skill: 'S38',
          amount: cleared,
          causes: ['S38'],
          text: `${healer.label}触发济众变招（本场首次治疗前），清除${target.label}全部${cleared}层剧毒`,
        });
      } else {
        emit({
          type: 'status',
          actor: healer.index,
          target: target.index,
          skill: 'S38',
          amount: 0,
          causes: ['S38'],
          text: `${healer.label}触发济众变招（本场首次治疗前），${target.label}当前无毒无需清除`,
        });
      }
    }

    let healUpBp = 0;
    const causes = [skillId, ...extraCauses];
    const modParts = [];

    if (healer && hasBook(healer, 'S12')) {
      if (isVar(healer, 'S12')) {
        if (target.hp * 2 < target.maxHp) {
          healUpBp += 6000;
          causes.push('S12');
          modParts.push('素心经变招+60%(低于半血)');
        }
      } else {
        healUpBp += 3500;
        causes.push('S12');
        modParts.push('素心经+35%');
      }
    }

    const sealBp = target.seal * 100;
    if (sealBp > 0) {
      modParts.push(`封脉受疗-${target.seal}%`);
    }

    let baseScaled;
    let baseDesc;
    if (fixed !== null) {
      baseScaled = BigInt(fixed) * BP_ONE;
      baseDesc = `固定${fixed}`;
    } else if (lifestealHpLoss !== null) {
      baseScaled = BigInt(lifestealHpLoss) * BigInt(rateBp);
      baseDesc = `实扣${lifestealHpLoss}×${formatBpPercent(rateBp)}`;
    } else {
      baseScaled = BigInt(healer.atk) * BigInt(rateBp);
      baseDesc = `攻${healer.atk}×${formatBpPercent(rateBp)}`;
    }

    const rawHeal = Number((baseScaled * BigInt(10000 + healUpBp) * BigInt(10000 - sealBp)) / BP_CUBE);
    const oldHp = target.hp;
    const actualHeal = Math.min(rawHeal, target.maxHp - oldHp);
    const overflow = rawHeal - actualHeal;
    target.hp = oldHp + actualHeal;

    const modText = modParts.length > 0 ? `，修正[${modParts.join('、')}]` : '';
    const overflowText = overflow > 0 ? `，溢出${overflow}` : '';
    emit({
      type: 'heal',
      actor: healer ? healer.index : null,
      target: target.index,
      skill: skillId,
      amount: actualHeal,
      causes,
      text: `${healer ? healer.label : ''}${bookName(skillId)}治疗${target.label}（${baseDesc}${modText}），面板${rawHeal}，实疗${actualHeal}${overflowText}，气血${oldHp}→${target.hp}`,
    });

    // S38 base: first heal of battle additionally heals all OTHER living allies for 45 points
    if (!isS38Bonus && healer && isBase(healer, 'S38') && !healer.s38Used) {
      healer.s38Used = true;
      const others = alliesOf(healer.side, target.index);
      if (others.length > 0) {
        for (const ally of others) {
          applyHeal(healer, ally, {
            skillId: 'S38',
            fixed: 45,
            extraCauses: ['S38'],
            isS38Bonus: true,
          });
        }
      }
    }

    return actualHeal;
  };

  const applyTrueDamage = (source, target, rawDmg, skillId, causes, desc, checkWipeNow = true) => {
    if (!target.alive) return { actualHpLoss: 0, died: false };
    const oldHp = target.hp;
    let actualHpLoss;
    let overflow;
    let savedByS39 = false;

    if (rawDmg >= oldHp && isBase(target, 'S39') && !target.s39Used) {
      target.s39Used = true;
      savedByS39 = true;
      actualHpLoss = Math.max(0, oldHp - 1);
      overflow = rawDmg - actualHpLoss;
      target.hp = 1;
    } else {
      actualHpLoss = Math.min(oldHp, rawDmg);
      overflow = rawDmg - actualHpLoss;
      target.hp = oldHp - actualHpLoss;
    }

    const eventCauses = savedByS39 ? [...causes, 'S39'] : [...causes];
    emit({
      type: 'damage',
      actor: source ? source.index : null,
      target: target.index,
      skill: skillId,
      amount: actualHpLoss,
      causes: eventCauses,
      text: `${desc}，对${target.label}造成真实伤害面板${rawDmg}（无视护盾防御），实扣${actualHpLoss}，溢出${overflow}，气血${oldHp}→${target.hp}${savedByS39 ? '（破釜保命留1血）' : ''}`,
    });

    if (savedByS39) {
      emit({
        type: 'status',
        actor: target.index,
        target: target.index,
        skill: 'S39',
        amount: 0,
        causes: ['S39'],
        text: `${target.label}触发破釜（每场首次致死保命），气血保留1点`,
      });
    }

    let died = false;
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      died = true;
      emit({
        type: 'death',
        actor: source ? source.index : null,
        target: target.index,
        skill: skillId,
        amount: 0,
        causes,
        text: `${target.label}被${bookName(skillId)}击倒（气血${oldHp}→0，实扣${actualHpLoss}，溢出${overflow}）`,
      });
      if (checkWipeNow) {
        checkImmediateWipe();
      }
    }
    return { actualHpLoss, died };
  };

  // --- Guard Check (S25) ---

  const checkGuard = (intendedTarget) => {
    const candidates = alliesOf(intendedTarget.side, intendedTarget.index).filter((u) => hasBook(u, 'S25'));
    if (candidates.length === 0) return intendedTarget;

    const guard = candidates[0];
    const otherAllies = alliesOf(guard.side, guard.index);
    if (otherAllies.length === 0) return intendedTarget;

    if (isVar(guard, 'S25')) {
      const protectedAlly = pickHighestAtk(otherAllies);
      if (protectedAlly && protectedAlly.index === intendedTarget.index) {
        emit({
          type: 'guard',
          actor: guard.index,
          target: intendedTarget.index,
          skill: 'S25',
          amount: 0,
          causes: ['S25'],
          text: `${guard.label}触发舍身诀变招，代替最高攻友军${intendedTarget.label}（攻${intendedTarget.atk}）承受本段单体主动攻击`,
        });
        return guard;
      }
      return intendedTarget;
    } else {
      const protectedAlly = pickLowestHp(otherAllies, 1)[0];
      if (protectedAlly && protectedAlly.index === intendedTarget.index) {
        if (guard.hp * 2 > guard.maxHp) {
          emit({
            type: 'guard',
            actor: guard.index,
            target: intendedTarget.index,
            skill: 'S25',
            amount: 0,
            causes: ['S25'],
            text: `${guard.label}触发舍身诀（气血${guard.hp}/${guard.maxHp}高于半血），代替最低血友军${intendedTarget.label}承受本段单体主动攻击`,
          });
          return guard;
        } else {
          emit({
            type: 'status',
            actor: guard.index,
            target: intendedTarget.index,
            skill: 'S25',
            amount: 0,
            causes: ['S25'],
            text: `${guard.label}当前气血${guard.hp}/${guard.maxHp}未高于半血，舍身诀未触发代受`,
          });
        }
      }
      return intendedTarget;
    }
  };

  // --- Physical Damage Segment Pipeline ---
  // attackKind: 'active_basic' | 'active_style' | 'active_preempt' | 'counter' | 'chase'
  const executePhysicalSegment = ({
    attacker,
    intendedTarget,
    skillId,
    rateBp,
    attackKind,
    isSingleTarget = true,
    isFirstStyleSegment = false,
    extraIgnoreDef = 0,
    segmentLabel = '',
    onHitStyleEffect = null, // (actualTarget) => void
  }) => {
    if (!attacker.alive || !intendedTarget.alive || battleEnded || overflowError) {
      return { executed: false, actualTarget: null, actualHpLoss: 0, shieldBroken: false };
    }

    const isActive = attackKind === 'active_basic' || attackKind === 'active_style' || attackKind === 'active_preempt';
    const isCounter = attackKind === 'counter';
    const isChase = attackKind === 'chase';
    const isReaction = isCounter || isChase;

    // 1. Guard redirection (single-target active only)
    let target = intendedTarget;
    if (isActive && isSingleTarget) {
      target = checkGuard(intendedTarget);
    }

    const shieldBeforeSegment = target.shield;

    // 2. Shield removal before damage (S31 variant: first active attack of battle)
    if (isActive && isVar(attacker, 'S31') && !attacker.s31vUsed) {
      attacker.s31vUsed = true;
      if (target.shield > 0) {
        const removed = Math.min(target.shield, 90);
        const oldS = target.shield;
        target.shield -= removed;
        emit({
          type: 'status',
          actor: attacker.index,
          target: target.index,
          skill: 'S31',
          amount: removed,
          causes: ['S31'],
          text: `${attacker.label}触发破罡变招（本场首次主动攻击前），移除${target.label}护盾${removed}点（护盾${oldS}→${target.shield}）`,
        });
      } else {
        emit({
          type: 'status',
          actor: attacker.index,
          target: target.index,
          skill: 'S31',
          amount: 0,
          causes: ['S31'],
          text: `${attacker.label}的破罡变招检查${target.label}，目标无护盾未移除`,
        });
      }
    }

    // 3. Damage Calculation
    const causes = [skillId];
    let ignoreDef = extraIgnoreDef;
    const ignoreNotes = [];
    if (extraIgnoreDef > 0) {
      ignoreNotes.push(`${bookName(skillId)}忽防${extraIgnoreDef}`);
    }

    if (isActive && attacker.hero === 'H09') {
      if (!attacker.alt && target.shield > 0) {
        ignoreDef += Math.max(0, target.def);
        causes.push('H09');
        ignoreNotes.push('寒锋无视全部防御');
      } else if (attacker.alt && target.shield === 0) {
        ignoreDef += 10;
        causes.push('H09');
        ignoreNotes.push('寒锋分支忽防10');
      }
    }

    const effDef = Math.max(0, target.def - target.armorBreak - ignoreDef);
    const atkScaled = BigInt(attacker.atk) * BigInt(rateBp);
    const defScaled = BigInt(effDef) * BP_ONE;
    const baseScaled = atkScaled - defScaled > BP_ONE ? atkScaled - defScaled : BP_ONE;

    // Collect Damage Up (增伤)
    let rawDmgUpBp = 0;
    const dmgUpNotes = [];

    if (isActive) {
      // H01 剑心
      if (attacker.hero === 'H01' && attacker.h01Stacks > 0) {
        const perStack = attacker.alt ? 1000 : 500;
        const bonus = attacker.h01Stacks * perStack;
        rawDmgUpBp += bonus;
        causes.push('H01');
        dmgUpNotes.push(`剑心${attacker.h01Stacks}层+${formatBpPercent(bonus)}`);
      }
      // H05 寻隙
      if (attacker.hero === 'H05') {
        if (!attacker.alt) {
          if (currentRound >= 2 && target.hp * 100 < target.maxHp * 30) {
            rawDmgUpBp += 1500;
            causes.push('H05');
            dmgUpNotes.push('寻隙+15%(血比<30%)');
          }
        } else {
          if (target.hp === target.maxHp) {
            rawDmgUpBp += 2500;
            causes.push('H05');
            dmgUpNotes.push('寻隙分支+25%(满血)');
          }
        }
      }
      // S11 叠浪功
      if (isBase(attacker, 'S11') && attacker.s11Stacks > 0) {
        const bonus = attacker.s11Stacks * 1000;
        rawDmgUpBp += bonus;
        causes.push('S11');
        dmgUpNotes.push(`叠浪功${attacker.s11Stacks}层+${formatBpPercent(bonus)}`);
      }
      if (isVar(attacker, 'S11') && !attacker.s11vUsed) {
        attacker.s11vUsed = true;
        rawDmgUpBp += 2500;
        causes.push('S11');
        dmgUpNotes.push('叠浪功变招首段+25%');
      }
      // S14 养锋诀
      if (attackKind === 'active_style' && isFirstStyleSegment && isBase(attacker, 'S14') && attacker.s14Charged) {
        attacker.s14Charged = false;
        rawDmgUpBp += 5000;
        causes.push('S14');
        dmgUpNotes.push('养锋诀蓄力+50%');
      }
      if (attackKind === 'active_basic' && isVar(attacker, 'S14')) {
        rawDmgUpBp += 4000;
        causes.push('S14');
        dmgUpNotes.push('养锋诀变招普攻+40%');
      }
      // S16 燃薪法
      if (attacker.s16TurnBonusBp > 0) {
        rawDmgUpBp += attacker.s16TurnBonusBp;
        causes.push('S16');
        dmgUpNotes.push(`燃薪法+${formatBpPercent(attacker.s16TurnBonusBp)}`);
      }
      // S31 破罡 base
      if (isBase(attacker, 'S31') && target.shield > 0) {
        rawDmgUpBp += 4500;
        causes.push('S31');
        dmgUpNotes.push('破罡对盾+45%');
      }
      // S37 藏锋
      if (hasBook(attacker, 'S37') && attacker.s37BuffRound === currentRound) {
        const bonus = isVar(attacker, 'S37') ? 10000 : 8000;
        rawDmgUpBp += bonus;
        causes.push('S37');
        dmgUpNotes.push(`藏锋+${formatBpPercent(bonus)}`);
      }
    }

    // Counter-only dmg up
    if (isCounter) {
      if (isBase(attacker, 'S19') && !attacker.s19FirstUsed) {
        attacker.s19FirstUsed = true;
        rawDmgUpBp += 3500;
        causes.push('S19');
        dmgUpNotes.push('雁回身首反+35%');
      } else if (isVar(attacker, 'S19')) {
        rawDmgUpBp += 1500;
        causes.push('S19');
        dmgUpNotes.push('雁回身变招反击+15%');
      }
      // S27 boost for H02 (counter talent)
      if (attacker.hero === 'H02' && hasBook(attacker, 'S27')) {
        if (isVar(attacker, 'S27')) {
          if (attacker.h02CountersUsed === 1) {
            rawDmgUpBp += 3500;
            causes.push('S27');
            dmgUpNotes.push('借劲还击变招首反+35%');
          }
        } else {
          rawDmgUpBp += 2000;
          causes.push('S27');
          dmgUpNotes.push('借劲还击+20%');
        }
      }
    }

    // Universal physical dmg up (H11 号令, H12 困兽 base)
    if (attacker.h11DmgUpBp > 0) {
      rawDmgUpBp += attacker.h11DmgUpBp;
      causes.push('H11');
      dmgUpNotes.push(`号令+${formatBpPercent(attacker.h11DmgUpBp)}`);
    }
    if (attacker.hero === 'H12' && !attacker.alt && attacker.hp * 2 < attacker.maxHp) {
      rawDmgUpBp += 2500;
      causes.push('H12');
      dmgUpNotes.push('困兽+25%(血<50%)');
    }

    const dmgUpBp = Math.min(MAX_DMG_UP_BP, rawDmgUpBp);

    // Collect Damage Down (减伤)
    let rawDmgDownBp = 0;
    const dmgDownNotes = [];

    if (isActive) {
      target.s23ActiveHitsTaken += 1;
      if (isBase(target, 'S23') && target.s23ActiveHitsTaken === 1) {
        rawDmgDownBp += 3000;
        causes.push('S23');
        dmgDownNotes.push('避锋步首段-30%');
      } else if (isVar(target, 'S23') && target.s23ActiveHitsTaken === 3) {
        rawDmgDownBp += 7000;
        causes.push('S23');
        dmgDownNotes.push('避锋步变招第3段-70%');
      }
      if (isBase(target, 'S09')) {
        rawDmgDownBp += 4000;
        causes.push('S09');
        dmgDownNotes.push('铁布衫-40%');
      }
      if (target.hero === 'H10' && !target.alt && !target.h10Used) {
        target.h10Used = true;
        rawDmgDownBp += 3500;
        causes.push('H10');
        dmgDownNotes.push('撑篙首伤-35%');
      }
    }

    if (isReaction) {
      if (target.hero === 'H10' && target.alt && !target.h10Used) {
        target.h10Used = true;
        rawDmgDownBp += 6000;
        causes.push('H10');
        dmgDownNotes.push('撑篙分支首反应-60%');
      }
    }
    if (isCounter && isBase(target, 'S33')) {
      rawDmgDownBp += 5000;
      causes.push('S33');
      dmgDownNotes.push('截流反击-50%');
    }
    if (isChase && isVar(target, 'S33')) {
      rawDmgDownBp += 7000;
      causes.push('S33');
      dmgDownNotes.push('截流变招追击-70%');
    }

    // All physical dmg down
    if (isVar(target, 'S09')) {
      rawDmgDownBp += 2200;
      causes.push('S09');
      dmgDownNotes.push('铁布衫变招-22%');
    }
    if (target.hero === 'H12' && target.alt && target.hp * 10 < target.maxHp * 3) {
      rawDmgDownBp += 3500;
      causes.push('H12');
      dmgDownNotes.push('困兽分支-35%(血<30%)');
    }

    const dmgDownBp = Math.min(MAX_DMG_DOWN_BP, rawDmgDownBp);

    const panelRaw = Number((baseScaled * BigInt(10000 + dmgUpBp) * BigInt(10000 - dmgDownBp)) / BP_CUBE);
    const panelDmg = Math.max(1, panelRaw);

    // 4. Shield Absorption, HP Deduction, S39 Survival
    const oldShield = target.shield;
    const shieldAbsorbed = Math.min(oldShield, panelDmg);
    target.shield = oldShield - shieldAbsorbed;
    const afterShield = panelDmg - shieldAbsorbed;

    const oldHp = target.hp;
    let actualHpLoss;
    let overflow;
    let savedByS39 = false;

    if (afterShield >= oldHp && afterShield > 0 && isBase(target, 'S39') && !target.s39Used) {
      target.s39Used = true;
      savedByS39 = true;
      actualHpLoss = Math.max(0, oldHp - 1);
      overflow = afterShield - actualHpLoss;
      target.hp = 1;
      causes.push('S39');
    } else {
      actualHpLoss = Math.min(oldHp, afterShield);
      overflow = afterShield - actualHpLoss;
      target.hp = oldHp - actualHpLoss;
    }

    const shieldBroken = shieldBeforeSegment > 0 && target.shield === 0;

    // Build detailed formula text
    const baseWhole = Number(baseScaled / BP_ONE);
    const baseFrac = Number(baseScaled % BP_ONE);
    const baseStr = baseFrac === 0 ? `${baseWhole}` : `${(Number(baseScaled) / 10000).toFixed(2).replace(/\.?0+$/, '')}`;
    const defDetailParts = [`防${target.def}`];
    if (target.armorBreak > 0) defDetailParts.push(`破甲${target.armorBreak}`);
    if (ignoreDef > 0) defDetailParts.push(`忽防${ignoreDef}${ignoreNotes.length ? `(${ignoreNotes.join('+')})` : ''}`);
    const upStr = dmgUpBp > 0
      ? `×(1+${formatBpPercent(dmgUpBp)}${rawDmgUpBp > MAX_DMG_UP_BP ? '[上限150%]' : ''}[${dmgUpNotes.join('、')}])`
      : '';
    const downStr = dmgDownBp > 0
      ? `×(1-${formatBpPercent(dmgDownBp)}${rawDmgDownBp > MAX_DMG_DOWN_BP ? '[上限80%]' : ''}[${dmgDownNotes.join('、')}])`
      : '';
    const segPart = segmentLabel ? ` ${segmentLabel}` : '';
    const shieldPart = oldShield > 0 ? `，护盾吸收${shieldAbsorbed}(${oldShield}→${target.shield})` : '';
    const savePart = savedByS39 ? '，破釜保命留1血' : '';

    emit({
      type: 'damage',
      actor: attacker.index,
      target: target.index,
      skill: skillId,
      amount: actualHpLoss,
      causes,
      text: `${attacker.label}${bookName(skillId)}${segPart}命中${target.label}：攻${attacker.atk}×${formatBpPercent(rateBp)}−有效防${effDef}(${defDetailParts.join('−')})=基础${baseStr}${upStr}${downStr}→面板${panelDmg}${shieldPart}，实扣${actualHpLoss}，溢出${overflow}，气血${oldHp}→${target.hp}${savePart}`,
    });

    if (savedByS39) {
      emit({
        type: 'status',
        actor: target.index,
        target: target.index,
        skill: 'S39',
        amount: 0,
        causes: ['S39'],
        text: `${target.label}触发破釜（每场首次致死保命），气血保留1点`,
      });
    }

    // 5. Death Check
    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      emit({
        type: 'death',
        actor: attacker.index,
        target: target.index,
        skill: skillId,
        amount: 0,
        causes: [skillId],
        text: `${target.label}倒地（${attacker.label}${bookName(skillId)}，气血${oldHp}→0，实扣${actualHpLoss}，溢出${overflow}）`,
      });
      if (checkImmediateWipe()) {
        return { executed: true, actualTarget: target, actualHpLoss, shieldBroken };
      }
    }

    // 6. On-Hit Effects (self buffs + alive target debuffs)
    if (isActive && attacker.alive && !battleEnded) {
      // H01 剑心 stack
      if (attacker.hero === 'H01') {
        const maxStacks = attacker.alt ? 2 : 4;
        if (attacker.h01Stacks < maxStacks) {
          attacker.h01Stacks += 1;
          const pct = attacker.alt ? 10 : 5;
          emit({
            type: 'status',
            actor: attacker.index,
            target: attacker.index,
            skill: 'H01',
            amount: attacker.h01Stacks,
            causes: ['H01'],
            text: `${attacker.label}触发剑心，后续主动伤害+${pct}%（当前${attacker.h01Stacks}/${maxStacks}层，总+${attacker.h01Stacks * pct}%）`,
          });
        }
      }
      // H08 余音 first active hit shield
      if (attacker.hero === 'H08' && !attacker.h08Used) {
        attacker.h08Used = true;
        const allies = alliesOf(attacker.side);
        if (attacker.alt) {
          const shieldTarget = pickHighestAtk(allies);
          if (shieldTarget) addShield(attacker, shieldTarget, 55, 'H08', '余音分支：最高攻友方');
        } else {
          const shieldTarget = pickLowestHp(allies, 1)[0];
          if (shieldTarget) addShield(attacker, shieldTarget, 40, 'H08', '余音：最低血友方');
        }
      }
      // Style on-hit debuffs (only if actual target is alive)
      if (onHitStyleEffect && target.alive && !battleEnded) {
        onHitStyleEffect(target);
      }
      // S11 叠浪功 base stack
      if (isBase(attacker, 'S11') && attacker.s11Stacks < 3 && !battleEnded) {
        attacker.s11Stacks += 1;
        emit({
          type: 'status',
          actor: attacker.index,
          target: attacker.index,
          skill: 'S11',
          amount: attacker.s11Stacks,
          causes: ['S11'],
          text: `${attacker.label}触发叠浪功，本轮后续主动伤害+10%（当前${attacker.s11Stacks}/3层）`,
        });
      }
      // S14 养锋诀 base charge on basic hit
      if (attackKind === 'active_basic' && isBase(attacker, 'S14') && !battleEnded) {
        if (!attacker.s14Charged) {
          attacker.s14Charged = true;
          emit({
            type: 'status',
            actor: attacker.index,
            target: attacker.index,
            skill: 'S14',
            amount: 1,
            causes: ['S14'],
            text: `${attacker.label}普攻命中触发养锋诀蓄力，下次套路首段伤害+50%`,
          });
        }
      }
      // S30 & S32 in slot order (slots[3], slots[4]) if target is alive
      for (const sIdx of [3, 4]) {
        if (!target.alive || battleEnded) break;
        const bId = attacker.slots[sIdx];
        if (bId === 'S30') {
          if (isVar(attacker, 'S30')) {
            if (currentRound === 1 && !attacker.s30Used) {
              attacker.s30Used = true;
              applySeal(attacker, target, 80, 'S30');
            }
          } else if (!attacker.s30Used) {
            attacker.s30Used = true;
            applySeal(attacker, target, 50, 'S30');
          }
        } else if (bId === 'S32' && isBase(attacker, 'S32') && !attacker.s32Used) {
          attacker.s32Used = true;
          applyPoison(attacker, target, 1, 'S32');
        }
      }
    }

    // Counter on-hit S32 variant (first counter hit of round applies 2 poison)
    if (isCounter && target.alive && !battleEnded && isVar(attacker, 'S32') && !attacker.s32Used) {
      attacker.s32Used = true;
      applyPoison(attacker, target, 2, 'S32');
    }

    if (battleEnded || overflowError) {
      return { executed: true, actualTarget: target, actualHpLoss, shieldBroken };
    }

    // 7. Attacker Lifesteal (S10 归元经)
    if (actualHpLoss > 0 && attacker.alive && hasBook(attacker, 'S10')) {
      if (isVar(attacker, 'S10')) {
        if (isReaction) {
          applyHeal(attacker, attacker, {
            skillId: 'S10',
            rateBp: 5500,
            lifestealHpLoss: actualHpLoss,
          });
        }
      } else {
        applyHeal(attacker, attacker, {
          skillId: 'S10',
          rateBp: 3000,
          lifestealHpLoss: actualHpLoss,
        });
      }
    }

    if (battleEnded || overflowError) {
      return { executed: true, actualTarget: target, actualHpLoss, shieldBroken };
    }

    // 8. Defender Counterattack (direct active attacks only, if defender alive)
    let counterOccurred = false;
    if (isActive && target.alive) {
      if (target.hero === 'H02') {
        const maxCounters = target.alt ? 2 : 3;
        const counterRateBp = target.alt ? 12000 : 8000;
        if (actualHpLoss === 0) {
          emit({
            type: 'status',
            actor: target.index,
            target: attacker.index,
            skill: 'H02',
            amount: 0,
            causes: ['H02'],
            text: `${target.label}本次伤害被护盾完全吸收未实际扣血，未触发以牙还牙反击`,
          });
        } else if (target.h02CountersUsed >= maxCounters) {
          emit({
            type: 'status',
            actor: target.index,
            target: attacker.index,
            skill: 'H02',
            amount: 0,
            causes: ['H02'],
            text: `${target.label}本轮以牙还牙反击已达上限（${maxCounters}/${maxCounters}），未触发反击`,
          });
        } else if (attacker.alive) {
          target.h02CountersUsed += 1;
          counterOccurred = true;
          const counterCauses = ['H02'];
          if (hasBook(target, 'S27')) counterCauses.push('S27');
          emit({
            type: 'counter',
            actor: target.index,
            target: attacker.index,
            skill: 'H02',
            amount: 0,
            causes: counterCauses,
            text: `${target.label}触发以牙还牙（第${target.h02CountersUsed}/${maxCounters}次），反击${attacker.label}（倍率${formatBpPercent(counterRateBp)}）`,
          });
          executePhysicalSegment({
            attacker: target,
            intendedTarget: attacker,
            skillId: 'H02',
            rateBp: counterRateBp,
            attackKind: 'counter',
            isSingleTarget: true,
          });
        }
      } else if (hasBook(target, 'S27')) {
        const maxCounters = isVar(target, 'S27') ? 2 : 1;
        const counterRateBp = isVar(target, 'S27') ? 4500 : 6500;
        if (target.s27CountersUsed >= maxCounters) {
          emit({
            type: 'status',
            actor: target.index,
            target: attacker.index,
            skill: 'S27',
            amount: 0,
            causes: ['S27'],
            text: `${target.label}本轮借劲还击已达上限（${maxCounters}/${maxCounters}），未触发反击`,
          });
        } else if (attacker.alive) {
          target.s27CountersUsed += 1;
          counterOccurred = true;
          emit({
            type: 'counter',
            actor: target.index,
            target: attacker.index,
            skill: 'S27',
            amount: 0,
            causes: ['S27'],
            text: `${target.label}触发借劲还击（第${target.s27CountersUsed}/${maxCounters}次），反击${attacker.label}（倍率${formatBpPercent(counterRateBp)}）`,
          });
          executePhysicalSegment({
            attacker: target,
            intendedTarget: attacker,
            skillId: 'S27',
            rateBp: counterRateBp,
            attackKind: 'counter',
            isSingleTarget: true,
          });
        }
      }
    }

    if (battleEnded || overflowError) {
      return { executed: true, actualTarget: target, actualHpLoss, shieldBroken };
    }

    // 9a. H04 唐绯 base: after teammate's first counter in round, chase the counter's target (attacker) at 70%
    if (counterOccurred) {
      const tangFei = alliesOf(target.side, target.index).find((u) => u.hero === 'H04' && !u.alt);
      if (tangFei && !tangFei.h04Used) {
        tangFei.h04Used = true;
        if (attacker.alive) {
          emit({
            type: 'chase',
            actor: tangFei.index,
            target: attacker.index,
            skill: 'H04',
            amount: 0,
            causes: ['H04'],
            text: `${tangFei.label}触发趁势（队友${target.label}本轮首次反击），追击${attacker.label}（倍率70%）`,
          });
          executePhysicalSegment({
            attacker: tangFei,
            intendedTarget: attacker,
            skillId: 'H04',
            rateBp: 7000,
            attackKind: 'chase',
            isSingleTarget: true,
          });
        } else {
          emit({
            type: 'status',
            actor: tangFei.index,
            target: attacker.index,
            skill: 'H04',
            amount: 0,
            causes: ['H04'],
            text: `${tangFei.label}的趁势追击因目标${attacker.label}已倒地而取消`,
          });
        }
      }
    }

    if (battleEnded || overflowError) {
      return { executed: true, actualTarget: target, actualHpLoss, shieldBroken };
    }

    // 9b. H04 唐绯 alt: when teammate's active attack first breaks a shield this round, chase target at 120%
    if (isActive && shieldBroken) {
      const tangFeiAlt = alliesOf(attacker.side, attacker.index).find((u) => u.hero === 'H04' && u.alt);
      if (tangFeiAlt && !tangFeiAlt.h04Used) {
        tangFeiAlt.h04Used = true;
        if (target.alive) {
          emit({
            type: 'chase',
            actor: tangFeiAlt.index,
            target: target.index,
            skill: 'H04',
            amount: 0,
            causes: ['H04'],
            text: `${tangFeiAlt.label}触发趁势分支（队友${attacker.label}本轮首次主动破盾），追击${target.label}（倍率120%）`,
          });
          executePhysicalSegment({
            attacker: tangFeiAlt,
            intendedTarget: target,
            skillId: 'H04',
            rateBp: 12000,
            attackKind: 'chase',
            isSingleTarget: true,
          });
        } else {
          emit({
            type: 'status',
            actor: tangFeiAlt.index,
            target: target.index,
            skill: 'H04',
            amount: 0,
            causes: ['H04'],
            text: `${tangFeiAlt.label}的趁势分支追击因目标${target.label}已倒地而取消`,
          });
        }
      }
    }

    return { executed: true, actualTarget: target, actualHpLoss, shieldBroken };
  };

  // --- S28 追风 Post-Action Chase ---
  const checkS28Chase = (actor, actionType, firstTarget) => {
    if (battleEnded || overflowError || !firstTarget) return;
    const chaser = alliesOf(actor.side, actor.index).find((u) => hasBook(u, 'S28'));
    if (!chaser || chaser.s28Used) return;

    const wantVar = isVar(chaser, 'S28');
    if (!wantVar && actionType !== 'basic') return;
    if (wantVar && actionType !== 'style') return;

    chaser.s28Used = true;
    const rateBp = wantVar ? 4500 : 5500;
    const label = wantVar ? '追风变招（队友本轮首次套路结束）' : '追风（队友本轮首次普攻后）';

    if (!firstTarget.alive) {
      emit({
        type: 'status',
        actor: chaser.index,
        target: firstTarget.index,
        skill: 'S28',
        amount: 0,
        causes: ['S28'],
        text: `${chaser.label}的${label}追击因目标${firstTarget.label}已倒地而取消`,
      });
      return;
    }

    emit({
      type: 'chase',
      actor: chaser.index,
      target: firstTarget.index,
      skill: 'S28',
      amount: 0,
      causes: ['S28'],
      text: `${chaser.label}触发${label}，追击${firstTarget.label}（倍率${formatBpPercent(rateBp)}）`,
    });

    executePhysicalSegment({
      attacker: chaser,
      intendedTarget: firstTarget,
      skillId: 'S28',
      rateBp,
      attackKind: 'chase',
      isSingleTarget: true,
    });
  };

  // --- Apply S20 穿林步 Target Override (first single-target non-preemptive active attack of battle) ---
  const resolveSingleTargetWithS20 = (actor, defaultTarget, defaultReason) => {
    if (!defaultTarget) return { target: null, reason: defaultReason, s20Triggered: false };
    if (hasBook(actor, 'S20') && !actor.s20Used) {
      actor.s20Used = true;
      const enemies = enemiesOf(actor.side);
      if (isVar(actor, 'S20')) {
        const picked = pickSlowest(enemies);
        return {
          target: picked,
          reason: `穿林步变招改选最慢敌人(速${picked.spd})`,
          s20Triggered: true,
        };
      } else {
        const picked = pickFastest(enemies);
        return {
          target: picked,
          reason: `穿林步优先选最快敌人(速${picked.spd})`,
          s20Triggered: true,
        };
      }
    }
    return { target: defaultTarget, reason: defaultReason, s20Triggered: false };
  };

  // --- Execute Normal Turn Action (Basic or Style) ---
  const executeTurnAction = (actor) => {
    if (!actor.alive || battleEnded || overflowError) return;

    // Check S37 藏锋 rest
    if (isBase(actor, 'S37') && currentRound === 1) {
      startRoot();
      actor.s37BuffRound = 2;
      emit({
        type: 'skip',
        actor: actor.index,
        target: null,
        skill: 'S37',
        amount: 0,
        causes: ['S37'],
        text: `${actor.label}触发藏锋，第1轮休整（跳过套路），第2轮主动伤害+80%`,
      });
      return;
    }
    if (isVar(actor, 'S37') && currentRound === 2) {
      startRoot();
      actor.s37BuffRound = 3;
      emit({
        type: 'skip',
        actor: actor.index,
        target: null,
        skill: 'S37',
        amount: 0,
        causes: ['S37'],
        text: `${actor.label}触发藏锋变招，第2轮休整（跳过普攻），第3轮主动伤害+100%`,
      });
      return;
    }

    const enemies = enemiesOf(actor.side);
    if (enemies.length === 0) return;

    // Even round: BASIC attack (100% frontmost)
    if (currentRound % 2 === 0) {
      startRoot();
      const defaultTarget = pickFrontmost(enemies);
      const { target, reason, s20Triggered } = resolveSingleTargetWithS20(actor, defaultTarget, '首位敌人');
      const causes = s20Triggered ? ['S20'] : [];
      emit({
        type: 'attack',
        actor: actor.index,
        target: target.index,
        skill: 'BASIC',
        amount: 0,
        causes,
        text: `${actor.label}对${target.label}（${reason}）施展普攻（100%）`,
      });
      executePhysicalSegment({
        attacker: actor,
        intendedTarget: target,
        skillId: 'BASIC',
        rateBp: 10000,
        attackKind: 'active_basic',
        isSingleTarget: true,
      });
      checkS28Chase(actor, 'basic', target);
      return;
    }

    // Odd round: Style (slots[0])
    const styleId = actor.slots[0];
    const variant = isVar(actor, styleId);
    startRoot();

    // S05 variant: pure heal, no attack
    if (styleId === 'S05' && variant) {
      const targets = pickLowestHp(alliesOf(actor.side), 2);
      emit({
        type: 'attack',
        actor: actor.index,
        target: targets.length > 0 ? targets[0].index : null,
        skill: 'S05',
        amount: 0,
        causes: ['S05'],
        text: `${actor.label}施展问脉针变招，治疗最低血${targets.length}名友方（${targets.map((t) => t.label).join('、')}）各110%`,
      });
      for (const ally of targets) {
        if (battleEnded || overflowError) break;
        applyHeal(actor, ally, { skillId: 'S05', rateBp: 11000 });
      }
      return;
    }

    // Multi-target styles: S02 base, S06 variant
    if ((styleId === 'S02' && !variant) || (styleId === 'S06' && variant)) {
      let targets;
      let rateBp;
      let desc;
      if (styleId === 'S02') {
        const sorted = enemies.slice().sort((a, b) => a.pos - b.pos);
        targets = sorted.slice(0, 2);
        rateBp = 9500;
        desc = `首位及其后首个存活者（${targets.map((t) => t.label).join('、')}）各95%`;
      } else {
        targets = pickLowestHp(enemies, 2);
        rateBp = 6500;
        desc = `最低血${targets.length}人（${targets.map((t) => t.label).join('、')}）各65%并施毒1层`;
      }

      emit({
        type: 'attack',
        actor: actor.index,
        target: targets[0].index,
        skill: styleId,
        amount: 0,
        causes: [styleId],
        text: `${actor.label}施展${bookName(styleId)}${variant ? '变招' : ''}，锁定${desc}`,
      });

      const firstTarget = targets[0];
      for (let i = 0; i < targets.length; i++) {
        if (!actor.alive || battleEnded || overflowError) break;
        const tgt = targets[i];
        if (!tgt.alive) continue;
        executePhysicalSegment({
          attacker: actor,
          intendedTarget: tgt,
          skillId: styleId,
          rateBp,
          attackKind: 'active_style',
          isSingleTarget: false,
          isFirstStyleSegment: i === 0,
          segmentLabel: targets.length > 1 ? `目标${i + 1}/${targets.length}` : '',
          onHitStyleEffect: styleId === 'S06' ? (actualTgt) => applyPoison(actor, actualTgt, 1, 'S06') : null,
        });
      }

      checkS28Chase(actor, 'style', firstTarget);
      return;
    }

    // Single-target styles
    let defaultTarget;
    let defaultReason;
    let hits = 1;
    let rateBp = 10000;
    let extraIgnoreDef = 0;
    let onHitStyleEffect = null;
    let postAttackEffect = null;

    switch (styleId) {
      case 'S01':
        defaultTarget = pickFrontmost(enemies);
        defaultReason = '首位敌人';
        hits = variant ? 3 : 2;
        rateBp = variant ? 5600 : 7500;
        break;
      case 'S02': // variant only (base handled above)
        defaultTarget = pickFrontmost(enemies);
        defaultReason = '首位敌人';
        hits = 1;
        rateBp = 16500;
        break;
      case 'S03':
        defaultTarget = pickLowestHp(enemies, 1)[0];
        defaultReason = '最低血敌人';
        hits = 3;
        rateBp = variant ? 8500 : 10000;
        extraIgnoreDef = variant ? 10 : 0;
        break;
      case 'S04':
        defaultTarget = pickFrontmost(enemies);
        defaultReason = '首位敌人';
        hits = 1;
        rateBp = variant ? 9000 : 11500;
        postAttackEffect = () => {
          if (variant) {
            const ally = pickLowestHp(alliesOf(actor.side), 1)[0];
            if (ally) addShield(actor, ally, 80, 'S04', '磐石拳变招：最低血友方');
          } else {
            addShield(actor, actor, 60, 'S04', '磐石拳：自身护盾');
          }
        };
        break;
      case 'S05': // base only (variant handled above)
        defaultTarget = pickFrontmost(enemies);
        defaultReason = '首位敌人';
        hits = 1;
        rateBp = 9500;
        postAttackEffect = () => {
          const ally = pickLowestHp(alliesOf(actor.side), 1)[0];
          if (ally) applyHeal(actor, ally, { skillId: 'S05', rateBp: 10000 });
        };
        break;
      case 'S06': // base only (variant handled above)
        defaultTarget = pickFrontmost(enemies);
        defaultReason = '首位敌人';
        hits = 1;
        rateBp = 10500;
        onHitStyleEffect = (actualTgt) => applyPoison(actor, actualTgt, 2, 'S06');
        break;
      case 'S07':
        defaultTarget = pickFastest(enemies);
        defaultReason = `最快敌人(速${defaultTarget.spd})`;
        hits = 1;
        rateBp = variant ? 7000 : 10000;
        postAttackEffect = () => {
          if (variant) {
            for (const ally of alliesOf(actor.side)) {
              if (ally.poison > 0) {
                const oldP = ally.poison;
                ally.poison -= 1;
                emit({
                  type: 'status',
                  actor: actor.index,
                  target: ally.index,
                  skill: 'S07',
                  amount: 1,
                  causes: ['S07'],
                  text: `${actor.label}清商引变招净化${ally.label}1层剧毒（毒层${oldP}→${ally.poison}）`,
                });
              }
            }
          } else {
            const ally = pickLowestHp(alliesOf(actor.side), 1)[0];
            if (ally) {
              if (ally.poison > 0) {
                const cleared = ally.poison;
                ally.poison = 0;
                emit({
                  type: 'status',
                  actor: actor.index,
                  target: ally.index,
                  skill: 'S07',
                  amount: cleared,
                  causes: ['S07'],
                  text: `${actor.label}清商引净化最低血友方${ally.label}全部${cleared}层剧毒`,
                });
              } else {
                emit({
                  type: 'status',
                  actor: actor.index,
                  target: ally.index,
                  skill: 'S07',
                  amount: 0,
                  causes: ['S07'],
                  text: `${actor.label}清商引检查最低血友方${ally.label}，当前无毒可清`,
                });
              }
            }
          }
        };
        break;
      case 'S08':
        defaultTarget = pickHighestAtk(enemies);
        defaultReason = `最高攻敌人(攻${defaultTarget.atk})`;
        hits = 1;
        rateBp = variant ? 15500 : 13000;
        onHitStyleEffect = (actualTgt) => applyArmorBreak(actor, actualTgt, variant ? 6 : 12, 'S08');
        break;
    }

    const { target, reason, s20Triggered } = resolveSingleTargetWithS20(actor, defaultTarget, defaultReason);
    const atkCauses = s20Triggered ? [styleId, 'S20'] : [styleId];
    const hitText = hits > 1 ? `${hits}段各${formatBpPercent(rateBp)}` : `${formatBpPercent(rateBp)}`;
    emit({
      type: 'attack',
      actor: actor.index,
      target: target.index,
      skill: styleId,
      amount: 0,
      causes: atkCauses,
      text: `${actor.label}对${target.label}（${reason}）施展${bookName(styleId)}${variant ? '变招' : ''}（${hitText}）`,
    });

    for (let h = 1; h <= hits; h++) {
      if (!actor.alive || !target.alive || battleEnded || overflowError) break;
      executePhysicalSegment({
        attacker: actor,
        intendedTarget: target,
        skillId: styleId,
        rateBp,
        attackKind: 'active_style',
        isSingleTarget: true,
        isFirstStyleSegment: h === 1,
        extraIgnoreDef,
        segmentLabel: hits > 1 ? `${h}/${hits}` : '',
        onHitStyleEffect,
      });
    }

    // Style post-attack secondary effect (only if actor survived and battle not over)
    if (postAttackEffect && actor.alive && !battleEnded && !overflowError) {
      postAttackEffect();
    }

    checkS28Chase(actor, 'style', target);
  };

  // ==========================================
  // ROUND 0: Pre-battle Non-Damage & Preemptive
  // ==========================================
  currentRound = 0;
  const r0Order = sortOrderForRound(0);

  // 1. Pre-battle non-damage effects (slot order: 内功 S13v, 轻功 S21, 秘技左/右 S36/S39v/S40)
  for (const u of r0Order) {
    if (!u.alive || overflowError) break;
    // 内功: S13 variant
    if (isVar(u, 'S13')) {
      startRoot();
      addShield(u, u, 200, 'S13', '铜人功变招：开战护盾');
    }
    // 轻功: S21 base
    if (isBase(u, 'S21')) {
      startRoot();
      addShield(u, u, 80, 'S21', '折梅步：开战护盾');
    }
    // 秘技左、右
    for (const sIdx of [3, 4]) {
      const bId = u.slots[sIdx];
      if (bId === 'S36') {
        startRoot();
        const enemies = enemiesOf(u.side);
        if (isVar(u, 'S36')) {
          const tgt = pickHighestDef(enemies);
          if (tgt) applyArmorBreak(u, tgt, 20, 'S36');
        } else {
          const tgt = pickFastest(enemies);
          if (tgt) applyArmorBreak(u, tgt, 15, 'S36');
        }
      } else if (bId === 'S39' && isVar(u, 'S39')) {
        startRoot();
        addShield(u, u, 145, 'S39', '破釜变招：开战护盾');
      } else if (bId === 'S40') {
        startRoot();
        if (isVar(u, 'S40')) {
          const tgt = pickLowestHp(alliesOf(u.side), 1)[0];
          if (tgt) addShield(u, tgt, 120, 'S40', '同舟变招：最低血友方开战护盾');
        } else {
          const others = alliesOf(u.side, u.index);
          for (const ally of others) {
            addShield(u, ally, 45, 'S40', '同舟：其余友方开战护盾');
          }
        }
      }
    }
  }

  // 2. Pre-battle preemptive strikes (S26 破军刀法)
  for (const u of r0Order) {
    if (battleEnded || overflowError) break;
    if (!u.alive || !hasBook(u, 'S26')) continue;
    const enemies = enemiesOf(u.side);
    if (enemies.length === 0) break;

    startRoot();
    const variant = isVar(u, 'S26');
    const target = variant ? pickHighestAtk(enemies) : pickLowestHp(enemies, 1)[0];
    const rateBp = variant ? 17500 : 20000;
    const reason = variant ? `最高攻敌人(攻${target.atk})` : '最低血敌人';

    emit({
      type: 'attack',
      actor: u.index,
      target: target.index,
      skill: 'S26',
      amount: 0,
      causes: ['S26'],
      text: `${u.label}发动先制破军刀法${variant ? '变招' : ''}，攻击${target.label}（${reason}，倍率${formatBpPercent(rateBp)}）`,
    });

    executePhysicalSegment({
      attacker: u,
      intendedTarget: target,
      skillId: 'S26',
      rateBp,
      attackKind: 'active_preempt',
      isSingleTarget: true,
    });
  }

  // ==========================================
  // ROUNDS 1 TO 8
  // ==========================================
  let finalRound = 0;

  for (let round = 1; round <= MAX_ROUNDS; round++) {
    if (battleEnded || overflowError) break;
    currentRound = round;
    finalRound = round;

    // 2a. Reset per-round flags & calculate round speed
    for (const u of units) {
      u.h02CountersUsed = 0;
      u.h04Used = false;
      u.h07BaseUsed = false;
      u.h07AltUsed = false;
      u.h08Used = false;
      u.h10Used = false;
      u.h11DmgUpBp = 0;
      u.h11SourceLabel = '';
      u.s11Stacks = 0;
      u.s11vUsed = false;
      u.s16TurnBonusBp = 0;
      u.s19FirstUsed = false;
      u.s23ActiveHitsTaken = 0;
      u.s27CountersUsed = 0;
      u.s28Used = false;
      u.s30Used = false;
      u.s32Used = false;

      let spdMod = 0;
      if (isBase(u, 'S22') && round % 2 === 1) spdMod += 18;
      if (isVar(u, 'S22') && round % 2 === 0) spdMod += 30;
      u.spd = Math.max(1, u.baseSpd + spdMod);
    }

    const roundOrder = sortOrderForRound(round);

    // 2b. Round Start Effects (天赋 -> 套路 -> 内功 -> 轻功 -> 秘技左 -> 秘技右)
    for (const u of roundOrder) {
      if (!u.alive || battleEnded || overflowError) continue;

      // 天赋: H06 净尘 铜钟
      if (u.hero === 'H06') {
        startRoot();
        if (u.alt) {
          addShield(u, u, 30, 'H06', '铜钟分支：自身轮初护盾');
          const other = pickLowestHp(alliesOf(u.side, u.index), 1)[0];
          if (other) addShield(u, other, 30, 'H06', '铜钟分支：最低血其他友方护盾');
        } else {
          addShield(u, u, 60, 'H06', '铜钟：自身轮初护盾');
        }
      }
      // 内功: S13 base, S15 variant
      if (isBase(u, 'S13')) {
        startRoot();
        addShield(u, u, 75, 'S13', '铜人功：轮初护盾');
      }
      if (isVar(u, 'S15')) {
        const poisonedAlly = pickHeaviestPoison(alliesOf(u.side));
        if (poisonedAlly) {
          startRoot();
          const oldP = poisonedAlly.poison;
          poisonedAlly.poison -= 1;
          emit({
            type: 'status',
            actor: u.index,
            target: poisonedAlly.index,
            skill: 'S15',
            amount: 1,
            causes: ['S15'],
            text: `${u.label}化瘀经变招轮初净化最重中毒者${poisonedAlly.label}1层剧毒（毒层${oldP}→${poisonedAlly.poison}）`,
          });
        }
      }
      // 轻功: S21 variant (round 2 start)
      if (isVar(u, 'S21') && round === 2) {
        startRoot();
        addShield(u, u, 135, 'S21', '折梅步变招：第2轮初护盾');
      }
      // 秘技左/右: S35 variant
      for (const sIdx of [3, 4]) {
        if (u.slots[sIdx] === 'S35' && isVar(u, 'S35')) {
          startRoot();
          const front = pickFrontmost(alliesOf(u.side));
          if (front) addShield(u, front, 40, 'S35', '固守变招：轮初首位友方护盾');
        }
      }
    }

    // 2c. Individual Turns
    for (const actor of roundOrder) {
      if (battleEnded || overflowError) break;
      if (!actor.alive) continue;

      // Pre-action effects (天赋 -> 内功 -> 秘技左/右)
      // H11 燕三娘 号令
      if (actor.hero === 'H11') {
        const others = alliesOf(actor.side, actor.index);
        if (others.length > 0) {
          startRoot();
          const target = actor.alt ? pickSlowest(others) : pickFastest(others);
          const bonusBp = actor.alt ? 2500 : 1500;
          target.h11DmgUpBp += bonusBp;
          emit({
            type: 'status',
            actor: actor.index,
            target: target.index,
            skill: 'H11',
            amount: bonusBp / 100,
            causes: ['H11'],
            text: `${actor.label}发动号令${actor.alt ? '分支' : ''}，${actor.alt ? '最慢' : '最快'}队友${target.label}（速${target.spd}）本轮伤害+${formatBpPercent(bonusBp)}`,
          });
        }
      }
      // S15 化瘀经 base: cleanse 2 poison from self
      if (isBase(actor, 'S15') && actor.poison > 0) {
        startRoot();
        const oldP = actor.poison;
        const removed = Math.min(2, oldP);
        actor.poison = oldP - removed;
        emit({
          type: 'status',
          actor: actor.index,
          target: actor.index,
          skill: 'S15',
          amount: removed,
          causes: ['S15'],
          text: `${actor.label}行动前触发化瘀经，清除自身${removed}层剧毒（毒层${oldP}→${actor.poison}）`,
        });
      }
      // S16 燃薪法: self HP loss + active damage bonus for this turn
      if (hasBook(actor, 'S16')) {
        startRoot();
        const variant = isVar(actor, 'S16');
        const lossPct = variant ? 5 : 10;
        const bonusBp = variant ? 1600 : 2800;
        const rawLoss = Math.floor((actor.hp * lossPct) / 100);
        const actualLoss = Math.min(rawLoss, Math.max(0, actor.hp - 1));
        const oldHp = actor.hp;
        actor.hp = oldHp - actualLoss;
        actor.s16TurnBonusBp = bonusBp;
        if (actualLoss > 0) {
          emit({
            type: 'damage',
            actor: actor.index,
            target: actor.index,
            skill: 'S16',
            amount: actualLoss,
            causes: ['S16'],
            text: `${actor.label}行动前发动燃薪法${variant ? '变招' : ''}，自损当前生命${lossPct}%（实扣${actualLoss}，气血${oldHp}→${actor.hp}），本次主动伤害+${formatBpPercent(bonusBp)}`,
          });
        } else {
          emit({
            type: 'status',
            actor: actor.index,
            target: actor.index,
            skill: 'S16',
            amount: 0,
            causes: ['S16'],
            text: `${actor.label}行动前发动燃薪法${variant ? '变招' : ''}（当前气血${oldHp}，最低留1血未扣血），本次主动伤害+${formatBpPercent(bonusBp)}`,
          });
        }
      }
      // S34 解围 variant: cleanse all self negative statuses before action
      for (const sIdx of [3, 4]) {
        if (actor.slots[sIdx] === 'S34' && isVar(actor, 'S34')) {
          if (actor.poison > 0 || actor.armorBreak > 0 || actor.seal > 0) {
            startRoot();
            const clearedParts = [];
            if (actor.poison > 0) clearedParts.push(`毒${actor.poison}层`);
            if (actor.armorBreak > 0) clearedParts.push(`破甲${actor.armorBreak}`);
            if (actor.seal > 0) clearedParts.push(`封脉${actor.seal}%`);
            actor.poison = 0;
            actor.armorBreak = 0;
            actor.armorBreakExpire = -1;
            actor.seal = 0;
            actor.sealExpire = -1;
            emit({
              type: 'status',
              actor: actor.index,
              target: actor.index,
              skill: 'S34',
              amount: 0,
              causes: ['S34'],
              text: `${actor.label}行动前触发解围变招，净化自身全部负面状态（${clearedParts.join('、')}）`,
            });
          }
        }
      }

      // Main Action
      executeTurnAction(actor);
      actor.s16TurnBonusBp = 0;

      if (battleEnded || overflowError) break;

      // Post-action effects (only if actor still alive)
      if (actor.alive) {
        // 天赋: H03 叶岚 回春
        if (actor.hero === 'H03') {
          startRoot();
          if (actor.alt) {
            const targets = pickLowestHp(alliesOf(actor.side), 2);
            for (const ally of targets) {
              applyHeal(actor, ally, { skillId: 'H03', rateBp: 4500 });
            }
          } else {
            const target = pickLowestHp(alliesOf(actor.side), 1)[0];
            if (target) applyHeal(actor, target, { skillId: 'H03', rateBp: 8000 });
          }
        }
        // 秘技左/右: S34 解围 base
        for (const sIdx of [3, 4]) {
          if (actor.slots[sIdx] === 'S34' && isBase(actor, 'S34')) {
            const ally = pickLowestHp(alliesOf(actor.side), 1)[0];
            if (ally) {
              startRoot();
              if (ally.seal > 0 || ally.armorBreak > 0) {
                const clearedParts = [];
                if (ally.seal > 0) clearedParts.push(`封脉${ally.seal}%`);
                if (ally.armorBreak > 0) clearedParts.push(`破甲${ally.armorBreak}`);
                ally.seal = 0;
                ally.sealExpire = -1;
                ally.armorBreak = 0;
                ally.armorBreakExpire = -1;
                emit({
                  type: 'status',
                  actor: actor.index,
                  target: ally.index,
                  skill: 'S34',
                  amount: 0,
                  causes: ['S34'],
                  text: `${actor.label}行动后触发解围，净化最低血友方${ally.label}的${clearedParts.join('与')}`,
                });
              } else {
                emit({
                  type: 'status',
                  actor: actor.index,
                  target: ally.index,
                  skill: 'S34',
                  amount: 0,
                  causes: ['S34'],
                  text: `${actor.label}行动后触发解围检查最低血友方${ally.label}，目标无封脉与破甲`,
                });
              }
            }
          }
        }
      }
    }

    if (battleEnded || overflowError) break;

    // 2d. Round End Step 1: Heal and Shield (S29, S35 base)
    for (const u of roundOrder) {
      if (!u.alive || overflowError) continue;
      for (const sIdx of [3, 4]) {
        const bId = u.slots[sIdx];
        if (bId === 'S29') {
          startRoot();
          if (isVar(u, 'S29')) {
            applyHeal(u, u, { skillId: 'S29', rateBp: 8500 });
          } else {
            const ally = pickLowestHp(alliesOf(u.side), 1)[0];
            if (ally) applyHeal(u, ally, { skillId: 'S29', rateBp: 5500 });
          }
        } else if (bId === 'S35' && isBase(u, 'S35')) {
          startRoot();
          const ally = pickLowestHp(alliesOf(u.side), 1)[0];
          if (ally) addShield(u, ally, 45, 'S35', '固守：轮末最低血友方护盾');
        }
      }
    }

    // 2d. Round End Step 2: Simultaneous Poison Resolution
    const poisonedUnits = roundOrder.filter((u) => u.alive && u.poison > 0);
    if (poisonedUnits.length > 0 && !overflowError) {
      startRoot();
      for (const u of poisonedUnits) {
        const layers = u.poison;
        const rawDmg = layers * POISON_DMG_PER_LAYER;
        // Decrement poison after ticking
        u.poison = Math.max(0, layers - 1);
        applyTrueDamage(
          null,
          u,
          rawDmg,
          'POISON',
          [],
          `轮末剧毒结算（${layers}层×${POISON_DMG_PER_LAYER}，结后余${u.poison}层）`,
          false // defer wipe check until all simultaneous poison ticks finish
        );
      }
      if (checkImmediateWipe()) break;
    }

    if (battleEnded || overflowError) break;

    // 2d. Round End Step 3: Status Decay
    for (const u of roundOrder) {
      if (!u.alive || overflowError) continue;
      if (u.armorBreak > 0 && round >= u.armorBreakExpire) {
        startRoot();
        const oldVal = u.armorBreak;
        u.armorBreak = 0;
        u.armorBreakExpire = -1;
        emit({
          type: 'status',
          actor: u.index,
          target: u.index,
          skill: null,
          amount: oldVal,
          causes: [],
          text: `${u.label}的破甲（${oldVal}）于第${round}轮末自然消退`,
        });
      }
      if (u.seal > 0 && round >= u.sealExpire) {
        startRoot();
        const oldVal = u.seal;
        u.seal = 0;
        u.sealExpire = -1;
        emit({
          type: 'status',
          actor: u.index,
          target: u.index,
          skill: null,
          amount: oldVal,
          causes: [],
          text: `${u.label}的封脉（${oldVal}%）于第${round}轮末自然消退`,
        });
      }
    }
  }

  if (overflowError) {
    throw overflowError;
  }

  // ==========================================
  // FINAL RESOLUTION & END EVENT
  // ==========================================
  currentRound = finalRound;
  startRoot();

  if (!battleEnded) {
    const leftHp = units.filter((u) => u.side === 'left').reduce((s, u) => s + u.hp, 0);
    const leftMax = units.filter((u) => u.side === 'left').reduce((s, u) => s + u.maxHp, 0);
    const rightHp = units.filter((u) => u.side === 'right').reduce((s, u) => s + u.hp, 0);
    const rightMax = units.filter((u) => u.side === 'right').reduce((s, u) => s + u.maxHp, 0);

    const leftCross = BigInt(leftHp) * BigInt(rightMax);
    const rightCross = BigInt(rightHp) * BigInt(leftMax);

    if (leftCross > rightCross) {
      battleWinner = 'left';
    } else if (rightCross > leftCross) {
      battleWinner = 'right';
    } else {
      battleWinner = 'draw';
    }

    const winnerCn = battleWinner === 'left' ? '左方胜' : battleWinner === 'right' ? '右方胜' : '平局';
    emit({
      type: 'end',
      actor: null,
      target: null,
      skill: null,
      amount: 0,
      causes: [],
      text: `第${MAX_ROUNDS}轮结束，按全队剩余气血比例判定：左方${leftHp}/${leftMax} vs 右方${rightHp}/${rightMax}（交叉相乘 ${leftCross} vs ${rightCross}），${winnerCn}`,
    });
  } else {
    const winnerCn = battleWinner === 'left' ? '左方胜' : battleWinner === 'right' ? '右方胜' : '平局';
    const reason = battleWinner === 'draw' ? '双方全员同时倒地' : battleWinner === 'left' ? '右方全灭' : '左方全灭';
    emit({
      type: 'end',
      actor: null,
      target: null,
      skill: null,
      amount: 0,
      causes: [],
      text: `战斗于第${finalRound}轮结束（${reason}），${winnerCn}`,
    });
  }

  return {
    winner: battleWinner,
    rounds: finalRound,
    initial,
    final: takeSnapshot(),
    events,
  };
}
