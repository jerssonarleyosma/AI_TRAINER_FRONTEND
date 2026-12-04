import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from 'vitest';
import { server } from './mocks/server';

let unexpectedRequests = 0;

beforeAll(() => {
  server.listen({
    onUnhandledFrame() {
      unexpectedRequests += 1;
      // No imprimir la solicitud, sus cabeceras, parámetros o body.
      throw new Error('Solicitud de red no declarada en las pruebas.');
    },
  });
});

beforeEach(() => {
  unexpectedRequests = 0;
  // Mantiene las aserciones de no-fetch de UI y permite los mocks HTTP explícitos.
  const interceptedFetch = globalThis.fetch;
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    // Node Fetch exige URLs absolutas; la aplicación sigue usando rutas relativas.
    const resolved =
      typeof input === 'string' && input.startsWith('/')
        ? new URL(input, 'http://localhost:5173').href
        : input;
    return interceptedFetch(resolved, init);
  });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  expect(unexpectedRequests).toBe(0);
});

afterAll(() => server.close());
