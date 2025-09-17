# @bigcommerce/b2b-client

A modern, type-safe BigCommerce B2B Edition API client for Catalyst applications. Provides seamless access to B2B Edition features including company accounts, quotes, buyer approval workflows, and role-based access control.

## Features

- 🚀 **Unified API** - Single client handles authentication and GraphQL operations
- 🔒 **Automatic Token Management** - Token exchange, caching, and refresh handled automatically  
- 🎯 **Type-Safe GraphQL** - Full type safety with gql.tada integration
- ✅ **Runtime Validation** - Zod-powered configuration validation
- 🏗️ **NextAuth.js Integration** - Drop-in helpers for seamless authentication
- 🛡️ **Robust Error Handling** - Comprehensive error handling with context
- ⚡ **Performance Optimized** - Built-in caching and request optimization
- 🎨 **Developer Friendly** - Clean API with excellent TypeScript support

## Quick Start

### Installation

This package is part of the BigCommerce Catalyst monorepo and is automatically available through workspace dependencies.

```bash
# For monorepo development - no installation needed
# The package is already configured in core/package.json as:
# "@bigcommerce/b2b-client": "workspace:^"

# To use in your Catalyst application, simply import:
import { createB2BClient, graphql } from '@bigcommerce/b2b-client';
```

### Environment Configuration

```env
# Required
B2B_API_TOKEN=your-b2b-api-token
BIGCOMMERCE_STORE_HASH=your-store-hash

# Optional
BIGCOMMERCE_CHANNEL_ID=1
B2B_EDITION_ENABLED=true
B2B_API_HOST=https://api-b2b.bigcommerce.com
```

### Basic Usage

```typescript
import { createB2BClient, graphql } from '@bigcommerce/b2b-client';

// Create type-safe GraphQL query
const GetCompanyQuery = graphql(`
  query GetCompany {
    customer {
      company {
        entityId
        companyName
        companyStatus
      }
    }
  }
`);

// Create client with automatic token management
const client = createB2BClient({
  storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
  b2bApiToken: process.env.B2B_API_TOKEN!,
  customer: {
    id: 'customer-id',
    accessToken: 'customer-access-token',
  },
});

// Execute query - token exchange happens automatically
const data = await client.query(GetCompanyQuery);
console.log(data.customer?.company?.companyName);
```

## API Reference

### Configuration

```typescript
interface B2BConfig {
  storeHash: string;                    // BigCommerce store hash
  b2bApiToken: string;                  // B2B Edition API token (server-side only)
  channelId?: string;                   // Channel ID (default: '1')
  customer?: Customer;                  // Optional: Customer for token exchange
  b2bApiHost?: string;                  // Optional: Custom B2B API host
  graphqlEndpoint?: string;             // Optional: Custom GraphQL endpoint
}

interface Customer {
  id: string;                           // Customer ID
  accessToken: string;                  // Customer access token
  expiresAt?: string;                   // Optional: Token expiration
}
```

### Client Creation

```typescript
import { createB2BClient } from '@bigcommerce/b2b-client';

// Option 1: With customer in configuration (recommended for server components)
const client = createB2BClient({
  storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
  b2bApiToken: process.env.B2B_API_TOKEN!,
  customer: {
    id: session.user.customerId,
    accessToken: session.user.customerAccessToken,
  },
});

// Option 2: Without customer (provide per query for flexibility)
const client = createB2BClient({
  storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
  b2bApiToken: process.env.B2B_API_TOKEN!,
});
```

### Executing Queries & Mutations

```typescript
import { graphql } from '@bigcommerce/b2b-client';

// Define type-safe operations
const GetQuotesQuery = graphql(`
  query GetQuotes($first: Int!) {
    customer {
      quotes(first: $first) {
        edges {
          node {
            entityId
            status
            createdAt
          }
        }
      }
    }
  }
`);

const CreateQuoteMutation = graphql(`
  mutation CreateQuote($input: CreateQuoteInput!) {
    createQuote(input: $input) {
      quote {
        entityId
        status
      }
    }
  }
`);

// Execute with customer in client config
const quotes = await client.query(GetQuotesQuery, { first: 10 });

// Execute with customer override
const quotes = await client.query(
  GetQuotesQuery, 
  { first: 10 },
  { id: 'customer-id', accessToken: 'customer-token' }
);

// Execute mutation
const newQuote = await client.mutation(CreateQuoteMutation, {
  input: { /* quote data */ }
});
```

### Error Handling

