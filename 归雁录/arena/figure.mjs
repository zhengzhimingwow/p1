// Articulated side-view characters. Local coordinates in 160 units, feet at y=0.
const wardrobe=[
  ['#fff5d9','#96aba6','#263c42','#c43320','jian'],
  ['#5d6971','#303a44','#141a24','#cf8f3b','fist'],
  ['#b6e5b7','#509984','#164745','#f8df88','leaf'],
  ['#ff9552','#bc3c22','#561e23','#ffcd67','dao'],
  ['#587399','#263a5b','#121b30','#75bfd9','dagger'],
  ['#ffce6b','#c1752f','#592921','#ffdf88','fist'],
  ['#c09bdf','#79519b','#33223f','#efb5da','leaf'],
  ['#cbebef','#68adc2','#244866','#fff4c5','flute'],
  ['#feffff','#bdd6e2','#445777','#80ddff','jian'],
  ['#e6b358','#936039','#412921','#8bb3a0','staff'],
  ['#d96667','#992636','#4a1b2f','#ffcd76','fan'],
  ['#a59176','#66503d','#2b2021','#bd422d','dao']
];
const cache=new Map();
function trace(d){if(!cache.has(d))cache.set(d,new Path2D(d));return cache.get(d)}
export function drawFighter(c,v,n){
  const [light,mid,dark,trim,base]=wardrobe[n]||wardrobe[0];
  const weapon=({S01:'jian',S02:'dao',S03:'dagger',S04:'fist',S05:'leaf',S06:'leaf',S07:'flute',S08:'staff'})[v.art]||base;
  const ink='#181823',gold='#e9b957',skin='#f4c092',hair=n===8?'#e9faff':n===5?'#fff1d9':'#151622';
  const bulky=[1,5,11].includes(n),lady=[2,3,6,8,10].includes(n);
  const {x,y,h,dir,alpha}=v;
  const w=v.wind||0,a=v.attack||0,b=v.block||0,r=v.recoil||0;
  const breeze=Math.sin((v.time||0)/290+n*3.2);
  c.save();c.translate(x,y);c.scale(h*dir/160,h/160);c.globalAlpha*=alpha;
  c.lineJoin='round';c.lineCap='round';
  function path(d,f,s=ink,width=1.3){
    const p=trace(d);
    if(f){c.fillStyle=f;c.fill(p)}
    if(s){c.strokeStyle=s;c.lineWidth=width;c.stroke(p)}
  }
  function dot(x,y,size,col,line){
    c.beginPath();c.arc(x,y,size,0,Math.PI*2);c.fillStyle=col;c.fill();
    if(line){c.strokeStyle=line;c.lineWidth=1;c.stroke()}
  }
  function line(x,y,ex,ey,col,size){
    c.strokeStyle=col;c.lineWidth=size;c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke()
  }
  function strip(x,y,ex,ey,wide,narrow,fill,edge=ink){
    const ang=Math.atan2(ey-y,ex-x),dx=Math.sin(ang),dy=-Math.cos(ang);
    c.beginPath();c.moveTo(x+dx*wide,y+dy*wide);c.lineTo(ex+dx*narrow,ey+dy*narrow);
    c.lineTo(ex-dx*narrow,ey-dy*narrow);c.lineTo(x-dx*wide,y-dy*wide);c.closePath();
    c.fillStyle=fill;c.fill();c.strokeStyle=edge;c.lineWidth=1.25;c.stroke();
  }
  const rest=1-Math.max(a,w,b), crouch=n===4?9:n===1?5:n===5?3:lady?-2:0;
  const waist= -75+crouch*rest+9*w+12*a+7*b+3*r+.95*breeze;
  const lean=.11+.34*a-.22*w-.23*r+.05*b+(n===4?.18:lady||n===7?-.08:0)*rest;
  const step=18*a+6*b+5*w+(n===4?8:lady||n===7?-7:0)*rest;
  function leg(front){
    const side=front?1:-1;
    const heel=(31+step+(bulky?4:0))*side,ky=waist*.53-5;
    const knee=front?heel-3:heel*.56+8;
    const color=front?dark:ink;
    strip(0,waist,knee,ky,14,9,color);
    strip(knee,ky,heel,-7,8,4.8,color);
    strip(knee+(heel-knee)*.21,ky*.8-2,heel,-7,7,5,'#2e2725');
    for(let j=0;j<3;j++){
      const t=.28+j*.18,px=knee+(heel-knee)*t,py=ky+(-7-ky)*t;
      line(px-5,py-2,px+5,py+1,j?'#746052':gold,1.3);
    }
    c.save();c.translate(heel,0);
    path('M-5 -10 L5 -9 Q8 -5 15 -5 L18 -2 Q13 1 -6 0Z',ink);
    line(-4,-1,15,-1,'#92744b',1);c.restore()
  }
  leg(false);leg(true);
  c.translate(0,waist);
  c.save();c.rotate(.08*a-.09*w+breeze*.032);
  path('M-13 -6Q-31 31 -68 43Q-46 48 -38 44L-46 52Q-12 50 6 14L13 0Z',dark);
  path('M-14 -5Q-31 23 -58 26Q-26 34 5 3Z',mid);
  path('M-13 -3Q-21 30 -45 52Q-15 50 4 39L8 -3Z',mid);
  path('M-9 9Q-16 33 -39 48L-19 42Q-10 30 -9 9',light,null);
  path('M-34 44L-39 49L-4 39',null,gold,1.4);
  path('M5 -6Q24 13 36 37L8 49L-6 0Z',light);
  path('M4 3L9 47L22 42Z',mid,null);
  path('M12 44L33 35M14 40L30 33',null,dark,1.4);
  c.restore();
  c.rotate(lean);
  function arm(far){
    const sx=far?9:-11,sy=-41;
    let hx=far?41:24,hy=far?-44:-24;
    if(bulky){hx=far?46:21;hy=far?-47:-38}
    if(weapon==='fan'||weapon==='flute')hy=-38;
    if(n===4){hx+=(far?9:-27)*rest;hy+=(far?11:4)*rest}
    if(n===5){hx+=(far?-6:-3)*rest;hy-=(far?1:14)*rest}
    if(n===3){hx+=(far?1:-24)*rest;hy+=(far?2:4)*rest}
    if(n===7){hx-=(far?5:9)*rest;hy-=8*rest}
    if(n===6||n===2){hx+=(far?2:-7)*rest;hy+=(far?(n===2?-6:18):n===2?8:-22)*rest}
    hx+=(far?-28:36)*a-(far?-3:44)*w+(far?-12:7)*b;
    hy+=(far?26:-40)*a-(far?7:10)*w-(far?7:31)*b;
    const ex=(sx+hx)*.5+(far?4:-5)+w*5,ey=(sy+hy)*.5+13-10*a;
    const fabric=far?dark:mid;
    strip(sx,sy,ex,ey,11,10,fabric);
    if(!far)line(sx-4,sy,ex-5,ey,light,4);
    if(!bulky&&n!==4){
      strip(ex,ey,hx,hy,13,lady?12:9,far?mid:light);
      strip(ex,ey+6,hx-2,hy+5,7,6,fabric,fabric);
    }else{
      strip(ex,ey,hx,hy,10,6,bulky?'#775631':dark);
      for(let j=1;j<4;j++){const p=.2*j;dot(ex+(hx-ex)*p,ey+(hy-ey)*p-4,1.7,gold)}
    }
    strip(hx+(ex-hx)*.24,hy+(ey-hy)*.24,hx,hy,7,6,dark);
    strip(hx+(ex-hx)*.13,hy+(ey-hy)*.13,hx,hy,6,5,gold);
    c.save();c.translate(hx,hy);c.rotate(-lean);
    if(!far){
      const angle=weapon==='staff'?-1.18:weapon==='flute'?-.21:weapon==='dagger'?.67:weapon==='dao'?.24:weapon==='leaf'?-.74:-.55;
      c.rotate(angle*(1-a-b-w)+w*-2.34+a*.13-b*1.3);
      if(['jian','dao','dagger'].includes(weapon)){
        line(-17,0,8,0,ink,5.7);line(-16,0,7,0,gold,2);
        if(weapon==='dagger')c.scale(.65,.94);
        if(weapon==='dao')path('M7 -3Q40 0 65 -11Q52 8 6 5Z','#e5eee9');
        else path('M7 -3L58 -2L71 0L58 3L7 3Z','#fafff4');
        path('M8 0L58 -1L15 3Z','#7fa1ad',null);
        path('M5 -9L10 -6L10 6L5 9L4 0Z',gold);
        dot(-16,0,3.6,trim,ink);
      }else if(weapon==='staff'||weapon==='flute'){
        const length=weapon==='staff'?72:26;
        line(-length,0,length,0,ink,6);line(-length,0,length,0,weapon==='staff'?'#99623d':'#7bc89c',3.8);
        for(const s of [-1,1])line(s*(length-7),0,s*length,0,gold,4);
        if(weapon==='flute')for(let i=0;i<4;i++)dot(i*4+6,0,1.2,ink)
      }else if(weapon==='fan'){
        path('M0 0L11 -35Q36 -34 38 0L0 2Z','#ffe0ad');
        for(let j=0;j<7;j++)line(0,0,Math.cos(.2*j)*35,-Math.sin(.2*j)*35,'#9c4830',1.5)
      }else if(weapon==='leaf'){
        for(let j=-1;j<=1;j++)line(0,0,19,j*5,light,1.7)
      }
    }
    dot(1,0,bulky?6.4:4.8,skin,ink);line(0,-2,4,-1,'#ad693f',1.1);
    c.restore()
  }
  arm(true);
  c.save();c.scale(bulky?1.26:lady?.91:1,1);
  path('M-8 -53Q-26 -46 -20 -30L-15 -4L14 1Q16 -18 21 -34L15 -48L5 -53Z',mid);
  path('M-19 -38L-11 -51L-3 -51L11 -33L5 -15L-14 -25Z',light,null);
  path('M14 -48L-10 -6L-6 -5L19 -42L14 -51L6 -40L-9 -54L-12 -48L4 -35Z',dark);
  line(13,-44,-8,-9,gold,1.35);
  if(n===1||n===11){
    for(let j=0;j<4;j++)for(let k=0;k<5;k++){
      line(-11+k*5,-31+j*6,-12+k*5,-27+j*6,dark,4);
      dot(-11+k*5,-29+j*6,1,gold)
    }
  }
  if(n===5)for(let i=0;i<10;i++)dot(-10+i*3,-47+16*Math.sin(i*.32),3.5,'#673928',ink);
  path('M-16 -10L17 -9L16 0L-16 -1Z',dark);
  line(-15,-7,16,-6,trim,2.3);dot(8,-5,4.5,gold,ink);
  c.restore();
  c.save();c.translate(0,-54);c.rotate(-lean*.7);
  if(n!==5){
    c.save();c.rotate(.06*breeze+.49*a);
    path('M-7 -17Q-27 -24 -35 -3Q-39 8 -58 9Q-50 16 -35 10L-42 17Q-20 13 -17 -5L-6 -13Z',hair);
    path('M-15 -16Q-26 -13 -30 -2Q-24 -10 -13 -11Z',n===8?'#a3c2da':'#495063',null);
    if(lady||n===7)path('M-7 -11Q-12 18 -41 29Q-7 25 0 4Z',hair);
    if(n!==9)dot(-6,-21,lady?7.7:5.4,hair,ink);
    line(-13,-19,0,-18,gold,2.6);
    if(lady){line(-17,-25,-4,-20,gold,1.5);dot(-14,-21,3.3,trim,ink)}
    c.restore()
  }
  path('M-6 -7L-6 5L4 7L6 2L12 1L13 -4L16 -5L13 -9Q14 -23 1 -23Q-15 -22 -6 -7Z',skin);
  if(n!==5){
    path('M12 -14Q6 -14 1 -11L-1 -3L-4 -6L-7 2Q-20 -8 -12 -19Q2 -30 13 -18L16 -12Z',hair);
    path('M-10 -17Q-2 -23 8 -19L-9 -14Z',n===8?'#b2cce4':'#444657',null);
    if(n===4||n===3)line(-12,-14,12,-13,trim,2.7)
  }
  if(n===9)path('M-29 -11L-5 -29L30 -14L12 -10Z','#d8a64e');
  line(6,-10,12,-9,ink,1.55);dot(10,-7.7,1.12,ink);
  if(bulky||n===9)path(n===5?'M-4 -9Q5 2 13 -5Q15 10 5 22L4 13L-3 16Z':'M-4 -9Q5 2 13 -5L11 6L6 10L-3 2Z',hair);
  if(n===6)path('M0 -7L13 -6L7 7L-6 3Z',dark);
  if(n===11)line(9,-13,6,-4,'#96392f',1.5);
  if(n!==5){
    c.rotate(breeze*.07+.29*a);
    path('M-4 1Q-30 -2 -45 8L-71 4Q-44 19 -31 10L-6 7Z',trim,dark,.8);
    path('M-11 0L6 4L3 10L-14 6Z',trim)
  }
  c.restore();arm(false);
  if(n===1||n===11)path('M-27 -34Q-26 -55 -8 -53L1 -39Q-15 -42 -27 -34Z',n===11?light:mid,gold,1.7);
  c.restore();
}
