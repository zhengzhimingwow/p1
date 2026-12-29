import { createStage } from './motion.mjs';
/**
 * 《归雁录》4v4 演武交锋与战报回放模块
 * 原生 ESM，演出由 motion.mjs 驱动，浏览器与 Node 兼容。
 * 仅导出 mountReplay(root, { heroes, books, left, right, result, onBack, onRematch })
 */

const SLOT_LABELS_LEFT = ['左壹', '左贰', '左叁', '左肆'];
const SLOT_LABELS_RIGHT = ['右壹', '右贰', '右叁', '右肆'];

const TYPE_META = {
  attack: { label: '出招', tone: 'attack' },
  damage: { label: '实伤', tone: 'damage' },
  heal: { label: '治疗', tone: 'heal' },
  shield: { label: '护盾', tone: 'shield' },
  guard: { label: '代受', tone: 'guard' },
  counter: { label: '反击', tone: 'counter' },
  chase: { label: '追击', tone: 'chase' },
  death: { label: '倒地', tone: 'death' },
  status: { label: '状态', tone: 'status' },
  skip: { label: '休整', tone: 'skip' },
  end: { label: '终局', tone: 'end' },
};

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clamp(num, min, max) {
  return Math.max(min, Math.min(max, num));
}

function isValidSlot(idx) {
  return typeof idx === 'number' && Number.isInteger(idx) && idx >= 0 && idx < 8;
}

function isLeftSlot(idx) {
  return isValidSlot(idx) && idx < 4;
}

function isSameSide(a, b) {
  return isValidSlot(a) && isValidSlot(b) && (a < 4) === (b < 4);
}

function slotTag(idx) {
  if (!isValidSlot(idx)) return '';
  return idx < 4 ? SLOT_LABELS_LEFT[idx] : SLOT_LABELS_RIGHT[idx - 4];
}

function sidePrefix(idx) {
  if (!isValidSlot(idx)) return '';
  return idx < 4 ? '我方' : '敌方';
}

function roundTitle(round) {
  if (round === 0) return '开战先制';
  if (typeof round === 'number' && round > 0) return `第 ${round} 轮`;
  return '演武';
}

function isPoisonEvent(ev) {
  if (!ev) return false;
  if (ev.skill === 'POISON' || ev.skill === 'poison') return true;
  if (ev.type === 'damage') {
    if (typeof ev.text === 'string' && /毒发|中毒|毒伤|剧毒/.test(ev.text)) return true;
    if (ev.actor == null && isValidSlot(ev.target)) {
      const prevP = ev.prevState?.[ev.target]?.poison || 0;
      if (prevP > 0) return true;
    }
  }
  return false;
}

function normalizeUnit(raw, heroMap, fallbackCfg) {
  if (!raw && !fallbackCfg) return null;
  const heroId = (raw && raw.hero) || (fallbackCfg && fallbackCfg.hero) || null;
  if (!heroId) return null;
  const hero = heroMap.get(heroId) || null;
  const maxHp = Math.max(1, Number(raw?.maxHp ?? hero?.hp ?? 100));
  const hp = clamp(Number(raw?.hp ?? maxHp), 0, maxHp);
  return {
    hero: heroId,
    hp,
    maxHp,
    shield: Math.max(0, Number(raw?.shield ?? 0)),
    poison: Math.max(0, Number(raw?.poison ?? 0)),
    armorBreak: Math.max(0, Number(raw?.armorBreak ?? 0)),
    seal: Math.max(0, Number(raw?.seal ?? 0)),
    spd: Math.max(0, Number(raw?.spd ?? hero?.spd ?? 0)),
  };
}

function extractSnapshot(rawState, heroMap, configs, fallbackState) {
  const out = new Array(8);
  for (let i = 0; i < 8; i++) {
    const raw = Array.isArray(rawState) ? rawState[i] : null;
    if (raw && raw.hero) {
      out[i] = normalizeUnit(raw, heroMap, configs[i]);
    } else if (fallbackState && fallbackState[i]) {
      out[i] = fallbackState[i];
    } else if (configs[i] && configs[i].hero) {
      out[i] = normalizeUnit(null, heroMap, configs[i]);
    } else {
      out[i] = null;
    }
  }
  return out;
}

