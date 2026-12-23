import React from 'react';
import {
  Dices,
  FastForward,
  Gavel,
  Home,
  Hotel,
  KeyRound,
  Lock,
  Sparkles,
} from 'lucide-react';
import {
  BOARD_SPACES,
  COLOR_GROUP_HEX,
  formatINR,
  getGridPosition,
  TOKEN_META,
} from '@/game/boardData';
import type { BoardSpace, GameState, PlayerState } from '@/game/types';
import { Dice3D } from './Dice3D';

export type RulesPanelTopic = 'chance' | 'chest' | 'jail';

interface BoardGridProps {
  state: GameState;
  myPlayerId: string | null;
  isMyTurn: boolean;
  rolling: boolean;
  isAnimating: boolean;
  displayDice: [number, number];
  visualPositions: Record<string, number>;
  hoppingPlayerId: string | null;
  statusBanner: string | null;
  onSelectSpace: (space: BoardSpace) => void;
  onOpenRulesTopic: (topic: RulesPanelTopic) => void;
  onTurnOrderRoll: () => void;
  onRoll: () => void;
  onBuy: () => void;
  onDecline: () => void;
  onPayJail: () => void;
  onUseJailCard: () => void;
  onEndTurn: () => void;
  onOpenTrade: () => void;
}

const CORNER_BADGE: Record<number, { emoji: string; bg: string; label: string }> = {
  0: { emoji: '🚀', bg: 'linear-gradient(135deg, #fde047, #f97316)', label: '+₹1,500' },
  9: { emoji: '⛓️', bg: 'linear-gradient(135deg, #fb7185, #be123c)', label: 'Fine ₹500' },
  18: { emoji: '🪩', bg: 'linear-gradient(135deg, #c084fc, #7e22ce)', label: 'Pay ₹100 ea' },
  27: { emoji: '🏖️', bg: 'linear-gradient(135deg, #67e8f9, #0284c7)', label: 'Get ₹100 ea' },
};

function fmtK(v?: number): string {
  if (v === undefined) return '—';
  if (v >= 1000) {
    const k = v / 1000;
    return Number.isInteger(k) ? `${k}K` : `${k.toFixed(1)}K`;
  }
  return `${v}`;
}

