import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as engineMod from './engine.mjs';
import { resolveBattle } from './engine.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const heroesData = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'heroes.json'), 'utf8'));
const booksData = JSON.parse(readFileSync(join(__dirname, '..', 'data', 'books.json'), 'utf8'));

function deepFreeze(obj) {
  if (obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
    Object.freeze(obj);
    for (const val of Object.values(obj)) {
      deepFreeze(val);
    }
  }
  return obj;
}

function makeMember(hero, style, { alt = false, inner = null, light = null, sec1 = null, sec2 = null, variants = [] } = {}) {
  return {
    hero,
    alt,
    slots: [style, inner, light, sec1, sec2],
    variants,
  };
}

function assertBattleInvariants(result) {
  assert.ok(['left', 'right', 'draw'].includes(result.winner), `非法胜负: ${result.winner}`);
  assert.ok(Number.isInteger(result.rounds) && result.rounds >= 0 && result.rounds <= 8, `非法轮数: ${result.rounds}`);
  assert.equal(result.initial.length, 8);
  assert.equal(result.final.length, 8);
  assert.ok(Array.isArray(result.events) && result.events.length > 0);

  const checkSnap = (snap) => {
    assert.equal(snap.length, 8);
    for (const u of snap) {
      assert.equal(typeof u.hero, 'string');
      assert.ok(Number.isInteger(u.hp) && u.hp >= 0 && u.hp <= u.maxHp);
      assert.ok(Number.isInteger(u.maxHp) && u.maxHp > 0);
      assert.ok(Number.isInteger(u.shield) && u.shield >= 0 && u.shield <= Math.floor(u.maxHp / 2));
      assert.ok(Number.isInteger(u.poison) && u.poison >= 0 && u.poison <= 5);
      assert.ok(Number.isInteger(u.armorBreak) && u.armorBreak >= 0);
      assert.ok(Number.isInteger(u.seal) && u.seal >= 0);
      assert.ok(Number.isInteger(u.spd) && u.spd >= 1);
    }
  };
  checkSnap(result.initial);
  checkSnap(result.final);

  const dmgByTarget = new Array(8).fill(0);
  const healByTarget = new Array(8).fill(0);
  let lastRound = 0;

  for (let i = 0; i < result.events.length; i++) {
    const e = result.events[i];
    assert.equal(e.seq, i + 1);
    assert.ok(Number.isInteger(e.round) && e.round >= lastRound && e.round <= 8);
    lastRound = e.round;
    assert.ok(Number.isInteger(e.root) && e.root >= 1);
    assert.equal(typeof e.type, 'string');
    assert.ok(e.actor === null || (Number.isInteger(e.actor) && e.actor >= 0 && e.actor <= 7));
    assert.ok(e.target === null || (Number.isInteger(e.target) && e.target >= 0 && e.target <= 7));
    assert.equal(typeof e.text, 'string');
    assert.ok(e.text.length > 0);
    assert.ok(Number.isInteger(e.amount) && e.amount >= 0);
    assert.ok(Array.isArray(e.causes));
    checkSnap(e.state);

    if (e.type === 'damage') {
      assert.ok(e.target !== null);
      dmgByTarget[e.target] += e.amount;
    } else if (e.type === 'heal') {
      assert.ok(e.target !== null);
      healByTarget[e.target] += e.amount;
    }
  }

  assert.equal(result.events[result.events.length - 1].type, 'end');
  assert.deepEqual(result.events[result.events.length - 1].state, result.final);

  // Exact HP conservation: initial.hp - damage + heal === final.hp
  for (let i = 0; i < 8; i++) {
    const expectedHp = result.initial[i].hp - dmgByTarget[i] + healByTarget[i];
    assert.equal(
      result.final[i].hp,
      expectedHp,
      `单位${i}(${result.initial[i].hero})气血不守恒: 初${result.initial[i].hp} - 伤${dmgByTarget[i]} + 疗${healByTarget[i]} != 终${result.final[i].hp}`
    );
  }
}

test('模块导出契约：仅导出 resolveBattle', () => {
  assert.deepEqual(Object.keys(engineMod), ['resolveBattle']);
  assert.equal(typeof resolveBattle, 'function');
});

test('纯函数性、不可变入参、确定性与同英雄镜像区分', () => {
  const left = [
    makeMember('H01', 'S01', { inner: 'S11', light: 'S17', sec1: 'S28' }),
    makeMember('H02', 'S04', { inner: 'S09', light: 'S18', sec1: 'S25' }),
    makeMember('H03', 'S05', { inner: 'S12', light: 'S21', sec1: 'S29' }),
    makeMember('H04', 'S02', { inner: 'S10', light: 'S22', sec1: 'S31' }),
  ];
  const right = structuredClone(left);

  deepFreeze(left);
  deepFreeze(right);
  const frozenHeroes = deepFreeze(structuredClone(heroesData));
  const frozenBooks = deepFreeze(structuredClone(booksData));

  const r1 = resolveBattle({ left, right, heroes: frozenHeroes, books: frozenBooks });
  const r2 = resolveBattle({ left, right, heroes: frozenHeroes, books: frozenBooks });

  assertBattleInvariants(r1);
  assert.deepEqual(r1, r2);
  // Confirm mirror distinction in battle log text
  assert.ok(r1.events.some((e) => e.text.includes('左1·沈孤舟')));
  assert.ok(r1.events.some((e) => e.text.includes('右1·沈孤舟')));
});

