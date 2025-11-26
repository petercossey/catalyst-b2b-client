# Contributing to @bigcommerce/b2b-client

This document helps developers understand the B2B integration and continue improving it.

## Context

This project has two GraphQL API integrations:

1. **BigCommerce Storefront API** (`@bigcommerce/catalyst-client`) - The main commerce API for products, cart, checkout
2. **B2B Storefront API** (`@bigcommerce/b2b-client`) - A separate API for B2B features like company management, quotes, shopping lists

The B2B client is a local package at `packages/b2b-client/` with an integration layer at `core/lib/b2b/`. The goal is to provide simple, best-practice Next.js patterns for adding B2B features.

## Architecture

### Package (`packages/b2b-client/`)

The core client library that handles:

- **Token management** - Automatic JWT token exchange and refresh via `TokenManager`
- **GraphQL execution** - Type-safe queries/mutations via `fetch()` method
- **Error handling** - Typed `B2BError` with codes like `INVALID_TOKEN`, `CUSTOMER_NOT_B2B`
- **Lifecycle hooks** - `beforeRequest`, `onError`, `onTokenExchange` for extensibility

Key files:
- `src/lib/b2b-client.ts` - Core `B2BClient` class with `fetch()` method
- `src/lib/token-manager.ts` - Handles B2B JWT token exchange
- `src/utils/config.ts` - Zod-validated configuration schema

### Integration Layer (`core/lib/b2b/`)

The Next.js application layer that provides:

- **Singleton client** - Single `b2bClient` instance, customer passed per-request
- **Session helpers** - `getB2BCustomer()`, `isB2BCustomer()` to get auth state
- **Data fetching** - `withB2BData()` wrapper with graceful error handling

Key files:
- `core/lib/b2b/client.ts` - Singleton client and session helpers
- `core/lib/b2b/index.ts` - Public API exports and `withB2BData()` helper
- `core/lib/b2b/config.ts` - Environment-based configuration

## Current Capabilities

| Feature | Status |
|---------|--------|
| Singleton client with per-request tokens | ✅ |
| Unified `fetch()` method (aligned with catalyst-client) | ✅ |
| Type-safe GraphQL with gql.tada | ✅ |
| Next.js fetch options (`cache`, `revalidate`, `tags`) | ✅ |
| Error policies ('none', 'all', 'ignore') | ✅ |
| Lifecycle hooks | ✅ |
| Integration helpers (`withB2BData`, `isB2BCustomer`) | ✅ |
| Server action factory (`createB2BServerAction`) | ❌ |
| React hooks for client components | ❌ |
| B2B route middleware | ❌ |

## Potential Improvements

### Server Action Factory

A utility for creating type-safe server actions with automatic revalidation:

```typescript
// Potential API
export const createQuote = createB2BServerAction({
  document: CreateQuoteMutation,
  revalidateTags: ['quotes'],
});
```

### React Hooks

If client-side B2B data fetching becomes needed:

```typescript
// Potential API
const { data, error, isLoading } = useB2BQuery(GetQuotesQuery, { first: 10 });
```

Consider using SWR (already used in Catalyst) vs React Query.

### B2B Route Middleware

Following the pattern in `core/middlewares/with-auth.ts`, a `withB2B` middleware could protect B2B-only routes. Evaluate whether this adds value over the simpler `requireB2BCustomer()` pattern.

## Design Principles

1. **Align with Catalyst patterns** - Follow how `@bigcommerce/catalyst-client` does things
2. **Server-first** - Prefer React Server Components; only add client hooks if genuinely needed
3. **Simple > Clever** - Developers should understand the API without reading docs
4. **Type safety** - No `any` casts; leverage gql.tada for full type inference
5. **Composable** - Small utilities that work together, not monolithic helpers

## Development

```bash
# Build all packages
pnpm build

# Type check everything
pnpm typecheck

# Run dev server
pnpm dev

# Build just the B2B package
pnpm build --filter=@bigcommerce/b2b-client
```

## Testing

1. Set environment variables in `.env.local`:
   ```
   B2B_EDITION_ENABLED=true
   B2B_API_TOKEN=your-token
   ```
2. Log in as a B2B-enabled customer
3. Visit `/b2b-test` to verify the integration works

## Example Usage

```typescript
// In a React Server Component
import { graphql, isB2BCustomer, withB2BData } from '~/lib/b2b';

const GetCompanyQuery = graphql(`
  query GetCompany {
    company {
      id
      name
    }
  }
`);

export async function CompanyInfo() {
  if (!(await isB2BCustomer())) {
    return null;
  }

  const { data, error } = await withB2BData(GetCompanyQuery);

  if (error || !data?.company) {
    return null;
  }

  return <div>{data.company.name}</div>;
}
```

## Claude Code Prompt

When starting a new session to work on B2B improvements:

```
I'm working on improving the B2B API integration in this Catalyst/Next.js storefront.

Read packages/b2b-client/CONTRIBUTING.md to understand the architecture. Then explore the implementation in packages/b2b-client/src/ and core/lib/b2b/ to see how it works.

Propose improvements that would provide the best developer experience for adding B2B features to the storefront. Focus on keeping things simple and aligned with existing Catalyst patterns.
```
