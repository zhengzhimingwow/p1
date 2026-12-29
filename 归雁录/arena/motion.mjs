// The replay timeline uses immutable event indices. No combat rules or randomness live here.
import { drawFighter } from './figure.mjs';

const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const mix=(a,b,p)=>a+(b-a)*p;
const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const tau=Math.PI*2;
const hitTypes=new Set(['attack','counter','chase']);
const impactTypes=new Set(['damage','heal','shield']);
const tint={S01:'#97fff8',S02:'#ffab59',S03:'#afe4ff',S04:'#ffda69',S05:'#84ffc9',S06:'#d388ff',S07:'#92e8ff',S08:'#ffc974',S26:'#ff7740',H02:'#ffb543',H04:'#ff8147',S27:'#ffd985',S28:'#a9fff3'};
const pos=i=>Number.isInteger(i)&&i>=0&&i<8;
const foe=(i,j)=>pos(i)&&pos(j)&&(i<4)!==(j<4);
const isBlow=e=>e.type==='damage'&&e.skill!=='POISON'&&foe(e.actor,e.target);

function compose(model){
  const seen=new Set();
  return model.steps.map(step=>{
    const groups=[];
    let part=[],kind='primary',hits=0;
    const flush=()=>{if(part.length)groups.push({evs:part,kind});part=[];hits=0;kind='primary'};
    // Keep each hit, its own guard, and its secondary effects together.
    for(const e of step.events){
      if(hitTypes.has(e.type)||e.type==='guard'&&hits||isBlow(e)&&hits)flush();
      if(hitTypes.has(e.type))kind=e.type;
      if(isBlow(e))hits++;
      part.push(e);
    }
    flush();
    for(let i=0;i<groups.length;i++){
      const g=groups[i], evs=g.evs;
      const hit=evs.find(isBlow);
      const ref=hit||evs.find(e=>hitTypes.has(e.type))||evs.find(e=>impactTypes.has(e.type))||evs[0];
      const a=ref.actor,b=ref.target,skill=ref.skill,guard=evs.find(e=>e.type==='guard');
      const strike=!!hit, reaction=['counter','chase'].includes(g.kind);
      const pre=evs[0].prevState,post=evs.at(-1).state;
      const cut=strike&&!reaction&&skill!=='BASIC'&&(!seen.has(a)||skill==='S26');
      if(cut)seen.add(a);
      const contact=strike&&!['S05','S06','S07'].includes(skill);
      const kill=evs.some(e=>e.type==='death');
      let ms=strike?(reaction?490:i?425:670):evs.some(e=>impactTypes.has(e.type))?285:180;
      if(kill)ms+=150;
      if(guard)ms+=60;
      Object.assign(g,{a,b,hit,skill,strike,contact,guard,kill,cut,reaction,pre,post,ms,i,step,
        lead:cut?420:0, color:tint[skill]||(a<4?'#99fce9':'#ffb06b')});
    }
    return groups;
  });
}

// Small synthesized percussion and air transients. Off until enabled by the listener.
function instruments(win){
  let audio,bus,noise,enabled=false;
  function toggle(){
    if(!audio){
      const AC=win.AudioContext||win.webkitAudioContext;
      if(!AC)throw new Error('Web Audio unavailable');
      audio=new AC();bus=audio.createGain();bus.gain.value=.21;bus.connect(audio.destination);
      noise=audio.createBuffer(1,Math.round(audio.sampleRate*.4),audio.sampleRate);
      let s=91;const a=noise.getChannelData(0);
      for(let i=0;i<a.length;i++){s=(Math.imul(s,1664525)+1013904223)>>>0;a[i]=s/2147483648-1}
    }
    audio.resume().catch(()=>{});enabled=!enabled;bus.gain.value=enabled?.21:0;return enabled;
  }
  function note(f,end,volume,duration,air=false,offset=0){
    if(!enabled||!audio||audio.state!=='running')return;
    const at=audio.currentTime+offset;
    const src=air?audio.createBufferSource():audio.createOscillator(),env=audio.createGain();
    let hz=src.frequency;
    if(air){
      src.buffer=noise;const filter=audio.createBiquadFilter();filter.type='bandpass';filter.Q.value=1.4;
      hz=filter.frequency;src.connect(filter);filter.connect(env);
    }else src.connect(env);
    hz.setValueAtTime(f,at);hz.exponentialRampToValueAtTime(end,at+duration);
    env.gain.setValueAtTime(0,at);env.gain.linearRampToValueAtTime(volume,at+.008);
    env.gain.exponentialRampToValueAtTime(.0001,at+duration);
    env.connect(bus);src.start(at);src.stop(at+duration+.01);
  }
  function play(g,phase){
    if(!enabled)return;
    if(phase==='swing'){note(510,3000,.67,.24,true);return}
    if(g.strike){
      const clang=g.guard||g.reaction||g.pre[g.b].shield;
      note(170,46,.68,.22);note(3200,450,.85,.14,true);
      if(clang){note(1468,1451,.26,.27);note(2250,2230,.12,.19)}
      else if(g.skill!=='S04')note(940,450,.12,.1);
    }else if(g.evs.some(e=>e.type==='heal'&&e.amount>0)){
      note(523,525,.2,.25);note(784,785,.17,.29,false,.065);
    }
  }
  return {toggle,play,destroy(){if(audio)audio.close().catch(()=>{})}};
}

