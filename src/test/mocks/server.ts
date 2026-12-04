import { setupServer } from 'msw/node';

// Sin handlers globales ni backend ficticio por defecto.
export const server = setupServer();
