import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="max-w-lg">
      <p className="text-sm font-semibold text-atento-secondary">Error 404</p>
      <h1 className="mt-3 text-[2rem] leading-tight font-bold">
        Página no encontrada
      </h1>
      <p className="mt-4 leading-relaxed text-text-secondary">
        La dirección no corresponde a una pantalla disponible.
      </p>
      <Link
        className="mt-6 inline-flex min-h-11 items-center rounded-lg font-semibold text-atento-secondary underline underline-offset-4 hover:text-atento-primary active:text-atento-complementary"
        to="/"
      >
        Volver al inicio
      </Link>
    </section>
  );
}