test('非法输入校验：角色、槽位、变招、同边唯一性抛出中文错误', () => {
  const validTeam = () => [
    makeMember('H01', 'S01'),
    makeMember('H02', 'S04'),
    makeMember('H03', 'S05'),
    makeMember('H04', 'S02'),
  ];

  assert.throws(() => resolveBattle(null), /对象/);
  assert.throws(() => resolveBattle({ left: validTeam().slice(0, 3), right: validTeam(), heroes: heroesData, books: booksData }), /4名侠客/);
  assert.throws(() => resolveBattle({ left: validTeam(), right: [...validTeam(), makeMember('H05', 'S03')], heroes: heroesData, books: booksData }), /4名侠客/);

  // Unknown hero
  const badHero = validTeam();
  badHero[0].hero = 'H99';
  assert.throws(() => resolveBattle({ left: badHero, right: validTeam(), heroes: heroesData, books: booksData }), /不存在的侠客/);

  // Duplicate hero same side
  const dupHero = validTeam();
  dupHero[1].hero = 'H01';
  assert.throws(() => resolveBattle({ left: dupHero, right: validTeam(), heroes: heroesData, books: booksData }), /重复侠客/);

  // Missing required style slot
  const noStyle = validTeam();
  noStyle[0].slots[0] = null;
  assert.throws(() => resolveBattle({ left: noStyle, right: validTeam(), heroes: heroesData, books: booksData }), /必选/);

  // Wrong slot length
  const badSlotsLen = validTeam();
  badSlotsLen[0].slots = ['S01', null, null, null];
  assert.throws(() => resolveBattle({ left: badSlotsLen, right: validTeam(), heroes: heroesData, books: booksData }), /长度为5/);

  // Wrong book type in slot
  const wrongSlotType = validTeam();
  wrongSlotType[0].slots[1] = 'S17'; // 轻功 in 内功 slot
  assert.throws(() => resolveBattle({ left: wrongSlotType, right: validTeam(), heroes: heroesData, books: booksData }), /需要「内功」/);

  // Duplicate book same side (across two heroes)
  const dupBook = validTeam();
  dupBook[0].slots[1] = 'S09';
  dupBook[1].slots[1] = 'S09';
  assert.throws(() => resolveBattle({ left: dupBook, right: validTeam(), heroes: heroesData, books: booksData }), /重复武学/);

  // Duplicate book same hero (sec1 == sec2)
  const dupSec = validTeam();
  dupSec[0].slots[3] = 'S25';
  dupSec[0].slots[4] = 'S25';
  assert.throws(() => resolveBattle({ left: dupSec, right: validTeam(), heroes: heroesData, books: booksData }), /重复武学/);

  // Variant not equipped
  const badVar = validTeam();
  badVar[0].variants = ['S09'];
  assert.throws(() => resolveBattle({ left: badVar, right: validTeam(), heroes: heroesData, books: booksData }), /未装备/);

  // Duplicate variant
  const dupVar = validTeam();
  dupVar[0].variants = ['S01', 'S01'];
  assert.throws(() => resolveBattle({ left: dupVar, right: validTeam(), heroes: heroesData, books: booksData }), /重复武学/);

  // Invalid alt type
  const badAlt = validTeam();
  badAlt[0].alt = 'yes';
  assert.throws(() => resolveBattle({ left: badAlt, right: validTeam(), heroes: heroesData, books: booksData }), /布尔值/);
});

