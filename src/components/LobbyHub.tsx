import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Globe2,
  History,
  Link2,
  LogOut,
  Play,
  Plus,
  Settings2,
  Share2,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { PLAYER_PALETTE, TOKEN_META } from '@/game/boardData';
import type { GameSettings, TokenId, UserAccount } from '@/game/types';
import { buildInviteUrl, type LobbyPlayer } from '@/services/multiplayer';

export const LobbyHub: React.FC<{
  user: UserAccount;
  settings: GameSettings;
  onChangeSettings: (s: GameSettings) => void;
  onStartSolo: (botCount: number, difficulty: 'chill' | 'shark') => void;
  onStartLocalPass: (players: { name: string; token: TokenId; avatarColor: string }[]) => void;
  onCreateOnlineRoom: () => void;
  onJoinOnlineRoom: (code: string) => void;
  activeRoom: {
    roomCode: string;
    role: 'host' | 'guest';
    status: 'connecting' | 'connected' | 'error' | 'closed';
    statusDetail: string;
    players: LobbyPlayer[];
  } | null;
  onAddBotToRoom: () => void;
  onRemoveLobbyPlayer: (id: string) => void;
  onStartOnlineMatch: () => void;
  onLeaveRoom: () => void;
  onOpenHistory: () => void;
  onSignOut: () => void;
}> = ({
  user,
  settings,
  onChangeSettings,
  onStartSolo,
  onStartLocalPass,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  activeRoom,
  onAddBotToRoom,
  onRemoveLobbyPlayer,
  onStartOnlineMatch,
  onLeaveRoom,
  onOpenHistory,
  onSignOut,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  // Mode 2: Play with Computer (total players 2, 3, or 4)
  const [totalCompPlayers, setTotalCompPlayers] = useState<2 | 3 | 4>(4);
  const [difficulty, setDifficulty] = useState<'chill' | 'shark'>('shark');

  // Mode 3: Offline 2-4 players on single computer
  const [localNames, setLocalNames] = useState<string[]>([user.username, 'Player 2']);

  const winRate =
    user.matchesPlayed > 0 ? Math.round((user.matchesWon / user.matchesPlayed) * 100) : 0;

  const copyInvite = async (code: string) => {
    const url = buildInviteUrl(code);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this invite link:', url);
    }
  };

  const shareInvite = async (code: string) => {
    const url = buildInviteUrl(code);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my Vyapaar Royale match!',
          text: `Click to join Room ${code} and play Indian Business Online!`,
          url,
        });
      } catch {
        // user cancelled
      }
    } else {
      void copyInvite(code);
    }
  };

  return (
    <div className="bg-funky-dots flex min-h-dvh flex-col p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6">
        {/* Top Brand + Career Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="pop-card-sm flex h-12 w-12 -rotate-3 items-center justify-center bg-gradient-to-br from-amber-300 to-orange-400 text-2xl">
              🎲
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white drop-shadow-[3px_3px_0_#140d2b] sm:text-3xl">
                VYAPAAR ROYALE
              </h1>
              <p className="text-xs font-bold text-amber-200/90">
                Classic 36-Space Indian Business · Choose Your Mode
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setRulesOpen((o) => !o)}
              className="pop-btn inline-flex items-center gap-1.5 bg-violet-200 px-3 py-2 text-xs text-[#140d2b]"
            >
              <Settings2 className="h-3.5 w-3.5" /> Rules
            </button>
            <button
              type="button"
              onClick={onOpenHistory}
              className="pop-btn inline-flex items-center gap-2 bg-[#fff8ea] px-3.5 py-2 text-xs text-[#140d2b]"
            >
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#140d2b] text-xs"
                style={{ backgroundColor: user.avatarColor }}
              >
                {TOKEN_META[user.preferredToken].emoji}
              </span>
              <span className="font-extrabold">{user.username}</span>
              <span className="rounded-md bg-emerald-200 px-1.5 py-0.5 font-mono-num text-[10px]">
                {user.matchesWon}W / {user.matchesPlayed}P ({winRate}%)
              </span>
              <History className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="pop-btn bg-rose-400 px-3 py-2 text-xs text-white"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Collapsible House Rules Bar */}
        {rulesOpen && (
          <div className="pop-card flex flex-wrap items-center justify-between gap-3 bg-[#fff8ea] px-5 py-3 text-xs font-bold text-[#140d2b]">
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={settings.requireOneLapToBuy}
                onChange={(e) => onChangeSettings({ ...settings, requireOneLapToBuy: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>Require 1 lap past START before buying</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={settings.restHouseSkipsTurn}
                onChange={(e) => onChangeSettings({ ...settings, restHouseSkipsTurn: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>Rest House skips next turn</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={settings.enableAuctions}
                onChange={(e) => onChangeSettings({ ...settings, enableAuctions: e.target.checked })}
                className="h-4 w-4 accent-indigo-600"
              />
              <span>Bank Auctions on decline</span>
            </label>
          </div>
        )}

        {/* ACTIVE ONLINE ROOM LOBBY */}
        {activeRoom ? (
          <div className="pop-card-lg bg-[#fff8ea] p-6 text-[#140d2b]">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="pop-card-sm inline-flex items-center gap-1.5 bg-emerald-300 px-3 py-0.5 font-mono-num text-[11px] font-black uppercase">
                  <Globe2 className="h-3.5 w-3.5" />
                  {activeRoom.role === 'host' ? 'Host Room' : 'Joined Room'} · {activeRoom.status}
                </span>
                <h2 className="font-display mt-2 text-3xl font-extrabold">
                  Room Code: <span className="font-mono-num text-indigo-700">{activeRoom.roomCode}</span>
                </h2>
                <p className="mt-1 text-xs font-semibold text-slate-600">{activeRoom.statusDetail}</p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void copyInvite(activeRoom.roomCode)}
                  className="pop-btn inline-flex items-center gap-1.5 bg-amber-300 px-4 py-2.5 text-xs"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copied!' : 'Copy Invite Link'}
                </button>
                <button
                  type="button"
                  onClick={() => void shareInvite(activeRoom.roomCode)}
                  className="pop-btn inline-flex items-center gap-1.5 bg-sky-300 px-4 py-2.5 text-xs"
                >
                  <Share2 className="h-4 w-4" /> Share
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="pop-btn bg-rose-400 px-4 py-2.5 text-xs text-white"
                >
                  Leave Room
                </button>
              </div>
            </div>

            <div className="pop-card-sm mt-4 flex items-center gap-2 bg-white px-3 py-2 text-xs">
              <Link2 className="h-4 w-4 shrink-0 text-indigo-600" />
              <span className="truncate font-mono-num font-bold text-slate-700">
                {buildInviteUrl(activeRoom.roomCode)}
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {activeRoom.players.map((p) => (
                <div key={p.id} className="pop-card-sm flex items-center justify-between bg-white p-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#140d2b] text-xl"
                      style={{ backgroundColor: p.avatarColor }}
                    >
                      {TOKEN_META[p.token].emoji}
                    </span>
                    <div>
                      <p className="font-display text-sm font-extrabold">
                        {p.name}{' '}
                        {p.isHost && (
                          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9px] font-black">
                            HOST
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500">
                        {p.isBot ? 'AI Bot' : 'Online Player'} · {TOKEN_META[p.token].label}
                      </p>
                    </div>
                  </div>
                  {activeRoom.role === 'host' && !p.isHost && (
                    <button
                      type="button"
                      onClick={() => onRemoveLobbyPlayer(p.id)}
                      className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-slate-300 pt-4">
              {activeRoom.role === 'host' ? (
                <>
                  <button
                    type="button"
                    disabled={activeRoom.players.length >= 6}
                    onClick={onAddBotToRoom}
                    className="pop-btn inline-flex items-center gap-1.5 bg-violet-300 px-4 py-2.5 text-xs"
                  >
                    <Bot className="h-4 w-4" /> Add AI Bot ({activeRoom.players.length}/6)
                  </button>
                  <button
                    type="button"
                    disabled={activeRoom.players.length < 2}
                    onClick={onStartOnlineMatch}
                    className="pop-btn inline-flex items-center gap-2 bg-gradient-to-r from-emerald-300 to-teal-300 px-6 py-3 text-sm"
                  >
                    <Play className="h-4 w-4" /> Start Online Match!
                  </button>
                </>
              ) : (
                <p className="text-sm font-bold text-indigo-700">
                  ⏳ Waiting for the host to start the game...
                </p>
              )}
            </div>
          </div>
        ) : (
          /* EXACTLY 3 CLEAN, BOLD GAME MODES */
          <div className="grid gap-5 lg:grid-cols-3">
            {/* MODE 1: Online With Friends */}
            <section className="pop-card-lg flex flex-col justify-between bg-gradient-to-br from-amber-300 via-yellow-200 to-orange-300 p-6 text-[#140d2b]">
              <div>
                <span className="pop-card-sm inline-flex items-center gap-1.5 bg-white px-3 py-1 text-[10px] font-black tracking-widest uppercase">
                  <Globe2 className="h-3.5 w-3.5 text-emerald-600" /> Mode 1 · Online
                </span>
                <h2 className="font-display mt-3 text-2xl font-extrabold leading-tight">
                  Play Online With Friends
                </h2>
                <p className="mt-2 text-xs font-semibold opacity-85">
                  Create a room &amp; share a one-click invite link, or enter a friend&apos;s code to join live.
                </p>
              </div>

              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  onClick={onCreateOnlineRoom}
                  className="pop-btn inline-flex w-full items-center justify-center gap-2 bg-[#140d2b] py-3 text-sm text-white"
                >
                  <Sparkles className="h-4 w-4 text-amber-300" /> Create Online Room
                </button>

                <div className="flex items-center gap-2">
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="IND-4829"
                    className="pop-card-sm min-w-0 flex-1 bg-white px-3 py-2.5 font-mono-num text-xs font-bold uppercase outline-none"
                  />
                  <button
                    type="button"
                    disabled={joinCode.trim().length < 4}
                    onClick={() => onJoinOnlineRoom(joinCode.trim())}
                    className="pop-btn shrink-0 bg-emerald-400 px-4 py-2.5 text-xs text-[#140d2b]"
                  >
                    Join →
                  </button>
                </div>
              </div>
            </section>

            {/* MODE 2: Play With Computer */}
            <section className="pop-card-lg flex flex-col justify-between bg-gradient-to-br from-emerald-300 via-teal-200 to-cyan-300 p-6 text-[#140d2b]">
              <div>
                <span className="pop-card-sm inline-flex items-center gap-1.5 bg-white px-3 py-1 text-[10px] font-black tracking-widest uppercase">
                  <Bot className="h-3.5 w-3.5 text-indigo-600" /> Mode 2 · Computer
                </span>
                <h2 className="font-display mt-3 text-2xl font-extrabold leading-tight">
                  Play With Computer
                </h2>
                <p className="mt-2 text-xs font-semibold opacity-85">
                  Pick the total number of players (you + smart AI bots) and jump straight into a full-screen match.
                </p>

                <div className="mt-4">
                  <label className="text-[11px] font-black tracking-wider uppercase">
                    Number of Players
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {([2, 3, 4] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setTotalCompPlayers(n)}
                        className={`pop-btn py-2 text-xs font-extrabold ${
                          totalCompPlayers === n ? 'bg-[#140d2b] text-white' : 'bg-white text-[#140d2b]'
                        }`}
                      >
                        {n} Players
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  {(['chill', 'shark'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setDifficulty(lvl)}
                      className={`pop-btn py-2 text-[11px] font-extrabold uppercase ${
                        difficulty === lvl ? 'bg-amber-300 text-[#140d2b]' : 'bg-white/80 text-[#140d2b]'
                      }`}
                    >
                      {lvl === 'chill' ? '😎 Chill AI' : '🦈 Shark AI'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStartSolo(totalCompPlayers - 1, difficulty)}
                className="pop-btn mt-5 w-full bg-amber-300 py-3 text-sm text-[#140d2b]"
              >
                <Play className="mr-1 inline h-4 w-4" /> Start ({totalCompPlayers}P vs AI)
              </button>
            </section>

            {/* MODE 3: 2-4 Players Single Computer Offline */}
            <section className="pop-card-lg flex flex-col justify-between bg-gradient-to-br from-pink-300 via-fuchsia-200 to-violet-300 p-6 text-[#140d2b]">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="pop-card-sm inline-flex items-center gap-1.5 bg-white px-3 py-1 text-[10px] font-black tracking-widest uppercase">
                    <Users className="h-3.5 w-3.5 text-pink-600" /> Mode 3 · Offline
                  </span>
                  {localNames.length < 4 && (
                    <button
                      type="button"
                      onClick={() => setLocalNames((n) => [...n, `Player ${n.length + 1}`])}
                      className="pop-btn inline-flex items-center gap-1 bg-white px-2.5 py-1 text-[11px]"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  )}
                </div>
                <h2 className="font-display mt-3 text-2xl font-extrabold leading-tight">
                  2–4 Players Offline
                </h2>
                <p className="mt-2 text-xs font-semibold opacity-85">
                  Pass-and-play on a single laptop or PC with 2 to 4 players — zero internet required.
                </p>

                <div className="mt-4 space-y-2">
                  {localNames.map((name, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span
                        className="h-7 w-7 shrink-0 rounded-full border-2 border-[#140d2b]"
                        style={{ backgroundColor: PLAYER_PALETTE[i % PLAYER_PALETTE.length] }}
                      />
                      <input
                        value={name}
                        onChange={(e) => {
                          const copy = [...localNames];
                          copy[i] = e.target.value;
                          setLocalNames(copy);
                        }}
                        className="pop-card-sm min-w-0 flex-1 bg-white px-2.5 py-1.5 text-xs font-bold outline-none"
                      />
                      {localNames.length > 2 && i > 0 && (
                        <button
                          type="button"
                          onClick={() => setLocalNames((n) => n.filter((_, idx) => idx !== i))}
                          className="rounded-lg bg-white/70 p-1 text-rose-700 hover:bg-rose-200"
                          aria-label="Remove player"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const tokens = Object.keys(TOKEN_META) as TokenId[];
                  onStartLocalPass(
                    localNames.slice(0, 4).map((n, i) => ({
                      name: n.trim() || `Player ${i + 1}`,
                      token: i === 0 ? user.preferredToken : tokens[(i + 1) % tokens.length],
                      avatarColor:
                        i === 0 ? user.avatarColor : PLAYER_PALETTE[i % PLAYER_PALETTE.length],
                    })),
                  );
                }}
                className="pop-btn mt-5 w-full bg-[#140d2b] py-3 text-sm text-white"
              >
                <Play className="mr-1 inline h-4 w-4 text-pink-300" /> Start Local ({localNames.length}P)
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
};
