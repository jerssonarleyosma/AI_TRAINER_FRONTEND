import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const styles = readFileSync('src/app/styles/index.css', 'utf8');

function getColor(token: string) {
  const hex = new RegExp(`--color-${token}:\\s*#([\\da-f]{6});`, 'i').exec(
    styles,
  )?.[1];
  if (!hex) throw new Error(`Token de color no encontrado: ${token}`);
  return hex;
}

function luminance(token: string) {
  const hex = getColor(token);
  const channels = [0, 2, 4].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const [red = 0, green = 0, blue = 0] = channels;
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(first: string, second: string) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe('Contraste de los tokens Atento', () => {
  it.each([
    ['atento-primary', 'surface'],
    ['atento-primary', 'background'],
    ['atento-primary', 'atento-accent'],
    ['text-secondary', 'surface'],
    ['text-secondary', 'background'],
    ['atento-secondary', 'surface'],
    ['atento-secondary', 'background'],
    ['surface', 'atento-primary'],
    ['surface', 'atento-complementary'],
    ['error', 'surface'],
    ['error', 'background'],
  ])('texto %s sobre %s alcanza 4.5:1', (foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ['atento-secondary', 'surface'],
    ['atento-secondary', 'background'],
    ['atento-secondary', 'atento-accent'],
    ['error', 'surface'],
  ])('borde/foco %s sobre %s alcanza 3:1', (foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(3);
  });
});