```typescript
import { B2BError } from '@bigcommerce/b2b-client';

try {
  const data = await client.query(MyQuery);
} catch (error) {
  if (error instanceof B2BError) {
    switch (error.code) {
      case 'CUSTOMER_NOT_B2B':
        // Customer is not B2B enabled - handle gracefully
        console.log('Customer is not B2B enabled');
        break;
      case 'INVALID_TOKEN':
        // Token expired - refresh session
        await refreshSession();
        break;
      case 'CONFIG_ERROR':
        // Configuration issue - check environment variables
        console.error('Configuration error:', error.message);
        break;
      default:
        console.error(`${error.operation} error:`, error.message);
    }
  }
}
```

#### Error Codes

| Operation | Code | Description |
|-----------|------|-------------|
| `config` | `CONFIG_ERROR` | Invalid configuration |
| `auth` | `CUSTOMER_NOT_B2B` | Customer is not B2B enabled |
| `auth` | `INVALID_CREDENTIALS` | Invalid B2B API token |
| `auth` | `TOKEN_EXCHANGE_FAILED` | Token exchange failed |
| `graphql` | `GRAPHQL_ERROR` | GraphQL query/mutation error |
| `graphql` | `INVALID_TOKEN` | JWT token expired/invalid |
| `graphql` | `RATE_LIMITED` | Too many requests |
| `*` | `NETWORK_ERROR` | Network/connection error |

## NextAuth.js Integration

### Automatic Integration

```typescript
// core/auth/index.ts (App Router)
import { withB2BAuth } from '@bigcommerce/b2b-client';

export default NextAuth(
  withB2BAuth(
    {
      storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
      b2bApiToken: process.env.B2B_API_TOKEN!,
    },
    {
      providers: [
        // Your providers
      ],
      // Your other NextAuth options
    }
  )
);
```

### Manual Integration (Current Catalyst Pattern)

```typescript
// core/auth/index.ts
import { performB2BTokenExchange } from '~/lib/b2b/token-exchange';

// Inside your authorize function
const user: User = {
  name: `${result.customer.firstName} ${result.customer.lastName}`,
  email: result.customer.email,
  customerId: result.customer.entityId.toString(),
  customerAccessToken: result.customerAccessToken.value,
  cartId: result.cart?.entityId,
};

// Check B2B access if B2B is enabled
const b2bData = await performB2BTokenExchange({
  customerId: result.customer.entityId.toString(),
  customerAccessToken: result.customerAccessToken.value,
});

if (b2bData) {
  user.isB2BCustomer = b2bData.isB2BCustomer;
}

return user;
```

### Helper Function Integration

```typescript
import { createB2BJwtCallback, createB2BSessionCallback } from '@bigcommerce/b2b-client';

export default NextAuth({
  providers: [...],
  callbacks: {
    jwt: createB2BJwtCallback({
      storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
      b2bApiToken: process.env.B2B_API_TOKEN!,
    }),
    session: createB2BSessionCallback(),
  },
});
```

### Using in Server Components

```typescript
import { getB2BClientFromSession } from '@bigcommerce/b2b-client';
import { auth } from '~/auth';

export async function B2BDashboard() {
  const session = await auth();
  
  const client = getB2BClientFromSession(session, {
    storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
    b2bApiToken: process.env.B2B_API_TOKEN!,
  });

  if (!client) {
    return <div>B2B features not available</div>;
  }

  const data = await client.query(GetCompanyQuery);
  
  return (
    <div>
      <h1>Company: {data.customer?.company?.companyName}</h1>
    </div>
  );
}
```

### Catalyst Simplified Pattern

```typescript
import { getB2BClient } from '~/lib/b2b';

export async function B2BDashboard() {
  // Automatic session handling and client creation
  const client = await getB2BClient();

  if (!client) {
    return <div>B2B features not available</div>;
  }

  const data = await client.query(GetCompanyQuery);
  
  return (
    <div>
      <h1>Company: {data.customer?.company?.companyName}</h1>
    </div>
  );
}
```

## Catalyst Integration

### Core B2B Utilities

Catalyst provides a high-level integration layer in `~/lib/b2b` for seamless B2B feature integration:

