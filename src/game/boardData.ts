import type { BoardSpace, ColorGroup, TokenId } from './types';

export const COLOR_GROUP_HEX: Record<ColorGroup, string> = {
  Red: '#EF4444',
  Blue: '#2563EB',
  Pink: '#EC4899',
  Yellow: '#EAB308',
  Green: '#10B981',
  Orange: '#F97316',
  Purple: '#8B5CF6',
  Utility: '#06B6D4',
  Transport: '#334155',
};

export const COLOR_GROUP_BG_SOFT: Record<ColorGroup, string> = {
  Red: '#FEE2E2',
  Blue: '#DBEAFE',
  Pink: '#FCE7F3',
  Yellow: '#FEF9C3',
  Green: '#D1FAE5',
  Orange: '#FFEDD5',
  Purple: '#EDE9FE',
  Utility: '#CFFAFE',
  Transport: '#E2E8F0',
};

export const TOKEN_META: Record<TokenId, { label: string; emoji: string; accent: string }> = {
  rickshaw: { label: 'Auto Rickshaw', emoji: '🛺', accent: '#FACC15' },
  crown: { label: 'Royal Crown', emoji: '👑', accent: '#F97316' },
  train: { label: 'Bullet Train', emoji: '🚄', accent: '#38BDF8' },
  cricket: { label: 'Cricket Hero', emoji: '🏏', accent: '#22C55E' },
  hat: { label: 'Tycoon Hat', emoji: '🎩', accent: '#A855F7' },
  lotus: { label: 'Lotus Gem', emoji: '💎', accent: '#EC4899' },
};

export const PLAYER_PALETTE = [
  '#FF4D6D',
  '#3A86FF',
  '#FFBE0B',
  '#06D6A0',
  '#9B5DE5',
  '#FF7B00',
];

export const STARTING_CASH = 30000;
export const START_PASS_BONUS = 1500;
export const JAIL_INDEX = 9;
export const CLUB_INDEX = 18;
export const REST_HOUSE_INDEX = 27;
export const JAIL_FINE = 500;
export const CLUB_FEE = 100;
export const REST_HOUSE_REWARD = 100;
export const BANK_HOUSE_SUPPLY = 32;
export const BANK_HOTEL_SUPPLY = 12;

export const CASH_DENOMINATIONS = [
  { value: 10000, count: 2, label: '₹10K', color: '#7C3AED' },
  { value: 5000, count: 1, label: '₹5K', color: '#DB2777' },
  { value: 1000, count: 4, label: '₹1K', color: '#0284C7' },
  { value: 500, count: 1, label: '₹500', color: '#059669' },
  { value: 100, count: 5, label: '₹100', color: '#D97706' },
];

/**
 * Exact standardized 36-space Indian Business Board Layout (indices 0..35, 9 spaces per side).
 */
