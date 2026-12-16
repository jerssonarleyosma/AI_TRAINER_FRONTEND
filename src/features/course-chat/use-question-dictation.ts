import { useCallback, useEffect, useRef, useState } from 'react';

// Tipos mínimos para la API estándar y su variante prefijada, sin dependencias.
export type DictationResultEvent = {
  results: ArrayLike<{
    isFinal?: boolean;
    [index: number]: { transcript: string } | undefined;
  }>;
};

export type DictationRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: DictationResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type RecognitionConstructor = new () => DictationRecognition;
type RecognitionWindow = Window & {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
};

function recognitionConstructor() {
  const browser = window as RecognitionWindow;
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

function detach(recognition: DictationRecognition) {
  recognition.onstart = null;
  recognition.onresult = null;
  recognition.onerror = null;
  recognition.onend = null;
}

function abort(recognition: DictationRecognition) {
  detach(recognition);
  try {
    recognition.abort();
  } catch {
    // Una API opcional no debe impedir continuar con la entrada de texto.
  }
}

function errorMessage(code: string) {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'No se concedió acceso al micrófono. Revisa el permiso del navegador o escribe tu pregunta.';
    case 'audio-capture':
      return 'No se pudo acceder al micrófono. Comprueba que esté conectado y disponible.';
    case 'no-speech':
      return 'No se detectó voz. Puedes volver a dictar o escribir tu pregunta.';
    case 'network':
      return 'El servicio de dictado no pudo conectarse. Puedes continuar escribiendo.';
    case 'language-not-supported':
      return 'El servicio de dictado no admite el idioma español en este dispositivo.';
    default:
      return 'No se pudo completar el dictado. El campo de texto sigue disponible.';
  }
}

export function useQuestionDictation() {
  const supported = typeof recognitionConstructor() === 'function';
  const current = useRef<DictationRecognition | null>(null);
  const latestText = useRef('');
  const finalized = useRef(false);
  const [phase, setPhase] = useState<
    'idle' | 'starting' | 'listening' | 'stopping'
  >('idle');
  const [error, setError] = useState<string | null>(null);

  const dispose = useCallback(() => {
    const recognition = current.current;
    current.current = null;
    if (recognition) abort(recognition);
  }, []);

  useEffect(() => dispose, [dispose]);

  function cancel() {
    finalized.current = true;
    latestText.current = '';
    dispose();
    setPhase('idle');
  }

  function start(
    draft: string,
    onTranscript: (text: string) => void,
    onFinalTranscript?: (finalText: string) => void,
  ) {
    const Constructor = recognitionConstructor();
    if (!Constructor || current.current) return;
    setError(null);
    latestText.current = '';
    finalized.current = false;

    const commitFinal = () => {
      if (finalized.current) return;
      const text = latestText.current.trim();
      if (!text) return;
      finalized.current = true;
      onFinalTranscript?.(text);
    };

    try {
      const recognition = new Constructor();
      current.current = recognition;
      recognition.lang = 'es-CO';
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.onstart = () => {
        if (current.current === recognition)
          setPhase((value) => (value === 'stopping' ? value : 'listening'));
      };
      recognition.onresult = (event) => {
        if (current.current !== recognition) return;
        const segments: string[] = [];
        let hasFinal = false;
        for (let index = 0; index < event.results.length; index += 1) {
          const item = event.results[index];
          const text = item?.[0]?.transcript;
          if (typeof text === 'string') segments.push(text);
          if (item?.isFinal) hasFinal = true;
        }
        const transcript = segments.join(' ').trim();
        if (!transcript) return;
        const separator = draft && !/\s$/.test(draft) ? ' ' : '';
        const combined = `${draft}${separator}${transcript}`;
        latestText.current = combined;
        onTranscript(combined);
        if (hasFinal && onFinalTranscript) {
          commitFinal();
          dispose();
          setPhase('idle');
        }
      };
      recognition.onerror = (event) => {
        if (current.current !== recognition) return;
        finalized.current = true;
        dispose();
        setPhase('idle');
        setError(errorMessage(event.error));
      };
      recognition.onend = () => {
        if (current.current !== recognition) return;
        current.current = null;
        detach(recognition);
        setPhase('idle');
        if (onFinalTranscript) commitFinal();
      };
      setPhase('starting');
      recognition.start();
    } catch {
      dispose();
      setPhase('idle');
      setError(
        'No se pudo iniciar el micrófono. Puedes continuar escribiendo.',
      );
    }
  }

  function stop() {
    if (!current.current) return;
    setPhase('stopping');
    try {
      current.current.stop();
    } catch {
      cancel();
      setError(
        'No se pudo finalizar el dictado. Revisa el texto antes de enviarlo.',
      );
    }
  }

  return {
    supported,
    phase,
    active: phase !== 'idle',
    error,
    start,
    stop,
    cancel,
  };
}
