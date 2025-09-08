# B2B Edition GraphQL Client - Technical Design Document

## Overview

This document outlines the technical design for a JavaScript client library for the B2B Edition Storefront GraphQL API. The client provides type-safe access to BigCommerce's B2B Edition GraphQL API with manual token management and minimal complexity.

## Background

The B2B Edition API is an independent GraphQL API that extends BigCommerce platform capabilities for B2B commerce. It requires a two-token authentication flow:

1. **Token Exchange**: Convert BigCommerce customer tokens to B2B JWT tokens via REST API
2. **GraphQL Operations**: Use B2B JWT tokens for GraphQL queries

## Design Principles

- **Manual token management** - Host application controls all token lifecycle
- **Minimal state** - Client doesn't track customer or session state
- **Simple logging** - Critical errors and key operations only
- **Clean separation** - Authentication and GraphQL as distinct concerns
- **Type safety** - Compile-time type checking via GraphQL Tada

## Architecture

### File Structure

```
src/
├── lib/
│   ├── auth-client.ts         # Token exchange functionality
│   ├── graphql-client.ts      # GraphQL operations
│   ├── types.ts               # Tada-generated types
│   └── errors/
│       ├── token-exchange-error.ts
│       ├── graphql-error.ts
│       └── config-error.ts
├── utils/
│   ├── logger.ts              # Simple console logging
│   ├── config.ts              # Configuration validation
│   └── headers.ts             # HTTP header builders
└── index.ts                   # Public API exports
```

### Dependencies

```json
{
  "dependencies": {
    "@0no-co/graphql.web": "^1.1.2",
    "gql.tada": "^1.x.x",
    "std-env": "^3.9.0"
  }
}
```

## Core Components

### 1. Authentication Client

Handles token exchange between BigCommerce customer tokens and B2B JWT tokens.

#### Configuration

```typescript
interface AuthClientConfig {
  storeHash: string;           // BigCommerce store hash
  b2bApiToken: string;         // B2B API token (server-side only)
  channelId?: string;          // Optional, defaults to '1'
  b2bApiHost?: string;         // Optional, defaults to 'https://api-b2b.bigcommerce.com'
}
```

#### Public API

```typescript
class B2BAuthClient {
  constructor(config: AuthClientConfig);
  
  async exchangeToken(params: {
    customerId: string;
    customerAccessToken: string;
    expiresAt?: string;
  }): Promise<TokenExchangeResult>;
}

type TokenExchangeResult = {
  success: true;
  jwtToken: string;
  expiresAt: string;
} | {
  success: false;
  error: TokenExchangeError;
};
```

#### Implementation Details

- **Endpoint**: `POST https://api-b2b.bigcommerce.com/api/io/auth/customers/storefront`
- **Headers**: 
  - `Content-Type: application/json`
  - `authToken: {b2bApiToken}` (NOT Authorization Bearer)
- **Request Body**:
  ```json
  {
    "channelId": "1",
    "customerId": "123",
    "customerAccessToken": {
      "value": "token",
      "expiresAt": "2024-01-01T00:00:00.000Z"
    }
  }
  ```

### 2. GraphQL Client

Handles all B2B GraphQL operations using JWT tokens.

#### Configuration

```typescript
interface GraphQLClientConfig {
  storeHash: string;           // BigCommerce store hash
  jwtToken: string;            // B2B JWT token from token exchange
  channelId?: string;          // Optional, defaults to '1'
  graphqlEndpoint?: string;    // Optional, defaults to 'https://api-b2b.bigcommerce.com/graphql'
}
```

#### Public API

```typescript
class B2BGraphQLClient {
  constructor(config: GraphQLClientConfig);
  
  async query<TResult, TVariables>(
    query: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables
  ): Promise<TResult>;
  
  async mutation<TResult, TVariables>(
    mutation: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables
  ): Promise<TResult>;
}
```

#### Implementation Details

- **Endpoint**: `POST https://api-b2b.bigcommerce.com/graphql`
- **Headers**:
  - `Content-Type: application/json`
  - `Authorization: Bearer {jwtToken}`
  - `X-Store-Hash: {storeHash}`
  - `X-Channel-Id: {channelId}`

### 3. Type Safety via GraphQL Tada

#### Setup

```typescript
// types.ts
import { initGraphQLTada } from 'gql.tada';
import type { introspection } from './graphql-env.d.ts';

export const graphql = initGraphQLTada<{
  introspection: introspection;
  scalars: {
    DateTime: string;
    Decimal: string;
    ID: string;
  };
}>();

export type { FragmentOf, ResultOf, VariablesOf } from 'gql.tada';
export { readFragment } from 'gql.tada';
```

#### Code Generation

```bash
# Package.json script for type generation
"gen-types": "dotenv -e .env.local -- gql.tada generate-schema --output ./src/graphql-env.d.ts"
```

## Error Handling

### Error Types

