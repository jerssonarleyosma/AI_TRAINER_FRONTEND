import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft,
  Award,
  CalendarDays,
  Check,
  ShieldCheck, } from 'lucide-react';
import { ApiError } from '../../../shared/api/errors';
import { createExamsApi } from '../api/exams-api';
import type { ExamAttempt } from '../api/contracts';
import { ExamError } from '../components/ExamError';
import { useAdvisorNames } from './use-advisor-names';


export function ExamCertificatePage() {
  const { attemptId = '' } = useParams();
  return <CertificateDetails key={attemptId} attemptId={attemptId} />;
}

function CertificateDetails({ attemptId }: { attemptId: string }) {
  const names = useAdvisorNames();
  const [api] = useState(createExamsApi);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [request, setRequest] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    void api
      .getAttempt(attemptId, abort.signal)
      .then((result) => {
        if (!abort.signal.aborted) setAttempt(result);
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted) {
          setError(
            failure instanceof ApiError ? failure : new ApiError('network'),
          );
        }
      });
    return () => abort.abort();
  }, [api, attemptId, request]);

  if (error) {
    return (
      <ExamError
        error={error}
        onRetry={() => {
          setError(null);
          setRequest((value) => value + 1);
        }}
      />
    );
  }
  if (!attempt) return <p role="status">Verificando resultado del examen…</p>;

  const isCertified = attempt.status === 'graded' && attempt.grade === 10;
  const advisorName =
    names.get(attempt.advisorId) ??
    'Nombre no disponible en el directorio autorizado';
  const completionDate = attempt.submittedAt
    ? new Date(attempt.submittedAt).toLocaleDateString('es-CO', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'No disponible';

  if (!isCertified) {
    return (
      <section
        aria-labelledby="certificate-unavailable-title"
        className="mx-auto w-full max-w-5xl rounded-[1.75rem] border border-border bg-white p-5 shadow-atento sm:p-8"
      >
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950 sm:p-8">
          <h1
            id="certificate-unavailable-title"
            className="text-2xl font-black tracking-tight"
          >
            Aún no estás certificado
          </h1>
          <p className="mt-3 max-w-2xl leading-relaxed">
            El certificado se habilita cuando el examen está calificado con una
            nota exacta de 10/10. Vuelve a presentar el examen para alcanzar la
            aprobación requerida.
          </p>
        </div>
        <Link
          to="/training/exams"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-atento-primary px-5 font-bold text-white transition hover:bg-atento-800 focus:outline-none focus:ring-4 focus:ring-atento-200"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Volver al historial
        </Link>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="certificate-title"
      className="mx-auto w-full max-w-6xl pt-4"
    >
      <article
        aria-label="Certificado de aprobación"
        className="relative isolate overflow-hidden rounded-[1.75rem] border-[3px] border-atento-950 bg-orange-50 px-5 py-7 text-center shadow-[8px_8px_0px_#141B3C] sm:px-10 sm:py-9 lg:px-16 lg:py-10 print:rounded-none print:border-2 print:shadow-none"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-[1.15rem] border border-atento-200 sm:inset-3"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0 h-24 w-24 rounded-br-[3rem] border-b-[3px] border-r-[3px] border-acento-400/70"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 h-24 w-24 rounded-tl-[3rem] border-l-[3px] border-t-[3px] border-atento-300/80"
        />
        <div className="relative mx-auto flex max-w-5xl flex-col items-center">
          <div className="flex items-center gap-3">
            <span className="h-px w-10 bg-orange-400 sm:w-20" />
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-atento-950 bg-orange-500 text-orange-100 shadow-[4px_4px_0px_#141B3C] sm:h-16 sm:w-16">
              <Award className="h-8 w-8 sm:h-9 sm:w-9" aria-hidden />
            </span>
            <span className="h-px w-10 bg-orange-400 sm:w-20" />
          </div>
          <p className="mt-4 font-mono text-[10px] font-bold uppercase tracking-[0.28em] text-acento-600 sm:text-xs">
            AI TRAINER
          </p>
          <h1
            id="certificate-title"
            className="mt-2 max-w-3xl text-3xl font-black uppercase leading-[1.05] tracking-[0.07em] text-atento-950 sm:text-4xl lg:text-5xl"
          >
            Certificado de aprobación
          </h1>
          <div className="my-5 h-1 w-20 rounded-full bg-acento-500 sm:my-6 sm:w-24" />
          <p className="text-base text-text-secondary sm:text-lg">
            AI TRAINER certifica que
          </p>
          <p className="mt-2 break-words text-2xl font-black tracking-tight text-atento-700 sm:text-3xl lg:text-4xl">
            {advisorName}
          </p>
          <p className="mt-3 text-sm leading-relaxed text-text-secondary sm:text-base">
            aprobó satisfactoriamente la evaluación final del curso
          </p>
          <p className="mt-2 break-words text-lg font-extrabold text-atento-950 sm:text-xl">
            {attempt.title}
          </p>

          <div className="mt-7 grid w-full items-stretch gap-3 border-y border-dashed border-atento-200 py-4 sm:grid-cols-2 sm:gap-4 sm:py-5">
            <div className="flex items-center gap-4 rounded-2xl ring-2 ring-blue-200 bg-blue-50 px-5 py-4 text-left">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-200 text-blue-700 shadow-sm">
                <Check className="h-5 w-5" strokeWidth={3} aria-hidden />
              </span>
              <div>
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-blue-700">
                  Resultado final
                </p>
                <p className="mt-0.5 text-xl font-black text-blue-950 sm:text-2xl">
                  10 / 10
                </p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-2xl ring-2 ring-blue-200 bg-blue-50 px-5 py-4 text-left">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-200 text-blue-700 shadow-sm">
                <CalendarDays className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-blue-700">
                  Fecha de aprobación
                </p>
                <p className="mt-0.5 break-words font-bold capitalize text-blue-950">
                  {completionDate}
                </p>
              </div>
            </div>
          </div>
          <p className="mt-4 flex max-w-2xl items-center justify-center gap-2 text-[11px] leading-relaxed text-text-secondary sm:text-xs">
            <ShieldCheck className="h-8 w-8 shrink-0 text-orange-500" aria-hidden />
            Este certificado visual se genera a partir del resultado registrado
            por AI TRAINER. El intento y la calificación se verifican en el
            sistema.
          </p>
        </div>
      </article>
    </section>
  );
}
