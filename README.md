# Vyapaar Royale — Funky Online Indian Business Board Game

A vibrant, full-screen web adaptation of the classic **36-space Indian Business** board game (*Business India / Vyapar*) with online P2P multiplayer rooms, shareable invite links, smart AI bots, local pass-and-play, and persistent match history.

## 3 Game Modes
1. **Online With Friends** — Host a live P2P room (`IND-XXXX`), copy/share a one-click invite link (`?room=...`), chat live, add AI bots if needed, and play across laptops or mobile devices with zero backend server required. *(Powered by PeerJS WebRTC + BroadcastChannel fallback for instant same-browser multi-tab testing.)*
2. **Play With Computer** — Choose **2, 3, or 4 total players** (you + smart **Chill** or **Shark** AI bots) with animated tumbling dice, step-by-step token hopping, and a **`Slow` / `Normal` / `Fast`** speed toggle.
3. **2–4 Players Offline** — Classic pass-and-play on a single laptop or PC with 2 to 4 players.

## Classic Rules & Features
- **Exact 36-space Indian Business board** (START, Mumbai, Water Works, Railways, Ahmedabad, Indore, Jaipur, JAIL, New Delhi, Chandigarh, Electric Co., Roadways, Shimla, Amritsar, Srinagar, CLUB, Agra, Kanpur, Patna, Darjeeling, Air India, Kolkata, Hyderabad, REST HOUSE, Chennai, Bengaluru, Ooty, Cochin, Shipping, Goa).
- **All 4 rent tiers visible directly on every city card** (`1:` 1st House, `2:` 2nd House, `3:` 3rd House, `4:` Final Hotel) plus paired `1×` / `2+` rents on Utility and Transport cards.
- **Full owner color tinting** — purchased property cards tint to the owner's signature color with a badge strip showing token + owner name + buildings.
- **In-board Quick Rules** — Chance (12 cards), Community Chest (12 cards), and Jail rules (including 50% rent while jailed) displayed directly in the center tabletop and clickable for the complete rulebook.
- **Complete mechanics** — ₹30,000 starting cash, +₹1,500 passing START, doubles bonus & 3-doubles speeding penalty, Bank Auctions (starting at ₹100), 2× monopoly rent, even building up to 3 houses → 1 Hotel (32H / 12HT Bank supply), mortgages (+10% unmortgage), Player-to-Player Trading, Debt resolution, and Bankruptcy.
- **Player registration & lifetime stats** — permanently tracks `Matches Played`, `Matches Won`, win rate, best net worth, win streak, and recent match history (up to 50 detailed matches).

## Tech Stack
- **React 19**, **TypeScript**, **Vite 6**, **Tailwind CSS v4**
- **PeerJS** (WebRTC P2P multiplayer rooms)
- **canvas-confetti** & **Lucide React**
- **Web Audio API** (synthesized dice, hop, purchase, card, jail, and victory sound effects)
- **Vitest** (including a 5-game AI deadlock stress test)

## Local Development
```bash
npm install
npm run dev
npm run typecheck
npm test
npm run build
```

## Deployment
Ships ready for both **Vercel** (`vercel.json`) and **Netlify** (`netlify.toml`).