function buildModel({ heroes, books, left, right, result }) {
  const heroList = Array.isArray(heroes) ? heroes : [];
  const bookList = Array.isArray(books) ? books : [];
  const heroMap = new Map(heroList.map((h) => [h.id, h]));
  const bookMap = new Map(bookList.map((b) => [b.id, b]));

  const configs = new Array(8).fill(null);
  const leftArr = Array.isArray(left) ? left : [];
  const rightArr = Array.isArray(right) ? right : [];
  for (let i = 0; i < 4; i++) {
    configs[i] = leftArr[i] || null;
    configs[i + 4] = rightArr[i] || null;
  }

  const rawEvents = Array.isArray(result?.events) ? result.events : [];
  const initialState = extractSnapshot(
    result?.initial || rawEvents[0]?.state,
    heroMap,
    configs,
    null
  );

  // Build read-only normalized event list without mutating original objects
  const events = [];
  let prevState = initialState;
  for (let i = 0; i < rawEvents.length; i++) {
    const raw = rawEvents[i] || {};
    const snap = raw.state
      ? extractSnapshot(raw.state, heroMap, configs, prevState)
      : prevState;
    events.push({
      index: i,
      seq: raw.seq != null ? raw.seq : i + 1,
      round: typeof raw.round === 'number' ? raw.round : 0,
      root: raw.root != null ? raw.root : i + 1,
      type: String(raw.type || 'status'),
      actor: isValidSlot(raw.actor) ? raw.actor : null,
      target: isValidSlot(raw.target) ? raw.target : null,
      skill: raw.skill != null ? String(raw.skill) : null,
      text: typeof raw.text === 'string' ? raw.text : '',
      amount: typeof raw.amount === 'number' && Number.isFinite(raw.amount) ? Math.max(0, Math.round(raw.amount)) : 0,
      state: snap,
      prevState,
    });
    prevState = snap;
  }

  const finalState = result?.final
    ? extractSnapshot(result.final, heroMap, configs, prevState)
    : prevState;

  // Build fighter metadata for slots 0..7
  const fighters = new Array(8).fill(null);
  const nameCount = new Map();
  for (let i = 0; i < 8; i++) {
    const unit = initialState[i] || finalState[i];
    if (!unit) continue;
    const hero = heroMap.get(unit.hero) || {
      id: unit.hero,
      name: unit.hero,
      role: '侠客',
      hp: unit.maxHp,
      atk: 0,
      def: 0,
      spd: unit.spd,
      trait: '',
      effect: '',
      alternate: '',
      tile: 0,
    };
    nameCount.set(hero.id, (nameCount.get(hero.id) || 0) + 1);
    const cfg = configs[i] || {};
    const slots = Array.isArray(cfg.slots) ? cfg.slots : [];
    const variants = new Set(Array.isArray(cfg.variants) ? cfg.variants : []);
    fighters[i] = {
      slot: i,
      side: i < 4 ? 'left' : 'right',
      sideLabel: sidePrefix(i),
      slotLabel: slotTag(i),
      heroId: hero.id,
      hero,
      name: hero.name,
      role: hero.role || '',
      tile: typeof hero.tile === 'number' ? hero.tile : 0,
      alt: Boolean(cfg.alt),
      slots,
      variants,
    };
  }
  for (let i = 0; i < 8; i++) {
    if (fighters[i]) {
      fighters[i].isDuplicate = (nameCount.get(fighters[i].heroId) || 0) > 1;
      fighters[i].displayName = `${fighters[i].slotLabel}·${fighters[i].name}`;
    }
  }

  function resolveSkill(skillId, actorSlot) {
    if (!skillId) return { name: '', tile: null, kind: 'none', isVariant: false };
    if (skillId === 'BASIC') return { name: '普攻', tile: null, kind: 'basic', isVariant: false };
    if (skillId === 'POISON' || skillId === 'poison') return { name: '剧毒', tile: null, kind: 'poison', isVariant: false };
    const book = bookMap.get(skillId);
    if (book) {
      const f = isValidSlot(actorSlot) ? fighters[actorSlot] : null;
      const isVariant = Boolean(f && f.variants.has(book.id));
      return {
        name: isVariant ? `${book.name}·变` : book.name,
        rawName: book.name,
        tile: typeof book.tile === 'number' ? book.tile : null,
        kind: 'book',
        book,
        isVariant,
      };
    }
    const hero = heroMap.get(skillId);
    if (hero) {
      const f = isValidSlot(actorSlot) ? fighters[actorSlot] : null;
      const isAlt = Boolean(f && f.heroId === hero.id && f.alt);
      return {
        name: hero.trait ? (isAlt ? `${hero.trait}·另` : hero.trait) : hero.name,
        rawName: hero.trait || hero.name,
        tile: null,
        kind: 'trait',
        hero,
        isVariant: isAlt,
      };
    }
    return { name: skillId, tile: null, kind: 'other', isVariant: false };
  }

  function formatFallbackText(ev) {
    const actorName = isValidSlot(ev.actor) && fighters[ev.actor] ? fighters[ev.actor].displayName : '';
    const targetName = isValidSlot(ev.target) && fighters[ev.target] ? fighters[ev.target].displayName : '';
    const sk = resolveSkill(ev.skill, ev.actor);
    const skText = sk.name ? `【${sk.name}】` : '';
    const meta = TYPE_META[ev.type] || { label: ev.type };
    if (ev.type === 'damage') {
      return `${actorName ? actorName + ' ' : ''}${skText}对${targetName || '目标'}造成 ${ev.amount} 点实际伤害`;
    }
    if (ev.type === 'heal') {
      return `${actorName ? actorName + ' ' : ''}${skText}为${targetName || '目标'}恢复 ${ev.amount} 点气血`;
    }
    if (ev.type === 'shield') {
      return `${targetName || actorName || '侠客'}获得 ${ev.amount} 点护盾${skText}`;
    }
    if (ev.type === 'death') {
      return `${targetName || actorName || '侠客'}气血耗尽，力竭倒地`;
    }
    if (ev.type === 'end') {
      return '本场演武尘埃落定';
    }
    return `${actorName}${skText}${meta.label}${targetName && targetName !== actorName ? ' → ' + targetName : ''}`;
  }

  function shortFighterName(slot) {
    if (!isValidSlot(slot) || !fighters[slot]) return '目标';
    const f = fighters[slot];
    return f.isDuplicate ? f.displayName : f.name;
  }

  function buildConciseEventSummary(ev) {
    if (!ev) return '';
    const aName = isValidSlot(ev.actor) ? shortFighterName(ev.actor) : '';
    const tName = isValidSlot(ev.target) ? shortFighterName(ev.target) : '';
    const sk = resolveSkill(ev.skill, ev.actor);
    const skLabel = sk.name ? `「${sk.name}」` : '';
    const prevU = isValidSlot(ev.target) ? ev.prevState?.[ev.target] : null;
    const curU = isValidSlot(ev.target) ? ev.state?.[ev.target] : null;

    if (ev.type === 'end') return '战局已定，演武终结';
    if (ev.type === 'skip') return `${aName || '侠客'}蓄势休整，暂不出手`;
    if (ev.type === 'death') return `${tName || aName || '侠客'}气血耗尽倒地`;
    if (ev.type === 'guard') {
      const guarder = aName || '队友';
      return tName && tName !== guarder ? `${guarder}舍身代受，护住${tName}` : `${guarder}触发舍身代受`;
    }
    if (ev.type === 'counter') {
      return `${aName || '侠客'}触发反击${skLabel}${tName ? '，直指' + tName : ''}`;
    }
    if (ev.type === 'chase') {
      return `${aName || '侠客'}趁势追击${skLabel}${tName ? '，补刀' + tName : ''}`;
    }
    if (ev.type === 'attack') {
      const prefix = ev.round === 0 ? '先制出招' : `施展${sk.name || '招式'}`;
      return `${aName || '侠客'}${prefix}${tName ? '，目标' + tName : ''}`;
    }
    if (ev.type === 'damage') {
      if (isPoisonEvent(ev)) {
        return `${tName}毒发，实扣${ev.amount}`;
      }
      const shieldLost = Math.max(0, (prevU?.shield || 0) - (curU?.shield || 0));
      const parts = [];
      if (aName && aName !== tName) {
        parts.push(`${aName}${ev.round === 0 ? '先制' : ''}击中${tName}`);
      } else {
        parts.push(`${tName}受创`);
      }
      if (shieldLost > 0) parts.push(`护盾抵挡${shieldLost}`);
      parts.push(ev.amount > 0 ? `实扣${ev.amount}` : '未损气血');
      return parts.join('，');
    }
    if (ev.type === 'heal') {
      const targetStr = tName && tName !== aName ? `为${tName}` : '自身';
      return `${aName || tName || '侠客'}${skLabel}${targetStr}恢复气血${ev.amount}`;
    }
    if (ev.type === 'shield') {
      const gain = ev.amount > 0 ? ev.amount : Math.max(0, (curU?.shield || 0) - (prevU?.shield || 0));
      return `${tName || aName || '侠客'}获得护盾${gain}`;
    }
    if (ev.type === 'status') {
      const subj = tName || aName || '侠客';
      if (curU && prevU) {
        if (curU.poison > prevU.poison) return `${subj}中毒+${curU.poison - prevU.poison}层（共${curU.poison}层）`;
        if (curU.poison < prevU.poison) return `${subj}清除毒素（余${curU.poison}层）`;
        if (curU.armorBreak > prevU.armorBreak) return `${subj}陷入破甲${curU.armorBreak}`;
        if (curU.seal > prevU.seal) return `${subj}陷入封脉`;
        if (curU.armorBreak < prevU.armorBreak || curU.seal < prevU.seal) return `${subj}净化负面状态`;
      }
      return `${aName || subj}${skLabel}状态变动`;
    }
    return `${aName || '侠客'}${skLabel}${tName && tName !== aName ? '作用于' + tName : ''}`;
  }

  function buildConciseStepSummary(step, primaryEv, skillInfo) {
    const evs = step.events;
    if (!evs || evs.length === 0) return '';
    if (evs.every((e) => e.type === 'end')) {
      return '本场演武尘埃落定';
    }
    if (evs.every((e) => e.type === 'skip')) {
      return `${shortFighterName(primaryEv.actor)}蓄势休整，暂不出手`;
    }
    if (evs.length === 1) {
      return buildConciseEventSummary(evs[0]);
    }

    const actorName = isValidSlot(primaryEv.actor) ? shortFighterName(primaryEv.actor) : '';
    const isPreempt = step.round === 0 && (primaryEv.type === 'attack' || primaryEv.skill === 'S26');

    // Classify each damage event strictly by its own (actor, target, skill) against
    // unconsumed counter/chase announcements, never carrying stale phase flags.
    const primaryHits = new Map(); // targetSlot -> { shieldLost, dmg }
    const poisonHits = new Map(); // targetSlot -> dmg
    const selfHits = new Map(); // targetSlot -> dmg
    const guards = [];
    const pendingReactions = []; // { kind: 'counter'|'chase', actor, target, skill, dmg, shieldLost, consumed }
    const heals = new Map(); // targetSlot -> amount
    const shields = new Map(); // targetSlot -> amount
    const statusNotes = [];
    const deaths = [];

    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev.type === 'guard') {
        const gSlot = isValidSlot(ev.actor) ? ev.actor : ev.target;
        if (isValidSlot(gSlot) && !guards.includes(gSlot)) guards.push(gSlot);
      } else if (ev.type === 'counter' || ev.type === 'chase') {
        pendingReactions.push({
          kind: ev.type,
          actor: ev.actor,
          target: ev.target,
          skill: ev.skill,
          dmg: 0,
          shieldLost: 0,
          consumed: false,
        });
      } else if (ev.type === 'damage') {
        const tSlot = ev.target;
        const prevU = isValidSlot(tSlot) ? ev.prevState?.[tSlot] : null;
        const curU = isValidSlot(tSlot) ? ev.state?.[tSlot] : null;
        const sLost = Math.max(0, (prevU?.shield || 0) - (curU?.shield || 0));
        if (isPoisonEvent(ev)) {
          if (isValidSlot(tSlot)) {
            poisonHits.set(tSlot, (poisonHits.get(tSlot) || 0) + ev.amount);
          }
        } else if (isValidSlot(ev.actor) && ev.actor === tSlot) {
          selfHits.set(tSlot, (selfHits.get(tSlot) || 0) + ev.amount);
        } else {
          let matchedReact = null;
          for (let k = pendingReactions.length - 1; k >= 0; k--) {
            const r = pendingReactions[k];
            if (r.consumed) continue;
            const actorOk = r.actor === ev.actor;
            const targetOk = r.target == null || r.target === tSlot;
            const skillOk = !r.skill || !ev.skill || r.skill === ev.skill;
            if (actorOk && targetOk && skillOk) {
              matchedReact = r;
              break;
            }
          }
          if (matchedReact) {
            matchedReact.dmg += ev.amount;
            matchedReact.shieldLost += sLost;
            if (matchedReact.target == null && isValidSlot(tSlot)) matchedReact.target = tSlot;
            matchedReact.consumed = true;
          } else if (isValidSlot(tSlot)) {
            const rec = primaryHits.get(tSlot) || { shieldLost: 0, dmg: 0 };
            rec.shieldLost += sLost;
            rec.dmg += ev.amount;
            primaryHits.set(tSlot, rec);
          }
        }
      } else if (ev.type === 'heal') {
        const tSlot = isValidSlot(ev.target) ? ev.target : ev.actor;
        if (isValidSlot(tSlot) && ev.amount > 0) {
          heals.set(tSlot, (heals.get(tSlot) || 0) + ev.amount);
        }
      } else if (ev.type === 'shield') {
        const tSlot = isValidSlot(ev.target) ? ev.target : ev.actor;
        if (isValidSlot(tSlot)) {
          const prevU = ev.prevState?.[tSlot];
          const curU = ev.state?.[tSlot];
          const gain = ev.amount > 0 ? ev.amount : Math.max(0, (curU?.shield || 0) - (prevU?.shield || 0));
          if (gain > 0) shields.set(tSlot, (shields.get(tSlot) || 0) + gain);
        }
      } else if (ev.type === 'status' && isValidSlot(ev.target)) {
        const prevU = ev.prevState?.[ev.target];
        const curU = ev.state?.[ev.target];
        if (curU && prevU) {
          const tName = shortFighterName(ev.target);
          if (curU.poison > prevU.poison) statusNotes.push(`${tName}中毒+${curU.poison - prevU.poison}`);
          else if (curU.armorBreak > prevU.armorBreak) statusNotes.push(`${tName}破甲${curU.armorBreak}`);
          else if (curU.seal > prevU.seal) statusNotes.push(`${tName}封脉`);
          else if (curU.poison < prevU.poison || curU.armorBreak < prevU.armorBreak || curU.seal < prevU.seal) {
            statusNotes.push(`${tName}净化`);
          }
        }
      } else if (ev.type === 'death') {
        const victim = isValidSlot(ev.target) ? ev.target : ev.actor;
        if (isValidSlot(victim) && !deaths.includes(victim)) deaths.push(victim);
      }
    }

    const counters = pendingReactions.filter((r) => r.kind === 'counter');
    const chases = pendingReactions.filter((r) => r.kind === 'chase');

    const clauses = [];

    // 1. Primary hit / action clause
    if (primaryHits.size > 0) {
      const entries = Array.from(primaryHits.entries());
      const actionVerb = isPreempt
        ? '先制击中'
        : skillInfo.name && skillInfo.kind !== 'basic'
          ? `以${skillInfo.name}击中`
          : '击中';
      if (entries.length === 1) {
        const [tSlot, rec] = entries[0];
        const parts = [`${actorName || '侠客'}${actionVerb}${shortFighterName(tSlot)}`];
        if (guards.length > 0 && guards.includes(tSlot)) {
          parts[0] = `${actorName || '侠客'}${isPreempt ? '先制' : skillInfo.name ? '施展' + skillInfo.name : '出招'}，${shortFighterName(tSlot)}代受`;
        }
        if (rec.shieldLost > 0) parts.push(`护盾抵挡${rec.shieldLost}`);
        parts.push(rec.dmg > 0 ? `实扣${rec.dmg}` : '未损气血');
        clauses.push(parts.join('，'));
      } else {
        const tNames = entries.map(([s]) => shortFighterName(s)).join('、');
        const sumShield = entries.reduce((s, [, r]) => s + r.shieldLost, 0);
        const sumDmg = entries.reduce((s, [, r]) => s + r.dmg, 0);
        const parts = [`${actorName || '侠客'}${actionVerb}${tNames}`];
        if (sumShield > 0) parts.push(`护盾抵挡${sumShield}`);
        parts.push(sumDmg > 0 ? `共实扣${sumDmg}` : '未损气血');
        clauses.push(parts.join('，'));
      }
    } else if (poisonHits.size > 0) {
      const entries = Array.from(poisonHits.entries());
      const desc = entries.map(([s, d]) => `${shortFighterName(s)}毒发实扣${d}`).join('、');
      clauses.push(desc);
    } else if (selfHits.size > 0) {
      const entries = Array.from(selfHits.entries());
      const desc = entries.map(([s, d]) => `${shortFighterName(s)}自损气血${d}`).join('、');
      clauses.push(desc);
    }

    // 2. Reaction clauses grouped by actor (Counter / Chase)
    function appendReactionClauses(list, verb) {
      if (list.length === 0) return;
      const byActor = new Map();
      for (let i = 0; i < list.length; i++) {
        const r = list[i];
        const key = r.actor != null ? r.actor : -1;
        const agg = byActor.get(key) || { actor: r.actor, count: 0, dmg: 0, shieldLost: 0 };
        agg.count += 1;
        agg.dmg += r.dmg;
        agg.shieldLost += r.shieldLost;
        byActor.set(key, agg);
      }
      for (const agg of byActor.values()) {
        const rActor = shortFighterName(agg.actor);
        const times = agg.count > 1 ? `${agg.count}次` : '';
        const rParts = [`${rActor}${verb}${times}`];
        if (agg.shieldLost > 0) rParts.push(`破盾${agg.shieldLost}`);
        rParts.push(agg.dmg > 0 ? `实扣${agg.dmg}` : '未损气血');
        clauses.push(rParts.join(''));
      }
    }

    appendReactionClauses(counters, '反击');
    appendReactionClauses(chases, '追击');

    // 3. Heal / Shield / Status if no attack hit or as concise suffix
    if (heals.size > 0 && clauses.length < 2) {
      const entries = Array.from(heals.entries());
      const sumH = entries.reduce((s, [, v]) => s + v, 0);
      const who = entries.length === 1 ? shortFighterName(entries[0][0]) : `${entries.length}人`;
      clauses.push(`${actorName ? actorName + '治疗' : '治疗'}${who}恢复${sumH}`);
    }
    if (shields.size > 0 && clauses.length < 2) {
      const entries = Array.from(shields.entries());
      const sumS = entries.reduce((s, [, v]) => s + v, 0);
      const who = entries.length === 1 ? shortFighterName(entries[0][0]) : `${entries.length}人`;
      clauses.push(`${who}获护盾${sumS}`);
    }
    if (statusNotes.length > 0 && clauses.length < 2) {
      const uniq = Array.from(new Set(statusNotes)).slice(0, 2);
      clauses.push(uniq.join('、'));
    }

    // 4. Deaths
    if (deaths.length > 0) {
      clauses.push(`${deaths.map((s) => shortFighterName(s)).join('、')}倒地`);
    }

    if (clauses.length === 0) {
      return buildConciseEventSummary(primaryEv);
    }
    return clauses.join('；');
  }

  for (let i = 0; i < events.length; i++) {
    if (!events[i].text) {
      events[i].text = formatFallbackText(events[i]);
    }
  }

  // Group events into root-action steps
  const steps = [];
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    const groupKey = ev.type === 'end' ? `end_${ev.round}_${ev.seq}` : `${ev.round}::${ev.root}`;
    const last = steps[steps.length - 1];
    if (last && last.key === groupKey) {
      last.events.push(ev);
    } else {
      steps.push({
        stepIndex: steps.length + 1,
        key: groupKey,
        round: ev.round,
        root: ev.root,
        events: [ev],
      });
    }
  }

  // Build sub-beats and summary metadata for each step
  const eventToStep = new Map();
  let longestChainStep = null;
  let longestChainScore = 0;

  for (let s = 0; s < steps.length; s++) {
    const step = steps[s];
    const evs = step.events;
    for (let j = 0; j < evs.length; j++) {
      eventToStep.set(evs[j].index, step.stepIndex);
    }

    const primaryEv =
      evs.find((e) => e.type === 'attack' || e.type === 'skip' || e.type === 'end') ||
      evs.find((e) => e.actor != null) ||
      evs[0];

    const hasCounter = evs.some((e) => e.type === 'counter');
    const hasChase = evs.some((e) => e.type === 'chase');
    const hasGuard = evs.some((e) => e.type === 'guard');
    const hasDeath = evs.some((e) => e.type === 'death');
    const reactionCount = evs.filter(
      (e) => e.type === 'counter' || e.type === 'chase' || e.type === 'guard'
    ).length;

    if (reactionCount > 0 && (evs.length > longestChainScore || (evs.length === longestChainScore && reactionCount > 0 && !longestChainStep))) {
      longestChainScore = evs.length;
      longestChainStep = {
        stepIndex: step.stepIndex,
        firstEvent: evs[0],
        round: step.round,
        count: evs.length,
        reactions: reactionCount,
      };
    }



    const skillInfo = resolveSkill(primaryEv.skill, primaryEv.actor);
    const actorFighter = isValidSlot(primaryEv.actor) ? fighters[primaryEv.actor] : null;


    const headlineParts = [];
    if (actorFighter) {
      headlineParts.push(actorFighter.displayName);
    } else if (step.round === 0) {
      headlineParts.push('开战布势');
    } else if (primaryEv.type === 'end') {
      headlineParts.push('战局终结');
    } else {
      headlineParts.push('战局演变');
    }
    if (skillInfo.name) {
      headlineParts.push(`「${skillInfo.name}」`);
    }

    const tags = [];
    if (hasGuard) tags.push('代受');
    if (hasCounter) tags.push('反击');
    if (hasChase) tags.push('追击');
    if (hasDeath) tags.push('倒地');

    // Concise formula-free narrative line synthesized from structured event values
    const summaryText = buildConciseStepSummary(step, primaryEv, skillInfo);

    step.primaryEvent = primaryEv;
    step.actor = primaryEv.actor;
    step.skillInfo = skillInfo;
    step.headline = headlineParts.join(' · ');
    step.summaryText = summaryText;
    step.tags = tags;

    step.finalState = evs[evs.length - 1].state;
  }
  // Compute 8-fighter statistics strictly following the contract:
  // Actual HP loss counted ONLY once on 'damage'; healing counted ONLY on 'heal'.
  const stats = new Array(8).fill(null).map((_, slot) => ({
    slot,
    dealt: 0,
    heal: 0,
    taken: 0,
    shieldGained: 0,
    kills: 0,
    counters: 0,
    chases: 0,
    guards: 0,
    diedRound: null,
  }));

  let firstDeath = null;
  let maxHit = null;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.type === 'damage') {
      const dmg = ev.amount;
      if (isValidSlot(ev.target)) {
        stats[ev.target].taken += dmg;
      }
      if (isValidSlot(ev.actor) && (!isValidSlot(ev.target) || !isSameSide(ev.actor, ev.target))) {
        stats[ev.actor].dealt += dmg;
      }
      if (dmg > 0 && (!maxHit || dmg > maxHit.amount)) {
        maxHit = {
          event: ev,
          amount: dmg,
          actor: ev.actor,
          target: ev.target,
          skill: resolveSkill(ev.skill, ev.actor),
          round: ev.round,
        };
      }
    } else if (ev.type === 'heal') {
      const hVal = ev.amount;
      const healer = isValidSlot(ev.actor) ? ev.actor : isValidSlot(ev.target) ? ev.target : null;
      if (healer != null) {
        stats[healer].heal += hVal;
      }
    } else if (ev.type === 'shield') {
      const receiver = isValidSlot(ev.target) ? ev.target : isValidSlot(ev.actor) ? ev.actor : null;
      if (receiver != null) {
        let gain = ev.amount;
        if (gain === 0 && ev.state[receiver] && ev.prevState[receiver]) {
          gain = Math.max(0, ev.state[receiver].shield - ev.prevState[receiver].shield);
        }
        stats[receiver].shieldGained += gain;
      }
    } else if (ev.type === 'counter' && isValidSlot(ev.actor)) {
      stats[ev.actor].counters += 1;
    } else if (ev.type === 'chase' && isValidSlot(ev.actor)) {
      stats[ev.actor].chases += 1;
    } else if (ev.type === 'guard' && isValidSlot(ev.actor)) {
      stats[ev.actor].guards += 1;
    } else if (ev.type === 'death') {
      const victim = isValidSlot(ev.target) ? ev.target : isValidSlot(ev.actor) ? ev.actor : null;
      if (victim != null) {
        if (stats[victim].diedRound == null) {
          stats[victim].diedRound = ev.round;
        }
        if (!firstDeath) {
          firstDeath = {
            event: ev,
            victim,
            round: ev.round,
          };
        }
      }
      if (isValidSlot(ev.actor) && victim != null && !isSameSide(ev.actor, victim)) {
        stats[ev.actor].kills += 1;
      }
    }
  }

  // Round list for filters
  const roundsPresent = Array.from(new Set(events.map((e) => e.round))).sort((a, b) => a - b);

  // Survival & HP ratio summary for end screen
  const leftUnits = [0, 1, 2, 3].map((i) => finalState[i]).filter(Boolean);
  const rightUnits = [4, 5, 6, 7].map((i) => finalState[i]).filter(Boolean);
  const leftAlive = leftUnits.filter((u) => u.hp > 0).length;
  const rightAlive = rightUnits.filter((u) => u.hp > 0).length;
  const leftHpSum = leftUnits.reduce((s, u) => s + u.hp, 0);
  const leftMaxSum = leftUnits.reduce((s, u) => s + u.maxHp, 0) || 1;
  const rightHpSum = rightUnits.reduce((s, u) => s + u.hp, 0);
  const rightMaxSum = rightUnits.reduce((s, u) => s + u.maxHp, 0) || 1;

  const winner = result?.winner === 'left' || result?.winner === 'right' || result?.winner === 'draw'
    ? result.winner
    : leftAlive > 0 && rightAlive === 0
      ? 'left'
      : rightAlive > 0 && leftAlive === 0
        ? 'right'
        : 'draw';

  const totalRounds = typeof result?.rounds === 'number'
    ? result.rounds
    : roundsPresent.length > 0
      ? roundsPresent[roundsPresent.length - 1]
      : 0;

  return {
    heroMap,
    bookMap,
    fighters,
    initialState,
    finalState,
    events,
    steps,
    eventToStep,
    stats,
    firstDeath,
    maxHit,
    longestChainStep,
    roundsPresent,
    winner,
    totalRounds,
    leftAlive,
    leftTotal: leftUnits.length,
    rightAlive,
    rightTotal: rightUnits.length,
    leftRatio: Math.round((leftHpSum / leftMaxSum) * 100),
    rightRatio: Math.round((rightHpSum / rightMaxSum) * 100),
    resolveSkill,
    buildConciseEventSummary,
  };
}