export function createStage(container,model,inspect){
  const el=container.querySelector('.gyr-stage'),doc=el.ownerDocument,win=doc.defaultView;
  const canvas=doc.createElement('canvas');
  canvas.className='yun-stage';canvas.setAttribute('aria-label','演武场，点选场上侠客可查看武学');
  el.prepend(canvas);
  const ctx=canvas.getContext('2d'),score=compose(model),sound=instruments(win);
  const motion=win.matchMedia('(prefers-reduced-motion: reduce)');
  // Reuse the editor's atlas so the offline version only needs one copy.
  const assets={faces:new win.Image()};
  const portrait=container.querySelector('.portrait');
  if(portrait){
    const url=win.getComputedStyle(portrait).backgroundImage;
    if(url.startsWith('url("'))assets.faces.src=url.slice(5,-2);
  }
  const ready=assets.faces.decode().catch(()=>{});
  const names=model.fighters.map(f=>f.name);

  let width=0,height=0,unit=1,narrow=false,ratio=1,boxes=[],last=null,stopped=false;
  function resize(){
    width=el.clientWidth;height=el.clientHeight;if(!width||!height)return;
    narrow=width<800;ratio=Math.min(2,win.devicePixelRatio||1);
    unit=clamp(Math.min(width/1320,height/620),.7,1.55);
    canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    if(last)paint(...last);
  }
  function pick(e){
    const r=canvas.getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;
    const b=boxes.slice().reverse().find(v=>px>=v.x&&px<=v.x+v.w&&py>=v.y&&py<=v.y+v.h);
    if(b)inspect(b.i);
  }
  const obs=new ResizeObserver(resize);obs.observe(el);canvas.addEventListener('click',pick);
  const rng=(i)=>{const a=Math.sin(i*733.52+14.16)*43758.54;return a-Math.floor(a)};
  function oval(x,y,rx,ry,fill,stroke,lw=1){
    if(rx<0||ry<0)return;
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,tau);
    if(fill){ctx.fillStyle=fill;ctx.fill()}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}
  }
  function glow(x,y,r,color,power){
    if(power<=0||r<1)return;
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,color);grad.addColorStop(1,color+'00');
    ctx.save();ctx.globalAlpha*=clamp(power);ctx.globalCompositeOperation='lighter';ctx.fillStyle=grad;
    ctx.fillRect(x-r,y-r,r*2,r*2);ctx.restore();
  }
  function text(t,x,y,size,ink,weight=700,outline=0){
    ctx.save();ctx.font=weight+' '+Math.round(size)+'px KaiTi,STKaiti,SimSun,serif';
    ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle=ink;
    ctx.lineJoin='round';ctx.shadowColor='#140e08b0';ctx.shadowBlur=3;
    if(outline){ctx.strokeStyle='#24170ed9';ctx.lineWidth=outline;ctx.strokeText(t,x,y)}
    ctx.fillText(t,x,y);ctx.restore();
  }
  function home(i){
    const left=i<4,rank=i%4;
    const [dx,dy]=narrow?[[.405,.752],[.316,.568],[.174,.865],[.109,.655]][rank]:
      [[.393,.784],[.333,.601],[.269,.899],[.225,.693]][rank];
    const size=Math.min(height*(narrow?.235:.265),width*(narrow?.255:.132))*
      ((dy-.58)*.61+.91);
    const x=width*(left?dx:1-dx);
    return {x,y:height*dy,h:size,dir:left?1:-1,i,alpha:1,z:0};
  }
  function imageBody(v,ghost=false){
    const {x,y,h,i}=v;
    drawFighter(ctx,v,model.fighters[i].tile);
    if(!ghost)boxes.push({x:x-h*.25,y:y-h,w:h*.5,h:h+18,i});
  }
  function ground(v,u,highlight){
    const {x,y,h,alpha,i}=v;
    ctx.save();ctx.globalAlpha=alpha;
    oval(x,y,h*.34,h*.055,'#22190f82');oval(x,y,h*.25,h*.034,'#120e0c9c');
    const col=i<4?'#78ffe1':'#ff8d54';
    oval(x,y,h*.36,h*.068,null,highlight?'#ffe48d':col,highlight?2.2:1.25);
    if(highlight)oval(x,y,h*.42,h*.089,null,'#fff4b2ae',1);
    if(u.poison)glow(x,y,h*.27,'#d273ff',.52);
    ctx.restore();
  }
  function plate(v,u){
    const {x,y,h,i,alpha}=v;if(alpha<.5)return;
    const sz=narrow?11:Math.max(12,14*unit),w=names[i].length*sz+sz*1.25;
    const py=y+Math.max(sz*1.1,h*.137);
    ctx.save();ctx.globalAlpha=alpha;
    ctx.fillStyle=i<4?'#0c342fea':'#631d13e8';ctx.fillRect(x-w/2,py-sz*.65,w,sz*1.32);
    ctx.fillStyle='#1c211d';ctx.fillRect(x-w/2,py+sz*.67,w,2.4);
    ctx.fillStyle=i<4?'#83edd7':'#ff9572';ctx.fillRect(x-w/2,py+sz*.67,w*u.hp/u.maxHp,2.4);
    text(names[i],x,py,sz,'#fffbe6');ctx.restore();
  }
  function shield(v,time,strong){
    const {x,y,h,dir}=v;
    ctx.save();ctx.globalAlpha*=strong?.93:.55;
    ctx.translate(x,y-.46*h);ctx.scale(dir,1);ctx.rotate(-.06);
    const grad=ctx.createLinearGradient(0,0,h*.52,0);
    grad.addColorStop(0,'#ffdf6600');grad.addColorStop(1,'#ffdf6970');
    ctx.fillStyle=grad;ctx.strokeStyle='#ffe3a3';ctx.lineWidth=strong?3:1.3;
    ctx.beginPath();ctx.arc(-h*.12,0,h*.59,-1.14,1.14);ctx.fill();ctx.stroke();
    if(strong){ctx.beginPath();ctx.arc(-h*.12,0,h*.63,-.92,.92);ctx.stroke()}
    ctx.restore();
  }

  function dust(time){
    const count=narrow?9:20;
    for(let i=0;i<count;i++){
      const p=(time/12500*(.7+rng(i)*.55)+rng(i+6))%1;
      const x=width*(1.08-p*1.25)+Math.cos(i*15+p*12)*39;
      const y=height*((p*1.4+rng(i*5))%1);
      ctx.save();ctx.translate(x,y);ctx.rotate(i+p*21);ctx.globalAlpha=.72;
      oval(0,0,(3+rng(i+12)*5)*unit,(.45+Math.abs(Math.sin(i+p*9))*1.8)*unit,i%3?'#d95b18':'#f6c673');
      ctx.restore();
    }
  }
  function ribbonSlash(x,y,h,d,phase,color,angle){
    ctx.save();ctx.translate(x,y);ctx.scale(d,1);ctx.rotate(angle);
    const l=h*(.42+.65*ease(phase*2.8)), r=h*.44;
    ctx.globalAlpha=1-ease((phase-.28)/.68);
    const arc=(offset,thickness,c)=>{
      ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(-l,r*.48+offset);
      ctx.quadraticCurveTo(l*.09,-r*1.23+offset,l*.82,-r*.39+offset);
      ctx.quadraticCurveTo(l*.15,-r*1.24+offset+thickness,-l,r*.48+offset);ctx.fill();
    };
    arc(0,h*.29,color+'88');arc(0,h*.12,'#fffdeb');arc(-h*.052,h*.028,color);
    arc(h*.117,h*.03,'#fff8d6');ctx.restore();
  }
  function burst(x,y,h,phase,color,count,mode){
    ctx.save();ctx.translate(x,y);
    for(let i=0;i<count;i++){
      const a=tau*rng(i+8),s=.15+rng(i*3+4)*.76;
      const travel=1-(1-clamp(phase))**2;
      const u=travel*h*s,v=mode==='heal'?h*.45*(1-2*phase):h*phase*phase*.34;
      const px=mode==='heal'?Math.sin(a)*h*.27:Math.cos(a)*u;
      const py=mode==='heal'?v-h*rng(i)*.45:v+Math.sin(a)*u*.76;
      ctx.globalAlpha=(1-clamp(phase))**.8;
      ctx.fillStyle=i%3?color:'#fffde3';ctx.beginPath();
      ctx.moveTo(px,py);ctx.lineTo(px+2,py+2);
      ctx.lineTo(px-Math.cos(a)*h*s*.23,py-Math.sin(a)*h*s*.13);ctx.fill();
    }
    ctx.restore();
  }
  function hitEffect(g,locations,t){
    const {a,b,skill,color,contact}=g;
    const v=locations[a],target=locations[b],dir=v.dir,h=target.h;
    const x=target.x-dir*h*.18,y=target.y-h*.53;
    const p=clamp((t-.4)/.6);
    if(!contact&&t>.13&&t<.55){
      const u=clamp((t-.13)/.32);
      for(let j=0;j<3;j++){
        const off=(j-1)*h*.17,x1=v.x+dir*v.h*.21,y1=v.y-v.h*.56;
        const X=mix(x1,x,u),Y=mix(y1,y,u)+Math.sin(Math.PI*u)*off;
        ctx.save();ctx.translate(X,Y);ctx.rotate(Math.atan2(y-y1,x-x1));
        const grad=ctx.createLinearGradient(-h*.96,0,0,0);
        grad.addColorStop(0,color+'00');grad.addColorStop(1,'#fffef5');
        oval(-h*.44,0,h*.45,2.2*unit,grad);
        if(skill==='S07')oval(0,0,9*unit,h*.18,null,color,1.4);
        ctx.restore();glow(X,Y,h*.17,color,.8);
      }
    }
    if(t<.36)return;
    const blocked=g.guard||g.pre[b].shield>0,weapon=skill==='BASIC'?model.fighters[a].heroId:skill;
    const heavy=['H02','S04','S08','S27','H06','H12'].includes(weapon);
    const clashColor=blocked?'#ffda74':color;
    if(heavy||!contact){
      ctx.save();ctx.globalAlpha=1-p;ctx.lineWidth=2;
      for(let j=0;j<3;j++)oval(x,y,h*(.13+p*.5+j*.039),h*(.13+p*.5+j*.039),null,j===0?'#fff5cf':color,2.1*unit);
      ctx.restore();
    }else {
      ribbonSlash(x,y,h,dir,p,color,g.i%2?.74:-.52);
      if(skill==='S26'||skill==='S02'||g.reaction)ribbonSlash(x,y,h*.71,dir,p,'#ffe596',.95);
    }
    glow(x,y,h*(.3+p*.29),clashColor,(1-p)**2*.94);
    burst(x,y,h,p,clashColor,blocked?25:16);
    if(blocked){
      ctx.save();ctx.translate(x,y);ctx.rotate(.85);ctx.globalAlpha=1-p;
      oval(0,0,h*.5,h*.012,'#ffffdb');oval(0,0,h*.012,h*.37,'#fffce4');ctx.restore();
    }
  }
  function cutin(g,p){
    const img=assets.faces,f=model.fighters[g.a];if(!img?.naturalWidth||!f)return;
    const d=g.a<4?1:-1;
    const k=narrow?.86:1,wide=Math.min(width*.67,636*unit)*k;
    const high=Math.min(height*.21,wide*.28);
    const cx=width*.5-d*wide*(.25*(1-ease(p*4))-.1*ease((p-.72)*4));
    const cy=narrow?Math.max(191,height*.4):height*.348,fade=clamp(p*7)*clamp((1-p)*5);
    ctx.save();ctx.globalAlpha=fade;ctx.fillStyle='#1a130f47';ctx.fillRect(0,0,width,height);
    ctx.translate(cx,cy);ctx.rotate(-.047);ctx.save();ctx.scale(d,1);
    const edge=wide*.5;
    ctx.beginPath();
    for(let j=0;j<2;j++)for(let n=0;n<=90;n++){
      const u=j?1-n/90:n/90;
      const yy=(j?1:-1)*high*(.53-rng(n+223*j)*.095)*Math.min(1,Math.sqrt(7*Math.min(u,1-u)));
      ctx.lineTo((u-.5)*wide,yy);
    }
    ctx.closePath();ctx.clip();
    const bg=ctx.createLinearGradient(-edge,0,edge,0);
    bg.addColorStop(0,'#40291b');bg.addColorStop(.42,'#161911');bg.addColorStop(1,d===1?'#103e3b':'#641b13');
    ctx.fillStyle=bg;ctx.fillRect(-edge,-high,wide,high*2);
    const sw=img.naturalWidth/4,sh=img.naturalHeight/3,tw=wide*.46;
    const tx=(f.tile%4)*sw,ty=Math.floor(f.tile/4)*sh;
    ctx.drawImage(img,tx+sw*.04,ty+sh*.075,sw*.92,sh*.85,-edge-high*.13,-tw*.41,tw,tw*.91);
    const wash=ctx.createLinearGradient(-wide*.34,0,-wide*.03,0);
    wash.addColorStop(0,'#12161200');wash.addColorStop(.92,'#161911');ctx.fillStyle=wash;
    ctx.fillRect(-wide*.34,-high,wide*.32,high*2);
    ctx.restore();
    for(let n=0;n<16;n++)oval((rng(n)-.5)*wide,(n%2?1:-1)*high*(.39+rng(n)*.12),rng(n+9)*wide*.14,.5,'#ffda8c');
    const ability=model.resolveSkill(g.skill,g.a);
    text(ability.rawName||ability.name,wide*.144*d,high*.07,Math.min(high*.51,wide*.095),'#fff2cf',900);
    text(f.name+'  ·  '+(ability.isVariant?'变招':'出招'),wide*.14*d,-high*.29,Math.max(10,high*.135),'#ffd07a');
    ctx.restore();
  }
  function paint(snapshot,g=null,t=1,lead=-1,time=0){
    last=[snapshot,g,t,lead,time];if(!width||stopped)return;
    ctx.clearRect(0,0,width,height);boxes=[];
    const reduced=motion.matches;
    if(!reduced)dust(time);
    const loc=Array.from({length:8},(_,i)=>home(i));
    for(const v of loc)v.time=reduced?0:time;
    const a=g?.a,b=g?.b,active=pos(a)?loc[a]:null,target=pos(b)?loc[b]:null;
    const dx=active?.dir||1;
    const charge=ease(t/.16),entry=ease((t-.12)/.28),exit=ease((t-.66)/.34);
    const hitP=clamp((t-.43)/.57);
    const reach=entry*(1-exit);
    const recoil=Math.sin(Math.PI*clamp(hitP*1.9))*(reduced?0:1);
    if(g?.strike&&active&&target){
      // The central circle is the duel plane. Both combatants step in so that
      // the attacking hand meets the defender's guard at the contact frame.
      const lane=height*(narrow?.805:.831);
      const size=Math.min(width*(narrow?.297:.16),height*(narrow?.26:.319));
      const drift=(dx>0?1:-1)*width*(narrow?.014:.018);
      const center=width*.5+(g.contact?drift:0);
      const receive=g.contact&&!reduced?ease(t/.29)*(1-ease((t-.71)/.29)):0;
      target.x=mix(target.x,center+dx*size*.306,receive)+dx*size*.062*recoil;
      target.y=mix(target.y,lane,receive);target.h=mix(target.h,size,receive);

      target.z=4;
      if(t>=.14&&t<.87)active.art=g.skill;
      if(!reduced){
        target.recoil=recoil;
        target.block=ease((t-(g.guard?.12:.32))/.12)*(1-ease((t-.67)/.25));
        active.attack=ease((t-.24)/.19)*(1-ease((t-.55)/.4));
        active.wind=charge*(1-ease((t-.22)/.18));
      }
      const lunge=g.contact&&!reduced?reach:0;
      const start=home(a);
      active.x=mix(start.x,center-dx*size*.314,lunge)-dx*size*.055*charge*(1-entry);
      active.h=mix(start.h,size,lunge);
      active.y=mix(start.y,lane,lunge)-Math.sin(lunge*Math.PI)*size*.27;
      active.z=5;
      if(g.contact&&t>.07&&t<.41&&!reduced){
        for(let j=3;j>=1;j--){
          const u=clamp(entry-j*.13);
          imageBody({...active,x:mix(start.x,center-dx*size*.314,u),y:mix(start.y,lane,u)-Math.sin(u*Math.PI)*size*.27,alpha:.34-j*.075},true);
        }
      }
    }else if(active&&g&&t<.79){
      if(!reduced)active[g.evs.some(e=>e.type==='shield')?'block':'wind']=Math.sin(t/.79*Math.PI);
    }
    const sorted=loc.slice().sort((l,r)=>l.z-r.z||l.y-r.y);
    let shade=false;
    for(const v of sorted){
      if(v.z&&!shade&&!reduced){
        shade=true;
        ctx.fillStyle='rgba(13,15,17,'+(.28*reach)+')';ctx.fillRect(0,0,width,height);
      }
      if(g?.strike&&!reduced&&!v.z){
        const avoid=reach*(narrow?.8:.44);
        v.x-=v.dir*avoid*width*(v.i%4===0?.123:.012);
        v.y-=avoid*height*(v.i%4===0?.084:.02);
      }
      const u=snapshot[v.i],fall=g&&g.pre[v.i]?.hp>0&&u.hp<=0;
      if(!u.hp&&!fall)continue;
      if(fall){v.block=1;v.alpha=1-ease(hitP);v.x+=v.dir*-hitP*25}
      if(g?.strike&&v.z===0&&!reduced)v.alpha=1-.36*reach;
      if(v.alpha<.01)continue;
      const emphasis=g&&v.i===a&&t<.91;
      ground(v,u,emphasis);
      if(emphasis)glow(v.x,v.y-v.h*.47,v.h*.78,g.color,.32);
      imageBody(v);
      if(u.shield>0||v===target&&g.guard&&t>.12&&t<.81)shield(v,time,v===target&&t>.2&&t<.75);
      plate(v,u);
    }
    if(g){
      if(g.strike&&!reduced)hitEffect(g,loc,t);
      if(g.guard&&pos(g.guard.target)&&!reduced&&t>.09&&t<.8){
        const ally=loc[g.guard.target];
        ctx.save();ctx.globalAlpha=.9*reach;shield(ally,time,true);ctx.restore()
      }
      const labels=new Map();
      for(const e of g.evs){
        if(!pos(e.target)||!impactTypes.has(e.type))continue;
        const v=loc[e.target],h=v.h,p=hitP,x=v.x,y=v.y-h*.55;
        const special=e.type==='heal'||e.skill==='POISON'||e.type==='shield';
        const c=e.type==='heal'?'#83ffca':e.type==='shield'?'#ffdc7f':e.skill==='POISON'?'#dab1ff':'#fff1c7';
        if(special&&t>.36&&!reduced){
          glow(x,y,h*.68,c,.53*(1-p));burst(x,y,h,p,c,12,e.type==='heal'?'heal':'aura');
        }
        if(t<.43||!e.amount&&e.type!=='damage')continue;
        const list=labels.get(e.target)||[];
        list.push([e.type==='damage'?(e.amount?'−'+e.amount:'格挡'):e.type==='heal'?'+'+e.amount:'盾 +'+e.amount,c]);
        const lost=e.prevState[e.target].shield-e.state[e.target].shield;
        if(e.type==='damage'&&lost>0)list.push(['抵挡 '+lost,'#ffde80']);
        labels.set(e.target,list);
      }
      for(const [i,list] of labels){
        const v=loc[i],s=narrow?17:clamp(unit*26,17,44);
        let y=v.y-v.h*(1.05+.23*hitP);
        if(narrow)y=Math.max(height*.3+s*list.length,y);
        for(let j=0;j<list.length;j++)text(list[j][0],v.x,y-j*s,list[j][0].length>4?s*.75:s,list[j][1],900,3);
      }
      const action=g.guard?names[g.guard.actor]+'护住'+names[g.guard.target]:
        g.kind==='counter'?names[a]+'反击':g.kind==='chase'?names[a]+'追击':g.kill?'击破':null;
      if(action&&t>.19&&t<.95){
        const baseline=narrow?Math.max(177,height*.41):Math.max(132,height*.305);
        text(action,width*.5,baseline,narrow?19:31*unit,'#ffdf91',900,4);
      }
      if(lead>=0&&!reduced)cutin(g,lead);
    }
  }
  resize();
  return {ready,score,paint,sound,dispose(){
    stopped=true;obs.disconnect();canvas.removeEventListener('click',pick);sound.destroy();last=null;canvas.remove();
  }};
}
