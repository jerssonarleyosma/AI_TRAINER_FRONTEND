import { useEffect, useState } from 'react';
import { Bot } from 'lucide-react';
import assistantImage from './ayudante.png';
import pensar from './pensando.png';
import escuchar from './escucha.png';

export type TrainerVisualState = 'idle' | 'listening' | 'thinking' | 'speaking';

const stateLabels: Record<
  TrainerVisualState,
  { text: string; pill: string; image: string }
> = {
  idle: {
    text: 'Listo',
    pill: 'border-white/40 bg-[#1E3A8A] text-[#DBEAFE]',
    image: assistantImage,
  },
  listening: {
    text: 'Escuchando…',
    pill: 'border-[#E85A2A] bg-[#E85A2A] text-white',
    image: escuchar,
  },
  thinking: {
    text: 'Pensando…',
    pill: 'border-[#93C5FD] bg-[#1E3A8A] text-white',
    image: pensar,
  },
  speaking: {
    text: 'Hablando…',
    pill: 'border-[#86EFAC] bg-[#166534] text-white',
    image: assistantImage,
  },
};

const speakingTransforms = [
  'scale-[1.01] translate-y-0 rotate-0',
  'scale-[1.03] -translate-y-0.5 -rotate-1',
  'scale-[1.02] translate-y-0 rotate-1',
  'scale-[1.04] -translate-y-1 rotate-0',
];

export function TrainerAvatar({
  state = 'idle',
  speechTick = 0,
}: {
  state?: TrainerVisualState;
  speechTick?: number;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [fallbackTick, setFallbackTick] = useState(0);
  const badge = stateLabels[state];
  const listening = state === 'listening';
  const speaking = state === 'speaking';
  const thinking = state === 'thinking';

  useEffect(() => {
    if (!speaking) return;
    const timer = setInterval(() => {
      setFallbackTick((tick) => tick + 1);
    }, 120);
    return () => clearInterval(timer);
  }, [speaking]);

  const frame = (speechTick + fallbackTick) % 4;
  const mouthOpen = speaking && (frame === 1 || frame === 3);

  return (
    <div
      data-listening={listening}
      data-trainer-state={state}
      className="flex w-full flex-row items-center justify-between gap-3 overflow-hidden rounded-xl border-2 border-[#0F172A] bg-[#13315C] p-2.5 shadow-[inset_0_0_24px_rgba(15,23,42,0.55)] lg:h-full lg:min-h-0 lg:flex-col lg:gap-0 lg:p-0"
    >
      {/* Escenario pizarra de aula con trazos educativos sutiles */}
      <div className="relative flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden lg:h-auto lg:w-auto lg:min-h-0 lg:flex-1 lg:px-2 lg:pt-3">
        <svg
          aria-hidden="true"
          viewBox="0 0 260 220"
          className="pointer-events-none absolute inset-0 hidden h-full w-full opacity-20 lg:block"
        >
          <path
            d="M18 34H86M18 48H64M190 28L234 52M194 56H240"
            stroke="#BFDBFE"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle
            cx="212"
            cy="92"
            r="16"
            stroke="#FDBA9A"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            fill="none"
          />
          <path
            d="M24 118C44 96 62 128 84 106"
            stroke="#BFDBFE"
            strokeWidth="1.8"
            strokeLinecap="round"
            fill="none"
          />
        </svg>

        <div
          className={`relative flex h-16 w-16 shrink-0 items-center justify-center transition-transform duration-100 ${
            imgFailed ? 'lg:h-32 lg:w-32' : 'lg:h-44 lg:w-44 xl:h-52 xl:w-52'
          } ${
            imgFailed
              ? ''
              : speaking
                ? speakingTransforms[frame]
                : thinking
                  ? 'animate-pulse'
                  : 'trainer-breathe'
          }`}
        >
          {listening && (
            <>
              <span
                data-animation-ring
                aria-hidden="true"
                className="trainer-wave pointer-events-none absolute left-1/2 top-1/2 z-0 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#E85A2A]/75 lg:h-52 lg:w-52"
              />
              <span
                data-animation-ring
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 z-0 h-28 w-28 -translate-x-1/2 -translate-y-1/2 animate-ping rounded-full border-2 border-[#E85A2A]/35 motion-reduce:animate-none lg:h-60 lg:w-60"
              />
            </>
          )}

          {speaking && (
            <span
              data-animation-ring
              aria-hidden="true"
              className="trainer-wave pointer-events-none absolute left-1/2 top-1/2 z-0 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#E85A2A]/55 bg-[#E85A2A]/10 lg:h-52 lg:w-52"
            />
          )}

          {imgFailed ? (
            <span
              aria-label="Formador Virtual IA"
              className="relative z-10 flex h-full w-full items-center justify-center rounded-full bg-[#DBEAFE] text-[#0D448C]"
            >
              <Bot className="h-8 w-8 lg:h-16 lg:w-16" aria-hidden />
            </span>
          ) : (
            <>
              <img
                src={badge.image}
                alt="Formador Virtual IA"
                onError={() => setImgFailed(true)}
                className="relative z-10 h-full w-full object-contain drop-shadow-[0_10px_18px_rgba(15,23,42,0.45)]"
              />
              {speaking && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-[31%] left-1/2 z-20 -translate-x-1/2 rounded-full bg-[#E85A2A] transition-all duration-75 ${
                    mouthOpen ? 'h-3 w-4.5 opacity-90' : 'h-1 w-3 opacity-60'
                  }`}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Repisa inferior de la pizarra */}
      <div className="flex shrink-0 items-center justify-center gap-2 rounded-lg border-2 border-[#E85A2A] bg-[#0F2A5C] px-3 py-1.5 lg:w-full lg:rounded-none lg:border-0 lg:border-t-4 lg:py-2">
        <span
          className={`inline-flex items-center rounded-full border px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] ${badge.pill}`}
        >
          {badge.text}
        </span>

        {speaking && (
          <div aria-hidden="true" className="flex h-4 items-end gap-1">
            <span className="trainer-eq-bar h-3 w-1 rounded-full bg-[#E85A2A]" />
            <span className="trainer-eq-bar h-4 w-1 rounded-full bg-[#E85A2A] [animation-delay:120ms]" />
            <span className="trainer-eq-bar h-2.5 w-1 rounded-full bg-[#E85A2A] [animation-delay:240ms]" />
            <span className="trainer-eq-bar h-4 w-1 rounded-full bg-[#E85A2A] [animation-delay:80ms]" />
          </div>
        )}
      </div>
    </div>
  );
}
