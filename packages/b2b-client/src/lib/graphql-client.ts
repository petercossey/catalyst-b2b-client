import type { DocumentNode } from '@0no-co/graphql.web';

// TypedDocumentNode type for type-safe GraphQL operations
type TypedDocumentNode<TResult = unknown, TVariables = Record<string, unknown>> = 
  DocumentNode & {
    __apiType?: (variables: TVariables) => TResult;
  };
import { GraphQLError } from './errors/graphql-error';
import { 
  GraphQLClientConfig, 
  validateGraphQLConfig, 
  getDefaultGraphQLConfig 
} from '../utils/config';
import { buildGraphQLHeaders } from '../utils/headers';
import { logger } from '../utils/logger';

interface GraphQLResponse<T = unknown> {
  data?: T;
  errors?: Array<{
    message: string;
    path?: Array<string | number>;
    extensions?: Record<string, unknown>;
  }>;
}

export class B2BGraphQLClient {
  private readonly config: Required<GraphQLClientConfig>;

  constructor(config: GraphQLClientConfig) {
    validateGraphQLConfig(config);
    this.config = getDefaultGraphQLConfig(config);
  }

  async query<TResult, TVariables = Record<string, unknown>>(
    query: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables,
  ): Promise<TResult> {
    return this.execute(query, variables);
  }

  async mutation<TResult, TVariables = Record<string, unknown>>(
    mutation: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables,
  ): Promise<TResult> {
    return this.execute(mutation, variables);
  }

  private async execute<TResult, TVariables>(
    document: TypedDocumentNode<TResult, TVariables>,
    variables?: TVariables,
  ): Promise<TResult> {
    // Extract the query string from the TypedDocumentNode
    let query: string;
    if (typeof document === 'string') {
      query = document;
    } else if ((document as any).loc?.source?.body) {
      query = (document as any).loc.source.body;
    } else if ((document as any).definitions) {
      // Handle the gql.tada format
      const graphqlWeb = await import('@0no-co/graphql.web');
      query = graphqlWeb.print(document);
    } else {
      query = String(document);
    }
    
    const requestBody = {
      query,
      ...(variables && { variables }),
    };

    try {
      const response = await fetch(this.config.graphqlEndpoint, {
        method: 'POST',
        headers: buildGraphQLHeaders(
          this.config.jwtToken,
          this.config.storeHash,
          this.config.channelId,
        ),
        body: JSON.stringify(requestBody),
      });

      // Handle non-200 responses
      if (!response.ok) {
        if (response.status === 401) {
          logger.error('Invalid or expired JWT token', { status: response.status });
          throw new GraphQLError(
            'INVALID_TOKEN',
            'Invalid or expired B2B JWT token. Please refresh the token.',
          );
        }

        if (response.status === 429) {
          logger.error('Rate limited', { status: response.status });
          throw new GraphQLError(
            'RATE_LIMITED',
            'Too many requests. Please try again later.',
          );
        }

        const errorText = await response.text();
        logger.error('GraphQL request failed', { 
          status: response.status,
          errorText,
          endpoint: this.config.graphqlEndpoint,
          query: requestBody.query.substring(0, 200), // Log first 200 chars of query
        });
        
        throw new GraphQLError(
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
          endpoint: this.config.graphqlEndpoint,
        });
        
        const errorMessage = result.errors
          .map(err => err.message)
          .join('; ');
        
        throw new GraphQLError(
          'GRAPHQL_ERROR',
          errorMessage,
          result.errors,
        );
      }

      if (!result.data) {
        throw new GraphQLError(
          'GRAPHQL_ERROR',
          'No data returned from GraphQL query',
        );
      }

      return result.data;
    } catch (error) {
      // Re-throw GraphQLError instances
      if (error instanceof GraphQLError) {
        throw error;
      }

      // Handle network errors
      logger.error('Network error during GraphQL request', { error });
      throw new GraphQLError(
        'NETWORK_ERROR',
        'Network error during GraphQL request',
        [error],
      );
    }
  }
}

export function createB2BGraphQLClient(config: GraphQLClientConfig): B2BGraphQLClient {
  return new B2BGraphQLClient(config);
}