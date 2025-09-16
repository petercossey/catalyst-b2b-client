# @bigcommerce/b2b-client

BigCommerce B2B Edition API client for Catalyst applications, providing type-safe access to B2B Edition features including company accounts, quotes, buyer approval workflows, and role-based access control.

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Installation & Setup](#installation--setup)
- [Authentication Flow](#authentication-flow)
- [Core APIs](#core-apis)
- [Catalyst Integration](#catalyst-integration)
- [Error Handling](#error-handling)
- [Testing](#testing)
- [Production Considerations](#production-considerations)
- [Troubleshooting](#troubleshooting)
- [Development](#development)

## Overview

BigCommerce B2B Edition is a separate application that provides enterprise B2B capabilities on top of BigCommerce stores. This package enables Catalyst storefronts to:

- **Authenticate B2B customers** via token exchange
- **Execute type-safe GraphQL queries** against B2B Edition APIs
- **Manage B2B-specific features** like quotes, company hierarchies, and approval workflows
- **Integrate seamlessly** with NextAuth sessions and React Server Components
- **Handle token lifecycle** including automatic refresh and expiration

### Key Features

- ✅ **Type-safe GraphQL operations** with gql.tada
- ✅ **Automatic token exchange** from customer tokens to B2B JWT tokens
- ✅ **Server-side security** - tokens never exposed to client
- ✅ **Comprehensive error handling** with custom error classes
- ✅ **Token lifecycle management** with expiration and refresh
- ✅ **Graceful degradation** for non-B2B customers
- ✅ **Performance optimizations** with client caching
- ✅ **Live testing suite** for integration validation

## Architecture

### System Components

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Customer      │    │    Catalyst     │    │  BigCommerce    │
│    Browser      │◄──►│   Storefront    │◄──►│ Storefront API  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │                         │
                              ▼                         │
                       ┌─────────────────┐              │
                       │   NextAuth.js   │              │
                       │    Session      │              │
                       └─────────────────┘              │
                              │                         │
                              ▼                         ▼
                       ┌─────────────────┐    ┌─────────────────┐
                       │ B2B GraphQL     │    │ B2B Token       │
                       │    Client       │◄──►│   Exchange      │
                       └─────────────────┘    └─────────────────┘
                              │                         │
                              ▼                         ▼
                       ┌─────────────────┐    ┌─────────────────┐
                       │ B2B GraphQL     │    │  B2B Edition    │
                       │     API         │◄──►│      API        │
                       └─────────────────┘    └─────────────────┘
```

### Authentication Flow

1. **Customer Login**: Customer authenticates via BigCommerce Storefront API
2. **Token Exchange**: Customer Access Token → B2B JWT Token via B2B Edition API
3. **Session Storage**: B2B JWT stored in encrypted NextAuth session (server-side only)
4. **GraphQL Operations**: All B2B queries use JWT token with automatic refresh
5. **Graceful Fallback**: Non-B2B customers continue with regular storefront features

## Installation & Setup

### Package Installation

```bash
pnpm add @bigcommerce/b2b-client
```

### Environment Configuration

Add to your `.env.local`:

```env
# Enable B2B Edition features (required)
B2B_EDITION_ENABLED=true

# B2B Edition API token (required - from B2B Edition Control Panel)
B2B_API_TOKEN=your-b2b-api-token

# BigCommerce store configuration
BIGCOMMERCE_STORE_HASH=your-store-hash
BIGCOMMERCE_CHANNEL_ID=1

# Optional: Custom B2B API endpoints
B2B_API_HOST=https://api-b2b.bigcommerce.com
B2B_GRAPHQL_ENDPOINT=https://api-b2b.bigcommerce.com/graphql
```

## Authentication Flow

### Token Exchange Process

The B2B client handles the complete token exchange flow:

```typescript
import { createB2BAuthClient } from '@bigcommerce/b2b-client';

const authClient = createB2BAuthClient({
  storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
  b2bApiToken: process.env.B2B_API_TOKEN!,
  channelId: process.env.BIGCOMMERCE_CHANNEL_ID || '1',
});

// Exchange customer token for B2B JWT
const result = await authClient.exchangeToken({
  customerId: '123',
  customerAccessToken: 'customer-access-token-value',
  expiresAt: '2024-12-31T23:59:59Z', // Optional
});

if (result.success) {
  console.log('B2B JWT obtained:', result.jwtToken);
  console.log('Expires at:', result.expiresAt);
} else {
  console.error('Token exchange failed:', result.error.message);
  // Handle different error scenarios:
  // - INVALID_CREDENTIALS: Invalid B2B API token
  // - CUSTOMER_NOT_B2B: Customer not B2B enabled
  // - TOKEN_EXCHANGE_FAILED: General API failure
  // - NETWORK_ERROR: Connection issues
}
```

### Token Lifecycle Management

The package handles token expiration and refresh automatically:

```typescript
// Token expiration is checked before each GraphQL operation
// Automatic refresh occurs 5 minutes before expiry
// Failed tokens are gracefully handled without crashing
```

## Core APIs

### B2BAuthClient

Handles token exchange between BigCommerce customer tokens and B2B JWT tokens.

#### Configuration

```typescript
interface AuthClientConfig {
  storeHash: string;        // BigCommerce store hash
  b2bApiToken: string;      // B2B Edition API token (server-side only)
  channelId?: string;       // Channel ID (defaults to '1')
  b2bApiHost?: string;      // B2B API host (defaults to production)
}
```

#### Methods

```typescript
// Exchange customer token for B2B JWT
async exchangeToken(params: {
  customerId: string;
  customerAccessToken: string;
  expiresAt?: string;
}): Promise<TokenExchangeResult>

// Result types
type TokenExchangeResult = 
  | { success: true; jwtToken: string; expiresAt: string }
  | { success: false; error: TokenExchangeError }
```

### B2BGraphQLClient

Executes type-safe GraphQL operations against the B2B Edition API.

#### Configuration

```typescript
interface GraphQLClientConfig {
  storeHash: string;          // BigCommerce store hash
  jwtToken: string;           // B2B JWT token from exchange
  channelId?: string;         // Channel ID (defaults to '1')
  graphqlEndpoint?: string;   // GraphQL endpoint (defaults to production)
}
```

#### Methods

```typescript
// Execute queries
async query<TResult, TVariables>(
  query: TypedDocumentNode<TResult, TVariables>,
  variables?: TVariables
): Promise<TResult>

// Execute mutations
async mutation<TResult, TVariables>(
  mutation: TypedDocumentNode<TResult, TVariables>,
  variables?: TVariables
): Promise<TResult>
```

### Type-Safe GraphQL Operations

The package uses gql.tada for complete type safety:

```typescript
import { createB2BGraphQLClient, graphql } from '@bigcommerce/b2b-client';

// Create typed GraphQL operations
const GetCompanyQuery = graphql(`
  query GetCompany {
    customer {
      company {
        entityId
        companyName
        companyStatus
        companyRoles {
          edges {
            node {
              name
              permissions
            }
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
        createdAt
      }
    }
  }
`);

// Execute with full type safety
const client = createB2BGraphQLClient(config);
const companyData = await client.query(GetCompanyQuery);
const quoteResult = await client.mutation(CreateQuoteMutation, {
  input: { /* properly typed input */ }
});
```

## Catalyst Integration

### NextAuth Session Integration

Integrate B2B tokens with NextAuth for seamless authentication:

```typescript
// pages/api/auth/[...nextauth].ts or app/api/auth/[...nextauth]/route.ts
import { createB2BAuthClient } from '@bigcommerce/b2b-client';

export const authOptions = {
  callbacks: {
    async jwt({ token, user, account }) {
      if (account && user) {
        // Perform B2B token exchange after successful login
        if (process.env.B2B_EDITION_ENABLED === 'true') {
          const authClient = createB2BAuthClient({
            storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
            b2bApiToken: process.env.B2B_API_TOKEN!,
          });

          const b2bResult = await authClient.exchangeToken({
            customerId: user.id,
            customerAccessToken: user.customerAccessToken,
          });

          if (b2bResult.success) {
            token.b2bJwtToken = b2bResult.jwtToken;
            token.b2bTokenExpiresAt = b2bResult.expiresAt;
            token.isB2BCustomer = true;
          } else {
            // Customer is not B2B - continue as regular customer
            token.isB2BCustomer = false;
          }
        }
      }
      return token;
    },
    
    async session({ session, token }) {
      session.user.b2bJwtToken = token.b2bJwtToken;
      session.user.isB2BCustomer = token.isB2BCustomer;
      return session;
    },
  },
};
```

### Server Component Integration

Use B2B data in React Server Components with Suspense:

```typescript
// app/account/page.tsx
import { Suspense } from 'react';
import { createB2BGraphQLClient, graphql } from '@bigcommerce/b2b-client';
import { getServerSession } from 'next-auth';

const GetB2BCustomerQuery = graphql(`
  query GetB2BCustomer {
    customer {
      company {
        entityId
        companyName
      }
      userInfo {
        firstName
        lastName
        companyRoleName
      }
    }
  }
`);

async function B2BCustomerInfo() {
  const session = await getServerSession();
  
  if (!session?.user?.isB2BCustomer) {
    return null; // Hide B2B features for non-B2B customers
  }

  try {
    const client = createB2BGraphQLClient({
      storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
      jwtToken: session.user.b2bJwtToken,
    });

    const data = await client.query(GetB2BCustomerQuery);
    
    return (
      <div className="b2b-customer-info">
        <h3>Company: {data.customer?.company?.companyName}</h3>
        <p>Role: {data.customer?.userInfo?.companyRoleName}</p>
      </div>
    );
  } catch (error) {
    console.error('Failed to load B2B customer info:', error);
    return <div>Unable to load company information</div>;
  }
}

export default function AccountPage() {
  return (
    <div>
      <h1>Account Dashboard</h1>
      
      <Suspense fallback={<div>Loading company info...</div>}>
        <B2BCustomerInfo />
      </Suspense>
    </div>
  );
}
```

### Client Caching Pattern

Implement efficient client caching for performance:

```typescript
// lib/b2b-client.ts
import { createB2BGraphQLClient } from '@bigcommerce/b2b-client';

let cachedClient: B2BGraphQLClient | null = null;
let cachedToken: string | null = null;

export function getB2BGraphQLClient(jwtToken: string): B2BGraphQLClient {
  // Reuse client if token hasn't changed
  if (cachedClient && cachedToken === jwtToken) {
    return cachedClient;
  }

  // Create new client for new token
  cachedClient = createB2BGraphQLClient({
    storeHash: process.env.BIGCOMMERCE_STORE_HASH!,
    jwtToken,
    channelId: process.env.BIGCOMMERCE_CHANNEL_ID,
  });
  
  cachedToken = jwtToken;
  return cachedClient;
}
```

### Conditional B2B Features

Show B2B features only to B2B customers:

```typescript
// components/AccountMenu.tsx
import { getServerSession } from 'next-auth';

export async function AccountMenu() {
  const session = await getServerSession();
  const isB2B = session?.user?.isB2BCustomer;

  return (
    <nav>
      <a href="/account">Account Settings</a>
      <a href="/orders">Order History</a>
      
      {/* B2B-specific menu items */}
      {isB2B && (
        <>
          <a href="/quotes">Quotes</a>
          <a href="/company">Company Management</a>
          <a href="/approval-rules">Approval Rules</a>
        </>
      )}
    </nav>
  );
}
```

## Error Handling

The package provides comprehensive error handling with custom error classes:

### TokenExchangeError

Handles errors during customer token to B2B JWT exchange:

```typescript
import { TokenExchangeError } from '@bigcommerce/b2b-client';

try {
  const result = await authClient.exchangeToken(params);
} catch (error) {
  if (error instanceof TokenExchangeError) {
    switch (error.code) {
      case 'INVALID_CREDENTIALS':
        // B2B API token is invalid
        break;
      case 'CUSTOMER_NOT_B2B':
        // Customer is not B2B enabled
        break;
      case 'TOKEN_EXCHANGE_FAILED':
        // API returned error response
        break;
      case 'NETWORK_ERROR':
        // Connection/network issues
        break;
    }
  }
}
```

### GraphQLError

Handles GraphQL operation errors:

```typescript
import { GraphQLError } from '@bigcommerce/b2b-client';

try {
  const data = await client.query(query);
} catch (error) {
  if (error instanceof GraphQLError) {
    switch (error.code) {
      case 'INVALID_TOKEN':
        // JWT token expired or invalid
        break;
      case 'RATE_LIMITED':
        // Too many requests
        break;
      case 'GRAPHQL_ERROR':
        // GraphQL validation/execution error
        break;
      case 'NETWORK_ERROR':
        // Connection issues
        break;
    }
  }
}
```

### Graceful Error Handling Pattern

Implement graceful degradation for production resilience:

```typescript
async function withB2BData<T>(
  query: TypedDocumentNode<T>,
  variables?: any,
  fallback: T | null = null
): Promise<T | null> {
  try {
    const session = await getServerSession();
    
    if (!session?.user?.isB2BCustomer) {
      return fallback;
    }

    const client = getB2BGraphQLClient(session.user.b2bJwtToken);
    return await client.query(query, variables);
    
  } catch (error) {
    console.error('B2B data fetch failed:', error);
    return fallback; // Don't crash the page
  }
}
```

## Testing

### Live API Testing

The package includes comprehensive test scripts:

```bash
# Test complete integration flow
pnpm test

# Test token exchange only
pnpm test:auth

# Test GraphQL operations
pnpm test:graphql

# Full end-to-end test
pnpm test:e2e
```

### Required Test Environment Variables

Create `.env.local` with:

```env
# Standard configuration
B2B_API_TOKEN=your-token
BIGCOMMERCE_STORE_HASH=your-hash
BIGCOMMERCE_CHANNEL_ID=1

# Test-specific variables
TEST_B2B_CUSTOMER_ID=123
TEST_B2B_CUSTOMER_TOKEN=customer-access-token
```

### Integration Test Page

The Catalyst storefront includes a test page at `/b2b-test`:

```typescript
// Visit /b2b-test to verify:
// ✓ B2B Edition is enabled
// ✓ Current user is B2B customer
// ✓ Token exchange working
// ✓ GraphQL operations successful
// ✓ Session integration proper
```

### Manual Testing Checklist

1. **B2B Customer Login**
   - Login as B2B customer
   - Verify B2B features appear
   - Check session contains B2B token

2. **Non-B2B Customer Test**
   - Login as regular customer
   - Verify B2B features hidden
   - Confirm no errors occur

3. **Feature Flag Test**
   - Set `B2B_EDITION_ENABLED=false`
   - Verify all B2B features disabled
   - Confirm storefront works normally

4. **Error Scenarios**
   - Invalid B2B token
   - Network failures
   - Token expiration
   - GraphQL errors

## Production Considerations

### Security Best Practices

- ✅ **Server-side only**: B2B tokens never sent to client browser
- ✅ **Encrypted sessions**: NextAuth handles secure session encryption
- ✅ **Token expiration**: Automatic handling prevents stale tokens
- ✅ **API rate limiting**: Built-in retry logic and rate limit handling
- ✅ **Input validation**: All configuration validated before use

### Performance Optimizations

```typescript
// 1. Client caching - reuse clients with same token
let cachedClient: B2BGraphQLClient | null = null;

// 2. Token refresh buffer - refresh 5 minutes before expiry
const isTokenExpired = (expiresAt: string) => {
  const bufferMs = 5 * 60 * 1000; // 5 minutes
  return Date.now() >= Date.parse(expiresAt) - bufferMs;
};

// 3. Conditional execution - skip B2B entirely if disabled
if (!process.env.B2B_EDITION_ENABLED) return null;

// 4. Parallel component rendering with Suspense
<Suspense><Component1 /></Suspense>
<Suspense><Component2 /></Suspense>
```

### Monitoring & Logging

The package includes comprehensive logging:

```typescript
// Error logging with context
console.error('B2B operation failed', {
  operation: 'tokenExchange',
  customerId: '123',
  error: error.message,
  timestamp: new Date().toISOString(),
});

// Success logging for monitoring
console.log('B2B token refreshed successfully', {
  expiresAt: result.expiresAt,
  customerId: session.user.id,
});
```

### Scaling Considerations

- **Stateless design**: No client-side state, fully server-side
- **Automatic caching**: Client instances cached per token
- **Graceful degradation**: Never blocks non-B2B functionality
- **Resource cleanup**: Clients properly disposed when tokens change

## Troubleshooting

### Common Issues

#### B2B Features Not Showing

```bash
# Check environment variables
echo $B2B_EDITION_ENABLED  # Should be "true"
echo $B2B_API_TOKEN        # Should have valid token

# Verify customer session
# Check browser DevTools > Application > Cookies
# Look for NextAuth session cookie

# Check server logs for token exchange errors
```

#### Token Exchange Failures

```typescript
// Common error codes and solutions:

// INVALID_CREDENTIALS (401)
// - Verify B2B_API_TOKEN is correct
// - Contact BigCommerce support for token validation

// CUSTOMER_NOT_B2B (404)
// - Customer not enabled in B2B Edition
// - Check B2B Edition customer configuration

// TOKEN_EXCHANGE_FAILED (422)
// - Invalid request format or data
// - Check customer ID and access token validity

// NETWORK_ERROR
// - Check B2B_API_HOST configuration
// - Verify network connectivity to B2B Edition API
```

#### GraphQL Operation Errors

```typescript
// INVALID_TOKEN (401)
// - B2B JWT expired or invalid
// - Token refresh should happen automatically
// - Check token expiration handling

// RATE_LIMITED (429)
// - Too many API requests
// - Implement request throttling
// - Check for infinite loops in data fetching

// GRAPHQL_ERROR
// - Invalid GraphQL query or variables
// - Check schema compatibility
// - Verify query syntax with B2B GraphQL schema
```

### Debugging Tools

```bash
# Enable detailed logging
DEBUG=b2b:* pnpm dev

# Test individual components
pnpm test:auth     # Token exchange only
pnpm test:graphql  # GraphQL operations only
pnpm test:e2e      # Complete flow

# Generate fresh GraphQL schema
pnpm gen-schema

# Validate configuration
node -e "console.log(require('./dist/utils/config').validateAuthConfig({
  storeHash: process.env.BIGCOMMERCE_STORE_HASH,
  b2bApiToken: process.env.B2B_API_TOKEN
}))"
```

## Development

### Package Scripts

```bash
# Development
pnpm install          # Install dependencies
pnpm build            # Build package for distribution
pnpm dev              # Watch mode for development
pnpm typecheck        # Run TypeScript type checking

# Schema & Testing
pnpm gen-schema       # Generate GraphQL schema types
pnpm test             # Run simple integration test
pnpm test:auth        # Test authentication flow
pnpm test:graphql     # Test GraphQL operations
pnpm test:e2e         # Full end-to-end test

# Code Quality
pnpm lint             # Run ESLint
pnpm lint-fix         # Fix ESLint issues
```

### Package Structure

```
packages/b2b-client/
├── src/
│   ├── lib/
│   │   ├── auth-client.ts       # B2B authentication client
│   │   ├── graphql-client.ts    # B2B GraphQL client
│   │   ├── types.ts             # gql.tada GraphQL types
│   │   └── errors/              # Custom error classes
│   ├── utils/
│   │   ├── config.ts            # Configuration validation
│   │   ├── headers.ts           # HTTP header builders
│   │   └── logger.ts            # Logging utilities
│   └── index.ts                 # Package exports
├── scripts/
│   ├── generate-schema.js       # GraphQL schema generator
│   └── test-*.ts               # Live API test scripts
└── dist/                       # Built package files
```

### Contributing Guidelines

1. **Type Safety**: All APIs must be fully typed
2. **Error Handling**: Graceful error handling required
3. **Testing**: Include test scripts for new features
4. **Documentation**: Update README for API changes
5. **Security**: Server-side only - no client exposure

### Schema Generation

The package uses GraphQL introspection to generate types:

```bash
# Generate schema from live B2B API
pnpm gen-schema

# This creates/updates:
# - src/b2b-graphql-env.d.ts (TypeScript types)
# - Generated types for gql.tada integration
```
