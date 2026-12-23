import type { GameCard } from './types';

export const CHANCE_CARDS: GameCard[] = [
  { id: 'ch-1', deck: 'chance', title: 'Advance to START', description: 'Collect ₹1,500 bonus immediately!', action: 'advance_to', targetIndex: 0, amount: 1500, emoji: '🚀' },
  { id: 'ch-2', deck: 'chance', title: 'Go Directly to JAIL', description: 'Do not pass START, do not collect ₹1,500.', action: 'go_to_jail', emoji: '🚓' },
  { id: 'ch-3', deck: 'chance', title: 'Get Out of Jail Free', description: 'Keep this card until used or traded.', action: 'jail_free', emoji: '🗝️' },
  { id: 'ch-4', deck: 'chance', title: 'Export Order Fulfilled', description: 'Global buyers loved it! Collect ₹1,500 from the Bank.', action: 'collect_bank', amount: 1500, emoji: '🚢' },
  { id: 'ch-5', deck: 'chance', title: 'Stock Market Dividend', description: 'Bull run payout! Collect ₹1,000 from the Bank.', action: 'collect_bank', amount: 1000, emoji: '📈' },
  { id: 'ch-6', deck: 'chance', title: 'Lottery Prize!', description: 'Jackpot hit! Collect ₹2,500 from the Bank.', action: 'collect_bank', amount: 2500, emoji: '🎰' },
  { id: 'ch-7', deck: 'chance', title: 'Advance to Mumbai', description: 'If you pass START, collect ₹1,500.', action: 'advance_to', targetIndex: 1, emoji: '🌆' },
  { id: 'ch-8', deck: 'chance', title: 'Advance to Railways', description: 'If unowned, you may buy it; if owned, pay DOUBLE rent!', action: 'advance_to', targetIndex: 3, doubleRentIfOwned: true, emoji: '🚂' },
  { id: 'ch-9', deck: 'chance', title: 'Detour Alert!', description: 'Go back 3 spaces immediately.', action: 'move_back', amount: 3, emoji: '↩️' },
  { id: 'ch-10', deck: 'chance', title: 'Traffic & Customs Fine', description: 'Pay ₹500 penalty to the Bank.', action: 'pay_bank', amount: 500, emoji: '🧾' },
  { id: 'ch-11', deck: 'chance', title: 'Property Renovation', description: 'Pay ₹250 per House and ₹500 per Hotel owned.', action: 'renovation', perHouse: 250, perHotel: 500, emoji: '🛠️' },
  { id: 'ch-12', deck: 'chance', title: 'Elected Business Chairperson', description: 'Host a celebration — pay ₹200 to every other player.', action: 'pay_each_player', amount: 200, emoji: '🥂' },
];

export const COMMUNITY_CHEST_CARDS: GameCard[] = [
  { id: 'cc-1', deck: 'chest', title: 'Bank Error in Your Favor', description: 'Happy surprise! Collect ₹2,000.', action: 'collect_bank', amount: 2000, emoji: '🏦' },
  { id: 'cc-2', deck: 'chest', title: 'Income Tax Refund', description: 'Overpaid last quarter — collect ₹500.', action: 'collect_bank', amount: 500, emoji: '💰' },
  { id: 'cc-3', deck: 'chest', title: 'Life Insurance Matures', description: 'Smart planning pays off! Collect ₹1,000.', action: 'collect_bank', amount: 1000, emoji: '📜' },
  { id: 'cc-4', deck: 'chest', title: 'Happy Birthday!', description: 'Collect ₹200 gift from every other player.', action: 'collect_each_player', amount: 200, emoji: '🎂' },
  { id: 'cc-5', deck: 'chest', title: '1st Prize in Trade Fair', description: 'Best stall award! Collect ₹1,000.', action: 'collect_bank', amount: 1000, emoji: '🏆' },
  { id: 'cc-6', deck: 'chest', title: 'Consultancy Fee Received', description: 'Expert advice paid well! Collect ₹500.', action: 'collect_bank', amount: 500, emoji: '💼' },
  { id: 'cc-7', deck: 'chest', title: 'Get Out of Jail Free', description: 'Keep this card until used or traded.', action: 'jail_free', emoji: '🗝️' },
  { id: 'cc-8', deck: 'chest', title: 'Go Directly to JAIL', description: 'Do not pass START, do not collect ₹1,500.', action: 'go_to_jail', emoji: '🚨' },
  { id: 'cc-9', deck: 'chest', title: 'Doctor & Hospital Bills', description: 'Checkup time — pay ₹1,000 to the Bank.', action: 'pay_bank', amount: 1000, emoji: '🏥' },
  { id: 'cc-10', deck: 'chest', title: 'School & College Fees', description: 'Pay ₹500 to the Bank.', action: 'pay_bank', amount: 500, emoji: '🎓' },
  { id: 'cc-11', deck: 'chest', title: 'Municipal Street Repair', description: 'Pay ₹200 per House and ₹500 per Hotel owned.', action: 'renovation', perHouse: 200, perHotel: 500, emoji: '🚧' },
  { id: 'cc-12', deck: 'chest', title: 'Charity Donation', description: 'Giving back — pay ₹500 to the Bank.', action: 'pay_bank', amount: 500, emoji: '🤝' },
];

export function shuffleCards(cards: GameCard[]): GameCard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
