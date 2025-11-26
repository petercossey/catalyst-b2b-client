import type { DocumentNode } from '@0no-co/graphql.web';
import { print } from '@0no-co/graphql.web';
import { B2BError } from './errors/b2b-error';
import { TokenManager } from './token-manager';
import { buildGraphQLHeaders } from '../utils/headers';
import { createLogger, type Logger } from '../utils/logger';
import type { B2BConfig, ValidatedB2BConfig, Customer } from '../utils/config';
import { validateConfig } from '../utils/config';

// TypedDocumentNode type for type-safe GraphQL operations
type TypedDocumentNode<TResult = unknown, TVariables = Record<string, unknown>> =
  DocumentNode & {
    __apiType?: (variables: TVariables) => TResult;
  };

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{
    message: string;
    path?: Array<string | number>;
    extensions?: Record<string, unknown>;
  }>;
}

// Error policy options
export type ErrorPolicy = 'none' | 'all' | 'ignore';

// B2B-specific fetch options
export interface B2BFetchOptions {
  cache?: RequestCache;
  next?: {
    revalidate?: number | false;
    tags?: string[];
  };
}

// Unified fetch configuration
export interface B2BFetchConfig<TResult, TVariables = Record<string, unknown>> {
  document: TypedDocumentNode<TResult, TVariables>;
  variables?: TVariables;
  /** Customer info for token exchange (id + accessToken required) */
  customer?: Customer;
  /** @deprecated Use `customer` object instead */
  customerAccessToken?: string;
  fetchOptions?: B2BFetchOptions;
  errorPolicy?: ErrorPolicy;
}

// Response type for fetch method
export interface B2BResponse<T> {
  data: T | null;
  errors?: Array<{
    message: string;
    path?: Array<string | number>;
    extensions?: Record<string, unknown>;
  }>;
}

export class B2BClient {
  private config: ValidatedB2BConfig;
  private tokenManager: TokenManager;
  private logger: Logger;

  constructor(config: B2BConfig) {
    this.config = validateConfig(config);
    this.logger = createLogger(this.config.logger);
    this.tokenManager = new TokenManager(this.config, this.logger);
  }

