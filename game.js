const $ = (s) => document.querySelector(s);
const canvas = $('#pitch');
const ctx = canvas.getContext('2d');
const W = 1000, H = 560;
const slots = [
  { role: 'GK', label: 'KEEPER', shirt: 1, x: 92, y: 280 },
  { role: 'DF', label: 'DEFENDER', shirt: 4, x: 290, y: 172 },
  { role: 'MF', label: 'MIDFIELDER', shirt: 8, x: 440, y: 280 },
  { role: 'DF', label: 'DEFENDER', shirt: 5, x: 290, y: 388 },
  { role: 'FW', label: 'FORWARD', shirt: 9, x: 625, y: 280 }
];
const otherSlots = [
  { role: 'GK', label: 'KEEPER', shirt: 1, x: 908, y: 280 },
  { role: 'DF', label: 'DEFENDER', shirt: 4, x: 710, y: 172 },
  { role: 'MF', label: 'MIDFIELDER', shirt: 8, x: 560, y: 280 },
  { role: 'DF', label: 'DEFENDER', shirt: 5, x: 710, y: 388 },
  { role: 'FW', label: 'FORWARD', shirt: 9, x: 375, y: 280 }
];
const slots3 = [
  { role: 'GK', label: 'KEEPER', shirt: 1, x: 92, y: 280 },
  { role: 'DF', label: 'DEFENDER', shirt: 4, x: 300, y: 280 },
  { role: 'FW', label: 'FORWARD', shirt: 9, x: 625, y: 280 }
];
const otherSlots3 = [
  { role: 'GK', label: 'KEEPER', shirt: 1, x: 908, y: 280 },
  { role: 'DF', label: 'DEFENDER', shirt: 4, x: 700, y: 280 },
  { role: 'FW', label: 'FORWARD', shirt: 9, x: 375, y: 280 }
];
const ui = {
  welcome: $('#welcome-screen'), game: $('#game-screen'), error: $('#setup-error'), name: $('#player-name'),
  onlineFields: $('#online-fields'), joinRow: $('#join-row'), roomCode: $('#room-code'), roomHint: $('#room-hint'),
  play: $('#play-button'), homeScore: $('#home-score'), awayScore: $('#away-score'), clock: $('#match-clock'),
  roomBanner: $('#room-banner'), activeCode: $('#active-room-code'), playerCount: $('#room-player-count'),
  matchStatus: $('#match-status'), tip: $('#tip-text'), flash: $('#goal-flash'), pause: $('#pause-overlay'), end: $('#match-end-overlay')
};
let mode = 'offline', roomAction = 'create', selectedRole = 'FW', gameFormat = '5', game = null, animationId = 0, lastTime = 0;
let keys = new Set(), muted = false, audio = null, netPoll = null, netSend = 0, room = null, lastServerTick = 0;
let matchmakingPoll = null, matchmakingTicket = null, matchmakingSearch = false;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const norm = (x, y) => { const m = Math.hypot(x, y) || 1; return { x: x / m, y: y / m }; };

function updateRoleAvailability() {
  const keeperCard = document.querySelector('.position-card[data-position="GK"]');
  const disabled = gameFormat === '3' && mode === 'online';
  keeperCard.classList.toggle('disabled', disabled);
  keeperCard.setAttribute('aria-disabled', String(disabled));
  if (disabled && selectedRole === 'GK') {
    selectedRole = 'FW';
    document.querySelectorAll('.position-card').forEach(card => card.classList.toggle('selected', card.dataset.position === 'FW'));
  }
}
for (const tab of document.querySelectorAll('.mode-tab')) tab.addEventListener('click', () => {
  mode = tab.dataset.mode;
  document.querySelectorAll('.mode-tab').forEach(t => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', t === tab); });
  ui.onlineFields.classList.toggle('hidden', mode !== 'online');
  updateRoleAvailability();
  $('#connection-label').textContent = mode === 'online' ? 'READY TO CONNECT' : 'READY FOR KICKOFF';
  ui.error.textContent = '';
});
for (const tab of document.querySelectorAll('.format-tab')) tab.addEventListener('click', () => {
  gameFormat = tab.dataset.format;
  document.querySelectorAll('.format-tab').forEach(t => { t.classList.toggle('active', t === tab); t.setAttribute('aria-selected', t === tab); });
  updateRoleAvailability();
  $('#format-label') && ($('#format-label').textContent = `${gameFormat}-A-SIDE · 1ST HALF`);
  $('.top-meta span:last-child').textContent = `${gameFormat}V${gameFormat} · SEASON 01`;
  ui.roomHint.textContent = roomAction === 'matchmaking'
    ? `We’ll find a nearby player and place you into a balanced ${gameFormat}-v-${gameFormat} room.`
    : ui.roomHint.textContent;
});
for (const b of document.querySelectorAll('.room-action')) b.addEventListener('click', () => {
  roomAction = b.dataset.roomAction;
  document.querySelectorAll('.room-action').forEach(x => x.classList.toggle('selected', x === b));
  ui.joinRow.classList.toggle('hidden', roomAction !== 'join');
  $('#matchmaking-row').classList.toggle('hidden', roomAction !== 'matchmaking');
  if (roomAction === 'join') ui.roomHint.textContent = 'Enter the 6-letter code your teammate shared.';
  else if (roomAction === 'matchmaking') ui.roomHint.textContent = `We’ll find a nearby player and place you into a balanced ${gameFormat}-v-${gameFormat} room.`;
  else ui.roomHint.textContent = 'You\'ll get a room code to share with your team.';
});
for (const b of document.querySelectorAll('.position-card')) b.addEventListener('click', () => {
  if (b.classList.contains('disabled')) return;
  selectedRole = b.dataset.position;
  document.querySelectorAll('.position-card').forEach(x => x.classList.toggle('selected', x === b));
});
$('#sound-toggle').addEventListener('click', () => {
  muted = !muted; $('#sound-toggle').innerHTML = `${muted ? '♫' : '♫'} <span>SOUND ${muted ? 'OFF' : 'ON'}</span>`;
  if (!muted && !audio) audio = new (window.AudioContext || window.webkitAudioContext)();
});
ui.play.addEventListener('click', () => startGame());
$('#join-room').addEventListener('click', () => startGame($('#room-code').value.trim().toUpperCase()));
$('#room-code').addEventListener('keydown', e => { if (e.key === 'Enter') startGame($('#room-code').value.trim().toUpperCase()); });
$('#find-match').addEventListener('click', findMatch);
$('#cancel-match').addEventListener('click', cancelMatchmaking);
$('#pause-button').addEventListener('click', togglePause);
$('#resume-button').addEventListener('click', togglePause);
$('#quit-button').addEventListener('click', leaveGame);
$('#end-quit-button').addEventListener('click', leaveGame);
$('#rematch-button').addEventListener('click', () => {
  if (!room) { startGame(); return; }
  stopNetwork();
  createMatch(game.name);
  ui.end.classList.add('hidden');
  ui.game.classList.remove('hidden');
  updatePlayerUI();
  lastTime = performance.now();
  cancelAnimationFrame(animationId);
  animationId = requestAnimationFrame(frame);
  startNetwork();
});
$('#copy-code').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(room.code); $('#copy-code').textContent = 'COPIED'; setTimeout(() => $('#copy-code').textContent = 'COPY', 1200); }
  catch { ui.roomHint.textContent = `Share this code: ${room.code}`; }
});
window.addEventListener('keydown', e => {
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
  if ((e.key === ' ' || e.key === 'Spacebar') && game?.running && !game.paused && !game.finished && !e.repeat) kickBall();
  if (e.key.toLowerCase() === 'e' && game?.running && !e.repeat) tackle();
  if (e.key === 'Escape' && game?.running && !game.finished) togglePause();
});
window.addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); touchInput.dx=0; touchInput.dy=0; touchInput.sprint=false; });

