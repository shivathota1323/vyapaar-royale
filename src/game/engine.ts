import {
  BANK_HOTEL_SUPPLY,
  BANK_HOUSE_SUPPLY,
  BOARD_SPACES,
  CLUB_FEE,
  GROUP_INDICES,
  isOwnableSpace,
  JAIL_FINE,
  JAIL_INDEX,
  PLAYER_PALETTE,
  REST_HOUSE_REWARD,
  START_PASS_BONUS,
  STARTING_CASH,
} from './boardData';
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS, shuffleCards } from './cards';
import type {
  ColorGroup,
  GameCard,
  GameSettings,
  GameState,
  LogEntry,
  PlayerState,
  PropertyState,
  TokenId,
  TradeOffer,
} from './types';

function makeId(prefix = 'id'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36).slice(-4)}`;
}

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function rollDie(): number {
  return 1 + Math.floor(Math.random() * 6);
}

export function addLog(
  state: GameState,
  text: string,
  kind: LogEntry['kind'],
  color?: string,
): void {
  state.logs.unshift({
    id: makeId('log'),
    turn: state.turnNumber,
    timestamp: Date.now(),
    text,
    kind,
    color,
  });
  if (state.logs.length > 140) {
    state.logs.length = 140;
  }
}

export const DEFAULT_SETTINGS: GameSettings = {
  requireOneLapToBuy: false,
  restHouseSkipsTurn: false,
  startingCash: STARTING_CASH,
  enableAuctions: true,
  fastAnimations: false,
};

export interface CreatePlayerInput {
  id?: string;
  userId?: string;
  name: string;
  token: TokenId;
  avatarColor?: string;
  isBot?: boolean;
  botDifficulty?: 'chill' | 'shark';
  peerId?: string;
}

export function createInitialGameState(
  inputs: CreatePlayerInput[],
  settings: Partial<GameSettings> = {},
  roomCode?: string,
): GameState {
  const mergedSettings: GameSettings = { ...DEFAULT_SETTINGS, ...settings };
  const properties: Record<number, PropertyState> = {};
  BOARD_SPACES.forEach((s) => {
    if (isOwnableSpace(s)) {
      properties[s.index] = { ownerId: null, houses: 0, hotel: false, mortgaged: false };
    }
  });

  const players: PlayerState[] = inputs.slice(0, 6).map((inp, idx) => ({
    id: inp.id ?? makeId('p'),
    userId: inp.userId,
    name: inp.name.trim() || `Player ${idx + 1}`,
    avatarColor: inp.avatarColor ?? PLAYER_PALETTE[idx % PLAYER_PALETTE.length],
    token: inp.token,
    cash: mergedSettings.startingCash,
    position: 0,
    lapsCompleted: 0,
    inJail: false,
    jailTurns: 0,
    jailFreeCards: 0,
    skipNextTurn: false,
    consecutiveDoubles: 0,
    bankrupt: false,
    isBot: Boolean(inp.isBot),
    botDifficulty: inp.botDifficulty ?? 'shark',
    connected: true,
    peerId: inp.peerId,
  }));

  const state: GameState = {
    id: makeId('match'),
    roomCode,
    startedAt: Date.now(),
    turnNumber: 1,
    players,
    currentPlayerIndex: 0,
    properties,
    bankHouses: BANK_HOUSE_SUPPLY,
    bankHotels: BANK_HOTEL_SUPPLY,
    dice: [1, 1],
    diceRollCount: 0,
    hasRolledThisTurn: false,
    bonusRollPending: false,
    phase: 'TURN_ORDER_ROLL',
    auction: null,
    activeTrade: null,
    pendingDebt: null,
    pendingBuySpaceIndex: null,
    chanceDeck: shuffleCards(CHANCE_CARDS),
    chanceDiscard: [],
    chestDeck: shuffleCards(COMMUNITY_CHEST_CARDS),
    chestDiscard: [],
    lastCard: null,
    turnOrderRolls: [],
    winnerId: null,
    settings: mergedSettings,
    logs: [],
    chat: [],
  };

  addLog(
    state,
    `Match started with ${players.length} players! Starting cash ₹${mergedSettings.startingCash.toLocaleString('en-IN')}. Roll to determine turn order!`,
    'system',
  );
  return state;
}

export function getActivePlayers(state: GameState): PlayerState[] {
  return state.players.filter((p) => !p.bankrupt);
}

export function getCurrentPlayer(state: GameState): PlayerState {
  return state.players[state.currentPlayerIndex];
}

export function getPlayerOwnedIndices(state: GameState, playerId: string): number[] {
  return Object.entries(state.properties)
    .filter(([, prop]) => prop.ownerId === playerId)
    .map(([idx]) => Number(idx));
}

export function countPlayerBuildings(state: GameState, playerId: string): { houses: number; hotels: number } {
  let houses = 0;
  let hotels = 0;
  Object.values(state.properties).forEach((prop) => {
    if (prop.ownerId === playerId) {
      houses += prop.houses;
      if (prop.hotel) hotels += 1;
    }
  });
  return { houses, hotels };
}

export function ownsFullGroup(state: GameState, playerId: string, group: ColorGroup): boolean {
  const groupIndices = GROUP_INDICES[group];
  if (!groupIndices || groupIndices.length === 0) return false;
  return groupIndices.every((idx) => state.properties[idx]?.ownerId === playerId);
}

export function groupHasMortgage(state: GameState, group: ColorGroup): boolean {
  return GROUP_INDICES[group].some((idx) => state.properties[idx]?.mortgaged);
}

export function calculateNetWorth(state: GameState, playerId: string): number {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return 0;
  let total = player.cash;
  Object.entries(state.properties).forEach(([idxStr, prop]) => {
    if (prop.ownerId !== playerId) return;
    const space = BOARD_SPACES[Number(idxStr)];
    const price = space.price ?? 0;
    total += prop.mortgaged ? Math.round(price * 0.5) : price;
    if (space.houseCost) {
      total += prop.houses * Math.round(space.houseCost * 0.5);
      if (prop.hotel) total += 4 * Math.round(space.houseCost * 0.5);
    }
  });
  return total;
}

export function calculateRent(
  state: GameState,
  spaceIndex: number,
  options?: { doubleRent?: boolean },
): { amount: number; halfForJail: boolean; reason: string } {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  if (!prop || !prop.ownerId || prop.mortgaged) {
    return { amount: 0, halfForJail: false, reason: 'No rent (mortgaged/unowned)' };
  }
  const owner = state.players.find((p) => p.id === prop.ownerId);
  if (!owner || owner.bankrupt) {
    return { amount: 0, halfForJail: false, reason: 'Owner bankrupt' };
  }

  let rent = space.baseRent ?? 0;
  let reason = `Base rent`;

  if (space.type === 'utility') {
    const utilOwned = GROUP_INDICES.Utility.filter((i) => state.properties[i]?.ownerId === owner.id).length;
    if (space.index === 2) rent = utilOwned >= 2 ? 1000 : 500;
    else rent = utilOwned >= 2 ? 900 : 400;
    reason = utilOwned >= 2 ? 'Both utilities owned' : 'Single utility';
  } else if (space.type === 'transport') {
    const tOwned = GROUP_INDICES.Transport.filter((i) => state.properties[i]?.ownerId === owner.id).length;
    if (space.index === 3) rent = tOwned >= 2 ? 2500 : 1500;
    else if (space.index === 13) rent = tOwned >= 2 ? 1200 : 600;
    else if (space.index === 24) rent = tOwned >= 2 ? 3000 : 1800;
    else rent = tOwned >= 2 ? 1400 : 700;
    reason = tOwned >= 2 ? `${tOwned} transport owned` : 'Single transport';
  } else if (space.type === 'city' && space.group) {
    if (prop.hotel) {
      rent = space.rentHotel ?? rent;
      reason = 'Hotel rent';
    } else if (prop.houses === 3) {
      rent = space.rent3H ?? rent;
      reason = '3 Houses rent';
    } else if (prop.houses === 2) {
      rent = space.rent2H ?? rent;
      reason = '2 Houses rent';
    } else if (prop.houses === 1) {
      rent = space.rent1H ?? rent;
      reason = '1 House rent';
    } else if (ownsFullGroup(state, owner.id, space.group)) {
      rent = rent * 2;
      reason = `${space.group} monopoly (2×)`;
    }
  }

  if (options?.doubleRent) {
    rent *= 2;
    reason += ' · Double card bonus';
  }

  // Indian Business rule: jailed owner collects 50% rent
  const halfForJail = owner.inJail;
  if (halfForJail) {
    rent = Math.floor(rent * 0.5);
    reason += ' · 50% (owner in Jail)';
  }

  return { amount: rent, halfForJail, reason };
}

export function canBuildHouse(state: GameState, playerId: string, spaceIndex: number): { ok: boolean; reason?: string } {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.bankrupt) return { ok: false, reason: 'Player inactive' };
  if (space.type !== 'city' || !space.group || !space.houseCost) return { ok: false, reason: 'Not buildable' };
  if (!prop || prop.ownerId !== playerId) return { ok: false, reason: 'Not owned by you' };
  if (prop.hotel) return { ok: false, reason: 'Already has a Hotel' };
  if (!ownsFullGroup(state, playerId, space.group)) return { ok: false, reason: `Own all ${space.group} cities first` };
  if (groupHasMortgage(state, space.group)) return { ok: false, reason: `Unmortgage all ${space.group} cities first` };
  if (player.cash < space.houseCost) return { ok: false, reason: `Need ₹${space.houseCost.toLocaleString('en-IN')}` };

  const groupProps = GROUP_INDICES[space.group].map((i) => state.properties[i]);
  if (prop.houses < 3) {
    if (state.bankHouses <= 0) return { ok: false, reason: 'Bank out of houses' };
    const minHouses = Math.min(...groupProps.map((gp) => (gp.hotel ? 4 : gp.houses)));
    if (prop.houses > minHouses) return { ok: false, reason: 'Build evenly across the color group' };
    return { ok: true };
  }

  // Upgrading 3 houses -> 1 Hotel
  if (state.bankHotels <= 0) return { ok: false, reason: 'Bank out of hotels' };
  const allAtLeast3 = groupProps.every((gp) => gp.hotel || gp.houses >= 3);
  if (!allAtLeast3) return { ok: false, reason: 'All cities in group need 3 houses before a Hotel' };
  return { ok: true };
}

export function canSellBuilding(state: GameState, playerId: string, spaceIndex: number): boolean {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  if (!space.group || !prop || prop.ownerId !== playerId) return false;
  if (!prop.hotel && prop.houses === 0) return false;
  const groupProps = GROUP_INDICES[space.group].map((i) => state.properties[i]);
  const level = prop.hotel ? 4 : prop.houses;
  const maxLevel = Math.max(...groupProps.map((gp) => (gp.hotel ? 4 : gp.houses)));
  return level >= maxLevel;
}

export function canMortgage(state: GameState, playerId: string, spaceIndex: number): boolean {
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  if (!prop || prop.ownerId !== playerId || prop.mortgaged) return false;
  if (prop.houses > 0 || prop.hotel) return false;
  if (space.type === 'city' && space.group) {
    const anyBuildingsInGroup = GROUP_INDICES[space.group].some((i) => {
      const gp = state.properties[i];
      return gp && (gp.houses > 0 || gp.hotel);
    });
    if (anyBuildingsInGroup) return false;
  }
  return true;
}

function checkWinner(state: GameState): boolean {
  const active = getActivePlayers(state);
  if (active.length <= 1) {
    state.winnerId = active[0]?.id ?? null;
    state.phase = 'GAME_OVER';
    if (active[0]) {
      addLog(state, `🏆 ${active[0].name} wins Vyapaar Royale as the last tycoon standing!`, 'win', active[0].avatarColor);
    }
    return true;
  }
  return false;
}

function drawCard(state: GameState, deckType: 'chance' | 'chest'): GameCard {
  const deck = deckType === 'chance' ? state.chanceDeck : state.chestDeck;
  const discard = deckType === 'chance' ? state.chanceDiscard : state.chestDiscard;
  if (deck.length === 0) {
    const reshuffled = shuffleCards(discard);
    if (deckType === 'chance') {
      state.chanceDeck = reshuffled;
      state.chanceDiscard = [];
    } else {
      state.chestDeck = reshuffled;
      state.chestDiscard = [];
    }
  }
  const activeDeck = deckType === 'chance' ? state.chanceDeck : state.chestDeck;
  const card = activeDeck.pop()!;
  if (card.action !== 'jail_free') {
    (deckType === 'chance' ? state.chanceDiscard : state.chestDiscard).push(card);
  }
  return card;
}

function chargePlayer(
  state: GameState,
  player: PlayerState,
  amount: number,
  creditorId: string | 'BANK' | 'ALL_OTHERS',
  reason: string,
  perPlayerAmount?: number,
): boolean {
  if (amount <= 0) return true;
  if (player.cash >= amount) {
    player.cash -= amount;
    if (creditorId === 'ALL_OTHERS' && perPlayerAmount) {
      getActivePlayers(state)
        .filter((p) => p.id !== player.id)
        .forEach((other) => {
          other.cash += perPlayerAmount;
        });
    } else if (creditorId !== 'BANK' && creditorId !== 'ALL_OTHERS') {
      const creditor = state.players.find((p) => p.id === creditorId);
      if (creditor && !creditor.bankrupt) creditor.cash += amount;
    }
    return true;
  }

  // Player cannot cover immediately — enter DEBT phase so they can sell buildings/mortgage or declare bankruptcy
  state.pendingDebt = { creditorId, amount, reason, perPlayerAmount };
  state.phase = 'DEBT';
  addLog(state, `${player.name} owes ₹${amount.toLocaleString('en-IN')} (${reason}) — raise funds or declare bankruptcy!`, 'tax', player.avatarColor);
  return false;
}

function sendToJail(state: GameState, player: PlayerState, reason: string): void {
  player.position = JAIL_INDEX;
  player.inJail = true;
  player.jailTurns = 0;
  player.consecutiveDoubles = 0;
  state.bonusRollPending = false;
  state.phase = 'END_TURN';
  addLog(state, `🚓 ${player.name} was sent to JAIL (${reason})!`, 'jail', player.avatarColor);
}

function finishLandingPhase(state: GameState): void {
  if (state.phase === 'DEBT' || state.phase === 'AUCTION' || state.phase === 'ACTION' || state.phase === 'GAME_OVER') {
    return;
  }
  const current = getCurrentPlayer(state);
  if (state.bonusRollPending && !current.inJail && !current.bankrupt) {
    state.phase = 'ROLL';
    state.hasRolledThisTurn = false;
    addLog(state, `🎲 Doubles bonus! ${current.name} rolls again!`, 'roll', current.avatarColor);
  } else {
    state.phase = 'END_TURN';
  }
}

function resolveSpaceLanding(
  state: GameState,
  player: PlayerState,
  opts?: { doubleRentIfOwned?: boolean; fromCard?: boolean },
): void {
  const space = BOARD_SPACES[player.position];

  if (space.index === 0) {
    if (!opts?.fromCard) {
      addLog(state, `${player.name} landed on START!`, 'system', player.avatarColor);
    }
    finishLandingPhase(state);
    return;
  }

  if (space.index === JAIL_INDEX) {
    sendToJail(state, player, 'Landed directly on JAIL');
    return;
  }

  if (space.index === 18) {
    // CLUB: pay ₹100 to every other active player
    const others = getActivePlayers(state).filter((p) => p.id !== player.id);
    const total = others.length * CLUB_FEE;
    addLog(state, `🪩 ${player.name} visited CLUB — pays ₹${CLUB_FEE} to each of ${others.length} players (₹${total}).`, 'tax', player.avatarColor);
    chargePlayer(state, player, total, 'ALL_OTHERS', 'CLUB fee', CLUB_FEE);
    finishLandingPhase(state);
    return;
  }

  if (space.index === 27) {
    // REST HOUSE: collect ₹100 from every other active player
    const others = getActivePlayers(state).filter((p) => p.id !== player.id);
    let collected = 0;
    others.forEach((o) => {
      const paid = Math.min(o.cash, REST_HOUSE_REWARD);
      o.cash -= paid;
      collected += paid;
    });
    player.cash += collected;
    if (state.settings.restHouseSkipsTurn) {
      player.skipNextTurn = true;
    }
    addLog(
      state,
      `🏖️ ${player.name} relaxed at REST HOUSE — collected ₹${collected}${state.settings.restHouseSkipsTurn ? ' (skips next turn)' : ''}!`,
      'system',
      player.avatarColor,
    );
    finishLandingPhase(state);
    return;
  }

  if (space.type === 'tax') {
    if (space.index === 5) {
      const propCount = getPlayerOwnedIndices(state, player.id).length;
      const tax = Math.min(500, propCount * 50);
      addLog(state, `🧾 ${player.name} hit Income Tax: ₹${tax} (${propCount} properties × ₹50, max ₹500).`, 'tax', player.avatarColor);
      chargePlayer(state, player, tax, 'BANK', 'Income Tax');
    } else {
      const { houses, hotels } = countPlayerBuildings(state, player.id);
      const tax = Math.min(500, houses * 50 + hotels * 100);
      addLog(state, `💎 ${player.name} hit Wealth Tax: ₹${tax} (${houses}H×50 + ${hotels}HT×100, max ₹500).`, 'tax', player.avatarColor);
      chargePlayer(state, player, tax, 'BANK', 'Wealth Tax');
    }
    finishLandingPhase(state);
    return;
  }

  if (space.type === 'chance' || space.type === 'chest') {
    const card = drawCard(state, space.type);
    state.lastCard = { card, playerName: player.name, playerColor: player.avatarColor, drawnAt: Date.now() };
    addLog(state, `${card.emoji} ${player.name} drew ${space.type === 'chance' ? 'CHANCE' : 'COMMUNITY CHEST'}: "${card.title}" — ${card.description}`, 'card', player.avatarColor);
    applyCardEffect(state, player, card);
    return;
  }

  if (isOwnableSpace(space)) {
    const prop = state.properties[space.index];
    if (!prop.ownerId) {
      const mustLap = state.settings.requireOneLapToBuy && player.lapsCompleted < 1;
      if (mustLap) {
        addLog(state, `${player.name} landed on ${space.name}, but must finish 1 lap past START before buying.`, 'system', player.avatarColor);
        finishLandingPhase(state);
        return;
      }
      state.pendingBuySpaceIndex = space.index;
      state.phase = 'ACTION';
      return;
    }
    if (prop.ownerId === player.id) {
      addLog(state, `${player.name} visited their own property ${space.name}.`, 'system', player.avatarColor);
      finishLandingPhase(state);
      return;
    }
    const rentInfo = calculateRent(state, space.index, { doubleRent: opts?.doubleRentIfOwned });
    if (rentInfo.amount === 0) {
      addLog(state, `${player.name} landed on ${space.name} — no rent due (${rentInfo.reason}).`, 'rent', player.avatarColor);
      finishLandingPhase(state);
      return;
    }
    const owner = state.players.find((p) => p.id === prop.ownerId)!;
    addLog(
      state,
      `💸 ${player.name} pays ₹${rentInfo.amount.toLocaleString('en-IN')} rent to ${owner.name} for ${space.name} (${rentInfo.reason}).`,
      'rent',
      player.avatarColor,
    );
    chargePlayer(state, player, rentInfo.amount, owner.id, `Rent for ${space.name}`);
    finishLandingPhase(state);
    return;
  }

  finishLandingPhase(state);
}

function applyCardEffect(state: GameState, player: PlayerState, card: GameCard): void {
  switch (card.action) {
    case 'advance_to': {
      const target = card.targetIndex ?? 0;
      const oldPos = player.position;
      if (target < oldPos || target === 0) {
        player.cash += START_PASS_BONUS;
        player.lapsCompleted += 1;
        addLog(state, `${player.name} passed/reached START — collected ₹${START_PASS_BONUS.toLocaleString('en-IN')}!`, 'system', player.avatarColor);
      }
      player.position = target;
      resolveSpaceLanding(state, player, { doubleRentIfOwned: card.doubleRentIfOwned, fromCard: true });
      break;
    }
    case 'go_to_jail':
      sendToJail(state, player, card.title);
      break;
    case 'jail_free':
      player.jailFreeCards += 1;
      finishLandingPhase(state);
      break;
    case 'collect_bank':
      player.cash += card.amount ?? 0;
      finishLandingPhase(state);
      break;
    case 'pay_bank':
      chargePlayer(state, player, card.amount ?? 0, 'BANK', card.title);
      finishLandingPhase(state);
      break;
    case 'move_back': {
      const steps = card.amount ?? 3;
      player.position = (player.position - steps + BOARD_SPACES.length) % BOARD_SPACES.length;
      addLog(state, `${player.name} moved back ${steps} spaces to ${BOARD_SPACES[player.position].name}.`, 'card', player.avatarColor);
      resolveSpaceLanding(state, player, { fromCard: true });
      break;
    }
    case 'renovation': {
      const { houses, hotels } = countPlayerBuildings(state, player.id);
      const owed = houses * (card.perHouse ?? 0) + hotels * (card.perHotel ?? 0);
      addLog(state, `${player.name} pays ₹${owed.toLocaleString('en-IN')} for repairs (${houses}H, ${hotels}HT).`, 'tax', player.avatarColor);
      chargePlayer(state, player, owed, 'BANK', card.title);
      finishLandingPhase(state);
      break;
    }
    case 'pay_each_player': {
      const amt = card.amount ?? 200;
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      chargePlayer(state, player, amt * others.length, 'ALL_OTHERS', card.title, amt);
      finishLandingPhase(state);
      break;
    }
    case 'collect_each_player': {
      const amt = card.amount ?? 200;
      const others = getActivePlayers(state).filter((p) => p.id !== player.id);
      let gained = 0;
      others.forEach((other) => {
        const paid = Math.min(other.cash, amt);
        other.cash -= paid;
        gained += paid;
      });
      player.cash += gained;
      addLog(state, `${player.name} collected ₹${gained.toLocaleString('en-IN')} from friends!`, 'card', player.avatarColor);
      finishLandingPhase(state);
      break;
    }
  }
}

// =====================================================================
// PUBLIC REDUCERS (pure — always return a fresh cloned state)
// =====================================================================

export function performTurnOrderRollAll(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  if (state.phase !== 'TURN_ORDER_ROLL') return state;

  const rolls = state.players.map((p) => {
    const d1 = rollDie();
    const d2 = rollDie();
    return { playerId: p.id, d1, d2, total: d1 + d2 };
  });
  state.turnOrderRolls = rolls;
  const maxTotal = Math.max(...rolls.map((r) => r.total));
  const winnerRoll = rolls.find((r) => r.total === maxTotal)!;
  const winnerIdx = state.players.findIndex((p) => p.id === winnerRoll.playerId);

  // Rotate player array clockwise starting from the highest roller
  state.players = [...state.players.slice(winnerIdx), ...state.players.slice(0, winnerIdx)];
  state.currentPlayerIndex = 0;
  state.dice = [winnerRoll.d1, winnerRoll.d2];
  state.phase = 'ROLL';
  state.hasRolledThisTurn = false;
  addLog(
    state,
    `🎲 Turn order decided! ${state.players[0].name} rolled highest (${winnerRoll.total}) and goes first!`,
    'roll',
    state.players[0].avatarColor,
  );
  return state;
}

export function performRollDice(stateRaw: GameState, forcedDice?: [number, number]): GameState {
  const state = cloneState(stateRaw);
  if (state.phase !== 'ROLL') return state;

  const player = getCurrentPlayer(state);
  if (player.bankrupt) return state;

  const d1 = forcedDice ? forcedDice[0] : rollDie();
  const d2 = forcedDice ? forcedDice[1] : rollDie();
  const sum = d1 + d2;
  const isDoubles = d1 === d2;

  state.dice = [d1, d2];
  state.diceRollCount += 1;
  state.hasRolledThisTurn = true;
  state.bonusRollPending = isDoubles;

  // Handle rolling while in JAIL
  if (player.inJail) {
    if (isDoubles) {
      player.inJail = false;
      player.jailTurns = 0;
      player.consecutiveDoubles = 0;
      state.bonusRollPending = false;
      addLog(state, `🎉 ${player.name} rolled doubles (${d1}+${d2}) and broke out of JAIL!`, 'jail', player.avatarColor);
    } else {
      player.jailTurns += 1;
      if (player.jailTurns >= 3) {
        addLog(state, `⛓️ ${player.name}'s 3rd turn in Jail — paying ₹${JAIL_FINE} fine and moving ${sum}.`, 'jail', player.avatarColor);
        player.inJail = false;
        player.jailTurns = 0;
        const paid = chargePlayer(state, player, JAIL_FINE, 'BANK', 'Jail fine (3rd turn)');
        if (!paid) {
          // Move waits until debt cleared? Simplify: move immediately so state stays crisp
          player.position = (player.position + sum) % BOARD_SPACES.length;
          return state;
        }
      } else {
        state.bonusRollPending = false;
        state.phase = 'END_TURN';
        addLog(state, `⛓️ ${player.name} rolled ${d1}+${d2} (no doubles) — stays in Jail (${player.jailTurns}/3).`, 'jail', player.avatarColor);
        return state;
      }
    }
  }

  // Speeding penalty: 3 consecutive doubles
  if (isDoubles) {
    player.consecutiveDoubles += 1;
    if (player.consecutiveDoubles >= 3) {
      addLog(state, `⚡ ${player.name} rolled 3 consecutive doubles! Speeding penalty!`, 'jail', player.avatarColor);
      sendToJail(state, player, '3 consecutive doubles');
      return state;
    }
  } else {
    player.consecutiveDoubles = 0;
  }

  const oldPos = player.position;
  const newPos = (oldPos + sum) % BOARD_SPACES.length;
  player.position = newPos;

  if (newPos < oldPos) {
    player.cash += START_PASS_BONUS;
    player.lapsCompleted += 1;
    addLog(state, `✨ ${player.name} passed START — collected ₹${START_PASS_BONUS.toLocaleString('en-IN')}!`, 'system', player.avatarColor);
  }

  addLog(
    state,
    `🎲 ${player.name} rolled ${d1} + ${d2} = ${sum}${isDoubles ? ' (DOUBLES!)' : ''} → ${BOARD_SPACES[newPos].name}`,
    'roll',
    player.avatarColor,
  );

  resolveSpaceLanding(state, player);
  return state;
}

