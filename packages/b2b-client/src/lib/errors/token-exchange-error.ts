export type TokenExchangeErrorCode = 
  | 'TOKEN_EXCHANGE_FAILED'
  | 'CUSTOMER_NOT_B2B'
  | 'INVALID_CREDENTIALS'
  | 'NETWORK_ERROR';

export class TokenExchangeError extends Error {
  readonly code: TokenExchangeErrorCode;
  readonly originalResponse?: unknown;

  constructor(code: TokenExchangeErrorCode, message: string, originalResponse?: unknown) {
    super(message);
    this.name = 'TokenExchangeError';
    this.code = code;
    this.originalResponse = originalResponse;
  }
}