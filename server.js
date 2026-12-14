// Throne of Olympus — static file server + WebSocket co-op relay (max 4 players per party)
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 10000;
const PUB = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/healthz') { res.writeHead(200); return res.end('ok'); }
  let file = path.normalize(path.join(PUB, url === '/' ? 'index.html' : url));
  if (!file.startsWith(PUB)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const MAX = 4;
const rooms = new Map(); // name -> Map(peerId -> {ws, presence})
let nextId = 1;
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const broadcast = (room, m, except) => { for (const [id, p] of room) if (id !== except) send(p.ws, m); };

wss.on('connection', (ws) => {
  const id = 'p' + (nextId++).toString(36).padStart(6, '0') + Math.random().toString(36).slice(2, 6);
  let roomName = null;
  send(ws, { t: 'welcome', id });
  const leave = () => {
    if (!roomName) return; const room = rooms.get(roomName);
    if (room) { room.delete(id); broadcast(room, { t: 'left', peer: id }); if (!room.size) rooms.delete(roomName); }
    roomName = null;
  };
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.t === 'join' && typeof m.room === 'string') {
      const name = m.room.toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 48); if (!name) return;
      leave();
      let room = rooms.get(name); if (!room) { room = new Map(); rooms.set(name, room); }
      if (room.size >= MAX) return send(ws, { t: 'full' });
      room.set(id, { ws, presence: {} }); roomName = name;
      send(ws, { t: 'joined', room: name, peers: [...room].map(([pid, p]) => ({ peer: pid, presence: p.presence })) });
      broadcast(room, { t: 'upd', peer: id, presence: {} }, id);
    } else if (m.t === 'p' && roomName && m.d && typeof m.d === 'object') {
      const room = rooms.get(roomName); const me = room && room.get(id); if (!me) return;
      for (const k of Object.keys(m.d)) { if (m.d[k] === null) delete me.presence[k]; else me.presence[k] = m.d[k]; }
      broadcast(room, { t: 'upd', peer: id, presence: me.presence }, id);
    } else if (m.t === 'leave') leave();
  });
  ws.on('close', leave);
  ws.isAlive = true; ws.on('pong', () => { ws.isAlive = true; });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 25000);

server.listen(PORT, () => console.log('Throne of Olympus listening on ' + PORT));