export const BOARD_SPACES: BoardSpace[] = [
  { index: 0, name: 'START', shortName: 'START', type: 'corner', description: 'Collect ₹1,500 on pass or land.' },
  { index: 1, name: 'Mumbai', shortName: 'Mumbai', type: 'city', group: 'Red', price: 8500, baseRent: 1200, rent1H: 2500, rent2H: 5000, rent3H: 7500, rentHotel: 9000, houseCost: 4000, mortgageValue: 4250 },
  { index: 2, name: 'Water Works', shortName: 'Water Works', type: 'utility', group: 'Utility', price: 3200, baseRent: 500, mortgageValue: 1600, description: 'Rent ₹500 (₹1,000 if both utilities owned).' },
  { index: 3, name: 'Railways', shortName: 'Railways', type: 'transport', group: 'Transport', price: 9500, baseRent: 1500, mortgageValue: 4750, description: 'Rent ₹1,500 (₹2,500 if 2+ transport owned).' },
  { index: 4, name: 'Ahmedabad', shortName: 'Ahmedabad', type: 'city', group: 'Red', price: 4000, baseRent: 400, rent1H: 1000, rent2H: 2200, rent3H: 3500, rentHotel: 4500, houseCost: 2000, mortgageValue: 2000 },
  { index: 5, name: 'Income Tax', shortName: 'Income Tax', type: 'tax', description: 'Pay ₹50 per property owned (Max ₹500).' },
  { index: 6, name: 'Indore', shortName: 'Indore', type: 'city', group: 'Red', price: 1500, baseRent: 150, rent1H: 400, rent2H: 900, rent3H: 1600, rentHotel: 2500, houseCost: 1000, mortgageValue: 750 },
  { index: 7, name: 'Chance', shortName: 'Chance', type: 'chance', description: 'Draw a Chance card.' },
  { index: 8, name: 'Jaipur', shortName: 'Jaipur', type: 'city', group: 'Blue', price: 3000, baseRent: 300, rent1H: 800, rent2H: 1800, rent3H: 3000, rentHotel: 4000, houseCost: 1500, mortgageValue: 1500 },

  { index: 9, name: 'JAIL', shortName: 'JAIL', type: 'corner', description: 'Pay ₹500 fine, use card, or roll doubles. 50% rent while jailed.' },
  { index: 10, name: 'New Delhi', shortName: 'New Delhi', type: 'city', group: 'Blue', price: 6000, baseRent: 750, rent1H: 1800, rent2H: 3600, rent3H: 5500, rentHotel: 7000, houseCost: 3000, mortgageValue: 3000 },
  { index: 11, name: 'Chandigarh', shortName: 'Chandigarh', type: 'city', group: 'Blue', price: 2500, baseRent: 250, rent1H: 650, rent2H: 1500, rent3H: 2500, rentHotel: 3500, houseCost: 1500, mortgageValue: 1250 },
  { index: 12, name: 'Electric Company', shortName: 'Electric Co.', type: 'utility', group: 'Utility', price: 2500, baseRent: 400, mortgageValue: 1250, description: 'Rent ₹400 (₹900 if both utilities owned).' },
  { index: 13, name: 'Best Bus / Roadways', shortName: 'Roadways', type: 'transport', group: 'Transport', price: 3500, baseRent: 600, mortgageValue: 1750, description: 'Rent ₹600 (₹1,200 if 2+ transport owned).' },
  { index: 14, name: 'Shimla', shortName: 'Shimla', type: 'city', group: 'Pink', price: 2200, baseRent: 200, rent1H: 550, rent2H: 1300, rent3H: 2200, rentHotel: 3200, houseCost: 1200, mortgageValue: 1100 },
  { index: 15, name: 'Amritsar', shortName: 'Amritsar', type: 'city', group: 'Pink', price: 3300, baseRent: 350, rent1H: 900, rent2H: 2000, rent3H: 3200, rentHotel: 4200, houseCost: 1500, mortgageValue: 1650 },
  { index: 16, name: 'Community Chest', shortName: 'Comm. Chest', type: 'chest', description: 'Draw a Community Chest card.' },
  { index: 17, name: 'Srinagar', shortName: 'Srinagar', type: 'city', group: 'Pink', price: 5000, baseRent: 550, rent1H: 1400, rent2H: 3000, rent3H: 4500, rentHotel: 6000, houseCost: 2500, mortgageValue: 2500 },

  { index: 18, name: 'CLUB', shortName: 'CLUB', type: 'corner', description: 'Pay ₹100 to every other active player.' },
  { index: 19, name: 'Agra', shortName: 'Agra', type: 'city', group: 'Yellow', price: 2500, baseRent: 250, rent1H: 650, rent2H: 1500, rent3H: 2500, rentHotel: 3500, houseCost: 1500, mortgageValue: 1250 },
  { index: 20, name: 'Chance', shortName: 'Chance', type: 'chance', description: 'Draw a Chance card.' },
  { index: 21, name: 'Kanpur', shortName: 'Kanpur', type: 'city', group: 'Yellow', price: 4000, baseRent: 400, rent1H: 1000, rent2H: 2200, rent3H: 3500, rentHotel: 4500, houseCost: 2000, mortgageValue: 2000 },
  { index: 22, name: 'Patna', shortName: 'Patna', type: 'city', group: 'Yellow', price: 2000, baseRent: 200, rent1H: 500, rent2H: 1200, rent3H: 2000, rentHotel: 3000, houseCost: 1000, mortgageValue: 1000 },
  { index: 23, name: 'Darjeeling', shortName: 'Darjeeling', type: 'city', group: 'Green', price: 2500, baseRent: 250, rent1H: 650, rent2H: 1500, rent3H: 2500, rentHotel: 3500, houseCost: 1500, mortgageValue: 1250 },
  { index: 24, name: 'Air India', shortName: 'Air India', type: 'transport', group: 'Transport', price: 10500, baseRent: 1800, mortgageValue: 5250, description: 'Rent ₹1,800 (₹3,000 if 2+ transport owned).' },
  { index: 25, name: 'Kolkata', shortName: 'Kolkata', type: 'city', group: 'Green', price: 6500, baseRent: 800, rent1H: 2000, rent2H: 4000, rent3H: 6000, rentHotel: 7500, houseCost: 3000, mortgageValue: 3250 },
  { index: 26, name: 'Hyderabad', shortName: 'Hyderabad', type: 'city', group: 'Green', price: 3500, baseRent: 350, rent1H: 900, rent2H: 2000, rent3H: 3200, rentHotel: 4200, houseCost: 2000, mortgageValue: 1750 },

  { index: 27, name: 'REST HOUSE', shortName: 'REST HOUSE', type: 'corner', description: 'Collect ₹100 from every other active player.' },
  { index: 28, name: 'Chennai', shortName: 'Chennai', type: 'city', group: 'Orange', price: 7000, baseRent: 900, rent1H: 2200, rent2H: 4400, rent3H: 6500, rentHotel: 8000, houseCost: 3500, mortgageValue: 3500 },
  { index: 29, name: 'Community Chest', shortName: 'Comm. Chest', type: 'chest', description: 'Draw a Community Chest card.' },
  { index: 30, name: 'Bengaluru', shortName: 'Bengaluru', type: 'city', group: 'Orange', price: 5500, baseRent: 650, rent1H: 1600, rent2H: 3300, rent3H: 5000, rentHotel: 6500, houseCost: 3000, mortgageValue: 2750 },
  { index: 31, name: 'Wealth Tax', shortName: 'Wealth Tax', type: 'tax', description: 'Pay ₹50/house + ₹100/hotel (Max ₹500).' },
  { index: 32, name: 'Ooty', shortName: 'Ooty', type: 'city', group: 'Orange', price: 2500, baseRent: 250, rent1H: 650, rent2H: 1500, rent3H: 2500, rentHotel: 3500, houseCost: 1500, mortgageValue: 1250 },
  { index: 33, name: 'Cochin', shortName: 'Cochin', type: 'city', group: 'Purple', price: 3000, baseRent: 300, rent1H: 800, rent2H: 1800, rent3H: 3000, rentHotel: 4000, houseCost: 1500, mortgageValue: 1500 },
  { index: 34, name: 'Motor Boat / Shipping', shortName: 'Shipping', type: 'transport', group: 'Transport', price: 5500, baseRent: 700, mortgageValue: 2750, description: 'Rent ₹700 (₹1,400 if 2+ transport owned).' },
  { index: 35, name: 'Goa', shortName: 'Goa', type: 'city', group: 'Purple', price: 4000, baseRent: 400, rent1H: 1000, rent2H: 2200, rent3H: 3500, rentHotel: 4500, houseCost: 2000, mortgageValue: 2000 },
];

