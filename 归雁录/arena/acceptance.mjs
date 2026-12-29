// 独立验收。只导入公开接口，不访问战斗内部对象。
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {resolveBattle} from './engine.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const heroes=read('../data/heroes.json'),books=read('../data/books.json'),defaultTeams=read('./lineups.json');
const groups=['套路','内功','轻功','秘技'].map(t=>books.filter(x=>x.type===t).map(x=>x.id));
let seed=0x417;
const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2**32);
function mix(items){
  const a=[...items];
  for(let j=a.length-1;j>0;j--){let i=Math.floor(rng()*(j+1));[a[j],a[i]]=[a[i],a[j]]}
  return a
}
function team(){
  const s=groups.map(mix);
  return mix(heroes).slice(0,4).map(({id:hero})=>{
    const slots=[0,1,2,3,3].map(t=>t>0&&rng()<0.12?null:s[t].pop());
    return {hero,slots,alt:rng()<.5,variants:slots.filter(x=>x&&rng()<.5)}
  })
}
function validate(t,compare){
 const args={heroes,books,...t},before=JSON.stringify(args);
 const r=resolveBattle(args);
 assert.equal(JSON.stringify(args),before,'mutated config');
 if(compare)assert.equal(JSON.stringify(resolveBattle(args)),JSON.stringify(r),'non deterministic');
 assert.equal(r.initial.length,8);
 assert.equal(r.final.length,8);
 assert.ok(['left','right','draw'].includes(r.winner));
 assert.ok(Number.isInteger(r.rounds)&&r.rounds>=0&&r.rounds<=8);
 const ids=[...t.left,...t.right].map(u=>u.hero);
 const max=ids.map(id=>heroes.find(h=>h.id===id).hp);
 const delta=Array(8).fill(0);
 let last=0;
 for (let [i,e] of r.events.entries()){
  assert.equal(e.seq,i+1);
  assert.ok(e.round>=last&&e.round<=8);last=e.round;
  assert.ok(e.text?.trim().length>0);
  assert.equal(e.state.length,8);
  for(let j=0;j<8;j++){
    let u=e.state[j];
    assert.equal(u.hero,ids[j]);
    assert.equal(u.maxHp,max[j]);
    assert.ok(Number.isInteger(u.hp)&&u.hp>=0&&u.hp<=u.maxHp);
    assert.ok(Number.isInteger(u.poison)&&u.poison>=0&&u.poison<=5);
    assert.ok(Number.isInteger(u.shield)&&u.shield>=0&&u.shield<=u.maxHp/2);
    if(i&&r.events[i-1].state[j].hp===0) assert.equal(u.hp,0,'revival');
  }
  if(['damage','heal'].includes(e.type)) {
    assert.ok(Number.isInteger(e.target)&&e.target>=0&&e.target<8);
    assert.ok(Number.isInteger(e.amount)&&e.amount>=0);
    delta[e.target]+=e.amount*(e.type==='heal'?1:-1)
  }
 }
 assert.deepEqual(r.events.at(-1).state,r.final);
 for(let j=0;j<8;j++)assert.equal(r.initial[j].hp+delta[j],r.final[j].hp,'unaccounted hp '+j);
 const sums=team=>team.reduce((s,h)=>s+h,0);
 let hp=r.final.map(u=>u.hp);
 const diff=sums(hp.slice(0,4))*sums(max.slice(4))-sums(hp.slice(4))*sums(max.slice(0,4));
 assert.equal(r.winner,diff>0?'left':diff<0?'right':'draw');
 return r;
}
const opening=validate(defaultTeams,true);
console.log('默认编队',opening.winner,opening.rounds,opening.events.length,opening.final.map(h=>h.hp));
for(let action of [
 a=>a.left[0].slots[0]=null,
 a=>a.left[0].hero=a.left[1].hero,
 a=>a.left[0].slots[2]=a.left[1].slots[2],
 a=>a.left[0].slots[0]='S40',
 a=>a.left[0].variants=['S99'],
 a=>a.left[0].slots[2]='S99']){
 const x=structuredClone(defaultTeams);action(x);
 assert.throws(()=>resolveBattle({...x,heroes,books}));
}
let seen=new Set(),results={left:0,right:0,draw:0},total=0,longest=0,count=Number(process.argv[2]||300);
for(let i=0;i<count;i++){
 let left=team(), right=i%20===0?structuredClone(left):team();
 for(const u of [...left,...right]){
   seen.add(u.hero+u.alt);
   for(const s of u.slots.filter(Boolean)) seen.add(s+u.variants.includes(s));
 }
 try{
 const r=validate({left,right},i<20);
 results[r.winner]++; total+=r.events.length;longest=Math.max(longest,r.events.length);
 }catch(e){console.error('case',i, JSON.stringify({left,right}));throw e}
}
console.log({count,results,total,longest,loadedStates:seen.size});
if(count>=100)assert.equal(seen.size,104)

