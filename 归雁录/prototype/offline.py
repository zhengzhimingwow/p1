import re,base64,json
from pathlib import Path
p=Path(__file__).resolve().parent
src=p/'index.html'
s=src.read_text('utf8')
for name in ['duel','report']:
    code=(p/(name+'.mjs')).read_text('utf8')
    s=re.sub(r"^import \{ .*? \} from '\./"+name+r"\.mjs';",lambda m:code,s,flags=re.M)
def get(k):return json.loads((p.parent/'data'/(k+'.json')).read_text('utf8'))
t=get('tests')
for i in t['tests']:
    i.pop('expectedHP')
    i.pop('win')
s=re.sub(r'^const \[tests, heroes, books\].*?;$',lambda m:'const [tests, heroes, books]='+json.dumps([t,get('heroes'),get('books')],ensure_ascii=False)+';',s,flags=re.M)
for k in ['duel','atlas','books']:
    s=s.replace('../art/'+k+'.png','data:image/png;base64,'+base64.b64encode((p.parent/'art'/(k+'.png')).read_bytes()).decode())
assert not re.search(r"^import |fetch\(|expectedHP",s,re.M)
(p.parent/'渡口试玩.html').write_text(s,'utf8')

