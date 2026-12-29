# 渡口残局战斗原型（`prototype/`）

本目录仅实现《归雁录》渡口残局（第 0 轮先制与第 1 轮飞燕刺结算）的最小可验证战斗引擎、中文战报格式化器及测试，不依赖任何第三方包或框架，使用原生 JS ES Modules（`.mjs`）与 Node 内置 `node:test`。

## 文件清单

- `prototype/duel.mjs`：渡口残局战斗推演引擎，导出 `resolveDuel`。
- `prototype/report.mjs`：战报格式化器，导出 `formatReport`。
- `prototype/duel.test.mjs`：单元测试，读取 `data/` 下参考数据并覆盖全部固定用例与边界条件。
- `prototype/README.md`：本说明文档。

## 接口说明

### `resolveDuel({ player, enemy, heroes, books, equipTo, book })`

- **参数**（输入不可变，推演过程不会修改任何入参对象或数组）：
  - `player`：`Array<[heroId, initialHp, styleId]>`，我方初始队列快照（格式同 `data/tests.json`）。
  - `enemy`：`Array<[heroId, initialHp, styleId]>`，敌方初始队列快照。
  - `heroes`：`Array<object>`，角色属性与天赋模板数组（来自 `data/heroes.json`）。
  - `books`：`Array<object>`，武学模板数组（来自 `data/books.json`）。
  - `equipTo`：`string | null`，本次装备武学的角色 ID（可为 `null`）。
  - `book`：`string | null`，本次装备的武学 ID（可为 `null`）。
- **返回值**：`{ hp, win, events }`
  - `hp`：`number[]`，战斗结束后的整数剩余气血数组，顺序为我方队列接敌方队列。
  - `win`：`boolean`，是否达成渡口残局目标（让叶岚撑过飞燕刺，或在此前击倒闻七）。
  - `events`：`Array<object>`，带 `seq`、`round`、`rootId`、`parentSeq`、`type`、`reason` 等字段的可追溯事件序列。

### `formatReport(events)`

- **参数**：`events`（`resolveDuel` 返回的事件数组）。
- **返回值**：`string`，按行拼接的可读中文战报文本，包含轮次、动作/分段、目标锁定、代受与未触发原因、实扣与公式、反击、倒地溢出及最终结算。

## 实现范围

仅覆盖渡口残局涉及的规则、武学与天赋（非全游戏完整引擎）：

- **基础规则**：不可变快照、整数基点（`100% = 10000`）防浮点误差伤害计算、速度降序与同速破平、护盾先扣与溢出统计、根动作 64 派生事件保护上限、渡口胜负终止条件（闻七倒地或飞燕刺完成即停，叶岚倒地即败）。
- **涉及武学**：`S03` 飞燕刺、`S09` 铁布衫、`S25` 舍身诀（逐段重查、严格高于半血）、`S26` 破军刀法（第 0 轮先制 200%），以及渡口在场角色默认套路 `S01` 折柳剑、`S04` 磐石拳、`S05` 问脉针。
- **涉及天赋**：`H02` 贺山「以牙还牙」（受直接主动伤害存活反击 80%，每轮至多 3 次）、`H01` 沈孤舟「剑心」、`H03` 叶岚「回春」、`H05` 闻七「寻隙」。

## 运行命令

在仓库根目录执行：

```bash
node --test prototype/duel.test.mjs
```

也可直接打印某个装配方案的中文战报示例（无需修改文件）：

```bash
node -e "import { readFileSync } from 'node:fs'; import { resolveDuel } from './prototype/duel.mjs'; import { formatReport } from './prototype/report.mjs'; const t = JSON.parse(readFileSync('./data/tests.json','utf8')); const h = JSON.parse(readFileSync('./data/heroes.json','utf8')); const b = JSON.parse(readFileSync('./data/books.json','utf8')); console.log(formatReport(resolveDuel({ player: t.player, enemy: t.enemy, heroes: h, books: b, equipTo: 'H02', book: 'S25' }).events));"
```