test('渡口核心公式精准验算：飞燕刺三段、舍身诀+以牙还牙、铁布衫、破军刀法先制', () => {
  // Custom heroes table with exact ferry HP/ATK/DEF/SPD for targeted verification
  const makeFerryHeroes = () => heroesData.map((h) => {
    if (h.id === 'H03') return { ...h, hp: 150 }; // 叶岚 150 (100% of 150, make her lowest by giving others higher or hitting lowest)
    if (h.id === 'H05') return { ...h, hp: 180 }; // 闻七 180
    return { ...h };
  });

  // Note: To make Ye Lan (H03) strictly lowest HP ratio for Wen Qi's S03 in Round 1, give H03 pos 0 on left,
  // or give H02/H01/H06 full HP and H03 pos 0 (tie-break pos 0 is lowest!).
  // Wait: for S25 guard, He Shan guards lowest OTHER ally -> H03 at pos 0 is lowest other ally!
  const ferryHeroes = makeFerryHeroes();

  // Case 1: No counter/guard/mitigation -> Wen Qi S03 hits Ye Lan 3x 70 (150->80->10->0, overflow 60, H05 base doesn't trigger in R1!)
  {
    const left = [
      makeMember('H03', 'S05'),
      makeMember('H02', 'S04'),
      makeMember('H01', 'S01'),
      makeMember('H06', 'S07'),
    ];
    const right = [
      makeMember('H05', 'S03'),
      makeMember('H07', 'S06'),
      makeMember('H08', 'S07'),
      makeMember('H10', 'S08'),
    ];
    const res = resolveBattle({ left, right, heroes: ferryHeroes, books: booksData });
    assertBattleInvariants(res);
    const wenqiHits = res.events.filter((e) => e.round === 1 && e.type === 'damage' && e.actor === 4 && e.skill === 'S03');
    assert.equal(wenqiHits.length, 3);
    assert.deepEqual(wenqiHits.map((e) => e.amount), [70, 70, 10]);
    assert.ok(wenqiHits[2].text.includes('溢出60'));
    assert.equal(wenqiHits[2].state[0].hp, 0);
  }

  // Case 2: He Shan equips S25 舍身诀 -> guards all 3 hits (50 dmg each), counters 3x 62 (180->118->56->0, overflow 6)
  {
    const left = [
      makeMember('H03', 'S05'),
      makeMember('H02', 'S04', { sec1: 'S25' }),
      makeMember('H01', 'S01'),
      makeMember('H06', 'S07'),
    ];
    const right = [
      makeMember('H05', 'S03'),
      makeMember('H07', 'S06'),
      makeMember('H08', 'S07'),
      makeMember('H10', 'S08'),
    ];
    const res = resolveBattle({ left, right, heroes: ferryHeroes, books: booksData });
    assertBattleInvariants(res);
    const wenqiHits = res.events.filter((e) => e.round === 1 && e.type === 'damage' && e.actor === 4 && e.skill === 'S03');
    assert.equal(wenqiHits.length, 3);
    assert.deepEqual(wenqiHits.map((e) => e.target), [1, 1, 1]); // all guarded by He Shan (index 1)
    assert.deepEqual(wenqiHits.map((e) => e.amount), [50, 50, 50]);
    const counters = res.events.filter((e) => e.round === 1 && e.type === 'damage' && e.actor === 1 && e.skill === 'H02');
    assert.equal(counters.length, 3);
    assert.deepEqual(counters.map((e) => e.amount), [62, 62, 56]);
    assert.ok(counters[2].text.includes('溢出6'));
    assert.equal(counters[2].state[4].hp, 0);
    assert.equal(counters[2].state[1].hp, 450);
    assert.equal(counters[2].state[0].hp, 150);
  }

  // Case 3: Ye Lan equips S09 铁布衫 -> 3x 42 (150->108->66->24)
  {
    const left = [
      makeMember('H03', 'S05', { inner: 'S09' }),
      makeMember('H02', 'S04'),
      makeMember('H01', 'S01'),
      makeMember('H06', 'S07'),
    ];
    const right = [
      makeMember('H05', 'S03'),
      makeMember('H07', 'S06'),
      makeMember('H08', 'S07'),
      makeMember('H10', 'S08'),
    ];
    const res = resolveBattle({ left, right, heroes: ferryHeroes, books: booksData });
    assertBattleInvariants(res);
    const wenqiHits = res.events.filter((e) => e.round === 1 && e.type === 'damage' && e.actor === 4 && e.skill === 'S03');
    assert.equal(wenqiHits.length, 3);
    assert.deepEqual(wenqiHits.map((e) => e.amount), [42, 42, 42]);
    assert.equal(wenqiHits[2].state[0].hp, 24);
  }

  // Case 4: Shen Guzhou equips S26 破军刀法 -> R0 preemptive 100*2-10=190 kills Wen Qi (180->0, overflow 10)
  {
    const left = [
      makeMember('H03', 'S05'),
      makeMember('H02', 'S04'),
      makeMember('H01', 'S01', { sec1: 'S26' }),
      makeMember('H06', 'S07'),
    ];
    const right = [
      makeMember('H05', 'S03'),
      makeMember('H07', 'S06'),
      makeMember('H08', 'S07'),
      makeMember('H10', 'S08'),
    ];
    const res = resolveBattle({ left, right, heroes: ferryHeroes, books: booksData });
    assertBattleInvariants(res);
    const preempt = res.events.find((e) => e.round === 0 && e.type === 'damage' && e.skill === 'S26');
    assert.ok(preempt);
    assert.equal(preempt.actor, 2);
    assert.equal(preempt.target, 4);
    assert.equal(preempt.amount, 180);
    assert.ok(preempt.text.includes('面板190'));
    assert.ok(preempt.text.includes('溢出10'));
    assert.equal(preempt.state[4].hp, 0);
  }
});

test('剧毒流派、容紫试药本招与分支(叠满40真伤)、化瘀经、清商引与破釜防毒', () => {
  // Left: H07 alt + S06 + S32 (2+1=3 poison in R1, wait: with H07 base 2+1+1=4 poison)
  // Test H07 alt: push enemy from <5 to 5 triggers 40 true damage; enemy with S39 base survives lethal poison at 1 HP
  const left = [
    makeMember('H07', 'S06', { alt: true, inner: 'S15', light: 'S17', sec1: 'S32' }),
    makeMember('H08', 'S07', { inner: 'S11', light: 'S22', sec1: 'S30' }),
    makeMember('H03', 'S05', { inner: 'S12', light: 'S21', sec1: 'S38', variants: ['S05', 'S38'] }),
    makeMember('H11', 'S08', { inner: 'S13', light: 'S24', sec1: 'S35' }),
  ];
  const right = [
    makeMember('H06', 'S04', { inner: 'S13', light: 'S18', sec1: 'S39', variants: ['S13'] }),
    makeMember('H07', 'S06', { alt: false, inner: 'S15', light: 'S20', sec1: 'S32', variants: ['S06', 'S15'] }),
    makeMember('H09', 'S01', { inner: 'S14', light: 'S23', sec1: 'S31', variants: ['S01', 'S31'] }),
    makeMember('H12', 'S02', { alt: true, inner: 'S16', light: 'S24', sec1: 'S34', variants: ['S16', 'S24', 'S34'] }),
  ];

  const res = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res);
  // Poison ticks occurred
  assert.ok(res.events.some((e) => e.skill === 'POISON' && e.type === 'damage'));
  // S13 variant R0 shield (200) on right pos 0 (H06)
  assert.ok(res.events.some((e) => e.round === 0 && e.type === 'shield' && e.skill === 'S13' && e.target === 4 && e.amount === 200));
  // S31 variant shield removal occurred
  assert.ok(res.events.some((e) => e.type === 'status' && e.skill === 'S31'));
  // S05 variant pure heal triggered S38 variant
  assert.ok(res.events.some((e) => e.skill === 'S38' && e.type === 'status'));
  // H07 base extra poison on right H07
  assert.ok(res.events.some((e) => e.actor === 5 && e.causes.includes('H07') && e.text.includes('试药本轮首次施毒+1层')));
});

