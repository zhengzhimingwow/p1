from pathlib import Path
import re,json,base64
from markdown_it import MarkdownIt
root=Path(__file__).resolve().parents[1]
def data(k):return json.loads((root/'data'/f'{k}.json').read_text('utf8'))
def img(k):return f'--{k}:url(data:image/png;base64,'+base64.b64encode((root/'art'/f'{k}.png').read_bytes()).decode()+');'
def tile(i,b=False,extra=''):
    x,y=(8,5) if b else (4,3)
    return f'<i class="tile {"book" if b else ""}" style="--position:{(i%x)*100/(x-1):.5f}% {(i//x)*100/(y-1):.5f}%;{extra}"></i>'
def card(i,hp):
    h=people[i]
    return f'<div class="card">{tile(i,False,"float:none;width:100%;margin:0")}<b>{h["name"]}</b><u style="--percent:{hp/h["hp"]*100}%"></u><small>{hp} / {h["hp"]}</small></div>'
people=data('heroes')
books=data('books')
config=data('world')
m=MarkdownIt().enable('table')
styles=(root/'tools/layout.css').read_text('utf8')
body='<header id="top"><span>青 溪 卷　 /　 武 侠 策 略</span><h1>归雁录</h1><em>渡口那个人，<br>还记得你出过的招。</em></header>'
body+='<nav><a href="#top"><b class="song">归雁录</b></a>'+''.join(f'<a href="#s{i}">{name}</a>' for i,name in [(1,'总案'),(2,'三分钟开局'),(6,'养成'),(8,'战斗'),(11,'活江湖'),(14,'美术与界面'),(15,'制作'),(17,'名录')])+'</nav><main>'
grid='<div class="atlasGrid">'+''.join(f'<div>{tile(i)}<b>{h["name"]} · {h["role"]}</b></div>' for i,h in enumerate(people))+'</div>'
atlas='<div class="map">'+''.join(f'<a title="{n["host"]}" href="#n{i}" style="left:{n["x"]}%;top:{n["y"]}%">{n["name"]}</a>' for i,n in enumerate(config['nodes']))+'</div>'
atlas+='<figcaption>青溪地理图　·　点地名查看相邻地点和可得武学。坐标与开发用表一致。</figcaption><div id="notes">'
for i,n in enumerate(config['nodes']):
    ways=[a if b==n['id'] else b for a,b in config['edges'] if n['id'] in [a,b]]
    dest='、'.join(p['name'] for p in config['nodes'] if p['id'] in ways)
    reward='、'.join(p['name'] for p in books if p['sourceId']==n['id'])
    atlas+=f'<aside id="n{i}"><b>{n["name"]}　｜　{n["host"]}</b><br>相邻　{dest}<br>藏书　{reward}</aside>'
atlas+='</div>'
styles+='aside{display:none;background:#ebe5d6;padding:14px 20px;border-left:4px solid #a43923;scroll-margin-top:min(76vh,715px)}aside:target{display:block}.card .tile{width:100%}.tray .tile{margin:0} h2{scroll-margin-top:20px}#s1{margin-top:35px}'
fight='<div class="fight"><div class="quest">渡口断后　·　让叶岚撑过飞燕刺</div><div class="row">'+''.join(card(i,hp) for i,hp in [(1,600),(2,150),(0,480),(4,180)])+'</div><div class="tray">'+''.join(f'<div>{tile(i,True)}<span>{books[i]["name"]}<br><small>{t}</small></span></div>' for i,t in [(24,'贺山代受'),(8,'叶岚减伤'),(25,'沈孤舟先制')])+'</div></div><figcaption>渡口选招界面设计稿　·　以交付的背景与图集排版。此处为静态示意。</figcaption>'
for j,f in enumerate(sorted((root/'design').glob('*.md'))):
    src=f.read_text('utf8')
    s=m.render(src)
    s=re.sub(r'<h1>.*?</h1>',lambda q:'<h1 class="banner">'+q[0][4:] if j else '',s)
    s=re.sub(r'<h2>(\d\d)',lambda q:'<h2 id="s'+str(int(q[1]))+'">'+q[1],s)
    for k,rep in [('cover',''),('map',atlas),('duel',fight),('atlas',grid),('books','')]:
        s=re.sub(r'<p><img src="\.\./art/'+k+r'\.png"[^>]*></p>',lambda q:rep,s)
    if j==4:
        s=re.sub(r'<td>S(\d\d)</td>',lambda q:'<td>'+tile(int(q[1])-1,True)+q[0][4:],s)
    body+=s.replace('<table>','<div class="wrap"><table>').replace('</table>','</table></div>')
body+='</main><footer><a href="#top">归雁录　·　青溪卷　　回到卷首 ↑</a></footer>'
styles+='body{overflow-wrap:anywhere}table{overflow-wrap:normal}pre{max-width:100%}td{overflow-wrap:anywhere}th{white-space:normal}'
for key in ['cover','map','duel','atlas','books']:
    styles=styles.replace("var(--"+key+")",img(key).split(':',1)[1][:-1])
html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>归雁录｜青溪卷 · 游戏设计案</title><style>'+styles+'</style><body>'+body+'</body></html>'
assert '<img ' not in body
assert len(re.findall('<h2 id=',body))==19
(root/'归雁录-完整策划案.html').write_text(html,'utf8')
print(len(body),len(html))
