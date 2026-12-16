import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const PREFERRED_LOCALES = ['es-co', 'es-mx', 'es-es', 'es-419', 'es'];

function cancelSpeech(synth: SpeechSynthesis) {
  try {
    synth.cancel();
  } catch {
    // La función opcional de voz no debe bloquear el chat de texto.
  }
}

function selectSpanishVoice(
  available: SpeechSynthesisVoice[],
): SpeechSynthesisVoice | undefined {
  for (const locale of PREFERRED_LOCALES) {
    const exact = available.find(
      (voice) => voice.lang.toLowerCase() === locale,
    );
    if (exact) return exact;
  }
  return available.find((voice) =>
    voice.lang.toLowerCase().startsWith('es'),
  );
}

function splitIntoSentences(text: string): string[] {
  const raw = text
    .split(/(?<=[.!?。\n])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (raw.length === 0) return [text.trim()].filter(Boolean);

  const chunks: string[] = [];
  let buffer = '';
  for (const part of raw) {
    if (buffer && buffer.length + 1 + part.length > 180) {
      chunks.push(buffer);
      buffer = part;
    } else {
      buffer = buffer ? `${buffer} ${part}` : part;
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export function useAnswerSpeech() {
  const supported =
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance === 'function';
  const voices = useRef<SpeechSynthesisVoice[]>([]);
  const activeRun = useRef(0);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const [reading, setReading] = useState<number | null>(null);
  const [speechTick, setSpeechTick] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!supported) return;
    const synth = window.speechSynthesis;
    const loadVoices = () => {
      try {
        voices.current = synth.getVoices();
      } catch {
        voices.current = [];
      }
    };
    loadVoices();
    synth.addEventListener('voiceschanged', loadVoices);
    return () => {
      activeRun.current += 1;
      current.current = null;
      synth.removeEventListener('voiceschanged', loadVoices);
      cancelSpeech(synth);
    };
  }, [supported]);

  const stop = useCallback(() => {
    activeRun.current += 1;
    current.current = null;
    if (supported) cancelSpeech(window.speechSynthesis);
    setReading(null);
  }, [supported]);

  const read = useCallback(
    (id: number, answer: string) => {
      if (!supported) return;
      stop();
      setError(null);
      const chunks = splitIntoSentences(answer);
      if (chunks.length === 0) return;

      const runId = activeRun.current;
      const voice = selectSpanishVoice(voices.current);
      setReading(id);

      const speakAt = (index: number) => {
        if (activeRun.current !== runId) return;
        const chunk = chunks[index];
        if (!chunk) {
          current.current = null;
          setReading(null);
          return;
        }
        try {
          const utterance = new window.SpeechSynthesisUtterance(chunk);
          utterance.lang = voice?.lang ?? 'es-CO';
          if (voice) utterance.voice = voice;
          utterance.onboundary = () => {
            if (activeRun.current !== runId) return;
            setSpeechTick((tick) => tick + 1);
          };
          utterance.onend = () => {
            if (activeRun.current !== runId) return;
            speakAt(index + 1);
          };
          utterance.onerror = () => {
            if (activeRun.current !== runId) return;
            current.current = null;
            setReading(null);
            setError(
              'No se pudo leer la respuesta. El texto sigue disponible.',
            );
          };
          current.current = utterance;
          window.speechSynthesis.speak(utterance);
        } catch {
          current.current = null;
          setReading(null);
          setError('No se pudo leer la respuesta. El texto sigue disponible.');
        }
      };

      speakAt(0);
    },
    [supported, stop],
  );

  return useMemo(
    () => ({ supported, reading, speechTick, error, read, stop }),
    [supported, reading, speechTick, error, read, stop],
  );
}
