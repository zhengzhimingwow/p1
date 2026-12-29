你是《归雁录》第一批程序负责人。请直接创建代码，工作区是当前归雁录目录。只读 design/02-战斗与战报.md、data/tests.json、data/heroes.json、data/books.json。所有新代码仅放在 prototype/ ，不得改其他文件，不联网、不装包、不操作 git 或账号。只做渡口残局，不要做全游戏。使用原生 JS ES modules (.mjs) 和 Node 内置 node:test，不依赖任何框架。

任务一，写 prototype/duel.mjs。导出 resolveDuel({player, enemy, heroes, books, equipTo, book})，player/enemy 的格式见 tests.json，heroes/books 为数组。返回 {hp,win,events}，hp 为玩家顺序接敌方的整数数组。按攻击、防御、速度、初始气血和装备分别计算，触发实际攻击、代受、反击、伤害、倒地。不要读取预期答案，不按用例 ID 硬编码结局。只需实现渡口涉及的技能与天赋，可显式定义对应倍率。输入不可变。每段均能追溯原因。

任务二，写 prototype/duel.test.mjs，读取 data 下参考数据，覆盖5个固定用例、快照不变和一次变更攻击属性后的重算、舍身低血阈值。用 node --test prototype/duel.test.mjs 验证。如工具不允许执行，只写出代码，我会运行。

任务三，写 prototype/report.mjs，导出 formatReport(events) 返回逐行可读的中文战报文本。写 prototype/README.md 说明接口、范围和运行命令。不要修改策划案或生成美术。完成后列文件及测试结果。