const touchInput = { dx:0, dy:0, sprint:false, joystickId:null };
const joystick = $('#touch-joystick');
const joystickStick = $('#joystick-stick');

function updateJoystick(e) {
  const rect = joystick.getBoundingClientRect();
  let dx = e.clientX - (rect.left + rect.width/2);
  let dy = e.clientY - (rect.top + rect.height/2);
  const max = rect.width * .32;
  const distance = Math.hypot(dx,dy);
  if (distance > max) { dx = dx/distance*max; dy = dy/distance*max; }
  joystickStick.style.transform = `translate(${dx}px, ${dy}px)`;
  touchInput.dx = dx/max; touchInput.dy = dy/max;
}
function resetJoystick() {
  touchInput.dx=0; touchInput.dy=0; touchInput.joystickId=null;
  joystickStick.style.transform='translate(0, 0)';
}
joystick.addEventListener('pointerdown', e => {
  e.preventDefault(); touchInput.joystickId=e.pointerId; joystick.setPointerCapture?.(e.pointerId); updateJoystick(e);
});
joystick.addEventListener('pointermove', e => { if (touchInput.joystickId===e.pointerId) { e.preventDefault(); updateJoystick(e); } });
joystick.addEventListener('pointerup', e => { if (touchInput.joystickId===e.pointerId) resetJoystick(); });
joystick.addEventListener('pointercancel', resetJoystick);

function bindHold(button, property) {
  button.addEventListener('pointerdown', e => { e.preventEvent?.(); e.preventDefault(); button.setPointerCapture?.(e.pointerId); touchInput[property]=true; });
  const release = e => { e.preventDefault?.(); touchInput[property]=false; };
  button.addEventListener('pointerup', release); button.addEventListener('pointercancel', release); button.addEventListener('lostpointercapture', release);
}
bindHold($('#touch-sprint'), 'sprint');
$('#touch-kick').addEventListener('pointerdown', e => { e.preventDefault(); kickBall(); });
$('#touch-tackle').addEventListener('pointerdown', e => { e.preventDefault(); tackle(); });

canvas.addEventListener('pointerdown', e => {
  if (!game?.running || game.paused) return;
  const r = canvas.getBoundingClientRect(), x = (e.clientX-r.left)/r.width*W, y=(e.clientY-r.top)/r.height*H;
  const player = game.players.find(p => p.userId === room?.playerId);
  if (player) {
    if (Math.hypot(x-game.ball.x,y-game.ball.y)<48 && distance(player,game.ball)<42) { player.facing=Math.atan2(game.ball.y-player.y,game.ball.x-player.x); kickBall(); }
    else player.target = { x: clamp(x,55,945), y: clamp(y,55,505) };
    canvas.setPointerCapture?.(e.pointerId);
  }
});

