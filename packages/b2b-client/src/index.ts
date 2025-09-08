// Auth client exports
export { createB2BAuthClient, B2BAuthClient } from './lib/auth-client';
export type { TokenExchangeResult } from './lib/auth-client';

// Error exports
export { TokenExchangeError } from './lib/errors/token-exchange-error';
export { ConfigError } from './lib/errors/config-error';

// Type exports
export type { AuthClientConfig } from './utils/config';