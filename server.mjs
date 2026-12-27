import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { randomBytes } from 'node:crypto';

const root = process.env.STATIC_ROOT ? new URL(process.env.STATIC_ROOT, 'file://' + process.cwd() + '/').pathname : process.cwd();
const rooms = new Map();
const matchmakingQueue = new Map();
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml' };
const code = () => randomBytes(3).toString('hex').toUpperCase();
const id = () => randomBytes(9).toString('hex');
const send = (res, status, body) => { res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store', 'Access-Control-Allow-Origin':'*' }); res.end(JSON.stringify(body)); };
async function body(req) {
  let raw=''; for await (const part of req) { raw+=part; if(raw.length>30000)throw new Error('Request too large'); }
  try { return raw ? JSON.parse(raw) : {}; } catch { throw new Error('Invalid JSON'); }
}
const slotSets={
  '5':{human:[0,1,2,3,4],wanted:{GK:[0],DF:[1,3],MF:[2],FW:[4]}},
  '3':{human:[1,2],wanted:{DF:[1],MF:[1,2],FW:[2]}}
};
function normalizeFormat(value){const format=String(value||'5');return format==='3'?'3':'5';}
function chooseSlot(room, preferred) {
  const format=room.format||'5',slotSet=slotSets[format];
  if(format==='3'&&String(preferred).toUpperCase()==='GK')return null;
  const counts=[0,0];for(const p of room.players.values())counts[p.team]++;
  const teams=counts[0]<=counts[1]?[0,1]:[1,0];
  const wanted=slotSet.wanted[String(preferred).toUpperCase()]||slotSet.human;
  for(const team of teams){
    for(const index of wanted)if(![...room.players.values()].some(p=>p.team===team&&p.slot===index))return {team,slot:index};
    for(const index of slotSet.human)if(![...room.players.values()].some(p=>p.team===team&&p.slot===index))return {team,slot:index};
  }
  return null;
}
function prune(room) { const now=Date.now();for(const [key,p] of room.players)if(now-p.seen>90000)room.players.delete(key); }
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');
    if(req.method==='OPTIONS'){res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET,POST,OPTIONS'});return res.end();}
    if(url.pathname==='/api/room'&&req.method==='POST'){
      const input=await body(req),format=normalizeFormat(input.format);
      if(format==='3'&&String(input.role||'FW').toUpperCase()==='GK')return send(res,409,{error:'Goalkeepers are AI-controlled in 3-v-3.'});
      let roomCode;do{roomCode=code();}while(rooms.has(roomCode));
      const room={code:roomCode,format,players:new Map(),hostId:null,hostState:null,created:Date.now()};
      const member=addPlayer(room,input,true);if(!member)return send(res,409,{error:'Could not create a room.'});
      rooms.set(roomCode,room);return send(res,200,member);
    }
    if(url.pathname==='/api/join'&&req.method==='POST'){
      const input=await body(req),room=rooms.get(String(input.code||'').toUpperCase());
      if(!room)return send(res,404,{error:'Room not found. Check the code and try again.'});
      const requestedFormat=normalizeFormat(input.format);
      if(requestedFormat!==room.format)return send(res,409,{error:`This room is a ${room.format}-v-${room.format} room.`});
      if(room.format==='3'&&String(input.role||'FW').toUpperCase()==='GK')return send(res,409,{error:'Goalkeepers are AI-controlled in 3-v-3.'});
      prune(room);const capacity=room.format==='3'?4:8;if(room.players.size>=capacity)return send(res,409,{error:'This room is full. Try another team.'});
      const member=addPlayer(room,input,false);if(!member)return send(res,409,{error:'No positions left in this room.'});
      return send(res,200,member);
    }
    if(url.pathname==='/api/matchmaking/status'&&req.method==='GET'){
      const ticketId=url.searchParams.get('ticket')||'';
      const ticket=matchmakingQueue.get(ticketId);
      if(!ticket){return send(res,200,{status:'idle'});}
      if(Date.now()-ticket.seen>45000){matchmakingQueue.delete(ticketId);return send(res,200,{status:'expired'});}
      ticket.seen=Date.now();
      if(ticket.roomCode){const room=rooms.get(ticket.roomCode);if(room&&ticket.match)return send(res,200,{status:'matched',...ticket.match});}
      return send(res,200,{status:'searching'});
    }
    if(url.pathname==='/api/matchmaking/cancel'&&req.method==='POST'){
      const input=await body(req);matchmakingQueue.delete(String(input.ticketId||''));
      return send(res,200,{status:'cancelled'});
    }
    if(url.pathname==='/api/matchmaking'&&req.method==='POST'){
      const input=await body(req),role=String(input.role||'FW').toUpperCase(),format=normalizeFormat(input.format);
      if(format==='3'&&role==='GK')return send(res,409,{error:'Goalkeepers are AI-controlled in 3-v-3.'});
      const now=Date.now();
      for(const [ticketId,ticket] of matchmakingQueue)if(now-ticket.seen>45000)matchmakingQueue.delete(ticketId);
      const ticketId=id();
      let opponent=null;
      for(const [ticketKey,ticket] of matchmakingQueue){
        if(!ticket.roomCode&&ticket.format===format&&ticket.role!==role){opponent={ticketId:ticketKey,ticket};break;}
      }
      if(opponent){
        let roomCode;do{roomCode=code();}while(rooms.has(roomCode));
        const room={code:roomCode,format,players:new Map(),hostId:null,hostState:null,created:Date.now(),matched:true};
        const host=addPlayer(room,{name:opponent.ticket.name,role:opponent.ticket.role},true);
        const member=addPlayer(room,{name:input.name,role},false);
        if(!host||!member){return send(res,409,{error:'Could not match players.'});}
        rooms.set(roomCode,room);
        const hostMatch={code:roomCode,...host};
        const memberMatch={code:roomCode,...member};
        opponent.ticket.roomCode=roomCode;
        opponent.ticket.match=hostMatch;
        matchmakingQueue.set(ticketId,{name:String(input.name||'PLAYER').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,14)||'PLAYER',role,format,seen:now,roomCode,match:memberMatch});
        return send(res,200,{ticketId,status:'matched',...memberMatch});
      }
      matchmakingQueue.set(ticketId,{name:String(input.name||'PLAYER').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,14)||'PLAYER',role,format,seen:now,roomCode:null});
      return send(res,200,{ticketId,status:'searching'});
    }
    const stateMatch=url.pathname.match(/^\/api\/room\/([A-Z0-9]+)$/i);
    if(stateMatch&&req.method==='GET'){
      const room=rooms.get(stateMatch[1].toUpperCase());if(!room)return send(res,404,{error:'Room closed.'});
      prune(room);const playerId=url.searchParams.get('player');
      if(playerId&&room.players.has(playerId))room.players.get(playerId).seen=Date.now();
      return send(res,200,{format:room.format,capacity:room.format==='3'?4:8,players:[...room.players.values()].map(({id,name,team,slot,role,state})=>({id,name,team,slot,role,state})),hostState:room.hostState});
    }
    const updateMatch=url.pathname.match(/^\/api\/room\/([A-Z0-9]+)\/state$/i);
    if(updateMatch&&req.method==='POST'){
      const room=rooms.get(updateMatch[1].toUpperCase());if(!room)return send(res,404,{error:'Room closed.'});
      const input=await body(req),player=room.players.get(input.playerId);if(!player)return send(res,403,{error:'Player is no longer in this room.'});
      player.state=input.state;player.seen=Date.now();
      if(player.id===room.hostId&&input.hostState){room.hostState=input.hostState;room.updated=Date.now();}
      return send(res,200,{ok:true});
    }
    let path=decodeURIComponent(url.pathname==='/'?'/':url.pathname);
    if(path==='/')path='/index.html';
    const file=normalize(join(root,path));if(!file.startsWith(root))return send(res,403,{error:'Forbidden'});
    const info=await stat(file).catch(()=>null);if(!info?.isFile())return send(res,404,{error:'Not found'});
    res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream','Cache-Control':extname(file)==='.html'?'no-cache':'public, max-age=3600'});
    res.end(await readFile(file));
  } catch(error) { console.error(error);send(res,500,{error:'Server error.'}); }
});
function addPlayer(room,input,host){
  const assigned=chooseSlot(room,String(input.role||'FW').toUpperCase());if(!assigned)return null;
  const playerId=id();
  let role;
  const requested=String(input.role||'FW').toUpperCase();
  if(room.format==='3') role=requested==='DF'?'DF':requested==='MF'?'MF':'FW';
  else role=['GK','DF','MF','DF','FW'][assigned.slot]||'FW';
  const player={id:playerId,name:String(input.name||'PLAYER').replace(/[^a-zA-Z0-9 _-]/g,'').trim().slice(0,14)||'PLAYER',team:assigned.team,slot:assigned.slot,role,state:null,seen:Date.now()};
  room.players.set(playerId,player);if(host)room.hostId=playerId;
  return {code:room.code,playerId,host,team:player.team,slot:player.slot,role:player.role};
}
const port=Number(process.env.PORT||3002);
server.listen(port,'0.0.0.0',()=>console.log(`Touchline listening on http://0.0.0.0:${port}`));
