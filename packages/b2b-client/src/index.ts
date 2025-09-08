// Auth client exports
export { createB2BAuthClient, B2BAuthClient } from './lib/auth-client';
export type { TokenExchangeResult } from './lib/auth-client';

// GraphQL client exports
export { createB2BGraphQLClient, B2BGraphQLClient } from './lib/graphql-client';

// Type system exports
export { graphql } from './lib/types';
export type { FragmentOf, ResultOf, VariablesOf } from './lib/types';
export { readFragment } from './lib/types';

// Error exports
export { TokenExchangeError } from './lib/errors/token-exchange-error';
export type { TokenExchangeErrorCode } from './lib/errors/token-exchange-error';
export { GraphQLError } from './lib/errors/graphql-error';
export type { GraphQLErrorCode } from './lib/errors/graphql-error';
export { ConfigError } from './lib/errors/config-error';

// Configuration type exports
export type { AuthClientConfig, GraphQLClientConfig } from './utils/config';