  /**
   * Unified fetch method for executing GraphQL queries and mutations.
   * Aligns with @bigcommerce/catalyst-client API surface.
   *
   * @param config - Fetch configuration object
   * @returns Response with data and optional errors based on error policy
   */
  async fetch<TResult, TVariables = Record<string, unknown>>(
    config: B2BFetchConfig<TResult, TVariables>,
  ): Promise<B2BResponse<TResult>> {
    const {
      document,
      variables,
      customer: requestCustomer,
      customerAccessToken,
      fetchOptions,
      errorPolicy = 'none',
    } = config;

    // Determine customer to use for token exchange
    // Priority: request customer > deprecated customerAccessToken > config customer
    let customer: Customer | undefined;
    if (requestCustomer) {
      customer = requestCustomer;
    } else if (customerAccessToken) {
      // Legacy support: customerAccessToken without customer object
      // Requires customer.id to be set in config
      customer = { id: this.config.customer?.id || '', accessToken: customerAccessToken };
    } else {
      customer = this.config.customer;
    }

    // Extract the query string from the TypedDocumentNode (outside try for catch access)
    const query = print(document);

    try {
      // Get valid JWT token (handles automatic refresh)
      const jwtToken = await this.tokenManager.getValidToken(customer);

      const requestBody = {
        query,
        ...(variables && { variables }),
      };

      const graphqlEndpoint = this.config.graphqlEndpoint;

      // Merge Next.js fetch options with default options
      const mergedFetchOptions: RequestInit = {
        method: 'POST',
        headers: buildGraphQLHeaders(
          jwtToken,
          this.config.storeHash,
          this.config.channelId,
        ),
        body: JSON.stringify(requestBody),
        ...(fetchOptions?.cache && { cache: fetchOptions.cache }),
        ...(fetchOptions?.next && { next: fetchOptions.next }),
      };

      // Execute beforeRequest hook if configured
      const hookResult = await this.config.beforeRequest?.(mergedFetchOptions);
      const { headers: additionalHeaders, ...additionalFetchOptions } = hookResult ?? {};

      // Merge additional options from hook
      const finalFetchOptions: RequestInit = {
        ...mergedFetchOptions,
        ...additionalFetchOptions,
        headers: {
          ...mergedFetchOptions.headers,
          ...(additionalHeaders as Record<string, string> | undefined),
        },
      };

      const response = await fetch(graphqlEndpoint, finalFetchOptions);

      // Handle non-200 responses
      if (!response.ok) {
        if (response.status === 401) {
          // Clear cached token
          this.tokenManager.clearToken();
          this.logger.error('Invalid or expired JWT token', { status: response.status });

          const error = B2BError.graphql(
            'INVALID_TOKEN',
            'Invalid or expired B2B JWT token. Please refresh the token.',
          );

          await this.handleError(error, query);

          if (errorPolicy === 'ignore') {
            return { data: null };
          }
          if (errorPolicy === 'all') {
            return {
              data: null,
              errors: [{ message: error.message, extensions: { code: error.code } }],
            };
          }
          throw error;
        }

        if (response.status === 429) {
          this.logger.error('Rate limited', { status: response.status });

          const error = B2BError.graphql(
            'RATE_LIMITED',
            'Too many requests. Please try again later.',
          );

          await this.handleError(error, query);

          if (errorPolicy === 'ignore') {
            return { data: null };
          }
          if (errorPolicy === 'all') {
            return {
              data: null,
              errors: [{ message: error.message, extensions: { code: error.code } }],
            };
          }
          throw error;
        }

        const errorText = await response.text();
        this.logger.error('GraphQL request failed', {
          status: response.status,
          errorText,
          endpoint: graphqlEndpoint,
          query: requestBody.query.substring(0, 200),
        });

        const error = B2BError.graphql(
          'NETWORK_ERROR',
          `GraphQL request failed with status ${response.status}: ${errorText.substring(0, 200)}`,
        );

        await this.handleError(error, query);

        if (errorPolicy === 'ignore') {
          return { data: null };
        }
        if (errorPolicy === 'all') {
          return {
            data: null,
            errors: [{ message: error.message, extensions: { code: error.code } }],
          };
        }
        throw error;
      }

      const result = (await response.json()) as GraphQLResponse<TResult>;

      // Handle GraphQL errors based on error policy
      if (result.errors && result.errors.length > 0) {
        this.logger.error('GraphQL errors returned', {
          errors: result.errors,
          query: requestBody.query.substring(0, 500),
          variables,
          endpoint: graphqlEndpoint,
        });

        // errorPolicy === 'none' - create error and call hook before throwing
        const errorMessage = result.errors.map((err) => err.message).join('; ');
        const error = B2BError.graphql('GRAPHQL_ERROR', errorMessage, result.errors);

        await this.handleError(error, query);

        if (errorPolicy === 'ignore') {
          return { data: result.data || null };
        }

        if (errorPolicy === 'all') {
          return {
            data: result.data || null,
            errors: result.errors,
          };
        }

        throw error;
      }

      if (!result.data) {
        const error = B2BError.graphql('GRAPHQL_ERROR', 'No data returned from GraphQL query');

        await this.handleError(error, query);

        if (errorPolicy === 'ignore') {
          return { data: null };
        }
        if (errorPolicy === 'all') {
          return {
            data: null,
            errors: [{ message: 'No data returned from GraphQL query' }],
          };
        }
        throw error;
      }

      return { data: result.data };
    } catch (error) {
      // Re-throw B2BError instances - onError already called before they were thrown
      if (error instanceof B2BError) {
        if (errorPolicy === 'ignore') {
          return { data: null };
        }
        if (errorPolicy === 'all') {
          return {
            data: null,
            errors: [{ message: error.message, extensions: { code: error.code } }],
          };
        }
        throw error;
      }

      // Handle network errors (e.g., fetch failed)
      this.logger.error('Network error during GraphQL request', { error });
      const networkError = B2BError.graphql(
        'NETWORK_ERROR',
        'Network error during GraphQL request',
        [error as Error],
      );

      await this.handleError(networkError, query);

      if (errorPolicy === 'ignore') {
        return { data: null };
      }
      if (errorPolicy === 'all') {
        return {
          data: null,
          errors: [{ message: networkError.message, extensions: { code: networkError.code } }],
        };
      }
      throw networkError;
    }
  }

