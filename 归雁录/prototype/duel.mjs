// 渡口残局战斗推演模块（原生 ES Module，无外部依赖）
// 仅实现渡口残局涉及的规则、武学与天赋，所有百分数使用整数基点（100% = 10000）运算。

const BPS_ONE = 10000;
const MAX_DMG_UP_BPS = 15000; // 增伤上限 150%
const MAX_DMG_DOWN_BPS = 8000; // 减伤上限 80%
const MAX_DERIVED_EVENTS_PER_ROOT = 64;
const MAX_ROUNDS = 8;

// 渡口涉及的套路与先制武学显式倍率定义（整数基点）
const STYLE_DEFS = Object.freeze({
  S01: Object.freeze({
    id: 'S01',
    name: '折柳剑',
    targetRule: 'frontmost_enemy',
    hits: 2,
    multBps: 7500,
    isSingleTarget: true,
  }),
  S03: Object.freeze({
    id: 'S03',
    name: '飞燕刺',
    targetRule: 'lowest_hp_ratio_enemy',
    hits: 3,
    multBps: 10000,
    isSingleTarget: true,
  }),
  S04: Object.freeze({
    id: 'S04',
    name: '磐石拳',
    targetRule: 'frontmost_enemy',
    hits: 1,
    multBps: 11500,
    isSingleTarget: true,
    selfShield: 60,
  }),
  S05: Object.freeze({
    id: 'S05',
    name: '问脉针',
    targetRule: 'frontmost_enemy',
    hits: 1,
    multBps: 9500,
    isSingleTarget: true,
    healLowestAllyBps: 10000,
  }),
});

const BOOK_DEFS = Object.freeze({
  S09: Object.freeze({
    id: 'S09',
    name: '铁布衫',
    directDmgDownBps: 4000,
  }),
  S25: Object.freeze({
    id: 'S25',
    name: '舍身诀',
    guardLowestOtherAlly: true,
  }),
  S26: Object.freeze({
    id: 'S26',
    name: '破军刀法',
    preemptive: true,
    targetRule: 'lowest_hp_ratio_enemy',
    hits: 1,
    multBps: 20000,
    isSingleTarget: true,
  }),
});

const TRAIT_DEFS = Object.freeze({
  H01: Object.freeze({
    id: 'H01_TRAIT',
    name: '剑心',
    perStackBps: 500,
    maxStacks: 4,
  }),
  H02: Object.freeze({
    id: 'H02_TRAIT',
    name: '以牙还牙',
    counterMultBps: 8000,
    maxPerRound: 3,
  }),
  H03: Object.freeze({
    id: 'H03_TRAIT',
    name: '回春',
    endActionHealBps: 8000,
  }),
  H05: Object.freeze({
    id: 'H05_TRAIT',
    name: '寻隙',
    minRound: 2,
    hpRatioThresholdPct: 30,
    dmgUpBps: 1500,
  }),
});

function buildLookup(list, kind) {
  if (!Array.isArray(list)) {
    throw new TypeError(`${kind} must be an array`);
  }
  const map = new Map();
  for (const item of list) {
    if (item && typeof item.id === 'string') {
      map.set(item.id, item);
    }
  }
  return map;
}

function createUnit(entry, side, slot, heroMap, bookMap) {
  if (!Array.isArray(entry) || entry.length < 2) {
    throw new TypeError(`Invalid ${side} unit entry at slot ${slot}`);
  }
  const [heroId, initialHp, styleId] = entry;
  const hero = heroMap.get(heroId);
  if (!hero) {
    throw new Error(`Unknown hero id: ${heroId}`);
  }

  const resolvedStyleId = styleId ?? hero.style;
  const styleBook = bookMap.get(resolvedStyleId);
  const maxHp = Math.trunc(hero.hp);
  const startHp = initialHp == null ? maxHp : Math.max(0, Math.trunc(initialHp));

  return {
    side,
    slot,
    heroId: hero.id,
    name: hero.name,
    role: hero.role,
    trait: hero.trait,
    maxHp,
    hp: startHp,
    shield: 0,
    atk: Math.trunc(hero.atk),
    def: Math.trunc(hero.def),
    spd: Math.max(1, Math.trunc(hero.spd)),
    styleId: resolvedStyleId,
    styleName: styleBook?.name ?? STYLE_DEFS[resolvedStyleId]?.name ?? resolvedStyleId,
    books: [],
    // 运行期状态
    swordHeartStacks: 0,
    counterUsedThisRound: 0,
    preemptiveUsed: false,
  };
}

