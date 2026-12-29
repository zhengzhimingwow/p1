import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {resolveBattle} from './engine.mjs';
const read=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url),'utf8'));
const heroes=read('heroes'), books=read('books');
const unit=(hero,style,inner=null,move=null,a=null,b=null,variants=[])=>({hero,alt:false,slots:[style,inner,move,a,b],variants});
const team=()=>[unit('H05','S03'),unit('H10','S02'),unit('H11','S08'),unit('H03','S05')];
const defenders=()=>[unit('H12','S01'),unit('H02','S04'),unit('H03','S05'),unit('H10','S08')];
function first(left,right,h=heroes){
 const r=resolveBattle({left,right,heroes:h,books});
 return r.events.filter(e=>e.round===1 && e.type==='damage'&&e.actor===0);
}
test('三刺不带暴击，单次攻防差54，变招按85%忽略10点',()=>{
 const left=team(),right=defenders();
 assert.deepEqual(first(left,right).slice(0,3).map(e=>e.amount),[54,54,54]);
 left[0].variants=['S03'];
 assert.deepEqual(first(left,right).slice(0,3).map(e=>e.amount),[52,52,52]);
});
test('直接减伤和护盾分开记账，盾用尽才扣血',()=>{
 const left=team(),right=defenders();
 right[0].slots[1]='S09';right[0].slots[2]='S21';
 const d=first(left,right);
 assert.equal(d.at(-1).state[4].hp,594);
 assert.equal(d.at(-1).state[4].shield,0);
});
test('群体横江刀同时打两人，不被舍身诀拦截',()=>{
 const left=team(),right=defenders();
 left[0].slots[0]='S02';left[1].slots[0]='S03';right[1].slots[3]='S25';
 assert.deepEqual(first(left,right).map(e=>e.target),[4,5]);
});
test('三次攻击全部代受，间接反应不向对方递归',()=>{
 const left=team(),right=defenders();
 left[0].slots[3]='S27';right[1].slots[3]='S25';
 const r=resolveBattle({left,right,heroes,books});
 const root=r.events.find(e=>e.round===1&&e.type==='damage'&&e.actor===0).root;
 const d=r.events.filter(e=>e.root===root&&e.round===1&&e.type==='damage'&&e.actor===0);
 assert.deepEqual(d.map(e=>e.target),[5,5,5]);
 const c=r.events.filter(e=>e.root===d[0].root&&e.type==='damage'&&e.actor===5&&e.round===1);
 assert.deepEqual(c.map(e=>e.amount),[62,62,62]);
});
test('截流将一次反击从62减为31；变招改防追击，不再减反击',()=>{
 const left=team(),right=defenders();
 left[0].slots[3]='S33';right[1].slots[3]='S25';
 const run=()=>resolveBattle({left,right,heroes,books}).events.find(e=>e.type==='damage'&&e.actor===5&&e.target===0).amount;
 assert.equal(run(),31);left[0].variants=['S33'];assert.equal(run(),62)
});
test('先制暴增攻击面对破釜只能击至1血',()=>{
 const left=team(),right=defenders();
 left[0].slots[3]='S26';right[0].slots[3]='S39';
 const r=resolveBattle({left,right,heroes:heroes.map(h=>h.id==='H05'?{...h,atk:500}:h),books});
 assert.equal(r.events.filter(e=>e.round===0).at(-1).state[4].hp,1);
});
test('八轮镜像阵无法造成有效伤害，按双方总气血比例判平',()=>{
 const left=team();left[0].slots[1]='S13';
 const r=resolveBattle({left,right:structuredClone(left),heroes:heroes.map(h=>({...h,atk:1,def:500})),books});
 assert.equal(r.rounds,8);assert.equal(r.winner,'draw')
});
