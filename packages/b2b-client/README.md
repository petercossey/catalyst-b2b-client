# @bigcommerce/b2b-client

BigCommerce B2B Edition API client for Catalyst applications.

## Overview

This package provides type-safe access to the BigCommerce B2B Edition GraphQL API with manual token management and minimal complexity.

## Features

- Token exchange from BigCommerce customer tokens to B2B JWT tokens
- Type-safe GraphQL operations with gql.tada
- Simple error handling and logging
- Manual token lifecycle management
- Minimal dependencies

## Installation

```bash
pnpm add @bigcommerce/b2b-client
```

## Usage

### Token Exchange

```typescript
import { createB2BAuthClient } from '@bigcommerce/b2b-client';

const authClient = createB2BAuthClient({
  storeHash: 'your-store-hash',
  b2bApiToken: process.env.B2B_API_TOKEN, // Server-side only
});

const result = await authClient.exchangeToken({
  customerId: '123',
  customerAccessToken: 'customer-token',
});

if (result.success) {
  const jwtToken = result.jwtToken;
  // Use JWT for GraphQL operations
}
```

### GraphQL Operations

```typescript
import { createB2BGraphQLClient, graphql } from '@bigcommerce/b2b-client';

const client = createB2BGraphQLClient({
  storeHash: 'your-store-hash',
  jwtToken: 'b2b-jwt-token',
});

const query = graphql(`
  query GetCompany {
    company {
      entityId
      name
    }
  }
`);

const data = await client.query(query);
```

## Development

```bash
# Install dependencies
pnpm install

# Build package
pnpm build

# Run type checking
pnpm typecheck

# Generate GraphQL schema types
pnpm gen-schema

# Test with live API
pnpm test:live
```