const STYLE_CSS = `
.gyr-root,
.gyr-root *,
.gyr-root *::before,
.gyr-root *::after {
  box-sizing: border-box;
}

.gyr-root {
  --gyr-ink: #123832;
  --gyr-ink-deep: #0b2420;
  --gyr-pine: #20584c;
  --gyr-paper: #faf5e7;
  --gyr-paper-mid: #f2ead5;
  --gyr-paper-warm: #e8dec5;
  --gyr-cinnabar: #9c3825;
  --gyr-cinnabar-bright: #c1442c;
  --gyr-gold: #c5a062;
  --gyr-gold-bright: #e6c782;
  --gyr-heal: #237857;
  --gyr-poison: #5f3c7c;
  --gyr-seal: #3c4b75;
  --gyr-serif: "Songti SC", "SimSun", "STSong", "Noto Serif SC", "Source Han Serif SC", Georgia, serif;
  --gyr-sans: "PingFang SC", "Microsoft YaHei", "Hiragino Sans GB", "Noto Sans SC", system-ui, sans-serif;

  position: relative;
  width: 100%;
  min-height: 100vh;
  min-height: 100dvh;
  color: var(--gyr-ink);
  font-family: var(--gyr-sans);
  font-size: 14px;
  line-height: 1.45;
  background-color: var(--gyr-paper);
  display: flex;
  flex-direction: column;
  overflow-x: hidden;
  user-select: none;
}

/* Header bar */
.gyr-root .gyr-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 16px;
  background: linear-gradient(180deg, #123832 0%, #17443c 100%);
  color: var(--gyr-paper);
  border-bottom: 1px solid var(--gyr-gold);
  box-shadow: 0 2px 10px rgba(18, 56, 50, 0.28);
  flex-shrink: 0;
  z-index: 6;
}

.gyr-root .gyr-brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.gyr-root .gyr-title-seal {
  font-family: var(--gyr-serif);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: var(--gyr-paper);
  white-space: nowrap;
}

.gyr-root .gyr-round-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border: 1px solid rgba(197, 160, 98, 0.7);
  border-radius: 2px;
  background: rgba(11, 36, 32, 0.55);
  color: var(--gyr-gold-bright);
  font-family: var(--gyr-serif);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.08em;
  white-space: nowrap;
}

.gyr-root .gyr-step-counter {
  font-size: 12px;
  color: rgba(250, 245, 231, 0.82);
  white-space: nowrap;
}

.gyr-root .gyr-header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

/* Buttons */
.gyr-root .gyr-btn {
  appearance: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid rgba(197, 160, 98, 0.72);
  border-radius: 3px;
  background: var(--gyr-paper);
  color: var(--gyr-ink);
  font-family: var(--gyr-sans);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: background-color 140ms ease, border-color 140ms ease, color 140ms ease, transform 90ms ease;
  white-space: nowrap;
}

.gyr-root .gyr-btn:hover:not(:disabled) {
  background: var(--gyr-paper-mid);
  border-color: var(--gyr-ink);
}

.gyr-root .gyr-btn:active:not(:disabled) {
  transform: translateY(1px);
}

.gyr-root .gyr-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.gyr-root .gyr-btn-dark {
  background: rgba(250, 245, 231, 0.1);
  color: var(--gyr-paper);
  border-color: rgba(197, 160, 98, 0.65);
}

.gyr-root .gyr-btn-dark:hover:not(:disabled) {
  background: rgba(197, 160, 98, 0.24);
  border-color: var(--gyr-gold-bright);
  color: #fff;
}

.gyr-root .gyr-btn-primary {
  background: var(--gyr-pine);
  color: var(--gyr-paper);
  border-color: var(--gyr-gold);
}

.gyr-root .gyr-btn-primary:hover:not(:disabled) {
  background: #276a5c;
  border-color: var(--gyr-gold-bright);
}

.gyr-root .gyr-btn-accent {
  background: var(--gyr-cinnabar);
  color: var(--gyr-paper);
  border-color: var(--gyr-gold);
}

.gyr-root .gyr-btn-accent:hover:not(:disabled) {
  background: #b0402b;
  border-color: var(--gyr-gold-bright);
}

.gyr-root .gyr-btn-gold {
  background: linear-gradient(180deg, #d4b072 0%, #b78d4a 100%);
  color: var(--gyr-ink-deep);
  border-color: #8f6b30;
}

.gyr-root .gyr-btn-gold:hover:not(:disabled) {
  background: linear-gradient(180deg, #dfc088 0%, #c49b56 100%);
}

/* Main Stage with arenaScene */
.gyr-root .gyr-stage {
  position: relative;
  flex: 1 1 auto;
  min-height: 520px;
  display: grid;
  grid-template-columns: minmax(270px, 340px) minmax(180px, 1fr) minmax(270px, 340px);
  align-items: center;
  gap: 12px;
  padding: 16px 22px 18px;
  background-color: #ebe3cf;
  overflow-x: hidden;
  overflow-y: visible;
}

.gyr-root .gyr-stage::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 50% 48%, rgba(250, 245, 231, 0.04) 22%, rgba(18, 56, 50, 0.22) 100%),
    linear-gradient(180deg, rgba(18, 56, 50, 0.14) 0%, transparent 18%, transparent 82%, rgba(18, 56, 50, 0.18) 100%);
  z-index: 0;
}

/* Team Columns */
.gyr-root .gyr-team-col {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.gyr-root .gyr-team-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 10px;
  border-radius: 2px;
  font-family: var(--gyr-serif);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.12em;
  background: rgba(250, 245, 231, 0.86);
  border: 1px solid rgba(197, 160, 98, 0.65);
  box-shadow: 0 1px 4px rgba(18, 56, 50, 0.12);
}

.gyr-root .gyr-team-col.is-left .gyr-team-banner {
  color: var(--gyr-pine);
  border-left: 3px solid var(--gyr-pine);
}

.gyr-root .gyr-team-col.is-right .gyr-team-banner {
  color: var(--gyr-cinnabar);
  border-right: 3px solid var(--gyr-cinnabar);
  flex-direction: row-reverse;
}

/* Staggered martial echelon on desktop */
.gyr-root .gyr-team-col.is-left .gyr-fighter-wrap[data-pos="0"] { transform: translateX(18px); }
.gyr-root .gyr-team-col.is-left .gyr-fighter-wrap[data-pos="1"] { transform: translateX(10px); }
.gyr-root .gyr-team-col.is-left .gyr-fighter-wrap[data-pos="2"] { transform: translateX(3px); }
.gyr-root .gyr-team-col.is-left .gyr-fighter-wrap[data-pos="3"] { transform: translateX(0px); }

.gyr-root .gyr-team-col.is-right .gyr-fighter-wrap[data-pos="0"] { transform: translateX(-18px); }
.gyr-root .gyr-team-col.is-right .gyr-fighter-wrap[data-pos="1"] { transform: translateX(-10px); }
.gyr-root .gyr-team-col.is-right .gyr-fighter-wrap[data-pos="2"] { transform: translateX(-3px); }
.gyr-root .gyr-team-col.is-right .gyr-fighter-wrap[data-pos="3"] { transform: translateX(0px); }

.gyr-root .gyr-fighter-wrap {
  position: relative;
  transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

/* Fighter Card */
.gyr-root .gyr-fighter {
  position: relative;
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 8px 10px;
  border-radius: 3px;
  background: rgba(250, 245, 231, 0.92);
  border: 1px solid rgba(18, 56, 50, 0.28);
  box-shadow: 0 3px 12px rgba(18, 56, 50, 0.16), inset 0 0 0 1px rgba(197, 160, 98, 0.25);
  cursor: pointer;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease, border-color 180ms ease, filter 280ms ease, opacity 280ms ease;
}

.gyr-root .gyr-fighter:hover {
  border-color: var(--gyr-gold);
  box-shadow: 0 4px 16px rgba(18, 56, 50, 0.24), inset 0 0 0 1px rgba(197, 160, 98, 0.6);
}

.gyr-root .gyr-fighter.is-left {
  border-left: 3px solid var(--gyr-pine);
}

.gyr-root .gyr-fighter.is-right {
  flex-direction: row-reverse;
  border-right: 3px solid var(--gyr-cinnabar);
}

.gyr-root .gyr-fighter.is-empty {
  min-height: 86px;
  justify-content: center;
  background: rgba(250, 245, 231, 0.32);
  border: 1px dashed rgba(18, 56, 50, 0.2);
  box-shadow: none;
  color: rgba(18, 56, 50, 0.45);
  font-family: var(--gyr-serif);
  cursor: default;
}

/* Portrait Box (Large, prominent) */
.gyr-root .gyr-portrait-frame {
  position: relative;
  width: 72px;
  height: 72px;
  flex-shrink: 0;
  border-radius: 3px;
  border: 1px solid var(--gyr-gold);
  background-color: var(--gyr-paper-warm);
  box-shadow: inset 0 0 0 1px rgba(18, 56, 50, 0.2);
  overflow: hidden;
}

.gyr-root .gyr-portrait-frame .portrait {
  display: block;
  width: 100%;
  height: 100%;
}

.gyr-root .gyr-slot-badge {
  position: absolute;
  bottom: 1px;
  left: 1px;
  padding: 0 4px;
  border-radius: 2px;
  font-family: var(--gyr-serif);
  font-size: 9px;
  font-weight: 700;
  line-height: 14px;
  color: var(--gyr-paper);
  background: rgba(18, 56, 50, 0.84);
  border: 1px solid rgba(197, 160, 98, 0.6);
  pointer-events: none;
}

.gyr-root .gyr-fighter.is-right .gyr-slot-badge {
  left: auto;
  right: 1px;
  background: rgba(156, 56, 37, 0.88);
}

/* Fighter Body Info */
.gyr-root .gyr-f-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.gyr-root .gyr-f-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}

.gyr-root .gyr-fighter.is-right .gyr-f-top {
  flex-direction: row-reverse;
}

.gyr-root .gyr-f-name-group {
  display: flex;
  align-items: baseline;
  gap: 5px;
  min-width: 0;
}

.gyr-root .gyr-fighter.is-right .gyr-f-name-group {
  flex-direction: row-reverse;
}

.gyr-root .gyr-f-name {
  font-family: var(--gyr-serif);
  font-size: 16px;
  font-weight: 700;
  color: var(--gyr-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gyr-root .gyr-f-role {
  font-size: 11px;
  color: rgba(18, 56, 50, 0.68);
  white-space: nowrap;
}

.gyr-root .gyr-f-spd {
  font-size: 11px;
  font-weight: 600;
  color: var(--gyr-pine);
  background: rgba(32, 88, 76, 0.1);
  border: 1px solid rgba(32, 88, 76, 0.22);
  border-radius: 2px;
  padding: 0 5px;
  line-height: 18px;
  white-space: nowrap;
}

/* HP + Shield Bar */
.gyr-root .gyr-bar-block {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.gyr-root .gyr-hp-track {
  position: relative;
  height: 15px;
  border-radius: 2px;
  background: rgba(18, 56, 50, 0.14);
  border: 1px solid rgba(18, 56, 50, 0.24);
  overflow: hidden;
}

.gyr-root .gyr-hp-ghost {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  background: rgba(197, 160, 98, 0.72);
  transition: width 460ms ease 140ms;
}

.gyr-root .gyr-hp-fill {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  background: linear-gradient(90deg, #1b5246 0%, #2c7866 100%);
  transition: width 240ms ease;
}

.gyr-root .gyr-fighter.is-right .gyr-hp-fill {
  background: linear-gradient(90deg, #8c2f1e 0%, #b8422d 100%);
}

.gyr-root .gyr-fighter.is-low-hp .gyr-hp-fill {
  background: linear-gradient(90deg, #9c3825 0%, #d45238 100%);
}

.gyr-root .gyr-shield-bar {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  background: repeating-linear-gradient(
    -45deg,
    rgba(230, 199, 130, 0.88),
    rgba(230, 199, 130, 0.88) 4px,
    rgba(197, 160, 98, 0.92) 4px,
    rgba(197, 160, 98, 0.92) 8px
  );
  border-left: 1px solid #fff4d2;
  transition: width 240ms ease;
  pointer-events: none;
}

.gyr-root .gyr-hp-text {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 5px;
  height: 100%;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  color: #fff;
  text-shadow: 0 1px 2px rgba(11, 36, 32, 0.85);
}

/* Status Tags Row */
.gyr-root .gyr-status-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-height: 18px;
}

.gyr-root .gyr-status-row:empty {
  display: none;
}

.gyr-root .gyr-fighter.is-right .gyr-status-row {
  justify-content: flex-end;
}

.gyr-root .gyr-tag {
  display: inline-flex;
  align-items: center;
  padding: 0 5px;
  height: 18px;
  border-radius: 2px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.02em;
  border: 1px solid transparent;
}

.gyr-root .gyr-tag-shield {
  background: rgba(197, 160, 98, 0.22);
  border-color: rgba(168, 125, 40, 0.65);
  color: #785415;
}

.gyr-root .gyr-tag-poison {
  background: rgba(95, 60, 124, 0.16);
  border-color: rgba(95, 60, 124, 0.55);
  color: #4f2c6b;
}

.gyr-root .gyr-tag-armor {
  background: rgba(156, 56, 37, 0.15);
  border-color: rgba(156, 56, 37, 0.55);
  color: #8c2c1b;
}

.gyr-root .gyr-tag-seal {
  background: rgba(60, 75, 117, 0.15);
  border-color: rgba(60, 75, 117, 0.55);
  color: #2f3b61;
}

.gyr-root .gyr-tag-calm {
  font-size: 11px;
  color: rgba(18, 56, 50, 0.42);
}

/* Fighter Combat Animation States */
.gyr-root .gyr-fighter.is-acting {
  border-color: var(--gyr-gold-bright);
  box-shadow: 0 0 0 2px rgba(230, 199, 130, 0.85), 0 8px 24px rgba(18, 56, 50, 0.34);
  z-index: 6;
}

.gyr-root .gyr-fighter.is-acting.is-left {
  transform: translateX(30px) scale(1.03);
}

.gyr-root .gyr-fighter.is-acting.is-right {
  transform: translateX(-30px) scale(1.03);
}

.gyr-root .gyr-fighter.is-guarding {
  border-color: var(--gyr-gold-bright);
  box-shadow: 0 0 0 2px rgba(230, 199, 130, 0.95), 0 0 18px rgba(197, 160, 98, 0.72);
  z-index: 5;
}

.gyr-root .gyr-fighter.is-guarding.is-left {
  transform: translateX(18px);
}

.gyr-root .gyr-fighter.is-guarding.is-right {
  transform: translateX(-18px);
}

.gyr-root .gyr-fighter.is-hit {
  animation: gyr-hit-shake 360ms ease;
  border-color: var(--gyr-cinnabar-bright);
  box-shadow: 0 0 0 2px rgba(193, 68, 44, 0.65), 0 4px 16px rgba(156, 56, 37, 0.35);
}

.gyr-root .gyr-fighter.is-healed {
  border-color: var(--gyr-heal);
  box-shadow: 0 0 0 2px rgba(35, 120, 87, 0.55), 0 0 18px rgba(35, 120, 87, 0.36);
}

.gyr-root .gyr-fighter.is-shielded {
  border-color: var(--gyr-gold);
  box-shadow: 0 0 0 2px rgba(197, 160, 98, 0.7), 0 0 16px rgba(197, 160, 98, 0.45);
}

.gyr-root .gyr-fighter.is-poisoned {
  border-color: var(--gyr-poison);
  box-shadow: 0 0 0 2px rgba(95, 60, 124, 0.6), 0 0 16px rgba(95, 60, 124, 0.35);
  animation: gyr-hit-shake 320ms ease;
}

.gyr-root .gyr-fighter.is-dead {
  filter: grayscale(0.95) brightness(0.76);
  opacity: 0.74;
  border-color: rgba(18, 56, 50, 0.3);
}

.gyr-root .gyr-dead-stamp {
  display: none;
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%) rotate(-12deg);
  padding: 2px 10px;
  border: 2px solid var(--gyr-cinnabar);
  border-radius: 2px;
  background: rgba(250, 245, 231, 0.9);
  color: var(--gyr-cinnabar);
  font-family: var(--gyr-serif);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.2em;
  pointer-events: none;
  z-index: 4;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.gyr-root .gyr-fighter.is-dead .gyr-dead-stamp {
  display: block;
}

/* Center Scenic Arena Space + VFX */
.gyr-root .gyr-center-vista {
  position: relative;
  z-index: 2;
  height: 100%;
  min-height: 360px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 6px 4px;
  pointer-events: none;
}

.gyr-root .gyr-clash-ribbon {
  pointer-events: auto;
  max-width: 440px;
  width: 100%;
  padding: 8px 14px;
  border-radius: 3px;
  background: rgba(250, 245, 231, 0.88);
  border: 1px solid rgba(197, 160, 98, 0.8);
  box-shadow: 0 4px 18px rgba(18, 56, 50, 0.16), inset 0 0 0 2px rgba(18, 56, 50, 0.06);
  text-align: center;
  transition: opacity 220ms ease, transform 220ms ease;
}

.gyr-root .gyr-clash-head {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.gyr-root .gyr-clash-book {
  width: 24px;
  height: 24px;
  border-radius: 2px;
  border: 1px solid var(--gyr-gold);
  background-color: var(--gyr-paper-warm);
  overflow: hidden;
  flex-shrink: 0;
}

.gyr-root .gyr-clash-book .bookIcon {
  display: block;
  width: 100%;
  height: 100%;
}

.gyr-root .gyr-clash-title {
  font-family: var(--gyr-serif);
  font-size: 16px;
  font-weight: 700;
  color: var(--gyr-ink);
  letter-spacing: 0.06em;
}

.gyr-root .gyr-clash-tags {
  display: inline-flex;
  gap: 4px;
}

.gyr-root .gyr-clash-badge {
  padding: 1px 6px;
  border-radius: 2px;
  font-size: 11px;
  font-weight: 700;
  color: var(--gyr-paper);
  background: var(--gyr-cinnabar);
}

.gyr-root .gyr-clash-badge.is-guard { background: #a87d28; }
.gyr-root .gyr-clash-badge.is-chase { background: var(--gyr-pine); }

.gyr-root .gyr-clash-sub {
  margin-top: 4px;
  font-size: 12px;
  color: rgba(18, 56, 50, 0.86);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Bottom Control Dock */
.gyr-root .gyr-dock {
  flex-shrink: 0;
  background: linear-gradient(180deg, var(--gyr-paper) 0%, var(--gyr-paper-mid) 100%);
  border-top: 1px solid var(--gyr-gold);
  padding: 8px 16px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 6;
}

.gyr-root .gyr-progress-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.gyr-root .gyr-timeline {
  position: relative;
  flex: 1 1 auto;
  height: 10px;
  border-radius: 2px;
  background: rgba(18, 56, 50, 0.14);
  border: 1px solid rgba(18, 56, 50, 0.22);
  cursor: pointer;
  overflow: hidden;
}

.gyr-root .gyr-timeline-fill {
  height: 100%;
  width: 0%;
  background: linear-gradient(90deg, var(--gyr-pine) 0%, var(--gyr-gold) 100%);
  transition: width 180ms ease;
}

.gyr-root .gyr-frame-note {
  font-size: 12px;
  color: rgba(18, 56, 50, 0.78);
  white-space: nowrap;
}

.gyr-root .gyr-controls-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.gyr-root .gyr-ctrl-group {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.gyr-root .gyr-speed-seg {
  display: inline-flex;
  border: 1px solid rgba(18, 56, 50, 0.35);
  border-radius: 3px;
  overflow: hidden;
}

.gyr-root .gyr-speed-btn {
  appearance: none;
  min-height: 36px;
  padding: 0 11px;
  border: none;
  border-right: 1px solid rgba(18, 56, 50, 0.22);
  background: var(--gyr-paper);
  color: var(--gyr-ink);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.gyr-root .gyr-speed-btn:last-child {
  border-right: none;
}

.gyr-root .gyr-speed-btn.is-active {
  background: var(--gyr-ink);
  color: var(--gyr-gold-bright);
}

/* Modal Backdrop & Dialog */
.gyr-root .gyr-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(11, 36, 32, 0.62);
  backdrop-filter: blur(2px);
  display: none;
  align-items: center;
  justify-content: center;
  padding: 18px;
  z-index: 60;
}

.gyr-root .gyr-modal-backdrop.is-open {
  display: flex;
}

.gyr-root .gyr-modal {
  position: relative;
  width: min(980px, 100%);
  max-height: min(88vh, 760px);
  display: flex;
  flex-direction: column;
  background: var(--gyr-paper);
  color: var(--gyr-ink);
  border: 1px solid var(--gyr-gold);
  border-radius: 3px;
  box-shadow: 0 16px 48px rgba(11, 36, 32, 0.45), inset 0 0 0 3px rgba(18, 56, 50, 0.08);
  overflow: hidden;
  user-select: text;
}

.gyr-root .gyr-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  background: var(--gyr-ink);
  color: var(--gyr-paper);
  border-bottom: 1px solid var(--gyr-gold);
  flex-shrink: 0;
}

.gyr-root .gyr-modal-title {
  font-family: var(--gyr-serif);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.12em;
}

.gyr-root .gyr-modal-body {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 16px 18px;
}

.gyr-root .gyr-modal-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 10px 18px;
  background: var(--gyr-paper-mid);
  border-top: 1px solid rgba(197, 160, 98, 0.55);
  flex-shrink: 0;
  flex-wrap: wrap;
}

/* Full Log Modal Specifics */
.gyr-root .gyr-summary-cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 12px;
}

.gyr-root .gyr-summary-card {
  padding: 8px 11px;
  background: var(--gyr-paper-mid);
  border: 1px solid rgba(197, 160, 98, 0.65);
  border-radius: 2px;
  cursor: pointer;
  text-align: left;
  transition: border-color 140ms ease, background-color 140ms ease;
}

.gyr-root .gyr-summary-card:hover {
  border-color: var(--gyr-ink);
  background: var(--gyr-paper-warm);
}

.gyr-root .gyr-summary-label {
  font-size: 11px;
  color: rgba(18, 56, 50, 0.68);
  margin-bottom: 2px;
}

.gyr-root .gyr-summary-val {
  font-family: var(--gyr-serif);
  font-size: 13px;
  font-weight: 700;
  color: var(--gyr-ink);
}

.gyr-root .gyr-log-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: rgba(18, 56, 50, 0.05);
  border: 1px solid rgba(18, 56, 50, 0.14);
  border-radius: 2px;
  margin-bottom: 12px;
}

.gyr-root .gyr-select,
.gyr-root .gyr-input {
  min-height: 34px;
  padding: 4px 10px;
  border: 1px solid rgba(18, 56, 50, 0.32);
  border-radius: 2px;
  background: var(--gyr-paper);
  color: var(--gyr-ink);
  font-family: var(--gyr-sans);
  font-size: 13px;
}

.gyr-root .gyr-input {
  flex: 1 1 180px;
  min-width: 150px;
}

.gyr-root .gyr-chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 12px;
}

.gyr-root .gyr-chip {
  appearance: none;
  padding: 4px 10px;
  border-radius: 2px;
  border: 1px solid rgba(18, 56, 50, 0.28);
  background: var(--gyr-paper);
  color: var(--gyr-ink);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.gyr-root .gyr-chip.is-active {
  background: var(--gyr-pine);
  color: var(--gyr-paper);
  border-color: var(--gyr-gold);
}

.gyr-root .gyr-log-round-head {
  position: sticky;
  top: -1px;
  z-index: 2;
  padding: 5px 10px;
  margin: 10px 0 6px;
  background: var(--gyr-paper-warm);
  border-left: 3px solid var(--gyr-ink);
  border-bottom: 1px solid rgba(197, 160, 98, 0.65);
  font-family: var(--gyr-serif);
  font-size: 14px;
  font-weight: 700;
  color: var(--gyr-ink);
}

.gyr-root .gyr-log-root-block {
  margin-bottom: 8px;
  border: 1px solid rgba(18, 56, 50, 0.15);
  border-radius: 2px;
  background: rgba(255, 253, 247, 0.72);
}

.gyr-root .gyr-log-row {
  display: grid;
  grid-template-columns: 48px 54px 1fr auto;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-bottom: 1px dashed rgba(18, 56, 50, 0.12);
  cursor: pointer;
  transition: background-color 120ms ease;
}

.gyr-root .gyr-log-row:last-child {
  border-bottom: none;
}

.gyr-root .gyr-log-row:hover {
  background: rgba(197, 160, 98, 0.18);
}

.gyr-root .gyr-log-row.is-current {
  background: rgba(32, 88, 76, 0.14);
  box-shadow: inset 3px 0 0 var(--gyr-pine);
}

.gyr-root .gyr-log-seq {
  font-family: monospace;
  font-size: 12px;
  color: rgba(18, 56, 50, 0.6);
}

.gyr-root .gyr-log-type {
  display: inline-block;
  text-align: center;
  padding: 2px 5px;
  border-radius: 2px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(18, 56, 50, 0.1);
  color: var(--gyr-ink);
}

.gyr-root .gyr-log-type.is-damage { background: rgba(156, 56, 37, 0.16); color: var(--gyr-cinnabar); }
.gyr-root .gyr-log-type.is-heal { background: rgba(35, 120, 87, 0.16); color: var(--gyr-heal); }
.gyr-root .gyr-log-type.is-shield { background: rgba(197, 160, 98, 0.24); color: #7a5514; }
.gyr-root .gyr-log-type.is-counter { background: rgba(156, 56, 37, 0.88); color: var(--gyr-paper); }
.gyr-root .gyr-log-type.is-chase { background: rgba(32, 88, 76, 0.88); color: var(--gyr-paper); }
.gyr-root .gyr-log-type.is-guard { background: rgba(168, 125, 40, 0.9); color: #fff; }
.gyr-root .gyr-log-type.is-death { background: var(--gyr-ink); color: var(--gyr-gold-bright); }
.gyr-root .gyr-log-type.is-status { background: rgba(95, 60, 124, 0.16); color: var(--gyr-poison); }

.gyr-root .gyr-log-main {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.gyr-root .gyr-log-text {
  font-size: 13px;
  color: var(--gyr-ink);
  word-break: break-word;
}

.gyr-root .gyr-log-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: rgba(18, 56, 50, 0.65);
}

.gyr-root .gyr-mini-book {
  display: inline-block;
  width: 16px;
  height: 16px;
  vertical-align: -3px;
  border-radius: 2px;
  border: 1px solid rgba(197, 160, 98, 0.7);
  overflow: hidden;
  background-color: var(--gyr-paper-warm);
}

.gyr-root .gyr-mini-book .bookIcon {
  display: block;
  width: 100%;
  height: 100%;
}

.gyr-root .gyr-log-jump {
  font-size: 12px;
  font-weight: 600;
  color: var(--gyr-pine);
  padding: 2px 8px;
  border: 1px solid rgba(32, 88, 76, 0.35);
  border-radius: 2px;
  white-space: nowrap;
}

/* Settlement Modal */
.gyr-root .gyr-result-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  margin-bottom: 14px;
  border: 1px solid var(--gyr-gold);
  border-radius: 3px;
  background: linear-gradient(135deg, rgba(18, 56, 50, 0.08) 0%, rgba(197, 160, 98, 0.15) 100%);
}

.gyr-root .gyr-result-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.gyr-root .gyr-result-chop {
  width: 56px;
  height: 56px;
  border-radius: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--gyr-serif);
  font-size: 30px;
  font-weight: 700;
  flex-shrink: 0;
  border: 2px solid var(--gyr-gold);
}

.gyr-root .gyr-result-chop.is-win {
  background: var(--gyr-pine);
  color: var(--gyr-gold-bright);
}

.gyr-root .gyr-result-chop.is-lose {
  background: var(--gyr-cinnabar);
  color: var(--gyr-paper);
}

.gyr-root .gyr-result-chop.is-draw {
  background: var(--gyr-ink);
  color: var(--gyr-paper);
}

.gyr-root .gyr-result-heading {
  font-family: var(--gyr-serif);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.1em;
}

.gyr-root .gyr-result-sub {
  margin-top: 3px;
  font-size: 13px;
  color: rgba(18, 56, 50, 0.8);
}

.gyr-root .gyr-stats-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.gyr-root .gyr-stats-side {
  border: 1px solid rgba(18, 56, 50, 0.22);
  border-radius: 3px;
  background: rgba(255, 253, 247, 0.78);
  overflow: hidden;
}

.gyr-root .gyr-stats-side-head {
  padding: 7px 12px;
  font-family: var(--gyr-serif);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: var(--gyr-paper);
  background: var(--gyr-pine);
}

.gyr-root .gyr-stats-side.is-right .gyr-stats-side-head {
  background: var(--gyr-cinnabar);
}

.gyr-root .gyr-stat-row {
  display: grid;
  grid-template-columns: 48px 1fr;
  gap: 10px;
  padding: 9px 10px;
  border-bottom: 1px solid rgba(18, 56, 50, 0.12);
  align-items: center;
}

.gyr-root .gyr-stat-row:last-child {
  border-bottom: none;
}

.gyr-root .gyr-stat-avatar {
  position: relative;
  width: 48px;
  height: 48px;
  border-radius: 2px;
  border: 1px solid var(--gyr-gold);
  background-color: var(--gyr-paper-warm);
  overflow: hidden;
}

.gyr-root .gyr-stat-avatar .portrait {
  display: block;
  width: 100%;
  height: 100%;
}

.gyr-root .gyr-stat-avatar.is-dead {
  filter: grayscale(0.95) brightness(0.75);
}

.gyr-root .gyr-stat-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 5px;
}

.gyr-root .gyr-stat-name {
  font-family: var(--gyr-serif);
  font-size: 14px;
  font-weight: 700;
}

.gyr-root .gyr-stat-hp {
  font-size: 11px;
  color: rgba(18, 56, 50, 0.72);
}

.gyr-root .gyr-stat-bars {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}

.gyr-root .gyr-metric {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.gyr-root .gyr-metric-top {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
}

.gyr-root .gyr-metric-track {
  height: 5px;
  border-radius: 1px;
  background: rgba(18, 56, 50, 0.12);
  overflow: hidden;
}

.gyr-root .gyr-metric-fill {
  height: 100%;
}

.gyr-root .gyr-metric-fill.is-dmg { background: var(--gyr-cinnabar); }
.gyr-root .gyr-metric-fill.is-heal { background: var(--gyr-heal); }
.gyr-root .gyr-metric-fill.is-taken { background: var(--gyr-gold); }

/* Fighter Inspector Modal */
.gyr-root .gyr-inspect-modal {
  width: min(520px, 100%);
}

.gyr-root .gyr-inspect-top {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 14px;
}

.gyr-root .gyr-inspect-avatar {
  width: 78px;
  height: 78px;
  border-radius: 3px;
  border: 1px solid var(--gyr-gold);
  background-color: var(--gyr-paper-warm);
  flex-shrink: 0;
  overflow: hidden;
}

.gyr-root .gyr-inspect-avatar .portrait {
  display: block;
  width: 100%;
  height: 100%;
}

.gyr-root .gyr-inspect-books {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.gyr-root .gyr-book-card {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 9px;
  border: 1px solid rgba(197, 160, 98, 0.55);
  border-radius: 2px;
  background: var(--gyr-paper-mid);
}

.gyr-root .gyr-book-frame {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 2px;
  border: 1px solid var(--gyr-gold);
  background-color: var(--gyr-paper-warm);
  overflow: hidden;
}

.gyr-root .gyr-book-frame .bookIcon {
  display: block;
  width: 100%;
  height: 100%;
}

/* Keyframes */
@keyframes gyr-hit-shake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-8px); }
  45% { transform: translateX(8px); }
  70% { transform: translateX(-5px); }
  88% { transform: translateX(3px); }
}

/* Responsive: Medium Desktop / Tablet */
@media (max-width: 1080px) {
  .gyr-root .gyr-stage {
    grid-template-columns: minmax(230px, 1fr) minmax(130px, 0.72fr) minmax(230px, 1fr);
    padding: 14px 12px 16px;
  }
  .gyr-root .gyr-team-col.is-left .gyr-fighter-wrap[data-pos],
  .gyr-root .gyr-team-col.is-right .gyr-fighter-wrap[data-pos] {
    transform: none;
  }
  .gyr-root .gyr-portrait-frame {
    width: 60px;
    height: 60px;
  }
}

/* Responsive: Narrow / Mobile */
@media (max-width: 780px) {
  .gyr-root {
    min-height: 100vh;
    min-height: 100dvh;
  }
  .gyr-root .gyr-header {
    padding: 6px 8px;
    gap: 6px;
    flex-wrap: wrap;
  }
  .gyr-root .gyr-title-seal {
    font-size: 15px;
  }
  .gyr-root .gyr-round-pill {
    font-size: 12px;
    padding: 2px 7px;
  }
  .gyr-root .gyr-stage {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    align-items: start;
    min-height: 0;
    padding: 8px 6px 10px;
    gap: 6px;
  }
  .gyr-root .gyr-center-vista {
    grid-column: 1 / -1;
    grid-row: 1;
    min-height: 62px;
    height: auto;
    padding: 0;
  }
  .gyr-root .gyr-clash-ribbon {
    padding: 6px 10px;
  }
  .gyr-root .gyr-clash-title {
    font-size: 13px;
  }
  .gyr-root .gyr-clash-sub {
    font-size: 11px;
    margin-top: 2px;
  }
  .gyr-root .gyr-team-col {
    gap: 6px;
  }
  .gyr-root .gyr-team-banner {
    padding: 3px 6px;
    font-size: 11px;
  }
  .gyr-root .gyr-team-col.is-left {
    grid-column: 1;
    grid-row: 2;
  }
  .gyr-root .gyr-team-col.is-right {
    grid-column: 2;
    grid-row: 2;
  }
  .gyr-root .gyr-fighter {
    padding: 5px;
    gap: 5px;
  }
  .gyr-root .gyr-portrait-frame {
    width: 44px;
    height: 44px;
  }
  .gyr-root .gyr-slot-badge {
    font-size: 8px;
    line-height: 12px;
    padding: 0 2px;
  }
  .gyr-root .gyr-f-body {
    gap: 3px;
  }
  .gyr-root .gyr-f-name {
    font-size: 12px;
  }
  .gyr-root .gyr-f-role,
  .gyr-root .gyr-f-spd,
  .gyr-root .gyr-tag-calm {
    display: none;
  }
  .gyr-root .gyr-hp-track {
    height: 14px;
  }
  .gyr-root .gyr-hp-text {
    font-size: 10px;
    padding: 0 3px;
  }
  .gyr-root .gyr-status-row {
    min-height: 0;
    gap: 3px;
  }
  .gyr-root .gyr-tag {
    height: 15px;
    font-size: 10px;
    padding: 0 3px;
  }
  .gyr-root .gyr-dead-stamp {
    left: auto;
    right: 6px;
    top: 50%;
    transform: translateY(-50%) rotate(-10deg);
    font-size: 12px;
    padding: 1px 6px;
  }
  .gyr-root .gyr-fighter.is-right .gyr-dead-stamp {
    left: 6px;
    right: auto;
  }
  .gyr-root .gyr-fighter.is-acting.is-left {
    transform: translateX(6px) scale(1.02);
  }
  .gyr-root .gyr-fighter.is-acting.is-right {
    transform: translateX(-6px) scale(1.02);
  }
  .gyr-root .gyr-summary-cards {
    grid-template-columns: 1fr;
  }
  .gyr-root .gyr-stats-grid {
    grid-template-columns: 1fr;
  }
  .gyr-root .gyr-log-row {
    grid-template-columns: 40px 46px 1fr;
  }
  .gyr-root .gyr-log-jump {
    grid-column: 1 / -1;
    justify-self: end;
  }
  .gyr-root .gyr-btn {
    min-height: 36px;
    padding: 0 9px;
    font-size: 12px;
  }
  .gyr-root .gyr-speed-btn {
    min-height: 36px;
    padding: 0 8px;
    font-size: 12px;
  }
  .gyr-root .gyr-dock {
    padding: 6px 8px 10px;
    gap: 6px;
  }
}
`;

