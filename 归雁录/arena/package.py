"""将审核过的演武堂源码与美术一并离线打包。无需第三方库。"""
from pathlib import Path
import json, re, base64
here=Path(__file__).resolve().parent
root=here.parent
def read(path): return path.read_text(encoding='utf-8-sig')
def embed(m):
    return 'data:image/png;base64,'+base64.b64encode((root/'art'/m.group(1)).read_bytes()).decode()
def bundle(name):
    source=read(here/(name+'.mjs'))
    source=re.sub(r"(?m)^[ \t]*import .*?;[ \t]*$", "", source)
    source=re.sub(r'(?m)^export\s+', '',source)
    symbol={'figure':'drawFighter','motion':'createStage','editor':'mountEditor','replay':'mountReplay','engine':'resolveBattle','app':'startArena'}[name]
    return 'const '+symbol+'=(()=>{\n'+source+'\nreturn '+symbol+';\n})();\n'
doc=read(here/'index.html').replace('<link rel="stylesheet" href="./art.css">','<style>'+read(here/'art.css')+'</style>')
data=[json.loads(read(f)) for f in (root/'data/heroes.json',root/'data/books.json',here/'lineups.json')]
scripts=''.join(bundle(s) for s in ['engine','editor','figure','motion','replay','app'])
doc=doc.replace("import { startArena } from './app.mjs';",scripts)
doc=re.sub(r'(?m)^const \[heroes,books,teams\]=await .*?;$',lambda m:'const [heroes,books,teams]='+json.dumps(data,ensure_ascii=False)+';',doc)
doc=re.sub(r'\.\./art/([a-zA-Z_-]+\.png)',embed,doc)
assert 'fetch(' not in doc and "from './" not in doc and doc.count('</script>')==1
output=root/'青溪演武堂-4V4.html'
output.write_text(doc,encoding='utf-8')
print('Offline HTML:',output.stat().st_size)