export const GROUP_INDICES: Record<ColorGroup, number[]> = BOARD_SPACES.reduce(
  (acc, space) => {
    if (space.group) {
      acc[space.group] = acc[space.group] ? [...acc[space.group], space.index] : [space.index];
    }
    return acc;
  },
  {} as Record<ColorGroup, number[]>,
);

export function isOwnableSpace(space: BoardSpace): boolean {
  return space.type === 'city' || space.type === 'utility' || space.type === 'transport';
}

/**
 * Maps a 0..35 loop index onto the outer perimeter of a 10 × 10 CSS Grid (row 1..10, col 1..10).
 * Clockwise from bottom-right START (0):
 *  - Bottom row (right → left): 0..9   -> row 10, col 10..1
 *  - Left col (bottom → top):   10..17 -> row 9..2, col 1
 *  - Top row (left → right):    18..27 -> row 1, col 1..10
 *  - Right col (top → bottom):  28..35 -> row 2..9, col 10
 */
export function getGridPosition(index: number): { row: number; col: number; side: 'bottom' | 'left' | 'top' | 'right' | 'corner' } {
  if (index === 0) return { row: 10, col: 10, side: 'corner' };
  if (index > 0 && index < 9) return { row: 10, col: 10 - index, side: 'bottom' };
  if (index === 9) return { row: 10, col: 1, side: 'corner' };
  if (index > 9 && index < 18) return { row: 10 - (index - 9), col: 1, side: 'left' };
  if (index === 18) return { row: 1, col: 1, side: 'corner' };
  if (index > 18 && index < 27) return { row: 1, col: 1 + (index - 18), side: 'top' };
  if (index === 27) return { row: 1, col: 10, side: 'corner' };
  return { row: 1 + (index - 27), col: 10, side: 'right' };
}

export function formatINR(amount: number): string {
  const neg = amount < 0;
  const formatted = Math.abs(Math.round(amount)).toLocaleString('en-IN');
  return `${neg ? '-' : ''}₹${formatted}`;
}
