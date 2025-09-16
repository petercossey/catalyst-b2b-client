import { B2BClient, createB2BClient } from '@bigcommerce/b2b-client';

import { auth } from '~/auth';

import { getB2BClientConfig, isB2BEnabled } from './config';

let cachedClient: B2BClient | null = null;
let cachedCustomerId: string | null = null;

export async function getB2BClient(): Promise<B2BClient | null> {
  // Return null if B2B is not enabled
  if (!isB2BEnabled()) {
    return null;
  }

  const session = await auth();

  // No session or customer information
  if (!session?.user?.customerId || !session.user.customerAccessToken) {
    return null;
  }

  // Only create B2B client for B2B customers
  if (!session.user.isB2BCustomer) {
    return null;
  }

  // Return cached client if customer hasn't changed
  if (cachedClient && cachedCustomerId === session.user.customerId) {
    return cachedClient;
  }

  const customer = {
    id: session.user.customerId,
    accessToken: session.user.customerAccessToken,
  };

  const config = getB2BClientConfig(customer);

  if (!config) {
    return null;
  }

  // Create and cache new client
  cachedClient = createB2BClient(config);
  cachedCustomerId = session.user.customerId;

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
  const session = await auth();

  return {
    isB2BCustomer: session?.user?.isB2BCustomer === true,
    hasB2BClient: (await getB2BClient()) !== null,
  };
}
