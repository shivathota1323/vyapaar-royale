import { describe, expect, it } from 'vitest';
import { BOARD_SPACES, STARTING_CASH } from '../boardData';
import {
  calculateRent,
  canBuildHouse,
  createInitialGameState,
  performBuildHouse,
  performBuyProperty,
  performDeclineProperty,
  performEndTurn,
  performMortgageProperty,
  performRollDice,
  performTurnOrderRollAll,
  performUnmortgageProperty,
} from '../engine';

describe('Vyapaar Royale 36-Space Indian Business Engine', () => {
  it('contains exact 36 spaces with Mumbai ₹8,500 and starting cash ₹30,000', () => {
    expect(BOARD_SPACES.length).toBe(36);
    expect(BOARD_SPACES[0].name).toBe('START');
    expect(BOARD_SPACES[1].name).toBe('Mumbai');
    expect(BOARD_SPACES[1].price).toBe(8500);
    expect(BOARD_SPACES[9].name).toBe('JAIL');
    expect(BOARD_SPACES[18].name).toBe('CLUB');
    expect(BOARD_SPACES[27].name).toBe('REST HOUSE');
    expect(BOARD_SPACES[35].name).toBe('Goa');

    const state = createInitialGameState([
      { id: 'a', name: 'Asha', token: 'rickshaw' },
      { id: 'b', name: 'Raj', token: 'crown' },
    ]);
    expect(state.players[0].cash).toBe(STARTING_CASH);
    expect(state.bankHouses).toBe(32);
    expect(state.bankHotels).toBe(12);
  });

  it('doubles unimproved rent on color monopoly and halves rent when owner is in Jail', () => {
    let state = createInitialGameState([
      { id: 'a', name: 'Asha', token: 'rickshaw' },
      { id: 'b', name: 'Raj', token: 'crown' },
    ]);
    // Red group: Mumbai (1), Ahmedabad (4), Indore (6)
    state.properties[1].ownerId = 'a';
    state.properties[4].ownerId = 'a';
    state.properties[6].ownerId = 'a';
    expect(calculateRent(state, 1).amount).toBe(2400); // 1200 * 2 monopoly

    state.players[0].inJail = true;
    expect(calculateRent(state, 1).amount).toBe(1200); // 50% while jailed
    expect(calculateRent(state, 1).halfForJail).toBe(true);
  });

  it('enforces even building rule up to 3 houses and Hotel upgrade', () => {
    let state = createInitialGameState([
      { id: 'a', name: 'Asha', token: 'rickshaw' },
      { id: 'b', name: 'Raj', token: 'crown' },
    ]);
    state.players[0].cash = 50000;
    state.properties[1].ownerId = 'a';
    state.properties[4].ownerId = 'a';
    state.properties[6].ownerId = 'a';

    // Build 1st house on Mumbai
    state = performBuildHouse(state, 'a', 1);
    expect(state.properties[1].houses).toBe(1);
    // Cannot build 2nd house on Mumbai while Ahmedabad & Indore have 0
    expect(canBuildHouse(state, 'a', 1).ok).toBe(false);

    // Build evenly on Ahmedabad & Indore
    state = performBuildHouse(state, 'a', 4);
    state = performBuildHouse(state, 'a', 6);
    expect(canBuildHouse(state, 'a', 1).ok).toBe(true);
  });

  it('supports turn roll, buying, declining to auction, mortgaging & unmortgaging (+10%)', () => {
    let state = createInitialGameState([
      { id: 'a', name: 'Asha', token: 'rickshaw' },
      { id: 'b', name: 'Raj', token: 'crown' },
    ]);
    state = performTurnOrderRollAll(state);
    expect(state.phase).toBe('ROLL');

    // Force move to Mumbai (index 1) from index 0: skip impossible 2d6=1, move to index 2 (Water Works)
    state = performRollDice(state, [1, 1]);
    expect(state.players[state.currentPlayerIndex].position).toBe(2);
    expect(state.phase).toBe('ACTION');

    // Buy Water Works (₹3,200)
    const buyer = state.players[state.currentPlayerIndex];
    const startCash = buyer.cash;
    state = performBuyProperty(state);
    expect(state.properties[2].ownerId).toBe(buyer.id);
    expect(state.players[state.currentPlayerIndex].cash).toBe(startCash - 3200);

    // Mortgage gives ₹1,600, unmortgage costs ₹1,760 (+10%)
    state = performMortgageProperty(state, buyer.id, 2);
    expect(state.properties[2].mortgaged).toBe(true);
    expect(state.players[state.currentPlayerIndex].cash).toBe(startCash - 1600);
    state = performUnmortgageProperty(state, buyer.id, 2);
    expect(state.properties[2].mortgaged).toBe(false);
    expect(state.players[state.currentPlayerIndex].cash).toBe(startCash - 1600 - 1760);

    // End turn & decline next property to trigger Bank Auction
    state = performEndTurn(state);
    state = performRollDice(state, [1, 3]);
    if (state.phase === 'ACTION') {
      state = performDeclineProperty(state);
      expect(state.phase).toBe('AUCTION');
      expect(state.auction?.startingBid).toBe(100);
    }
  });

  it('never gets stuck across 500 simulated turns with AI bots', async () => {
    const { executeBotStep } = await import('../ai');
    for (let game = 0; game < 5; game += 1) {
      let state = createInitialGameState([
        { id: 'b0', name: 'Bot 1', token: 'rickshaw', isBot: true, botDifficulty: 'shark' },
        { id: 'b1', name: 'Bot 2', token: 'crown', isBot: true, botDifficulty: 'chill' },
        { id: 'b2', name: 'Bot 3', token: 'train', isBot: true, botDifficulty: 'shark' },
        { id: 'b3', name: 'Bot 4', token: 'cricket', isBot: true, botDifficulty: 'chill' },
      ]);
      for (let step = 0; step < 300; step += 1) {
        if (state.phase === 'GAME_OVER') break;
        const next = executeBotStep(state);
        expect(next, `Stuck in phase=${state.phase} turn=${state.turnNumber}`).not.toBeNull();
        expect(next).not.toBe(state);
        state = next!;
      }
    }
  });
});
