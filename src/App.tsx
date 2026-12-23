import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Copy,
  Handshake,
  History,
  Home,
  MessageSquare,
  ScrollText,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOARD_SPACES,
  COLOR_GROUP_HEX,
  formatINR,
  PLAYER_PALETTE,
  TOKEN_META,
} from '@/game/boardData';
import {
  calculateNetWorth,
  createInitialGameState,
  DEFAULT_SETTINGS,
  getCurrentPlayer,
  getPlayerOwnedIndices,
  performAddChat,
  performAuctionBid,
  performAuctionPass,
  performBuildHouse,
  performBuyProperty,
  performCancelTrade,
  performDeclineProperty,
  performDeclareBankruptcy,
  performEndTurn,
  performMortgageProperty,
  performPayJailFine,
  performProposeTrade,
  performRespondTrade,
  performRollDice,
  performSellBuilding,
  performSettleDebt,
  performTurnOrderRollAll,
  performUnmortgageProperty,
  performUseJailFreeCard,
  rollDie,
} from '@/game/engine';
import { executeBotStep } from '@/game/ai';
import type { BoardSpace, GameSettings, GameState, TokenId, UserAccount } from '@/game/types';
import {
  clearDetailedHistory,
  getActiveUser,
  recordMatchResult,
  setActiveUserId,
} from '@/services/authStorage';
import {
  buildInviteUrl,
  clearInviteFromUrl,
  type ClientAction,
  generateRoomCode,
  type LobbyPlayer,
  type NetMessage,
  readInviteRoomFromUrl,
  VyapaarRoomClient,
} from '@/services/multiplayer';
import {
  setSoundMuted,
  sfxBuild,
  sfxBuy,
  sfxCard,
  sfxClick,
  sfxDiceRoll,
  sfxJail,
  sfxRent,
  sfxStepHop,
  sfxVictory,
} from '@/utils/sound';
import { AuthGate } from '@/components/AuthGate';
import { LobbyHub } from '@/components/LobbyHub';
import { BoardGrid, type RulesPanelTopic } from '@/components/BoardGrid';
import {
  AuctionModal,
  CardRevealModal,
  DebtModal,
  DeckRulesModal,
  IncomingTradeBanner,
  ProfileHistoryModal,
  PropertyDeedModal,
  TradeModal,
  VictoryModal,
} from '@/components/Modals';

const BOT_NAMES = ['Vikram', 'Meera', 'Rohan', 'Ananya', 'Kabir', 'Diya'];

type MatchMode = 'solo-bots' | 'local-pass' | 'online-p2p';
type GameSpeed = 'slow' | 'normal' | 'fast';

