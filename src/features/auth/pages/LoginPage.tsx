import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { Navigate } from 'react-router';
import { Button } from '../../../shared/ui/Button';
import { StatusNotice } from '../../../shared/ui/StatusNotice';
import { TextField } from '../../../shared/ui/TextField';
import { SessionStatus } from '../components/SessionStatus';
import { loginInputSchema } from '../schemas/login';
import { useSession } from '../session/use-session';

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
    <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-16">
      <section aria-labelledby="login-title">
        <p className="mb-4 text-sm font-semibold tracking-wide text-atento-secondary uppercase">
          AI Trainer
        </p>
        <h1 id="login-title" className="text-[2rem] leading-tight font-bold">
          Inicia sesión
        </h1>
        <p className="mt-6 max-w-lg leading-relaxed text-text-secondary">
          Accede con tu correo y contraseña. La sesión se verifica de forma
          segura con el backend.
        </p>
        <p className="mt-4 max-w-lg leading-relaxed text-text-secondary">
          Registro y recuperación de contraseña estarán disponibles en una fase
          posterior.
        </p>
      </section>
      <section
        aria-label="Acceso por correo"
        className="min-w-0 rounded-xl border border-border bg-surface p-6 shadow-sm"
      >
        {signedOut && (
          <div className="mb-6">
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
          <div ref={errorRegion} tabIndex={-1} className="mb-6 rounded-lg">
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
          className="space-y-6"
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
          <button
            type="button"
            aria-controls={passwordId}
            aria-pressed={visiblePassword}
            disabled={pending}
            onClick={() => setVisiblePassword((visible) => !visible)}
            className="min-h-11 rounded-lg font-medium text-atento-secondary underline underline-offset-4 hover:text-atento-primary disabled:cursor-not-allowed"
          >
            {visiblePassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          </button>
          <div>
            <Button
              type="submit"
              pending={pending}
              disabled={blockedUntil !== 0}
              className="w-full"
            >
              Iniciar sesión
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
      </section>
    </div>
  );
}