async function findMatch() {
  if (matchmakingSearch) return;
  matchmakingSearch = true;
  const button = $('#find-match'), cancel = $('#cancel-match');
  button.disabled = true; button.classList.add('searching'); cancel.classList.remove('hidden');
  button.innerHTML = 'SEARCHING <span>•••</span>'; ui.error.textContent = ''; ui.roomHint.textContent = 'Looking for an available opponent…';
  try {
    const name = ui.name.value.trim().toUpperCase() || 'PLAYER ONE';
    const result = await api('/api/matchmaking', { method: 'POST', body: JSON.stringify({ name, role: selectedRole, format: gameFormat }) });
    matchmakingTicket = result.ticketId;
    if (result.status === 'matched') await enterMatchedRoom(result);
    else { cancelMatchmakingPoll(); matchmakingPoll = setInterval(pollMatchmaking, 1000); pollMatchmaking(); }
  } catch (err) { matchmakingSearch = false; button.disabled = false; button.classList.remove('searching'); cancel.classList.add('hidden'); button.innerHTML = 'FIND AN OPPONENT <span>→</span>'; ui.error.textContent = err.message || 'Could not enter matchmaking.'; }
}
function cancelMatchmakingPoll() { if (matchmakingPoll) clearInterval(matchmakingPoll); matchmakingPoll = null; }
async function cancelMatchmaking() {
  cancelMatchmakingPoll();
  if (matchmakingTicket) await api('/api/matchmaking/cancel', { method: 'POST', body: JSON.stringify({ ticketId: matchmakingTicket }) }).catch(() => {});
  matchmakingTicket = null; matchmakingSearch = false;
  const button = $('#find-match'), cancel = $('#cancel-match');
  button.disabled = false; button.classList.remove('searching'); cancel.classList.add('hidden');
  button.innerHTML = 'FIND AN OPPONENT <span>→</span>'; ui.roomHint.textContent = `We’ll find a nearby player and place you into a balanced ${gameFormat}-v-${gameFormat} room.`;
}
async function pollMatchmaking() {
  if (!matchmakingTicket) return;
  try {
    const status = await api(`/api/matchmaking/status?ticket=${encodeURIComponent(matchmakingTicket)}`);
    if (status.status === 'matched') await enterMatchedRoom(status);
    else if (status.status === 'expired') cancelMatchmaking();
  } catch { }
}
async function enterMatchedRoom(match) {
  cancelMatchmakingPoll(); matchmakingSearch = false; matchmakingTicket = null;
  await startGameFromMatch(match);
}
async function startGameFromMatch(result) {
  const name = ui.name.value.trim().toUpperCase() || 'PLAYER ONE';
  room = result;
  createMatch(name);
  ui.welcome.classList.add('hidden'); ui.game.classList.remove('hidden');
  ui.roomBanner.classList.remove('hidden'); ui.activeCode.textContent = room.code;
  $('#online-badge').classList.remove('hidden'); $('#connection-label').textContent = 'ONLINE · MATCHED'; ui.matchStatus.textContent = 'ONLINE MATCH';
  updatePlayerUI(); resizeCanvas(); window.addEventListener('resize', resizeCanvas); lastTime = performance.now(); cancelAnimationFrame(animationId); animationId = requestAnimationFrame(frame); startNetwork();
}
async function startGame(joinCode = '') {
  ui.error.textContent = ''; const name = ui.name.value.trim().toUpperCase() || 'PLAYER ONE';
  ui.play.disabled = true; ui.play.querySelector('span').textContent = mode === 'online' ? 'CONNECTING…' : 'KICKING OFF…';
  try {
    room = null;
    if (mode === 'online') {
      const endpoint = joinCode ? '/api/join' : '/api/room';
      const result = await api(endpoint, { method: 'POST', body: JSON.stringify({ name, role: selectedRole, format: gameFormat, code: joinCode }) });
      room = result;
    }
    createMatch(name);
    ui.welcome.classList.add('hidden'); ui.game.classList.remove('hidden');
    ui.roomBanner.classList.toggle('hidden', !room);
    $('#online-badge').classList.toggle('hidden', !room);
    if (room) { ui.activeCode.textContent = room.code; $('#connection-label').textContent = 'ONLINE · CONNECTED'; ui.matchStatus.textContent = 'ONLINE MATCH'; startNetwork(); }
    else { $('#connection-label').textContent = 'MATCH IN PROGRESS'; ui.matchStatus.textContent = 'MATCH IN PROGRESS'; }
    updatePlayerUI(); resizeCanvas(); window.addEventListener('resize', resizeCanvas);
    lastTime = performance.now(); cancelAnimationFrame(animationId); animationId = requestAnimationFrame(frame);
  } catch (err) { ui.error.textContent = err.message || 'Could not connect. Check the room code and try again.'; }
  finally { ui.play.disabled = false; ui.play.querySelector('span').textContent = 'TAKE THE PITCH'; }
}
function api(path, options = {}) {
  return fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } }).then(async r => {
    const body = await r.json().catch(() => ({})); if (!r.ok) throw new Error(body.error || 'Connection failed'); return body;
  });
}
function createMatch(name) {
  const formatSlots = gameFormat === '3' ? slots3 : slots;
  const formatOtherSlots = gameFormat === '3' ? otherSlots3 : otherSlots;
  const home = formatSlots.map((s,i) => makePlayer(s,0,i)), away = formatOtherSlots.map((s,i) => makePlayer(s,1,i));
  const roleToIndex = role => gameFormat === '3'
    ? (role === 'GK' ? 0 : role === 'FW' ? 2 : 1)
    : (role === 'GK' ? 0 : role === 'MF' ? 2 : role === 'FW' ? 4 : 1);
  let userIndex = roleToIndex(selectedRole);
  if (room?.slot !== undefined) userIndex = room.slot;
  const userTeam = room?.team ?? 0;
  const player = (userTeam ? away : home)[userIndex];
  const slotDef = formatSlots[userIndex];
  player.userId = room?.playerId || 'local'; player.name = name; player.role = slotDef.role;
  player.user = true; player.stamina = 1; player.number = slotDef.shirt;
  if (room) { player.name = name; room.slot = userIndex; }
  game = {
    players: [...home, ...away], ball: { x: 500, y: 280, vx: 0, vy: 0, spin: 0, z: 0, vz: 0, owner: null },
    score: [0,0], time: 180, running: true, paused: false, finished: false,
    user: player, userTeam, name, lastKick: 0, particles: [], aiTick: 0, cameraShake: 0, goalPause: 0,
    host: !room || room.host, remoteHostState: null, lastTouch: null, possession: 0, touchCooldown: 0
  };
  if (room) { player.team = room.team; player.index = room.slot; player.role = room.role || player.role; }
  ui.homeScore.textContent = '0'; ui.awayScore.textContent = '0'; ui.clock.textContent = '03:00';
  ui.end.classList.add('hidden'); ui.pause.classList.add('hidden'); ui.matchStatus.textContent = room ? 'ONLINE MATCH' : 'MATCH IN PROGRESS';
  $('#fulltime-title').textContent = 'WHAT A MATCH.';
}
function makePlayer(slot, team, index) {
  const formatSlots = gameFormat === '3' ? slots3 : slots;
  const formatOtherSlots = gameFormat === '3' ? otherSlots3 : otherSlots;
  const base = team ? formatOtherSlots[index] : formatSlots[index];
  return { x: base.x, y: base.y, vx:0, vy:0, team, index, role: slot.role, shirt: slot.shirt, number: slot.shirt, name: '', userId:null, user:false,
    stamina:.88, target:null, action:0, actionType:'', aiDelay:Math.random()*0.35, passDelay:0, homeX:base.x, homeY:base.y, speed:0 };
}
function updatePlayerUI() {
  $('#player-avatar').textContent = (game.name[0] || 'P'); $('#player-tag').textContent = game.name;
  const role = game.user.role; const labels = {GK:'KEEPER',DF:'DEFENDER',MF:'MIDFIELDER',FW:'FORWARD'};
  $('#player-position-label').textContent = `${labels[role]} · #${game.user.number}`;
  $('#home-team-name').textContent = game.userTeam ? 'THE VISITORS' : 'TOUCHLINE FC';
  if (game.userTeam) { document.querySelector('.home-side .you-pill').textContent = 'AWAY'; document.querySelector('.home-side .team-crest').textContent='V'; document.querySelector('.home-side .team-crest').style.background='#ed7652'; }
}
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(1, Math.round(rect.width*dpr)); canvas.height = Math.max(1, Math.round(rect.height*dpr));
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  if (game) render();
}
function frame(now) {
  if (!game || !game.running) return;
  const dt = Math.min((now-lastTime)/1000, .04); lastTime = now;
  if (!game.paused && !game.finished) update(dt);
  render(); animationId = requestAnimationFrame(frame);
}

