import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TrainerAvatar } from './TrainerAvatar';

describe('Animaciones del avatar del formador', () => {
  it.each([
    ['listening', 2],
    ['speaking', 1],
  ] as const)(
    'centra los círculos de %s alrededor de la imagen',
    (state, ringCount) => {
      const { container } = render(<TrainerAvatar state={state} />);
      const avatar = screen.getByRole('img', { name: 'Formador Virtual IA' });
      const rings = container.querySelectorAll<HTMLSpanElement>(
        '[data-animation-ring]',
      );

      expect(rings).toHaveLength(ringCount);
      for (const ring of rings) {
        expect(avatar.parentElement).toContainElement(ring);
        expect(ring).toHaveClass(
          'absolute',
          'left-1/2',
          'top-1/2',
          '-translate-x-1/2',
          '-translate-y-1/2',
          'rounded-full',
        );
      }
    },
  );
});
