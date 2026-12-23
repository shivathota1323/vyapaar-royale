import React, { useState } from 'react';
import { Sparkles, UserPlus, LogIn } from 'lucide-react';
import { PLAYER_PALETTE, TOKEN_META } from '@/game/boardData';
import type { TokenId, UserAccount } from '@/game/types';
import { registerAccount, signInAccount } from '@/services/authStorage';

export const AuthGate: React.FC<{
  pendingInviteRoom: string | null;
  onAuthenticated: (user: UserAccount) => void;
}> = ({ pendingInviteRoom, onAuthenticated }) => {
  const [mode, setMode] = useState<'register' | 'signin'>('register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [avatarColor, setAvatarColor] = useState(PLAYER_PALETTE[0]);
  const [token, setToken] = useState<TokenId>('rickshaw');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'register') {
      const res = registerAccount({ username, email, pin, avatarColor, preferredToken: token });
      if (!res.ok || !res.account) {
        setError(res.error ?? 'Could not register.');
        return;
      }
      onAuthenticated(res.account);
    } else {
      const res = signInAccount(username, pin);
      if (!res.ok || !res.account) {
        setError(res.error ?? 'Could not sign in.');
        return;
      }
      onAuthenticated(res.account);
    }
  };

  return (
    <div className="bg-funky-dots flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Funky Brand Header */}
        <div className="mb-6 text-center">
          <div className="animate-sticker pop-card-sm inline-flex items-center gap-2 bg-amber-300 px-4 py-1 text-xs font-black tracking-[0.18em] text-[#140d2b] uppercase">
            <Sparkles className="h-3.5 w-3.5" /> Classic 36-Space Indian Business
          </div>
          <h1 className="font-display mt-3 text-5xl font-extrabold tracking-tight text-white drop-shadow-[5px_5px_0_#140d2b] sm:text-6xl">
            VYAPAAR ROYALE
          </h1>
          <p className="mt-2 text-sm font-semibold text-amber-100/90">
            Buy Mumbai. Own Air India. Bankrupt your friends. Track every win!
          </p>
        </div>

        {pendingInviteRoom && (
          <div className="pop-card mb-4 bg-gradient-to-r from-emerald-300 to-cyan-300 px-4 py-3 text-center text-sm font-extrabold text-[#140d2b]">
            🎉 You&apos;re invited to Online Room{' '}
            <span className="font-mono-num rounded bg-white px-2 py-0.5">{pendingInviteRoom}</span>!
            Register or sign in below to jump straight in.
          </div>
        )}

        <form onSubmit={handleSubmit} className="pop-card-lg bg-[#fff8ea] p-6 text-[#140d2b] sm:p-8">
          <div className="grid grid-cols-2 gap-2 rounded-2xl border-[2.5px] border-[#140d2b] bg-amber-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-extrabold transition ${
                mode === 'register'
                  ? 'border-2 border-[#140d2b] bg-amber-300 shadow-[2px_2px_0_#140d2b]'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              <UserPlus className="h-4 w-4" /> Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-extrabold transition ${
                mode === 'signin'
                  ? 'border-2 border-[#140d2b] bg-sky-300 shadow-[2px_2px_0_#140d2b]'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              <LogIn className="h-4 w-4" /> Sign In
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            <div>
              <label className="text-xs font-black tracking-wider uppercase">Tycoon Name *</label>
              <input
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g., Shiva, Aarav, Priya"
                className="pop-card-sm mt-1 w-full bg-white px-3.5 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="text-xs font-black tracking-wider uppercase">
                  Email <span className="font-semibold opacity-60">(optional)</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="pop-card-sm mt-1 w-full bg-white px-3.5 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-black tracking-wider uppercase">PIN / Passcode (4+ chars) *</label>
              <input
                required
                type="password"
                minLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••"
                className="pop-card-sm mt-1 w-full bg-white px-3.5 py-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            {mode === 'register' && (
              <>
                <div>
                  <label className="text-xs font-black tracking-wider uppercase">Pick Your Game Token</label>
                  <div className="mt-1.5 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {(Object.keys(TOKEN_META) as TokenId[]).map((tid) => (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => setToken(tid)}
                        className={`flex flex-col items-center rounded-xl border-2 p-2 text-center transition ${
                          token === tid
                            ? 'border-[#140d2b] bg-amber-300 shadow-[3px_3px_0_#140d2b]'
                            : 'border-[#140d2b]/30 bg-white hover:bg-amber-50'
                        }`}
                      >
                        <span className="text-2xl">{TOKEN_META[tid].emoji}</span>
                        <span className="mt-0.5 text-[9px] font-black">{TOKEN_META[tid].label.split(' ')[0]}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black tracking-wider uppercase">Signature Color</label>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {PLAYER_PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatarColor(c)}
                        style={{ backgroundColor: c }}
                        className={`h-8 w-8 rounded-full border-[2.5px] border-[#140d2b] transition ${
                          avatarColor === c ? 'scale-115 ring-3 ring-amber-400' : ''
                        }`}
                        aria-label={`Select color ${c}`}
                      />
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {error && (
            <p className="mt-4 rounded-xl border-2 border-rose-600 bg-rose-100 px-3 py-2 text-xs font-bold text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="pop-btn mt-6 w-full bg-gradient-to-r from-amber-300 via-orange-400 to-pink-400 py-3.5 text-base text-[#140d2b]"
          >
            {mode === 'register' ? '🚀 Register & Enter Game' : '🎲 Sign In & Play'}
          </button>

          <p className="mt-3 text-center text-[11px] font-semibold text-slate-600">
            Saves your <strong>Matches Played</strong>, <strong>Matches Won</strong> &amp; gameplay history on this device.
          </p>
        </form>
      </div>
    </div>
  );
};
