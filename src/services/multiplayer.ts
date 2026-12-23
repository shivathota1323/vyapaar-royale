import Peer, { type DataConnection } from 'peerjs';
import type { GameSettings, GameState, TokenId } from '@/game/types';

export interface LobbyPlayer {
  id: string;
  userId?: string;
  name: string;
  token: TokenId;
  avatarColor: string;
  isBot: boolean;
  isHost: boolean;
  peerId: string;
}

export type NetMessage =
  | { type: 'JOIN_REQUEST'; player: LobbyPlayer }
  | { type: 'LOBBY_SYNC'; players: LobbyPlayer[]; settings: GameSettings; roomCode: string }
  | { type: 'GAME_START'; state: GameState }
  | { type: 'STATE_SYNC'; state: GameState }
  | { type: 'CHAT'; senderId: string; senderName: string; senderColor: string; text: string }
  | { type: 'ACTION'; action: ClientAction; senderId: string }
  | { type: 'KICK'; reason: string };

export type ClientAction =
  | { kind: 'TURN_ORDER_ROLL' }
  | { kind: 'ROLL' }
  | { kind: 'PAY_JAIL' }
  | { kind: 'USE_JAIL_CARD' }
  | { kind: 'BUY' }
  | { kind: 'DECLINE' }
  | { kind: 'AUCTION_BID'; amount: number }
  | { kind: 'AUCTION_PASS' }
  | { kind: 'BUILD'; spaceIndex: number }
  | { kind: 'SELL_BUILDING'; spaceIndex: number }
  | { kind: 'MORTGAGE'; spaceIndex: number }
  | { kind: 'UNMORTGAGE'; spaceIndex: number }
  | { kind: 'SETTLE_DEBT' }
  | { kind: 'BANKRUPT' }
  | { kind: 'END_TURN' }
  | {
      kind: 'PROPOSE_TRADE';
      toPlayerId: string;
      offerCash: number;
      offerProperties: number[];
      offerJailCards: number;
      requestCash: number;
      requestProperties: number[];
      requestJailCards: number;
    }
  | { kind: 'RESPOND_TRADE'; accept: boolean }
  | { kind: 'CANCEL_TRADE' };

const PEER_PREFIX = 'vyapaar-royale-room-';

export function generateRoomCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `IND-${digits}`;
}

export function buildInviteUrl(roomCode: string): string {
  const url = new URL(window.location.href);
  url.search = `?room=${encodeURIComponent(roomCode)}`;
  return url.toString();
}

export function readInviteRoomFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('room');
    return raw ? raw.trim().toUpperCase() : null;
  } catch {
    return null;
  }
}

export function clearInviteFromUrl(): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.pathname + url.search);
  } catch {
    // ignore
  }
}

interface RoomEvents {
  onStatus: (status: 'connecting' | 'connected' | 'error' | 'closed', detail?: string) => void;
  onMessage: (msg: NetMessage, fromPeerId: string) => void;
  onPeerLeft: (peerId: string) => void;
}

/**
 * Serverless WebRTC P2P multiplayer room manager powered by PeerJS.
 * Also mirrors traffic over BroadcastChannel so two tabs on the same PC connect instantaneously!
 */
export class VyapaarRoomClient {
  public role: 'host' | 'guest';
  public roomCode: string;
  public myPeerId = '';
  private peer: Peer | null = null;
  private hostConn: DataConnection | null = null;
  private guestConns: Map<string, DataConnection> = new Map();
  private bc: BroadcastChannel | null = null;
  private events: RoomEvents;
  private destroyed = false;

  constructor(role: 'host' | 'guest', roomCode: string, events: RoomEvents) {
    this.role = role;
    this.roomCode = roomCode.toUpperCase();
    this.events = events;
    this.init();
  }

  private init() {
    this.events.onStatus('connecting', this.role === 'host' ? 'Opening online room...' : `Joining ${this.roomCode}...`);

    // Local same-browser multi-tab BroadcastChannel bridge (zero latency!)
    try {
      this.bc = new BroadcastChannel(`vyapaar_bc_${this.roomCode}`);
      this.bc.onmessage = (ev) => {
        if (this.destroyed) return;
        const payload = ev.data as { senderTag: string; msg: NetMessage };
        if (payload && payload.senderTag !== this.myPeerId) {
          this.events.onMessage(payload.msg, payload.senderTag);
        }
      };
    } catch {
      this.bc = null;
    }

    const desiredId =
      this.role === 'host'
        ? `${PEER_PREFIX}${this.roomCode}`
        : `${PEER_PREFIX}${this.roomCode}-g-${Math.random().toString(36).slice(2, 7)}`;

    this.myPeerId = desiredId;

    try {
      const peer = new Peer(desiredId, { debug: 0 });
      this.peer = peer;

      peer.on('open', (id) => {
        if (this.destroyed) return;
        this.myPeerId = id;
        if (this.role === 'host') {
          this.events.onStatus('connected', `Room ${this.roomCode} is live!`);
        } else {
          const conn = peer.connect(`${PEER_PREFIX}${this.roomCode}`, { reliable: true });
          this.hostConn = conn;
          conn.on('open', () => {
            if (this.destroyed) return;
            this.events.onStatus('connected', `Connected to room ${this.roomCode}!`);
          });
          conn.on('data', (data) => {
            if (this.destroyed) return;
            this.events.onMessage(data as NetMessage, conn.peer);
          });
          conn.on('close', () => {
            if (!this.destroyed) this.events.onStatus('closed', 'Host closed the room.');
          });
          conn.on('error', (err) => {
            if (!this.destroyed) this.events.onStatus('error', err.message || 'Could not reach host.');
          });
        }
      });

      if (this.role === 'host') {
        peer.on('connection', (conn) => {
          this.guestConns.set(conn.peer, conn);
          conn.on('data', (data) => {
            if (!this.destroyed) this.events.onMessage(data as NetMessage, conn.peer);
          });
          conn.on('close', () => {
            this.guestConns.delete(conn.peer);
            if (!this.destroyed) this.events.onPeerLeft(conn.peer);
          });
        });
      }

      peer.on('error', (err) => {
        if (this.destroyed) return;
        // BroadcastChannel still allows same-PC multi-tab play cleanly!
        this.events.onStatus(
          'error',
          err.type === 'unavailable-id'
            ? 'Room code already active — try generating a new room.'
            : 'Online signaling limited — same-browser tabs still work via instant link!',
        );
      });
    } catch {
      this.events.onStatus('connected', `Local room ${this.roomCode} ready (multi-tab).`);
    }
  }

  public broadcast(msg: NetMessage): void {
    this.guestConns.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send(msg);
        } catch {
          // ignore
        }
      }
    });
    if (this.bc) {
      try {
        this.bc.postMessage({ senderTag: this.myPeerId, msg });
      } catch {
        // ignore
      }
    }
  }

  public sendToHost(msg: NetMessage): void {
    if (this.hostConn && this.hostConn.open) {
      try {
        this.hostConn.send(msg);
      } catch {
        // ignore
      }
    }
    if (this.bc) {
      try {
        this.bc.postMessage({ senderTag: this.myPeerId, msg });
      } catch {
        // ignore
      }
    }
  }

  public destroy(): void {
    this.destroyed = true;
    try {
      this.guestConns.forEach((c) => c.close());
      this.guestConns.clear();
      this.hostConn?.close();
      this.peer?.destroy();
      this.bc?.close();
    } catch {
      // ignore
    }
  }
}
