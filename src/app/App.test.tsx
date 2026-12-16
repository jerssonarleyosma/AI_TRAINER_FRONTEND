import { StrictMode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse, type RequestHandler } from 'msw';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { deferred } from '../test/deferred';
import {
  authError,
  csrfResponse,
  testNullResponse,
  testOrigin,
  testUserResponse,
} from '../test/mocks/auth';
import { server } from '../test/mocks/server';
import { courseA, courseB } from '../test/mocks/course-chat';
import { activeAttempt, examSuccess, historyRow } from '../test/mocks/exams';
import { App } from './App';

function LocationProbe() {
  return <p data-testid="location">{useLocation().pathname}</p>;
}

function renderApp(
  path = '/',
  strict = false,
  examHandlers: RequestHandler[] = [],
) {
  server.use(
    http.get(
      `${testOrigin}/api/training/exams/documents/:id/preview`,
      ({ params }) =>
        HttpResponse.json({
          success: true,
          data: {
            documentId: params.id,
            ready: false,
            questionCount: 0,
            durationSeconds: null,
          },
          message: 'Preview de prueba',
        }),
    ),
    http.get(
      `${testOrigin}/api/training/exams/documents/:id/checkpoints`,
      ({ params }) =>
        HttpResponse.json({
          success: true,
          data: { documentId: params.id, checkpoints: [] },
          message: 'Configuración de prueba',
        }),
    ),
    ...examHandlers,
    http.get(`${testOrigin}/api/training/exams/attempts`, () =>
      HttpResponse.json({
        success: true,
        data: [],
        message: 'Sin intentos en esta prueba de navegación',
      }),
    ),
    http.get(`${testOrigin}/api/admin/summary`, () =>
      HttpResponse.json({
        success: true,
        data: { userCount: 35, documentCount: 9, sessionsToday: 6 },
        message: 'Resumen administrativo',
      }),
    ),
  );
  const content = (
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationProbe />
    </MemoryRouter>
  );
  return render(strict ? <StrictMode>{content}</StrictMode> : content);
}

function signedOut() {
  server.use(http.get(`${testOrigin}/api/auth/me`, () => authError()));
}

async function fillLogin(password = 'short') {
  const user = userEvent.setup();
  await screen.findByRole('form', { name: 'Iniciar sesión' });
  await user.type(
    screen.getByLabelText('Correo electrónico'),
    'test@example.com',
  );
  await user.type(screen.getByLabelText('Contraseña'), password);
  return user;
}

