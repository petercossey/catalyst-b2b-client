import { B2BError } from './errors/b2b-error';
import { buildAuthHeaders } from '../utils/headers';
import type { Logger } from '../utils/logger';
import type { ValidatedB2BConfig, Customer, OnTokenExchangeHook } from '../utils/config';

interface B2BToken {
  value: string;
  expiresAt: string;
}

interface TokenExchangeRequest {
  channelId: number;
  customerId: number;
  customerAccessToken: {
    value: string;
    expiresAt: string;
  };
}

export class TokenManager {
  private config: ValidatedB2BConfig;
  private logger: Logger;
  private onTokenExchange?: OnTokenExchangeHook;
  private currentToken: B2BToken | null = null;
  private tokenRefreshPromise: Promise<B2BToken> | null = null;

  constructor(config: ValidatedB2BConfig, logger: Logger) {
    this.config = config;
    this.logger = logger;
    this.onTokenExchange = config.onTokenExchange;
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

  /**
   * Helper to call onTokenExchange hook for error cases and then throw.
   */
  private async handleTokenError(customerId: string, error: B2BError): Promise<never> {
    await this.onTokenExchange?.({
      type: 'error',
      customerId,
      error,
    });
    throw error;
  }

  private async exchangeToken(customer: Customer): Promise<B2BToken> {
    const { id: customerId, accessToken: customerAccessToken, expiresAt } = customer;
    
    // Default expiresAt to 1 hour from now if not provided
    const tokenExpiresAt = expiresAt || new Date(Date.now() + 3600000).toISOString();
    
    const requestBody: TokenExchangeRequest = {
      channelId: parseInt(this.config.channelId, 10),
      customerId: parseInt(customerId, 10),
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
          this.logger.error('Invalid B2B API token', { status: response.status });
          const error = B2BError.auth('INVALID_CREDENTIALS', 'Invalid B2B API token', errorText);
          return this.handleTokenError(customerId, error);
        }

        if (response.status === 404) {
          this.logger.info(`Customer ${customerId} not found in B2B system`);
          const error = B2BError.auth('CUSTOMER_NOT_B2B', `Customer ${customerId} is not B2B enabled`, errorText);
          return this.handleTokenError(customerId, error);
        }

        this.logger.error('Token exchange failed', {
          status: response.status,
          customerId,
          errorText,
        });
        const error = B2BError.auth('TOKEN_EXCHANGE_FAILED', `Token exchange failed with status ${response.status}`, errorText);
        return this.handleTokenError(customerId, error);
      }

      const data = await response.json();

      // Check if this is an error response (code 422 etc)
      if (data.code && data.code !== 200) {
        const errorMessage = data.data ? JSON.stringify(data.data) : 'Token exchange failed';
        this.logger.error('Token exchange failed with validation error', {
          code: data.code,
          data: data.data,
        });
        const error = B2BError.auth('TOKEN_EXCHANGE_FAILED', errorMessage, data);
        return this.handleTokenError(customerId, error);
      }
      
      this.logger.info('Token exchange successful');

      // Handle the actual success response structure
      const tokenData = data.data || data;

      // Normalize token response to handle inconsistent API formats
      const token = this.normalizeTokenResponse(tokenData.token);

      // Extract expiry from the JWT if not provided
      let finalExpiresAt = tokenData.expiresAt;
      if (!finalExpiresAt && token) {
        try {
          const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
          finalExpiresAt = payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined;
        } catch {
          // Ignore decoding errors
        }
      }
      finalExpiresAt = finalExpiresAt || new Date(Date.now() + 3600000).toISOString();

      // Call onTokenExchange hook on success
      await this.onTokenExchange?.({
        type: 'success',
        customerId,
        token,
        expiresAt: finalExpiresAt,
      });

      return {
        value: token,
        expiresAt: finalExpiresAt,
      };
    } catch (error) {
      // B2BError instances already had the hook called via handleTokenError
      if (error instanceof B2BError) {
        throw error;
      }

      // Network errors - call hook before throwing
      this.logger.error('Network error during token exchange', { error, customerId });
      const networkError = B2BError.auth('NETWORK_ERROR', 'Network error during token exchange', error as Error);
      return this.handleTokenError(customerId, networkError);
    }
  }

  private normalizeTokenResponse(tokenValue: unknown): string {
    if (typeof tokenValue === 'string') {
      return tokenValue;
    }
    
    if (Array.isArray(tokenValue) && tokenValue.length > 0) {
      this.logger.info('Received token array, using first value. API should return string.');
      return tokenValue[0];
    }
    
    throw new Error(`Invalid token format: expected string or non-empty array, got ${typeof tokenValue}`);
  }

  clearToken(): void {
    this.currentToken = null;
    this.tokenRefreshPromise = null;
  }
}