export function mountReplay(root, options = {}) {
  if (!root) {
    return () => {};
  }

  // Prevent stale instances or cross-talk when remounting into the same container
  if (typeof root.__gyrDestroy === 'function') {
    try {
      root.__gyrDestroy();
    } catch (_) {
      // ignore cleanup error from previous mount
    }
  }

  const {
    heroes = [],
    books = [],
    left = [],
    right = [],
    result = {},
    onBack,
    onRematch,
  } = options;

  const doc = root.ownerDocument || (typeof document !== 'undefined' ? document : null);
  const win = (doc && doc.defaultView) || (typeof window !== 'undefined' ? window : globalThis);
  const setTimer = typeof win?.setTimeout === 'function' ? win.setTimeout.bind(win) : setTimeout;
  const clearTimer = typeof win?.clearTimeout === 'function' ? win.clearTimeout.bind(win) : clearTimeout;

  const model = buildModel({ heroes, books, left, right, result });

  let destroyed = false;
  let playing = true;
  let speed = 1;
  let currentStepIdx = 0; // 0 = initial state; 1..steps.length = root action steps
  let activeEventSeq = null;

  let currentSnapshot = model.initialState;
  let activeModal = null; // 'log' | 'result' | 'inspect' | null
  let pausedByModal = false;

  // Log filter state
  const logFilter = {
    round: 'all',
    fighter: 'all',
    type: 'all',
    keyword: '',
  };

  const activeTimers = new Set();

  function schedule(fn, delayMs) {
    if (destroyed) return null;
    const id = setTimer(() => {
      activeTimers.delete(id);
      if (!destroyed) fn();
    }, Math.max(0, Math.round(delayMs)));
    activeTimers.add(id);
    return id;
  }

  function clearAllTimers() {
    activeTimers.forEach((id) => clearTimer(id));
    activeTimers.clear();
  }

  // Render initial shell
  function renderFighterCardHTML(slot, pos) {
    const f = model.fighters[slot];
    const sideCls = slot < 4 ? 'is-left' : 'is-right';
    if (!f) {
      return `
        <div class="gyr-fighter-wrap" data-pos="${pos}">
          <div class="gyr-fighter ${sideCls} is-empty" data-slot="${slot}">空阵</div>
        </div>
      `;
    }
    const unit = model.initialState[slot];
    const hpPct = unit ? clamp((unit.hp / unit.maxHp) * 100, 0, 100) : 100;
    return `
      <div class="gyr-fighter-wrap" data-pos="${pos}">
        <div class="gyr-fighter ${sideCls}" data-slot="${slot}" title="点击查看 ${esc(f.displayName)} 装配与战报">
          <div class="gyr-portrait-frame">
            <i class="portrait" style="--tile:${f.tile}"></i>
            <span class="gyr-slot-badge">${esc(f.slotLabel)}</span>
          </div>
          <div class="gyr-f-body">
            <div class="gyr-f-top">
              <div class="gyr-f-name-group">
                <span class="gyr-f-name">${esc(f.name)}</span>
                <span class="gyr-f-role">${esc(f.role)}</span>
              </div>
              <span class="gyr-f-spd" data-role="spd">速 ${unit ? unit.spd : 0}</span>
            </div>
            <div class="gyr-bar-block">
              <div class="gyr-hp-track">
                <div class="gyr-hp-ghost" data-role="ghost" style="width:${hpPct}%"></div>
                <div class="gyr-hp-fill" data-role="hpFill" style="width:${hpPct}%"></div>
                <div class="gyr-shield-bar" data-role="shieldBar" style="width:0%"></div>
                <div class="gyr-hp-text">
                  <span data-role="hpText">${unit ? `${unit.hp}/${unit.maxHp}` : '0/0'}</span>
                  <span data-role="shieldNum"></span>
                </div>
              </div>
            </div>
            <div class="gyr-status-row" data-role="status">
              <span class="gyr-tag-calm">气定神闲</span>
            </div>
          </div>
          <div class="gyr-dead-stamp">倒地</div>

        </div>
      </div>
    `;
  }

  const leftCardsHtml = [0, 1, 2, 3].map((s, idx) => renderFighterCardHTML(s, idx)).join('');
  const rightCardsHtml = [4, 5, 6, 7].map((s, idx) => renderFighterCardHTML(s, idx)).join('');

  root.innerHTML = `
    <style>${STYLE_CSS}</style>
    <div class="gyr-root">
      <header class="gyr-header">
        <div class="gyr-brand">
          <span class="gyr-title-seal">归雁演武</span>
          <span class="gyr-round-pill" data-el="roundBadge">开战初势</span>
          <span class="gyr-step-counter" data-el="stepCounter">0 / ${model.steps.length} 招</span>
        </div>
        <div class="gyr-header-actions">
          <button type="button" class="gyr-btn gyr-btn-dark" data-act="sound" aria-pressed="false">音效关</button>
          <button type="button" class="gyr-btn gyr-btn-dark" data-act="openResult">战局结算</button>
          <button type="button" class="gyr-btn gyr-btn-gold" data-act="back">返回换阵</button>
        </div>
      </header>

      <main class="gyr-stage arenaScene">
        <section class="gyr-team-col is-left" aria-label="我方阵营">
          <div class="gyr-team-banner">
            <span>我方阵营</span>
            <span data-el="leftAlive">${model.leftTotal} / ${model.leftTotal}</span>
          </div>
          ${leftCardsHtml}
        </section>

        <section class="gyr-center-vista" aria-live="polite">
          <div class="gyr-clash-ribbon" data-el="ribbon">
            <div class="gyr-clash-head">
              <span class="gyr-clash-book" data-el="clashBook" style="display:none"></span>
              <span class="gyr-clash-title" data-el="clashTitle">列阵既成，演武启幕</span>
              <span class="gyr-clash-tags" data-el="clashTags"></span>
            </div>
            <div class="gyr-clash-sub" data-el="clashSub">共 ${model.totalRounds} 轮 ${model.steps.length} 招交锋，点击任一侠客可查武学装配</div>
          </div>
          
        </section>

        <section class="gyr-team-col is-right" aria-label="敌方阵营">
          <div class="gyr-team-banner">
            <span>敌方阵营</span>
            <span data-el="rightAlive">${model.rightTotal} / ${model.rightTotal}</span>
          </div>
          ${rightCardsHtml}
        </section>
      </main>

      <footer class="gyr-dock">
        <div class="gyr-progress-row">
          <div class="gyr-timeline" data-el="timeline" title="点击进度条可跳转至对应招式">
            <div class="gyr-timeline-fill" data-el="timelineFill"></div>
          </div>
          <span class="gyr-frame-note" data-el="frameNote">准备开演</span>
        </div>
        <div class="gyr-controls-row">
          <div class="gyr-ctrl-group">
            <button type="button" class="gyr-btn" data-act="prev">上一招</button>
            <button type="button" class="gyr-btn gyr-btn-primary" data-act="togglePlay">暂停</button>
            <button type="button" class="gyr-btn" data-act="next">下一招</button>
            <div class="gyr-speed-seg" role="group" aria-label="播放倍速">
              <button type="button" class="gyr-speed-btn" data-speed="0.5">½×</button>
              <button type="button" class="gyr-speed-btn is-active" data-speed="1">1×</button>
              <button type="button" class="gyr-speed-btn" data-speed="2">2×</button>
              <button type="button" class="gyr-speed-btn" data-speed="4">4×</button>
            </div>
          </div>
          <div class="gyr-ctrl-group">
            <button type="button" class="gyr-btn" data-act="replay">重播</button>
            <button type="button" class="gyr-btn gyr-btn-accent" data-act="skipEnd">跳到结算</button>
            <button type="button" class="gyr-btn" data-act="openLog">完整战报</button>
          </div>
        </div>
      </footer>

      <!-- Full Battle Log Modal -->
      <div class="gyr-modal-backdrop" data-modal="log" role="dialog" aria-modal="true" aria-label="完整战报">
        <div class="gyr-modal">
          <div class="gyr-modal-head">
            <span class="gyr-modal-title">完整战报 · 共 ${model.events.length} 条记录</span>
            <button type="button" class="gyr-btn gyr-btn-dark" data-act="closeModal">关闭 (Esc)</button>
          </div>
          <div class="gyr-modal-body" data-el="logBody"></div>
          <div class="gyr-modal-foot">
            <span style="margin-right:auto;font-size:12px;color:rgba(18,56,50,0.72);">点击任意一条战报，可直接跳回该瞬演武画面</span>
            <button type="button" class="gyr-btn" data-act="closeModal">返回画面</button>
          </div>
        </div>
      </div>

      <!-- Settlement Modal -->
      <div class="gyr-modal-backdrop" data-modal="result" role="dialog" aria-modal="true" aria-label="终局结算">
        <div class="gyr-modal">
          <div class="gyr-modal-head">
            <span class="gyr-modal-title">演武终局 · 八侠战绩</span>
            <button type="button" class="gyr-btn gyr-btn-dark" data-act="closeModal">关闭 (Esc)</button>
          </div>
          <div class="gyr-modal-body" data-el="resultBody"></div>
          <div class="gyr-modal-foot">
            <button type="button" class="gyr-btn" data-act="openLog">查看完整战报</button>
            <button type="button" class="gyr-btn" data-act="replayFromResult">重播本场</button>
            <button type="button" class="gyr-btn gyr-btn-primary" data-act="rematch">再战一场</button>
            <button type="button" class="gyr-btn gyr-btn-gold" data-act="back">返回换阵</button>
          </div>
        </div>
      </div>

      <!-- Fighter Inspector Modal -->
      <div class="gyr-modal-backdrop" data-modal="inspect" role="dialog" aria-modal="true" aria-label="侠客装配">
        <div class="gyr-modal gyr-inspect-modal">
          <div class="gyr-modal-head">
            <span class="gyr-modal-title" data-el="inspectTitle">侠客详情</span>
            <button type="button" class="gyr-btn gyr-btn-dark" data-act="closeModal">关闭 (Esc)</button>
          </div>
          <div class="gyr-modal-body" data-el="inspectBody"></div>
          <div class="gyr-modal-foot" data-el="inspectFoot"></div>
        </div>
      </div>
    </div>
  `;

  const container = root.querySelector('.gyr-root');
  const elRoundBadge = container.querySelector('[data-el="roundBadge"]');
  const elStepCounter = container.querySelector('[data-el="stepCounter"]');
  const elLeftAlive = container.querySelector('[data-el="leftAlive"]');
  const elRightAlive = container.querySelector('[data-el="rightAlive"]');
  const elClashBook = container.querySelector('[data-el="clashBook"]');
  const elClashTitle = container.querySelector('[data-el="clashTitle"]');
  const elClashTags = container.querySelector('[data-el="clashTags"]');
  const elClashSub = container.querySelector('[data-el="clashSub"]');

  const elTimeline = container.querySelector('[data-el="timeline"]');
  const elTimelineFill = container.querySelector('[data-el="timelineFill"]');
  const elFrameNote = container.querySelector('[data-el="frameNote"]');
  const btnTogglePlay = container.querySelector('[data-act="togglePlay"]');
  const btnPrev = container.querySelector('[data-act="prev"]');
  const btnNext = container.querySelector('[data-act="next"]');
  const speedBtns = Array.from(container.querySelectorAll('[data-speed]'));

  const modalLog = container.querySelector('[data-modal="log"]');
  const modalResult = container.querySelector('[data-modal="result"]');
  const modalInspect = container.querySelector('[data-modal="inspect"]');
  const elLogBody = container.querySelector('[data-el="logBody"]');
  const elResultBody = container.querySelector('[data-el="resultBody"]');
  const elInspectTitle = container.querySelector('[data-el="inspectTitle"]');
  const elInspectBody = container.querySelector('[data-el="inspectBody"]');
  const elInspectFoot = container.querySelector('[data-el="inspectFoot"]');

  const fighterNodes = new Array(8).fill(null).map((_, slot) => {
    const card = container.querySelector(`.gyr-fighter[data-slot="${slot}"]`);
    if (!card || card.classList.contains('is-empty')) return null;
    return {
      card,
      spd: card.querySelector('[data-role="spd"]'),
      ghost: card.querySelector('[data-role="ghost"]'),
      hpFill: card.querySelector('[data-role="hpFill"]'),
      shieldBar: card.querySelector('[data-role="shieldBar"]'),
      hpText: card.querySelector('[data-role="hpText"]'),
      shieldNum: card.querySelector('[data-role="shieldNum"]'),
      status: card.querySelector('[data-role="status"]'),

    };
  });

  function clearFighterVisualStates() {
    for (let i = 0; i < 8; i++) {
      const node = fighterNodes[i];
      if (!node) continue;
      node.card.classList.remove('is-acting', 'is-guarding', 'is-hit', 'is-healed', 'is-shielded', 'is-poisoned');
    }
  }

  function applySnapshot(snapshot) {
    currentSnapshot = snapshot || model.initialState;
    let lAlive = 0;
    let rAlive = 0;

    for (let i = 0; i < 8; i++) {
      const node = fighterNodes[i];
      const unit = currentSnapshot[i];
      if (!node || !unit) continue;

      if (unit.hp > 0) {
        if (i < 4) lAlive++;
        else rAlive++;
      }

      const hpPct = clamp((unit.hp / unit.maxHp) * 100, 0, 100);
      const shieldPct = unit.shield > 0 ? clamp((unit.shield / unit.maxHp) * 100, 3, 60) : 0;

      node.spd.textContent = `速 ${unit.spd}`;
      node.hpFill.style.width = `${hpPct}%`;
      node.ghost.style.width = `${hpPct}%`;
      node.shieldBar.style.width = `${shieldPct}%`;
      node.hpText.textContent = `${unit.hp}/${unit.maxHp}`;
      node.shieldNum.textContent = unit.shield > 0 ? `盾${unit.shield}` : '';

      node.card.classList.toggle('is-dead', unit.hp <= 0);
      node.card.classList.toggle('is-low-hp', unit.hp > 0 && hpPct <= 30);

      const badges = [];
      if (unit.shield > 0) badges.push(`<span class="gyr-tag gyr-guard-value">盾${unit.shield}</span>`);
      if (unit.poison > 0) {
        badges.push(`<span class="gyr-tag gyr-tag-poison" title="中毒 ${unit.poison} 层">毒×${unit.poison}</span>`);
      }
      if (unit.armorBreak > 0) {
        badges.push(`<span class="gyr-tag gyr-tag-armor" title="破甲 -${unit.armorBreak}">破甲${unit.armorBreak}</span>`);
      }
      if (unit.seal > 0) {
        const sealTxt = unit.seal > 1 && unit.seal <= 100 ? `封脉${unit.seal}%` : '封脉';
        badges.push(`<span class="gyr-tag gyr-tag-seal" title="封脉 ${unit.seal}">${sealTxt}</span>`);
      }
      node.status.innerHTML = badges.length > 0
        ? badges.join('')
        : (unit.hp > 0 ? '<span class="gyr-tag-calm">气定神闲</span>' : '');
    }

    elLeftAlive.textContent = `${lAlive} / ${model.leftTotal}`;
    elRightAlive.textContent = `${rAlive} / ${model.rightTotal}`;
  }


  function updateHeaderAndControls() {
    const total = model.steps.length;
    const pct = total > 0 ? clamp((currentStepIdx / total) * 100, 0, 100) : 100;
    elTimelineFill.style.width = `${pct}%`;
    elStepCounter.textContent = `${currentStepIdx} / ${total} 招`;

    if (currentStepIdx === 0) {
      elRoundBadge.textContent = '开战初势';
      elFrameNote.textContent = playing ? '演武启幕' : '开战初态';
    } else if (currentStepIdx <= total) {
      const st = model.steps[currentStepIdx - 1];
      elRoundBadge.textContent = st.primaryEvent.type === 'end' ? '战局已定' : roundTitle(st.round);
      elFrameNote.textContent = playing
        ? `正在播放 · ${speed}× 倍速`
        : currentStepIdx === total
          ? '演武已毕'
          : `已停于第 ${currentStepIdx} 招`;
    }

    if(cursor&&!playing&&!cursor.auto&&cursor.running)elFrameNote.textContent='单招回放 · '+speed+'× 倍速';
    btnTogglePlay.textContent = playing||cursor?.running ? '暂停' : !cursor&&currentStepIdx >= total && total > 0 ? '重播' : '继续';
    btnPrev.disabled = currentStepIdx <= 0;
    btnNext.disabled = currentStepIdx >= total;
  }

  function updateRibbonForStep(step, customEvent) {
    if (!step && !customEvent) {
      elClashBook.style.display = 'none';
      elClashTitle.textContent = '列阵既成，演武启幕';
      elClashTags.innerHTML = '';
      elClashSub.textContent = `共 ${model.totalRounds} 轮 ${model.steps.length} 招交锋，点击任一侠客可查武学装配`;
      return;
    }

    if (customEvent) {
      const sk = model.resolveSkill(customEvent.skill, customEvent.actor);
      const actorF = isValidSlot(customEvent.actor) ? model.fighters[customEvent.actor] : null;
      if (sk.tile != null) {
        elClashBook.style.display = 'inline-block';
        elClashBook.innerHTML = `<i class="bookIcon" style="--tile:${sk.tile}"></i>`;
      } else {
        elClashBook.style.display = 'none';
      }
      elClashTitle.textContent = `${roundTitle(customEvent.round)} · #${customEvent.seq}${actorF ? ' · ' + actorF.displayName : ''}${sk.name ? ' · 「' + sk.name + '」' : ''}`;
      const meta = TYPE_META[customEvent.type] || { label: customEvent.type };
      elClashTags.innerHTML = `<span class="gyr-clash-badge">${esc(meta.label)}</span>`;
      elClashSub.textContent = model.buildConciseEventSummary(customEvent);
      return;
    }

    if (step.skillInfo && step.skillInfo.tile != null) {
      elClashBook.style.display = 'inline-block';
      elClashBook.innerHTML = `<i class="bookIcon" style="--tile:${step.skillInfo.tile}"></i>`;
    } else {
      elClashBook.style.display = 'none';
    }
    elClashTitle.textContent = `${roundTitle(step.round)} · ${step.headline}`;
    elClashTags.innerHTML = step.tags
      .map((t) => {
        const cls = t === '代受' ? 'is-guard' : t === '追击' ? 'is-chase' : '';
        return `<span class="gyr-clash-badge ${cls}">${esc(t)}</span>`;
      })
      .join('');
    elClashSub.textContent = step.summaryText;
  }

  // One clock for movement, impacts, score and both HUDs. The game state only
  // moves on contact. Stopping the clock must not discard pending reactions.
  let cursor=null, animation=0, stamp=null, elapsed=0, generation=0;
  const stage=createStage(container,model,openInspectModal);
  const quiet=win.matchMedia('(prefers-reduced-motion: reduce)');

  function idle(snapshot){
    clearFighterVisualStates();applySnapshot(snapshot);stage.paint(snapshot,null,1,-1,elapsed);
  }
  function stopClock(){
    if(animation)win.cancelAnimationFrame(animation);
    animation=0;stamp=null;
    clearAllTimers();
  }
  function mark(g,contact){
    clearFighterVisualStates();
    const markOne=(slot,css)=>fighterNodes[slot]?.card.classList.add(css);
    if(g.a!=null)markOne(g.a,'is-acting');
    if(g.guard)markOne(g.guard.actor,'is-guarding');
    if(contact)for(const e of g.evs){
      if(e.type==='damage')markOne(e.target,'is-hit');
      if(e.type==='heal'&&e.amount)markOne(e.target,'is-healed');
      if(e.type==='shield')markOne(e.target,'is-shielded');
    }
  }
  function loadBeat(k,index,auto){
    const g=stage.score[k-1][index];
    const lead=g.cut&&!quiet.matches?g.lead:0;
    const duration=g.ms;
    cursor={k,index,g,auto,lead,duration,running:true,t:0,landed:false,swung:false};
    if(index===0){
      currentStepIdx=k;
      updateRibbonForStep(model.steps[k-1],null);updateHeaderAndControls();
    }
    applySnapshot(g.pre);mark(g,false);
  }
  function frame(now){
    animation=0;
    if(destroyed||!cursor||activeModal)return;
    const dt=stamp===null?0:clamp(now-stamp,0,75)*speed;
    stamp=now;elapsed+=dt;
    const cur=cursor,{g,k,index,lead,duration,auto}=cur;
    cur.t+=dt;
    const linear=clamp((cur.t-lead)/duration,0,1);
    // Hold the contact pose briefly. The impact still lands at 43% of a beat.
    const p=!g.strike||linear<.43||quiet.matches?linear:
      linear<.54?.43+(linear-.43)*.28:.4608+(linear-.54)*(.5392/.46);
    if(g.strike&&p>=.15&&!cur.swung){stage.sound.play(g,'swing');cur.swung=true}
    if(p>=.43&&!cur.landed){
      cur.landed=true;activeEventSeq=g.evs.at(-1).seq;
      applySnapshot(g.post);mark(g,true);stage.sound.play(g,'hit');
    }
    stage.paint(currentSnapshot,g,p,cur.t<lead?cur.t/lead:-1,elapsed);
    if(linear>=1){
      const spare=cur.t-duration-lead;
      if(index+1<stage.score[k-1].length)loadBeat(k,index+1,auto);
      else if(auto&&playing&&k<model.steps.length)loadBeat(k+1,0,true);
      else{
        cursor=null;stamp=null;idle(g.post);
        playing=false;updateHeaderAndControls();
        if(auto&&k===model.steps.length){
          schedule(()=>{if(!destroyed&&!activeModal&&!playing)openModal('result',false)},350);
        }
        return;
      }
      cursor.t=Math.min(spare,cursor.duration*.35);
    }
    animation=win.requestAnimationFrame(frame);
  }
  function executeStep(k,auto){
    stopClock();generation++;cursor=null;
    k=clamp(k,0,model.steps.length);
    if(!k){currentStepIdx=0;activeEventSeq=null;idle(model.initialState);updateRibbonForStep(null,null);updateHeaderAndControls();return}
    loadBeat(k,0,auto);
    animation=win.requestAnimationFrame(frame);
  }
  function startPlayback(){
    if(!model.steps.length){idle(model.finalState);openModal('result',false);return}
    playing=true;
    if(cursor){
      if(cursor.fromLog){
        cursor.fromLog=false;
        updateRibbonForStep(model.steps[cursor.k-1],null);
        mark(cursor.g,cursor.landed);
      }
      cursor.auto=true;cursor.running=true;updateHeaderAndControls();
      if(!animation){stamp=null;animation=win.requestAnimationFrame(frame)}
      return;
    }
    executeStep(currentStepIdx>=model.steps.length?1:currentStepIdx+1,true);
  }
  function pausePlayback(){
    generation++;playing=false;if(cursor)cursor.running=false;stopClock();updateHeaderAndControls();
  }
  function jumpToExactEvent(eventIndex){
    const ev=model.events[eventIndex];if(!ev)return;
    closeModal(false);pausePlayback();cursor=null;
    currentStepIdx=model.eventToStep.get(ev.index)||1;activeEventSeq=ev.seq;
    updateRibbonForStep(null,ev);updateHeaderAndControls();
    const beats=stage.score[currentStepIdx-1];
    const part=beats.find(g=>g.evs.includes(ev));
    idle(ev.state);
    if(part&&['damage','attack','counter','chase','guard'].includes(ev.type)){
      const landed=ev.type==='damage';
      mark(part,landed);
      stage.paint(ev.state,{...part,evs:[ev],kill:false},landed?.56:.22,-1,elapsed);
    }
    // Resume a linked attack from the selected event, even inside a triple hit.
    // Only unplayed effects can change HP after a log seek.
    if(part){
      const pending=part.evs.slice(part.evs.indexOf(ev)+1);
      const next=beats[part.i+1];
      if(pending.length||next){
        const strike=pending.includes(part.hit);
        const g=pending.length?{...part,evs:pending,pre:ev.state,strike,
          hit:strike?part.hit:null,guard:strike?part.guard:null,
          kind:strike?part.kind:'primary',kill:pending.some(e=>e.type==='death')}:next;
        const lead=g===next&&g.cut&&!quiet.matches?g.lead:0;
        const duration=pending.length&&!strike?180:g.ms;
        cursor={k:currentStepIdx,index:g.i,g,auto:true,lead,duration,
          t:pending.length&&strike?duration*.22:0,landed:false,swung:false,
          running:false,fromLog:true};
        updateHeaderAndControls();
      }
    }
    elFrameNote.textContent='战报 #'+ev.seq+' · '+roundTitle(ev.round);
  }


  // Render Full Battle Log Modal
  function renderLogModalContent() {
    const fighterOptions = ['<option value="all">全部角色（含左右区分）</option>'];
    for (let i = 0; i < 8; i++) {
      const f = model.fighters[i];
      if (!f) continue;
      const sel = logFilter.fighter === String(i) ? ' selected' : '';
      fighterOptions.push(
        `<option value="${i}"${sel}>${esc(f.sideLabel)} · ${esc(f.displayName)}</option>`
      );
    }

    const roundOptions = ['<option value="all">全部轮次</option>'];
    for (let i = 0; i < model.roundsPresent.length; i++) {
      const r = model.roundsPresent[i];
      const sel = logFilter.round === String(r) ? ' selected' : '';
      roundOptions.push(`<option value="${r}"${sel}>${esc(roundTitle(r))}</option>`);
    }

    const firstDeathSummary = model.firstDeath
      ? `${model.fighters[model.firstDeath.victim]?.displayName || '侠客'}（${roundTitle(model.firstDeath.round)} · #${model.firstDeath.event.seq}）`
      : '全程无人倒地';

    const maxHitSummary = model.maxHit
      ? `${model.fighters[model.maxHit.actor]?.displayName || '侠客'} 实伤 ${model.maxHit.amount}（#${model.maxHit.event.seq}）`
      : '暂无实伤记录';

    const chainSummary = model.longestChainStep
      ? `${roundTitle(model.longestChainStep.round)} · ${model.longestChainStep.count} 段联携（#${model.longestChainStep.firstEvent.seq}）`
      : '无反击追击链';

    const typeChips = [
      { id: 'all', label: '全部事件' },
      { id: 'damage', label: '实伤' },
      { id: 'heal', label: '治疗' },
      { id: 'shield', label: '护盾' },
      { id: 'react', label: '反击/追击/代受' },
      { id: 'status', label: '状态' },
      { id: 'death', label: '倒地' },
    ];

    elLogBody.innerHTML = `
      <div class="gyr-summary-cards">
        <button type="button" class="gyr-summary-card" ${model.firstDeath ? `data-jump-ev="${model.firstDeath.event.index}"` : 'disabled'}>
          <div class="gyr-summary-label">首个倒地者（点此定位）</div>
          <div class="gyr-summary-val">${esc(firstDeathSummary)}</div>
        </button>
        <button type="button" class="gyr-summary-card" ${model.maxHit ? `data-jump-ev="${model.maxHit.event.index}"` : 'disabled'}>
          <div class="gyr-summary-label">单段最高实伤（点此定位）</div>
          <div class="gyr-summary-val">${esc(maxHitSummary)}</div>
        </button>
        <button type="button" class="gyr-summary-card" ${model.longestChainStep ? `data-jump-ev="${model.longestChainStep.firstEvent.index}"` : 'disabled'}>
          <div class="gyr-summary-label">最长反应链（点此定位）</div>
          <div class="gyr-summary-val">${esc(chainSummary)}</div>
        </button>
      </div>

      <div class="gyr-log-filters">
        <select class="gyr-select" data-filter="round" aria-label="按轮次筛选">${roundOptions.join('')}</select>
        <select class="gyr-select" data-filter="fighter" aria-label="按角色筛选">${fighterOptions.join('')}</select>
        <input type="text" class="gyr-input" data-filter="keyword" placeholder="搜索侠客名、武学名或关键词…" value="${esc(logFilter.keyword)}" />
        <button type="button" class="gyr-btn" data-act="resetFilter">重置</button>
      </div>

      <div class="gyr-chip-row">
        ${typeChips
          .map(
            (c) =>
              `<button type="button" class="gyr-chip ${logFilter.type === c.id ? 'is-active' : ''}" data-type-chip="${c.id}">${c.label}</button>`
          )
          .join('')}
      </div>

      <div data-el="logList"></div>
    `;

    renderLogListOnly();
  }

  function renderLogListOnly() {
    const elList = elLogBody.querySelector('[data-el="logList"]');
    if (!elList) return;

    const kw = logFilter.keyword.trim().toLowerCase();
    const fSlot = logFilter.fighter === 'all' ? null : Number(logFilter.fighter);
    const rFilter = logFilter.round === 'all' ? null : Number(logFilter.round);

    const filtered = model.events.filter((ev) => {
      if (rFilter != null && ev.round !== rFilter) return false;
      if (fSlot != null && ev.actor !== fSlot && ev.target !== fSlot) return false;
      if (logFilter.type !== 'all') {
        if (logFilter.type === 'react') {
          if (ev.type !== 'counter' && ev.type !== 'chase' && ev.type !== 'guard') return false;
        } else if (ev.type !== logFilter.type) {
          return false;
        }
      }
      if (kw) {
        const sk = model.resolveSkill(ev.skill, ev.actor);
        const aName = isValidSlot(ev.actor) && model.fighters[ev.actor] ? model.fighters[ev.actor].displayName : '';
        const tName = isValidSlot(ev.target) && model.fighters[ev.target] ? model.fighters[ev.target].displayName : '';
        const haystack = `${ev.text} ${sk.name} ${aName} ${tName} #${ev.seq}`.toLowerCase();
        if (!haystack.includes(kw)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      elList.innerHTML = `<div style="padding:28px;text-align:center;color:rgba(18,56,50,0.6);">当前筛选条件下无匹配战报</div>`;
      return;
    }

    const parts = [];
    let currentRound = null;
    let currentRootKey = null;

    for (let i = 0; i < filtered.length; i++) {
      const ev = filtered[i];
      if (ev.round !== currentRound) {
        if (currentRootKey !== null) {
          parts.push('</div>');
          currentRootKey = null;
        }
        currentRound = ev.round;
        parts.push(`<div class="gyr-log-round-head">${esc(roundTitle(ev.round))}</div>`);
      }

      const rKey = `${ev.round}::${ev.root}`;
      if (rKey !== currentRootKey) {
        if (currentRootKey !== null) parts.push('</div>');
        currentRootKey = rKey;
        parts.push('<div class="gyr-log-root-block">');
      }

      const meta = TYPE_META[ev.type] || { label: ev.type, tone: 'status' };
      const sk = model.resolveSkill(ev.skill, ev.actor);
      const actorStr = isValidSlot(ev.actor) && model.fighters[ev.actor] ? model.fighters[ev.actor].displayName : '';
      const targetStr = isValidSlot(ev.target) && model.fighters[ev.target] ? model.fighters[ev.target].displayName : '';
      const bookIconHtml =
        sk.tile != null
          ? `<span class="gyr-mini-book"><i class="bookIcon" style="--tile:${sk.tile}"></i></span>`
          : '';
      const isCur = activeEventSeq === ev.seq ? ' is-current' : '';
      const amtBadge =
        ev.amount > 0 && (ev.type === 'damage' || ev.type === 'heal' || ev.type === 'shield')
          ? `<span>数值 ${ev.amount}</span>`
          : '';

      parts.push(`
        <div class="gyr-log-row${isCur}" data-jump-ev="${ev.index}">
          <span class="gyr-log-seq">#${String(ev.seq).padStart(3, '0')}</span>
          <span class="gyr-log-type is-${meta.tone}">${esc(meta.label)}</span>
          <div class="gyr-log-main">
            <div class="gyr-log-text">${esc(ev.text)}</div>
            <div class="gyr-log-meta">
              ${actorStr ? `<span>施招：${esc(actorStr)}</span>` : ''}
              ${targetStr ? `<span>目标：${esc(targetStr)}</span>` : ''}
              ${sk.name ? `<span>${bookIconHtml} ${esc(sk.name)}</span>` : ''}
              ${amtBadge}
            </div>
          </div>
          <span class="gyr-log-jump">跳至此帧</span>
        </div>
      `);
    }

    if (currentRootKey !== null) parts.push('</div>');
    elList.innerHTML = parts.join('');
  }

  // Render Settlement Modal
  function renderResultModalContent() {
    const chopChar = model.winner === 'left' ? '胜' : model.winner === 'right' ? '败' : '平';
    const chopCls = model.winner === 'left' ? 'is-win' : model.winner === 'right' ? 'is-lose' : 'is-draw';
    const heading =
      model.winner === 'left'
        ? '我方得胜'
        : model.winner === 'right'
          ? '敌方得胜'
          : '旗鼓相当 · 平局';

    const subText = `共历 ${model.totalRounds} 轮 · 我方存活 ${model.leftAlive}/${model.leftTotal}（余血 ${model.leftRatio}%） · 敌方存活 ${model.rightAlive}/${model.rightTotal}（余血 ${model.rightRatio}%）`;

    const maxDealt = Math.max(1, ...model.stats.map((s) => s.dealt));
    const maxHeal = Math.max(1, ...model.stats.map((s) => s.heal));
    const maxTaken = Math.max(1, ...model.stats.map((s) => s.taken));

    const mvpDmg = model.stats.reduce((best, s) => (s.dealt > (best?.dealt || 0) ? s : best), null);
    const mvpHeal = model.stats.reduce((best, s) => (s.heal > (best?.heal || 0) ? s : best), null);

    function renderSidePanel(sideName, slots, isRight) {
      const rows = slots
        .map((slot) => {
          const f = model.fighters[slot];
          const unit = model.finalState[slot];
          const st = model.stats[slot];
          if (!f || !unit) return '';
          const dead = unit.hp <= 0;
          const dealtPct = Math.round((st.dealt / maxDealt) * 100);
          const healPct = Math.round((st.heal / maxHeal) * 100);
          const takenPct = Math.round((st.taken / maxTaken) * 100);
          const extraNotes = [];
          if (st.counters > 0) extraNotes.push(`反击${st.counters}`);
          if (st.chases > 0) extraNotes.push(`追击${st.chases}`);
          if (st.guards > 0) extraNotes.push(`代受${st.guards}`);
          if (st.shieldGained > 0) extraNotes.push(`得盾${st.shieldGained}`);

          return `
            <div class="gyr-stat-row">
              <div class="gyr-stat-avatar ${dead ? 'is-dead' : ''}">
                <i class="portrait" style="--tile:${f.tile}"></i>
              </div>
              <div>
                <div class="gyr-stat-head">
                  <span class="gyr-stat-name">${esc(f.displayName)}${dead ? ' · 倒地' : ''}</span>
                  <span class="gyr-stat-hp">余血 ${unit.hp}/${unit.maxHp}${extraNotes.length ? ' · ' + extraNotes.join(' ') : ''}</span>
                </div>
                <div class="gyr-stat-bars">
                  <div class="gyr-metric">
                    <div class="gyr-metric-top"><span>实伤</span><strong>${st.dealt}</strong></div>
                    <div class="gyr-metric-track"><div class="gyr-metric-fill is-dmg" style="width:${dealtPct}%"></div></div>
                  </div>
                  <div class="gyr-metric">
                    <div class="gyr-metric-top"><span>治疗</span><strong>${st.heal}</strong></div>
                    <div class="gyr-metric-track"><div class="gyr-metric-fill is-heal" style="width:${healPct}%"></div></div>
                  </div>
                  <div class="gyr-metric">
                    <div class="gyr-metric-top"><span>承伤</span><strong>${st.taken}</strong></div>
                    <div class="gyr-metric-track"><div class="gyr-metric-fill is-taken" style="width:${takenPct}%"></div></div>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div class="gyr-stats-side ${isRight ? 'is-right' : ''}">
          <div class="gyr-stats-side-head">${esc(sideName)}</div>
          ${rows || '<div style="padding:14px;text-align:center;opacity:0.6;">无出阵侠客</div>'}
        </div>
      `;
    }

    const highlights = [
      {
        label: '首个倒地',
        val: model.firstDeath
          ? `${model.fighters[model.firstDeath.victim]?.displayName || '侠客'}（${roundTitle(model.firstDeath.round)}）`
          : '无人倒地',
        evIdx: model.firstDeath ? model.firstDeath.event.index : null,
      },
      {
        label: '单段最高实伤',
        val: model.maxHit
          ? `${model.fighters[model.maxHit.actor]?.displayName || '侠客'} · ${model.maxHit.amount} 伤`
          : '无',
        evIdx: model.maxHit ? model.maxHit.event.index : null,
      },
      {
        label: '全场最高输出 / 治疗',
        val: `${mvpDmg && mvpDmg.dealt > 0 ? `${model.fighters[mvpDmg.slot]?.displayName} ${mvpDmg.dealt}` : '无'} / ${mvpHeal && mvpHeal.heal > 0 ? `${model.fighters[mvpHeal.slot]?.displayName} ${mvpHeal.heal}` : '无'}`,
        evIdx: null,
      },
    ];

    elResultBody.innerHTML = `
      <div class="gyr-result-hero">
        <div class="gyr-result-left">
          <div class="gyr-result-chop ${chopCls}">${chopChar}</div>
          <div>
            <div class="gyr-result-heading">${esc(heading)}</div>
            <div class="gyr-result-sub">${esc(subText)}</div>
          </div>
        </div>
      </div>

      <div class="gyr-summary-cards">
        ${highlights
          .map(
            (h) => `
          <button type="button" class="gyr-summary-card" ${h.evIdx != null ? `data-jump-ev="${h.evIdx}"` : 'disabled'}>
            <div class="gyr-summary-label">${esc(h.label)}${h.evIdx != null ? '（点此回看）' : ''}</div>
            <div class="gyr-summary-val">${esc(h.val)}</div>
          </button>
        `
          )
          .join('')}
      </div>

      <div class="gyr-stats-grid">
        ${renderSidePanel('我方四侠', [0, 1, 2, 3], false)}
        ${renderSidePanel('敌方四侠', [4, 5, 6, 7], true)}
      </div>
    `;
  }

  // Render Fighter Inspector Modal
  function openInspectModal(slot) {
    const f = model.fighters[slot];
    const unit = currentSnapshot[slot];
    const st = model.stats[slot];
    if (!f || !unit) return;

    elInspectTitle.textContent = `${f.sideLabel} · ${f.displayName}（${f.role || '侠客'}）`;
    const slotTypes = ['套路', '内功', '轻功', '秘技', '秘技'];
    const booksHtml = [0, 1, 2, 3, 4]
      .map((idx) => {
        const bId = f.slots[idx];
        const b = bId ? model.bookMap.get(bId) : null;
        if (!b) {
          return `
            <div class="gyr-book-card" style="opacity:0.55;">
              <div>
                <div style="font-size:12px;font-weight:700;">${slotTypes[idx]} · 未装</div>
              </div>
            </div>
          `;
        }
        const isVar = f.variants.has(b.id);
        const desc = isVar && b.variant ? b.variant : b.effect;
        return `
          <div class="gyr-book-card">
            <div class="gyr-book-frame"><i class="bookIcon" style="--tile:${b.tile ?? 0}"></i></div>
            <div style="min-width:0;">
              <div style="font-family:var(--gyr-serif);font-size:13px;font-weight:700;">
                ${esc(b.name)}${isVar ? ' <span style="color:var(--gyr-cinnabar);font-size:11px;">[变招]</span>' : ''}
              </div>
              <div style="font-size:11px;color:rgba(18,56,50,0.75);margin-top:2px;">${esc(desc || '')}</div>
            </div>
          </div>
        `;
      })
      .join('');

    const traitDesc = f.alt && f.hero.alternate ? f.hero.alternate : f.hero.effect;

    elInspectBody.innerHTML = `
      <div class="gyr-inspect-top">
        <div class="gyr-inspect-avatar"><i class="portrait" style="--tile:${f.tile}"></i></div>
        <div style="flex:1;min-width:0;">
          <div style="font-family:var(--gyr-serif);font-size:17px;font-weight:700;">
            ${esc(f.displayName)}
            <span style="font-size:12px;font-weight:400;margin-left:6px;color:var(--gyr-pine);">气血 ${unit.hp}/${unit.maxHp} · 护盾 ${unit.shield} · 速度 ${unit.spd}${unit.poison ? " · 中毒 "+unit.poison+" 层" : ""}${unit.armorBreak ? " · 破甲 "+unit.armorBreak : ""}${unit.seal ? " · 封脉" : ""}</span>
          </div>
          <div style="margin-top:6px;padding:6px 9px;background:var(--gyr-paper-mid);border:1px solid rgba(197,160,98,0.55);border-radius:2px;font-size:12px;">
            <strong>天赋·${esc(f.hero.trait || '无')}${f.alt ? '（另支）' : ''}：</strong>${esc(traitDesc || '无')}
          </div>
          <div style="margin-top:6px;font-size:12px;color:rgba(18,56,50,0.8);">
            全场累计：实伤 <strong>${st.dealt}</strong> · 治疗 <strong>${st.heal}</strong> · 承伤 <strong>${st.taken}</strong>
          </div>
        </div>
      </div>
      <div style="font-family:var(--gyr-serif);font-size:14px;font-weight:700;">已装武学</div>
      <div class="gyr-inspect-books">${booksHtml}</div>
    `;

    elInspectFoot.innerHTML = `
      <button type="button" class="gyr-btn gyr-btn-primary" data-inspect-log="${slot}">在战报中筛选此人</button>
      <button type="button" class="gyr-btn" data-act="closeModal">关闭</button>
    `;

    openModal('inspect', true);
  }

  function openModal(name, shouldPause) {
    if (shouldPause && (playing||animation)) {
      pausedByModal = playing?'auto':'once';
      pausePlayback();
    } else if (!activeModal) {
      pausedByModal = false;
    }

    activeModal = name;
    modalLog.classList.toggle('is-open', name === 'log');
    modalResult.classList.toggle('is-open', name === 'result');
    modalInspect.classList.toggle('is-open', name === 'inspect');

    if (name === 'log') {
      renderLogModalContent();
    } else if (name === 'result') {
      renderResultModalContent();
    }
  }

  function closeModal(resumeIfPaused = true) {
    if (!activeModal) return;
    activeModal = null;
    modalLog.classList.remove('is-open');
    modalResult.classList.remove('is-open');
    modalInspect.classList.remove('is-open');

    if (resumeIfPaused && pausedByModal && (cursor||currentStepIdx < model.steps.length)) {
      const once=pausedByModal==='once';
      pausedByModal = false;
      if(once&&cursor){cursor.running=true;stamp=null;animation=win.requestAnimationFrame(frame);updateHeaderAndControls()}
      else startPlayback();
    } else {
      pausedByModal = false;
    }
  }

  // Unified click handler inside root
  function onRootClick(e) {
    if (destroyed) return;
    const target = e.target;
    if (!target || typeof target.closest !== 'function') return;

    // Close modal when clicking backdrop directly
    if (target.classList && target.classList.contains('gyr-modal-backdrop')) {
      closeModal(true);
      return;
    }

    // Jump to exact event from log or summary card
    const jumpEl = target.closest('[data-jump-ev]');
    if (jumpEl && !jumpEl.disabled) {
      const idx = Number(jumpEl.getAttribute('data-jump-ev'));
      if (Number.isInteger(idx)) {
        jumpToExactEvent(idx);
      }
      return;
    }

    // Inspect -> filter log for fighter
    const inspectLogBtn = target.closest('[data-inspect-log]');
    if (inspectLogBtn) {
      logFilter.fighter = inspectLogBtn.getAttribute('data-inspect-log') || 'all';
      logFilter.round = 'all';
      logFilter.type = 'all';
      logFilter.keyword = '';
      openModal('log', false);
      return;
    }

    // Type filter chip inside log
    const chipBtn = target.closest('[data-type-chip]');
    if (chipBtn) {
      logFilter.type = chipBtn.getAttribute('data-type-chip') || 'all';
      const allChips = elLogBody.querySelectorAll('[data-type-chip]');
      allChips.forEach((c) => c.classList.toggle('is-active', c === chipBtn));
      renderLogListOnly();
      return;
    }

    // Speed buttons
    const speedBtn = target.closest('[data-speed]');
    if (speedBtn) {
      const nextSpd = Number(speedBtn.getAttribute('data-speed'));
      if (nextSpd === .5 || nextSpd === 1 || nextSpd === 2 || nextSpd === 4) {
        speed = nextSpd;
        speedBtns.forEach((b) => b.classList.toggle('is-active', Number(b.getAttribute('data-speed')) === speed));
        updateHeaderAndControls();

      }
      return;
    }

    // Timeline scrub click
    const timelineEl = target.closest('[data-el="timeline"]');
    if (timelineEl && model.steps.length > 0) {
      const rect = timelineEl.getBoundingClientRect();
      if (rect.width > 0) {
        const ratio = clamp((e.clientX - rect.left) / rect.width, 0, 1);
        const stepIdx = clamp(Math.round(ratio * model.steps.length), 0, model.steps.length);
        playing = false;
        executeStep(stepIdx, false);
      }
      return;
    }

    // Action buttons
    const actEl = target.closest('[data-act]');
    if (actEl) {
      const act = actEl.getAttribute('data-act');
      if (act === 'sound') {
        try {
          const enabled=stage.sound.toggle();
          actEl.setAttribute('aria-pressed',String(enabled));actEl.textContent=enabled?'音效开':'音效关';
        } catch {actEl.textContent='音效不可用';actEl.disabled=true}
      } else if (act === 'togglePlay') {
        if (playing||cursor?.running) {
          pausePlayback();
        } else {
          if (!cursor && currentStepIdx >= model.steps.length) {
            currentStepIdx = 0;
          }
          startPlayback();
        }
      } else if (act === 'prev') {
        playing = false;
        executeStep(Math.max(0, currentStepIdx - 1), false);
      } else if (act === 'next') {
        playing = false;
        executeStep(Math.min(model.steps.length, currentStepIdx + 1), false);
      } else if (act === 'replay' || act === 'replayFromResult') {
        closeModal(false);
        currentStepIdx = 0;cursor=null;
        idle(model.initialState);
        startPlayback();
      } else if (act === 'skipEnd') {
        pausePlayback();
        currentStepIdx = model.steps.length;
        activeEventSeq = model.events.length > 0 ? model.events[model.events.length - 1].seq : null;
        cursor=null;idle(model.finalState);
        if (model.steps.length > 0) {
          updateRibbonForStep(model.steps[model.steps.length - 1], null);
        }
        updateHeaderAndControls();
        openModal('result', false);
      } else if (act === 'openLog') {
        openModal('log', true);
      } else if (act === 'openResult') {
        openModal('result', true);
      } else if (act === 'closeModal') {
        closeModal(true);
      } else if (act === 'resetFilter') {
        logFilter.round = 'all';
        logFilter.fighter = 'all';
        logFilter.type = 'all';
        logFilter.keyword = '';
        renderLogModalContent();
      } else if (act === 'back') {
        destroy();
        if (typeof onBack === 'function') onBack();
      } else if (act === 'rematch') {
        destroy();
        if (typeof onRematch === 'function') onRematch();
      }
      return;
    }

    // Click fighter card to inspect loadout
    const fighterCard = target.closest('.gyr-fighter[data-slot]');
    if (fighterCard && !fighterCard.classList.contains('is-empty')) {
      const slot = Number(fighterCard.getAttribute('data-slot'));
      if (isValidSlot(slot)) {
        openInspectModal(slot);
      }
    }
  }

  function onRootInput(e) {
    if (destroyed) return;
    const target = e.target;
    if (!target || !target.getAttribute) return;
    const filterKey = target.getAttribute('data-filter');
    // Don't rebuild rows when blur repeats the last input during a click.
    if (!filterKey || logFilter[filterKey] === target.value) return;
    logFilter[filterKey] = target.value;
    renderLogListOnly();
  }

  function onKeyDown(e) {
    if (destroyed) return;
    if (e.key === 'Escape') {
      if (activeModal) {
        e.preventDefault();
        closeModal(true);
      }
      return;
    }
    if (activeModal) return;
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (e.key === ' ') {
      e.preventDefault();
      if (playing||cursor?.running) pausePlayback();
      else {
        if (!cursor && currentStepIdx >= model.steps.length) currentStepIdx = 0;
        startPlayback();
      }
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      playing = false;
      executeStep(Math.max(0, currentStepIdx - 1), false);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      playing = false;
      executeStep(Math.min(model.steps.length, currentStepIdx + 1), false);
    }
  }

  container.addEventListener('click', onRootClick);
  container.addEventListener('input', onRootInput);
  container.addEventListener('change', onRootInput);
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('keydown', onKeyDown);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    playing = false;
    generation++;stopClock();stage.dispose();
    container.removeEventListener('click', onRootClick);
    container.removeEventListener('input', onRootInput);
    container.removeEventListener('change', onRootInput);
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('keydown', onKeyDown);
    }
    if (root.__gyrDestroy === destroy) {
      delete root.__gyrDestroy;
    }
    root.innerHTML = '';
  }

  root.__gyrDestroy = destroy;

  // Initialize stage and auto-start playback smoothly
  idle(model.initialState);
  updateRibbonForStep(null, null);
  updateHeaderAndControls();

  const startId=generation;
  stage.ready.then(()=>{
    if(destroyed)return;
    if(generation!==startId)return;
    schedule(()=>{if(!destroyed&&!activeModal&&generation===startId)startPlayback()},610);
  });

  return destroy;
}