export const BoardGrid: React.FC<BoardGridProps> = ({
  state,
  isMyTurn,
  rolling,
  isAnimating,
  displayDice,
  visualPositions,
  hoppingPlayerId,
  statusBanner,
  onSelectSpace,
  onOpenRulesTopic,
  onTurnOrderRoll,
  onRoll,
  onBuy,
  onDecline,
  onPayJail,
  onUseJailCard,
  onEndTurn,
  onOpenTrade,
}) => {
  const currentPlayer = state.players[state.currentPlayerIndex];
  const pendingSpace =
    state.pendingBuySpaceIndex !== null ? BOARD_SPACES[state.pendingBuySpaceIndex] : null;
  const canAffordBuy =
    pendingSpace?.price !== undefined && currentPlayer && currentPlayer.cash >= pendingSpace.price;

  // Group active players by VISUAL position (enables silky step-by-step hopping!)
  const playersByPos: Record<number, PlayerState[]> = {};
  state.players.forEach((p) => {
    if (p.bankrupt) return;
    const pos = visualPositions[p.id] ?? p.position;
    if (!playersByPos[pos]) playersByPos[pos] = [];
    playersByPos[pos].push(p);
  });

  const latestLog = state.logs[0];

  return (
    <div className="board-grid relative select-none">
      {/* 36 Perimeter Spaces */}
      {BOARD_SPACES.map((space) => {
        const pos = getGridPosition(space.index);
        const prop = state.properties[space.index];
        const owner = prop?.ownerId
          ? state.players.find((p) => p.id === prop.ownerId)
          : undefined;
        const playersHere = playersByPos[space.index] ?? [];
        const isCurrentSpot =
          currentPlayer &&
          !currentPlayer.bankrupt &&
          (visualPositions[currentPlayer.id] ?? currentPlayer.position) === space.index;
        const corner = CORNER_BADGE[space.index];
        const bandColor = space.group ? COLOR_GROUP_HEX[space.group] : undefined;

        const isTax = space.type === 'tax';
        const isChance = space.type === 'chance';
        const isChest = space.type === 'chest';
        const isCity = space.type === 'city';
        const isUtilOrTrans = space.type === 'utility' || space.type === 'transport';

        const pairRent =
          space.index === 2
            ? 1000
            : space.index === 12
              ? 900
              : space.index === 3
                ? 2500
                : space.index === 13
                  ? 1200
                  : space.index === 24
                    ? 3000
                    : space.index === 34
                      ? 1400
                      : space.baseRent ?? 0;

        const activeTier = prop?.hotel ? 4 : prop?.houses ?? 0;

        // Owner-tinted card background so you IMMEDIATELY know whose place it is!
        const tileBg = corner
          ? corner.bg
          : owner
            ? `linear-gradient(155deg, ${owner.avatarColor}55 0%, ${owner.avatarColor}30 100%)`
            : isChance
              ? 'linear-gradient(145deg, #fff4d6, #ffd89b)'
              : isChest
                ? 'linear-gradient(145deg, #e0f2fe, #bae6fd)'
                : isTax
                  ? 'linear-gradient(145deg, #ffe4e6, #fecdd3)'
                  : '#fffaf0';

        return (
          <button
            key={space.index}
            type="button"
            onClick={() => onSelectSpace(space)}
            style={{
              gridRow: pos.row,
              gridColumn: pos.col,
              background: tileBg,
              boxShadow: owner
                ? `inset 0 0 0 3px ${owner.avatarColor}`
                : undefined,
            }}
            className={`group relative flex h-full w-full flex-col justify-between overflow-hidden border border-[#140d2b]/85 p-0 text-left transition hover:z-30 hover:scale-[1.12] hover:shadow-2xl ${
              prop?.mortgaged ? 'mortgaged-stripe opacity-80' : ''
            } ${isCurrentSpot ? 'z-20 ring-[3px] ring-amber-400 ring-inset' : ''}`}
            title={`${space.name}${space.price ? ` — ${formatINR(space.price)}` : ''}${owner ? ` · Owned by ${owner.name}` : ''}`}
          >
            {/* Color Band Header: City Name + Price */}
            {bandColor && (
              <div
                className="flex w-full shrink-0 items-center justify-between gap-0.5 border-b-[1.5px] border-[#140d2b]/80 px-1 py-[3px] text-white"
                style={{ backgroundColor: bandColor }}
              >
                <span className="truncate text-[8.5px] font-black leading-none tracking-tight drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)] sm:text-[10px]">
                  {space.shortName}
                </span>
                {space.price && (
                  <span className="font-mono-num shrink-0 rounded-xs bg-black/35 px-1 text-[7px] font-bold leading-tight sm:text-[8px]">
                    ₹{fmtK(space.price)}
                  </span>
                )}
              </div>
            )}

            {/* Bold Owner Color Strip — shows exact owner token + name + houses/hotel! */}
            {owner && (
              <div
                className="flex w-full shrink-0 items-center justify-between gap-1 px-1 py-[1px] text-[7px] font-black text-white shadow-inner sm:text-[8px]"
                style={{ backgroundColor: owner.avatarColor }}
              >
                <span className="truncate drop-shadow-[0_1px_1px_rgba(0,0,0,0.75)]">
                  {TOKEN_META[owner.token].emoji} {owner.name.split(' ')[0]}
                </span>
                {prop?.hotel ? (
                  <span className="inline-flex shrink-0 items-center rounded-xs bg-amber-300 px-0.5 text-[6.5px] font-black text-[#140d2b]">
                    <Hotel className="h-2 w-2" /> HT
                  </span>
                ) : prop && prop.houses > 0 ? (
                  <span className="inline-flex shrink-0 items-center rounded-xs bg-emerald-200 px-0.5 text-[6.5px] font-black text-[#064e3b]">
                    <Home className="h-2 w-2" />
                    {prop.houses}
                  </span>
                ) : null}
              </div>
            )}

            {/* Card Body: CLEAR VISIBLE RENTS */}
            {isCity ? (
              <div className="flex flex-1 flex-col justify-center gap-[1px] px-1 py-[1px] leading-none text-[#140d2b]">
                {!owner && (
                  <div className="hidden items-center justify-between text-[6.5px] font-bold text-slate-700 sm:flex">
                    <span>Base</span>
                    <span className="font-mono-num text-[#140d2b]">₹{fmtK(space.baseRent)}</span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-x-1 gap-y-[1.5px] text-[7px] font-extrabold sm:text-[8px]">
                  <span
                    className={`flex justify-between rounded-[3px] px-[2px] ${
                      activeTier === 1
                        ? 'bg-emerald-400 ring-1 ring-[#140d2b]'
                        : 'bg-white/65'
                    }`}
                  >
                    <span className="opacity-70">1:</span>
                    <span className="font-mono-num">{fmtK(space.rent1H)}</span>
                  </span>
                  <span
                    className={`flex justify-between rounded-[3px] px-[2px] ${
                      activeTier === 2
                        ? 'bg-emerald-400 ring-1 ring-[#140d2b]'
                        : 'bg-white/65'
                    }`}
                  >
                    <span className="opacity-70">2:</span>
                    <span className="font-mono-num">{fmtK(space.rent2H)}</span>
                  </span>
                  <span
                    className={`flex justify-between rounded-[3px] px-[2px] ${
                      activeTier === 3
                        ? 'bg-emerald-400 ring-1 ring-[#140d2b]'
                        : 'bg-white/65'
                    }`}
                  >
                    <span className="opacity-70">3:</span>
                    <span className="font-mono-num">{fmtK(space.rent3H)}</span>
                  </span>
                  <span
                    className={`flex justify-between rounded-[3px] px-[2px] ${
                      activeTier === 4
                        ? 'bg-amber-400 text-[#140d2b] ring-1 ring-[#140d2b]'
                        : 'bg-amber-200/95 text-amber-950'
                    }`}
                  >
                    <span>4:</span>
                    <span className="font-mono-num">{fmtK(space.rentHotel)}</span>
                  </span>
                </div>
                {prop?.mortgaged && (
                  <span className="mt-0.5 rounded-xs bg-rose-600 text-center text-[6.5px] font-black text-white">
                    MORTGAGED
                  </span>
                )}
              </div>
            ) : isUtilOrTrans ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-0.5 px-1 text-center leading-tight text-[#140d2b]">
                <span className="text-sm leading-none sm:text-base">
                  {space.type === 'utility'
                    ? '⚡'
                    : space.index === 24
                      ? '✈️'
                      : space.index === 3
                        ? '🚂'
                        : space.index === 34
                          ? '🚢'
                          : '🚌'}
                </span>
                <div className="grid w-full grid-cols-2 gap-0.5 text-[7px] font-extrabold sm:text-[8px]">
                  <span className="rounded-[3px] bg-white/75 px-0.5 font-mono-num">
                    1×:{fmtK(space.baseRent)}
                  </span>
                  <span className="rounded-[3px] bg-amber-200/95 px-0.5 font-mono-num text-amber-950">
                    2+:{fmtK(pairRent)}
                  </span>
                </div>
              </div>
            ) : corner ? (
              <div className="flex flex-1 flex-col items-center justify-center px-0.5 text-center leading-none">
                <span className="text-lg sm:text-3xl">{corner.emoji}</span>
                <span className="font-display mt-0.5 text-[9px] font-extrabold tracking-tight text-[#140d2b] sm:text-xs">
                  {space.shortName}
                </span>
                <span className="mt-0.5 hidden rounded-full bg-black/15 px-1.5 py-0.5 text-[7.5px] font-black text-[#140d2b] sm:inline-block">
                  {corner.label}
                </span>
              </div>
            ) : isChance ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center leading-none">
                <span className="text-base sm:text-2xl">🎲</span>
                <span className="font-display mt-0.5 text-[8px] font-extrabold text-amber-950 sm:text-[10px]">
                  CHANCE
                </span>
              </div>
            ) : isChest ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center leading-none">
                <span className="text-base sm:text-2xl">🎁</span>
                <span className="font-display mt-0.5 text-[7.5px] font-extrabold text-sky-950 sm:text-[9.5px]">
                  CHEST
                </span>
              </div>
            ) : isTax ? (
              <div className="flex flex-1 flex-col items-center justify-center text-center leading-none">
                <span className="text-base sm:text-xl">{space.index === 5 ? '🧾' : '💎'}</span>
                <span className="font-display mt-0.5 text-[7.5px] font-extrabold text-rose-950 sm:text-[9.5px]">
                  {space.shortName}
                </span>
                <span className="text-[7px] font-bold text-rose-800 sm:text-[8px]">
                  Max ₹500
                </span>
              </div>
            ) : null}

            {/* BIG, HIGH-VISIBILITY PLAYER TOKENS (clearly visible anywhere on the board!) */}
            {playersHere.length > 0 && (
              <div className="pointer-events-none absolute inset-0 z-20 flex flex-wrap items-center justify-center gap-0.5 p-0.5">
                {playersHere.map((p) => {
                  const active = currentPlayer?.id === p.id;
                  const hopping = hoppingPlayerId === p.id;
                  return (
                    <span
                      key={p.id}
                      style={{
                        backgroundColor: p.avatarColor,
                        boxShadow: active
                          ? `0 0 0 3px #ffffff, 0 0 20px ${p.avatarColor}, 0 4px 12px rgba(0,0,0,0.75)`
                          : `0 0 0 2px #140d2b, 0 3px 8px rgba(0,0,0,0.55)`,
                        transform: hopping ? 'scale(1.32) translateY(-10px)' : undefined,
                        transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      className={`flex items-center justify-center rounded-full border-2 border-[#140d2b] ${
                        playersHere.length >= 3
                          ? 'h-6 w-6 text-xs sm:h-7 sm:w-7 sm:text-sm'
                          : 'h-7 w-7 text-sm sm:h-9 sm:w-9 sm:text-lg'
                      } ${active && !hopping ? 'animate-token-active scale-110' : ''}`}
                      title={p.name}
                    >
                      {TOKEN_META[p.token].emoji}
                    </span>
                  );
                })}
              </div>
            )}
          </button>
        );
      })}

      {/* 8 × 8 CENTER VELVET TABLETOP */}
      <div
        className="board-felt relative flex flex-col items-center justify-between overflow-hidden px-3 py-2.5 text-white sm:px-5 sm:py-3.5"
        style={{ gridRow: '2 / 10', gridColumn: '2 / 10' }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 rounded-2xl border-2 border-dashed border-amber-300/20"
        />

        {/* Top Header + Deck Badges */}
        <div className="relative z-10 flex w-full items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenRulesTopic('chance')}
            className="pop-card-sm hidden -rotate-6 flex-col items-center bg-gradient-to-br from-amber-300 to-orange-400 px-3 py-1.5 text-[#140d2b] transition hover:scale-105 sm:flex"
            title="View all 12 Chance cards"
          >
            <span className="text-lg">🎲</span>
            <span className="font-display text-[9px] font-black uppercase">Chance</span>
            <span className="font-mono-num text-[8px] font-bold opacity-80">
              {state.chanceDeck.length} left
            </span>
          </button>

          <div className="flex flex-1 flex-col items-center text-center">
            <h1 className="font-display text-xl font-extrabold tracking-tight text-white drop-shadow-[3px_3px_0_#140d2b] sm:text-3xl">
              VYAPAAR ROYALE
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center justify-center gap-2 text-[10px] font-bold text-amber-200/95">
              <span>🏠 {state.bankHouses}</span>
              <span>·</span>
              <span>🏨 {state.bankHotels}</span>
              <span>·</span>
              <span>Turn #{state.turnNumber}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onOpenRulesTopic('chest')}
            className="pop-card-sm hidden rotate-6 flex-col items-center bg-gradient-to-br from-sky-300 to-cyan-400 px-3 py-1.5 text-[#140d2b] transition hover:scale-105 sm:flex"
            title="View all 12 Community Chest cards"
          >
            <span className="text-lg">🎁</span>
            <span className="font-display text-[9px] font-black uppercase">Chest</span>
            <span className="font-mono-num text-[8px] font-bold opacity-80">
              {state.chestDeck.length} left
            </span>
          </button>
        </div>

        {/* Center Active Turn + Big Dice + Actions */}
        <div className="relative z-10 flex w-full max-w-lg flex-col items-center gap-2.5">
          {currentPlayer && (
            <div className="pop-card-sm flex items-center gap-2.5 bg-[#fff8ea] px-4 py-1.5 text-[#140d2b]">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full border-[2.5px] border-[#140d2b] text-lg shadow"
                style={{ backgroundColor: currentPlayer.avatarColor }}
              >
                {TOKEN_META[currentPlayer.token].emoji}
              </span>
              <div className="text-left leading-tight">
                <p className="text-[10px] font-black tracking-wider text-slate-500 uppercase">
                  {state.phase === 'TURN_ORDER_ROLL'
                    ? 'Turn Order Roll-Off'
                    : currentPlayer.inJail
                      ? '⛓️ In Jail (50% Rent)'
                      : isMyTurn
                        ? 'Your Turn!'
                        : `${currentPlayer.name}'s Turn`}
                </p>
                <p className="font-display text-sm font-extrabold">
                  {currentPlayer.name}{' '}
                  <span className="font-mono-num text-emerald-700">
                    ({formatINR(currentPlayer.cash)})
                  </span>
                </p>
              </div>
            </div>
          )}

          {/* Clear Step-by-Step Status Callout */}
          {statusBanner && (
            <div className="rounded-full border-2 border-[#140d2b] bg-amber-300 px-4 py-1 text-center text-xs font-extrabold text-[#140d2b] shadow-[3px_3px_0_#140d2b] sm:text-sm">
              {statusBanner}
            </div>
          )}

          <Dice3D
            dice={displayDice}
            rolling={rolling}
            showDoubles={!rolling && state.phase !== 'TURN_ORDER_ROLL' && state.diceRollCount > 0}
          />

          <div className="flex flex-wrap items-center justify-center gap-2">
            {state.phase === 'TURN_ORDER_ROLL' && (
              <button
                type="button"
                disabled={isAnimating}
                onClick={onTurnOrderRoll}
                className="pop-btn inline-flex items-center gap-2 bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-400 px-6 py-2.5 text-sm text-[#140d2b]"
              >
                <Dices className="h-4 w-4" />
                {isAnimating ? 'Rolling...' : 'Roll for Turn Order!'}
              </button>
            )}

            {state.phase === 'ROLL' && isMyTurn && (
              <>
                <button
                  type="button"
                  onClick={onRoll}
                  disabled={isAnimating}
                  className="pop-btn inline-flex items-center gap-2 bg-gradient-to-r from-amber-300 via-yellow-300 to-orange-400 px-6 py-2.5 text-sm text-[#140d2b]"
                >
                  <Dices className="h-4 w-4" />
                  {isAnimating ? 'Moving...' : currentPlayer.inJail ? 'Roll Doubles' : 'Roll Dice'}
                </button>
                {currentPlayer.inJail && !isAnimating && (
                  <button
                    type="button"
                    onClick={onPayJail}
                    disabled={currentPlayer.cash < 500}
                    className="pop-btn inline-flex items-center gap-1.5 bg-rose-400 px-3.5 py-2 text-xs text-[#140d2b]"
                  >
                    <Lock className="h-3.5 w-3.5" /> Pay ₹500
                  </button>
                )}
                {currentPlayer.inJail && currentPlayer.jailFreeCards > 0 && !isAnimating && (
                  <button
                    type="button"
                    onClick={onUseJailCard}
                    className="pop-btn inline-flex items-center gap-1.5 bg-emerald-300 px-3.5 py-2 text-xs text-[#140d2b]"
                  >
                    <KeyRound className="h-3.5 w-3.5" /> Use Card
                  </button>
                )}
              </>
            )}

            {state.phase === 'ACTION' && pendingSpace && isMyTurn && !isAnimating && (
              <div className="pop-card-sm flex flex-col items-center gap-2 bg-[#fff8ea] p-2.5 text-[#140d2b]">
                <p className="font-display text-sm font-extrabold">
                  Buy {pendingSpace.name} for{' '}
                  <span className="text-emerald-700">{formatINR(pendingSpace.price ?? 0)}</span>?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onBuy}
                    disabled={!canAffordBuy}
                    className="pop-btn inline-flex items-center gap-1 bg-emerald-400 px-4 py-1.5 text-xs text-[#140d2b]"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Buy Now
                  </button>
                  <button
                    type="button"
                    onClick={onDecline}
                    className="pop-btn inline-flex items-center gap-1 bg-amber-300 px-4 py-1.5 text-xs text-[#140d2b]"
                  >
                    <Gavel className="h-3.5 w-3.5" /> Auction
                  </button>
                </div>
              </div>
            )}

            {state.phase === 'END_TURN' && isMyTurn && !isAnimating && (
              <>
                <button
                  type="button"
                  onClick={onOpenTrade}
                  className="pop-btn bg-sky-300 px-4 py-2 text-xs text-[#140d2b]"
                >
                  🤝 Trade
                </button>
                <button
                  type="button"
                  onClick={onEndTurn}
                  className="pop-btn inline-flex items-center gap-1.5 bg-gradient-to-r from-emerald-300 to-teal-300 px-6 py-2 text-sm text-[#140d2b]"
                >
                  End Turn <FastForward className="h-4 w-4" />
                </button>
              </>
            )}

            {!isMyTurn && !isAnimating && state.phase !== 'TURN_ORDER_ROLL' && state.phase !== 'GAME_OVER' && (
              <span className="rounded-full bg-black/40 px-4 py-1.5 text-xs font-bold text-amber-200">
                {currentPlayer.isBot ? `🤖 ${currentPlayer.name} is thinking...` : `Waiting for ${currentPlayer.name}...`}
              </span>
            )}
          </div>
        </div>

        {/* CHANCE, CHEST & JAIL RULES RIGHT IN THE MIDDLE TABLETOP! */}
        <div className="relative z-10 w-full max-w-2xl space-y-1.5">
          <div className="hidden grid-cols-3 gap-2 sm:grid">
            <button
              type="button"
              onClick={() => onOpenRulesTopic('chance')}
              className="rounded-xl border-2 border-[#140d2b] bg-amber-200/95 p-2 text-left text-[#140d2b] shadow-[3px_3px_0_#140d2b] transition hover:-translate-y-0.5"
            >
              <p className="font-display flex items-center justify-between text-[10px] font-black uppercase">
                <span>🎲 Chance Rules</span>
                <span className="rounded bg-white/80 px-1 text-[8px]">All 12</span>
              </p>
              <ul className="mt-1 space-y-0.5 text-[8.5px] font-bold leading-tight">
                <li>• Lottery +₹2.5K · Export +₹1.5K</li>
                <li>• Railways: 2× rent if owned</li>
                <li>• Back 3 · Fine ₹500 · Jail</li>
                <li>• Repairs: ₹250/H · ₹500/HT</li>
              </ul>
            </button>

            <button
              type="button"
              onClick={() => onOpenRulesTopic('chest')}
              className="rounded-xl border-2 border-[#140d2b] bg-sky-200/95 p-2 text-left text-[#140d2b] shadow-[3px_3px_0_#140d2b] transition hover:-translate-y-0.5"
            >
              <p className="font-display flex items-center justify-between text-[10px] font-black uppercase">
                <span>🎁 Chest Rules</span>
                <span className="rounded bg-white/80 px-1 text-[8px]">All 12</span>
              </p>
              <ul className="mt-1 space-y-0.5 text-[8.5px] font-bold leading-tight">
                <li>• Bank Error +₹2K · Fair +₹1K</li>
                <li>• Birthday: +₹200 each player</li>
                <li>• Hospital -₹1K · Fees -₹500</li>
                <li>• Street: ₹200/H · ₹500/HT</li>
              </ul>
            </button>

            <button
              type="button"
              onClick={() => onOpenRulesTopic('jail')}
              className="rounded-xl border-2 border-[#140d2b] bg-rose-200/95 p-2 text-left text-[#140d2b] shadow-[3px_3px_0_#140d2b] transition hover:-translate-y-0.5"
            >
              <p className="font-display flex items-center justify-between text-[10px] font-black uppercase">
                <span>⛓️ Jail Rules</span>
                <span className="rounded bg-white/80 px-1 text-[8px]">Info</span>
              </p>
              <ul className="mt-1 space-y-0.5 text-[8.5px] font-bold leading-tight">
                <li>• Landing or 3 doubles = Jail</li>
                <li>• Exit: Pay ₹500 or Jail Card</li>
                <li>• Or roll doubles (max 3 tries)</li>
                <li>• Collects 50% rent in Jail</li>
              </ul>
            </button>
          </div>

          {/* Rent Legend + Latest Event */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 text-[9px] font-bold text-white/85">
            <span className="rounded bg-black/30 px-1.5 py-0.5">1: 1st (1H)</span>
            <span className="rounded bg-black/30 px-1.5 py-0.5">2: 2nd (2H)</span>
            <span className="rounded bg-black/30 px-1.5 py-0.5">3: 3rd (3H)</span>
            <span className="rounded bg-amber-300/95 px-1.5 py-0.5 text-[#140d2b]">4: Final (Hotel)</span>
            <span className="rounded bg-black/30 px-1.5 py-0.5">Owned = Player Color</span>
          </div>

          {latestLog && (
            <div className="w-full truncate rounded-xl border border-white/10 bg-black/40 px-3 py-1 text-center text-[11px] font-semibold text-amber-100">
              {latestLog.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