export function performPayJailFine(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  const player = getCurrentPlayer(state);
  if (state.phase !== 'ROLL' || !player.inJail) return state;
  if (player.cash < JAIL_FINE) return state;
  player.cash -= JAIL_FINE;
  player.inJail = false;
  player.jailTurns = 0;
  addLog(state, `🔓 ${player.name} paid ₹${JAIL_FINE} fine to leave JAIL! Ready to roll.`, 'jail', player.avatarColor);
  return state;
}

export function performUseJailFreeCard(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  const player = getCurrentPlayer(state);
  if (state.phase !== 'ROLL' || !player.inJail || player.jailFreeCards <= 0) return state;
  player.jailFreeCards -= 1;
  player.inJail = false;
  player.jailTurns = 0;
  addLog(state, `🗝️ ${player.name} used a Get Out of Jail Free card! Ready to roll.`, 'jail', player.avatarColor);
  return state;
}

export function performBuyProperty(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  if (state.phase !== 'ACTION' || state.pendingBuySpaceIndex === null) return state;
  const player = getCurrentPlayer(state);
  const spaceIdx = state.pendingBuySpaceIndex;
  const space = BOARD_SPACES[spaceIdx];
  const prop = state.properties[spaceIdx];
  if (!prop || prop.ownerId || !space.price) return state;
  if (player.cash < space.price) return state;

  player.cash -= space.price;
  prop.ownerId = player.id;
  state.pendingBuySpaceIndex = null;
  state.phase = 'ROLL'; // reset out of ACTION so finishLandingPhase advances cleanly!
  addLog(state, `🏠 ${player.name} bought ${space.name} for ₹${space.price.toLocaleString('en-IN')}!`, 'buy', player.avatarColor);
  finishLandingPhase(state);
  return state;
}

