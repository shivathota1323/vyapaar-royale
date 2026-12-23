import React from 'react';

const PIP_MAP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const DieFace: React.FC<{ value: number; rolling: boolean; doubles: boolean }> = ({
  value,
  rolling,
  doubles,
}) => {
  const pips = PIP_MAP[value] ?? PIP_MAP[1];
  return (
    <div
      className={`grid h-14 w-14 grid-cols-3 grid-rows-3 place-items-center rounded-2xl border-[3.5px] border-[#140d2b] p-2 transition sm:h-16 sm:w-16 ${
        rolling ? 'animate-dice-tumble' : ''
      } ${
        doubles
          ? 'bg-gradient-to-br from-amber-200 via-yellow-300 to-orange-300 shadow-[5px_5px_0_#140d2b,0_0_26px_rgba(250,204,21,0.85)]'
          : 'bg-gradient-to-br from-[#fffdf7] to-[#f1e6cd] shadow-[5px_5px_0_#140d2b]'
      }`}
    >
      {Array.from({ length: 9 }, (_, i) => {
        const show = pips.includes(i);
        return (
          <span
            key={i}
            className={`h-3 w-3 rounded-full transition sm:h-3.5 sm:w-3.5 ${
              show
                ? value === 1
                  ? 'bg-rose-600 shadow-inner'
                  : 'bg-[#140d2b]'
                : 'bg-transparent'
            }`}
          />
        );
      })}
    </div>
  );
};

export const Dice3D: React.FC<{
  dice: [number, number];
  rolling: boolean;
  showDoubles?: boolean;
}> = ({ dice, rolling, showDoubles = true }) => {
  const isDoubles = showDoubles && !rolling && dice[0] === dice[1];
  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="flex items-center gap-4">
        <DieFace value={dice[0]} rolling={rolling} doubles={isDoubles} />
        <DieFace value={dice[1]} rolling={rolling} doubles={isDoubles} />
      </div>
      <div className="h-5 flex items-center justify-center">
        {rolling ? (
          <span className="rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-black tracking-widest text-amber-200 uppercase">
            Rolling...
          </span>
        ) : isDoubles ? (
          <span className="pop-card-sm bg-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#140d2b] uppercase">
            ⚡ Doubles! Bonus Roll
          </span>
        ) : showDoubles ? (
          <span className="font-mono-num rounded-full bg-black/30 px-3 py-0.5 text-[11px] font-bold text-amber-100">
            Total: {dice[0] + dice[1]}
          </span>
        ) : null}
      </div>
    </div>
  );
};
