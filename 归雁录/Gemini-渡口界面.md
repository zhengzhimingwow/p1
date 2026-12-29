请直接为《归雁录》渡口三分钟原型制作一份优雅的简体中文互动界面。只允许创建 prototype/index.html，一个文件内联 CSS 和原生 JavaScript，无外部库。不得修改其他文件，禁止联网、安装、运行命令或操作Git。只读文件 data/tests.json、prototype/duel.mjs 中的接口，如需要可看 prototype/report.mjs。不要读大HTML、大图或其他材料。其他人正在完成逻辑，请只管展现。完成文件直接结束。控制在约3500输出token内。

严格技术约定：用 <script type="module">。在独立行写 import { resolveDuel } from './duel.mjs'; 以及 import { formatReport } from './report.mjs'; 绝不内嵌其实现。在独立行写 const [tests, heroes, books] = await Promise.all(['tests','heroes','books'].map(k => fetch('../data/' + k + '.json').then(r=>r.json()))); 后面我会自行打包。const r=resolveDuel({player:tests.player,enemy:tests.enemy,heroes,books,equipTo:t.equipTo,book:t.book}) 返回{hp:[贺山,叶岚,沈孤舟,闻七],win:boolean,events}。用 formatReport(r.events) 获取中文字符串。禁止用 expectedHP 或读取测试预期替代逻辑。

首屏是一张完整横向战斗场景，大气的浅色中国武侠国画美术，用 CSS background-image url('../art/duel.png') cover 作为整个屏幕背景，简洁克制，留出山水空间。顶部明确《归雁录》青溪卷·渡口断后，目标“让叶岚撑过飞燕刺”。中间左侧三张精美白纸墨绿的头像卡，右边一张朱砂敌人头像卡，都有姓名、数字、血条。正方形头像用 ../art/atlas.png 作背景，图集4列3行，CSS background-size:400% 300%，行优先索引分别为1,2,0,4；血量上限600,400,480,390。下方三枚可选按钮带技能图标，../art/books.png 背景，8列5行，background-size:800% 500%，索引24/8/25。图集 background-position 用列/(列数-1)、行/(行数-1)换算成百分比。路径必须保持 ../art/xxx.png 。静态文字写在UI，字号清晰，避免复杂组件，适配360宽至桌面。

默认展示未换招预测失败。点击三个按钮“舍身诀”“铁布衫”“破军刀法”分别找 tests.tests 中 id guard/armor/quick，独立重算，立即更新血条和结果，突出为何能救人，强调可重复换解。四个按钮另加“原局重演”和“查看战报”打开可滚动弹层带关闭和ESC。三种解答都体验过有小结。保持所有功能本地，准确说明仅是渡口试玩。严禁改其他文件。