export function performDeclineProperty(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  if (state.phase !== 'ACTION' || state.pendingBuySpaceIndex === null) return state;
  const player = getCurrentPlayer(state);
  const spaceIdx = state.pendingBuySpaceIndex;
  const space = BOARD_SPACES[spaceIdx];
  state.pendingBuySpaceIndex = null;

  if (!state.settings.enableAuctions) {
    state.phase = 'ROLL'; // reset out of ACTION so finishLandingPhase advances cleanly!
    addLog(state, `${player.name} passed on buying ${space.name}.`, 'system', player.avatarColor);
    finishLandingPhase(state);
    return state;
  }

  const eligible = getActivePlayers(state).map((p) => p.id);
  state.auction = {
    spaceIndex: spaceIdx,
    startingBid: 100,
    currentBid: 0,
    highestBidderId: null,
    eligiblePlayerIds: eligible,
    passedPlayerIds: [],
    currentBidderId: eligible[0] ?? null,
    round: 1,
  };
  state.phase = 'AUCTION';
  addLog(state, `🔨 ${player.name} declined ${space.name} — Bank Auction opened starting at ₹100!`, 'auction', player.avatarColor);
  return state;
}

function advanceAuctionBidder(state: GameState): void {
  const auction = state.auction;
  if (!auction) return;
  const remaining = auction.eligiblePlayerIds.filter((id) => !auction.passedPlayerIds.includes(id));

  // If 1 remaining and someone already bid -> SOLD!
  if (remaining.length === 1 && auction.highestBidderId === remaining[0]) {
    const winner = state.players.find((p) => p.id === auction.highestBidderId)!;
    const space = BOARD_SPACES[auction.spaceIndex];
    winner.cash -= auction.currentBid;
    state.properties[auction.spaceIndex].ownerId = winner.id;
    addLog(state, `🎉 SOLD! ${winner.name} won ${space.name} at auction for ₹${auction.currentBid.toLocaleString('en-IN')}!`, 'auction', winner.avatarColor);
    state.auction = null;
    state.phase = 'ROLL'; // temp before finishLandingPhase resets cleanly
    finishLandingPhase(state);
    return;
  }

  // Everyone passed with no bid
  if (remaining.length === 0) {
    const space = BOARD_SPACES[auction.spaceIndex];
    addLog(state, `Auction ended with no bids — ${space.name} stays with the Bank.`, 'auction');
    state.auction = null;
    state.phase = 'ROLL';
    finishLandingPhase(state);
    return;
  }

  const currentPos = auction.currentBidderId ? auction.eligiblePlayerIds.indexOf(auction.currentBidderId) : -1;
  for (let offset = 1; offset <= auction.eligiblePlayerIds.length; offset += 1) {
    const nextId = auction.eligiblePlayerIds[(currentPos + offset) % auction.eligiblePlayerIds.length];
    if (!auction.passedPlayerIds.includes(nextId)) {
      auction.currentBidderId = nextId;
      auction.round += 1;
      break;
    }
  }
}

