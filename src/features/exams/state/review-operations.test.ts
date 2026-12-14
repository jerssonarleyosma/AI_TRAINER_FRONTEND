// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../../shared/api/errors';
import { createReviewOperations } from './review-operations';

describe('Exclusión mutua y reconciliación de revisiones', () => {
  it('solo permite una operación simultánea por intento', () => {
    const operations = createReviewOperations();
    const first = operations.begin(false)!;
    expect(operations.begin(false)).toBeNull();
    expect(operations.begin(true)).toBeNull();
    expect(operations.isCurrent(first)).toBe(true);
    operations.accept();
    operations.finish(first);
    expect(operations.begin(false)).not.toBeNull();
    operations.dispose();
  });
  it('tras fallo solo permite GET, respetando Retry-After también en la reconciliación', () => {
    vi.useFakeTimers();
    const operations = createReviewOperations();
    const first = operations.begin(false)!;
    operations.fail(new ApiError('http', { status: 429, retryAfterMs: 2000 }));
    operations.finish(first);
    expect(operations.begin(false)).toBeNull();
    expect(operations.begin(true)).toBeNull();
    vi.advanceTimersByTime(2000);
    expect(operations.begin(false)).toBeNull();
    const reload = operations.begin(true)!;
    operations.accept();
    operations.finish(reload);
    expect(operations.begin(false)).not.toBeNull();
    operations.dispose();
  });
  it('salir cancela e invalida respuestas antiguas incluso tras reactivar en StrictMode', () => {
    const operations = createReviewOperations();
    const first = operations.begin(false)!;
    operations.dispose();
    expect(first.signal.aborted).toBe(true);
    expect(operations.begin(true)).toBeNull();
    operations.activate();
    const second = operations.begin(true)!;
    expect(operations.isCurrent(first)).toBe(false);
    expect(operations.finish(first)).toBe(false);
    expect(operations.isCurrent(second)).toBe(true);
    operations.dispose();
  });
});