```typescript
class TokenExchangeError extends Error {
  readonly code: 'TOKEN_EXCHANGE_FAILED' | 'CUSTOMER_NOT_B2B' | 'INVALID_CREDENTIALS' | 'NETWORK_ERROR';
  readonly originalResponse?: any;
  
  constructor(code: TokenExchangeError['code'], message: string, originalResponse?: any) {
    super(message);
    this.name = 'TokenExchangeError';
    this.code = code;
    this.originalResponse = originalResponse;
  }
}

class GraphQLError extends Error {
  readonly code: 'GRAPHQL_ERROR' | 'NETWORK_ERROR' | 'INVALID_TOKEN' | 'RATE_LIMITED';
  readonly graphqlErrors?: any[];
  
  constructor(code: GraphQLError['code'], message: string, graphqlErrors?: any[]) {
    super(message);
    this.name = 'GraphQLError';
    this.code = code;
    this.graphqlErrors = graphqlErrors;
  }
}

class ConfigError extends Error {
  readonly code: 'INVALID_CONFIG';
  readonly missingFields: string[];
  
  constructor(missingFields: string[]) {
    super(`Missing required configuration fields: ${missingFields.join(', ')}`);
    this.name = 'ConfigError';
    this.code = 'INVALID_CONFIG';
    this.missingFields = missingFields;
  }
}
```

### Error Scenarios

| Scenario | Error Type | Code | Handling |
|----------|------------|------|----------|
| Customer not in B2B system | `TokenExchangeError` | `CUSTOMER_NOT_B2B` | Normal - customer isn't B2B enabled |
| Invalid B2B API token | `TokenExchangeError` | `INVALID_CREDENTIALS` | Check token configuration |
| Expired JWT token | `GraphQLError` | `INVALID_TOKEN` | Host app should refresh token |
| Network failure | `TokenExchangeError`/`GraphQLError` | `NETWORK_ERROR` | Retry with backoff |
| Missing config | `ConfigError` | `INVALID_CONFIG` | Fix configuration |

## Logging

### Simple Logger Implementation

```typescript
interface Logger {
  error(message: string, context?: any): void;
  info(message: string): void;
}

const logger: Logger = {
  error: (message: string, context?: any) => {
    console.error(`[B2B Client Error]: ${message}`, context || '');
  },
  info: (message: string) => {
    console.info(`[B2B Client]: ${message}`);
  }
};
```

### Logging Events

- **Token exchange success**: `logger.info('Token exchange successful')`
- **Token exchange failure**: `logger.error('Token exchange failed', { error, customerId })`
- **GraphQL request failure**: `logger.error('GraphQL request failed', { query, variables, error })`
- **Configuration errors**: `logger.error('Invalid configuration', { missingFields })`

## Public API

### Factory Functions

```typescript
// Main exports
export function createB2BAuthClient(config: AuthClientConfig): B2BAuthClient;
export function createB2BGraphQLClient(config: GraphQLClientConfig): B2BGraphQLClient;

// Type exports
export { graphql } from './lib/types';
export type { FragmentOf, ResultOf, VariablesOf } from './lib/types';

// Error exports
export { TokenExchangeError, GraphQLError, ConfigError } from './lib/errors';
```

### Usage Examples

#### Basic Token Exchange

```typescript
import { createB2BAuthClient } from '@aes/b2b-client';

const authClient = createB2BAuthClient({
  storeHash: 'abc123',
  b2bApiToken: process.env.B2B_API_TOKEN
});

const result = await authClient.exchangeToken({
  customerId: '123',
  customerAccessToken: 'bc-customer-token'
});

if (result.success) {
  // Store token in session
  sessionStorage.setItem('b2b_jwt', result.jwtToken);
} else {
  // Handle error
  console.error('Token exchange failed:', result.error.message);
}
```

## Configuration

### Required Environment Variables

```bash
# For token exchange (server-side only)
B2B_API_TOKEN=your-b2b-api-token           # From B2B Edition app settings
BIGCOMMERCE_STORE_HASH=your-store-hash     # From BigCommerce admin

# Optional (with defaults)
BIGCOMMERCE_CHANNEL_ID=1                   # Default: '1'
B2B_API_HOST=https://api-b2b.bigcommerce.com
B2B_GRAPHQL_ENDPOINT=https://api-b2b.bigcommerce.com/graphql
```

### Validation

```typescript
function validateAuthConfig(config: AuthClientConfig): void {
  const required = ['storeHash', 'b2bApiToken'];
  const missing = required.filter(field => !config[field]);
  
  if (missing.length > 0) {
    throw new ConfigError(missing);
  }
}

function validateGraphQLConfig(config: GraphQLClientConfig): void {
  const required = ['storeHash', 'jwtToken'];
  const missing = required.filter(field => !config[field]);
  
  if (missing.length > 0) {
    throw new ConfigError(missing);
  }
}
```

## Build Configuration

### TypeScript Configuration

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "declaration": true,
    "outDir": "./dist",
    "strict": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*"],
  "exclude": ["dist", "node_modules"]
}
```

### Build Setup (tsup)

```typescript
// tsup.config.ts
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  minify: false
});
```

## Security Considerations

1. **Server-side only**: B2B API tokens must never be exposed to the client-side
2. **JWT handling**: Host applications should securely store JWT tokens
3. **Token refresh**: Host applications must implement token refresh logic
4. **HTTPS only**: All API calls must use HTTPS endpoints
5. **Environment variables**: Sensitive tokens should be stored in environment variables