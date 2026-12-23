import { BOARD_SPACES, JAIL_FINE } from './boardData';
import {
  canBuildHouse,
  canMortgage,
  canSellBuilding,
  getCurrentPlayer,
  getPlayerOwnedIndices,
  ownsFullGroup,
  performAuctionBid,
  performAuctionPass,
  performBuildHouse,
  performBuyProperty,
  performDeclineProperty,
  performDeclareBankruptcy,
  performEndTurn,
  performMortgageProperty,
  performPayJailFine,
  performRespondTrade,
  performRollDice,
  performSellBuilding,
  performSettleDebt,
  performTurnOrderRollAll,
  performUseJailFreeCard,
} from './engine';
import type { GameState } from './types';

/**
 * Executes a single smart AI bot step so the UI can animate each action smoothly.
 */
export function executeBotStep(state: GameState): GameState | null {
  if (state.phase === 'GAME_OVER') return null;

  if (state.phase === 'TURN_ORDER_ROLL') {
    return performTurnOrderRollAll(state);
  }

  // Handle pending trade addressed to a bot
  if (state.activeTrade && state.activeTrade.status === 'pending') {
    const target = state.players.find((p) => p.id === state.activeTrade!.toPlayerId);
    if (target?.isBot) {
      const valueIn =
        state.activeTrade.offerCash +
        state.activeTrade.offerJailCards * 400 +
        state.activeTrade.offerProperties.reduce((s, i) => s + (BOARD_SPACES[i].price ?? 0), 0);
      const valueOut =
        state.activeTrade.requestCash +
        state.activeTrade.requestJailCards * 400 +
        state.activeTrade.requestProperties.reduce((s, i) => s + (BOARD_SPACES[i].price ?? 0), 0);
      return performRespondTrade(state, valueIn >= valueOut * 1.15);
    }
  }

  // Handle auction turn for a bot
  if (state.phase === 'AUCTION' && state.auction?.currentBidderId) {
    const bidder = state.players.find((p) => p.id === state.auction!.currentBidderId);
    if (bidder?.isBot) {
      const space = BOARD_SPACES[state.auction.spaceIndex];
      const basePrice = space.price ?? 2000;
      const maxWilling = Math.min(
        bidder.cash - 500,
        Math.round(basePrice * (bidder.botDifficulty === 'shark' ? 1.05 : 0.78)),
      );
      const nextBid = state.auction.currentBid === 0 ? state.auction.startingBid : state.auction.currentBid + 100;
      if (nextBid <= maxWilling && bidder.cash >= nextBid) {
        return performAuctionBid(state, bidder.id, nextBid);
      }
      return performAuctionPass(state, bidder.id);
    }
    return null;
  }

  const current = getCurrentPlayer(state);
  if (!current || !current.isBot || current.bankrupt) return null;

  if (state.phase === 'ROLL') {
    if (current.inJail) {
      if (current.jailFreeCards > 0) return performUseJailFreeCard(state);
      if (current.cash >= JAIL_FINE + 2500 && current.jailTurns >= 1) return performPayJailFine(state);
    }
    return performRollDice(state);
  }

  if (state.phase === 'ACTION' && state.pendingBuySpaceIndex !== null) {
    const space = BOARD_SPACES[state.pendingBuySpaceIndex];
    const price = space.price ?? 0;
    const reserve = current.botDifficulty === 'shark' ? 1200 : 2500;
    const completesGroup =
      space.group &&
      BOARD_SPACES.filter((s) => s.group === space.group && s.index !== space.index).every(
        (s) => state.properties[s.index]?.ownerId === current.id,
      );

    if (current.cash >= price && (current.cash - price >= reserve || completesGroup)) {
      return performBuyProperty(state);
    }
    return performDeclineProperty(state);
  }

  if (state.phase === 'DEBT' && state.pendingDebt) {
    if (current.cash >= state.pendingDebt.amount) {
      return performSettleDebt(state);
    }
    // Try selling a building first
    const owned = getPlayerOwnedIndices(state, current.id);
    const sellable = owned.find((idx) => canSellBuilding(state, current.id, idx));
    if (sellable !== undefined) return performSellBuilding(state, current.id, sellable);

    // Then mortgage unimproved properties
    const mortgageable = owned.find((idx) => canMortgage(state, current.id, idx));
    if (mortgageable !== undefined) return performMortgageProperty(state, current.id, mortgageable);

    return performDeclareBankruptcy(state);
  }

  if (state.phase === 'END_TURN') {
    // Opportunistically build houses if bot holds a full group and has healthy cash
    const owned = getPlayerOwnedIndices(state, current.id);
    for (const idx of owned) {
      const space = BOARD_SPACES[idx];
      if (
        space.group &&
        ownsFullGroup(state, current.id, space.group) &&
        canBuildHouse(state, current.id, idx).ok &&
        current.cash - (space.houseCost ?? 0) >= 2200
      ) {
        return performBuildHouse(state, current.id, idx);
      }
    }
    return performEndTurn(state);
  }

  return null;
}
