export type GraphQLErrorCode = 
  | 'GRAPHQL_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_TOKEN'
  | 'RATE_LIMITED';

export class GraphQLError extends Error {
  readonly code: GraphQLErrorCode;
  readonly graphqlErrors?: unknown[];

  constructor(code: GraphQLErrorCode, message: string, graphqlErrors?: unknown[]) {
    super(message);
    this.name = 'GraphQLError';
    this.code = code;
    this.graphqlErrors = graphqlErrors;
  }
}