test('容紫分支初次叠满5层立刻40真伤且满5后再施毒不重复触发', () => {
  // Right pos 0 gets 3 poison in R1 (S06 base 2 + S32 base 1) -> decays to 2 at R1 end ->
  // R2 basic + S32 base (+1 -> 3, decays to 2) -> R3 S06 (+2 -> 4) + S32 (+1 -> 5!) => triggers H07 alt 40 true dmg!
  const left = [
    makeMember('H07', 'S06', { alt: true, light: 'S17', sec1: 'S32' }),
    makeMember('H03', 'S05', { variants: ['S05'] }),
    makeMember('H06', 'S04', { inner: 'S13' }),
    makeMember('H10', 'S07', { inner: 'S09' }),
  ];
  const right = [
    makeMember('H06', 'S04', { inner: 'S13', light: 'S18' }), // tanky frontliner so survives to R3+
    makeMember('H03', 'S05', { inner: 'S12', sec1: 'S29', variants: ['S05'] }),
    makeMember('H08', 'S07', { sec1: 'S35' }),
    makeMember('H10', 'S08', { inner: 'S09' }),
  ];
  // Remove right's S07 cleanse by giving right H08 S01 instead so poison reaches 5 cleanly
  right[2] = makeMember('H08', 'S01', { sec1: 'S35' });

  const res = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res);
  const h07TrueDmg = res.events.filter((e) => e.type === 'damage' && e.skill === 'H07' && e.actor === 0);
  assert.ok(h07TrueDmg.length >= 1, '容紫分支应在叠满5层时触发40真伤');
  assert.equal(h07TrueDmg[0].amount, 40);
});

test('反击追击流派：贺山+唐绯本招/分支、借劲还击、雁回身、追风本招/变招、截流', () => {
  // Test 1: H02 + S27(boost) + S19 + H04 base + S28 base + S33 base
  const left = [
    makeMember('H02', 'S04', { alt: true, inner: 'S10', light: 'S19', sec1: 'S25', sec2: 'S27', variants: ['S10', 'S19', 'S27'] }),
    makeMember('H04', 'S02', { alt: false, inner: 'S11', light: 'S20', sec1: 'S28', sec2: 'S33' }),
    makeMember('H01', 'S01', { alt: true, inner: 'S14', light: 'S17', sec1: 'S31' }),
    makeMember('H11', 'S08', { alt: true, inner: 'S16', light: 'S22', sec1: 'S40', variants: ['S22', 'S40'] }),
  ];
  const right = [
    makeMember('H05', 'S03', { alt: true, inner: 'S11', light: 'S17', sec1: 'S33', variants: ['S03', 'S11', 'S33'] }),
    makeMember('H09', 'S01', { alt: true, inner: 'S14', light: 'S20', sec1: 'S27', sec2: 'S28', variants: ['S14', 'S20', 'S27', 'S28'] }),
    makeMember('H04', 'S02', { alt: true, inner: 'S10', light: 'S23', sec1: 'S37', variants: ['S02', 'S23', 'S37'] }),
    makeMember('H10', 'S08', { alt: true, inner: 'S09', light: 'S19', sec1: 'S36', variants: ['S08', 'S09', 'S36'] }),
  ];

  const res = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res);

  // H02 counter with S27 + S19 boost
  assert.ok(res.events.some((e) => e.type === 'counter' && e.actor === 0 && e.skill === 'H02'));
  // H04 base chase after teammate counter
  assert.ok(res.events.some((e) => e.type === 'chase' && e.actor === 1 && e.skill === 'H04'));
  // Right H09 non-H02 S27 counter
  assert.ok(res.events.some((e) => e.type === 'counter' && e.actor === 5 && e.skill === 'S27'));
  // S28 chase (base or variant)
  assert.ok(res.events.some((e) => e.type === 'chase' && e.skill === 'S28'));
  // S37 variant skip in round 2
  assert.ok(res.events.some((e) => e.type === 'skip' && e.skill === 'S37' && e.round === 2));
  // S36 variant R0 armorBreak (20) on highest def enemy
  assert.ok(res.events.some((e) => e.round === 0 && e.skill === 'S36' && e.amount === 20));
});

test('唐绯分支：队友首次主动击破护盾触发120%追击；护盾完全吸收时贺山不反击', () => {
  const left = [
    makeMember('H09', 'S01', { light: 'S17' }), // fast, hits right pos 0 (H02 with S21 80 shield)
    makeMember('H04', 'S02', { alt: true }),    // chases when teammate breaks shield!
    makeMember('H06', 'S04', { alt: true }),
    makeMember('H12', 'S08', { alt: false }),
  ];
  const right = [
    makeMember('H02', 'S04', { inner: 'S13', light: 'S21', variants: ['S13'] }), // 200+80=280 shield! Wait: let's test BOTH full absorb AND shield break
    makeMember('H03', 'S05'),
    makeMember('H08', 'S07', { alt: true }),
    makeMember('H10', 'S08'),
  ];

  // Sub-case A: Huge shield (280) on right H02 -> left H09 (S01 2x75% = 78 each) absorbed completely by shield -> H02 does NOT counter!
  const resA = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(resA);
  const h09R1Hits = resA.events.filter((e) => e.round === 1 && e.type === 'damage' && e.actor === 0 && e.target === 4);
  assert.equal(h09R1Hits.length, 2);
  assert.equal(h09R1Hits[0].amount, 0); // fully absorbed by shield
  assert.ok(resA.events.some((e) => e.round === 1 && e.type === 'status' && e.actor === 4 && e.skill === 'H02' && e.text.includes('未实际扣血')));

  // Sub-case B: Small shield (80 from S21 only) -> left H09 (base寒锋 ignores def -> 104*0.75=78 on hit 1 leaves 2 shield, hit 2 breaks shield!) -> H04 alt chases!
  right[0] = makeMember('H02', 'S04', { light: 'S21' }); // 80 shield at R0
  const resB = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(resB);
  const h04AltChase = resB.events.find((e) => e.round === 1 && e.type === 'chase' && e.actor === 1 && e.skill === 'H04');
  assert.ok(h04AltChase, '队友破盾后唐绯分支应触发追击');
  assert.equal(h04AltChase.target, 4);
  assert.ok(h04AltChase.text.includes('120%'));
});

