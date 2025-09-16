import { B2BError } from './errors/b2b-error';
import { buildAuthHeaders } from '../utils/headers';
import { logger } from '../utils/logger';
import type { ValidatedB2BConfig, Customer } from '../utils/config';

interface B2BToken {
  value: string;
  expiresAt: string;
}

interface TokenExchangeRequest {
  channelId: string;
  customerId: string;
  customerAccessToken: {
    value: string;
    expiresAt: string;
  };
}

export class TokenManager {
  private config: ValidatedB2BConfig;
  private currentToken: B2BToken | null = null;
  private tokenRefreshPromise: Promise<B2BToken> | null = null;

  constructor(config: ValidatedB2BConfig) {
    this.config = config;
  }

  async getValidToken(customer?: Customer): Promise<string> {
    // Use provided customer or config customer
    const customerInfo = customer || this.config.customer;
    
    if (!customerInfo) {
      throw B2BError.auth('INVALID_CREDENTIALS', 'No customer information provided for token exchange');
    }

    // Check if current token is still valid (with 5-minute buffer)
    if (this.currentToken && this.isTokenValid(this.currentToken.expiresAt)) {
      return this.currentToken.value;
    }

    // Prevent multiple simultaneous token refresh requests
    if (this.tokenRefreshPromise) {
      const token = await this.tokenRefreshPromise;
      return token.value;
    }

    // Refresh token
    this.tokenRefreshPromise = this.exchangeToken(customerInfo);
    
    try {
      this.currentToken = await this.tokenRefreshPromise;
      return this.currentToken.value;
    } finally {
      this.tokenRefreshPromise = null;
    }
  }

  private isTokenValid(expiresAt: string): boolean {
    const bufferMs = 5 * 60 * 1000; // 5 minutes
    return Date.now() < Date.parse(expiresAt) - bufferMs;
  }

  private async exchangeToken(customer: Customer): Promise<B2BToken> {
    const { id: customerId, accessToken: customerAccessToken, expiresAt } = customer;
    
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
        
        if (response.status === 401) {
          logger.error('Invalid B2B API token', { status: response.status });
          throw B2BError.auth('INVALID_CREDENTIALS', 'Invalid B2B API token', errorText);
        }

        if (response.status === 404) {
          logger.info(`Customer ${customerId} not found in B2B system`);
          throw B2BError.auth('CUSTOMER_NOT_B2B', `Customer ${customerId} is not B2B enabled`, errorText);
        }

        logger.error('Token exchange failed', { 
          status: response.status, 
          customerId,
          errorText,
        });
        
        throw B2BError.auth('TOKEN_EXCHANGE_FAILED', `Token exchange failed with status ${response.status}`, errorText);
      }

      const data = await response.json();
      
      // Check if this is an error response (code 422 etc)
      if (data.code && data.code !== 200) {
        const errorMessage = data.data ? JSON.stringify(data.data) : 'Token exchange failed';
        logger.error('Token exchange failed with validation error', { 
          code: data.code,
          data: data.data,
        });
        
        throw B2BError.auth('TOKEN_EXCHANGE_FAILED', errorMessage, data);
      }
      
      logger.info('Token exchange successful');
      
      // Handle the actual success response structure
      const tokenData = data.data || data;
      
      // Token can be returned as an array or a string
      const token = Array.isArray(tokenData.token) ? tokenData.token[0] : tokenData.token;
      
      // Extract expiry from the JWT if not provided
      let tokenExpiresAt = tokenData.expiresAt;
      if (!tokenExpiresAt && token) {
        try {
          const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
          tokenExpiresAt = payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined;
        } catch {
          // Ignore decoding errors
        }
      }
      
      return {
        value: token,
        expiresAt: tokenExpiresAt || new Date(Date.now() + 3600000).toISOString(),
      };
    } catch (error) {
      if (error instanceof B2BError) {
        throw error;
      }
      
      logger.error('Network error during token exchange', { error, customerId });
      throw B2BError.auth('NETWORK_ERROR', 'Network error during token exchange', error as Error);
    }
  }

  clearToken(): void {
    this.currentToken = null;
    this.tokenRefreshPromise = null;
  }
}