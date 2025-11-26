import { B2BError, createB2BClient, graphql } from '@bigcommerce/b2b-client';

import { b2bConfig, isB2BEnabled } from './config';

interface TokenExchangeParams {
  customerId: string;
  customerAccessToken: string;
}

interface TokenExchangeResult {
  isB2BCustomer: boolean;
}

// Simple test query to check if customer has B2B access
const TestB2BAccessQuery = graphql(`
  query TestB2BAccess {
    __typename
  }
`);

export async function performB2BTokenExchange(
  params: TokenExchangeParams,
): Promise<TokenExchangeResult | null> {
  // Skip if B2B is not enabled
  if (!isB2BEnabled()) {
    return null;
  }

  // Check that we have the required config
  if (!b2bConfig.apiToken || !b2bConfig.storeHash) {
    // eslint-disable-next-line no-console
    console.warn('B2B Edition enabled but configuration is incomplete');

    return null;
  }

  const customer = {
    id: params.customerId,
    accessToken: params.customerAccessToken,
  };

  try {
    // Create a temporary B2B client with customer credentials for token exchange test
    const tempClient = createB2BClient({
      storeHash: b2bConfig.storeHash,
      b2bApiToken: b2bConfig.apiToken,
      channelId: b2bConfig.channelId,
      graphqlEndpoint: `${b2bConfig.apiHost}/graphql`,
      customer,
    });

    // Try to execute a simple query to test B2B access
    // The client handles token exchange automatically
    await tempClient.query(TestB2BAccessQuery);

    // eslint-disable-next-line no-console
    console.log(`Customer ${params.customerId} has B2B access`);

    return {
      isB2BCustomer: true,
    };
  } catch (error) {
    if (error instanceof B2BError && error.code === 'CUSTOMER_NOT_B2B') {
      // Customer is not B2B enabled - this is expected for regular customers
      // eslint-disable-next-line no-console
      console.log(`Customer ${params.customerId} is not B2B enabled`);

      return {
        isB2BCustomer: false,
      };
    }

    // Log other errors but don't fail the login
    // eslint-disable-next-line no-console
    console.error('B2B access check failed:', error);

    return {
      isB2BCustomer: false,
    };
  }
}