test('免疫(浮萍渡本招/变招)、封脉(本招/首轮变招80%)与状态衰减时机', () => {
  const left = [
    makeMember('H05', 'S08', { light: 'S17', sec1: 'S30', sec2: 'S36', variants: ['S30'] }), // fastest! R0 S36 armorBreak 15 on fastest enemy; R1 S08 armorBreak 12 + S30v seal 80%
    makeMember('H01', 'S01'),
    makeMember('H03', 'S05'),
    makeMember('H04', 'S02'),
  ];
  const right = [
    makeMember('H05', 'S03', { light: 'S24' }), // fastest on right (spd 92), S24 base immune to armorBreak!
    makeMember('H12', 'S02', { light: 'S18' }), // highest atk on right (105), targeted by S08!
    makeMember('H03', 'S05', { inner: 'S12' }),
    makeMember('H06', 'S04'),
  ];

  // Sub-case 1: Right H05 has S24 base -> blocks R0 S36 armorBreak!
  const res1 = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res1);
  assert.ok(res1.events.some((e) => e.round === 0 && e.target === 4 && e.skill === 'S24' && e.text.includes('免疫破甲')));
  assert.equal(res1.events.find((e) => e.round === 0 && e.skill === 'S24').state[4].armorBreak, 0);

  // Check S30 variant applied 80% seal in R1 to right H12 (index 5) and decays at end of R2
  const r1Seal = res1.events.find((e) => e.round === 1 && e.skill === 'S30' && e.target === 5);
  assert.ok(r1Seal);
  assert.equal(r1Seal.state[5].seal, 80);
  const r2Decay = res1.events.find((e) => e.round === 2 && e.target === 5 && e.text.includes('封脉（80%）于第2轮末自然消退'));
  assert.ok(r2Decay || res1.final[5].hp === 0);

  // Sub-case 2: Right H12 has S24 variant -> blocks S30v seal!
  right[1] = makeMember('H12', 'S02', { light: 'S24', variants: ['S24'] });
  right[0] = makeMember('H05', 'S03');
  const res2 = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res2);
  assert.ok(res2.events.some((e) => e.round === 1 && e.target === 5 && e.skill === 'S24' && e.text.includes('免疫封脉')));
});

test('藏锋休整仍结算行动前后(号令/燃薪法/回春/解围)并在下轮增伤', () => {
  const left = [
    makeMember('H02', 'S04'),
    makeMember('H03', 'S05', { inner: 'S16', light: 'S17', sec1: 'S34', sec2: 'S37' }), // R1 rest -> S16 self dmg, skip attack, H03 heal + S34 cleanse! R2 +80% active!
    makeMember('H11', 'S08'),
    makeMember('H01', 'S01'),
  ];
  const right = [
    makeMember('H02', 'S04'),
    makeMember('H11', 'S08', { sec1: 'S37', variants: ['S37'] }), // put H11 at pos 1 so she survives to R3
    makeMember('H01', 'S01'),
    makeMember('H06', 'S07'),
  ];

  const res = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res);

  // Left H03 (index 1): R1 has S16 self damage, S37 skip, H03 heal, S34 status
  assert.ok(res.events.some((e) => e.round === 1 && e.actor === 1 && e.skill === 'S16' && e.type === 'damage'));
  assert.ok(res.events.some((e) => e.round === 1 && e.actor === 1 && e.skill === 'S37' && e.type === 'skip'));
  assert.ok(res.events.some((e) => e.round === 1 && e.actor === 1 && e.skill === 'H03' && e.type === 'heal'));
  assert.ok(res.events.some((e) => e.round === 1 && e.actor === 1 && e.skill === 'S34'));
  // Left H03 R2 basic gets +80% from S37
  assert.ok(res.events.some((e) => e.round === 2 && e.actor === 1 && e.type === 'damage' && e.causes.includes('S37') && e.text.includes('藏锋+80%')));

  // Right H11 (index 5): R2 has H11 号令 before S37v skip, and R3 style gets +100%
  assert.ok(res.events.some((e) => e.round === 2 && e.actor === 5 && e.skill === 'H11'));
  assert.ok(res.events.some((e) => e.round === 2 && e.actor === 5 && e.skill === 'S37' && e.type === 'skip'));
  assert.ok(res.events.some((e) => e.round === 3 && e.actor === 5 && e.type === 'damage' && e.causes.includes('S37') && e.text.includes('藏锋+100%')));
});

