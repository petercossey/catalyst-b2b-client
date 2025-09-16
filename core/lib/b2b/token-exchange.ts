import { createB2BAuthClient } from '@bigcommerce/b2b-client';

import { getAuthClientConfig, isB2BEnabled } from './config';

interface TokenExchangeParams {
  customerId: string;
  customerAccessToken: string;
}

interface TokenExchangeResult {
  jwtToken: string;
  expiresAt: string;
}

export async function performB2BTokenExchange(
  params: TokenExchangeParams,
): Promise<TokenExchangeResult | null> {
  // Skip if B2B is not enabled
  if (!isB2BEnabled()) {
    return null;
  }

  const authConfig = getAuthClientConfig();
  
  if (!authConfig) {
    console.warn('B2B Edition enabled but configuration is incomplete');
    
    return null;
  }

  try {
    const b2bAuthClient = createB2BAuthClient(authConfig);
    const result = await b2bAuthClient.exchangeToken({
      customerId: params.customerId,
      customerAccessToken: params.customerAccessToken,
    });

    if (result.success) {
      console.log(`B2B token exchange successful for customer ${params.customerId}`);
      
      return {
        jwtToken: result.jwtToken,
        expiresAt: result.expiresAt,
      };
    }

    // Customer is not B2B enabled - this is not an error
    if (result.error.code === 'CUSTOMER_NOT_B2B') {
      console.log(`Customer ${params.customerId} is not B2B enabled`);
      
      return null;
    }

    // Log other errors but don't fail the login
    console.error('B2B token exchange failed:', result.error.message);
    
    return null;
  } catch (error) {
    // Log the error but don't fail the login
    console.error('B2B token exchange error:', error);
    
    return null;
  }
}