function getBookName(bookId, bookMap) {
  return bookMap.get(bookId)?.name ?? BOOK_DEFS[bookId]?.name ?? STYLE_DEFS[bookId]?.name ?? bookId;
}

function isAlive(unit) {
  return unit.hp > 0;
}

function selectFrontmost(candidates) {
  const alive = candidates.filter(isAlive);
  if (alive.length === 0) return null;
  alive.sort((a, b) => a.slot - b.slot);
  return alive[0];
}

function selectLowestHpRatio(candidates) {
  const alive = candidates.filter(isAlive);
  if (alive.length === 0) return null;
  let best = alive[0];
  for (let i = 1; i < alive.length; i += 1) {
    const cur = alive[i];
    // 使用整数交叉相乘比较 cur.hp / cur.maxHp 与 best.hp / best.maxHp，避免浮点误差
    const left = BigInt(cur.hp) * BigInt(best.maxHp);
    const right = BigInt(best.hp) * BigInt(cur.maxHp);
    if (left < right || (left === right && cur.slot < best.slot)) {
      best = cur;
    }
  }
  return best;
}

function sortByTurnOrder(units, round) {
  const playerFirstOnTie = round % 2 === 1;
  return [...units].sort((a, b) => {
    const spdA = Math.max(1, a.spd);
    const spdB = Math.max(1, b.spd);
    if (spdB !== spdA) return spdB - spdA;
    if (a.slot !== b.slot) return a.slot - b.slot;
    if (a.side !== b.side) {
      if (playerFirstOnTie) {
        return a.side === 'player' ? -1 : 1;
      }
      return a.side === 'enemy' ? -1 : 1;
    }
    return 0;
  });
}

function computePhysicalDamage({
  atk,
  multBps,
  def,
  armorBreak = 0,
  ignoreDef = 0,
  dmgUpBps = 0,
  dmgDownBps = 0,
}) {
  const effectiveDef = Math.max(0, def - armorBreak - ignoreDef);
  const rawBaseBps = BigInt(atk) * BigInt(multBps) - BigInt(effectiveDef) * BigInt(BPS_ONE);
  const baseBps = rawBaseBps > BigInt(BPS_ONE) ? rawBaseBps : BigInt(BPS_ONE);

  const clampedUpBps = Math.min(MAX_DMG_UP_BPS, Math.max(0, dmgUpBps));
  const clampedDownBps = Math.min(MAX_DMG_DOWN_BPS, Math.max(0, dmgDownBps));

  const numerator =
    baseBps *
    BigInt(BPS_ONE + clampedUpBps) *
    BigInt(BPS_ONE - clampedDownBps);
  const denominator = BigInt(BPS_ONE) * BigInt(BPS_ONE) * BigInt(BPS_ONE);
  const floored = Number(numerator / denominator);
  const panelDamage = Math.max(1, floored);

  return {
    effectiveDef,
    clampedUpBps,
    clampedDownBps,
    panelDamage,
  };
}

function computeHealAmount(atk, multBps) {
  const raw = (BigInt(atk) * BigInt(multBps)) / BigInt(BPS_ONE);
  return Math.max(0, Number(raw));
}

function collectHpArray(playerUnits, enemyUnits) {
  return [...playerUnits, ...enemyUnits].map((u) => u.hp);
}

