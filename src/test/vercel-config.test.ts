// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

const config = z
  .object({
    $schema: z.string(),
    framework: z.string(),
    installCommand: z.string(),
    buildCommand: z.string(),
    outputDirectory: z.string(),
    rewrites: z.array(
      z.object({ source: z.string(), destination: z.string() }),
    ),
    headers: z.array(
      z.object({
        source: z.string(),
        headers: z.array(z.object({ key: z.string(), value: z.string() })),
      }),
    ),
  })
  .parse(JSON.parse(readFileSync('vercel.json', 'utf8')));

const fallbackIndex = config.rewrites.findIndex(
  (rule) => rule.destination === '/index.html',
);
const fallback = config.rewrites[fallbackIndex];
if (!fallback) throw new Error('Falta el fallback SPA.');

// Verifica la expresión real del fallback, no reproduce el motor de Vercel.
const fallbackPattern = new RegExp(`^${fallback.source}$`);

describe('Configuración de despliegue Vercel', () => {
  it('usa Vite, instalación reproducible y salida dist', () => {
    expect(config.$schema).toBe('https://openapi.vercel.sh/vercel.json');
    expect(config.framework).toBe('vite');
    expect(config.installCommand).toBe('npm ci');
    expect(config.buildCommand).toBe('npm run build');
    expect(config.outputDirectory).toBe('dist');
  });

  it('envía /api y /api/:path* al backend antes del fallback', () => {
    const backend = 'https://ai-trainer-backend-gray.vercel.app';
    for (const path of ['/api', '/api/:path*']) {
      const index = config.rewrites.findIndex((rule) => rule.source === path);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(fallbackIndex);
      expect(config.rewrites[index]?.destination).toBe(`${backend}${path}`);
    }
  });

  it('mantiene en el backend las rutas API con barra final', () => {
    const index = config.rewrites.findIndex(
      (rule) => rule.source === '/api/(.*)',
    );
    expect(index).toBeGreaterThanOrEqual(0);
    expect(index).toBeLessThan(fallbackIndex);
    expect(config.rewrites[index]?.destination).toBe(
      'https://ai-trainer-backend-gray.vercel.app/api/$1',
    );
  });

  it.each([
    '/api',
    '/api/',
    '/api/health',
    '/api/auth/me',
    '/api/auth/me/',
    '/api/auth/login',
    '/api/auth/csrf',
    '/api/no-existe',
    '/assets',
    '/assets/app.js',
    '/assets/fuente.woff2',
  ])('no convierte %s en HTML de la SPA', (path) => {
    expect(fallbackPattern.test(path)).toBe(false);
  });

  it.each(['/', '/login', '/welcome', '/no-existe', '/apiary'])(
    'permite navegación directa a %s mediante la SPA',
    (path) => {
      expect(fallbackPattern.test(path)).toBe(true);
    },
  );

  it.each(['/api', '/api/(.*)'])(
    'deshabilita caché de navegador y del proxy externo para %s',
    (source) => {
      const headers = config.headers.find(
        (rule) => rule.source === source,
      )?.headers;
      expect(headers).toEqual(
        expect.arrayContaining([
          { key: 'Cache-Control', value: 'private, no-store' },
          { key: 'x-vercel-enable-rewrite-caching', value: '0' },
        ]),
      );
    },
  );
});
