import type { DocumentNode } from '@0no-co/graphql.web';
import { print } from '@0no-co/graphql.web';
import { B2BError } from './errors/b2b-error';
import { TokenManager } from './token-manager';
import { buildGraphQLHeaders } from '../utils/headers';
import { logger } from '../utils/logger';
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

export class B2BClient {
  private config: ValidatedB2BConfig;
  private tokenManager: TokenManager;

  constructor(config: B2BConfig) {
    this.config = validateConfig(config);
    this.tokenManager = new TokenManager(this.config);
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
          logger.error('Invalid or expired JWT token', { status: response.status });
          throw B2BError.graphql('INVALID_TOKEN', 'Invalid or expired B2B JWT token. Please refresh the token.');
        }

        if (response.status === 429) {
          logger.error('Rate limited', { status: response.status });
          throw B2BError.graphql('RATE_LIMITED', 'Too many requests. Please try again later.');
        }

        const errorText = await response.text();
        logger.error('GraphQL request failed', { 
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
        logger.error('GraphQL errors returned', { 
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
      logger.error('Network error during GraphQL request', { error });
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