export function performAuctionBid(stateRaw: GameState, playerId: string, bidAmount: number): GameState {
  const state = cloneState(stateRaw);
  const auction = state.auction;
  if (state.phase !== 'AUCTION' || !auction) return state;
  if (auction.currentBidderId !== playerId) return state;
  const bidder = state.players.find((p) => p.id === playerId);
  if (!bidder || bidder.bankrupt) return state;
  const minBid = auction.currentBid === 0 ? auction.startingBid : auction.currentBid + 100;
  if (bidAmount < minBid || bidAmount > bidder.cash) return state;

  auction.currentBid = bidAmount;
  auction.highestBidderId = bidder.id;
  addLog(state, `🔨 ${bidder.name} bid ₹${bidAmount.toLocaleString('en-IN')} on ${BOARD_SPACES[auction.spaceIndex].name}.`, 'auction', bidder.avatarColor);
  advanceAuctionBidder(state);
  return state;
}

export function performAuctionPass(stateRaw: GameState, playerId: string): GameState {
  const state = cloneState(stateRaw);
  const auction = state.auction;
  if (state.phase !== 'AUCTION' || !auction) return state;
  if (auction.currentBidderId !== playerId) return state;
  if (!auction.passedPlayerIds.includes(playerId)) {
    auction.passedPlayerIds.push(playerId);
  }
  const bidder = state.players.find((p) => p.id === playerId);
  if (bidder) {
    addLog(state, `${bidder.name} passed on the auction.`, 'auction', bidder.avatarColor);
  }
  advanceAuctionBidder(state);
  return state;
}

