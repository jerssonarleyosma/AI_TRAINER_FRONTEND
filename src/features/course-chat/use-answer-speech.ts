import { useEffect, useRef, useState } from 'react';

function cancelSpeech(synth: SpeechSynthesis) {
  try {
    synth.cancel();
  } catch {
    // La función opcional de voz no debe bloquear el chat de texto.
  }
}

export function useAnswerSpeech() {
  const supported =
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance === 'function';
  const voices = useRef<SpeechSynthesisVoice[]>([]);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const [reading, setReading] = useState<number | null>(null);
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
      current.current = null;
      synth.removeEventListener('voiceschanged', loadVoices);
      cancelSpeech(synth);
    };
  }, [supported]);

  function stop() {
    current.current = null;
    if (supported) cancelSpeech(window.speechSynthesis);
    setReading(null);
  }

  function read(id: number, answer: string) {
    if (!supported) return;
    stop();
    setError(null);
    try {
      const utterance = new window.SpeechSynthesisUtterance(answer);
      const voice = voices.current.find((item) =>
        item.lang.toLowerCase().startsWith('es'),
      );
      utterance.lang = voice?.lang ?? 'es';
      if (voice) utterance.voice = voice;
      const finish = () => {
        if (current.current !== utterance) return;
        current.current = null;
        setReading(null);
      };
      utterance.onend = finish;
      utterance.onerror = () => {
        if (current.current !== utterance) return;
        finish();
        setError('No se pudo leer la respuesta. El texto sigue disponible.');
      };
      current.current = utterance;
      setReading(id);
      window.speechSynthesis.speak(utterance);
    } catch {
      current.current = null;
      setReading(null);
      setError('No se pudo leer la respuesta. El texto sigue disponible.');
    }
  }

  return { supported, reading, error, read, stop };
}