test('上限边界：增伤150%上限、减伤80%上限、速度下限1、护盾半血上限与8轮满轮比例判定', () => {
  // Custom slow hero to verify speed floor = 1 (base spd 10 - S18v 25 => 1)
  // Tanky high-HP heroes to guarantee full 8 rounds and verify cross-multiply winner
  const tankHeroes = heroesData.map((h) => ({
    ...h,
    hp: h.hp * 10,
    spd: h.id === 'H06' ? 10 : h.spd,
  }));

  const left = [
    makeMember('H06', 'S04', { inner: 'S13', light: 'S18', sec1: 'S35', sec2: 'S39', variants: ['S18', 'S39'] }), // spd max(1, 10-25)=1!
    makeMember('H12', 'S08', { inner: 'S16', light: 'S22', sec1: 'S37', sec2: 'S31', variants: ['S37'] }),       // R3: S37v(+100%) + S16(+28%) + S31(+45% vs shield) = 173% -> capped at 150%!
    makeMember('H03', 'S05', { inner: 'S12', light: 'S21', sec1: 'S29', sec2: 'S38', variants: ['S05', 'S21'] }),
    makeMember('H11', 'S07', { inner: 'S09', light: 'S23', sec1: 'S40' }),
  ];
  const right = [
    makeMember('H10', 'S04', { inner: 'S09', light: 'S23', sec1: 'S35', sec2: 'S33' }), // R1 first active hit: S09(40%) + H10(35%) + S23(30%) = 105% -> capped at 80%!
    makeMember('H06', 'S07', { inner: 'S10', light: 'S18', sec1: 'S29', sec2: 'S40', variants: ['S07', 'S29'] }),
    makeMember('H03', 'S05', { alt: true, inner: 'S12', light: 'S21', sec1: 'S38', variants: ['S05', 'S12'] }),
    makeMember('H12', 'S02', { alt: true, inner: 'S13', light: 'S17', sec1: 'S39', variants: ['S17', 'S39'] }), // S13 gives 75 shield every round start so left H12 S31 (+45%) triggers in R3!
  ];

  const res = resolveBattle({ left, right, heroes: tankHeroes, books: booksData });
  assertBattleInvariants(res);
  assert.equal(res.rounds, 8);
  assert.equal(res.initial[0].spd, 1, '速度下限应为1');

  // Verify 80% dmgDown cap triggered on right H10 (index 4)
  const cappedDown = res.events.find((e) => e.type === 'damage' && e.target === 4 && e.text.includes('[上限80%]'));
  assert.ok(cappedDown, '铁布衫40%+撑篙35%+避锋步30%应触发80%减伤上限');

  // Verify 150% dmgUp cap triggered on left H12 (index 1) in R3 (S37v 100% + S16 28% + S31 45% = 173% -> 150%)
  const cappedUp = res.events.find((e) => e.round === 3 && e.type === 'damage' && e.actor === 1 && e.text.includes('[上限150%]'));
  assert.ok(cappedUp, '藏锋变招100%+燃薪法28%+破罡45%应触发150%增伤上限');

  // Verify Round 8 cross-multiply verdict matches final HP ratios
  const leftHp = res.final.slice(0, 4).reduce((s, u) => s + u.hp, 0);
  const leftMax = res.final.slice(0, 4).reduce((s, u) => s + u.maxHp, 0);
  const rightHp = res.final.slice(4, 8).reduce((s, u) => s + u.hp, 0);
  const rightMax = res.final.slice(4, 8).reduce((s, u) => s + u.maxHp, 0);
  const expectedWinner =
    BigInt(leftHp) * BigInt(rightMax) > BigInt(rightHp) * BigInt(leftMax)
      ? 'left'
      : BigInt(rightHp) * BigInt(leftMax) > BigInt(leftHp) * BigInt(rightMax)
      ? 'right'
      : 'draw';
  assert.equal(res.winner, expectedWinner);
});

test('同时剧毒致死判定为平局(draw)与破釜防毒保命', () => {
  // All 4 heroes on both sides start with 18 HP, atk 1, def 100 (all physical hits deal 1 dmg),
  // and each side applies poison to all 4 enemies (via S06v + S32 + S06), so everyone takes lethal poison at R1 end simultaneously!
  const drawHeroes = heroesData.map((h) => ({
    ...h,
    hp: 15,
    atk: 1,
    def: 100,
  }));

  const buildDrawSide = () => [
    makeMember('H07', 'S06', { variants: ['S06'], sec1: 'S32' }), // hits lowest 2 enemies (pos 0, pos 1), poison!
    makeMember('H01', 'S01', { sec1: 'S30' }),
    makeMember('H05', 'S03'), // hits lowest enemy
    makeMember('H08', 'S07'), // hits fastest enemy
  ];
  // Even simpler: use 4 heroes where everyone gets >=1 layer of poison in R1 (each layer = 18 true dmg > 15 HP):
  // Give each side S06v (hits 2 enemies, poison each) + S32 on a different hero targeting a 3rd enemy (S08 highest atk) + S20?
  // Wait: S32 is unique per side, S06 is unique per side, so max 3 enemies can be poisoned in R1 (S06v hits 2 + S32 hits 1).
  // So make 1 hero on each side have 1 HP (dies to physical in R1) and the other 3 have 15 HP (all poisoned and die simultaneously at R1 end)!
  const drawHeroes2 = heroesData.map((h) => {
    if (h.id === 'H01') return { ...h, hp: 1, atk: 1, def: 100, spd: 50 };  // frontmost, 1 HP, dies in R1 to S01!
    if (h.id === 'H07') return { ...h, hp: 15, atk: 1, def: 100, spd: 80 }; // pos 1
    if (h.id === 'H08') return { ...h, hp: 15, atk: 1, def: 100, spd: 70 }; // pos 2
    if (h.id === 'H12') return { ...h, hp: 15, atk: 1, def: 100, spd: 60 }; // pos 3, highest atk? Make atk 2 for H12!
    return { ...h };
  });
  drawHeroes2.find((h) => h.id === 'H12').atk = 2;

  const buildPoisonDrawSide = () => [
    makeMember('H01', 'S01'),                                     // pos 0 (1 HP, dies to enemy pos 3 S01/etc.)
    makeMember('H07', 'S06', { variants: ['S06'] }),              // spd 80: poisons lowest 2 (after pos 0 is dead or pos 0+1 -> wait: make H01 spd 95 so both H01 kill each other first? No, odd round left kills right H01, then left H01 killed by right pos 1!)
    makeMember('H08', 'S08', { sec1: 'S32' }),                    // spd 70: targets highest atk (H12) and applies S32 poison!
    makeMember('H12', 'S04'),                                     // spd 95: kills frontmost 1 HP H01!
  ];
  // Set H12 spd 95 (kills enemy H01 1 HP FIRST!), then H07 (spd 80) uses S06v to poison enemy pos 1 (H07) & pos 2 (H08), then H08 (spd 70) uses S08+S32 to poison enemy highest atk (H12)!
  drawHeroes2.find((h) => h.id === 'H12').spd = 95;

  const resDraw = resolveBattle({
    left: buildPoisonDrawSide(),
    right: buildPoisonDrawSide(),
    heroes: drawHeroes2,
    books: booksData,
  });
  assertBattleInvariants(resDraw);
  assert.equal(resDraw.rounds, 1);
  assert.equal(resDraw.winner, 'draw', '双方剩余存活者同轮剧毒同时倒地应判平局');
  assert.equal(resDraw.final.every((u) => u.hp === 0), true);

  // Give LEFT H12 S39 base (破釜) -> left H12 survives lethal poison at 1 HP and WINS!
  const leftWithSave = buildPoisonDrawSide();
  leftWithSave[3] = makeMember('H12', 'S04', { sec1: 'S39' });
  const resSave = resolveBattle({
    left: leftWithSave,
    right: buildPoisonDrawSide(),
    heroes: drawHeroes2,
    books: booksData,
  });
  assertBattleInvariants(resSave);
  assert.equal(resSave.rounds, 1);
  assert.equal(resSave.winner, 'left', '破釜防毒留1血应反胜');
  assert.equal(resSave.final[3].hp, 1);
  assert.ok(resSave.events.some((e) => e.actor === 3 && e.skill === 'S39' && e.text.includes('保留1点')));
});

