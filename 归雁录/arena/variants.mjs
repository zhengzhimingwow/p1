// 差分验收。保持八人完全相同，仅切换一个招式或天赋；比较每次实质状态变化，忽略描述性文字。
import {readFileSync} from 'node:fs';
import {resolveBattle} from './engine.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url),'utf8'));
const heroes=read('heroes'),books=read('books');
let seed=7365;
function int(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296)}
function shuffle(list){
 const out=list.slice();
 for(let j=out.length-1;j>0;j--){let i=int(j+1);[out[j],out[i]]=[out[i],out[j]]}
 return out
}
function side(){
 const cols=['套路','内功','轻功','秘技'].map(t=>shuffle(books.filter(b=>b.type===t).map(x=>x.id)));
 return shuffle(heroes).slice(0,4).map(h=>{
   const slots=[0,1,2,3,3].map(n=>cols[n].pop());
   return {hero:h.id,alt:false,slots,variants:[]}
 })
}
function trace(params){
 let r=resolveBattle(params);
 return r.events.filter(e=>e.type==='damage'||e.type==='heal'||e.type==='attack'||e.type==='shield').map(e=>[e.type,e.actor,e.target,e.amount]).join('|')+';'+r.final.map(s=>s.hp+'/'+s.shield);
}
let missing=new Set([...heroes,...books].map(u=>u.id)),tries=0;
for(let i=0;i<Number(process.argv[2]||180)&&missing.size;i++){
  const left=side(),right=side();
  let params={left,right,heroes,books},ref=trace(params);
  for(const member of [...left,...right]){
    for(const id of [member.hero,...member.slots]){
      if(!missing.has(id))continue;
      tries++;
      if(id===member.hero)member.alt=true;else member.variants=[id];
      if(trace(params)!==ref)missing.delete(id);
      member.alt=false;member.variants=[];
    }
  }
}
console.log('仅切换分支，出手或战果产生差异的天赋与武学',52-missing.size,'/52；对照次数',tries,'未观察到差异',Array.from(missing));
if(missing.size)process.exitCode=1;
