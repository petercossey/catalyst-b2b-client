export type B2BErrorCode = 
  // Auth errors
  | 'TOKEN_EXCHANGE_FAILED'
  | 'CUSTOMER_NOT_B2B'
  | 'INVALID_CREDENTIALS'
  // GraphQL errors
  | 'GRAPHQL_ERROR'
  | 'INVALID_TOKEN'
  | 'RATE_LIMITED'
  // Common errors
  | 'NETWORK_ERROR'
  | 'CONFIG_ERROR';

export type B2BErrorOperation = 'auth' | 'graphql' | 'config';

export class B2BError extends Error {
  readonly operation: B2BErrorOperation;
  readonly code: B2BErrorCode;
  readonly context?: unknown;

  constructor(
    operation: B2BErrorOperation,
    code: B2BErrorCode,
    message: string,
    context?: unknown,
  ) {
    super(message);
    this.name = 'B2BError';
    this.operation = operation;
    this.code = code;
    this.context = context;
  }

  static auth(code: Extract<B2BErrorCode, 'TOKEN_EXCHANGE_FAILED' | 'CUSTOMER_NOT_B2B' | 'INVALID_CREDENTIALS' | 'NETWORK_ERROR'>, message: string, context?: unknown): B2BError {
    return new B2BError('auth', code, message, context);
  }

  static graphql(code: Extract<B2BErrorCode, 'GRAPHQL_ERROR' | 'INVALID_TOKEN' | 'RATE_LIMITED' | 'NETWORK_ERROR'>, message: string, context?: unknown): B2BError {
    return new B2BError('graphql', code, message, context);
  }

  static config(message: string, context?: unknown): B2BError {
    return new B2BError('config', 'CONFIG_ERROR', message, context);
  }
}