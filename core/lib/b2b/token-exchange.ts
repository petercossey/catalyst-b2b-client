import { B2BError, createB2BClient, graphql } from '@bigcommerce/b2b-client';

import { getB2BClientConfig, isB2BEnabled } from './config';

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

  const customer = {
    id: params.customerId,
    accessToken: params.customerAccessToken,
  };

  const config = getB2BClientConfig(customer);

  if (!config) {
    console.warn('B2B Edition enabled but configuration is incomplete');
    return null;
  }

  try {
    // Create B2B client and test access
    const b2bClient = createB2BClient(config);

    // Try to execute a simple query to test B2B access
    // The new client handles token exchange automatically
    await b2bClient.query(TestB2BAccessQuery);

    console.log(`Customer ${params.customerId} has B2B access`);

    return {
      isB2BCustomer: true,
    };
  } catch (error) {
    if (error instanceof B2BError && error.code === 'CUSTOMER_NOT_B2B') {
      // Customer is not B2B enabled - this is expected for regular customers
      console.log(`Customer ${params.customerId} is not B2B enabled`);

      return {
        isB2BCustomer: false,
      };
    }

    // Log other errors but don't fail the login
    console.error('B2B access check failed:', error);

    return {
      isB2BCustomer: false,
    };
  }
}
