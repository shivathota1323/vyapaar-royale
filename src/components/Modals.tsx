import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Check,
  Coins,
  Gavel,
  Handshake,
  Home,
  Hotel,
  History,
  Lock,
  Sparkles,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  BOARD_SPACES,
  COLOR_GROUP_HEX,
  formatINR,
  isOwnableSpace,
  TOKEN_META,
} from '@/game/boardData';
import {
  calculateNetWorth,
  canBuildHouse,
  canMortgage,
  canSellBuilding,
  getMaxPossibleCash,
  getPlayerOwnedIndices,
} from '@/game/engine';
import { CHANCE_CARDS, COMMUNITY_CHEST_CARDS } from '@/game/cards';
import type { BoardSpace, GameState, UserAccount } from '@/game/types';
import type { RulesPanelTopic } from './BoardGrid';

// =====================================================================
// PROPERTY DEED INSPECTOR
// =====================================================================
export const PropertyDeedModal: React.FC<{
  space: BoardSpace | null;
  state: GameState;
  myPlayerId: string | null;
  isMyTurn: boolean;
  onClose: () => void;
  onBuild: (idx: number) => void;
  onSell: (idx: number) => void;
  onMortgage: (idx: number) => void;
  onUnmortgage: (idx: number) => void;
}> = ({
  space,
  state,
  myPlayerId,
  isMyTurn,
  onClose,
  onBuild,
  onSell,
  onMortgage,
  onUnmortgage,
}) => {
  if (!space) return null;
  const prop = state.properties[space.index];
  const owner = prop?.ownerId ? state.players.find((p) => p.id === prop.ownerId) : null;
  const actor = state.players.find((p) => p.id === (myPlayerId ?? state.players[state.currentPlayerIndex]?.id));
  const isOwner = Boolean(actor && prop?.ownerId === actor.id && (isMyTurn || actor.id === myPlayerId));
  const buildCheck = actor ? canBuildHouse(state, actor.id, space.index) : { ok: false, reason: '' };
  const canSell = actor ? canSellBuilding(state, actor.id, space.index) : false;
  const canMort = actor ? canMortgage(state, actor.id, space.index) : false;
  const unmortgageCost = space.mortgageValue ? Math.round(space.mortgageValue * 1.1) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-card-pop pop-card-lg relative w-full max-w-sm overflow-hidden bg-[#fff8ea] text-[#140d2b]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b-[3px] border-[#140d2b] px-5 py-4 text-white"
          style={{ backgroundColor: space.group ? COLOR_GROUP_HEX[space.group] : '#1e1b4b' }}
        >
          <div>
            <p className="font-mono-num text-[10px] font-bold tracking-widest uppercase opacity-90">
              Space #{space.index} · {space.group ?? space.type}
            </p>
            <h3 className="font-display text-2xl font-extrabold leading-tight">{space.name}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#140d2b] bg-white text-[#140d2b]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {space.description && (
            <p className="rounded-xl border-2 border-[#140d2b]/20 bg-white/80 p-3 text-xs font-semibold">
              {space.description}
            </p>
          )}

          {isOwnableSpace(space) && (
            <>
              <div className="flex items-center justify-between text-sm font-bold">
                <span>Purchase Price</span>
                <span className="font-mono-num text-lg text-emerald-700">
                  {formatINR(space.price ?? 0)}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs font-bold">
                <span>Owner</span>
                {owner ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#140d2b] bg-white px-2.5 py-0.5">
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: owner.avatarColor }} />
                    {owner.name}
                    {prop?.mortgaged && <span className="text-rose-600"> (MORT)</span>}
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-200 px-2.5 py-0.5 text-amber-950">Bank Owned</span>
                )}
              </div>

              {space.type === 'city' && (
                <div className="space-y-1.5 rounded-2xl border-2 border-[#140d2b] bg-white p-3 text-xs">
                  {[
                    { lbl: 'Base Rent (×2 on monopoly)', val: space.baseRent ?? 0 },
                    { lbl: '1 House', val: space.rent1H ?? 0 },
                    { lbl: '2 Houses', val: space.rent2H ?? 0 },
                    { lbl: '3 Houses', val: space.rent3H ?? 0 },
                    { lbl: 'Hotel', val: space.rentHotel ?? 0 },
                  ].map((r) => (
                    <div key={r.lbl} className="flex justify-between font-semibold">
                      <span className="text-slate-600">{r.lbl}</span>
                      <span className="font-mono-num font-bold">{formatINR(r.val)}</span>
                    </div>
                  ))}
                  <div className="mt-2 flex justify-between border-t-2 border-dashed border-slate-200 pt-2 text-[11px] font-bold">
                    <span>House / Hotel Cost</span>
                    <span className="font-mono-num">{formatINR(space.houseCost ?? 0)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold text-slate-600">
                    <span>Mortgage Value (50%)</span>
                    <span className="font-mono-num">{formatINR(space.mortgageValue ?? 0)}</span>
                  </div>
                </div>
              )}

              {prop && (prop.houses > 0 || prop.hotel) && (
                <div className="flex items-center justify-center gap-2 rounded-xl bg-emerald-100 py-2 text-xs font-extrabold text-emerald-900">
                  {prop.hotel ? (
                    <>
                      <Hotel className="h-4 w-4" /> 1 Hotel Built
                    </>
                  ) : (
                    <>
                      <Home className="h-4 w-4" /> {prop.houses} House{prop.houses > 1 ? 's' : ''} Built
                    </>
                  )}
                </div>
              )}

              {/* Owner Management Actions */}
              {isOwner && actor && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  {space.type === 'city' && (
                    <button
                      type="button"
                      disabled={!buildCheck.ok}
                      onClick={() => onBuild(space.index)}
                      title={buildCheck.reason}
                      className="pop-btn col-span-2 bg-emerald-400 px-3 py-2 text-xs text-[#140d2b]"
                    >
                      {prop?.houses === 3 ? '🏨 Upgrade to Hotel' : '🏠 Build House'} (
                      {formatINR(space.houseCost ?? 0)})
                    </button>
                  )}
                  {space.type === 'city' && !buildCheck.ok && buildCheck.reason && (
                    <p className="col-span-2 text-center text-[10px] font-bold text-rose-700">
                      {buildCheck.reason}
                    </p>
                  )}
                  {canSell && (
                    <button
                      type="button"
                      onClick={() => onSell(space.index)}
                      className="pop-btn bg-amber-300 px-3 py-2 text-xs text-[#140d2b]"
                    >
                      Sell Bldg (+{formatINR(Math.round((space.houseCost ?? 0) * 0.5))})
                    </button>
                  )}
                  {!prop?.mortgaged && canMort && (
                    <button
                      type="button"
                      onClick={() => onMortgage(space.index)}
                      className="pop-btn bg-rose-300 px-3 py-2 text-xs text-[#140d2b]"
                    >
                      Mortgage (+{formatINR(space.mortgageValue ?? 0)})
                    </button>
                  )}
                  {prop?.mortgaged && (
                    <button
                      type="button"
                      disabled={actor.cash < unmortgageCost}
                      onClick={() => onUnmortgage(space.index)}
                      className="pop-btn col-span-2 bg-sky-300 px-3 py-2 text-xs text-[#140d2b]"
                    >
                      Unmortgage ({formatINR(unmortgageCost)} incl. 10%)
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// CHANCE / COMMUNITY CHEST DRAMATIC CARD REVEAL
// =====================================================================
export const CardRevealModal: React.FC<{
  lastCard: GameState['lastCard'];
  onDismiss: () => void;
}> = ({ lastCard, onDismiss }) => {
  if (!lastCard) return null;
  const isChance = lastCard.card.deck === 'chance';
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onDismiss}
    >
      <div
        className={`animate-card-pop pop-card-lg w-full max-w-xs p-6 text-center text-[#140d2b] ${
          isChance
            ? 'bg-gradient-to-br from-amber-200 via-yellow-300 to-orange-400'
            : 'bg-gradient-to-br from-sky-200 via-cyan-300 to-blue-300'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="pop-card-sm inline-block bg-white px-3 py-1 font-mono-num text-[10px] font-black tracking-widest uppercase">
          {isChance ? '🎲 Chance Card' : '🎁 Community Chest'}
        </span>
        <div className="my-4 text-6xl drop-shadow">{lastCard.card.emoji}</div>
        <h3 className="font-display text-2xl font-extrabold leading-tight">
          {lastCard.card.title}
        </h3>
        <p className="mt-2 rounded-xl border-2 border-[#140d2b]/20 bg-white/75 p-3 text-sm font-semibold">
          {lastCard.card.description}
        </p>
        <p className="mt-3 text-xs font-bold opacity-80">Drawn by {lastCard.playerName}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="pop-btn mt-4 w-full bg-[#140d2b] py-2.5 text-sm text-white"
        >
          Got It!
        </button>
      </div>
    </div>
  );
};

// =====================================================================
// LIVE BANK AUCTION MODAL
// =====================================================================
export const AuctionModal: React.FC<{
  state: GameState;
  localControlPlayerId: (pid: string) => boolean;
  onBid: (playerId: string, amount: number) => void;
  onPass: (playerId: string) => void;
}> = ({ state, localControlPlayerId, onBid, onPass }) => {
  if (state.phase !== 'AUCTION' || !state.auction) return null;
  const auction = state.auction;
  const space = BOARD_SPACES[auction.spaceIndex];
  const bidder = state.players.find((p) => p.id === auction.currentBidderId);
  const highest = state.players.find((p) => p.id === auction.highestBidderId);
  const minBid = auction.currentBid === 0 ? auction.startingBid : auction.currentBid + 100;
  const canAct = Boolean(bidder && !bidder.isBot && localControlPlayerId(bidder.id));

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="animate-card-pop pop-card-lg w-full max-w-md overflow-hidden bg-[#fff8ea] text-[#140d2b]">
        <div
          className="flex items-center justify-between border-b-[3px] border-[#140d2b] px-5 py-4 text-white"
          style={{ backgroundColor: space.group ? COLOR_GROUP_HEX[space.group] : '#140d2b' }}
        >
          <div className="flex items-center gap-2">
            <Gavel className="h-6 w-6" />
            <div>
              <p className="text-[10px] font-black tracking-widest uppercase opacity-90">
                Bank Auction · List {formatINR(space.price ?? 0)}
              </p>
              <h3 className="font-display text-2xl font-extrabold">{space.name}</h3>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5 text-center">
          <div className="grid grid-cols-2 gap-3">
            <div className="pop-card-sm bg-white p-3">
              <p className="text-[10px] font-black text-slate-500 uppercase">Current Bid</p>
              <p className="font-mono-num text-2xl font-extrabold text-emerald-700">
                {auction.currentBid === 0 ? 'None' : formatINR(auction.currentBid)}
              </p>
            </div>
            <div className="pop-card-sm bg-white p-3">
              <p className="text-[10px] font-black text-slate-500 uppercase">Leader</p>
              <p className="font-display truncate text-lg font-extrabold">
                {highest ? highest.name : '—'}
              </p>
            </div>
          </div>

          {bidder && (
            <div className="rounded-2xl border-2 border-[#140d2b] bg-amber-100 p-3 text-sm font-bold">
              Turn to Bid:{' '}
              <span className="font-extrabold" style={{ color: bidder.avatarColor }}>
                {TOKEN_META[bidder.token].emoji} {bidder.name}
              </span>{' '}
              <span className="font-mono-num text-xs text-slate-600">
                ({formatINR(bidder.cash)})
              </span>
            </div>
          )}

          {canAct && bidder ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2">
                {[0, 400, 900].map((extra) => {
                  const amt = minBid + extra;
                  return (
                    <button
                      key={extra}
                      type="button"
                      disabled={bidder.cash < amt}
                      onClick={() => onBid(bidder.id, amt)}
                      className="pop-btn bg-emerald-400 py-2.5 text-xs text-[#140d2b]"
                    >
                      Bid {formatINR(amt)}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => onPass(bidder.id)}
                className="pop-btn w-full bg-rose-300 py-2.5 text-xs text-[#140d2b]"
              >
                Pass Out of Auction
              </button>
            </div>
          ) : (
            <p className="text-xs font-bold text-slate-600">
              {bidder?.isBot ? `🤖 ${bidder.name} is weighing a bid...` : 'Waiting for current bidder...'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// DEBT SETTLEMENT MODAL
// =====================================================================
export const DebtModal: React.FC<{
  state: GameState;
  isMyTurn: boolean;
  onSettle: () => void;
  onBankrupt: () => void;
  onOpenDeed: (spaceIndex: number) => void;
}> = ({ state, isMyTurn, onSettle, onBankrupt, onOpenDeed }) => {
  if (state.phase !== 'DEBT' || !state.pendingDebt) return null;
  const player = state.players[state.currentPlayerIndex];
  const debt = state.pendingDebt;
  const owned = getPlayerOwnedIndices(state, player.id);
  const canPay = player.cash >= debt.amount;
  const maxPossible = getMaxPossibleCash(state, player.id);

  if (!isMyTurn) return null;

  return (
    <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="animate-card-pop pop-card-lg w-full max-w-md bg-[#fff8ea] p-5 text-[#140d2b]">
        <div className="flex items-center gap-2 text-rose-700">
          <Lock className="h-6 w-6" />
          <h3 className="font-display text-2xl font-extrabold">Short on Cash!</h3>
        </div>
        <p className="mt-2 text-sm font-semibold">
          You owe <span className="font-mono-num text-rose-700">{formatINR(debt.amount)}</span> ({debt.reason}).
          Current cash: <span className="font-mono-num">{formatINR(player.cash)}</span>.
        </p>

        {owned.length > 0 && (
          <div className="mt-3 max-h-40 space-y-1.5 overflow-y-auto rounded-2xl border-2 border-[#140d2b] bg-white p-2.5">
            <p className="text-[10px] font-black text-slate-500 uppercase">
              Tap a property to sell buildings / mortgage:
            </p>
            {owned.map((idx) => {
              const s = BOARD_SPACES[idx];
              const p = state.properties[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onOpenDeed(idx)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3 py-1.5 text-left text-xs font-bold hover:bg-amber-50"
                >
                  <span>{s.name}</span>
                  <span className="text-[10px] text-slate-500">
                    {p.mortgaged ? 'Mortgaged' : p.hotel ? 'Hotel' : `${p.houses}H · Mort ${formatINR(s.mortgageValue ?? 0)}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex flex-col gap-2">
          <button
            type="button"
            disabled={!canPay}
            onClick={onSettle}
            className="pop-btn w-full bg-emerald-400 py-2.5 text-sm text-[#140d2b]"
          >
            Pay {formatINR(debt.amount)} Now
          </button>
          <button
            type="button"
            onClick={onBankrupt}
            className="pop-btn w-full bg-rose-500 py-2.5 text-sm text-white"
          >
            Declare Bankruptcy {maxPossible < debt.amount ? '(Required)' : ''}
          </button>
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// TRADE CENTER MODAL
// =====================================================================
export const TradeModal: React.FC<{
  open: boolean;
  state: GameState;
  fromPlayerId: string;
  onClose: () => void;
  onPropose: (payload: {
    toPlayerId: string;
    offerCash: number;
    offerProperties: number[];
    offerJailCards: number;
    requestCash: number;
    requestProperties: number[];
    requestJailCards: number;
  }) => void;
}> = ({ open, state, fromPlayerId, onClose, onPropose }) => {
  const others = state.players.filter((p) => !p.bankrupt && p.id !== fromPlayerId);
  const [targetId, setTargetId] = useState(others[0]?.id ?? '');
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerProps, setOfferProps] = useState<number[]>([]);
  const [reqProps, setReqProps] = useState<number[]>([]);

  useEffect(() => {
    if (open && !others.some((o) => o.id === targetId)) {
      setTargetId(others[0]?.id ?? '');
    }
  }, [open, others, targetId]);

  if (!open || others.length === 0) return null;
  const me = state.players.find((p) => p.id === fromPlayerId);
  const target = others.find((o) => o.id === targetId) ?? others[0];
  if (!me || !target) return null;

  const myUnimproved = getPlayerOwnedIndices(state, me.id).filter(
    (i) => state.properties[i].houses === 0 && !state.properties[i].hotel,
  );
  const theirUnimproved = getPlayerOwnedIndices(state, target.id).filter(
    (i) => state.properties[i].houses === 0 && !state.properties[i].hotel,
  );

  const toggle = (arr: number[], setArr: (v: number[]) => void, idx: number) => {
    setArr(arr.includes(idx) ? arr.filter((x) => x !== idx) : [...arr, idx]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs" onClick={onClose}>
      <div className="pop-card-lg w-full max-w-xl bg-[#fff8ea] p-5 text-[#140d2b]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h3 className="font-display flex items-center gap-2 text-2xl font-extrabold">
            <Handshake className="h-6 w-6 text-indigo-600" /> Trade Desk
          </h3>
          <button type="button" onClick={onClose} className="pop-btn bg-white p-1.5">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3">
          <label className="text-xs font-black uppercase">Trade With:</label>
          <select
            value={target.id}
            onChange={(e) => {
              setTargetId(e.target.value);
              setReqProps([]);
            }}
            className="pop-card-sm mt-1 w-full bg-white px-3 py-2 text-sm font-bold"
          >
            {others.map((o) => (
              <option key={o.id} value={o.id}>
                {TOKEN_META[o.token].emoji} {o.name} ({formatINR(o.cash)})
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="pop-card-sm bg-emerald-50 p-3">
            <p className="text-xs font-black text-emerald-900 uppercase">You Give ({formatINR(me.cash)})</p>
            <input
              type="number"
              min={0}
              max={me.cash}
              step={100}
              value={offerCash}
              onChange={(e) => setOfferCash(Math.max(0, Math.min(me.cash, Number(e.target.value) || 0)))}
              placeholder="Cash ₹"
              className="mt-2 w-full rounded-xl border-2 border-[#140d2b] bg-white px-3 py-1.5 text-sm font-bold"
            />
            <div className="mt-2 max-h-28 space-y-1 overflow-y-auto">
              {myUnimproved.length === 0 ? (
                <p className="text-[11px] text-slate-500">No unimproved properties</p>
              ) : (
                myUnimproved.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggle(offerProps, setOfferProps, idx)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-xs font-bold ${
                      offerProps.includes(idx) ? 'border-[#140d2b] bg-emerald-300' : 'border-slate-300 bg-white'
                    }`}
                  >
                    <span>{BOARD_SPACES[idx].name}</span>
                    {offerProps.includes(idx) && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="pop-card-sm bg-sky-50 p-3">
            <p className="text-xs font-black text-sky-900 uppercase">You Receive ({formatINR(target.cash)})</p>
            <input
              type="number"
              min={0}
              max={target.cash}
              step={100}
              value={requestCash}
              onChange={(e) => setRequestCash(Math.max(0, Math.min(target.cash, Number(e.target.value) || 0)))}
              placeholder="Cash ₹"
              className="mt-2 w-full rounded-xl border-2 border-[#140d2b] bg-white px-3 py-1.5 text-sm font-bold"
            />
            <div className="mt-2 max-h-28 space-y-1 overflow-y-auto">
              {theirUnimproved.length === 0 ? (
                <p className="text-[11px] text-slate-500">No unimproved properties</p>
              ) : (
                theirUnimproved.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggle(reqProps, setReqProps, idx)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2 py-1 text-xs font-bold ${
                      reqProps.includes(idx) ? 'border-[#140d2b] bg-sky-300' : 'border-slate-300 bg-white'
                    }`}
                  >
                    <span>{BOARD_SPACES[idx].name}</span>
                    {reqProps.includes(idx) && <Check className="h-3.5 w-3.5" />}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            onPropose({
              toPlayerId: target.id,
              offerCash,
              offerProperties: offerProps,
              offerJailCards: 0,
              requestCash,
              requestProperties: reqProps,
              requestJailCards: 0,
            });
            setOfferCash(0);
            setRequestCash(0);
            setOfferProps([]);
            setReqProps([]);
            onClose();
          }}
          className="pop-btn mt-4 w-full bg-amber-300 py-3 text-sm text-[#140d2b]"
        >
          Send Trade Offer to {target.name}
        </button>
      </div>
    </div>
  );
};

// =====================================================================
// INCOMING TRADE OFFER BANNER
// =====================================================================
export const IncomingTradeBanner: React.FC<{
  state: GameState;
  canRespond: boolean;
  onRespond: (accept: boolean) => void;
}> = ({ state, canRespond, onRespond }) => {
  const trade = state.activeTrade;
  if (!trade || trade.status !== 'pending' || !canRespond) return null;
  const from = state.players.find((p) => p.id === trade.fromPlayerId);
  const to = state.players.find((p) => p.id === trade.toPlayerId);
  if (!from || !to) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg animate-card-pop">
      <div className="pop-card-lg bg-gradient-to-r from-amber-200 via-yellow-200 to-emerald-200 p-4 text-[#140d2b]">
        <p className="font-display text-sm font-extrabold">
          🤝 Trade Offer: {from.name} → {to.name}
        </p>
        <p className="mt-1 text-xs font-semibold">
          Gives {formatINR(trade.offerCash)}
          {trade.offerProperties.length > 0 && ` + ${trade.offerProperties.map((i) => BOARD_SPACES[i].name).join(', ')}`}
          {' · '}Wants {formatINR(trade.requestCash)}
          {trade.requestProperties.length > 0 && ` + ${trade.requestProperties.map((i) => BOARD_SPACES[i].name).join(', ')}`}
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => onRespond(true)} className="pop-btn flex-1 bg-emerald-400 py-2 text-xs">
            Accept Deal
          </button>
          <button type="button" onClick={() => onRespond(false)} className="pop-btn flex-1 bg-rose-400 py-2 text-xs text-white">
            Decline
          </button>
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// VICTORY CELEBRATION MODAL
// =====================================================================
export const VictoryModal: React.FC<{
  state: GameState;
  onRematch: () => void;
  onReturnLobby: () => void;
}> = ({ state, onRematch, onReturnLobby }) => {
  useEffect(() => {
    if (state.phase !== 'GAME_OVER') return;
    try {
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.55 } });
      const t = setTimeout(() => confetti({ particleCount: 90, spread: 120, origin: { y: 0.4 } }), 650);
      return () => clearTimeout(t);
    } catch {
      return undefined;
    }
  }, [state.phase]);

  if (state.phase !== 'GAME_OVER') return null;
  const ranked = [...state.players]
    .map((p) => ({ player: p, worth: calculateNetWorth(state, p.id) }))
    .sort((a, b) => (a.player.bankrupt ? 1 : 0) - (b.player.bankrupt ? 1 : 0) || b.worth - a.worth);
  const winner = ranked[0]?.player;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="animate-card-pop pop-card-lg w-full max-w-md bg-gradient-to-br from-amber-200 via-[#fff8ea] to-pink-200 p-6 text-center text-[#140d2b]">
        <Trophy className="mx-auto h-14 w-14 text-amber-600 drop-shadow" />
        <p className="mt-2 font-mono-num text-xs font-black tracking-widest uppercase">
          Match Over · {state.turnNumber} Turns
        </p>
        <h2 className="font-display mt-1 text-3xl font-extrabold">
          {winner ? `${winner.name} Wins!` : 'Game Finished!'}
        </h2>

        <div className="mt-4 space-y-2 text-left">
          {ranked.map((r, i) => (
            <div
              key={r.player.id}
              className="pop-card-sm flex items-center justify-between bg-white px-3.5 py-2 text-sm font-bold"
            >
              <span className="flex items-center gap-2">
                <span className="font-mono-num text-xs font-black">#{i + 1}</span>
                <span>{TOKEN_META[r.player.token].emoji}</span>
                <span>{r.player.name}</span>
              </span>
              <span className="font-mono-num text-emerald-700">
                {r.player.bankrupt ? 'BANKRUPT' : formatINR(r.worth)}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs font-bold text-emerald-800">
          <Sparkles className="mr-1 inline h-3.5 w-3.5" />
          Result saved to your Match History!
        </p>

        <div className="mt-5 flex gap-2.5">
          <button type="button" onClick={onRematch} className="pop-btn flex-1 bg-amber-300 py-3 text-sm">
            Play Again
          </button>
          <button type="button" onClick={onReturnLobby} className="pop-btn flex-1 bg-[#140d2b] py-3 text-sm text-white">
            Lobby
          </button>
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// CHANCE / COMMUNITY CHEST / JAIL FULL RULES MODAL
// =====================================================================
export const DeckRulesModal: React.FC<{
  topic: RulesPanelTopic | null;
  onChangeTopic: (topic: RulesPanelTopic) => void;
  onClose: () => void;
}> = ({ topic, onChangeTopic, onClose }) => {
  if (!topic) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-card-pop pop-card-lg flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#fff8ea] text-[#140d2b]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-[3px] border-[#140d2b] bg-[#140d2b] px-5 py-3.5 text-white">
          <h2 className="font-display text-xl font-extrabold">
            Rulebook: Chance, Chest &amp; Jail
          </h2>
          <button type="button" onClick={onClose} className="pop-btn bg-white p-1.5 text-[#140d2b]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Topic tabs */}
        <div className="grid grid-cols-3 border-b-[3px] border-[#140d2b] text-xs font-black uppercase">
          <button
            type="button"
            onClick={() => onChangeTopic('chance')}
            className={`py-2.5 ${topic === 'chance' ? 'bg-amber-300' : 'bg-amber-100/60 hover:bg-amber-200'}`}
          >
            🎲 Chance (12)
          </button>
          <button
            type="button"
            onClick={() => onChangeTopic('chest')}
            className={`border-x-[2.5px] border-[#140d2b] py-2.5 ${topic === 'chest' ? 'bg-sky-300' : 'bg-sky-100/60 hover:bg-sky-200'}`}
          >
            🎁 Chest (12)
          </button>
          <button
            type="button"
            onClick={() => onChangeTopic('jail')}
            className={`py-2.5 ${topic === 'jail' ? 'bg-rose-300' : 'bg-rose-100/60 hover:bg-rose-200'}`}
          >
            ⛓️ Jail Rules
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {topic === 'chance' && (
            <div className="grid gap-2 sm:grid-cols-2">
              {CHANCE_CARDS.map((c, idx) => (
                <div key={c.id} className="pop-card-sm bg-amber-100 p-3">
                  <p className="font-display text-xs font-extrabold">
                    {idx + 1}. {c.emoji} {c.title}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-700">{c.description}</p>
                </div>
              ))}
            </div>
          )}

          {topic === 'chest' && (
            <div className="grid gap-2 sm:grid-cols-2">
              {COMMUNITY_CHEST_CARDS.map((c, idx) => (
                <div key={c.id} className="pop-card-sm bg-sky-100 p-3">
                  <p className="font-display text-xs font-extrabold">
                    {idx + 1}. {c.emoji} {c.title}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-slate-700">{c.description}</p>
                </div>
              ))}
            </div>
          )}

          {topic === 'jail' && (
            <div className="space-y-3 text-sm font-semibold">
              <div className="pop-card-sm bg-rose-100 p-3.5">
                <p className="font-display text-base font-extrabold">How You Go to Jail (Space #9)</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs">
                  <li>Landing directly on the <strong>JAIL</strong> corner space by normal dice roll.</li>
                  <li>Drawing a <strong>&ldquo;Go Directly to JAIL&rdquo;</strong> Chance or Community Chest card.</li>
                  <li>Rolling <strong>3 consecutive doubles</strong> in one turn (speeding penalty — no START cash).</li>
                </ul>
              </div>
              <div className="pop-card-sm bg-emerald-100 p-3.5">
                <p className="font-display text-base font-extrabold">How to Get Out of Jail</p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs">
                  <li>Pay a <strong>₹500 fine</strong> to the Bank before rolling.</li>
                  <li>Use a <strong>Get Out of Jail Free</strong> card (from Chance or Community Chest).</li>
                  <li>Roll <strong>doubles</strong> on your turn (up to 3 tries; on the 3rd failed try you automatically pay ₹500 and move).</li>
                </ul>
              </div>
              <div className="pop-card-sm bg-amber-100 p-3.5">
                <p className="font-display text-base font-extrabold">Rent Rule While in Jail</p>
                <p className="mt-1 text-xs">
                  Following classic Indian Business rules, a jailed player collects only <strong>50% (half) rent</strong> when other players land on their properties!
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =====================================================================
// PROFILE & MATCH HISTORY MODAL
// =====================================================================
export const ProfileHistoryModal: React.FC<{
  open: boolean;
  user: UserAccount;
  onClose: () => void;
  onClearHistory: () => void;
  onSignOut: () => void;
}> = ({ open, user, onClose, onClearHistory, onSignOut }) => {
  if (!open) return null;
  const winRate =
    user.matchesPlayed > 0 ? Math.round((user.matchesWon / user.matchesPlayed) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs" onClick={onClose}>
      <div
        className="animate-card-pop pop-card-lg flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden bg-[#fff8ea] text-[#140d2b]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-[3px] border-[#140d2b] bg-gradient-to-r from-amber-300 via-orange-300 to-pink-300 px-5 py-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl border-[3px] border-[#140d2b] text-2xl shadow-[3px_3px_0_#140d2b]"
              style={{ backgroundColor: user.avatarColor }}
            >
              {TOKEN_META[user.preferredToken].emoji}
            </span>
            <div>
              <h2 className="font-display text-2xl font-extrabold leading-tight">{user.username}</h2>
              <p className="text-xs font-bold opacity-80">
                {user.email || 'Registered Tycoon'} · {winRate}% Win Rate
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="pop-btn bg-white p-2">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Lifetime KPIs (never erased!) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Played', value: user.matchesPlayed, color: 'bg-sky-200' },
              { label: 'Won', value: user.matchesWon, color: 'bg-emerald-200' },
              { label: 'Win Rate', value: `${winRate}%`, color: 'bg-amber-200' },
              { label: 'Best Worth', value: formatINR(user.bestNetWorth), color: 'bg-pink-200' },
            ].map((stat) => (
              <div key={stat.label} className={`pop-card-sm ${stat.color} p-3 text-center`}>
                <p className="text-[10px] font-black tracking-wider uppercase opacity-75">{stat.label}</p>
                <p className="font-display mt-0.5 text-xl font-extrabold">{stat.value}</p>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <h3 className="font-display flex items-center gap-2 text-lg font-extrabold">
              <History className="h-5 w-5" /> Recent Match History ({user.history.length}/50)
            </h3>
            {user.history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex items-center gap-1 rounded-lg border-2 border-[#140d2b] bg-rose-100 px-2.5 py-1 text-[11px] font-bold hover:bg-rose-200"
                title="Deletes detailed logs to save storage, while keeping Played & Won counters!"
              >
                <Trash2 className="h-3 w-3" /> Clear Details (Keep Stats)
              </button>
            )}
          </div>

          {user.history.length === 0 ? (
            <div className="pop-card-sm bg-white p-6 text-center text-sm font-semibold text-slate-600">
              <Coins className="mx-auto mb-2 h-8 w-8 text-amber-500" />
              No detailed matches recorded yet — finish a game to fill your trophy book!
            </div>
          ) : (
            <div className="space-y-2">
              {user.history.map((m) => (
                <div
                  key={m.id}
                  className="pop-card-sm flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 text-xs"
                >
                  <div>
                    <p className="flex items-center gap-2 font-extrabold">
                      <span
                        className={`rounded-md border border-[#140d2b] px-2 py-0.5 text-[10px] font-black ${
                          m.won ? 'bg-emerald-300' : 'bg-slate-200'
                        }`}
                      >
                        {m.won ? '🏆 WON' : `#${m.placement}`}
                      </span>
                      <span className="uppercase">{m.mode.replace('-', ' ')}</span>
                      {m.roomCode && <span className="font-mono-num text-indigo-700">({m.roomCode})</span>}
                    </p>
                    <p className="mt-1 font-medium text-slate-600">
                      {new Date(m.playedAt).toLocaleString()} · {m.turns} turns · {m.durationMinutes}m · vs{' '}
                      {m.players.filter((p) => !p.isMe).map((p) => p.name).join(', ')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-num text-sm font-extrabold text-emerald-700">
                      {formatINR(m.myNetWorth)}
                    </p>
                    <p className="text-[10px] font-bold text-slate-500">
                      {m.myProperties} properties
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end border-t-2 border-dashed border-slate-300 pt-3">
            <button type="button" onClick={onSignOut} className="pop-btn bg-rose-400 px-4 py-2 text-xs text-white">
              Sign Out / Switch Account
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