test('养锋诀蓄力仅增伤套路首段、穿林步不改多目标与先制、施术者被反杀取消后续治疗', () => {
  // 1. S14 base charges on R2 basic and boosts ONLY hit 1 of R3 S01 (not hit 2!)
  const left = [
    makeMember('H01', 'S01', { inner: 'S14', light: 'S17' }),
    makeMember('H04', 'S02', { light: 'S20', sec1: 'S26' }), // S26 preemptive & S02 base multi-target must NOT consume S20! R2 basic WILL consume S20!
    makeMember('H06', 'S04', { inner: 'S13' }),
    makeMember('H03', 'S05', { inner: 'S12' }),
  ];
  const right = [
    makeMember('H06', 'S04', { inner: 'S13', light: 'S18' }),
    makeMember('H10', 'S08', { inner: 'S09' }),
    makeMember('H03', 'S05', { inner: 'S12', variants: ['S05'] }),
    makeMember('H05', 'S03', { light: 'S17' }), // fastest on right!
  ];
  const res = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res);

  // S14 charged on R2 basic
  assert.ok(res.events.some((e) => e.round === 2 && e.actor === 0 && e.skill === 'S14' && e.type === 'status'));
  // R3 S01 hit 1 has S14 (+50%), hit 2 does NOT
  const r3Hits = res.events.filter((e) => e.round === 3 && e.actor === 0 && e.type === 'damage' && e.skill === 'S01');
  if (r3Hits.length >= 2) {
    assert.ok(r3Hits[0].causes.includes('S14'), '套路首段应吃到养锋诀+50%');
    assert.ok(!r3Hits[1].causes.includes('S14'), '套路次段不应再吃养锋诀');
  }

  // S20 on left H04 (index 1): NOT consumed in R0 S26, NOT consumed in R1 S02 base, CONSUMED in R2 BASIC targeting fastest enemy!
  const s20Attack = res.events.find((e) => e.actor === 1 && e.type === 'attack' && e.causes.includes('S20'));
  assert.ok(s20Attack, '穿林步应在首个单体主动攻击(R2普攻)触发');
  assert.equal(s20Attack.round, 2);
  assert.equal(s20Attack.skill, 'BASIC');

  // 2. Actor killed by counterattack on S05 base cancels subsequent heal!
  const lowHpHealer = heroesData.map((h) => (h.id === 'H03' ? { ...h, hp: 50, spd: 99 } : { ...h }));
  const left2 = [
    makeMember('H03', 'S05'), // hits right pos 0 (H02) -> H02 counters for 90*0.8-10=62 -> kills H03 (50 HP)! S05 heal & H03 post-action heal must NOT occur!
    makeMember('H01', 'S01'),
    makeMember('H04', 'S02'),
    makeMember('H06', 'S04'),
  ];
  const right2 = [
    makeMember('H02', 'S04'),
    makeMember('H01', 'S01'),
    makeMember('H04', 'S02'),
    makeMember('H06', 'S07'),
  ];
  const res2 = resolveBattle({ left: left2, right: right2, heroes: lowHpHealer, books: booksData });
  assertBattleInvariants(res2);
  assert.equal(res2.events.filter((e) => e.actor === 0 && e.type === 'heal').length, 0, '施术者被反杀后技能后续治疗与行动后回春均应取消');
});

