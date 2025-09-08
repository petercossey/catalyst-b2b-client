import { TokenExchangeError } from './errors/token-exchange-error';
import { 
  AuthClientConfig, 
  validateAuthConfig, 
  getDefaultAuthConfig 
} from '../utils/config';
import { buildAuthHeaders } from '../utils/headers';
import { logger } from '../utils/logger';

export type TokenExchangeResult = 
  | {
      success: true;
      jwtToken: string;
      expiresAt: string;
    }
  | {
      success: false;
      error: TokenExchangeError;
    };

interface TokenExchangeParams {
  customerId: string;
  customerAccessToken: string;
  expiresAt?: string;
}

interface TokenExchangeRequest {
  channelId: string;
  customerId: string;
  customerAccessToken: {
    value: string;
    expiresAt: string;
  };
}


export class B2BAuthClient {
  private readonly config: Required<AuthClientConfig>;

  constructor(config: AuthClientConfig) {
    validateAuthConfig(config);
    this.config = getDefaultAuthConfig(config);
  }

  async exchangeToken(params: TokenExchangeParams): Promise<TokenExchangeResult> {
    const { customerId, customerAccessToken, expiresAt } = params;
    
    // Default expiresAt to 1 hour from now if not provided
    const tokenExpiresAt = expiresAt || new Date(Date.now() + 3600000).toISOString();
    
    const requestBody: TokenExchangeRequest = {
      channelId: this.config.channelId,
      customerId,
      customerAccessToken: {
        value: customerAccessToken,
        expiresAt: tokenExpiresAt,
      },
    };

    const url = `${this.config.b2bApiHost}/api/io/auth/customers/storefront`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: buildAuthHeaders(this.config.b2bApiToken),
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        const errorText = await response.text();
        
        // Check for common error scenarios
        if (response.status === 401) {
          logger.error('Invalid B2B API token', { status: response.status });
          return {
            success: false,
            error: new TokenExchangeError(
              'INVALID_CREDENTIALS',
              'Invalid B2B API token',
              errorText,
            ),
          };
        }

        if (response.status === 404) {
          logger.info(`Customer ${customerId} not found in B2B system`);
          return {
            success: false,
            error: new TokenExchangeError(
              'CUSTOMER_NOT_B2B',
              `Customer ${customerId} is not B2B enabled`,
              errorText,
            ),
          };
        }

        logger.error('Token exchange failed', { 
          status: response.status, 
          customerId,
          errorText,
        });
        
        return {
          success: false,
          error: new TokenExchangeError(
            'TOKEN_EXCHANGE_FAILED',
            `Token exchange failed with status ${response.status}`,
            errorText,
          ),
        };
      }

      const data = await response.json();
      
      // Check if this is an error response (code 422 etc)
      if (data.code && data.code !== 200) {
        const errorMessage = data.data ? JSON.stringify(data.data) : 'Token exchange failed';
        logger.error('Token exchange failed with validation error', { 
          code: data.code,
          data: data.data,
        });
        
        return {
          success: false,
          error: new TokenExchangeError(
            'TOKEN_EXCHANGE_FAILED',
            errorMessage,
            data,
          ),
        };
      }
      
      logger.info('Token exchange successful');
      
      // Handle the actual success response structure
      const tokenData = data.data || data;
      
      // Token can be returned as an array or a string
      const token = Array.isArray(tokenData.token) ? tokenData.token[0] : tokenData.token;
      
      // Extract expiry from the JWT if not provided
      let expiresAt = tokenData.expiresAt;
      if (!expiresAt && token) {
        try {
          const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
          expiresAt = payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined;
        } catch {
          // Ignore decoding errors
        }
      }
      
      return {
        success: true,
        jwtToken: token,
        expiresAt: expiresAt || new Date(Date.now() + 3600000).toISOString(),
      };
    } catch (error) {
      logger.error('Network error during token exchange', { error, customerId });
      
      return {
        success: false,
        error: new TokenExchangeError(
          'NETWORK_ERROR',
          'Network error during token exchange',
          error,
        ),
      };
    }
  }
}

export function createB2BAuthClient(config: AuthClientConfig): B2BAuthClient {
  return new B2BAuthClient(config);
}