export function performBuildHouse(stateRaw: GameState, playerId: string, spaceIndex: number): GameState {
  const state = cloneState(stateRaw);
  const check = canBuildHouse(state, playerId, spaceIndex);
  if (!check.ok) return state;

  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const player = state.players.find((p) => p.id === playerId)!;
  player.cash -= space.houseCost!;

  if (prop.houses < 3) {
    prop.houses += 1;
    state.bankHouses -= 1;
    addLog(state, `🏡 ${player.name} built house #${prop.houses} on ${space.name} (-₹${space.houseCost!.toLocaleString('en-IN')}).`, 'build', player.avatarColor);
  } else {
    prop.houses = 0;
    prop.hotel = true;
    state.bankHouses += 3;
    state.bankHotels -= 1;
    addLog(state, `🏨 ${player.name} upgraded ${space.name} to a HOTEL (-₹${space.houseCost!.toLocaleString('en-IN')})!`, 'build', player.avatarColor);
  }
  return state;
}

export function performSellBuilding(stateRaw: GameState, playerId: string, spaceIndex: number): GameState {
  const state = cloneState(stateRaw);
  if (!canSellBuilding(state, playerId, spaceIndex)) return state;
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const player = state.players.find((p) => p.id === playerId)!;
  const refund = Math.round((space.houseCost ?? 0) * 0.5);

  if (prop.hotel) {
    prop.hotel = false;
    prop.houses = Math.min(3, state.bankHouses);
    state.bankHouses = Math.max(0, state.bankHouses - prop.houses);
    state.bankHotels += 1;
    player.cash += refund;
    addLog(state, `Sold Hotel on ${space.name} for ₹${refund.toLocaleString('en-IN')}.`, 'build', player.avatarColor);
  } else if (prop.houses > 0) {
    prop.houses -= 1;
    state.bankHouses += 1;
    player.cash += refund;
    addLog(state, `Sold 1 House on ${space.name} for ₹${refund.toLocaleString('en-IN')}.`, 'build', player.avatarColor);
  }
  return state;
}

