import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  BlockDelta,
  BlockId,
  ChatMessage,
  ClientMessage,
  DAY_DURATION_SEC,
  InventorySlot,
  RemotePlayerState,
  ServerMessage,
  WORLD_HEIGHT,
  WORLD_SIZE,
  WeatherType,
  blockKey,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface RoomPlayer {
  id: string;
  ws: WebSocket;
  state: RemotePlayerState;
}

interface RoomState {
  id: string;
  players: Map<string, RoomPlayer>;
  deltas: Map<string, BlockDelta>;
  storage: InventorySlot[];
  chat: ChatMessage[];
  day: number;
  timeOfDay: number; // starts morning (~0.30)
  weather: WeatherType;
  weatherTimer: number;
  coreHp: number;
  coreMaxHp: number;
  kills: number;
  lastActive: number;
}

const rooms = new Map<string, RoomState>();
const WEATHERS: WeatherType[] = ['cerah', 'cerah', 'berawan', 'hujan', 'badai'];

function getOrCreateRoom(roomId: string): RoomState {
  const cleanId = (roomId || 'KOTA-01').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'KOTA-01';
  let room = rooms.get(cleanId);
  if (!room) {
    room = {
      id: cleanId,
      players: new Map(),
      deltas: new Map(),
      storage: [
        { item: 'oak_plank', count: 32 },
        { item: 'cobble', count: 32 },
        { item: 'torch', count: 16 },
        { item: 'bread', count: 8 },
        { item: 'arrow', count: 24 },
      ],
      chat: [
        {
          id: 'sys_welcome',
          sender: 'Sistem',
          text: `Selamat datang di ruang ${cleanId}! Bangun benteng & bertahan dari zombie bermata satu.`,
          color: '#fbbf24',
          ts: Date.now(),
          system: true,
        },
      ],
      day: 1,
      timeOfDay: 0.26, // bright morning (start of 5-minute daytime)
      weather: 'cerah',
      weatherTimer: 90,
      coreHp: 500,
      coreMaxHp: 500,
      kills: 0,
      lastActive: Date.now(),
    };
    rooms.set(cleanId, room);
  }
  return room;
}

function broadcast(room: RoomState, msg: ServerMessage, excludeId?: string) {
  const payload = JSON.stringify(msg);
  for (const [id, p] of room.players) {
    if (excludeId && id === excludeId) continue;
    if (p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(payload);
    }
  }
}

