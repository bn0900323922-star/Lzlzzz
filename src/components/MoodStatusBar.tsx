import React from 'react';

export type MoodStage = 'unhappy' | 'calm' | 'clingy';

export interface MoodMeta {
  stage: MoodStage;
  label: '不开心' | '平淡' | '占有';
  hint: string;
  score: number;
}

const MOOD_STORAGE_KEY = 'xiaoshouji_load_mood_score_v1';

export function loadMoodScore(): number {
  try {
    const raw = localStorage.getItem(MOOD_STORAGE_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (Number.isFinite(n)) return Math.max(0, Math.min(100, Math.round(n)));
    }
  } catch {
    // ignore
  }
  return 58;
}

export function saveMoodScore(score: number): number {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  try {
    localStorage.setItem(MOOD_STORAGE_KEY, String(clamped));
  } catch {
    // ignore
  }
  return clamped;
}

export function getMoodMeta(score: number): MoodMeta {
  const s = Math.max(0, Math.min(100, Math.round(score)));
  if (s <= 33) {
    return {
      stage: 'unhappy',
      label: '不开心',
      hint: '有点闷闷不乐，快说点好听的哄哄他',
      score: s,
    };
  }
  if (s <= 66) {
    return {
      stage: 'calm',
      label: '平淡',
      hint: '安静待在屏幕里看着你',
      score: s,
    };
  }
  return {
    stage: 'clingy',
    label: '占有',
    hint: '只想牢牢看着你，随时把你留在身边',
    score: s,
  };
}

interface MoodStatusBarProps {
  score: number;
  characterName: string;
  compact?: boolean;
  mini?: boolean;
  onSelectPreset?: (nextScore: number) => void;
  onClickCard?: () => void;
}

const STAGES: Array<{ id: MoodStage; label: '不开心' | '平淡' | '占有'; presetScore: number }> = [
  { id: 'unhappy', label: '不开心', presetScore: 18 },
  { id: 'calm', label: '平淡', presetScore: 52 },
  { id: 'clingy', label: '占有', presetScore: 86 },
];

export const MoodStatusBar: React.FC<MoodStatusBarProps> = ({
  score,
  characterName,
  compact = false,
  mini = false,
  onSelectPreset,
  onClickCard,
}) => {
  const meta = getMoodMeta(score);

  if (mini) {
    return (
      <div
        onClick={onClickCard}
        role={onClickCard ? 'button' : undefined}
        tabIndex={onClickCard ? 0 : undefined}
        onKeyDown={
          onClickCard
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') onClickCard();
              }
            : undefined
        }
        title={`${characterName} 的心情：${meta.label} (${meta.score}%)`}
        className={`w-[152px] rounded-xl bg-white/88 backdrop-blur-md border border-zinc-300/80 shadow-xs px-2.5 py-1.5 space-y-1 ${
          onClickCard ? 'cursor-pointer active:scale-[0.98] transition-transform' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 leading-none">
          <div className="flex items-center gap-1 min-w-0">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-500 shrink-0" />
            <span className="text-[10px] font-bold text-zinc-700 truncate">
              {meta.label}
            </span>
          </div>
          <span className="text-[10px] font-extrabold text-zinc-600 tabular-nums shrink-0">
            {meta.score}%
          </span>
        </div>

        <div className="relative h-1.5 w-full rounded-full bg-zinc-200/95 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${Math.max(4, meta.score)}%`,
              background: 'linear-gradient(90deg, #D4D4D8 0%, #A1A1AA 50%, #71717A 100%)',
            }}
          />
          <span className="pointer-events-none absolute top-0 bottom-0 left-[33.33%] w-[1px] bg-white/80" />
          <span className="pointer-events-none absolute top-0 bottom-0 left-[66.66%] w-[1px] bg-white/80" />
        </div>

        <div className="flex items-center justify-between text-[9.5px] leading-none pt-0.5">
          {STAGES.map((st) => {
            const active = meta.stage === st.id;
            return (
              <span
                key={st.id}
                className={active ? 'text-zinc-900 font-extrabold' : 'text-zinc-400 font-medium'}
              >
                {st.label}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClickCard}
      role={onClickCard ? 'button' : undefined}
      tabIndex={onClickCard ? 0 : undefined}
      onKeyDown={
        onClickCard
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') onClickCard();
            }
          : undefined
      }
      className={`rounded-2xl bg-white/92 backdrop-blur-md border border-zinc-200/90 shadow-[0_2px_10px_rgba(24,24,27,0.06)] ${
        compact ? 'px-3 py-2 space-y-1.5' : 'px-4 py-3 space-y-2'
      } ${onClickCard ? 'cursor-pointer active:scale-[0.99] transition-transform' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-2 h-2 rounded-full bg-zinc-500 ring-2 ring-zinc-200 shrink-0" />
          <span className={`${compact ? 'text-[11px]' : 'text-xs'} font-bold text-zinc-800 truncate`}>
            {characterName} 的心情
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 text-[10.5px] font-extrabold">
            {meta.label}
          </span>
          <span className="text-[10.5px] font-bold text-zinc-500 tabular-nums">
            {meta.score}%
          </span>
        </div>
      </div>

      {/* Neutral Gray Progress Track */}
      <div className="relative h-2.5 w-full rounded-full bg-zinc-200/90 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out"
          style={{
            width: `${Math.max(4, meta.score)}%`,
            background: 'linear-gradient(90deg, #D4D4D8 0%, #A1A1AA 48%, #71717A 100%)',
          }}
        />
        {/* 3-stage subtle tick dividers */}
        <span className="pointer-events-none absolute top-0 bottom-0 left-[33.33%] w-[1px] bg-white/80" />
        <span className="pointer-events-none absolute top-0 bottom-0 left-[66.66%] w-[1px] bg-white/80" />
      </div>

      <div className="flex items-center justify-between text-[10px]">
        {STAGES.map((st) => {
          const active = meta.stage === st.id;
          return (
            <span
              key={st.id}
              className={active ? 'text-zinc-900 font-extrabold' : 'text-zinc-400 font-medium'}
            >
              {st.label}
            </span>
          );
        })}
      </div>

      {!compact && (
        <p className="text-[11px] text-zinc-500 leading-snug">{meta.hint}</p>
      )}
    </div>
  );
};