```typescript
import { withB2BData, withB2BMutation, isB2BCustomer, requireB2BCustomer } from '~/lib/b2b';

// Execute B2B query with graceful fallback
const data = await withB2BData(GetCompanyQuery, variables, {
  skipIfDisabled: true,    // Skip if B2B is disabled (default: true)
  throwOnError: false,     // Return null instead of throwing (default: false)
});

// Execute B2B mutation
const result = await withB2BMutation(CreateQuoteMutation, variables);

// Check if current user is B2B customer
const isB2B = await isB2BCustomer();

// Throw error if user is not B2B customer
await requireB2BCustomer(); // Throws if not B2B

// Fallback pattern
const displayValue = withB2BFallback(data?.companyName, 'Individual Customer');
```

### Environment-Based Configuration

```typescript
// Automatic configuration from environment
import { isB2BEnabled, getB2BClient } from '~/lib/b2b';

if (isB2BEnabled()) {
  const client = await getB2BClient(); // Returns null if user not B2B
  if (client) {
    const data = await client.query(MyQuery);
  }
}
```

### Server Component Integration

```typescript
// Automatic session-based client creation
import { getB2BClient } from '~/lib/b2b';

async function B2BComponent() {
  const client = await getB2BClient();
  
  if (!client) {
    return <div>B2B features not available</div>;
  }

  const data = await client.query(GetCompanyQuery);
  return <div>Company: {data.customer?.company?.companyName}</div>;
}
```

## React Server Components

### Conditional B2B Features

```typescript
// app/account/page.tsx
import { Suspense } from 'react';
import { createB2BClient, graphql } from '@bigcommerce/b2b-client';
import { getServerSession } from 'next-auth';

const GetB2BInfoQuery = graphql(`
  query GetB2BInfo {
    customer {
      company { companyName }
      userInfo { companyRoleName }
    }
  }
`);

async function B2BInfo() {
  const session = await getServerSession();
  
  if (!session?.user?.isB2BCustomer) {
    return null; // Hide B2B features for regular customers
  }

  try {
    const client = createB2BClient({
      storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
      b2bApiToken: process.env.B2B_API_TOKEN!,
      customer: {
        id: session.user.customerId,
        accessToken: session.user.customerAccessToken,
      },
    });

    const data = await client.query(GetB2BInfoQuery);
    
    return (
      <div className="b2b-info">
        <h3>Company: {data.customer?.company?.companyName}</h3>
        <p>Role: {data.customer?.userInfo?.companyRoleName}</p>
      </div>
    );
  } catch (error) {
    console.error('Failed to load B2B info:', error);
    return <div>Unable to load company information</div>;
  }
}

export default function AccountPage() {
  return (
    <div>
      <h1>Account Dashboard</h1>
      <Suspense fallback={<div>Loading...</div>}>
        <B2BInfo />
      </Suspense>
    </div>
  );
}
```

### Graceful Error Handling Pattern

```typescript
// Available in Catalyst as a built-in utility
import { withB2BData } from '~/lib/b2b';

// Usage - handles all the complexity automatically
const data = await withB2BData(GetCompanyQuery, variables, {
  skipIfDisabled: true,
  throwOnError: false
});

// Custom implementation example
async function withB2BData<T>(
  query: TypedDocumentNode<T>,
  fallback: T | null = null
): Promise<T | null> {
  try {
    const session = await auth();
    if (!session?.user?.isB2BCustomer) return fallback;

    const client = createB2BClient({
      storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
      b2bApiToken: process.env.B2B_API_TOKEN!,
      customer: {
        id: session.user.customerId,
        accessToken: session.user.customerAccessToken,
      },
    });

    return await client.query(query);
  } catch (error) {
    console.error('B2B data fetch failed:', error);
    return fallback; // Graceful degradation
  }
}
```

## Testing

### Test Commands

```bash
# Basic integration test
pnpm test

# Comprehensive test suite
pnpm test:comprehensive

# Generate GraphQL schema types
pnpm gen-schema
```

### Required Environment Variables

Create `.env.local` for testing:

```env
B2B_API_TOKEN=your-b2b-api-token
BIGCOMMERCE_STORE_HASH=your-store-hash
BIGCOMMERCE_CHANNEL_ID=1

# Test customer (must be B2B enabled)
TEST_B2B_CUSTOMER_ID=123
TEST_B2B_CUSTOMER_TOKEN=customer-access-token
```

### Testing Checklist

1. **B2B Customer Flow**
   - ✅ Client creation with valid config
   - ✅ Successful query execution
   - ✅ Automatic token exchange
   - ✅ Token caching and reuse

2. **Non-B2B Customer Flow**  
   - ✅ Graceful error handling
   - ✅ No application crashes
   - ✅ Proper error codes returned

