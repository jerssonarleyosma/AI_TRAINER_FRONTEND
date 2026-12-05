import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { Navigate } from 'react-router';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { TextField } from '../../../shared/ui/TextField';
import { SessionStatus } from '../components/SessionStatus';
import { loginInputSchema } from '../schemas/login';
import { useSession } from '../session/use-session';
import { ArrowRight, Bot, Lock, ShieldCheck, Sparkles } from 'lucide-react';

const loginBenefits: {
  icon: 'shield-check' | 'sparkles' | 'lock';
  text: string;
}[] = [
  {
    icon: 'shield-check',
    text: 'Verificación segura de sesión en cada acceso',
  },
  {
    icon: 'sparkles',
    text: 'Entrenamiento con IA adaptado a tu progreso',
  },
  {
    icon: 'lock',
    text: 'Tus credenciales viajan siempre protegidas',
  },
];

export function LoginPage() {
  const { state } = useSession();
  if (state.status === 'authenticated')
    return <Navigate to="/welcome" replace />;
  if (
    state.status === 'unavailable' ||
    (state.status === 'checking' && state.operation !== 'login')
  ) {
    return <SessionStatus />;
  }
  return <LoginForm />;
}

function LoginForm() {
  const { state, actions } = useSession();
  const passwordId = useId();
  const [errors, setErrors] = useState<{ email?: string; password?: string }>(
    {},
  );
  const [visiblePassword, setVisiblePassword] = useState(false);
  const [blockedUntil, setBlockedUntil] = useState(0);
  const submitting = useRef(false);
  const errorRegion = useRef<HTMLDivElement>(null);
  const pending = state.status === 'checking';
  const serverError = state.status === 'unauthenticated' ? state.error : null;
  const signedOut = state.status === 'unauthenticated' && state.signedOut;
  const csrfError = state.status === 'unauthenticated' ? state.csrfError : null;

  useEffect(() => {
    if (serverError) errorRegion.current?.focus();
  }, [serverError]);

  useEffect(() => {
    if (!blockedUntil) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const remaining = blockedUntil - Date.now();
      if (remaining <= 0) {
        setBlockedUntil(0);
        return;
      }
      timer = setTimeout(schedule, Math.min(remaining, 2_147_483_647));
    }
    // La actualización inicial sucede en el temporizador, no durante el efecto.
    timer = setTimeout(
      schedule,
      Math.min(Math.max(0, blockedUntil - Date.now()), 2_147_483_647),
    );
    return () => clearTimeout(timer);
  }, [blockedUntil]);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || pending || blockedUntil > Date.now()) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const parsed = loginInputSchema.safeParse({
      email: data.get('email'),
      password: data.get('password'),
    });
    if (!parsed.success) {
      const fields: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'email') fields.email ??= issue.message;
        if (issue.path[0] === 'password') fields.password ??= issue.message;
      }
      setErrors(fields);
      const field = form.elements.namedItem(
        fields.email ? 'email' : 'password',
      );
      if (field instanceof HTMLInputElement) field.focus();
      return;
    }
    setErrors({});
    submitting.current = true;
    const password = form.elements.namedItem('password');
    if (password instanceof HTMLInputElement) password.value = '';
    setVisiblePassword(false);
    try {
      await actions.login(parsed.data);
      const next = actions.getSnapshot();
      if (
        next.status === 'unauthenticated' &&
        next.error?.status === 429 &&
        next.error.retryAfterMs !== null
      ) {
        setBlockedUntil(Date.now() + next.error.retryAfterMs);
      }
    } finally {
      submitting.current = false;
    }
  }

  return (
    <div className="flex w-full flex-1 items-center bg-[#F4F7FB] bg-[linear-gradient(to_right,#DCE5F2_1px,transparent_1px),linear-gradient(to_bottom,#DCE5F2_1px,transparent_1px)] bg-size-[28px_28px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10 lg:py-12">
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-16">
        <section
          aria-labelledby="login-title"
          className="animate-fade-up w-full max-w-lg"
        >
          <div className="mb-8 inline-flex items-center gap-2.5 rounded-full border-2 border-atento-primary bg-white px-4 py-1.5 shadow-[3px_3px_0px_#0F172A]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#F26430] text-white">
              <Bot className="h-4 w-4" aria-hidden />
            </span>
            <span className="text-sm font-black tracking-[0.08em] text-atento-primary">
              AI Trainer
            </span>
            <span className="text-[#38BDF8]" aria-hidden>
              ✦
            </span>
            <span className="text-[#F26430]" aria-hidden>
              ✦
            </span>
          </div>
          <h1
            id="login-title"
            className="text-[2.5rem] font-black leading-[1.15] tracking-[-0.03em] text-atento-primary sm:text-[2.75rem]"
          >
            Bienvenido de nuevo
            <span className="mt-2 block text-[#F26430] underline decoration-[#F26430] decoration-[3px] underline-offset-8">
              inicia sesión
            </span>
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-text-secondary">
            Accede con tu correo y contraseña. La sesión se verifica de forma
            segura y normativa.
          </p>

          <ul className="mt-8 space-y-4">
            {loginBenefits.map(({ icon, text }) => (
              <li key={text} className="flex items-center gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border-2 border-atento-primary bg-atento-accent text-atento-secondary shadow-[2px_2px_0px_#0F172A]">
                  {icon === 'shield-check' && (
                    <ShieldCheck className="h-4.5 w-4.5" aria-hidden />
                  )}
                  {icon === 'sparkles' && (
                    <Sparkles className="h-4.5 w-4.5" aria-hidden />
                  )}
                  {icon === 'lock' && (
                    <Lock className="h-4.5 w-4.5" aria-hidden />
                  )}
                </span>
                <span className="text-[0.95rem] font-bold text-atento-primary">
                  {text}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-10 overflow-hidden rounded-xl border-2 border-atento-primary shadow-[4px_4px_0px_#0F172A]">
            <div className="flex h-8 items-center gap-2 bg-atento-secondary px-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#F26430]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
              <span className="h-2.5 w-2.5 rounded-full bg-white" />
            </div>
            <p className="bg-[#EFF6FF] px-4 py-3 font-mono text-xs leading-relaxed text-atento-primary">
              Registro y recuperación de contraseña estarán disponibles en una
              fase posterior.
            </p>
          </div>
        </section>

        <section
          aria-label="Acceso por correo"
          className="animate-fade-up-slow w-full max-w-104 min-w-0 justify-self-center overflow-hidden rounded-2xl border-2 border-atento-primary bg-white shadow-[4px_4px_0px_#0F172A] sm:shadow-[8px_8px_0px_#0F172A] lg:justify-self-end"
        >
          <div className="flex h-9 items-center gap-2 bg-atento-secondary px-4">
            <span className="h-2.5 w-2.5 rounded-full bg-[#F26430]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8]" />
            <span className="h-2.5 w-2.5 rounded-full bg-white" />
          </div>
          <div className="p-7 sm:p-8">
            <h2 className="text-xl font-black text-atento-primary">
              Accede a tu cuenta
            </h2>
            <p className="mt-1.5 text-sm text-text-secondary">
              Introduce tus datos para continuar
            </p>

            {signedOut && (
              <div className="mb-6 mt-5">
                <StatusNotice title="Sesión cerrada">
                  El backend ha confirmado el cierre de sesión.
                  {csrfError && (
                    <p className="mt-2">
                      No se pudo preparar la protección del próximo acceso; se
                      intentará antes de enviarlo.
                    </p>
                  )}
                </StatusNotice>
              </div>
            )}
            {serverError && (
              <div
                ref={errorRegion}
                tabIndex={-1}
                className="mb-6 mt-5 rounded-lg"
              >
                <StatusNotice title="No se pudo iniciar sesión" tone="error">
                  {serverError.message}
                </StatusNotice>
              </div>
            )}

            <form
              aria-label="Iniciar sesión"
              noValidate
              onSubmit={(event) => {
                void handleSubmit(event);
              }}
              className="mt-6 space-y-5"
            >
              <TextField
                label="Correo electrónico"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={254}
                required
                disabled={pending}
                {...(errors.email ? { error: errors.email } : {})}
              />
              <TextField
                id={passwordId}
                label="Contraseña"
                name="password"
                type={visiblePassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                disabled={pending}
                {...(errors.password ? { error: errors.password } : {})}
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  aria-controls={passwordId}
                  aria-pressed={visiblePassword}
                  disabled={pending}
                  onClick={() => setVisiblePassword((visible) => !visible)}
                  className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-atento-secondary underline decoration-[#38BDF8] decoration-2 underline-offset-4 transition-colors hover:text-[#F26430] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {visiblePassword
                    ? 'Ocultar contraseña'
                    : 'Mostrar contraseña'}
                </button>
              </div>
              <div>
                <Button
                  type="submit"
                  pending={pending}
                  disabled={blockedUntil !== 0}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl border-2 border-atento-primary bg-[#F26430] py-3 text-base font-black text-white shadow-[4px_4px_0px_#0F172A] transition-all duration-150 hover:-translate-x-px hover:-translate-y-px hover:bg-[#F26430] hover:shadow-[5px_5px_0px_#0F172A] active:translate-x-0.75 active:translate-y-0.75 active:shadow-[1px_1px_0px_#0F172A] disabled:border-text-secondary disabled:shadow-none"
                >
                  Iniciar sesión
                  <ArrowRight
                    className="h-4.5 w-4.5 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden
                  />
                </Button>
              </div>
              {pending && (
                <p role="status" className="text-sm text-text-secondary">
                  Verificando el acceso…
                </p>
              )}
              {blockedUntil !== 0 && (
                <p role="status" className="text-sm text-text-secondary">
                  Espera antes de intentarlo de nuevo, según indica el servidor.
                </p>
              )}
            </form>

            <p className="mt-8 flex items-center justify-center gap-1.5 border-t-2 border-atento-primary pt-5 font-mono text-[11px] uppercase tracking-[0.08em] text-text-secondary">
              <Lock className="h-3.5 w-3.5 text-atento-secondary" aria-hidden />
              Conexión protegida y verificada por el servidor
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
