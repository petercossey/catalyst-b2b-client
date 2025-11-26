import { type B2BClient, createB2BClient } from '@bigcommerce/b2b-client';

import { auth } from '~/auth';

import { b2bConfig, isB2BEnabled } from './config';

// Singleton client - created once at module level, customer token passed per-request
export const b2bClient: B2BClient | null = (() => {
  if (!isB2BEnabled() || !b2bConfig.apiToken || !b2bConfig.storeHash) {
    return null;
  }

  return createB2BClient({
    storeHash: b2bConfig.storeHash,
    b2bApiToken: b2bConfig.apiToken,
    channelId: b2bConfig.channelId,
    graphqlEndpoint: `${b2bConfig.apiHost}/graphql`,
    logger: process.env.NODE_ENV !== 'production',
  });
})();

// Helper to get customer info from session for B2B token exchange
export async function getB2BCustomer(): Promise<{ id: string; accessToken: string } | null> {
  const session = await auth();

  if (
    !session?.user?.isB2BCustomer ||
    !session.user.customerAccessToken ||
    !session.user.customerId
  ) {
    return null;
  }

  return {
    id: session.user.customerId,
    accessToken: session.user.customerAccessToken,
  };
}

export async function isB2BCustomer(): Promise<boolean> {
  if (!isB2BEnabled()) {
    return false;
  }

  const session = await auth();

  return session?.user?.isB2BCustomer === true;
}