3. **Configuration Validation**
   - ✅ Invalid config detection
   - ✅ Descriptive error messages
   - ✅ Runtime validation with Zod

4. **NextAuth Integration**
   - ✅ Session enhancement
   - ✅ B2B capability detection
   - ✅ Proper callback integration

## Performance Considerations

### Token Caching

The client automatically caches tokens and reuses them until near expiration (5-minute buffer):

```typescript
// Token is cached after first exchange
const result1 = await client.query(Query1); // Token exchange happens
const result2 = await client.query(Query2); // Reuses cached token
const result3 = await client.query(Query3); // Reuses cached token
```

### Client Reuse & Caching

The Catalyst integration automatically handles client caching per customer session:

```typescript
// ✅ Automatic client caching in Catalyst
import { getB2BClient } from '~/lib/b2b';

const client1 = await getB2BClient(); // Creates new client
const client2 = await getB2BClient(); // Returns cached client (same customer)

// Client is cached until customer changes or session expires
// Cache key: session.user.customerId
```

For standalone usage, reuse client instances to benefit from token caching:

```typescript
// ✅ Good - reuse client
const client = createB2BClient(config);
const quotes = await client.query(GetQuotesQuery);
const company = await client.query(GetCompanyQuery);

// ❌ Less efficient - creates new client each time
const quotes = await createB2BClient(config).query(GetQuotesQuery);
const company = await createB2BClient(config).query(GetCompanyQuery);
```

### Token Lifecycle Management

```typescript
// Token caching happens automatically
const client = createB2BClient(config);

// First query: Exchanges customer token for B2B JWT
const result1 = await client.query(Query1); 

// Subsequent queries: Reuses cached JWT token
const result2 = await client.query(Query2);
const result3 = await client.query(Query3);

// Token refresh: Automatically refreshes 5 minutes before expiry
// Error recovery: Clears cache and retries on 401 errors

// Manual cache clearing if needed
client.clearToken();
```

### Server Component Patterns

```typescript
// ✅ Efficient - single client for multiple operations
const client = createB2BClient(config);
const [quotes, company, orders] = await Promise.all([
  client.query(GetQuotesQuery),
  client.query(GetCompanyQuery),
  client.query(GetOrdersQuery),
]);

// ✅ Also efficient - parallel components with Suspense
<Suspense><QuotesComponent /></Suspense>
<Suspense><CompanyComponent /></Suspense>
<Suspense><OrdersComponent /></Suspense>
```

## Architecture

### Token Management Flow

1. **Client Creation**: Validate configuration with Zod
2. **First Query**: Automatic token exchange with B2B API
3. **Token Caching**: Store JWT with expiration tracking  
4. **Subsequent Queries**: Reuse cached token if valid
5. **Automatic Refresh**: Refresh token 5 minutes before expiry
6. **Error Recovery**: Clear cache and retry on token errors

### Security

- 🔒 **Server-side Only**: B2B API tokens never sent to client
- 🛡️ **Encrypted Sessions**: NextAuth handles secure session storage
- ⏰ **Token Expiration**: Automatic handling prevents stale tokens
- 🚫 **No Client Exposure**: JWT tokens remain on server
- ✅ **Input Validation**: All configuration validated at runtime

## Development

### Package Scripts

```bash
# Development
pnpm build              # Build package
pnpm dev                # Watch mode
pnpm typecheck          # Type checking

# Testing  
pnpm test               # Quick integration test
pnpm test:comprehensive # Full test suite

# Schema Management
pnpm gen-schema         # Generate GraphQL types

# Code Quality
pnpm lint               # Run ESLint
pnpm lint-fix          # Fix linting issues
```

### Package Structure

```
packages/b2b-client/
├── src/
│   ├── lib/
│   │   ├── b2b-client.ts           # Main unified client
│   │   ├── token-manager.ts        # Automatic token management
│   │   ├── types.ts                # gql.tada GraphQL types
│   │   └── errors/
│   │       └── b2b-error.ts        # Unified error handling
│   ├── integrations/
│   │   └── nextauth.ts             # NextAuth.js helpers
│   ├── utils/
│   │   ├── config.ts               # Zod configuration validation
│   │   ├── headers.ts              # HTTP header builders
│   │   └── logger.ts               # Logging utilities
│   └── index.ts                    # Package exports
├── scripts/
│   ├── test-simple.ts              # Basic integration test
│   ├── test-unified.ts             # Comprehensive test suite
│   └── generate-schema.js          # GraphQL schema generator
└── dist/                           # Built package
```