function send(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

let nextPlayerSeq = 1;

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      rooms: rooms.size,
      players: Array.from(rooms.values()).reduce((sum, r) => sum + r.players.size, 0),
    });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.players.size > 0)
      .map((r) => ({ id: r.id, players: r.players.size, day: r.day, weather: r.weather }));
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let currentRoom: RoomState | null = null;
    let playerId: string | null = null;

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'join') {
        const room = getOrCreateRoom(msg.roomId);
        const id = `p_${nextPlayerSeq++}_${Date.now().toString(36).slice(-4)}`;
        const safeName = (msg.name || 'Petualang').trim().slice(0, 18) || 'Petualang';
        const playerState: RemotePlayerState = {
          id,
          name: safeName,
          color: msg.color || '#38bdf8',
          appearance: msg.appearance,
          x: 64 + (Math.random() - 0.5) * 4,
          y: 10,
          z: 69 + (Math.random() - 0.5) * 3,
          yaw: 0,
          pitch: 0,
          heldItem: 'wood_sword',
          swing: 0,
          riding: false,
        };

        currentRoom = room;
        playerId = id;
        room.players.set(id, { id, ws, state: playerState });
        room.lastActive = Date.now();

        send(ws, {
          type: 'init',
          playerId: id,
          roomId: room.id,
          players: Array.from(room.players.values())
            .filter((p) => p.id !== id)
            .map((p) => p.state),
          deltas: Array.from(room.deltas.values()),
          storage: room.storage,
          day: room.day,
          timeOfDay: room.timeOfDay,
          weather: room.weather,
          coreHp: room.coreHp,
          coreMaxHp: room.coreMaxHp,
          kills: room.kills,
          chat: room.chat.slice(-40),
        });

        broadcast(room, { type: 'player_joined', player: playerState }, id);
        const joinChat: ChatMessage = {
          id: `sys_${Date.now()}_${id}`,
          sender: 'Sistem',
          text: `${safeName} bergabung ke dunia.`,
          color: '#34d399',
          ts: Date.now(),
          system: true,
        };
        room.chat.push(joinChat);
        if (room.chat.length > 60) room.chat.shift();
        broadcast(room, { type: 'chat', message: joinChat });
        return;
      }

      if (!currentRoom || !playerId) return;
      const room = currentRoom;
      const me = room.players.get(playerId);
      if (!me) return;
      room.lastActive = Date.now();

      switch (msg.type) {
        case 'move': {
          me.state.x = Number(msg.x) || 0;
          me.state.y = Number(msg.y) || 0;
          me.state.z = Number(msg.z) || 0;
          me.state.yaw = Number(msg.yaw) || 0;
          me.state.pitch = Number(msg.pitch) || 0;
          me.state.heldItem = msg.heldItem;
          me.state.swing = Number(msg.swing) || 0;
          me.state.riding = Boolean(msg.riding);
          broadcast(room, { type: 'player_moved', player: me.state }, playerId);
          break;
        }
        case 'block': {
          const x = Math.floor(msg.x);
          const y = Math.floor(msg.y);
          const z = Math.floor(msg.z);
          if (x < 0 || x >= WORLD_SIZE || y < 0 || y >= WORLD_HEIGHT || z < 0 || z >= WORLD_SIZE) return;
          const id = Math.max(0, Math.min(40, Math.floor(msg.id))) as BlockId;
          room.deltas.set(blockKey(x, y, z), { x, y, z, id });
          broadcast(room, { type: 'block_updated', x, y, z, id, by: playerId });
          break;
        }
        case 'chat': {
          const text = String(msg.text || '').trim().slice(0, 140);
          if (!text) return;
          const message: ChatMessage = {
            id: `c_${Date.now()}_${playerId}`,
            sender: me.state.name,
            text,
            color: me.state.color,
            ts: Date.now(),
          };
          room.chat.push(message);
          if (room.chat.length > 60) room.chat.shift();
          broadcast(room, { type: 'chat', message });
          break;
        }
        case 'storage_update': {
          if (Array.isArray(msg.storage)) {
            room.storage = msg.storage
              .filter((s) => s && typeof s.item === 'string' && s.count > 0)
              .slice(0, 36);
            broadcast(room, { type: 'storage_updated', storage: room.storage });
          }
          break;
        }
        case 'core_damage': {
          const dmg = Math.max(0, Math.min(100, Number(msg.amount) || 0));
          room.coreHp = Math.max(0, room.coreHp - dmg);
          break;
        }
        case 'core_upgrade': {
          const inc = Math.max(0, Math.min(500, Number(msg.amount) || 0));
          room.coreMaxHp += inc;
          room.coreHp = Math.min(room.coreMaxHp, room.coreHp + inc);
          break;
        }
        case 'zombie_kill': {
          room.kills += 1;
          break;
        }
        case 'skip_to_night': {
          if (room.timeOfDay < 0.75 && room.timeOfDay >= 0.25) {
            room.timeOfDay = 0.75;
          }
          break;
        }
      }
    });

    ws.on('close', () => {
      if (currentRoom && playerId) {
        const me = currentRoom.players.get(playerId);
        currentRoom.players.delete(playerId);
        broadcast(currentRoom, { type: 'player_left', playerId });
        if (me) {
          const leaveChat: ChatMessage = {
            id: `sys_l_${Date.now()}_${playerId}`,
            sender: 'Sistem',
            text: `${me.state.name} keluar dari ruang.`,
            color: '#94a3b8',
            ts: Date.now(),
            system: true,
          };
          currentRoom.chat.push(leaveChat);
          broadcast(currentRoom, { type: 'chat', message: leaveChat });
        }
      }
    });
  });

  // Authoritative world clock & weather simulation tick (1 Hz)
  setInterval(() => {
    const dt = 1;
    const now = Date.now();
    for (const [id, room] of rooms) {
      if (room.players.size === 0) {
        // Keep idle room alive for 15 minutes
        if (now - room.lastActive > 15 * 60 * 1000) rooms.delete(id);
        continue;
      }
      const prevTime = room.timeOfDay;
      room.timeOfDay = (room.timeOfDay + dt / DAY_DURATION_SEC) % 1;
      if (room.timeOfDay < prevTime) {
        room.day += 1;
        const sysMsg: ChatMessage = {
          id: `day_${room.day}_${now}`,
          sender: 'Sistem',
          text: `Fajar Hari ke-${room.day} telah tiba! Bonus bertahan hidup tersedia.`,
          color: '#fde047',
          ts: now,
          system: true,
        };
        room.chat.push(sysMsg);
        broadcast(room, { type: 'chat', message: sysMsg });
      }
      room.weatherTimer -= dt;
      if (room.weatherTimer <= 0) {
        room.weather = WEATHERS[Math.floor(Math.random() * WEATHERS.length)];
        room.weatherTimer = 55 + Math.floor(Math.random() * 50);
      }
      broadcast(room, {
        type: 'world_tick',
        day: room.day,
        timeOfDay: room.timeOfDay,
        weather: room.weather,
        coreHp: room.coreHp,
        coreMaxHp: room.coreMaxHp,
        kills: room.kills,
      });
    }
  }, 1000);

  // Mount Vite middleware in dev, static dist in prod
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`NusaCraft server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