export function performMortgageProperty(stateRaw: GameState, playerId: string, spaceIndex: number): GameState {
  const state = cloneState(stateRaw);
  if (!canMortgage(state, playerId, spaceIndex)) return state;
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const player = state.players.find((p) => p.id === playerId)!;
  const val = space.mortgageValue ?? Math.round((space.price ?? 0) * 0.5);
  prop.mortgaged = true;
  player.cash += val;
  addLog(state, `🏦 ${player.name} mortgaged ${space.name} for ₹${val.toLocaleString('en-IN')}.`, 'system', player.avatarColor);
  return state;
}

export function performUnmortgageProperty(stateRaw: GameState, playerId: string, spaceIndex: number): GameState {
  const state = cloneState(stateRaw);
  const space = BOARD_SPACES[spaceIndex];
  const prop = state.properties[spaceIndex];
  const player = state.players.find((p) => p.id === playerId);
  if (!player || !prop || prop.ownerId !== playerId || !prop.mortgaged) return state;
  const baseVal = space.mortgageValue ?? Math.round((space.price ?? 0) * 0.5);
  const payoff = Math.round(baseVal * 1.1);
  if (player.cash < payoff) return state;
  player.cash -= payoff;
  prop.mortgaged = false;
  addLog(state, `✅ ${player.name} unmortgaged ${space.name} (paid ₹${payoff.toLocaleString('en-IN')} incl. 10% interest).`, 'buy', player.avatarColor);
  return state;
}

