// 渡口残局战报格式化模块（原生 ES Module，无外部依赖）

function padRound(round) {
  return String(round ?? 0).padStart(2, '0');
}

function padSeq(seq) {
  return `#${String(seq ?? 0).padStart(3, '0')}`;
}

function formatPct(bps) {
  if (bps % 100 === 0) {
    return `${bps / 100}%`;
  }
  return `${(bps / 100).toFixed(2).replace(/\.?0+$/, '')}%`;
}

function formatFormula(evt) {
  const atkPart =
    evt.multBps === 10000
      ? `攻击${evt.atk}`
      : `攻击${evt.atk} × ${formatPct(evt.multBps)}`;
  const base = `${atkPart} − 防御${evt.effectiveDef}`;

  const mods = [];
  if (Array.isArray(evt.dmgUpSources)) {
    for (const src of evt.dmgUpSources) {
      mods.push(`${src.sourceName}增伤${formatPct(src.bps)}`);
    }
  }
  if (Array.isArray(evt.dmgDownSources)) {
    for (const src of evt.dmgDownSources) {
      mods.push(`${src.sourceName}减伤${formatPct(src.bps)}`);
    }
  }

  return mods.length > 0 ? `${base}，${mods.join('，')}` : base;
}

function formatEventLine(evt) {
  const tag = padSeq(evt.seq);

  switch (evt.type) {
    case 'action_start': {
      const kind = evt.isPreemptive
        ? '先制'
        : evt.hits > 1
          ? `${evt.hits}段`
          : '主动';
      return `${padRound(evt.round)}轮 · ${evt.actorName} · ${evt.skillName}（${kind}）  ${tag}`;
    }

    case 'target':
      return `  锁定  ${evt.targetName} ${evt.hp}/${evt.maxHp}，${evt.reason}  ${tag}`;

    case 'hit_start':
      return `${padRound(evt.round)}轮 · ${evt.actorName} · ${evt.skillName}  ${evt.hitIndex}/${evt.totalHits}  ${tag}`;

    case 'guard':
      return `  代受  ${evt.sourceName}，${evt.guardName} ${evt.hp}/${evt.maxHp}，高于一半，代替${evt.protectedName}承受  ${tag}`;

    case 'guard_skip':
      return `  未触发  ${evt.sourceName}，${evt.guardName} ${evt.hp}/${evt.maxHp}，${evt.reason}  ${tag}`;

    case 'damage': {
      const prefix = evt.isCounter ? '反击 · ' : '';
      const formula = formatFormula(evt);
      const breakdown = [
        `面板${evt.panelDamage}`,
        evt.shieldAbsorb > 0 ? `吸收${evt.shieldAbsorb}` : null,
        `实扣${evt.actualDamage}`,
        evt.overflow > 0 ? `溢出${evt.overflow}` : null,
      ]
        .filter(Boolean)
        .join('，');
      return `  实扣  ${evt.targetName} ${evt.hpBefore} → ${evt.hpAfter}，${prefix}${formula}（${breakdown}）  ${tag}`;
    }

    case 'counter':
      return `  反击  ${evt.attackerName} · ${evt.sourceName} 第${evt.count}/${evt.maxCount}次，${evt.atk} × ${formatPct(evt.multBps)} − ${evt.def} = ${evt.panelDamage}  ${tag}`;

    case 'ko':
      return `  倒地  ${evt.targetName} ${evt.hpBefore} → ${evt.hpAfter}，实扣${evt.actualDamage}，溢出${evt.overflow}（来源：${evt.attackerName} · ${evt.sourceName}）  ${tag}`;

    case 'trait_stack':
      return `  天赋  ${evt.actorName} · ${evt.sourceName} 第${evt.stacks}/${evt.maxStacks}层  ${tag}`;

    case 'shield':
      return `  护盾  ${evt.targetName} +${evt.gained}（当前${evt.shieldAfter}/${evt.maxShield}，来源：${evt.sourceName}）  ${tag}`;

    case 'heal':
      return `  治疗  ${evt.actorName} → ${evt.targetName} ${evt.hpBefore} → ${evt.hpAfter}，实疗${evt.actualHeal}（来源：${evt.sourceName}）  ${tag}`;

    case 'error':
      return `  异常  ${evt.reason}  ${tag}`;

    case 'battle_end': {
      const outcome = evt.win ? '胜' : '败';
      return `结算 · ${outcome}：${evt.reason}  ${tag}`;
    }

    default:
      return `  事件  ${evt.type}${evt.reason ? `：${evt.reason}` : ''}  ${tag}`;
  }
}

/**
 * 将推演事件序列格式化为逐行可读的中文战报文本。
 *
 * @param {Array<object>} events resolveDuel 返回的事件数组
 * @returns {string}
 */
export function formatReport(events) {
  if (!Array.isArray(events) || events.length === 0) {
    return '';
  }
  return events.map(formatEventLine).join('\n');
}