describe('Navegación y autenticación', () => {
  it('protege bienvenida y lleva al login solo tras SESSION_INVALID', async () => {
    signedOut();
    renderApp('/welcome');
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
    await waitFor(() =>
      expect(document.title).toBe('Iniciar sesión | AI Trainer'),
    );
    expect(screen.getByRole('main')).toHaveFocus();
    expect(screen.queryByText('test@example.com')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('muestra carga sin presentar contenido protegido antes de /me', async () => {
    const response = deferred<Response>();
    server.use(http.get(`${testOrigin}/api/auth/me`, () => response.promise));
    renderApp('/welcome');
    expect(
      screen.getByRole('heading', { name: 'Comprobando sesión…' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Cerrar sesión' }),
    ).not.toBeInTheDocument();
    response.resolve(HttpResponse.json(testUserResponse));
    await screen.findByRole('heading', {
      name: 'Bienvenido al panel de información',
    });
  });

  it.each([
    ['SESSIONS_NOT_CONFIGURED', 503],
    ['SESSIONS_UNAVAILABLE', 503],
    ['AUTH_NOT_READY', 503],
    ['ORIGIN_FORBIDDEN', 403],
  ])('no redirige al login ante %s', async (code, status) => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () => authError(code, status)),
    );
    renderApp('/welcome');
    await screen.findByRole('heading', { name: 'Servicio no disponible' });
    expect(screen.getByTestId('location')).toHaveTextContent('/welcome');
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('permite comprobar sesión manualmente después de un 503', async () => {
    let calls = 0;
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () => {
        calls += 1;
        return calls === 1
          ? authError('SESSIONS_UNAVAILABLE', 503)
          : HttpResponse.json(testUserResponse);
      }),
    );
    renderApp('/welcome');
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Comprobar sesión' }),
    );
    await screen.findByRole('heading', {
      name: 'Bienvenido al panel de información',
    });
    expect(calls).toBe(2);
  });

  it('redirige desde /login si ya existe una sesión verificada', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json(testUserResponse),
      ),
    );
    renderApp('/login');
    await screen.findByRole('button', { name: /Menú de usuario/i });
    expect(screen.getByTestId('location')).toHaveTextContent('/welcome');
    expect(screen.getByText('test@example.com')).toBeVisible();
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
  });

  it.each([
    [
      'admin',
      'Administrador',
      'Bienvenido al panel de información',
      'Gestión de usuarios',
    ],
    [
      'formador',
      'Formador',
      'Bienvenido al panel de información',
      'Cargar y procesar materiales',
    ],
    ['asesor', 'Asesor', 'Mi formación', 'Continúa tu formación'],
  ])(
    'muestra el panel %s según el rol devuelto por /me',
    async (role, roleName, title, content) => {
      server.use(
        http.get(`${testOrigin}/api/auth/me`, () =>
          HttpResponse.json({
            ...testUserResponse,
            data: {
              user: {
                ...testUserResponse.data.user,
                roles: [role],
              },
            },
          }),
        ),
      );
      if (role === 'formador') {
        server.use(
          http.get(`${testOrigin}/api/training/formador/dashboard`, () =>
            HttpResponse.json({
              success: true,
              data: { materialCount: 0, advisorCount: 0, quizCount: 0 },
              message: 'Resumen de formación',
            }),
          ),
        );
      }
      if (role === 'asesor') {
        server.use(
          http.get(`${testOrigin}/api/training/asesor/dashboard`, () =>
            HttpResponse.json({
              success: true,
              data: { materialCount: 2, pendingQuizCount: 3 },
              message: 'Resumen de asesoría',
            }),
          ),
        );
      }
      renderApp('/welcome');
      await screen.findByRole('heading', { name: title });
      expect(
        screen.getByRole('navigation', { name: `Navegación de ${roleName}` }),
      ).toBeVisible();
      expect(screen.getByText(content)).toBeVisible();
      expect(
        screen.getByRole('link', { name: 'Historial de exámenes' }),
      ).toHaveAttribute('href', '/training/exams');
      expect(
        screen.queryByText('Comprobando si tienes un examen en curso…'),
      ).not.toBeInTheDocument();
      if (role === 'asesor') {
        expect(
          screen.queryByRole('link', { name: 'Calificaciones pendientes' }),
        ).not.toBeInTheDocument();
      } else {
        expect(
          screen.getByRole('link', { name: 'Calificaciones pendientes' }),
        ).toHaveAttribute('href', '/training/exams/reviews');
      }
    },
  );

  it('mantiene el acceso al intento activo en el panel del asesor', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json({
          ...testUserResponse,
          data: {
            user: { ...testUserResponse.data.user, roles: ['asesor'] },
          },
        }),
      ),
      http.get(`${testOrigin}/api/training/asesor/dashboard`, () =>
        HttpResponse.json({
          success: true,
          data: { materialCount: 0, pendingQuizCount: 0 },
          message: 'Resumen de asesoría',
        }),
      ),
    );

    renderApp('/welcome', false, [
      http.get(`${testOrigin}/api/training/exams/attempts`, () =>
        HttpResponse.json(examSuccess([historyRow])),
      ),
      http.get(
        `${testOrigin}/api/training/exams/attempts/${activeAttempt.id}`,
        () => HttpResponse.json(examSuccess(activeAttempt)),
      ),
    ]);

    expect(
      await screen.findByRole('link', { name: 'Abrir intento en curso' }),
    ).toHaveAttribute('href', `/training/exams/attempts/${activeAttempt.id}`);
    expect(
      screen.queryByText('Comprobando si tienes un examen en curso…'),
    ).not.toBeInTheDocument();
  });

  it('muestra conteos reales en los indicadores administrativos', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json(testUserResponse),
      ),
    );
    renderApp('/welcome');

    expect(await screen.findByText('35')).toBeVisible();
    expect(screen.getByText('9')).toBeVisible();
    expect(screen.getByText('6')).toBeVisible();
    expect(screen.getByText('Usuarios registrados')).toBeVisible();
    expect(screen.getByText('Cuentas activas e inactivas')).toBeVisible();
    expect(screen.getByText('Indicadores')).toBeVisible();
  });

  it('muestra métricas del formador y permite asignar un material publicado', async () => {
    const advisorId = 'c60d73a8-f61e-4eab-90e8-7452a7f3670e';
    const postedAssignments: unknown[] = [];
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json({
          ...testUserResponse,
          data: {
            user: { ...testUserResponse.data.user, roles: ['formador'] },
          },
        }),
      ),
      http.get(`${testOrigin}/api/training/formador/dashboard`, () =>
        HttpResponse.json({
          success: true,
          data: { materialCount: 2, advisorCount: 5, quizCount: 9 },
          message: 'Resumen de formación',
        }),
      ),
      http.get(`${testOrigin}/api/training/formador/assignments`, () =>
        HttpResponse.json({
          success: true,
          data: {
            assignments: [
              {
                advisorId,
                firstName: 'Ana',
                lastName: 'Asesora',
                documentId: null,
                documentTitle: null,
              },
            ],
          },
          message: 'Asignaciones de materiales',
        }),
      ),
      http.get(`${testOrigin}/api/training/documents`, () =>
        HttpResponse.json({
          success: true,
          data: { documents: [courseA, courseB] },
          message: 'Material formativo',
        }),
      ),
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(
        `${testOrigin}/api/training/formador/assignments`,
        async ({ request }) => {
          postedAssignments.push(await request.json());
          return HttpResponse.json(
            {
              success: true,
              data: { assigned: true },
              message: 'Acceso al material asignado',
            },
            { status: 201 },
          );
        },
      ),
    );

    renderApp('/welcome');
    expect(await screen.findByText('Materiales activos')).toBeVisible();
    expect(await screen.findByText('2')).toBeVisible();
    expect(await screen.findByText('5')).toBeVisible();
    expect(await screen.findByText('9')).toBeVisible();

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Asignaciones' }));
    expect(await screen.findByText('Ana Asesora')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Dar acceso' }));

    await waitFor(() =>
      expect(postedAssignments).toEqual([
        { advisorId, documentId: courseA.id },
      ]),
    );
    expect(screen.getByText(courseA.title)).toBeVisible();
    await user.selectOptions(
      screen.getByLabelText(`Material para Ana Asesora`),
      courseB.id,
    );
    await user.click(screen.getByRole('button', { name: 'Dar acceso' }));
    await waitFor(() =>
      expect(postedAssignments).toEqual([
        { advisorId, documentId: courseA.id },
        { advisorId, documentId: courseB.id },
      ]),
    );
    expect(screen.getByText(courseB.title)).toBeVisible();
  });

  it('muestra los materiales asignados y quizzes pendientes sin menú de agenda', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json({
          ...testUserResponse,
          data: {
            user: { ...testUserResponse.data.user, roles: ['asesor'] },
          },
        }),
      ),
      http.get(`${testOrigin}/api/training/asesor/dashboard`, () =>
        HttpResponse.json({
          success: true,
          data: { materialCount: 4, pendingQuizCount: 6 },
          message: 'Resumen de asesoría',
        }),
      ),
    );
    renderApp('/welcome');

    expect(await screen.findByText('Materiales asignados')).toBeVisible();
    expect(await screen.findByText('4')).toBeVisible();
    expect(await screen.findByText('6')).toBeVisible();
    const navigation = screen.getByRole('navigation', {
      name: 'Navegación de Asesor',
    });
    expect(navigation.querySelectorAll('button')).toHaveLength(1);
    expect(
      screen.getByRole('link', { name: 'Módulos de formación' }),
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: /Personas|Seguimientos|Agenda/ }),
    ).not.toBeInTheDocument();
  });

  it('muestra tarjetas de roles y despliega los usuarios del rol elegido', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json(testUserResponse),
      ),
      http.get(`${testOrigin}/api/admin/roles`, () =>
        HttpResponse.json({
          success: true,
          data: {
            roles: [
              { role: 'admin', userCount: 2 },
              { role: 'formador', userCount: 1 },
              { role: 'asesor', userCount: 0 },
            ],
          },
          message: 'Roles y cantidad de usuarios',
        }),
      ),
      http.get(`${testOrigin}/api/admin/roles/:role/users`, () =>
        HttpResponse.json({
          success: true,
          data: {
            users: [
              {
                id: '086ad538-5ebc-4423-9fb7-abd633dba77d',
                firstName: 'JERSSON',
                lastName: 'OSMA',
                avatarUrl: 'https://example.com/avatar.png',
              },
            ],
          },
          message: 'Usuarios del rol',
        }),
      ),
    );
    renderApp('/welcome');
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: /Usuarios y roles/ }),
    );
    expect(
      await screen.findByRole('button', { name: /Administrador/ }),
    ).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: /Formador/ })).toHaveTextContent(
      '1',
    );
    expect(screen.getByRole('button', { name: /Asesor/ })).toHaveTextContent(
      '0',
    );
    expect(screen.getByRole('button', { name: /Formador/ })).toHaveClass(
      'bg-[#F26430]/30',
      'text-slate-900',
    );
    expect(
      screen.getByText(
        'Rol básico de consulta: accede únicamente a materiales y contenidos publicados.',
      ),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: /Administrador/ }));
    expect(
      await screen.findByRole('heading', {
        name: 'Usuarios con rol Administrador',
      }),
    ).toBeVisible();
    expect(screen.getByText('JERSSON OSMA')).toBeVisible();
    expect(
      screen.getByRole('img', { name: 'Avatar de JERSSON OSMA' }),
    ).toHaveAttribute('src', 'https://example.com/avatar.png');
  });

  it('abre desde Programas el módulo del material seleccionado', async () => {
    const materials = [
      {
        id: '00000000-0000-4000-8000-000000000003',
        title: 'Primer material',
        description: null,
        campaign: 'Onboarding',
        fileName: 'primero.pdf',
        mimeType: 'application/pdf',
        fileSize: 1024,
        status: 'published',
        errorMessage: null,
        createdBy: '00000000-0000-4000-8000-000000000002',
        createdAt: '2026-12-09T10:00:00Z',
        updatedAt: '2026-12-09T10:00:00Z',
      },
      {
        id: '00000000-0000-4000-8000-000000000004',
        title: 'Material seleccionado',
        description: 'Contenido publicado',
        campaign: 'Atención',
        fileName: 'seleccionado.pdf',
        mimeType: 'application/pdf',
        fileSize: 2048,
        status: 'published',
        errorMessage: null,
        createdBy: '00000000-0000-4000-8000-000000000002',
        createdAt: '2026-12-09T11:00:00Z',
        updatedAt: '2026-12-09T11:00:00Z',
      },
    ];
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json(testUserResponse),
      ),
      http.get(`${testOrigin}/api/training/documents`, () =>
        HttpResponse.json({
          success: true,
          data: { documents: materials },
          message: 'Material formativo',
        }),
      ),
      http.get(
        `${testOrigin}/api/training/documents/:documentId/curriculum`,
        ({ params }) => {
          const document = materials.find(
            (material) => material.id === params.documentId,
          );
          if (!document) return HttpResponse.json({}, { status: 404 });
          return HttpResponse.json({
            success: true,
            data: { document, lessons: [], quizzes: [] },
            message: 'Currículo formativo',
          });
        },
      ),
    );
    renderApp('/welcome');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: /Programas/ }));
    await user.click(
      await screen.findByRole('link', { name: /Material seleccionado/ }),
    );

    expect(
      await screen.findByRole('heading', { name: 'Material seleccionado' }),
    ).toBeVisible();
  });

  it('muestra la miga de pan y el canvas ancho en gestión de materiales', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json({
          ...testUserResponse,
          data: {
            user: {
              ...testUserResponse.data.user,
              roles: ['admin'],
            },
          },
        }),
      ),
      http.get(`${testOrigin}/api/training/documents`, () =>
        HttpResponse.json({
          success: true,
          data: {
            documents: [
              {
                id: '00000000-0000-4000-8000-000000000003',
                title: 'Manual de prueba',
                description: null,
                campaign: 'Onboarding',
                fileName: 'manual.pdf',
                mimeType: 'application/pdf',
                fileSize: 1024,
                status: 'uploaded',
                errorMessage: null,
                createdBy: '00000000-0000-4000-8000-000000000002',
                createdAt: '2026-12-07T10:00:00Z',
                updatedAt: '2026-12-07T10:00:00Z',
              },
            ],
          },
          message: 'Material formativo',
        }),
      ),
    );
    renderApp('/training/materials');

    expect(
      await screen.findByRole('navigation', { name: 'Miga de pan' }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: /Panel/ })).toHaveAttribute(
      'href',
      '/welcome',
    );
    expect(
      screen.getByRole('heading', { name: 'Gestión de Material Formativo' }),
    ).toBeVisible();
    expect(
      screen.getByRole('heading', { name: 'Revisión pedagógica' }),
    ).toBeVisible();
    expect(
      await screen.findByRole('button', { name: /Manual de prueba/ }),
    ).toBeVisible();
    expect(screen.getByRole('main')).toHaveClass('w-full', 'p-3');
    expect(screen.getByRole('main').parentElement).toHaveClass(
      'training-route-layout',
    );
    expect(screen.getByRole('main')).toHaveClass('training-route-main');
    expect(
      screen.getByRole('main').querySelector('.training-route-page'),
    ).toBeInTheDocument();
  });

  it.each([
    ['/training/exams', 'Historial de exámenes'],
    ['/training/exams/reviews', 'Calificaciones pendientes'],
  ])('muestra la miga de pan en %s', async (path, label) => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json(testUserResponse),
      ),
      http.get(`${testOrigin}/api/admin/roles/asesor/users`, () =>
        HttpResponse.json(examSuccess({ users: [] })),
      ),
    );
    renderApp(path);

    const breadcrumb = await screen.findByRole('navigation', {
      name: 'Miga de pan',
    });
    expect(breadcrumb.querySelector('[aria-current="page"]')).toHaveTextContent(
      label,
    );
    expect(screen.getByRole('link', { name: /Panel/ })).toHaveAttribute(
      'href',
      '/welcome',
    );
    expect(screen.getByRole('main')).toHaveClass('training-route-main');
  });

  it('no inventa un panel si el usuario no tiene un rol de aplicación', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json({
          ...testUserResponse,
          data: {
            user: { ...testUserResponse.data.user, roles: ['user'] },
          },
        }),
      ),
    );
    renderApp('/welcome');
    await screen.findByRole('heading', { name: 'No podemos elegir tu panel' });
    expect(screen.queryByText('Gestión de usuarios')).not.toBeInTheDocument();
  });

  it('valida el formulario y enfoca el primer error sin enviar POST', async () => {
    signedOut();
    renderApp('/login');
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Iniciar sesión' }),
    );
    expect(screen.getByLabelText('Correo electrónico')).toHaveFocus();
    expect(screen.getByLabelText('Correo electrónico')).toBeInvalid();
    expect(screen.getByLabelText('Contraseña')).toBeInvalid();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('muestra y oculta contraseña con un control accesible de teclado', async () => {
    signedOut();
    renderApp('/login');
    const user = await fillLogin();
    const input = screen.getByLabelText('Contraseña');
    expect(input).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute(
      'autocomplete',
      'username',
    );
    await user.click(
      screen.getByRole('button', { name: 'Mostrar contraseña' }),
    );
    expect(input).toHaveAttribute('type', 'text');
    expect(
      screen.getByRole('button', { name: 'Ocultar contraseña' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Enter}');
    expect(input).toHaveAttribute('type', 'password');
  });

  it('login verifica /me y logout 204 elimina la vista protegida', async () => {
    let authenticated = false;
    let csrfCalls = 0;
    let loginBody: unknown;
    const order: string[] = [];
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () => {
        order.push('me');
        return authenticated
          ? HttpResponse.json(testUserResponse)
          : authError();
      }),
      http.get(`${testOrigin}/api/auth/csrf`, () => {
        csrfCalls += 1;
        order.push('csrf');
        return csrfResponse();
      }),
      http.post(`${testOrigin}/api/auth/login`, async ({ request }) => {
        order.push('login');
        loginBody = await request.json();
        authenticated = true;
        return HttpResponse.json(testNullResponse);
      }),
      http.post(`${testOrigin}/api/auth/logout`, () => {
        order.push('logout');
        authenticated = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp('/login');
    const user = await fillLogin(' a ');
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    const userMenu = await screen.findByRole('button', {
      name: /Menú de usuario/i,
    });
    expect(loginBody).toEqual({ email: 'test@example.com', password: ' a ' });
    expect(csrfCalls).toBe(2);
    expect(order).toEqual(['me', 'csrf', 'login', 'csrf', 'me']);
    await waitFor(() => expect(document.title).toBe('Bienvenida | AI Trainer'));
    await user.click(userMenu);
    await user.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }));
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    expect(
      screen.getByRole('status', { name: 'Sesión cerrada' }),
    ).toBeVisible();
    expect(screen.queryByText('test@example.com')).not.toBeInTheDocument();
    expect(csrfCalls).toBe(4);
    expect(order.slice(-3)).toEqual(['csrf', 'logout', 'csrf']);
  });

  it('muestra credenciales incorrectas sin refresh y limpia la contraseña', async () => {
    signedOut();
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/login`, () =>
        authError('INVALID_CREDENTIALS', 401),
      ),
    );
    renderApp('/login');
    const user = await fillLogin();
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'El correo o la contraseña no son correctos.',
    );
    expect(alert.parentElement).toHaveFocus();
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('bloquea doble envío y muestra el estado pendiente', async () => {
    signedOut();
    const response = deferred<Response>();
    let posts = 0;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/login`, () => {
        posts += 1;
        return response.promise;
      }),
    );
    renderApp('/login');
    const user = await fillLogin();
    await user.dblClick(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(
      await screen.findByRole('button', { name: 'Procesando…' }),
    ).toBeDisabled();
    expect(screen.getByLabelText('Contraseña')).toBeDisabled();
    await waitFor(() => expect(posts).toBe(1));
    response.resolve(authError('INVALID_CREDENTIALS', 401));
    await screen.findByRole('alert');
    expect(posts).toBe(1);
  });

  it('muestra 422 sin consultar refresh ni enviar datos adicionales', async () => {
    signedOut();
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/login`, () =>
        authError('VALIDATION_ERROR', 422),
      ),
    );
    renderApp('/login');
    const user = await fillLogin();
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Revisa los datos introducidos.',
    );
    expect(screen.getByRole('form')).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('respeta Retry-After en login 429 sin reintentar automáticamente', async () => {
    signedOut();
    let posts = 0;
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/login`, () => {
        posts += 1;
        return authError('RATE_LIMITED', 429, '1');
      }),
    );
    renderApp('/login');
    const user = await fillLogin();
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'demasiadas solicitudes',
    );
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Iniciar sesión' }),
      ).toBeDisabled(),
    );
    await waitFor(
      () =>
        expect(
          screen.getByRole('button', { name: 'Iniciar sesión' }),
        ).toBeEnabled(),
      { timeout: 2000 },
    );
    expect(posts).toBe(1);
  });

  it('un login con fallo de red solo ofrece comprobar sesión, no reenviar credenciales', async () => {
    signedOut();
    server.use(
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/login`, () => HttpResponse.error()),
    );
    renderApp('/login');
    const user = await fillLogin();
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await screen.findByRole('heading', { name: 'Servicio no disponible' });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'El acceso puede haberse completado.',
    );
    expect(screen.queryByRole('form')).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Comprobar sesión' }),
    ).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('un logout fallido no confirma el cierre ni restaura automáticamente contenido', async () => {
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () =>
        HttpResponse.json(testUserResponse),
      ),
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/logout`, () => HttpResponse.error()),
    );
    renderApp('/welcome');
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: /Menú de usuario/i }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Cerrar sesión' }));
    await screen.findByRole('heading', { name: 'Servicio no disponible' });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No hemos confirmado el cierre de sesión.',
    );
    expect(screen.queryByText('test@example.com')).not.toBeInTheDocument();
    expect(screen.getByTestId('location')).toHaveTextContent('/welcome');
    expect(
      screen.queryByRole('button', { name: 'Cerrar sesión' }),
    ).not.toBeInTheDocument();
  });

  it('completa refresh solo ante expiración y luego verifica /me', async () => {
    let reads = 0;
    let refreshes = 0;
    server.use(
      http.get(`${testOrigin}/api/auth/me`, () => {
        reads += 1;
        return reads === 1
          ? authError('ACCESS_TOKEN_EXPIRED', 401)
          : HttpResponse.json(testUserResponse);
      }),
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(`${testOrigin}/api/auth/refresh`, () => {
        refreshes += 1;
        return HttpResponse.json(testNullResponse);
      }),
    );
    renderApp('/welcome');
    await screen.findByRole('button', { name: /Menú de usuario/i });
    expect(reads).toBe(2);
    expect(refreshes).toBe(1);
  });

  it('funciona en StrictMode sin que respuestas canceladas alteren la navegación', async () => {
    signedOut();
    renderApp('/welcome', true);
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    expect(screen.getByTestId('location')).toHaveTextContent('/login');
  });

  it('ofrece 404 sin consultar la API y permite volver al acceso', async () => {
    signedOut();
    renderApp('/no-existe');
    expect(
      screen.getByRole('heading', { name: 'Página no encontrada' }),
    ).toBeVisible();
    expect(document.title).toBe('Página no encontrada | AI Trainer');
    expect(fetch).not.toHaveBeenCalled();
    const user = userEvent.setup();
    await user.click(screen.getByRole('link', { name: 'Volver al inicio' }));
    await screen.findByRole('form', { name: 'Iniciar sesión' });
    await waitFor(() =>
      expect(document.title).toBe('Iniciar sesión | AI Trainer'),
    );
  });

  it('mantiene el salto al contenido como primer enlace de teclado', async () => {
    renderApp('/no-existe');
    screen.getByRole('main').blur();
    const user = userEvent.setup();
    await user.tab();
    expect(
      screen.getByRole('link', { name: 'Saltar al contenido' }),
    ).toHaveFocus();
  });
});
