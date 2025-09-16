import { createB2BClient, B2BClient } from '../lib/b2b-client';
import { B2BError } from '../lib/errors/b2b-error';
import { logger } from '../utils/logger';

// NextAuth types (simplified to avoid dependency)
interface User {
  id: string;
  customerAccessToken?: string;
  [key: string]: unknown;
}

interface JWT {
  b2bEnabled?: boolean;
  isB2BCustomer?: boolean;
  [key: string]: unknown;
}

interface Session {
  user: {
    id: string;
    isB2BCustomer?: boolean;
    [key: string]: unknown;
  };
}

interface Account {
  [key: string]: unknown;
}

// B2B configuration for NextAuth integration
export interface B2BNextAuthConfig {
  storeHash: string;
  b2bApiToken: string;
  channelId?: string;
  enabled?: boolean;
}

// Enhanced JWT callback that adds B2B capability check
export function createB2BJwtCallback(
  config: B2BNextAuthConfig,
  originalJwtCallback?: (params: { token: JWT; user?: User; account?: Account }) => Promise<JWT> | JWT
) {
  return async function enhancedJwtCallback({ token, user, account }: { token: JWT; user?: User; account?: Account }): Promise<JWT> {
    // Run original callback first if provided
    if (originalJwtCallback) {
      token = await originalJwtCallback({ token, user, account });
    }

    // Only check B2B capabilities on initial login
    if (account && user && config.enabled !== false) {
      try {
        // Create B2B client to test customer capabilities
        const b2bClient = createB2BClient({
          storeHash: config.storeHash,
          b2bApiToken: config.b2bApiToken,
          channelId: config.channelId,
          customer: {
            id: user.id,
            accessToken: user.customerAccessToken || '',
          },
        });

        // Try to execute a simple query to test B2B access
        // This will automatically handle token exchange and validation
        await b2bClient.query({
          kind: 'Document',
          definitions: [{
            kind: 'OperationDefinition',
            operation: 'query',
            selectionSet: {
              kind: 'SelectionSet',
              selections: [{
                kind: 'Field',
                name: { kind: 'Name', value: '__typename' }
              }]
            }
          }]
        } as any); // Simplified query just to test access

        token.isB2BCustomer = true;
        token.b2bEnabled = true;
        logger.info(`Customer ${user.id} is B2B enabled`);

      } catch (error) {
        if (error instanceof B2BError && error.code === 'CUSTOMER_NOT_B2B') {
          // Customer is not B2B - this is expected for regular customers
          token.isB2BCustomer = false;
          token.b2bEnabled = false;
          logger.info(`Customer ${user.id} is not B2B enabled`);
        } else {
          // Other errors (network, invalid credentials, etc.)
          logger.error('B2B capability check failed', { error, userId: user.id });
          token.isB2BCustomer = false;
          token.b2bEnabled = false;
        }
      }
    }

    return token;
  };
}

// Enhanced session callback that exposes B2B information
export function createB2BSessionCallback(
  originalSessionCallback?: (params: { session: Session; token: JWT }) => Promise<Session> | Session
) {
  return async function enhancedSessionCallback({ session, token }: { session: Session; token: JWT }): Promise<Session> {
    // Run original callback first if provided
    if (originalSessionCallback) {
      session = await originalSessionCallback({ session, token });
    }

    // Add B2B information to session
    session.user.isB2BCustomer = token.isB2BCustomer || false;

    return session;
  };
}

// Convenience function to enhance existing NextAuth options
export function withB2BAuth(
  config: B2BNextAuthConfig,
  authOptions: {
    callbacks?: {
      jwt?: (params: { token: JWT; user?: User; account?: Account }) => Promise<JWT> | JWT;
      session?: (params: { session: Session; token: JWT }) => Promise<Session> | Session;
    };
    [key: string]: unknown;
  }
): typeof authOptions {
  const originalCallbacks = authOptions.callbacks || {};

  return {
    ...authOptions,
    callbacks: {
      ...originalCallbacks,
      jwt: createB2BJwtCallback(config, originalCallbacks.jwt),
      session: createB2BSessionCallback(originalCallbacks.session),
    },
  };
}

// Helper to get B2B client from NextAuth session
export function getB2BClientFromSession(
  session: Session & { user: { customerAccessToken?: string } },
  config: Omit<B2BNextAuthConfig, 'enabled'>
): B2BClient | null {
  if (!session.user.isB2BCustomer || !session.user.customerAccessToken) {
    return null;
  }

  return createB2BClient({
    storeHash: config.storeHash,
    b2bApiToken: config.b2bApiToken,
    channelId: config.channelId,
    customer: {
      id: session.user.id,
      accessToken: session.user.customerAccessToken,
    },
  });
}