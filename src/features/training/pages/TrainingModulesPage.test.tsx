import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../../../app/App';
import { deferred } from '../../../test/deferred';
import {
  csrfResponse,
  testOrigin,
  testUserResponse,
} from '../../../test/mocks/auth';
import {
  courseA,
  courseAnswer,
  courseB,
  curriculumSuccess,
  questionSuccess,
} from '../../../test/mocks/course-chat';
import { server } from '../../../test/mocks/server';

function mockDocuments() {
  server.use(
    http.get(`${testOrigin}/api/training/exams/attempts`, () =>
      HttpResponse.json({
        success: true,
        data: [],
        message: 'Sin intentos en esta prueba de cursos',
      }),
    ),
    http.get(`${testOrigin}/api/auth/me`, () =>
      HttpResponse.json(testUserResponse),
    ),
    http.get(`${testOrigin}/api/training/documents`, () =>
      HttpResponse.json({
        success: true,
        data: { documents: [courseA, courseB] },
        message: 'Documentos de prueba',
      }),
    ),
  );
}

function renderCourse(id = courseA.id) {
  return render(
    <MemoryRouter initialEntries={[`/training/modules?documentId=${id}`]}>
      <App />
    </MemoryRouter>,
  );
}

describe('Integración del asistente con el curso cargado', () => {
  it('pregunta por el ID del documento real y no por una lección', async () => {
    mockDocuments();
    let postedId: string | readonly string[] | undefined;
    server.use(
      http.get(`${testOrigin}/api/training/documents/:id/curriculum`, () =>
        HttpResponse.json(curriculumSuccess()),
      ),
      http.get(`${testOrigin}/api/auth/csrf`, csrfResponse),
      http.post(
        `${testOrigin}/api/training/documents/:id/questions`,
        ({ params }) => {
          postedId = params.id;
          return HttpResponse.json(questionSuccess());
        },
      ),
    );
    renderCourse();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Asistente del curso' });
    expect(
      within(dialog).getByRole('button', { name: new RegExp(courseB.title) }),
    ).toBeVisible();
    expect(
      screen.getByRole('region', { name: 'Asistente del curso' }),
    ).toHaveTextContent(courseA.title);
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'Pregunta sobre el manual',
    );
    await user.click(screen.getByRole('button', { name: 'Enviar pregunta' }));
    expect(await screen.findByText(courseAnswer.answer)).toBeVisible();
    expect(postedId).toBe(courseA.id);
  });

  it('cambiar de módulo actualiza la selección y no abre chat hasta cargar el nuevo curso', async () => {
    mockDocuments();
    const next = deferred<Response>();
    server.use(
      http.get(
        `${testOrigin}/api/training/documents/:id/curriculum`,
        ({ params }) =>
          params.id === courseB.id
            ? next.promise
            : HttpResponse.json(curriculumSuccess()),
      ),
    );
    renderCourse();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Preguntar sobre este curso' }),
    );
    await user.type(
      screen.getByLabelText('Pregunta sobre este curso'),
      'Borrador del curso anterior',
    );
    await user.click(screen.getByRole('button', { name: 'Cerrar asistente' }));
    await user.click(
      screen.getByRole('button', { name: new RegExp(courseB.title) }),
    );
    expect(
      screen.queryByRole('region', { name: 'Asistente del curso' }),
    ).not.toBeInTheDocument();
    await act(async () => {
      next.resolve(HttpResponse.json(curriculumSuccess(courseB)));
      await next.promise;
    });
    const open = await screen.findByRole('button', {
      name: 'Preguntar sobre este curso',
    });
    await user.click(open);
    expect(
      screen.getByRole('region', { name: 'Asistente del curso' }),
    ).toHaveTextContent(courseB.title);
    expect(screen.getByLabelText('Pregunta sobre este curso')).toHaveValue('');
  });

  it('rechaza un currículo cuyo documentId no coincide con el solicitado', async () => {
    mockDocuments();
    server.use(
      http.get(`${testOrigin}/api/training/documents/:id/curriculum`, () =>
        HttpResponse.json(curriculumSuccess(courseB)),
      ),
    );
    renderCourse();
    await screen.findByRole('alert');
    expect(
      screen.queryByRole('button', { name: 'Preguntar sobre este curso' }),
    ).not.toBeInTheDocument();
  });

  it('un currículo tardío del curso anterior no cambia el contexto del asistente', async () => {
    mockDocuments();
    const late = deferred<Response>();
    server.use(
      http.get(
        `${testOrigin}/api/training/documents/:id/curriculum`,
        ({ params }) =>
          params.id === courseA.id
            ? late.promise
            : HttpResponse.json(curriculumSuccess(courseB)),
      ),
    );
    renderCourse();
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: new RegExp(courseB.title) }),
    );
    const assistant = await screen.findByRole('region', {
      name: 'Asistente del curso',
    });
    expect(assistant).toHaveTextContent(courseB.title);
    await act(async () => {
      late.resolve(HttpResponse.json(curriculumSuccess(courseA)));
      await late.promise;
    });
    expect(
      screen.getByRole('region', { name: 'Asistente del curso' }),
    ).toHaveTextContent(courseB.title);
    expect(
      screen.getByRole('region', { name: 'Asistente del curso' }),
    ).not.toHaveTextContent(courseA.title);
  });

  it('no muestra el asistente si el material solicitado no existe en la lista publicada', async () => {
    mockDocuments();
    renderCourse('00000000-0000-4000-8000-000000000999');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'no está disponible',
    );
    expect(
      screen.queryByRole('region', { name: 'Asistente del curso' }),
    ).not.toBeInTheDocument();
  });
});
