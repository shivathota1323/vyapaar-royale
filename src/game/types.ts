export type SpaceType = 'corner' | 'city' | 'utility' | 'transport' | 'tax' | 'chance' | 'chest';

export type ColorGroup =
  | 'Red'
  | 'Blue'
  | 'Pink'
  | 'Yellow'
  | 'Green'
  | 'Orange'
  | 'Purple'
  | 'Utility'
  | 'Transport';

export interface BoardSpace {
  index: number;
  name: string;
  shortName: string;
  type: SpaceType;
  group?: ColorGroup;
  price?: number;
  baseRent?: number;
  rent1H?: number;
  rent2H?: number;
  rent3H?: number;
  rentHotel?: number;
  houseCost?: number;
  mortgageValue?: number;
  description?: string;
}

export interface PropertyState {
  ownerId: string | null;
  houses: number; // 0..3
  hotel: boolean; // true means 1 hotel (houses reset to 0)
  mortgaged: boolean;
}

export type CardDeckType = 'chance' | 'chest';

export type CardActionType =
  | 'advance_to'
  | 'go_to_jail'
  | 'jail_free'
  | 'collect_bank'
  | 'pay_bank'
  | 'move_back'
  | 'renovation'
  | 'pay_each_player'
  | 'collect_each_player';

export interface GameCard {
  id: string;
  deck: CardDeckType;
  title: string;
  description: string;
  action: CardActionType;
  amount?: number;
  targetIndex?: number;
  perHouse?: number;
  perHotel?: number;
  doubleRentIfOwned?: boolean;
  emoji: string;
}

export type TokenId = 'rickshaw' | 'crown' | 'train' | 'cricket' | 'hat' | 'lotus';

export interface PlayerState {
  id: string;
  userId?: string;
  name: string;
  avatarColor: string;
  token: TokenId;
  cash: number;
  position: number;
  lapsCompleted: number;
  inJail: boolean;
  jailTurns: number;
  jailFreeCards: number;
  skipNextTurn: boolean;
  consecutiveDoubles: number;
  bankrupt: boolean;
  isBot: boolean;
  botDifficulty?: 'chill' | 'shark';
  connected: boolean;
  peerId?: string;
}

export interface AuctionState {
  spaceIndex: number;
  startingBid: number;
  currentBid: number;
  highestBidderId: string | null;
  eligiblePlayerIds: string[];
  passedPlayerIds: string[];
  currentBidderId: string | null;
  round: number;
}

export interface TradeOffer {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  offerCash: number;
  offerProperties: number[];
  offerJailCards: number;
  requestCash: number;
  requestProperties: number[];
  requestJailCards: number;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
}

export interface PendingDebt {
  creditorId: string | 'BANK' | 'ALL_OTHERS';
  amount: number;
  reason: string;
  perPlayerAmount?: number;
}

export type GamePhase =
  | 'TURN_ORDER_ROLL'
  | 'ROLL'
  | 'ACTION'
  | 'AUCTION'
  | 'DEBT'
  | 'END_TURN'
  | 'GAME_OVER';

export interface LogEntry {
  id: string;
  turn: number;
  timestamp: number;
  text: string;
  kind: 'roll' | 'buy' | 'rent' | 'card' | 'jail' | 'build' | 'trade' | 'tax' | 'auction' | 'bankrupt' | 'system' | 'win';
  color?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderColor: string;
  text: string;
  timestamp: number;
}

export interface GameSettings {
  requireOneLapToBuy: boolean;
  restHouseSkipsTurn: boolean;
  startingCash: number;
  enableAuctions: boolean;
  fastAnimations: boolean;
}

export interface LastCardDrawn {
  card: GameCard;
  playerName: string;
  playerColor: string;
  drawnAt: number;
}

export interface TurnOrderRoll {
  playerId: string;
  d1: number;
  d2: number;
  total: number;
}

export interface GameState {
  id: string;
  roomCode?: string;
  startedAt: number;
  turnNumber: number;
  players: PlayerState[];
  currentPlayerIndex: number;
  properties: Record<number, PropertyState>;
  bankHouses: number;
  bankHotels: number;
  dice: [number, number];
  diceRollCount: number;
  hasRolledThisTurn: boolean;
  bonusRollPending: boolean;
  phase: GamePhase;
  auction: AuctionState | null;
  activeTrade: TradeOffer | null;
  pendingDebt: PendingDebt | null;
  pendingBuySpaceIndex: number | null;
  chanceDeck: GameCard[];
  chanceDiscard: GameCard[];
  chestDeck: GameCard[];
  chestDiscard: GameCard[];
  lastCard: LastCardDrawn | null;
  turnOrderRolls: TurnOrderRoll[];
  winnerId: string | null;
  settings: GameSettings;
  logs: LogEntry[];
  chat: ChatMessage[];
}

export interface MatchHistoryRecord {
  id: string;
  playedAt: string;
  durationMinutes: number;
  mode: 'solo-bots' | 'local-pass' | 'online-p2p';
  roomCode?: string;
  players: {
    name: string;
    token: TokenId;
    finalNetWorth: number;
    cash: number;
    propertiesCount: number;
    placement: number;
    isBot: boolean;
    isMe: boolean;
  }[];
  won: boolean;
  placement: number;
  myNetWorth: number;
  myProperties: number;
  turns: number;
}

export interface UserAccount {
  id: string;
  username: string;
  email?: string;
  pinHash: string;
  avatarColor: string;
  preferredToken: TokenId;
  createdAt: string;
  matchesPlayed: number;
  matchesWon: number;
  totalEarnings: number;
  bestNetWorth: number;
  currentStreak: number;
  bestStreak: number;
  history: MatchHistoryRecord[]; // capped at 50 detailed entries while counters never reset
}
