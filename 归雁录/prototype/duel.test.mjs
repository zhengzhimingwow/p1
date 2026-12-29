import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveDuel } from './duel.mjs';
import { formatReport } from './report.mjs';

function loadJson(relativePath) {
  const url = new URL(relativePath, import.meta.url);
  return JSON.parse(readFileSync(url, 'utf8'));
}

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const prop of Object.values(value)) {
      deepFreeze(prop);
    }
  }
  return value;
}

const fixtures = loadJson('../data/tests.json');
const heroes = loadJson('../data/heroes.json');
const books = loadJson('../data/books.json');

test('渡口 5 个固定用例全部与参考数据一致', () => {
  assert.equal(fixtures.tests.length, 5);

  for (const tc of fixtures.tests) {
    const result = resolveDuel({
      player: fixtures.player,
      enemy: fixtures.enemy,
      heroes,
      books,
      equipTo: tc.equipTo,
      book: tc.book,
    });

    assert.deepEqual(
      result.hp,
      tc.expectedHP,
      `用例 ${tc.id} 剩余气血应为 ${JSON.stringify(tc.expectedHP)}，实际为 ${JSON.stringify(result.hp)}`
    );
    assert.equal(result.win, tc.win, `用例 ${tc.id} 胜负应为 ${tc.win}`);
    assert.ok(Array.isArray(result.events) && result.events.length > 0, `用例 ${tc.id} 应生成事件序列`);

    // 每条事件均应可追溯序号与原因
    for (const evt of result.events) {
      assert.equal(typeof evt.seq, 'number');
      assert.equal(typeof evt.reason, 'string');
      assert.ok(evt.reason.length > 0, `事件 #${evt.seq} (${evt.type}) 缺少原因说明`);
    }
  }
});

test('核心机制事件链路验证：代受、反击、减伤、先制与溢出', () => {
  // 贺山·舍身诀：3 次代受 + 3 次反击 + 闻七末段溢出 6 倒地
  const guardRes = resolveDuel({
    player: fixtures.player,
    enemy: fixtures.enemy,
    heroes,
    books,
    equipTo: 'H02',
    book: 'S25',
  });
  const guards = guardRes.events.filter((e) => e.type === 'guard');
  const counters = guardRes.events.filter((e) => e.type === 'counter');
  const guardKos = guardRes.events.filter((e) => e.type === 'ko');
  assert.equal(guards.length, 3);
  assert.equal(counters.length, 3);
  assert.equal(guardKos.length, 1);
  assert.equal(guardKos[0].targetId, 'H05');
  assert.equal(guardKos[0].actualDamage, 56);
  assert.equal(guardKos[0].overflow, 6);

  // 叶岚·铁布衫：3 段每段 42 伤害
  const armorRes = resolveDuel({
    player: fixtures.player,
    enemy: fixtures.enemy,
    heroes,
    books,
    equipTo: 'H03',
    book: 'S09',
  });
  const armorDamages = armorRes.events.filter((e) => e.type === 'damage');
  assert.equal(armorDamages.length, 3);
  assert.deepEqual(
    armorDamages.map((e) => e.actualDamage),
    [42, 42, 42]
  );

  // 沈孤舟·破军刀法：第 0 轮先制一击 190，实扣 180 溢出 10
  const quickRes = resolveDuel({
    player: fixtures.player,
    enemy: fixtures.enemy,
    heroes,
    books,
    equipTo: 'H01',
    book: 'S26',
  });
  const quickDmg = quickRes.events.find((e) => e.type === 'damage');
  assert.equal(quickDmg.round, 0);
  assert.equal(quickDmg.panelDamage, 190);
  assert.equal(quickDmg.actualDamage, 180);
  assert.equal(quickDmg.overflow, 10);
});

test('输入快照不可变：深度冻结且多次推演前后完全一致', () => {
  const frozenPlayer = deepFreeze(structuredClone(fixtures.player));
  const frozenEnemy = deepFreeze(structuredClone(fixtures.enemy));
  const frozenHeroes = deepFreeze(structuredClone(heroes));
  const frozenBooks = deepFreeze(structuredClone(books));

  const snapshotBefore = JSON.stringify({
    player: frozenPlayer,
    enemy: frozenEnemy,
    heroes: frozenHeroes,
    books: frozenBooks,
  });

  for (const tc of fixtures.tests) {
    resolveDuel({
      player: frozenPlayer,
      enemy: frozenEnemy,
      heroes: frozenHeroes,
      books: frozenBooks,
      equipTo: tc.equipTo,
      book: tc.book,
    });
  }

  const snapshotAfter = JSON.stringify({
    player: frozenPlayer,
    enemy: frozenEnemy,
    heroes: frozenHeroes,
    books: frozenBooks,
  });

  assert.equal(snapshotAfter, snapshotBefore);
});

