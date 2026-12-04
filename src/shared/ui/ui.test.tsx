import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';
import { TextField } from './TextField';
import { StatusNotice } from './StatusNotice';

describe('Componentes básicos', () => {
  it('asocia etiqueta, ayuda y error al campo', () => {
    render(
      <TextField
        label="Correo electrónico"
        hint="Usa tu correo habitual."
        error="Introduce un correo válido."
        autoComplete="email"
        type="email"
      />,
    );
    const input = screen.getByLabelText('Correo electrónico');
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription(
      'Usa tu correo habitual. Introduce un correo válido.',
    );
    expect(input).toHaveAttribute('autocomplete', 'email');
  });

  it('permite escribir sin transformar el valor', async () => {
    const user = userEvent.setup();
    render(<TextField label="Contraseña" type="password" />);
    const input = screen.getByLabelText('Contraseña');
    await user.type(input, ' contraseña con espacios ');
    expect(input).toHaveValue(' contraseña con espacios ');
  });

  it('bloquea la interacción durante un envío', async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(
      <Button pending onClick={onClick}>
        Continuar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Procesando…' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('no envía formularios por defecto', () => {
    render(<Button>Mostrar contraseña</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('anuncia los errores con un título accesible', () => {
    render(
      <StatusNotice title="Servicio no disponible" tone="error">
        Inténtalo más tarde.
      </StatusNotice>,
    );
    expect(
      screen.getByRole('alert', { name: 'Servicio no disponible' }),
    ).toHaveTextContent('Inténtalo más tarde.');
  });
});