export function performSettleDebt(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  const debt = state.pendingDebt;
  if (state.phase !== 'DEBT' || !debt) return state;
  const player = getCurrentPlayer(state);
  if (player.cash < debt.amount) return state;

  player.cash -= debt.amount;
  if (debt.creditorId === 'ALL_OTHERS' && debt.perPlayerAmount) {
    getActivePlayers(state)
      .filter((p) => p.id !== player.id)
      .forEach((other) => {
        other.cash += debt.perPlayerAmount!;
      });
  } else if (debt.creditorId !== 'BANK' && debt.creditorId !== 'ALL_OTHERS') {
    const creditor = state.players.find((p) => p.id === debt.creditorId);
    if (creditor && !creditor.bankrupt) creditor.cash += debt.amount;
  }
  state.pendingDebt = null;
  state.phase = 'ROLL';
  addLog(state, `✅ ${player.name} settled debt of ₹${debt.amount.toLocaleString('en-IN')} (${debt.reason})!`, 'system', player.avatarColor);
  finishLandingPhase(state);
  return state;
}

export function performDeclareBankruptcy(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  const player = getCurrentPlayer(state);
  const debt = state.pendingDebt;
  player.bankrupt = true;
  state.bonusRollPending = false;
  state.pendingDebt = null;

  const creditor =
    debt && debt.creditorId !== 'BANK' && debt.creditorId !== 'ALL_OTHERS'
      ? state.players.find((p) => p.id === debt.creditorId && !p.bankrupt)
      : null;

  Object.values(state.properties).forEach((prop) => {
    if (prop.ownerId === player.id) {
      if (prop.hotel) state.bankHotels += 1;
      state.bankHouses += prop.houses;
      prop.houses = 0;
      prop.hotel = false;
      if (creditor) {
        prop.ownerId = creditor.id;
      } else {
        prop.ownerId = null;
        prop.mortgaged = false;
      }
    }
  });

  if (creditor) {
    creditor.cash += Math.max(0, player.cash);
    creditor.jailFreeCards += player.jailFreeCards;
    addLog(state, `💥 ${player.name} went BANKRUPT! Assets transferred to ${creditor.name}.`, 'bankrupt', player.avatarColor);
  } else {
    addLog(state, `💥 ${player.name} went BANKRUPT! Properties returned to the Bank.`, 'bankrupt', player.avatarColor);
  }
  player.cash = 0;
  player.jailFreeCards = 0;

  checkWinner(state);
  if (state.phase !== 'GAME_OVER') {
    state.phase = 'END_TURN';
    return performEndTurn(state);
  }
  return state;
}