function update(dt) {
  if (game.finished) return;
  if (game.goalPause > 0) { game.goalPause -= dt; if (game.goalPause <= 0) kickoff(); return; }
  game.time -= dt; if (game.time <= 0) { game.time = 0; finishMatch(); return; }
  game.touchCooldown = Math.max(0, game.touchCooldown-dt);
  const keyboardX = (keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
  const keyboardY = (keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
  const dirX = keyboardX || touchInput.dx, dirY = keyboardY || touchInput.dy;
  const sprinting = keys.has('shift') || touchInput.sprint;
  const user = game.user;
  if (user.target && !dirX && !dirY) {
    const dx=user.target.x-user.x,dy=user.target.y-user.y;
    if(Math.hypot(dx,dy)>12){const d=norm(dx,dy); movePlayer(user,d.x,d.y,dt,sprinting);} else user.target=null;
  } else if (dirX || dirY) { user.target=null; const d=norm(dirX,dirY); movePlayer(user,d.x,d.y,dt,sprinting); }
  else movePlayer(user,0,0,dt,false);
  for (const p of game.players) {
    if(p===user) continue;
    if (p.user && room) continue;
    updateAI(p,dt);
  }
  for (const p of game.players) {
    p.x=clamp(p.x, p.role==='GK'?(p.team?855:55):65, p.role==='GK'?(p.team?945:145):935);
    p.y=clamp(p.y,62,498);
  }
  updateBall(dt);
  if (room && game.host) applyRemotePlayers();
  if (room && performance.now()-netSend>120) sendNetwork();
  game.aiTick+=dt; updateHUD();
}
function movePlayer(p,dx,dy,dt,sprinting) {
  const has=dx||dy, staminaUse=sprinting&&has?.2:0;
  p.stamina=clamp(p.stamina + (has?-(staminaUse||.025):.09)*dt,0,1);
  const pace=p.role==='FW'?210:p.role==='MF'?194:p.role==='GK'?158:180;
  const speed=pace*(sprinting&&p.stamina>.04?1.42:1)*(p.stamina<.08?.78:1);
  if(has){p.vx+=dx*speed*8*dt;p.vy+=dy*speed*8*dt;p.facing=Math.atan2(dy,dx);}
  const friction=Math.exp(-8*dt);p.vx*=friction;p.vy*=friction;
  const max=speed;p.vx=clamp(p.vx,-max,max);p.vy=clamp(p.vy,-max,max);
  p.x+=p.vx*dt;p.y+=p.vy*dt;p.speed=Math.hypot(p.vx,p.vy);
}
function updateAI(p,dt) {
  if(p.user) return;
  p.aiDelay=Math.max(0,p.aiDelay-dt);
  p.passDelay=Math.max(0,(p.passDelay||0)-dt);
  const ball=game.ball, attack=p.team===0?1:-1;
  const ownGoal=p.team===0?90:910, oppGoal=p.team===0?910:90;
  let tx=p.homeX, ty=p.homeY;

  const mates=game.players.filter(q=>q.team===p.team&&q!==p&&!q.user);
  const allMatePossession=game.players.filter(q=>q.team===p.team);
  const owner=ball.owner ? game.players.find(q=>q===ball.owner) : null;
  const controlsBall=owner===p;

  if(p.role==='GK'){
    tx=ownGoal+attack*5; ty=clamp(ball.y,185,375);
    if(Math.abs(ball.x-ownGoal)<170 && (ball.owner?.team!==p.team || ball.owner===null)){
      tx=clamp(ball.x,ownGoal-28,ownGoal+50); ty=clamp(ball.y,150,410);
    }
  } else if(controlsBall){
    const goalDistance=Math.abs(oppGoal-ball.x);
    const nearestDefender=game.players
      .filter(q=>q.team!==p.team&&q.role!=='GK')
      .sort((a,b)=>distance(a,p)-distance(b,p))[0];
    const defenderDistance=nearestDefender?distance(nearestDefender,p):999;

    p.facing=Math.atan2(280+(Math.random()-.5)*80-p.y,oppGoal-p.x);

    if(goalDistance<300 && (p.role==='FW'||defenderDistance<72||goalDistance<180)){
      if(p.passDelay<=0){
        const aimY=clamp(280+(p.y-280)*.16+(Math.random()-.5)*18,238,322);
        ball.vx=attack*430; ball.vy=(aimY-p.y)*1.08; ball.vz=82;
        ball.spin=(Math.random()-.5)*1.2; ball.owner=null;
        p.passDelay=.8; game.lastTouch=p.team; game.touchCooldown=.28;
        ballSound(160,.11); game.tip=p.team===game.user.team?'AI winging in a shot.':'The opposition is shooting.';
      }
    } else if(p.passDelay<=0){
      const forwardMates=mates
        .filter(q=>q.role!=='GK')
        .sort((a,b)=>{
          const scoreA=(a.x-p.x)*attack-Math.abs(a.y-p.y)*.18;
          const scoreB=(b.x-p.x)*attack-Math.abs(b.y-p.y)*.18;
          return scoreB-scoreA;
        });
      const mate=forwardMates[0];
      if(mate){
        const leadX=mate.x+attack*18;
        const leadY=clamp(mate.y+(Math.random()-.5)*45,75,485);
        const d=norm(leadX-p.x,leadY-p.y);
        ball.vx=d.x*(d.x*attack>0?300:330); ball.vy=d.y*(d.x*attack>0?300:330); ball.vz=32;
        ball.spin=(Math.random()-.5)*.8; ball.owner=null;
        p.passDelay=.65+Math.random()*1.15; mate.target={x:leadX,y:leadY};
        game.lastTouch=p.team; game.touchCooldown=.32;
        ballSound(260,.055); game.tip='One-touch football. The move is on.';
      }
    }

    tx=p.x+attack*clamp(goalDistance*.18,15,85); ty=p.y+(280-p.y)*.06;
  } else {
    const nearestOfTeam=allMatePossession
      .filter(q=>q.role!=='GK')
      .sort((a,b)=>distance(a,ball)-distance(b,ball))[0];
    const attackingPhase=p.team===0?ball.x>500:ball.x<500;

    if(p.role==='GK'){
      tx=ownGoal+attack*5; ty=clamp(ball.y,185,375);
    } else if(ball.owner && ball.owner.team===p.team){
      const supportX=p.homeX+attack*clamp((ball.x-500)*.23,-65,95);
      tx=supportX+attack*(p.role==='FW'?55:25);
      ty=p.homeY+(ball.y-280)*.18+((p.index%2?-1:1)*22);
      if(distance(p,ball)<210 && nearestOfTeam===p) tx=ball.x+attack*48;
    } else if(ball.owner && ball.owner.team!==p.team){
      tx=p.homeX+(ball.owner.x-p.homeX)*.22+attack*18;
      ty=p.homeY+(ball.owner.y-p.homeY)*.28;
      if(nearestOfTeam===p && distance(p,ball.owner)<220){tx=ball.owner.x-attack*24;ty=ball.owner.y;}
    } else {
      if(nearestOfTeam===p && distance(p,ball)<330){tx=ball.x;ty=ball.y;}
      else if(attackingPhase){tx=p.homeX+attack*clamp((ball.x-500)*.28,-85,85);ty=p.homeY+(ball.y-280)*.22;}
      else {tx=p.homeX+(ball.x-p.homeX)*.18;ty=p.homeY+(ball.y-p.homeY)*.22;}
    }
  }

  const ballDistance=distance(p,ball);
  if(p.role!=='GK' && ball.owner===null && ballDistance<28 && ball.z<24 && p.aiDelay<=0){
    ball.owner=p; ball.vx*=.16; ball.vy*=.16; p.passDelay=.55+Math.random()*1.05; p.aiDelay=.12;
    game.lastTouch=p.team; game.touchCooldown=.18;
  }
  if(p.role!=='GK' && ball.owner?.team!==p.team && ball.owner && ballDistance<27 && p.aiDelay<=0){
    ball.owner=p; ball.vx=p.vx*.55; ball.vy=p.vy*.55; p.passDelay=.55+Math.random()*.7; p.aiDelay=.18;
    game.lastTouch=p.team; game.touchCooldown=.25; ballSound(100,.055);
  }

  const delta=Math.hypot(tx-p.x,ty-p.y);
  if(delta>4){
    const d=norm(tx-p.x,ty-p.y);
    movePlayer(p,d.x,d.y,dt,p.role==='FW'&&controlsBall);
  }else movePlayer(p,0,0,dt,false);
}
function updateBall(dt) {
  const b=game.ball; b.vz-=580*dt;b.z+=b.vz*dt;
  if(b.z<0){b.z=0;if(b.vz< -60)b.vz=-b.vz*.37;else b.vz=0;}
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  const drag=Math.exp(-(b.z>0?1.45:2.1)*dt);b.vx*=drag;b.vy*=drag;b.spin*=Math.exp(-1.8*dt);
  if(b.z===0 && Math.abs(b.spin)>.05){b.vx+=-b.vy*b.spin*dt*.035;b.vy+=b.vx*b.spin*dt*.035;}
  if(b.y<53||b.y>507){b.y=clamp(b.y,53,507);b.vy*=-.68;ballSound(110,.025);}
  if(b.x<52||b.x>948){
    if(b.y>230&&b.y<330){if((b.x<52&&b.x<35)||(b.x>948&&b.x>965)){scoreGoal(b.x>500?0:1);return;}}
    b.x=clamp(b.x,52,948);b.vx*=-.72;
  }
  for(const p of game.players){
    const dx=b.x-p.x,dy=b.y-p.y,d=Math.hypot(dx,dy),min=19;
    if(d<min&&b.z<21){const n=norm(dx,dy),relative=(b.vx-p.vx)*n.x+(b.vy-p.vy)*n.y;
      if(relative<0){b.vx-=1.48*relative*n.x;b.vy-=1.48*relative*n.y;}
      if(d<14){b.x=p.x+n.x*15;b.y=p.y+n.y*15;}
      if(p===game.user&&game.touchCooldown<=0&&Math.hypot(p.vx,p.vy)>25){b.vx+=p.vx*.26;b.vy+=p.vy*.26;game.touchCooldown=.13;game.lastTouch=p.team;}
      else if(Math.hypot(b.vx,b.vy)<65&&!p.user&&game.touchCooldown<=0){b.vx+=n.x*84;b.vy+=n.y*84;game.touchCooldown=.18;}
    }
  }
  if(game.ball.owner){
    const owner=game.ball.owner;
    if(Math.hypot(owner.vx,owner.vy)<8){b.vx*=.15;b.vy*=.15;}
    b.x=owner.x+b.vx*.018;b.y=owner.y+b.vy*.018;b.z=0;b.vz=0;
  }
  if(game.ball.owner && distance(game.ball.owner,b)>38){game.ball.owner=null;}
  if(!game.ball.owner && Math.hypot(b.vx,b.vy)<9)b.owner=null;
}
function kickBall(){
  const p=game.user,b=game.ball;if(distance(p,b)>35||b.z>34)return;
  const attack=p.team===0?1:-1;let target;
  const towardGoal=(p.team===0?975:25)-p.x;
  if(Math.abs(towardGoal)<245 || (keys.has('shift')&&Math.abs(towardGoal)<360)) {
    const aimY=clamp(280+(p.y-280)*.23+(Math.random()-.5)*20,238,322);target=norm(towardGoal,aimY-p.y);
    b.vx=target.x*(keys.has('shift')?520:440);b.vy=target.y*(keys.has('shift')?520:440);b.vz=keys.has('shift')?110:76;
    game.tip='A clean strike. Follow it in!';ballSound(155,.12);
  } else {
    const mates=game.players.filter(q=>q.team===p.team&&q!==p).sort((a,c)=>distance(p,a)-distance(p,c));
    let mate=mates.find(q=>(q.x-p.x)*attack>-25)||mates[0];
    const aim=mate?norm(mate.x-p.x,mate.y-p.y):{x:attack,y:0};
    b.vx=aim.x*350;b.vy=aim.y*350;b.vz=38;game.tip='Lovely pass. Get moving into space.';ballSound(280,.06);
  }
  b.spin=(Math.random()-.5)*1.3;game.lastTouch=p.team;game.touchCooldown=.23;
}
function tackle(){
  const p=game.user,opp=game.players.filter(q=>q.team!==p.team).sort((a,b)=>distance(p,a)-distance(p,b))[0];
  if(opp&&distance(p,opp)<42){const n=norm(opp.x-p.x,opp.y-p.y);game.ball.x=opp.x;game.ball.y=opp.y;game.ball.vx=n.x*205;game.ball.vy=n.y*205;game.tip='Strong tackle. Win it back!';game.touchCooldown=.2;ballSound(90,.07);}
}
function scoreGoal(team){
  game.score[team]++;ui.flash.classList.add('show');game.goalPause=1.35;game.ball.vx=0;game.ball.vy=0;game.ball.z=0;
  game.tip=team===game.user.team?'That is football. What a finish!':'Reset. There is still time.';game.cameraShake=9;ballSound(520,.25);
  ui.homeScore.textContent=game.score[0];ui.awayScore.textContent=game.score[1];setTimeout(()=>ui.flash.classList.remove('show'),1050);
}
function kickoff(){
  game.ball={x:500,y:280,vx:0,vy:0,spin:0,z:0,vz:0,owner:null};
  const formatSlots = gameFormat === '3' ? slots3 : slots;
  const formatOtherSlots = gameFormat === '3' ? otherSlots3 : otherSlots;
  for(const p of game.players){const base=p.team?formatOtherSlots[p.index]:formatSlots[p.index];p.x=base.x;p.y=base.y;p.vx=0;p.vy=0;}
  ui.flash.classList.remove('show');
}
function updateHUD(){
  const seconds=Math.ceil(game.time);ui.clock.textContent=`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  const online=room?room.players?.length || game.players.filter(p=>p.user&&p.userId!=='local').length+1:0;
  if(room){const capacity=gameFormat==='3'?4:8;ui.playerCount.textContent=`${online} / ${capacity} PLAYERS`;}
  if(game.user.stamina<.2)ui.tip.textContent='Take a breather. Your legs will come back.';
}
function finishMatch(){
  game.finished=true;const won=game.score[game.user.team]>game.score[1-game.user.team];
  $('#fulltime-title').textContent=won?'THAT’S A WIN.':game.score[0]===game.score[1]?'ALL SQUARE.':'GOOD GAME.';
  $('#fulltime-score').textContent=`${game.score[0]} — ${game.score[1]}`;ui.end.classList.remove('hidden');
}
function togglePause(){if(!game||game.finished)return;game.paused=!game.paused;ui.pause.classList.toggle('hidden',!game.paused);}
function leaveGame(){cancelMatchmaking();game.running=false;cancelAnimationFrame(animationId);stopNetwork();window.removeEventListener('resize',resizeCanvas);ui.game.classList.add('hidden');ui.welcome.classList.remove('hidden');room=null;game=null;$('#connection-label').textContent='READY FOR KICKOFF';}

function startNetwork(){
  if(!room)return;
  netPoll=setInterval(pollNetwork,180);pollNetwork();
}
function stopNetwork(){if(netPoll)clearInterval(netPoll);netPoll=null;}
async function pollNetwork(){
  if(!room)return;
  try{
    const state=await api(`/api/room/${room.code}?player=${encodeURIComponent(room.playerId)}`);
    if(!room)return;
    room.players=state.players;if(state.format)gameFormat=state.format;
    ui.playerCount.textContent=`${state.players.length} / ${state.capacity|| (gameFormat==='3'?4:8)} PLAYERS`;
    for(const remote of state.players){
      if(remote.id===room.playerId)continue;
      const p=game.players.find(x=>x.team===remote.team&&x.index===remote.slot);
      if(p){const remoteSlots=gameFormat==='3'?(remote.team?otherSlots3:slots3):(remote.team?otherSlots:slots);p.user=true;p.userId=remote.id;p.name=remote.name;p.role=remote.role;p.number=remoteSlots[remote.slot]?.shirt||p.number;
        p.x=remote.state?.x??p.x;p.y=remote.state?.y??p.y;p.vx=remote.state?.vx??0;p.vy=remote.state?.vy??0;p.facing=remote.state?.facing??p.facing;p.stamina=remote.state?.stamina??p.stamina;}
    }
    if(state.hostState&&room.host!==true){
      const h=state.hostState,now=performance.now();
      if(now-lastServerTick>120){game.ball.x=h.ball.x;game.ball.y=h.ball.y;game.ball.vx=h.ball.vx;game.ball.vy=h.ball.vy;game.ball.z=h.ball.z||0;game.ball.vz=h.ball.vz||0;game.score=h.score;game.time=h.time;ui.homeScore.textContent=h.score[0];ui.awayScore.textContent=h.score[1];lastServerTick=now;}
    }
  }catch{ $('#connection-label').textContent='RECONNECTING…'; }
}
function applyRemotePlayers(){
  // Poll snapshots are interpolated by the room service on each client.
}
async function sendNetwork(){
  if(!room||!game)return;netSend=performance.now();
  const p=game.user;
  try{await api(`/api/room/${room.code}/state`,{method:'POST',body:JSON.stringify({playerId:room.playerId,state:{x:p.x,y:p.y,vx:p.vx,vy:p.vy,facing:p.facing,stamina:p.stamina},hostState:room.host?{ball:game.ball,score:game.score,time:game.time}:undefined})});}
  catch{$('#connection-label').textContent='RECONNECTING…';}
}
function ballSound(freq=180,duration=.07){
  if(muted)return;
  try{audio ||= new (window.AudioContext||window.webkitAudioContext)();const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.setValueAtTime(freq,audio.currentTime);osc.frequency.exponentialRampToValueAtTime(Math.max(50,freq*.48),audio.currentTime+duration);gain.gain.setValueAtTime(.055,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration);}catch{}
}
function render(){
  if(!ctx||!game)return;
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  drawPitch();
  const sorted=[...game.players].sort((a,b)=>a.y-b.y);
  for(const p of sorted)drawPlayer(p);
  drawBall(game.ball);drawParticles();
}
function drawPitch(){
  ctx.clearRect(0,0,W,H);
  ctx.fillStyle='#5c984a';ctx.fillRect(0,0,W,H);
  // Alternating turf bands and subtle mowing texture.
  for(let i=0;i<10;i++){ctx.fillStyle=i%2?'#ffffff08':'#173e2410';ctx.fillRect(0,i*56,W,56);}
  ctx.fillStyle='#e9f2da12';for(let y=0;y<H;y+=5)ctx.fillRect(0,y,W,1);
  ctx.strokeStyle='#eef5e4cc';ctx.lineWidth=2.1;
  ctx.strokeRect(49,49,902,462);ctx.beginPath();ctx.moveTo(500,49);ctx.lineTo(500,511);ctx.stroke();
  ctx.beginPath();ctx.arc(500,280,67,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#eef5e4';ctx.beginPath();ctx.arc(500,280,3,0,Math.PI*2);ctx.fill();
  // Penalty boxes and six-yard boxes.
  ctx.strokeRect(49,163,142,234);ctx.strokeRect(49,220,54,120);ctx.strokeRect(809,163,142,234);ctx.strokeRect(897,220,54,120);
  ctx.beginPath();ctx.arc(154,280,3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(846,280,3,0,Math.PI*2);ctx.fill();
  ctx.beginPath();ctx.arc(154,280,54,-.72,.72);ctx.stroke();ctx.beginPath();ctx.arc(846,280,54,Math.PI-.72,Math.PI+.72);ctx.stroke();
  // Goal mouths, corner arcs, and center spot.
  ctx.fillStyle='#f1f5df44';ctx.fillRect(21,230,28,100);ctx.fillRect(951,230,28,100);
  ctx.strokeStyle='#eef5e488';ctx.lineWidth=1.5;ctx.strokeRect(20,230,29,100);ctx.strokeRect(951,230,29,100);
  for(const [x,y,a] of [[49,49,0],[951,49,Math.PI/2],[49,511,-Math.PI/2],[951,511,Math.PI]]){ctx.beginPath();ctx.arc(x,y,12,a,a+Math.PI/2);ctx.stroke();}
  ctx.fillStyle='#f5f6ea';for(const [x,y] of [[154,280],[846,280],[500,280]]){ctx.beginPath();ctx.arc(x,y,2.4,0,Math.PI*2);ctx.fill();}
}
function drawPlayer(p){
  const isUser=p===game.user, homeColor=p.team===0?'#d5f36e':'#f17858', trim=p.team===0?'#183326':'#f4e4d4';
  const shadowY=p.y+3+(p.speed>8?3:0);
  ctx.fillStyle='#19331c55';ctx.beginPath();ctx.ellipse(p.x,shadowY+8,14,5,0,0,Math.PI*2);ctx.fill();
  // Fast sprint streak.
  if(p.speed>145){ctx.strokeStyle=homeColor+'88';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x-Math.cos(p.facing)*19,p.y-Math.sin(p.facing)*19);ctx.lineTo(p.x-Math.cos(p.facing)*28,p.y-Math.sin(p.facing)*28);ctx.stroke();}
  ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.facing);
  ctx.fillStyle=homeColor;ctx.beginPath();ctx.ellipse(0,0,12,10,0,0,Math.PI*2);ctx.fill();
  ctx.strokeStyle=trim;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-2,-7);ctx.lineTo(-2,7);ctx.stroke();
  ctx.fillStyle=trim;ctx.beginPath();ctx.arc(3,-3,1.7,0,Math.PI*2);ctx.arc(3,3,1.7,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#e9c6a2';ctx.beginPath();ctx.arc(8,0,5,0,Math.PI*2);ctx.fill();
  ctx.restore();
  if(isUser){ctx.strokeStyle='#f4ffd6';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(p.x,p.y,16,14,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#f1f6e8';ctx.beginPath();ctx.moveTo(p.x,p.y-21);ctx.lineTo(p.x-4,p.y-27);ctx.lineTo(p.x+4,p.y-27);ctx.closePath();ctx.fill();}
  if(p.user&&!isUser){ctx.fillStyle='#f2f5e8';ctx.font='bold 9px "DM Mono",monospace';ctx.textAlign='center';ctx.fillText((p.name||'').slice(0,10),p.x,p.y-19);}
  if(isUser){ctx.fillStyle='#f2f5e8';ctx.font='bold 9px "DM Mono",monospace';ctx.textAlign='center';ctx.fillText(game.name.slice(0,12),p.x,p.y-20);}
}
function drawBall(b){
  const lift=clamp(b.z,0,100);ctx.fillStyle=`rgba(15,31,14,${.3-lift*.0015})`;ctx.beginPath();ctx.ellipse(b.x,b.y+6,7+lift*.045,3.5+lift*.025,0,0,Math.PI*2);ctx.fill();
  ctx.save();ctx.translate(b.x,b.y-lift*.56);ctx.rotate(performance.now()*.001+ b.spin*.1);
  ctx.fillStyle='#f4f3e8';ctx.strokeStyle='#243024';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();ctx.stroke();
  ctx.fillStyle='#26332b';ctx.beginPath();ctx.arc(0,0,2.1,0,Math.PI*2);ctx.fill();
  for(let i=0;i<5;i++){const a=i*Math.PI*2/5;ctx.beginPath();ctx.arc(Math.cos(a)*3.5,Math.sin(a)*3.5,1,0,Math.PI*2);ctx.fill();}
  ctx.restore();
}
function drawParticles(){
  if(game.cameraShake>0)game.cameraShake=Math.max(0,game.cameraShake-.35);
}
