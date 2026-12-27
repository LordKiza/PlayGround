(() => {
  const canvas = document.getElementById('world');
  const ctx = canvas.getContext('2d');
  const W = { w: 54, h: 27 };
  const state = {
    started:false, dead:false, x:0, y:0, facing:{x:1,y:0}, health:100, stamina:100,
    wood:0, stone:0, berries:0, potions:0, xp:0, level:1, kills:0,
    seconds:8, day:1, score:0, attack:0, hurt:0, toastTimer:0, sound:false,
    keys:{}, touch:{}, enemies:[], harvested:new Set(), particles:[], last:0, spawn:0
  };
  const rand=(x,y,s=0)=>{let n=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return n-Math.floor(n)};
  const floor=Math.floor;
  let cw=innerWidth,ch=innerHeight,dpr=1;
  function resize(){cw=innerWidth;ch=innerHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(cw*dpr);canvas.height=Math.floor(ch*dpr);canvas.style.width=cw+'px';canvas.style.height=ch+'px';ctx.setTransform(dpr,0,0,dpr,0,0)}
  addEventListener('resize',resize);resize();
  const roundRect=(x,y,w,h,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
  const poly=(pts,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();ctx.fill()};
  function groundKind(x,y){const n=rand(x,y);const distance=Math.max(Math.abs(x),Math.abs(y));
    if(distance>24 && rand(x,y,12)<.18)return 'marsh';
    if(distance>18 && rand(x,y,13)<.16)return 'ruin';
    if(n<.08)return 'water';if(n<.14)return 'sand';if(n<.20)return 'stone';return 'grass'}
  function nodeAt(x,y){if(Math.abs(x)+Math.abs(y)<3)return null;const n=rand(x,y,4);if(n<.085)return 'tree';if(n<.118)return 'rock';if(n<.152)return 'berry';return null}
  function camera(){return {x:cw/2-(state.x-state.y)*W.w/2,y:ch*.51-(state.x+state.y)*W.h/2}}
  function iso(x,y,z=0){const c=camera();return {x:c.x+(x-y)*W.w/2,y:c.y+(x+y)*W.h/2-z}}
  function drawTile(x,y){const p=iso(x,y),kind=groundKind(x,y),sz=W.w/2;let top,side;
    if(kind==='grass'){top=['#58794b','#5e804e','#668651','#537449'][Math.floor(rand(x,y,2)*4)];side='#405c3d'}
    if(kind==='sand'){top='#9b9462';side='#6d714c'} if(kind==='stone'){top='#64756b';side='#47574e'} if(kind==='ruin'){top='#687269';side='#48544d'} if(kind==='marsh'){top='#4f6d5a';side='#385147'} if(kind==='water'){top='#315e59';side='#254540'}
    // block sides and top
    poly([[p.x-sz,p.y],[p.x,p.y+W.h/2],[p.x,p.y+W.h/2+6],[p.x-sz,p.y+6]],side);
    poly([[p.x,p.y+W.h/2],[p.x+sz,p.y],[p.x+sz,p.y+6],[p.x,p.y+W.h/2+6]],kind==='water'?'#214944':'#3c5639');
    poly([[p.x,p.y-W.h/2],[p.x+sz,p.y],[p.x,p.y+W.h/2],[p.x-sz,p.y]],top);
    if(kind==='water'){poly([[p.x-13,p.y-1],[p.x-5,p.y-4],[p.x+5,p.y-2],[p.x+13,p.y-5]],'rgba(143,203,172,.26)');}
    else if(rand(x,y,3)>.62){ctx.fillStyle=kind==='grass'?'rgba(193,205,128,.25)':'rgba(226,209,142,.22)';ctx.fillRect(p.x+(rand(x,y,5)-.5)*22,p.y+(rand(x,y,6)-.5)*9,2,2)}
    // winding paths around camp
    if(Math.abs(x+y)<3&&Math.abs(x-y)<4)poly([[p.x,p.y-12],[p.x+15,p.y],[p.x,p.y+12],[p.x-15,p.y]],'#7c7954');
  }
  function shadow(x,y,rx,ry,alpha=.25){const p=iso(x,y);ctx.fillStyle=`rgba(8,16,13,${alpha})`;ctx.beginPath();ctx.ellipse(p.x,p.y+5,rx,ry,0,0,Math.PI*2);ctx.fill()}
  function drawTree(x,y){const p=iso(x,y);shadow(x,y,15,6,.32);
    // trunk voxel prism
    poly([[p.x-4,p.y-12],[p.x,p.y-10],[p.x,p.y+4],[p.x-4,p.y+2]],'#65472f');poly([[p.x,p.y-10],[p.x+4,p.y-12],[p.x+4,p.y+2],[p.x,p.y+4]],'#493c2a');
    // leafy chunky canopy
    const h=42+rand(x,y,8)*12;
    poly([[p.x-16,p.y-h+14],[p.x-1,p.y-h+7],[p.x+3,p.y-h+13],[p.x+3,p.y-14],[p.x-16,p.y-20]],'#375a3b');
    poly([[p.x-1,p.y-h+7],[p.x+17,p.y-h+15],[p.x+17,p.y-21],[p.x+3,p.y-14],[p.x+3,p.y-21]],'#274831');
    poly([[p.x-18,p.y-h+4],[p.x-4,p.y-h+10],[p.x+14,p.y-h+3],[p.x+16,p.y-h+18],[p.x+5,p.y-h+26],[p.x-11,p.y-h+22]],'#547c48');
    poly([[p.x-4,p.y-h+10],[p.x+14,p.y-h+3],[p.x+16,p.y-h+18],[p.x+5,p.y-h+26],[p.x+2,p.y-h+18]],'#416b42');
    poly([[p.x-11,p.y-h+10],[p.x-4,p.y-h+1],[p.x+5,p.y-h+3],[p.x+7,p.y-h+12],[p.x-2,p.y-h+17]],'#65864c');
    ctx.fillStyle='rgba(224,211,143,.15)';ctx.fillRect(p.x-7,p.y-h+7,4,3);
  }
  function drawRock(x,y){const p=iso(x,y);shadow(x,y,12,5,.3);poly([[p.x-12,p.y-4],[p.x-7,p.y-15],[p.x+3,p.y-20],[p.x+13,p.y-11],[p.x+12,p.y-2],[p.x,p.y+2]],'#65766e');poly([[p.x-12,p.y-4],[p.x,p.y+2],[p.x+12,p.y-2],[p.x+12,p.y+5],[p.x,p.y+9],[p.x-12,p.y+4]],'#43584f');poly([[p.x-7,p.y-15],[p.x+3,p.y-20],[p.x+13,p.y-11],[p.x+2,p.y-7]],'#819087');ctx.fillStyle='#b2b89b';ctx.fillRect(p.x-5,p.y-13,3,2)}
  function drawBerry(x,y){const p=iso(x,y);shadow(x,y,10,4,.2);poly([[p.x-9,p.y-3],[p.x,p.y-9],[p.x+9,p.y-3],[p.x,p.y+2]],'#527243');ctx.fillStyle='#a9464e';ctx.fillRect(p.x-5,p.y-8,5,5);ctx.fillRect(p.x+2,p.y-5,5,5);ctx.fillStyle='#e48b7c';ctx.fillRect(p.x-4,p.y-8,2,2)}
  function drawCamp(){const p=iso(0,0);shadow(0,0,27,11,.45);for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.save();ctx.translate(p.x+Math.cos(a)*13,p.y+Math.sin(a)*6);ctx.rotate(a);roundRect(-5,-2,10,4,1,'#7b6040');ctx.restore()}poly([[p.x-8,p.y-4],[p.x,p.y-9],[p.x+8,p.y-4],[p.x,p.y+1]],'#5c5c4b');ctx.fillStyle='#f2aa59';ctx.beginPath();ctx.moveTo(p.x,p.y-5);ctx.lineTo(p.x-4,p.y+1);ctx.lineTo(p.x,p.y+4);ctx.lineTo(p.x+4,p.y+1);ctx.fill();ctx.fillStyle='#ffe39a';ctx.beginPath();ctx.moveTo(p.x,p.y-3);ctx.lineTo(p.x-2,p.y+1);ctx.lineTo(p.x,p.y+3);ctx.lineTo(p.x+2,p.y+1);ctx.fill();ctx.globalAlpha=.14+Math.sin(performance.now()/300)*.04;ctx.fillStyle='#f5b957';ctx.beginPath();ctx.arc(p.x,p.y,30,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1}
  function drawPlayer(){const {x,y}=iso(state.x,state.y);shadow(state.x,state.y,10,5,.42);const bob=state.started&&Math.hypot(inputVector().x,inputVector().y)>.1?Math.sin(performance.now()/80)*1.5:0;
    // boot/body pixel traveler
    poly([[x-7,y-7+bob],[x,y-4+bob],[x-1,y+2],[x-7,y+1]],'#293832');poly([[x,y-4+bob],[x+7,y-7+bob],[x+8,y+1],[x+1,y+2]],'#1b2927');
    poly([[x-8,y-17+bob],[x-1,y-14+bob],[x,y-5+bob],[x-8,y-7+bob]],'#d2bd83');poly([[x-1,y-14+bob],[x+8,y-17+bob],[x+8,y-7+bob],[x,y-5+bob]],'#a78e5a');
    poly([[x-8,y-19+bob],[x-3,y-26+bob],[x+5,y-24+bob],[x+9,y-17+bob],[x+3,y-13+bob],[x-7,y-14+bob]],'#dcbf87');poly([[x-6,y-20+bob],[x-2,y-25+bob],[x+2,y-23+bob],[x+3,y-17+bob],[x-5,y-17+bob]],'#c3a276');
    poly([[x-11,y-21+bob],[x-2,y-29+bob],[x+9,y-25+bob],[x+12,y-21+bob],[x+4,y-22+bob],[x-3,y-18+bob]],'#416047');poly([[x+2,y-28+bob],[x+12,y-26+bob],[x+10,y-23+bob],[x+1,y-24+bob]],'#314d3c');
    ctx.fillStyle='#2a2a23';ctx.fillRect(x+1,y-21+bob,2,2);
    // blade, swing points toward facing
    let sx=state.facing.x,sy=state.facing.y;if(state.attack>0){const t=state.attack/.22,ang=Math.atan2(sy,sx)+(1-t)*1.2; sx=Math.cos(ang);sy=Math.sin(ang)}
    const bx=x+sx*13,by=y-14+sy*10+bob;ctx.strokeStyle='#c8d1c3';ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(bx-sy*4,by+sx*4);ctx.lineTo(bx+sx*13,by-7+sy*13);ctx.stroke();ctx.strokeStyle='#d9bb6e';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(bx-sy*4,by+sx*4);ctx.lineTo(bx+sy*4,by-sx*4);ctx.stroke();
    if(state.hurt>0){ctx.fillStyle=`rgba(255,90,76,${state.hurt*.35})`;ctx.beginPath();ctx.arc(x,y-15,16,0,7);ctx.fill()}
  }
  function drawSlime(e){
    const p=iso(e.x,e.y);shadow(e.x,e.y,11,5,.35);const squish=Math.sin(e.phase)*2;
    if(e.type==='barkling'){
      poly([[p.x-12,p.y-5],[p.x-9,p.y-18],[p.x-2,p.y-23],[p.x+9,p.y-17],[p.x+12,p.y-5],[p.x+7,p.y+2],[p.x-8,p.y+2]],'#5a4a32');
      poly([[p.x-8,p.y-18],[p.x-2,p.y-23],[p.x+9,p.y-17],[p.x+5,p.y-13],[p.x-4,p.y-14]],'#7a6846');
      ctx.fillStyle='#d9c56f';ctx.fillRect(p.x-6,p.y-12,3,3);ctx.fillRect(p.x+4,p.y-12,3,3);
      ctx.fillStyle='#3a3225';ctx.fillRect(p.x-9,p.y-2,5,4);ctx.fillRect(p.x+5,p.y-2,5,4);
    }else if(e.type==='wisp'){
      ctx.globalAlpha=.78;poly([[p.x-9,p.y-8],[p.x-5,p.y-24-squish],[p.x+3,p.y-29-squish],[p.x+10,p.y-20],[p.x+7,p.y-5]],'#8bc1b5');
      ctx.fillStyle='#dce9bd';ctx.beginPath();ctx.arc(p.x,p.y-20-squish,5,0,7);ctx.fill();ctx.globalAlpha=1;
      ctx.fillStyle='#26342b';ctx.fillRect(p.x-3,p.y-21-squish,2,2);ctx.fillRect(p.x+2,p.y-21-squish,2,2);
    }else{
      poly([[p.x-11,p.y-4],[p.x-8,p.y-12-squish],[p.x,p.y-16-squish],[p.x+9,p.y-12-squish],[p.x+12,p.y-4],[p.x+9,p.y+1],[p.x-8,p.y+1]],e.hp===1?'#b77a62':'#719b68');
      poly([[p.x-4,p.y-12-squish],[p.x,p.y-15-squish],[p.x+8,p.y-11-squish],[p.x+8,p.y-6],[p.x-2,p.y-5]],e.hp===1?'#d59674':'#91b77a');ctx.fillStyle='#26342b';ctx.fillRect(p.x-4,p.y-8-squish,2,3);ctx.fillRect(p.x+4,p.y-8-squish,2,3);
    }
    if(e.flash>0){ctx.globalAlpha=e.flash*3;ctx.fillStyle='#fff6cf';ctx.beginPath();ctx.arc(p.x,p.y-12,12,0,7);ctx.fill();ctx.globalAlpha=1}
  }
  function drawDecor(){const p=iso(2,-1);poly([[p.x-4,p.y-17],[p.x+2,p.y-17],[p.x+2,p.y+1],[p.x-4,p.y+1]],'#57462f');poly([[p.x-13,p.y-22],[p.x+12,p.y-22],[p.x+12,p.y-12],[p.x-13,p.y-12]],'#7f6844');ctx.fillStyle='#e3d4a7';ctx.font='7px monospace';ctx.fillText('CAMP',p.x-9,p.y-15);}
  function inputVector(){let x=0,y=0;const k=state.keys,t=state.touch;if(k.ArrowLeft||k.a||t.left)x-=1;if(k.ArrowRight||k.d||t.right)x+=1;if(k.ArrowUp||k.w||t.up)y-=1;if(k.ArrowDown||k.s||t.down)y+=1;return {x,y}}
  function toast(msg){const el=document.getElementById('toast');el.textContent=msg;el.classList.add('show');state.toastTimer=2.1}
  function tone(freq=420,dur=.08,type='triangle'){if(!state.sound)return;try{const a=tone.ctx||(tone.ctx=new AudioContext()),o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(.05,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+dur);o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+dur)}catch{}}
  function setObjective(){const supply=state.wood+state.stone;const title=document.getElementById('quest-title'),desc=document.getElementById('quest-desc'),count=document.getElementById('quest-count'),bar=document.getElementById('quest-progress'),obj=document.getElementById('objective-text');if(supply<5){title.textContent='A PLACE TO BEGIN';desc.textContent='Gather wood and stone before nightfall.';count.textContent=`${supply} / 5`;bar.style.width=Math.min(supply/5*100,100)+'%';obj.textContent='GATHER SUPPLIES · '+(5-supply)+' TO GO'}else if(state.seconds<65){title.textContent='LIGHT THE WAY';desc.textContent='Return to the old camp before night.';count.textContent='CAMP FOUND';bar.style.width='100%';obj.textContent=Math.hypot(state.x,state.y)<3?'CAMPFIRE · SAFE HAVEN':'RETURN TO THE OLD CAMP'}else if(state.seconds<145){title.textContent='HOLD UNTIL DAWN';desc.textContent=`Drive back the wilds. Slain: ${state.kills}`;count.textContent=`${state.kills} SLAIN`;bar.style.width=Math.min(state.kills/5*100,100)+'%';obj.textContent='SURVIVE THE NIGHT · '+state.kills+' FOES DEFEATED'}else{title.textContent='DAWN BREAKS';desc.textContent='You survived the wildwood. Keep exploring.';count.textContent=`${state.kills} SLAIN`;bar.style.width='100%';obj.textContent='DAWN · THE WILDS REMAIN'} }
  function updateHud(){document.getElementById('health-bar').style.width=state.health+'%';document.getElementById('health-label').textContent=Math.ceil(state.health);document.getElementById('stamina-bar').style.width=state.stamina+'%';document.getElementById('stamina-label').textContent=Math.ceil(state.stamina);document.getElementById('wood-count').textContent=state.wood;document.getElementById('stone-count').textContent=state.stone;document.getElementById('berry-count').textContent=state.berries;document.getElementById('potion-count').textContent=state.potions;document.getElementById('level-label').textContent='LVL '+String(state.level).padStart(2,'0');document.getElementById('xp-label').textContent=`${state.xp} / ${state.level*30}`;document.getElementById('xp-bar').style.width=(state.xp/(state.level*30)*100)+'%';const minute=floor(state.seconds%60);document.getElementById('time-label').textContent=(state.seconds<65?'MORNING':state.seconds<145?'NIGHT':'DAWN')+' · '+String(floor(state.seconds/60)+8).padStart(2,'0')+':'+String(minute).padStart(2,'0');document.getElementById('day-label').textContent='DAY '+String(state.day).padStart(2,'0');document.getElementById('coords').textContent=`WILDS · ${String(floor(state.x)).padStart(2,'0')}, ${String(floor(state.y)).padStart(2,'0')}`;setObjective()}
  function nearNode(){let best=null,dist=1.65;for(let x=floor(state.x)-2;x<=floor(state.x)+2;x++)for(let y=floor(state.y)-2;y<=floor(state.y)+2;y++){const type=nodeAt(x,y),key=x+','+y;if(!type||state.harvested.has(key))continue;const d=Math.hypot(x+.5-state.x,y+.5-state.y);if(d<dist){dist=d;best={x,y,type,key}}}return best}
  function gather(){if(!state.started||state.dead)return;const node=nearNode();if(node){state.harvested.add(node.key);if(node.type==='tree'){state.wood+=2;toast('+2 WOOD · A GOOD HAUL');tone(300)}else if(node.type==='rock'){state.stone+=2;toast('+2 STONE · SOLID FIND');tone(240)}else{state.berries+=2;toast('+2 WILD BERRIES');tone(510)}state.xp+=4;checkLevel();updateHud();return}if(Math.hypot(state.x,state.y)<3){toast('THE OLD CAMP · SAFE BY THE FIRE');return}toast('NOTHING TO GATHER NEARBY')}
  function checkLevel(){while(state.xp>=state.level*30){state.xp-=state.level*30;state.level++;state.health=Math.min(100,state.health+20);toast('LEVEL UP · WAYFARER LVL '+state.level);tone(660,.25)}}
  function attack(){if(!state.started||state.dead||state.attack>0||state.stamina<10)return;state.attack=.22;state.stamina-=10;tone(210,.06,'sawtooth');for(const e of state.enemies){const dx=e.x-state.x,dy=e.y-state.y,d=Math.hypot(dx,dy);const dot=(dx*state.facing.x+dy*state.facing.y)/(d||1);if(d<1.55&&dot>-.2){e.hp--;e.flash=.25;if(e.hp<=0){state.kills++;const reward=e.type==='barkling'?24:e.type==='wisp'?18:12;state.xp+=reward;if(Math.random()<.45)state.berries++;state.enemies=state.enemies.filter(z=>z!==e);const name=e.type==='barkling'?'BARKLING':e.type==='wisp'?'NIGHT WISP':'WILD SLIME';toast(name+' DEFEATED · +'+reward+' XP');tone(590,.15)}else toast('NICE HIT!');checkLevel()}}updateHud()}
  function craft(){if(state.berries<2||state.wood<1){toast('TONIC NEEDS 2 BERRIES + 1 WOOD');return}state.berries-=2;state.wood--;state.potions++;tone(560,.15);toast('TONIC CRAFTED · PRESS F TO DRINK');updateHud()}
  function eat(){if(state.potions>0){state.potions--;state.health=Math.min(100,state.health+45);state.stamina=Math.min(100,state.stamina+35);toast('TONIC RESTORED YOUR STRENGTH');tone(740,.2);updateHud()}else if(state.berries>0){state.berries--;state.health=Math.min(100,state.health+18);toast('WILD BERRY · +18 HEALTH');tone(520,.1);updateHud()}else toast('NO FOOD OR TONIC TO USE')}
  function start(){if(state.dead){location.reload();return}state.started=true;document.getElementById('modal').classList.add('hidden');tone(520,.1)}
  function end(){state.dead=true;state.started=false;const modal=document.getElementById('modal');modal.classList.remove('hidden');modal.querySelector('.modal-kicker').innerHTML='<span>✦</span> YOUR TALE ENDS HERE <span>✦</span>';modal.querySelector('h1').textContent='FALLEN';modal.querySelector('.modal-sub').textContent='THE WILDWOOD CLAIMS ANOTHER';modal.querySelector('.modal-copy').innerHTML=`You survived ${Math.floor(state.seconds)} minutes and defeated ${state.kills} foes.<br>Gather your courage and try again.`;document.getElementById('begin-btn').innerHTML='RISE AGAIN <span>↻</span>';document.querySelector('.control-hint').textContent='THE FRONTIER WILL REMEMBER YOU'}
  document.getElementById('begin-btn').addEventListener('click',start);
  document.getElementById('potion-btn').addEventListener('click',craft);
  document.getElementById('sound-toggle').addEventListener('click',e=>{state.sound=!state.sound;e.currentTarget.innerHTML=(state.sound?'♫':'♫')+' <span>'+(state.sound?'ON':'SOUND')+'</span>';tone(440)});
  addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault();state.keys[k]=true;if(e.repeat)return;if(k===' '||k==='j')attack();if(k==='e')gather();if(k==='c')craft();if(k==='f')eat();if(k==='Enter'&&!state.started)start()});addEventListener('keyup',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;state.keys[k]=false});
  document.querySelectorAll('.mobile-controls button').forEach(b=>{const dir=b.dataset.dir,act=b.dataset.action;const down=e=>{e.preventDefault();if(dir)state.touch[dir]=true;if(act==='attack')attack();if(act==='gather')gather()};const up=e=>{e.preventDefault();if(dir)state.touch[dir]=false};b.addEventListener('pointerdown',down);b.addEventListener('pointerup',up);b.addEventListener('pointerleave',up);b.addEventListener('pointercancel',up)});
  function step(dt){if(!state.started||state.dead)return;state.seconds+=dt;if(state.seconds>=180){state.seconds-=180;state.day++;state.kills=0;toast('A NEW DAY · YOU MADE IT');state.health=Math.min(100,state.health+15)}
    const v=inputVector(),len=Math.hypot(v.x,v.y);if(len){v.x/=len;v.y/=len;const mx=(v.x+v.y)*Math.SQRT1_2,my=(v.y-v.x)*Math.SQRT1_2;state.facing={x:mx,y:my};const speed=state.stamina>0?3.25:2.2;const nx=state.x+mx*speed*dt,ny=state.y+my*speed*dt;const can=(x,y)=>{const gx=Math.round(x),gy=Math.round(y),n=nodeAt(gx,gy);if(groundKind(gx,gy)==='water')return false;if(n&&n!=='berry'&&!state.harvested.has(gx+','+gy)&&Math.hypot(x-gx,y-gy)<.55)return false;return true};if(can(nx,state.y))state.x=nx;if(can(state.x,ny))state.y=ny;state.stamina=Math.max(0,state.stamina-5*dt)}else state.stamina=Math.min(100,state.stamina+12*dt);
    if(Math.hypot(state.x,state.y)<2.1)state.health=Math.min(100,state.health+3.5*dt);
    state.attack=Math.max(0,state.attack-dt);state.hurt=Math.max(0,state.hurt-dt);state.spawn-=dt;
    const night=state.seconds>=65&&state.seconds<145;
    if(night&&state.spawn<=0&&state.enemies.length<7){const a=Math.random()*Math.PI*2,d=7+Math.random()*5;const roll=Math.random();const distance=Math.hypot(state.x,state.y);let type='slime',hp=1;
      if(distance>10&&roll>.72){type='barkling';hp=3}else if(distance>16&&roll>.48){type='wisp';hp=2}else if(state.level>=2&&roll>.82){type='slime';hp=2}
      state.enemies.push({type,x:state.x+Math.cos(a)*d,y:state.y+Math.sin(a)*d,hp,maxHp:hp,phase:Math.random()*8,flash:0,hit:0});state.spawn=Math.max(2.2,5-state.level*.25)+Math.random()*3}
    for(const e of state.enemies){e.phase+=dt*(e.type==='wisp'?9:7);e.flash=Math.max(0,e.flash-dt);e.hit=Math.max(0,e.hit-dt);const dx=state.x-e.x,dy=state.y-e.y,d=Math.hypot(dx,dy);if(d>0.8){const pace=night?(e.type==='barkling'?1.18:e.type==='wisp'?1.45:1.05):.68;e.x+=dx/d*pace*dt;e.y+=dy/d*pace*dt}if(d<.72&&e.hit<=0){const damage=e.type==='barkling'?12:e.type==='wisp'?10:8;state.health-=damage;e.hit=e.type==='wisp'?.75:.95;state.hurt=.5;const name=e.type==='barkling'?'A BARKLING':e.type==='wisp'?'A NIGHT WISP':'A WILD SLIME';toast(name+' LANDED A HIT · -'+damage);tone(100,.12,'sawtooth');if(state.health<=0){state.health=0;end()}}}
    if(state.toastTimer>0){state.toastTimer-=dt;if(state.toastTimer<=0)document.getElementById('toast').classList.remove('show')}
    if(Math.floor(state.seconds)%2===0)updateHud();
  }
  function render(){ctx.clearRect(0,0,cw,ch);const minX=floor(state.x)-17,maxX=floor(state.x)+17,minY=floor(state.y)-16,maxY=floor(state.y)+16;
    for(let sum=minX+minY;sum<=maxX+maxY;sum++){for(let x=minX;x<=maxX;x++){const y=sum-x;if(y>=minY&&y<=maxY)drawTile(x,y)}}
    const items=[];for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++){const key=x+','+y,type=nodeAt(x,y);if(type&&!state.harvested.has(key))items.push({x,y,type,depth:x+y})}items.push({x:2,y:-1,type:'decor',depth:1},{x:0,y:0,type:'camp',depth:0});for(const e of state.enemies)items.push({x:e.x,y:e.y,type:'enemy',ref:e,depth:e.x+e.y});items.push({x:state.x,y:state.y,type:'player',depth:state.x+state.y+.02});items.sort((a,b)=>a.depth-b.depth);
    for(const a of items){if(a.type==='tree')drawTree(a.x,a.y);if(a.type==='rock')drawRock(a.x,a.y);if(a.type==='berry')drawBerry(a.x,a.y);if(a.type==='camp')drawCamp();if(a.type==='decor')drawDecor();if(a.type==='enemy')drawSlime(a.ref);if(a.type==='player')drawPlayer()}
    const phase=state.seconds;let darkness=phase<55?0:phase<75?(phase-55)/20*.67:phase<135?.67:phase<155?(155-phase)/20*.67:0;
    if(darkness>0){ctx.fillStyle=`rgba(8,16,36,${darkness})`;ctx.fillRect(0,0,cw,ch);ctx.globalCompositeOperation='screen';for(const light of [{x:state.x,y:state.y,r:160,a:.23},{x:0,y:0,r:190,a:.31}]){const p=iso(light.x,light.y);const g=ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,light.r);g.addColorStop(0,`rgba(210,161,77,${light.a*darkness})`);g.addColorStop(1,'rgba(210,161,77,0)');ctx.fillStyle=g;ctx.fillRect(p.x-light.r,p.y-light.r,light.r*2,light.r*2)}ctx.globalCompositeOperation='source-over'}
    const node=nearNode();if(node&&state.started){const p=iso(node.x,node.y);ctx.strokeStyle='rgba(246,224,160,.55)';ctx.setLineDash([3,3]);ctx.beginPath();ctx.ellipse(p.x,p.y-20,17,12,0,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);ctx.fillStyle='#f1e5c4';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText('E · '+(node.type==='tree'?'CHOP':node.type==='rock'?'MINE':'PICK'),p.x,p.y-42);ctx.textAlign='left'}
  }
  function loop(now){const dt=Math.min((now-state.last)/1000||0,.05);state.last=now;step(dt);render();requestAnimationFrame(loop)}
  updateHud();requestAnimationFrame(loop);
})();