export function performProposeTrade(
  stateRaw: GameState,
  offer: Omit<TradeOffer, 'id' | 'status'>,
): GameState {
  const state = cloneState(stateRaw);
  const from = state.players.find((p) => p.id === offer.fromPlayerId);
  const to = state.players.find((p) => p.id === offer.toPlayerId);
  if (!from || !to || from.bankrupt || to.bankrupt) return state;
  if (offer.offerCash < 0 || offer.requestCash < 0) return state;
  if (offer.offerCash > from.cash || offer.requestCash > to.cash) return state;

  state.activeTrade = {
    ...offer,
    id: makeId('trade'),
    status: 'pending',
  };
  addLog(state, `🤝 ${from.name} sent a trade offer to ${to.name}.`, 'trade', from.avatarColor);
  return state;
}

export function performRespondTrade(stateRaw: GameState, accept: boolean): GameState {
  const state = cloneState(stateRaw);
  const trade = state.activeTrade;
  if (!trade || trade.status !== 'pending') return state;

  const from = state.players.find((p) => p.id === trade.fromPlayerId);
  const to = state.players.find((p) => p.id === trade.toPlayerId);
  if (!from || !to) {
    state.activeTrade = null;
    return state;
  }

  if (!accept) {
    addLog(state, `❌ ${to.name} declined ${from.name}'s trade offer.`, 'trade', to.avatarColor);
    state.activeTrade = null;
    return state;
  }

  if (from.cash < trade.offerCash || to.cash < trade.requestCash) {
    state.activeTrade = null;
    return state;
  }

  from.cash = from.cash - trade.offerCash + trade.requestCash;
  to.cash = to.cash + trade.offerCash - trade.requestCash;
  from.jailFreeCards = Math.max(0, from.jailFreeCards - trade.offerJailCards) + trade.requestJailCards;
  to.jailFreeCards = Math.max(0, to.jailFreeCards - trade.requestJailCards) + trade.offerJailCards;

  trade.offerProperties.forEach((idx) => {
    if (state.properties[idx]?.ownerId === from.id) state.properties[idx].ownerId = to.id;
  });
  trade.requestProperties.forEach((idx) => {
    if (state.properties[idx]?.ownerId === to.id) state.properties[idx].ownerId = from.id;
  });

  addLog(state, `✅ Trade completed between ${from.name} and ${to.name}!`, 'trade', to.avatarColor);
  state.activeTrade = null;
  return state;
}

export function performCancelTrade(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  state.activeTrade = null;
  return state;
}

export function performEndTurn(stateRaw: GameState): GameState {
  const state = cloneState(stateRaw);
  if (state.phase === 'GAME_OVER') return state;
  if (checkWinner(state)) return state;

  const total = state.players.length;
  for (let i = 1; i <= total; i += 1) {
    const nextIdx = (state.currentPlayerIndex + i) % total;
    const candidate = state.players[nextIdx];
    if (candidate.bankrupt) continue;
    if (candidate.skipNextTurn) {
      candidate.skipNextTurn = false;
      addLog(state, `😴 ${candidate.name} is resting at Rest House — skips this turn.`, 'system', candidate.avatarColor);
      continue;
    }
    state.currentPlayerIndex = nextIdx;
    state.turnNumber += 1;
    state.hasRolledThisTurn = false;
    state.bonusRollPending = false;
    state.pendingBuySpaceIndex = null;
    state.phase = 'ROLL';
    break;
  }
  return state;
}

export function performAddChat(
  stateRaw: GameState,
  senderId: string,
  senderName: string,
  senderColor: string,
  text: string,
): GameState {
  const trimmed = text.trim();
  if (!trimmed) return stateRaw;
  const state = cloneState(stateRaw);
  state.chat.push({
    id: makeId('msg'),
    senderId,
    senderName,
    senderColor,
    text: trimmed.slice(0, 240),
    timestamp: Date.now(),
  });
  if (state.chat.length > 80) {
    state.chat = state.chat.slice(-80);
  }
  return state;
}

export function getMaxPossibleCash(state: GameState, playerId: string): number {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return 0;
  let total = player.cash;
  Object.entries(state.properties).forEach(([idxStr, prop]) => {
    if (prop.ownerId !== playerId) return;
    const space = BOARD_SPACES[Number(idxStr)];
    if (!prop.mortgaged) {
      total += space.mortgageValue ?? Math.round((space.price ?? 0) * 0.5);
    }
    if (space.houseCost) {
      total += prop.houses * Math.round(space.houseCost * 0.5);
      if (prop.hotel) total += 4 * Math.round(space.houseCost * 0.5);
    }
  });
  return total;
}
