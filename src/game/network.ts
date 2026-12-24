import {
  BlockDelta,
  BlockId,
  ChatMessage,
  ClientMessage,
  InventorySlot,
  ItemId,
  RemotePlayerState,
  ServerMessage,
  WeatherType,
} from '../../shared/types.ts';

export interface NetworkCallbacks {
  onInit: (data: {
    playerId: string;
    roomId: string;
    players: RemotePlayerState[];
    deltas: BlockDelta[];
    storage: InventorySlot[];
    day: number;
    timeOfDay: number;
    weather: WeatherType;
    coreHp: number;
    coreMaxHp: number;
    kills: number;
    chat: ChatMessage[];
  }) => void;
  onPlayerJoined: (player: RemotePlayerState) => void;
  onPlayerLeft: (playerId: string) => void;
  onPlayerMoved: (player: RemotePlayerState) => void;
  onBlockUpdated: (x: number, y: number, z: number, id: BlockId, by: string) => void;
  onChat: (msg: ChatMessage) => void;
  onStorageUpdated: (storage: InventorySlot[]) => void;
  onWorldTick: (data: {
    day: number;
    timeOfDay: number;
    weather: WeatherType;
    coreHp: number;
    coreMaxHp: number;
    kills: number;
  }) => void;
  onConnectionChange: (connected: boolean) => void;
}

export class GameNetworkClient {
  private ws: WebSocket | null = null;
  private cb: NetworkCallbacks;
  private roomId = 'KOTA-01';
  private name = 'Petualang';
  private color = '#38bdf8';
  private appearance?: import('../../shared/types.ts').CharacterAppearance;
  private closed = false;
  private reconnectTimer: number | null = null;
  private lastMoveSent = 0;
  public connected = false;
  public playerId = 'local';

  constructor(cb: NetworkCallbacks) {
    this.cb = cb;
  }

  public connect(roomId: string, name: string, color: string, appearance?: import('../../shared/types.ts').CharacterAppearance) {
    this.roomId = roomId;
    this.name = name;
    this.color = color;
    this.appearance = appearance;
    this.closed = false;
    this.openSocket();
  }

  private openSocket() {
    if (this.closed) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.connected = true;
        this.cb.onConnectionChange(true);
        this.send({ type: 'join', roomId: this.roomId, name: this.name, color: this.color, appearance: this.appearance });
      };

      ws.onmessage = (ev) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(ev.data) as ServerMessage;
        } catch {
          return;
        }
        switch (msg.type) {
          case 'init':
            this.playerId = msg.playerId;
            this.cb.onInit(msg);
            break;
          case 'player_joined':
            this.cb.onPlayerJoined(msg.player);
            break;
          case 'player_left':
            this.cb.onPlayerLeft(msg.playerId);
            break;
          case 'player_moved':
            this.cb.onPlayerMoved(msg.player);
            break;
          case 'block_updated':
            this.cb.onBlockUpdated(msg.x, msg.y, msg.z, msg.id, msg.by);
            break;
          case 'chat':
            this.cb.onChat(msg.message);
            break;
          case 'storage_updated':
            this.cb.onStorageUpdated(msg.storage);
            break;
          case 'world_tick':
            this.cb.onWorldTick(msg);
            break;
        }
      };

      ws.onclose = () => {
        this.connected = false;
        this.cb.onConnectionChange(false);
        if (!this.closed && this.reconnectTimer === null) {
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            this.openSocket();
          }, 2500);
        }
      };

      ws.onerror = () => {
        // close event handles reconnect
      };
    } catch {
      this.cb.onConnectionChange(false);
    }
  }

  private send(msg: ClientMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public sendMove(x: number, y: number, z: number, yaw: number, pitch: number, heldItem: ItemId | null, swing: number, riding: boolean) {
    const now = performance.now();
    if (now - this.lastMoveSent < 65) return; // ~15Hz smooth sync
    this.lastMoveSent = now;
    this.send({ type: 'move', x, y, z, yaw, pitch, heldItem, swing, riding });
  }

  public sendBlock(x: number, y: number, z: number, id: BlockId) {
    this.send({ type: 'block', x, y, z, id });
  }

  public sendChat(text: string) {
    this.send({ type: 'chat', text });
  }

  public sendStorage(storage: InventorySlot[]) {
    this.send({ type: 'storage_update', storage });
  }

  public sendCoreDamage(amount: number) {
    this.send({ type: 'core_damage', amount });
  }

  public sendCoreUpgrade(amount: number) {
    this.send({ type: 'core_upgrade', amount });
  }

  public sendZombieKill() {
    this.send({ type: 'zombie_kill' });
  }

  public sendSkipToNight() {
    this.send({ type: 'skip_to_night' });
  }

  public disconnect() {
    this.closed = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.connected = false;
  }
}