/**
 * 渡口残局战斗推演。
 *
 * @param {object} params
 * @param {Array<[string, number, string?]>} params.player 我方阵容快照
 * @param {Array<[string, number, string?]>} params.enemy 敌方阵容快照
 * @param {Array<object>} params.heroes 角色模板列表
 * @param {Array<object>} params.books 武学模板列表
 * @param {string|null} [params.equipTo=null] 装备目标角色 ID
 * @param {string|null} [params.book=null] 装备武学 ID
 * @returns {{ hp: number[], win: boolean, events: Array<object> }}
 */
export function resolveDuel({ player, enemy, heroes, books, equipTo = null, book = null }) {
  const heroMap = buildLookup(heroes, 'heroes');
  const bookMap = buildLookup(books, 'books');

  if (!Array.isArray(player) || !Array.isArray(enemy)) {
    throw new TypeError('player and enemy must be arrays');
  }

  // 克隆为内部可变状态，绝不改动输入快照
  const playerUnits = player.map((entry, idx) => createUnit(entry, 'player', idx, heroMap, bookMap));
  const enemyUnits = enemy.map((entry, idx) => createUnit(entry, 'enemy', idx, heroMap, bookMap));
  const allUnits = [...playerUnits, ...enemyUnits];

  if (equipTo != null && book != null) {
    if (!bookMap.has(book) && !BOOK_DEFS[book]) {
      throw new Error(`Unknown book id: ${book}`);
    }
    const targetUnit =
      playerUnits.find((u) => u.heroId === equipTo) ??
      enemyUnits.find((u) => u.heroId === equipTo);
    if (!targetUnit) {
      throw new Error(`equipTo hero not found in duel roster: ${equipTo}`);
    }
    if (!targetUnit.books.includes(book)) {
      targetUnit.books.push(book);
    }
  }

  const protectedAlly = playerUnits.find((u) => u.heroId === 'H03') ?? null;
  const ferryBoss = enemyUnits.find((u) => u.heroId === 'H05') ?? null;

  const events = [];
  let seqCounter = 0;
  let rootCounter = 0;
  let currentRootId = 0;
  let currentRootDerivedCount = 0;
  let battleEnded = false;
  let win = false;
  let abortedByOverflow = false;

  function emit(event) {
    const isRoot = event.type === 'action_start';
    if (isRoot) {
      rootCounter += 1;
      currentRootId = rootCounter;
      currentRootDerivedCount = 0;
    } else if (event.type !== 'battle_end' && event.type !== 'error') {
      currentRootDerivedCount += 1;
      if (currentRootDerivedCount > MAX_DERIVED_EVENTS_PER_ROOT) {
        abortedByOverflow = true;
        battleEnded = true;
        seqCounter += 1;
        const errEvt = {
          seq: seqCounter,
          round: event.round,
          rootId: currentRootId,
          parentSeq: event.parentSeq ?? null,
          type: 'error',
          reason: `单个根动作派生事件超过上限 ${MAX_DERIVED_EVENTS_PER_ROOT}，终止推演`,
        };
        events.push(errEvt);
        return errEvt;
      }
    }

    seqCounter += 1;
    const record = {
      seq: seqCounter,
      rootId: event.type === 'battle_end' ? null : currentRootId,
      parentSeq: null,
      ...event,
    };
    events.push(record);
    return record;
  }

  function getAllies(unit) {
    return unit.side === 'player' ? playerUnits : enemyUnits;
  }

  function getEnemies(unit) {
    return unit.side === 'player' ? enemyUnits : playerUnits;
  }

  function finishBattle(didWin, round, parentSeq, reason) {
    if (battleEnded) return;
    battleEnded = true;
    win = didWin;
    emit({
      round,
      parentSeq,
      type: 'battle_end',
      win: didWin,
      hp: collectHpArray(playerUnits, enemyUnits),
      reason,
    });
  }

  function checkImmediateStop(round, triggerSeq) {
    if (battleEnded) return true;

    const allEnemiesDead = enemyUnits.every((u) => !isAlive(u));
    const allPlayersDead = playerUnits.every((u) => !isAlive(u));
    const protectedDead = protectedAlly != null && !isAlive(protectedAlly);
    const bossDead = ferryBoss != null && !isAlive(ferryBoss);

    if (protectedDead) {
      finishBattle(
        false,
        round,
        triggerSeq,
        `${protectedAlly.name}倒地，未能撑过飞燕刺`
      );
      return true;
    }

    if (bossDead || allEnemiesDead) {
      const survivingNote = protectedAlly
        ? `${protectedAlly.name}存活（余${protectedAlly.hp}/${protectedAlly.maxHp}）`
        : '我方获胜';
      const defeatedName = ferryBoss ? ferryBoss.name : '敌方全体';
      finishBattle(true, round, triggerSeq, `${defeatedName}倒地，${survivingNote}`);
      return true;
    }

    if (allPlayersDead) {
      finishBattle(false, round, triggerSeq, '我方全员倒地');
      return true;
    }

    return false;
  }

  function resolveGuard({ intendedTarget, isSingleTarget, isActive, round, parentSeq }) {
    if (!isSingleTarget || !isActive) {
      return intendedTarget;
    }

    const allies = getAllies(intendedTarget);
    const guardHolders = allies
      .filter((u) => isAlive(u) && u !== intendedTarget && u.books.includes('S25'))
      .sort((a, b) => a.slot - b.slot);

    for (const guard of guardHolders) {
      const otherAliveAllies = allies.filter((u) => isAlive(u) && u !== guard);
      const lowestOther = selectLowestHpRatio(otherAliveAllies);
      const bookName = getBookName('S25', bookMap);

      if (lowestOther !== intendedTarget) {
        emit({
          round,
          parentSeq,
          type: 'guard_skip',
          guardId: guard.heroId,
          guardName: guard.name,
          protectedId: intendedTarget.heroId,
          protectedName: intendedTarget.name,
          sourceId: 'S25',
          sourceName: bookName,
          hp: guard.hp,
          maxHp: guard.maxHp,
          reason: `${intendedTarget.name}并非${guard.name}其余友军中当前气血比例最低者`,
        });
        continue;
      }

      // 舍身诀要求严格高于半血：hp * 2 > maxHp
      if (guard.hp * 2 > guard.maxHp) {
        emit({
          round,
          parentSeq,
          type: 'guard',
          guardId: guard.heroId,
          guardName: guard.name,
          protectedId: intendedTarget.heroId,
          protectedName: intendedTarget.name,
          sourceId: 'S25',
          sourceName: bookName,
          hp: guard.hp,
          maxHp: guard.maxHp,
          reason: `${guard.name} ${guard.hp}/${guard.maxHp}，高于一半，代替最低血友军${intendedTarget.name}承受单体主动攻击`,
        });
        return guard;
      }

      const halfDesc = guard.hp * 2 === guard.maxHp ? '恰好半血' : '低于半血';
      emit({
        round,
        parentSeq,
        type: 'guard_skip',
        guardId: guard.heroId,
        guardName: guard.name,
        protectedId: intendedTarget.heroId,
        protectedName: intendedTarget.name,
        sourceId: 'S25',
        sourceName: bookName,
        hp: guard.hp,
        maxHp: guard.maxHp,
        reason: `${guard.name}${halfDesc}，${bookName}需高于半血`,
      });
    }

    return intendedTarget;
  }

  function applyDamageHit({
    attacker,
    target,
    sourceId,
    sourceName,
    multBps,
    isActive,
    isCounter,
    round,
    parentSeq,
    hitIndex,
    totalHits,
    reason,
  }) {
    if (battleEnded) return null;

    let dmgUpBps = 0;
    const dmgUpSources = [];
    let dmgDownBps = 0;
    const dmgDownSources = [];

    // 主动攻击增伤：剑心（沈孤舟）
    if (isActive && attacker.heroId === 'H01' && attacker.swordHeartStacks > 0) {
      const bonus = attacker.swordHeartStacks * TRAIT_DEFS.H01.perStackBps;
      dmgUpBps += bonus;
      dmgUpSources.push({
        sourceId: TRAIT_DEFS.H01.id,
        sourceName: TRAIT_DEFS.H01.name,
        bps: bonus,
      });
    }

    // 主动攻击增伤：寻隙（闻七，第2轮起打当前血比低于30%目标增伤15%）
    if (
      isActive &&
      attacker.heroId === 'H05' &&
      round >= TRAIT_DEFS.H05.minRound &&
      target.hp * 100 < target.maxHp * TRAIT_DEFS.H05.hpRatioThresholdPct
    ) {
      dmgUpBps += TRAIT_DEFS.H05.dmgUpBps;
      dmgUpSources.push({
        sourceId: TRAIT_DEFS.H05.id,
        sourceName: TRAIT_DEFS.H05.name,
        bps: TRAIT_DEFS.H05.dmgUpBps,
      });
    }

    // 直接受伤减伤：铁布衫（S09）
    if (isActive && target.books.includes('S09')) {
      dmgDownBps += BOOK_DEFS.S09.directDmgDownBps;
      dmgDownSources.push({
        sourceId: 'S09',
        sourceName: getBookName('S09', bookMap),
        bps: BOOK_DEFS.S09.directDmgDownBps,
      });
    }

    const calc = computePhysicalDamage({
      atk: attacker.atk,
      multBps,
      def: target.def,
      dmgUpBps,
      dmgDownBps,
    });

    // 先耗盾，再扣血
    const shieldBefore = target.shield;
    const shieldAbsorb = Math.min(target.shield, calc.panelDamage);
    target.shield -= shieldAbsorb;
    const remaining = calc.panelDamage - shieldAbsorb;

    const hpBefore = target.hp;
    const actualDamage = Math.min(hpBefore, remaining);
    const overflow = remaining - actualDamage;
    target.hp = hpBefore - actualDamage;

    const dmgEvt = emit({
      round,
      parentSeq,
      type: 'damage',
      attackerId: attacker.heroId,
      attackerName: attacker.name,
      targetId: target.heroId,
      targetName: target.name,
      sourceId,
      sourceName,
      isActive,
      isCounter,
      hitIndex,
      totalHits,
      atk: attacker.atk,
      multBps,
      def: target.def,
      effectiveDef: calc.effectiveDef,
      dmgUpBps: calc.clampedUpBps,
      dmgDownBps: calc.clampedDownBps,
      dmgUpSources,
      dmgDownSources,
      panelDamage: calc.panelDamage,
      shieldBefore,
      shieldAbsorb,
      actualDamage,
      overflow,
      hpBefore,
      hpAfter: target.hp,
      maxHp: target.maxHp,
      reason,
    });

    if (abortedByOverflow) return null;

    // 判死
    if (target.hp === 0) {
      const koEvt = emit({
        round,
        parentSeq: dmgEvt.seq,
        type: 'ko',
        targetId: target.heroId,
        targetName: target.name,
        attackerId: attacker.heroId,
        attackerName: attacker.name,
        sourceId,
        sourceName,
        hpBefore,
        hpAfter: 0,
        actualDamage,
        overflow,
        reason: `${target.name}受${attacker.name}「${sourceName}」伤害倒地`,
      });
      if (checkImmediateStop(round, koEvt.seq)) {
        return dmgEvt;
      }
    }

    // 主动命中后：剑心叠层（被盾吸收仍算命中）
    if (
      isActive &&
      attacker.heroId === 'H01' &&
      isAlive(attacker) &&
      attacker.swordHeartStacks < TRAIT_DEFS.H01.maxStacks
    ) {
      attacker.swordHeartStacks += 1;
      emit({
        round,
        parentSeq: dmgEvt.seq,
        type: 'trait_stack',
        actorId: attacker.heroId,
        actorName: attacker.name,
        sourceId: TRAIT_DEFS.H01.id,
        sourceName: TRAIT_DEFS.H01.name,
        stacks: attacker.swordHeartStacks,
        maxStacks: TRAIT_DEFS.H01.maxStacks,
        reason: `${attacker.name}主动攻击命中，${TRAIT_DEFS.H01.name}叠至第${attacker.swordHeartStacks}/${TRAIT_DEFS.H01.maxStacks}层`,
      });
    }

    // 受击者反击：贺山天赋「以牙还牙」（受直接主动伤害且存活，每轮至多3次，不触发代受与再反击）
    if (
      isActive &&
      actualDamage > 0 &&
      target.heroId === 'H02' &&
      isAlive(target) &&
      isAlive(attacker) &&
      !battleEnded
    ) {
      const traitDef = TRAIT_DEFS.H02;
      if (target.counterUsedThisRound < traitDef.maxPerRound) {
        target.counterUsedThisRound += 1;
        const previewCalc = computePhysicalDamage({
          atk: target.atk,
          multBps: traitDef.counterMultBps,
          def: attacker.def,
        });
        const counterEvt = emit({
          round,
          parentSeq: dmgEvt.seq,
          type: 'counter',
          attackerId: target.heroId,
          attackerName: target.name,
          targetId: attacker.heroId,
          targetName: attacker.name,
          sourceId: traitDef.id,
          sourceName: traitDef.name,
          count: target.counterUsedThisRound,
          maxCount: traitDef.maxPerRound,
          atk: target.atk,
          multBps: traitDef.counterMultBps,
          def: attacker.def,
          panelDamage: previewCalc.panelDamage,
          reason: `${target.name}受直接主动伤害存活，触发${traitDef.name}第${target.counterUsedThisRound}/${traitDef.maxPerRound}次`,
        });
        if (!abortedByOverflow) {
          applyDamageHit({
            attacker: target,
            target: attacker,
            sourceId: traitDef.id,
            sourceName: traitDef.name,
            multBps: traitDef.counterMultBps,
            isActive: false,
            isCounter: true,
            round,
            parentSeq: counterEvt.seq,
            hitIndex: 1,
            totalHits: 1,
            reason: `${target.name}「${traitDef.name}」反击来源${attacker.name}`,
          });
        }
      }
    }

    return dmgEvt;
  }

  function applySelfShield(unit, amount, sourceId, sourceName, round, parentSeq) {
    if (!isAlive(unit) || battleEnded) return;
    const maxShield = Math.floor(unit.maxHp / 2);
    const shieldBefore = unit.shield;
    unit.shield = Math.min(maxShield, unit.shield + amount);
    const gained = unit.shield - shieldBefore;
    emit({
      round,
      parentSeq,
      type: 'shield',
      actorId: unit.heroId,
      actorName: unit.name,
      targetId: unit.heroId,
      targetName: unit.name,
      sourceId,
      sourceName,
      amount,
      gained,
      shieldBefore,
      shieldAfter: unit.shield,
      maxShield,
      reason: `${unit.name}释放「${sourceName}」获得护盾`,
    });
  }

  function applyHealLowestAlly(healer, multBps, sourceId, sourceName, round, parentSeq) {
    if (!isAlive(healer) || battleEnded) return;
    const target = selectLowestHpRatio(getAllies(healer));
    if (!target) return;
    const rawHeal = computeHealAmount(healer.atk, multBps);
    const hpBefore = target.hp;
    target.hp = Math.min(target.maxHp, hpBefore + rawHeal);
    const actualHeal = target.hp - hpBefore;
    emit({
      round,
      parentSeq,
      type: 'heal',
      actorId: healer.heroId,
      actorName: healer.name,
      targetId: target.heroId,
      targetName: target.name,
      sourceId,
      sourceName,
      atk: healer.atk,
      multBps,
      rawHeal,
      actualHeal,
      hpBefore,
      hpAfter: target.hp,
      maxHp: target.maxHp,
      reason: `${healer.name}「${sourceName}」治疗队内气血比例最低友方${target.name}`,
    });
  }

  function selectTargetByRule(actor, targetRule) {
    const enemies = getEnemies(actor);
    if (targetRule === 'lowest_hp_ratio_enemy') {
      const target = selectLowestHpRatio(enemies);
      return {
        target,
        reason: '队内气血比例最低',
      };
    }
    const target = selectFrontmost(enemies);
    return {
      target,
      reason: '敌方首位存活目标',
    };
  }

  function executeAttackAction({
    actor,
    skillId,
    skillName,
    targetRule,
    hits,
    multBps,
    isSingleTarget,
    isPreemptive,
    round,
    actionReason,
    selfShield = 0,
    healLowestAllyBps = 0,
  }) {
    if (!isAlive(actor) || battleEnded) return;

    const { target: intendedTarget, reason: targetReason } = selectTargetByRule(actor, targetRule);
    if (!intendedTarget) return;

    const actionEvt = emit({
      round,
      parentSeq: null,
      type: 'action_start',
      actorId: actor.heroId,
      actorName: actor.name,
      side: actor.side,
      skillId,
      skillName,
      hits,
      multBps,
      isPreemptive,
      reason: actionReason,
    });
    if (abortedByOverflow) return;

    const lockEvt = emit({
      round,
      parentSeq: actionEvt.seq,
      type: 'target',
      actorId: actor.heroId,
      actorName: actor.name,
      targetId: intendedTarget.heroId,
      targetName: intendedTarget.name,
      hp: intendedTarget.hp,
      maxHp: intendedTarget.maxHp,
      reason: targetReason,
    });
    if (abortedByOverflow) return;

    for (let hitIndex = 1; hitIndex <= hits; hitIndex += 1) {
      if (battleEnded) break;
      // 施招者死亡终止后续段，原目标死亡不转火
      if (!isAlive(actor) || !isAlive(intendedTarget)) break;

      const hitEvt = emit({
        round,
        parentSeq: actionEvt.seq,
        type: 'hit_start',
        actorId: actor.heroId,
        actorName: actor.name,
        skillId,
        skillName,
        hitIndex,
        totalHits: hits,
        intendedTargetId: intendedTarget.heroId,
        intendedTargetName: intendedTarget.name,
        targetReason,
        reason: `${actor.name}「${skillName}」第${hitIndex}/${hits}段，意向锁定${intendedTarget.name}（${targetReason}）`,
      });
      if (abortedByOverflow) break;

      const actualTarget = resolveGuard({
        intendedTarget,
        isSingleTarget,
        isActive: true,
        round,
        parentSeq: hitEvt.seq,
      });
      if (abortedByOverflow) break;

      const hitReason =
        actualTarget === intendedTarget
          ? `${actor.name}「${skillName}」第${hitIndex}/${hits}段命中锁定目标${actualTarget.name}`
          : `${actualTarget.name}代${intendedTarget.name}承受${actor.name}「${skillName}」第${hitIndex}/${hits}段`;

      applyDamageHit({
        attacker: actor,
        target: actualTarget,
        sourceId: skillId,
        sourceName: skillName,
        multBps,
        isActive: true,
        isCounter: false,
        round,
        parentSeq: hitEvt.seq,
        hitIndex,
        totalHits: hits,
        reason: hitReason,
      });
    }

    if (battleEnded) return;

    // 施术者存活时结算技能附带护盾或治疗
    if (selfShield > 0 && isAlive(actor)) {
      applySelfShield(actor, selfShield, skillId, skillName, round, actionEvt.seq);
    }
    if (healLowestAllyBps > 0 && isAlive(actor)) {
      applyHealLowestAlly(actor, healLowestAllyBps, skillId, skillName, round, actionEvt.seq);
    }

    // 行动结束天赋：叶岚「回春」
    if (!isPreemptive && actor.heroId === 'H03' && isAlive(actor) && !battleEnded) {
      applyHealLowestAlly(
        actor,
        TRAIT_DEFS.H03.endActionHealBps,
        TRAIT_DEFS.H03.id,
        TRAIT_DEFS.H03.name,
        round,
        actionEvt.seq
      );
    }

    // 渡口特殊终止条件：闻七「飞燕刺」本次攻击完成即停
    if (!battleEnded && actor.side === 'enemy' && skillId === 'S03') {
      const survived = protectedAlly ? isAlive(protectedAlly) : playerUnits.some(isAlive);
      const endReason = survived
        ? protectedAlly
          ? `${skillName}三段结束，${protectedAlly.name}存活（余${protectedAlly.hp}/${protectedAlly.maxHp}）`
          : `${skillName}结束，我方存活`
        : `${protectedAlly?.name ?? '目标'}倒地`;
      finishBattle(survived, round, actionEvt.seq, endReason);
    }
  }

  // 第 0 轮：开战前先制（破军刀法 S26）按速度降序处理
  const preemptiveOrder = sortByTurnOrder(
    allUnits.filter((u) => isAlive(u) && u.books.includes('S26')),
    0
  );
  for (const actor of preemptiveOrder) {
    if (battleEnded) break;
    if (!isAlive(actor) || actor.preemptiveUsed) continue;
    actor.preemptiveUsed = true;
    const def = BOOK_DEFS.S26;
    executeAttackAction({
      actor,
      skillId: 'S26',
      skillName: getBookName('S26', bookMap),
      targetRule: def.targetRule,
      hits: def.hits,
      multBps: def.multBps,
      isSingleTarget: def.isSingleTarget,
      isPreemptive: true,
      round: 0,
      actionReason: `开战先制，${actor.name}速度${actor.spd}发动「${getBookName('S26', bookMap)}」`,
    });
  }

  // 第 1 轮起正常行动（渡口残局通常在第 1 轮飞燕刺结束或目标倒地时收束）
  for (let round = 1; round <= MAX_ROUNDS && !battleEnded; round += 1) {
    // 每轮重置每轮上限
    for (const unit of allUnits) {
      unit.counterUsedThisRound = 0;
    }

    const turnOrder = sortByTurnOrder(allUnits.filter(isAlive), round);
    for (const actor of turnOrder) {
      if (battleEnded) break;
      if (!isAlive(actor)) continue;

      if (round % 2 === 1) {
        const styleDef = STYLE_DEFS[actor.styleId] ?? {
          id: actor.styleId,
          name: actor.styleName,
          targetRule: 'frontmost_enemy',
          hits: 1,
          multBps: 10000,
          isSingleTarget: true,
        };
        executeAttackAction({
          actor,
          skillId: styleDef.id,
          skillName: getBookName(styleDef.id, bookMap),
          targetRule: styleDef.targetRule,
          hits: styleDef.hits,
          multBps: styleDef.multBps,
          isSingleTarget: styleDef.isSingleTarget,
          isPreemptive: false,
          round,
          actionReason: `第${round}轮（奇数轮），${actor.name}速度${actor.spd}释放套路「${getBookName(styleDef.id, bookMap)}」`,
          selfShield: styleDef.selfShield ?? 0,
          healLowestAllyBps: styleDef.healLowestAllyBps ?? 0,
        });
      } else {
        executeAttackAction({
          actor,
          skillId: 'BASIC',
          skillName: '普攻',
          targetRule: 'frontmost_enemy',
          hits: 1,
          multBps: 10000,
          isSingleTarget: true,
          isPreemptive: false,
          round,
          actionReason: `第${round}轮（偶数轮），${actor.name}速度${actor.spd}发动普攻`,
        });
      }
    }
  }

  // 若走满最大轮数仍未结束，按剩余气血总和占比交叉相乘判定
  if (!battleEnded && !abortedByOverflow) {
    const pHp = BigInt(playerUnits.reduce((s, u) => s + u.hp, 0));
    const pMax = BigInt(playerUnits.reduce((s, u) => s + u.maxHp, 0));
    const eHp = BigInt(enemyUnits.reduce((s, u) => s + u.hp, 0));
    const eMax = BigInt(enemyUnits.reduce((s, u) => s + u.maxHp, 0));
    const didWin = pHp * eMax > eHp * pMax;
    finishBattle(didWin, MAX_ROUNDS, null, `第${MAX_ROUNDS}轮结束，按双方气血比例结算`);
  }

  return {
    hp: collectHpArray(playerUnits, enemyUnits),
    win,
    events,
  };
}