const SPEED_PRESETS: Record<GameSpeed, { diceMs: number; hopMs: number; botThinkMs: number; label: string }> = {
  slow: { diceMs: 1100, hopMs: 360, botThinkMs: 1700, label: 'Slow' },
  normal: { diceMs: 850, hopMs: 260, botThinkMs: 1200, label: 'Normal' },
  fast: { diceMs: 420, hopMs: 120, botThinkMs: 550, label: 'Fast' },
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export const App: React.FC = () => {
  const [user, setUser] = useState<UserAccount | null>(() => getActiveUser());
  const [pendingInviteRoom, setPendingInviteRoom] = useState<string | null>(() => readInviteRoomFromUrl());
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [matchMode, setMatchMode] = useState<MatchMode>('solo-bots');
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);

  const [muted, setMuted] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [gameSpeed, setGameSpeed] = useState<GameSpeed>('normal');
  const [displayDice, setDisplayDice] = useState<[number, number]>([1, 1]);
  const [visualPositions, setVisualPositions] = useState<Record<string, number>>({});
  const [hoppingPlayerId, setHoppingPlayerId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [selectedSpace, setSelectedSpace] = useState<BoardSpace | null>(null);
  const [dismissedCardAt, setDismissedCardAt] = useState<number>(0);
  const [tradeOpen, setTradeOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [rulesTopic, setRulesTopic] = useState<RulesPanelTopic | null>(null);
  const [sideTab, setSideTab] = useState<'log' | 'chat'>('log');
  const [chatDraft, setChatDraft] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const animatingRef = useRef(false);
  const mountedRef = useRef(true);
  const speedRef = useRef<GameSpeed>(gameSpeed);
  speedRef.current = gameSpeed;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Keep displayDice synced when idle & online guests update
  useEffect(() => {
    if (gameState && !animatingRef.current) {
      setDisplayDice(gameState.dice);
    }
  }, [gameState]);

  // Online Room Lobby state
  const roomClientRef = useRef<VyapaarRoomClient | null>(null);
  const gameStateRef = useRef<GameState | null>(null);
  gameStateRef.current = gameState;
  const savedMatchIdRef = useRef<string | null>(null);

  const [activeRoom, setActiveRoom] = useState<{
    roomCode: string;
    role: 'host' | 'guest';
    status: 'connecting' | 'connected' | 'error' | 'closed';
    statusDetail: string;
    players: LobbyPlayer[];
  } | null>(null);
  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
  };

  // Play crisp audio feedback whenever interesting state events happen
  const playFeedbackForTransition = useCallback((prev: GameState | null, next: GameState) => {
    if (!prev) return;
    if (next.phase === 'GAME_OVER' && prev.phase !== 'GAME_OVER') {
      sfxVictory();
      return;
    }
    if (next.lastCard && next.lastCard.drawnAt !== prev.lastCard?.drawnAt) {
      sfxCard();
    }
    const newestLog = next.logs[0];
    if (newestLog && newestLog.id !== prev.logs[0]?.id) {
      if (newestLog.kind === 'buy' || newestLog.kind === 'auction') sfxBuy();
      else if (newestLog.kind === 'rent' || newestLog.kind === 'tax') sfxRent();
      else if (newestLog.kind === 'build') sfxBuild();
      else if (newestLog.kind === 'jail') sfxJail();
      else if (newestLog.kind === 'roll') sfxDiceRoll();
    }
  }, []);

  // Host commits authoritative state & broadcasts to all connected peers
  const commitState = useCallback(
    (updater: (prev: GameState) => GameState) => {
      setGameState((prev) => {
        if (!prev) return prev;
        const next = updater(prev);
        if (next === prev) return prev;
        playFeedbackForTransition(prev, next);
        if (matchMode === 'online-p2p' && roomClientRef.current?.role === 'host') {
          roomClientRef.current.broadcast({ type: 'STATE_SYNC', state: next });
        }
        return next;
      });
    },
    [matchMode, playFeedbackForTransition],
  );

  // Unified action dispatcher (works locally OR sends to Host in online P2P rooms!)
  const applyClientAction = useCallback(
    (prev: GameState, action: ClientAction, actorId: string): GameState => {
      switch (action.kind) {
        case 'TURN_ORDER_ROLL':
          return performTurnOrderRollAll(prev);
        case 'ROLL':
          return performRollDice(prev);
        case 'PAY_JAIL':
          return performPayJailFine(prev);
        case 'USE_JAIL_CARD':
          return performUseJailFreeCard(prev);
        case 'BUY':
          return performBuyProperty(prev);
        case 'DECLINE':
          return performDeclineProperty(prev);
        case 'AUCTION_BID':
          return performAuctionBid(prev, actorId, action.amount);
        case 'AUCTION_PASS':
          return performAuctionPass(prev, actorId);
        case 'BUILD':
          return performBuildHouse(prev, actorId, action.spaceIndex);
        case 'SELL_BUILDING':
          return performSellBuilding(prev, actorId, action.spaceIndex);
        case 'MORTGAGE':
          return performMortgageProperty(prev, actorId, action.spaceIndex);
        case 'UNMORTGAGE':
          return performUnmortgageProperty(prev, actorId, action.spaceIndex);
        case 'SETTLE_DEBT':
          return performSettleDebt(prev);
        case 'BANKRUPT':
          return performDeclareBankruptcy(prev);
        case 'END_TURN':
          return performEndTurn(prev);
        case 'PROPOSE_TRADE':
          return performProposeTrade(prev, {
            fromPlayerId: actorId,
            toPlayerId: action.toPlayerId,
            offerCash: action.offerCash,
            offerProperties: action.offerProperties,
            offerJailCards: action.offerJailCards,
            requestCash: action.requestCash,
            requestProperties: action.requestProperties,
            requestJailCards: action.requestJailCards,
          });
        case 'RESPOND_TRADE':
          return performRespondTrade(prev, action.accept);
        case 'CANCEL_TRADE':
          return performCancelTrade(prev);
      }
    },
    [],
  );

  // Smooth animated dice roll + step-by-step token hopping controller (never gets stuck!)
  const runAnimatedRoll = useCallback(async () => {
    const st = gameStateRef.current;
    if (!st || st.phase !== 'ROLL' || animatingRef.current) return;
    const player = getCurrentPlayer(st);
    if (!player || player.bankrupt) return;

    const timing = SPEED_PRESETS[speedRef.current];
    animatingRef.current = true;
    setIsAnimating(true);

    try {
      const d1 = rollDie();
      const d2 = rollDie();
      const sum = d1 + d2;
      const isDoubles = d1 === d2;

      // 1. Tumbling dice animation cycling faces
      setRolling(true);
      setStatusBanner(`🎲 ${player.name} is rolling the dice...`);
      sfxDiceRoll();
      const cycleId = window.setInterval(() => {
        if (!mountedRef.current) return;
        setDisplayDice([rollDie(), rollDie()]);
      }, 75);
      await sleep(timing.diceMs);
      window.clearInterval(cycleId);
      if (!mountedRef.current) return;

      // 2. Lock on real rolled dice so user sees exact result clearly
      setRolling(false);
      setDisplayDice([d1, d2]);
      setStatusBanner(
        `${player.name} rolled ${d1} + ${d2} = ${sum}${isDoubles ? ' (Doubles!)' : ''}`,
      );
      await sleep(Math.max(380, timing.hopMs * 1.8));
      if (!mountedRef.current) return;

      // 3. Step-by-step token hop one square at a time (if moving out of jail or normally)
      const willMove = !player.inJail || isDoubles || player.jailTurns >= 2;
      const isSpeeding = isDoubles && player.consecutiveDoubles >= 2;

      if (willMove && !isSpeeding) {
        const startPos = player.position;
        setHoppingPlayerId(player.id);
        for (let step = 1; step <= sum; step += 1) {
          const nextTile = (startPos + step) % BOARD_SPACES.length;
          setVisualPositions((prev) => ({ ...prev, [player.id]: nextTile }));
          setStatusBanner(
            `${TOKEN_META[player.token].emoji} ${player.name} moving (${step}/${sum}) → ${BOARD_SPACES[nextTile].name}`,
          );
          sfxStepHop();
          await sleep(timing.hopMs);
          if (!mountedRef.current) return;
        }
        setHoppingPlayerId(null);
      } else if (isSpeeding) {
        setStatusBanner(`⚡ 3rd double! ${player.name} goes straight to JAIL!`);
        sfxJail();
        await sleep(650);
      } else {
        setStatusBanner(`⛓️ No doubles — ${player.name} stays in JAIL.`);
        await sleep(650);
      }

      if (!mountedRef.current) return;

      // 4. Commit authoritative roll result into real gameState
      commitState((prev) => performRollDice(prev, [d1, d2]));
      setVisualPositions({});
      const latestAfter = gameStateRef.current;
      const landed = latestAfter ? latestAfter.players[latestAfter.currentPlayerIndex] : player;
      setStatusBanner(
        `${player.name} landed on ${BOARD_SPACES[landed.position]?.name ?? 'tile'}`,
      );
      await sleep(Math.max(300, Math.round(timing.botThinkMs * 0.45)));
    } finally {
      setRolling(false);
      setHoppingPlayerId(null);
      setVisualPositions({});
      animatingRef.current = false;
      if (mountedRef.current) {
        setIsAnimating(false);
      }
    }
  }, [commitState]);

  const runAnimatedTurnOrderRoll = useCallback(async () => {
    const st = gameStateRef.current;
    if (!st || st.phase !== 'TURN_ORDER_ROLL' || animatingRef.current) return;
    const timing = SPEED_PRESETS[speedRef.current];
    animatingRef.current = true;
    setIsAnimating(true);

    try {
      setRolling(true);
      setStatusBanner('🎲 Rolling to decide who goes first...');
      sfxDiceRoll();
      const cycleId = window.setInterval(() => {
        if (!mountedRef.current) return;
        setDisplayDice([rollDie(), rollDie()]);
      }, 75);
      await sleep(timing.diceMs);
      window.clearInterval(cycleId);
      if (!mountedRef.current) return;

      setRolling(false);
      let winnerName = '';
      commitState((prev) => {
        const next = performTurnOrderRollAll(prev);
        winnerName = next.players[0]?.name ?? '';
        setDisplayDice(next.dice);
        return next;
      });
      setStatusBanner(`🎉 ${winnerName} goes first!`);
      await sleep(Math.max(600, timing.botThinkMs * 0.7));
    } finally {
      setRolling(false);
      animatingRef.current = false;
      if (mountedRef.current) {
        setIsAnimating(false);
      }
    }
  }, [commitState]);

  const dispatchAction = useCallback(
    (action: ClientAction, explicitActorId?: string) => {
      const st = gameStateRef.current;
      if (!st) return;
      const actorId = explicitActorId ?? myPlayerId ?? st.players[st.currentPlayerIndex]?.id;
      if (!actorId) return;

      // Online guest sends action to host
      if (matchMode === 'online-p2p' && roomClientRef.current?.role === 'guest') {
        if (action.kind === 'ROLL' || action.kind === 'TURN_ORDER_ROLL') {
          sfxDiceRoll();
          setRolling(true);
          window.setTimeout(() => setRolling(false), 600);
        } else {
          sfxClick();
        }
        roomClientRef.current.sendToHost({ type: 'ACTION', action, senderId: actorId });
        return;
      }

      if (action.kind === 'ROLL') {
        void runAnimatedRoll();
        return;
      }
      if (action.kind === 'TURN_ORDER_ROLL') {
        void runAnimatedTurnOrderRoll();
        return;
      }

      sfxClick();
      commitState((prev) => applyClientAction(prev, action, actorId));
    },
    [applyClientAction, commitState, matchMode, myPlayerId, runAnimatedRoll, runAnimatedTurnOrderRoll],
  );

  // Room message handler
  const handleNetMessage = useCallback(
    (msg: NetMessage, fromPeerId: string) => {
      const client = roomClientRef.current;
      if (!client) return;

      if (client.role === 'host') {
        if (msg.type === 'JOIN_REQUEST') {
          setActiveRoom((prev) => {
            if (!prev) return prev;
            if (prev.players.some((p) => p.id === msg.player.id)) return prev;
            if (prev.players.length >= 6) return prev;
            const nextPlayers = [...prev.players, { ...msg.player, peerId: fromPeerId }];
            client.broadcast({
              type: 'LOBBY_SYNC',
              players: nextPlayers,
              settings,
              roomCode: prev.roomCode,
            });
            return { ...prev, players: nextPlayers };
          });
        } else if (msg.type === 'ACTION') {
          commitState((prev) => applyClientAction(prev, msg.action, msg.senderId));
        } else if (msg.type === 'CHAT') {
          commitState((prev) =>
            performAddChat(prev, msg.senderId, msg.senderName, msg.senderColor, msg.text),
          );
        }
      } else {
        if (msg.type === 'LOBBY_SYNC') {
          setActiveRoom((prev) =>
            prev ? { ...prev, players: msg.players, roomCode: msg.roomCode } : prev,
          );
          setSettings(msg.settings);
        } else if (msg.type === 'GAME_START') {
          setGameState(msg.state);
          setMatchMode('online-p2p');
          sfxCard();
        } else if (msg.type === 'STATE_SYNC') {
          setGameState((prev) => {
            playFeedbackForTransition(prev, msg.state);
            return msg.state;
          });
        }
      }
    },
    [applyClientAction, commitState, playFeedbackForTransition, settings],
  );

  const leaveRoom = useCallback(() => {
    roomClientRef.current?.destroy();
    roomClientRef.current = null;
    setActiveRoom(null);
    clearInviteFromUrl();
  }, []);

  const openRoom = useCallback(
    (role: 'host' | 'guest', roomCode: string) => {
      if (!user) return;
      leaveRoom();
      const myLobbyId = role === 'host' ? `host-${user.id}` : `guest-${user.id}-${Math.random().toString(36).slice(2, 5)}`;
      setMyPlayerId(myLobbyId);

      const meLobby: LobbyPlayer = {
        id: myLobbyId,
        userId: user.id,
        name: user.username,
        token: user.preferredToken,
        avatarColor: user.avatarColor,
        isBot: false,
        isHost: role === 'host',
        peerId: '',
      };

      setActiveRoom({
        roomCode,
        role,
        status: 'connecting',
        statusDetail: role === 'host' ? 'Opening online room...' : `Connecting to ${roomCode}...`,
        players: [meLobby],
      });

      const client = new VyapaarRoomClient(role, roomCode, {
        onStatus: (status, detail) => {
          setActiveRoom((prev) =>
            prev ? { ...prev, status, statusDetail: detail ?? '' } : prev,
          );
          if (role === 'guest' && status === 'connected') {
            client.sendToHost({ type: 'JOIN_REQUEST', player: { ...meLobby, peerId: client.myPeerId } });
          }
        },
        onMessage: (msg, fromPeer) => handleNetMessage(msg, fromPeer),
        onPeerLeft: (peerId) => {
          setActiveRoom((prev) => {
            if (!prev) return prev;
            const next = prev.players.filter((p) => p.peerId !== peerId);
            client.broadcast({ type: 'LOBBY_SYNC', players: next, settings, roomCode: prev.roomCode });
            return { ...prev, players: next };
          });
        },
      });
      roomClientRef.current = client;
    },
    [handleNetMessage, leaveRoom, settings, user],
  );

  // Auto-join invite link once user signs in / registers!
  useEffect(() => {
    if (user && pendingInviteRoom && !activeRoom && !gameState) {
      const code = pendingInviteRoom;
      setPendingInviteRoom(null);
      openRoom('guest', code);
    }
  }, [activeRoom, gameState, openRoom, pendingInviteRoom, user]);

  // Clean up room on unmount
  useEffect(() => () => roomClientRef.current?.destroy(), []);

  // Smart AI Bot Stepper with readable pacing & animated dice + step-by-step hopping!
  useEffect(() => {
    if (!gameState || gameState.phase === 'GAME_OVER' || isAnimating) return;
    if (matchMode === 'online-p2p' && roomClientRef.current?.role === 'guest') return;

    const current = getCurrentPlayer(gameState);
    const auctionBot =
      gameState.phase === 'AUCTION' &&
      gameState.auction?.currentBidderId &&
      gameState.players.find((p) => p.id === gameState.auction!.currentBidderId)?.isBot;
    const tradeBot =
      gameState.activeTrade &&
      gameState.players.find((p) => p.id === gameState.activeTrade!.toPlayerId)?.isBot;

    const botShouldAct =
      Boolean(auctionBot) ||
      Boolean(tradeBot) ||
      (gameState.phase !== 'TURN_ORDER_ROLL' && gameState.phase !== 'AUCTION' && Boolean(current?.isBot));

    if (!botShouldAct) return;

    const timing = SPEED_PRESETS[gameSpeed];

    const timer = window.setTimeout(() => {
      if (animatingRef.current) return;
      const st = gameStateRef.current;
      if (!st || st.phase === 'GAME_OVER') return;
      const cur = getCurrentPlayer(st);

      // Bot rolls WITH full tumbling dice & step-by-step token hopping!
      if (st.phase === 'ROLL' && cur?.isBot && !auctionBot && !tradeBot) {
        if (cur.inJail && cur.jailFreeCards > 0) {
          commitState((prev) => executeBotStep(prev) ?? prev);
          return;
        }
        if (cur.inJail && cur.cash >= 3000 && cur.jailTurns >= 1) {
          commitState((prev) => executeBotStep(prev) ?? prev);
          return;
        }
        void runAnimatedRoll();
        return;
      }

      commitState((prev) => executeBotStep(prev) ?? prev);
    }, timing.botThinkMs);

    return () => window.clearTimeout(timer);
  }, [commitState, gameSpeed, gameState, isAnimating, matchMode, runAnimatedRoll]);

  // Auto-dismiss Chance / Community Chest card modal smoothly for AI bots (or after reading delay)
  useEffect(() => {
    if (!gameState?.lastCard || gameState.lastCard.drawnAt <= dismissedCardAt) return;
    const drawnAt = gameState.lastCard.drawnAt;
    const drawer = gameState.players.find((p) => p.name === gameState.lastCard?.playerName);
    if (!drawer?.isBot) return;
    const id = window.setTimeout(() => {
      setDismissedCardAt((prev) => Math.max(prev, drawnAt));
    }, 2400);
    return () => window.clearTimeout(id);
  }, [dismissedCardAt, gameState]);

  // Reset statusBanner cleanly when it becomes a human's turn to roll
  useEffect(() => {
    if (!gameState || isAnimating) return;
    const cur = getCurrentPlayer(gameState);
    if (gameState.phase === 'TURN_ORDER_ROLL') {
      setStatusBanner('Click below to decide turn order!');
    } else if (gameState.phase === 'ROLL') {
      setStatusBanner(
        cur.isBot
          ? `🤖 ${cur.name} is getting ready to roll...`
          : `✨ ${cur.name}'s turn — Roll the dice!`,
      );
    } else if (gameState.phase === 'ACTION' && gameState.pendingBuySpaceIndex !== null) {
      const sp = BOARD_SPACES[gameState.pendingBuySpaceIndex];
      setStatusBanner(
        cur.isBot
          ? `🤖 ${cur.name} is deciding whether to buy ${sp.name}...`
          : `Buy ${sp.name} or send it to Auction?`,
      );
    } else if (gameState.phase === 'END_TURN') {
      setStatusBanner(
        cur.isBot ? `🤖 ${cur.name} is finishing turn...` : `${cur.name}: Build, Trade or End Turn`,
      );
    }
  }, [gameState, isAnimating]);

  // Save Match History & Lifetime Stats automatically when match ends!
  useEffect(() => {
    if (!user || !gameState || gameState.phase !== 'GAME_OVER') return;
    if (savedMatchIdRef.current === gameState.id) return;
    savedMatchIdRef.current = gameState.id;

    const ranked = [...gameState.players]
      .map((p) => ({
        player: p,
        worth: calculateNetWorth(gameState, p.id),
        props: getPlayerOwnedIndices(gameState, p.id).length,
      }))
      .sort((a, b) => (a.player.bankrupt ? 1 : 0) - (b.player.bankrupt ? 1 : 0) || b.worth - a.worth);

    const meIdx = ranked.findIndex(
      (r) => r.player.id === myPlayerId || r.player.userId === user.id,
    );
    const me = meIdx >= 0 ? ranked[meIdx] : ranked[0];
    const placement = meIdx >= 0 ? meIdx + 1 : ranked.length;

    const updated = recordMatchResult(user.id, {
      id: gameState.id,
      playedAt: new Date().toISOString(),
      durationMinutes: Math.max(1, Math.round((Date.now() - gameState.startedAt) / 60000)),
      mode: matchMode,
      roomCode: gameState.roomCode,
      won: placement === 1,
      placement,
      myNetWorth: me?.worth ?? 0,
      myProperties: me?.props ?? 0,
      turns: gameState.turnNumber,
      players: ranked.map((r, i) => ({
        name: r.player.name,
        token: r.player.token,
        finalNetWorth: r.worth,
        cash: r.player.cash,
        propertiesCount: r.props,
        placement: i + 1,
        isBot: r.player.isBot,
        isMe: r.player.id === me?.player.id,
      })),
    });
    if (updated) setUser(updated);
  }, [gameState, matchMode, myPlayerId, user]);

  // Keyboard shortcuts during gameplay (`Space` = Roll, `B` = Buy, `E` = End Turn)
  useEffect(() => {
    if (!gameState) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') {
        return;
      }
      const cur = getCurrentPlayer(gameState);
      const isTurn = matchMode === 'local-pass' ? !cur.isBot : cur.id === myPlayerId;
      if (!isTurn) return;

      if (e.code === 'Space' && gameState.phase === 'ROLL') {
        e.preventDefault();
        dispatchAction({ kind: 'ROLL' });
      } else if (e.key.toLowerCase() === 'b' && gameState.phase === 'ACTION') {
        dispatchAction({ kind: 'BUY' });
      } else if (e.key.toLowerCase() === 'e' && gameState.phase === 'END_TURN') {
        dispatchAction({ kind: 'END_TURN' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatchAction, gameState, matchMode, myPlayerId]);

  const startSolo = (botCount: number, difficulty: 'chill' | 'shark') => {
    if (!user) return;
    const tokens = (Object.keys(TOKEN_META) as TokenId[]).filter((t) => t !== user.preferredToken);
    const players = [
      { id: `me-${user.id}`, userId: user.id, name: user.username, token: user.preferredToken, avatarColor: user.avatarColor },
      ...Array.from({ length: botCount }, (_, i) => ({
        id: `bot-${i}`,
        name: `${BOT_NAMES[i % BOT_NAMES.length]} (AI)`,
        token: tokens[i % tokens.length],
        avatarColor: PLAYER_PALETTE[(i + 1) % PLAYER_PALETTE.length],
        isBot: true,
        botDifficulty: difficulty,
      })),
    ];
    setMyPlayerId(`me-${user.id}`);
    setMatchMode('solo-bots');
    savedMatchIdRef.current = null;
    setGameState(createInitialGameState(players, settings));
  };

  const startLocalPass = (locals: { name: string; token: TokenId; avatarColor: string }[]) => {
    if (!user) return;
    const players = locals.map((l, i) => ({
      id: `local-${i}`,
      userId: i === 0 ? user.id : undefined,
      name: l.name,
      token: l.token,
      avatarColor: l.avatarColor,
    }));
    setMyPlayerId('local-0');
    setMatchMode('local-pass');
    savedMatchIdRef.current = null;
    setGameState(createInitialGameState(players, settings));
  };

  const addBotToRoom = () => {
    const room = activeRoomRef.current;
    if (!room || room.role !== 'host' || room.players.length >= 6) return;
    const usedTokens = new Set(room.players.map((p) => p.token));
    const availableToken = (Object.keys(TOKEN_META) as TokenId[]).find((t) => !usedTokens.has(t)) ?? 'lotus';
    const bot: LobbyPlayer = {
      id: `bot-${Date.now().toString(36)}`,
      name: `${BOT_NAMES[room.players.length % BOT_NAMES.length]} (AI)`,
      token: availableToken,
      avatarColor: PLAYER_PALETTE[room.players.length % PLAYER_PALETTE.length],
      isBot: true,
      isHost: false,
      peerId: 'local-bot',
    };
    const next = [...room.players, bot];
    setActiveRoom({ ...room, players: next });
    roomClientRef.current?.broadcast({ type: 'LOBBY_SYNC', players: next, settings, roomCode: room.roomCode });
  };

  const startOnlineMatch = () => {
    const room = activeRoomRef.current;
    if (!room || room.role !== 'host' || room.players.length < 2) return;
    const initial = createInitialGameState(
      room.players.map((p) => ({
        id: p.id,
        userId: p.userId,
        name: p.name,
        token: p.token,
        avatarColor: p.avatarColor,
        isBot: p.isBot,
        peerId: p.peerId,
      })),
      settings,
      room.roomCode,
    );
    setMatchMode('online-p2p');
    savedMatchIdRef.current = null;
    setGameState(initial);
    roomClientRef.current?.broadcast({ type: 'GAME_START', state: initial });
    sfxCard();
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !gameState || !chatDraft.trim()) return;
    const text = chatDraft.trim();
    setChatDraft('');
    if (matchMode === 'online-p2p' && roomClientRef.current?.role === 'guest') {
      roomClientRef.current.sendToHost({
        type: 'CHAT',
        senderId: myPlayerId ?? user.id,
        senderName: user.username,
        senderColor: user.avatarColor,
        text,
      });
    } else {
      commitState((prev) => performAddChat(prev, myPlayerId ?? user.id, user.username, user.avatarColor, text));
    }
  };

  // 1. First-time Registration / Sign-In Gate
  if (!user) {
    return (
      <AuthGate
        pendingInviteRoom={pendingInviteRoom}
        onAuthenticated={(account) => setUser(account)}
      />
    );
  }

  // 2. Lobby / Mode Selector / Online Room
  if (!gameState) {
    return (
      <>
        <LobbyHub
          user={user}
          settings={settings}
          onChangeSettings={setSettings}
          onStartSolo={startSolo}
          onStartLocalPass={startLocalPass}
          onCreateOnlineRoom={() => openRoom('host', generateRoomCode())}
          onJoinOnlineRoom={(code) => openRoom('guest', code)}
          activeRoom={activeRoom}
          onAddBotToRoom={addBotToRoom}
          onRemoveLobbyPlayer={(id) => {
            const room = activeRoomRef.current;
            if (!room) return;
            const next = room.players.filter((p) => p.id !== id);
            setActiveRoom({ ...room, players: next });
            roomClientRef.current?.broadcast({ type: 'LOBBY_SYNC', players: next, settings, roomCode: room.roomCode });
          }}
          onStartOnlineMatch={startOnlineMatch}
          onLeaveRoom={leaveRoom}
          onOpenHistory={() => setHistoryOpen(true)}
          onSignOut={() => {
            leaveRoom();
            setActiveUserId(null);
            setUser(null);
          }}
        />
        <ProfileHistoryModal
          open={historyOpen}
          user={user}
          onClose={() => setHistoryOpen(false)}
          onClearHistory={() => {
            const updated = clearDetailedHistory(user.id);
            if (updated) setUser(updated);
          }}
          onSignOut={() => {
            leaveRoom();
            setHistoryOpen(false);
            setActiveUserId(null);
            setUser(null);
          }}
        />
      </>
    );
  }

  // 3. FULL-SCREEN LIVE GAME ARENA
  const currentPlayer = getCurrentPlayer(gameState);
  const isMyTurn =
    matchMode === 'local-pass'
      ? !currentPlayer.isBot
      : currentPlayer.id === myPlayerId;
  const localCanControl = (pid: string) =>
    matchMode === 'local-pass' ? !gameState.players.find((p) => p.id === pid)?.isBot : pid === myPlayerId;

  const canRespondTrade = Boolean(
    gameState.activeTrade &&
      gameState.activeTrade.status === 'pending' &&
      localCanControl(gameState.activeTrade.toPlayerId),
  );

  const visibleCard =
    gameState.lastCard && gameState.lastCard.drawnAt > dismissedCardAt ? gameState.lastCard : null;

  return (
    <div className="bg-funky-dots flex min-h-dvh w-full flex-col lg:h-[100dvh] lg:overflow-hidden">
      {/* Ultra-slim Edge-to-Edge Top Arcade Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-black/35 bg-[#140d2b]/75 px-3 py-1.5 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setGameState(null);
              if (matchMode !== 'online-p2p') leaveRoom();
            }}
            className="pop-btn inline-flex items-center gap-1.5 bg-[#fff8ea] px-3 py-1 text-xs text-[#140d2b]"
          >
            <Home className="h-3.5 w-3.5" /> Lobby
          </button>
          {gameState.roomCode && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(buildInviteUrl(gameState.roomCode!));
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1800);
                } catch {
                  // ignore
                }
              }}
              className="pop-btn inline-flex items-center gap-1.5 bg-amber-300 px-3 py-1 font-mono-num text-xs text-[#140d2b]"
            >
              <Copy className="h-3.5 w-3.5" />
              {copiedCode ? 'Copied Invite!' : `Room ${gameState.roomCode}`}
            </button>
          )}
          <span className="hidden rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 sm:inline">
            Click any property card for full deed &amp; build/mortgage
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Simple AI & Animation Speed Selector */}
          <div className="pop-card-sm flex items-center bg-white/95 p-0.5 text-[10px] font-black text-[#140d2b]">
            {(['slow', 'normal', 'fast'] as GameSpeed[]).map((spd) => (
              <button
                key={spd}
                type="button"
                onClick={() => setGameSpeed(spd)}
                className={`rounded-md px-2 py-0.5 transition ${
                  gameSpeed === spd ? 'bg-amber-300 text-[#140d2b]' : 'opacity-60 hover:opacity-100'
                }`}
              >
                {SPEED_PRESETS[spd].label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setTradeOpen(true)}
            className="pop-btn inline-flex items-center gap-1 bg-sky-300 px-3 py-1 text-xs text-[#140d2b]"
          >
            <Handshake className="h-3.5 w-3.5" /> Trade
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="pop-btn inline-flex items-center gap-1 bg-emerald-300 px-3 py-1 text-xs text-[#140d2b]"
          >
            <History className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {user.matchesWon}W/{user.matchesPlayed}P
            </span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="pop-btn bg-[#fff8ea] p-1.5 text-[#140d2b]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* FULL-SCREEN ARENA: Massive Stretched Board (Left) + Slim Fixed Sidebar (Right) */}
      <div className="flex min-h-0 flex-1 flex-col gap-2.5 p-2 lg:flex-row">
        {/* Giant Full-Height 10×10 Perimeter Board */}
        <div className="min-h-0 flex-1">
          <BoardGrid
            state={gameState}
            myPlayerId={myPlayerId}
            isMyTurn={isMyTurn}
            rolling={rolling}
            isAnimating={isAnimating}
            displayDice={displayDice}
            visualPositions={visualPositions}
            hoppingPlayerId={hoppingPlayerId}
            statusBanner={statusBanner}
            onSelectSpace={setSelectedSpace}
            onOpenRulesTopic={setRulesTopic}
            onTurnOrderRoll={() => dispatchAction({ kind: 'TURN_ORDER_ROLL' })}
            onRoll={() => dispatchAction({ kind: 'ROLL' })}
            onBuy={() => dispatchAction({ kind: 'BUY' })}
            onDecline={() => dispatchAction({ kind: 'DECLINE' })}
            onPayJail={() => dispatchAction({ kind: 'PAY_JAIL' })}
            onUseJailCard={() => dispatchAction({ kind: 'USE_JAIL_CARD' })}
            onEndTurn={() => dispatchAction({ kind: 'END_TURN' })}
            onOpenTrade={() => setTradeOpen(true)}
          />
        </div>

        {/* Slim Right Command Panel */}
        <aside className="flex shrink-0 flex-col gap-2.5 lg:h-full lg:w-[268px] lg:min-h-0">
          {/* Players Leaderboard */}
          <div className="pop-card flex max-h-[52%] flex-col overflow-hidden bg-[#fff8ea] p-3 text-[#140d2b]">
            <h2 className="font-display mb-2 shrink-0 text-sm font-extrabold uppercase tracking-tight">
              Tycoons ({gameState.players.filter((p) => !p.bankrupt).length} Active)
            </h2>
            <div className="space-y-1.5 overflow-y-auto pr-0.5">
              {gameState.players.map((p) => {
                const isTurn = currentPlayer.id === p.id && gameState.phase !== 'GAME_OVER';
                const owned = getPlayerOwnedIndices(gameState, p.id);
                const worth = calculateNetWorth(gameState, p.id);
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border-2 p-2 transition ${
                      p.bankrupt
                        ? 'border-slate-300 bg-slate-200/70 opacity-55'
                        : isTurn
                          ? 'border-[#140d2b] bg-amber-200 shadow-[3px_3px_0_#140d2b]'
                          : 'border-[#140d2b]/30 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 border-[#140d2b] text-sm"
                          style={{ backgroundColor: p.avatarColor }}
                        >
                          {TOKEN_META[p.token].emoji}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-extrabold">
                            {p.name}
                            {p.inJail && <span className="ml-1 text-[9px] text-rose-700">⛓️</span>}
                            {p.jailFreeCards > 0 && <span className="ml-1 text-[9px]">🗝️</span>}
                          </p>
                          <p className="font-mono-num text-[9px] font-bold text-slate-600">
                            Net {formatINR(worth)} · {owned.length} deeds
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-num shrink-0 text-xs font-extrabold text-emerald-700">
                        {p.bankrupt ? 'OUT' : formatINR(p.cash)}
                      </span>
                    </div>

                    {owned.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {owned.map((idx) => {
                          const s = BOARD_SPACES[idx];
                          const pr = gameState.properties[idx];
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setSelectedSpace(s)}
                              style={{
                                backgroundColor: s.group ? COLOR_GROUP_HEX[s.group] : '#475569',
                              }}
                              className={`rounded border border-[#140d2b] px-1 py-0.5 text-[8.5px] font-black text-white hover:scale-105 ${
                                pr.mortgaged ? 'opacity-45 line-through' : ''
                              }`}
                              title="Inspect / Build / Mortgage"
                            >
                              {s.shortName}
                              {pr.hotel ? ' ★' : pr.houses > 0 ? ` ${pr.houses}H` : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Log & Chat Panel */}
          <div className="pop-card flex min-h-[220px] flex-1 flex-col overflow-hidden bg-[#fff8ea] text-[#140d2b]">
            <div className="grid grid-cols-2 border-b-[2.5px] border-[#140d2b] bg-amber-100">
              <button
                type="button"
                onClick={() => setSideTab('log')}
                className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-extrabold uppercase ${
                  sideTab === 'log' ? 'bg-amber-300' : 'opacity-65 hover:opacity-100'
                }`}
              >
                <ScrollText className="h-3.5 w-3.5" /> Game Log
              </button>
              <button
                type="button"
                onClick={() => setSideTab('chat')}
                className={`flex items-center justify-center gap-1.5 border-l-[2.5px] border-[#140d2b] py-2.5 text-xs font-extrabold uppercase ${
                  sideTab === 'chat' ? 'bg-sky-300' : 'opacity-65 hover:opacity-100'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" /> Chat ({gameState.chat.length})
              </button>
            </div>

            {sideTab === 'log' ? (
              <div className="flex-1 space-y-1.5 overflow-y-auto p-3 text-xs">
                {gameState.logs.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-xl border border-[#140d2b]/15 bg-white px-2.5 py-1.5 font-semibold leading-snug"
                  >
                    <span className="mr-1.5 font-mono-num text-[9px] font-black text-slate-400">
                      T{l.turn}
                    </span>
                    {l.text}
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-1.5 overflow-y-auto p-3 text-xs">
                  {gameState.chat.length === 0 ? (
                    <p className="py-8 text-center font-semibold text-slate-500">
                      Say hi to your friends! 👋
                    </p>
                  ) : (
                    gameState.chat.map((m) => (
                      <div key={m.id} className="rounded-xl border border-[#140d2b]/15 bg-white px-2.5 py-1.5">
                        <span className="font-extrabold" style={{ color: m.senderColor }}>
                          {m.senderName}:{' '}
                        </span>
                        <span className="font-medium">{m.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={sendChat} className="flex gap-1.5 border-t-[2.5px] border-[#140d2b] bg-white p-2">
                  <input
                    value={chatDraft}
                    onChange={(e) => setChatDraft(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 rounded-xl border-2 border-[#140d2b]/30 px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-[#140d2b]"
                  />
                  <button type="submit" className="pop-btn bg-sky-300 p-2 text-[#140d2b]">
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </>
            )}
          </div>
        </aside>
      </div>

      {/* MODALS */}
      <PropertyDeedModal
        space={selectedSpace}
        state={gameState}
        myPlayerId={matchMode === 'local-pass' ? currentPlayer.id : myPlayerId}
        isMyTurn={isMyTurn}
        onClose={() => setSelectedSpace(null)}
        onBuild={(idx) => dispatchAction({ kind: 'BUILD', spaceIndex: idx }, matchMode === 'local-pass' ? currentPlayer.id : myPlayerId ?? undefined)}
        onSell={(idx) => dispatchAction({ kind: 'SELL_BUILDING', spaceIndex: idx }, matchMode === 'local-pass' ? currentPlayer.id : myPlayerId ?? undefined)}
        onMortgage={(idx) => dispatchAction({ kind: 'MORTGAGE', spaceIndex: idx }, matchMode === 'local-pass' ? currentPlayer.id : myPlayerId ?? undefined)}
        onUnmortgage={(idx) => dispatchAction({ kind: 'UNMORTGAGE', spaceIndex: idx }, matchMode === 'local-pass' ? currentPlayer.id : myPlayerId ?? undefined)}
      />

      <CardRevealModal
        lastCard={visibleCard}
        onDismiss={() => setDismissedCardAt(gameState.lastCard?.drawnAt ?? Date.now())}
      />

      <DeckRulesModal
        topic={rulesTopic}
        onChangeTopic={setRulesTopic}
        onClose={() => setRulesTopic(null)}
      />

      <AuctionModal
        state={gameState}
        localControlPlayerId={localCanControl}
        onBid={(pid, amount) => dispatchAction({ kind: 'AUCTION_BID', amount }, pid)}
        onPass={(pid) => dispatchAction({ kind: 'AUCTION_PASS' }, pid)}
      />

      <DebtModal
        state={gameState}
        isMyTurn={isMyTurn}
        onSettle={() => dispatchAction({ kind: 'SETTLE_DEBT' })}
        onBankrupt={() => dispatchAction({ kind: 'BANKRUPT' })}
        onOpenDeed={(idx) => setSelectedSpace(BOARD_SPACES[idx])}
      />

      <TradeModal
        open={tradeOpen}
        state={gameState}
        fromPlayerId={matchMode === 'local-pass' ? currentPlayer.id : (myPlayerId ?? currentPlayer.id)}
        onClose={() => setTradeOpen(false)}
        onPropose={(payload) => dispatchAction({ kind: 'PROPOSE_TRADE', ...payload }, matchMode === 'local-pass' ? currentPlayer.id : myPlayerId ?? undefined)}
      />

      <IncomingTradeBanner
        state={gameState}
        canRespond={canRespondTrade}
        onRespond={(accept) => dispatchAction({ kind: 'RESPOND_TRADE', accept }, gameState.activeTrade?.toPlayerId)}
      />

      <VictoryModal
        state={gameState}
        onRematch={() => {
          savedMatchIdRef.current = null;
          setGameState(
            createInitialGameState(
              gameState.players.map((p) => ({
                id: p.id,
                userId: p.userId,
                name: p.name,
                token: p.token,
                avatarColor: p.avatarColor,
                isBot: p.isBot,
                botDifficulty: p.botDifficulty,
                peerId: p.peerId,
              })),
              settings,
              gameState.roomCode,
            ),
          );
        }}
        onReturnLobby={() => {
          setGameState(null);
          if (matchMode !== 'online-p2p') leaveRoom();
        }}
      />

      <ProfileHistoryModal
        open={historyOpen}
        user={user}
        onClose={() => setHistoryOpen(false)}
        onClearHistory={() => {
          const updated = clearDetailedHistory(user.id);
          if (updated) setUser(updated);
        }}
        onSignOut={() => {
          leaveRoom();
          setGameState(null);
          setHistoryOpen(false);
          setActiveUserId(null);
          setUser(null);
        }}
      />
    </div>
  );
};

export default App;
