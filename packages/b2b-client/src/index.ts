// Main B2B client exports
export { createB2BClient, B2BClient } from './lib/b2b-client';
export type {
  B2BFetchConfig,
  B2BFetchOptions,
  B2BResponse,
  ErrorPolicy,
} from './lib/b2b-client';

// Type system exports
export { graphql } from './lib/types';
export type { FragmentOf, ResultOf, VariablesOf } from './lib/types';
export { readFragment } from './lib/types';

// Error exports
export { B2BError } from './lib/errors/b2b-error';
export type { B2BErrorCode, B2BErrorOperation } from './lib/errors/b2b-error';

// Configuration type exports
export type {
  B2BConfig,
  Customer,
  // Lifecycle hook types
  BeforeRequestHook,
  OnErrorHook,
  OnTokenExchangeHook,
  TokenExchangeEvent,
} from './utils/config';

// NextAuth integration exports
export {
  withB2BAuth,
  createB2BJwtCallback,
  createB2BSessionCallback,
  getB2BClientFromSession,
} from './integrations/nextauth';
export type { B2BNextAuthConfig } from './integrations/nextauth';