  /**
   * Helper to handle errors and call the onError hook.
   * Determines operation type from the query string.
   */
  private async handleError(error: B2BError, query: string): Promise<void> {
    if (this.config.onError) {
      const operationType = this.getOperationType(query);
      await this.config.onError(error, operationType);
    }
  }

  /**
   * Determine if the operation is a query or mutation from the query string.
   */
  private getOperationType(query: string): 'query' | 'mutation' {
    const trimmed = query.trim().toLowerCase();
    if (trimmed.startsWith('mutation')) {
      return 'mutation';
    }
    return 'query';
  }

  async query<TResult, TVariables = Record<string, unknown>>(
    query: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables,
    customer?: Customer,
  ): Promise<TResult> {
    return this.execute(query, variables, customer);
  }

  async mutation<TResult, TVariables = Record<string, unknown>>(
    mutation: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables,
    customer?: Customer,
  ): Promise<TResult> {
    return this.execute(mutation, variables, customer);
  }

  private async execute<TResult, TVariables>(
    document: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables,
    customer?: Customer,
  ): Promise<TResult> {
    // Get valid JWT token (handles automatic refresh)
    const jwtToken = await this.tokenManager.getValidToken(customer);

    // Extract the query string from the TypedDocumentNode
    const query = print(document);
    
    const requestBody = {
      query,
      ...(variables && { variables }),
    };

    const graphqlEndpoint = this.config.graphqlEndpoint;

    try {
      const response = await fetch(graphqlEndpoint, {
        method: 'POST',
        headers: buildGraphQLHeaders(
          jwtToken,
          this.config.storeHash,
          this.config.channelId,
        ),
        body: JSON.stringify(requestBody),
      });

      // Handle non-200 responses
      if (!response.ok) {
        if (response.status === 401) {
          // Clear cached token and retry once
          this.tokenManager.clearToken();
          this.logger.error('Invalid or expired JWT token', { status: response.status });
          throw B2BError.graphql('INVALID_TOKEN', 'Invalid or expired B2B JWT token. Please refresh the token.');
        }

        if (response.status === 429) {
          this.logger.error('Rate limited', { status: response.status });
          throw B2BError.graphql('RATE_LIMITED', 'Too many requests. Please try again later.');
        }

        const errorText = await response.text();
        this.logger.error('GraphQL request failed', { 
          status: response.status,
          errorText,
          endpoint: graphqlEndpoint,
          query: requestBody.query.substring(0, 200), // Log first 200 chars of query
        });
        
        throw B2BError.graphql(
          'NETWORK_ERROR',
          `GraphQL request failed with status ${response.status}: ${errorText.substring(0, 200)}`,
        );
      }

      const result = await response.json() as GraphQLResponse<TResult>;

      // Handle GraphQL errors
      if (result.errors && result.errors.length > 0) {
        this.logger.error('GraphQL errors returned', { 
          errors: result.errors,
          query: requestBody.query.substring(0, 500), // Log more of the query for debugging
          variables,
          endpoint: graphqlEndpoint,
        });
        
        const errorMessage = result.errors
          .map(err => err.message)
          .join('; ');
        
        throw B2BError.graphql('GRAPHQL_ERROR', errorMessage, result.errors);
      }

      if (!result.data) {
        throw B2BError.graphql('GRAPHQL_ERROR', 'No data returned from GraphQL query');
      }

      return result.data;
    } catch (error) {
      // Re-throw B2BError instances
      if (error instanceof B2BError) {
        throw error;
      }

      // Handle network errors
      this.logger.error('Network error during GraphQL request', { error });
      throw B2BError.graphql('NETWORK_ERROR', 'Network error during GraphQL request', [error as Error]);
    }
  }

  clearToken(): void {
    this.tokenManager.clearToken();
  }

  updateCustomer(customer: Customer): void {
    this.config.customer = customer;
    this.tokenManager.clearToken(); // Force token refresh with new customer
  }
}

export function createB2BClient(config: B2BConfig): B2BClient {
  return new B2BClient(config);
}