test('变更一次攻击属性后按实时数值重算结局', () => {
  // 将贺山（H02）攻击由 90 提升至 95：先制破军刀法 95*2 - 10 = 180，应由败转胜
  const buffedHeroes = structuredClone(heroes);
  const heShan = buffedHeroes.find((h) => h.id === 'H02');
  heShan.atk = 95;

  const resBuffed = resolveDuel({
    player: fixtures.player,
    enemy: fixtures.enemy,
    heroes: buffedHeroes,
    books,
    equipTo: 'H02',
    book: 'S26',
  });
  assert.deepEqual(resBuffed.hp, [600, 150, 480, 0]);
  assert.equal(resBuffed.win, true);

  // 将沈孤舟（H01）攻击由 100 降至 90：先制破军刀法 90*2 - 10 = 170，闻七余 10 后击倒叶岚，由胜转败
  const nerfedHeroes = structuredClone(heroes);
  const shen = nerfedHeroes.find((h) => h.id === 'H01');
  shen.atk = 90;

  const resNerfed = resolveDuel({
    player: fixtures.player,
    enemy: fixtures.enemy,
    heroes: nerfedHeroes,
    books,
    equipTo: 'H01',
    book: 'S26',
  });
  assert.deepEqual(resNerfed.hp, [600, 0, 480, 10]);
  assert.equal(resNerfed.win, false);
});

test('舍身诀低血阈值：恰好半血不代受，高于半血才代受且逐段重查', () => {
  // 1) 贺山 300/600（恰好半血）：3 段均不触发代受，叶岚吃满 3 刀倒地
  const exactHalfPlayer = [
    ['H02', 300, 'S04'],
    ['H03', 150, 'S05'],
    ['H01', 480, 'S01'],
  ];
  const exactHalfRes = resolveDuel({
    player: exactHalfPlayer,
    enemy: fixtures.enemy,
    heroes,
    books,
    equipTo: 'H02',
    book: 'S25',
  });
  assert.deepEqual(exactHalfRes.hp, [300, 0, 480, 180]);
  assert.equal(exactHalfRes.win, false);
  const skipsHalf = exactHalfRes.events.filter((e) => e.type === 'guard_skip');
  assert.equal(skipsHalf.length, 3);
  assert.match(skipsHalf[0].reason, /恰好半血/);

  // 2) 贺山 301/600（刚高于半血）：仅代受第 1 段（301 -> 251）并反击 62（闻七 -> 118），
  //    第 2、3 段低于半血不再代受，叶岚受 70*2 后余 10 存活
  const justAboveHalfPlayer = [
    ['H02', 301, 'S04'],
    ['H03', 150, 'S05'],
    ['H01', 480, 'S01'],
  ];
  const justAboveRes = resolveDuel({
    player: justAboveHalfPlayer,
    enemy: fixtures.enemy,
    heroes,
    books,
    equipTo: 'H02',
    book: 'S25',
  });
  assert.deepEqual(justAboveRes.hp, [251, 10, 480, 118]);
  assert.equal(justAboveRes.win, true);
  assert.equal(justAboveRes.events.filter((e) => e.type === 'guard').length, 1);
  const skipsBelow = justAboveRes.events.filter((e) => e.type === 'guard_skip');
  assert.equal(skipsBelow.length, 2);
  assert.match(skipsBelow[0].reason, /低于半血/);

  // 3) 贺山 350/600：第 1 段代受后恰好跌至 300/600（半血），第 2、3 段不再代受，叶岚余 10 存活
  const dropToHalfPlayer = [
    ['H02', 350, 'S04'],
    ['H03', 150, 'S05'],
    ['H01', 480, 'S01'],
  ];
  const dropToHalfRes = resolveDuel({
    player: dropToHalfPlayer,
    enemy: fixtures.enemy,
    heroes,
    books,
    equipTo: 'H02',
    book: 'S25',
  });
  assert.deepEqual(dropToHalfRes.hp, [300, 10, 480, 118]);
  assert.equal(dropToHalfRes.win, true);
  assert.equal(dropToHalfRes.events.filter((e) => e.type === 'guard').length, 1);
  const skipsDropHalf = dropToHalfRes.events.filter((e) => e.type === 'guard_skip');
  assert.equal(skipsDropHalf.length, 2);
  assert.match(skipsDropHalf[0].reason, /恰好半血/);
});

test('formatReport 输出逐行可读的中文战报文本', () => {
  const guardRes = resolveDuel({
    player: fixtures.player,
    enemy: fixtures.enemy,
    heroes,
    books,
    equipTo: 'H02',
    book: 'S25',
  });
  const text = formatReport(guardRes.events);
  const lines = text.split('\n');

  assert.equal(lines.length, guardRes.events.length);
  assert.match(text, /01轮 · 闻七 · 飞燕刺/);
  assert.match(text, /锁定\s+叶岚/);
  assert.match(text, /代受\s+舍身诀，贺山/);
  assert.match(text, /反击\s+贺山 · 以牙还牙 第3\/3次/);
  assert.match(text, /倒地\s+闻七 56 → 0，实扣56，溢出6/);
  assert.match(text, /结算 · 胜/);

  // 空事件数组返回空字符串
  assert.equal(formatReport([]), '');
});