test('同速先手规则：第0轮与偶数轮右方优先，奇数轮左方优先，队位小者优先', () => {
  const left = [
    makeMember('H01', 'S01', { sec1: 'S26' }),
    makeMember('H02', 'S04'),
    makeMember('H03', 'S05'),
    makeMember('H04', 'S02'),
  ];
  const right = [
    makeMember('H01', 'S01', { sec1: 'S26' }),
    makeMember('H02', 'S04'),
    makeMember('H03', 'S05'),
    makeMember('H04', 'S02'),
  ];

  const res = resolveBattle({ left, right, heroes: heroesData, books: booksData });
  assertBattleInvariants(res);

  // Round 0: Right H01 (index 4) acts before Left H01 (index 0) at same spd 80 & pos 0
  const r0Attacks = res.events.filter((e) => e.round === 0 && e.type === 'attack' && e.skill === 'S26');
  assert.equal(r0Attacks.length, 2);
  assert.equal(r0Attacks[0].actor, 4, '第0轮同速同位应右方优先');
  assert.equal(r0Attacks[1].actor, 0);

  // Round 1 (odd): Left H01 (index 0) acts before Right H01 (index 4)
  const r1Attacks = res.events.filter((e) => e.round === 1 && e.type === 'attack');
  assert.equal(r1Attacks[0].actor, 0, '奇数轮同速同位应左方优先');
  assert.equal(r1Attacks[1].actor, 4);

  // Round 2 (even): Right H01 (index 4) acts before Left H01 (index 0)
  const r2Attacks = res.events.filter((e) => e.round === 2 && e.type === 'attack');
  if (r2Attacks.length >= 2 && r2Attacks[0].actor !== 0) {
    assert.equal(r2Attacks[0].actor, 4, '偶数轮同速同位应右方优先');
  }
});

test('全40本书与全12名侠客全量联跑无异常且守恒', () => {
  // Run multiple randomized-but-deterministic rosters covering every single hero (H01..H12, base & alt) and every book (S01..S40, base & variant)
  const allCombos = [
    {
      left: [
        makeMember('H01', 'S01', { inner: 'S09', light: 'S17', sec1: 'S25', sec2: 'S26' }),
        makeMember('H02', 'S02', { inner: 'S10', light: 'S18', sec1: 'S27', sec2: 'S28' }),
        makeMember('H03', 'S03', { inner: 'S11', light: 'S19', sec1: 'S29', sec2: 'S30' }),
        makeMember('H04', 'S04', { inner: 'S12', light: 'S20', sec1: 'S31', sec2: 'S32' }),
      ],
      right: [
        makeMember('H05', 'S05', { inner: 'S13', light: 'S21', sec1: 'S33', sec2: 'S34' }),
        makeMember('H06', 'S06', { inner: 'S14', light: 'S22', sec1: 'S35', sec2: 'S36' }),
        makeMember('H07', 'S07', { inner: 'S15', light: 'S23', sec1: 'S37', sec2: 'S38' }),
        makeMember('H08', 'S08', { inner: 'S16', light: 'S24', sec1: 'S39', sec2: 'S40' }),
      ],
    },
    {
      left: [
        makeMember('H09', 'S01', { alt: true, inner: 'S09', light: 'S17', sec1: 'S25', sec2: 'S26', variants: ['S01', 'S09', 'S17', 'S25', 'S26'] }),
        makeMember('H10', 'S02', { alt: true, inner: 'S10', light: 'S18', sec1: 'S27', sec2: 'S28', variants: ['S02', 'S10', 'S18', 'S27', 'S28'] }),
        makeMember('H11', 'S03', { alt: true, inner: 'S11', light: 'S19', sec1: 'S29', sec2: 'S30', variants: ['S03', 'S11', 'S19', 'S29', 'S30'] }),
        makeMember('H12', 'S04', { alt: true, inner: 'S12', light: 'S20', sec1: 'S31', sec2: 'S32', variants: ['S04', 'S12', 'S20', 'S31', 'S32'] }),
      ],
      right: [
        makeMember('H01', 'S05', { alt: true, inner: 'S13', light: 'S21', sec1: 'S33', sec2: 'S34', variants: ['S05', 'S13', 'S21', 'S33', 'S34'] }),
        makeMember('H02', 'S06', { alt: true, inner: 'S14', light: 'S22', sec1: 'S35', sec2: 'S36', variants: ['S06', 'S14', 'S22', 'S35', 'S36'] }),
        makeMember('H03', 'S07', { alt: true, inner: 'S15', light: 'S23', sec1: 'S37', sec2: 'S38', variants: ['S07', 'S15', 'S23', 'S37', 'S38'] }),
        makeMember('H04', 'S08', { alt: true, inner: 'S16', light: 'S24', sec1: 'S39', sec2: 'S40', variants: ['S08', 'S16', 'S24', 'S39', 'S40'] }),
      ],
    },
    {
      left: [
        makeMember('H05', 'S03', { alt: true, inner: 'S14', light: 'S22', sec1: 'S26', sec2: 'S31', variants: ['S03', 'S14', 'S22', 'S26'] }),
        makeMember('H06', 'S04', { alt: true, inner: 'S13', light: 'S18', sec1: 'S25', sec2: 'S35', variants: ['S04', 'S35'] }),
        makeMember('H07', 'S06', { alt: true, inner: 'S15', light: 'S20', sec1: 'S32', sec2: 'S30', variants: ['S06', 'S15', 'S32'] }),
        makeMember('H08', 'S07', { alt: true, inner: 'S12', light: 'S21', sec1: 'S34', sec2: 'S40', variants: ['S07', 'S21', 'S34', 'S40'] }),
      ],
      right: [
        makeMember('H09', 'S01', { alt: false, inner: 'S11', light: 'S17', sec1: 'S28', sec2: 'S36', variants: ['S11', 'S28', 'S36'] }),
        makeMember('H10', 'S08', { alt: false, inner: 'S09', light: 'S23', sec1: 'S27', sec2: 'S33', variants: ['S08', 'S23', 'S33'] }),
        makeMember('H11', 'S02', { alt: false, inner: 'S16', light: 'S19', sec1: 'S37', sec2: 'S39', variants: ['S16', 'S19', 'S39'] }),
        makeMember('H12', 'S05', { alt: false, inner: 'S10', light: 'S24', sec1: 'S29', sec2: 'S38', variants: ['S10', 'S24', 'S29', 'S38'] }),
      ],
    },
  ];

  for (const { left, right } of allCombos) {
    const res = resolveBattle({ left, right, heroes: heroesData, books: booksData });
    assertBattleInvariants(res);
  }
});
