import { createB2BGraphQLClient, B2BGraphQLClient } from '@bigcommerce/b2b-client';

import { auth, updateSession } from '~/auth';

import { getGraphQLClientConfig, isB2BEnabled } from './config';
import { performB2BTokenExchange } from './token-exchange';

let cachedClient: B2BGraphQLClient | null = null;
let cachedToken: string | null = null;

export async function getB2BClient(): Promise<B2BGraphQLClient | null> {
  // Return null if B2B is not enabled
  if (!isB2BEnabled()) {
    return null;
  }

  const session = await auth();
  
  // No session or no B2B token
  if (!session?.user?.b2bJwtToken) {
    return null;
  }

  // Check if token has expired
  if (session.user.b2bTokenExpiresAt && isTokenExpired(session.user.b2bTokenExpiresAt)) {
    // Try to refresh the token
    const refreshedToken = await refreshB2BToken(session);
    
    if (!refreshedToken) {
      return null;
    }
    
    // Update the session to use the new token
    session.user.b2bJwtToken = refreshedToken.jwtToken;
    session.user.b2bTokenExpiresAt = refreshedToken.expiresAt;
  }

  // Return cached client if token hasn't changed
  if (cachedClient && cachedToken === session.user.b2bJwtToken) {
    return cachedClient;
  }

  const config = getGraphQLClientConfig(session.user.b2bJwtToken);
  
  if (!config) {
    return null;
  }

  // Create and cache new client
  cachedClient = createB2BGraphQLClient(config);
  cachedToken = session.user.b2bJwtToken;

  return cachedClient;
}

export async function isB2BCustomer(): Promise<boolean> {
  if (!isB2BEnabled()) {
    return false;
  }

  const session = await auth();
  
  return session?.user?.isB2BCustomer === true;
}

export async function getB2BCustomerInfo() {
  const client = await getB2BClient();
  
  if (!client) {
    return null;
  }

  const session = await auth();
  
  return {
    isB2BCustomer: session?.user?.isB2BCustomer === true,
    tokenExpiresAt: session?.user?.b2bTokenExpiresAt,
  };
}

function isTokenExpired(expiresAt: string): boolean {
  try {
    const expiryDate = new Date(expiresAt);
    const now = new Date();
    
    // Consider token expired if it expires within the next 5 minutes
    const bufferMs = 5 * 60 * 1000;
    
    return now.getTime() >= expiryDate.getTime() - bufferMs;
  } catch {
    // If we can't parse the date, assume it's expired
    return true;
  }
}

async function refreshB2BToken(
  session: any,
): Promise<{ jwtToken: string; expiresAt: string } | null> {
  if (!session?.user?.customerAccessToken || !session?.user?.customerId) {
    return null;
  }

  const customerId = session.user.customerId;

  try {
    const result = await performB2BTokenExchange({
      customerId,
      customerAccessToken: session.user.customerAccessToken,
    });

    if (result) {
      // Update the session with the new token
      await updateSession({
        user: {
          cartId: session.user.cartId,
          b2bJwtToken: result.jwtToken,
          b2bTokenExpiresAt: result.expiresAt,
        },
      });

      return result;
    }

    return null;
  } catch (error) {
    console.error('Failed to refresh B2B token:', error);
    
    return null;
  }
}