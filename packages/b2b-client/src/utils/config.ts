import { z } from 'zod';
import { B2BError } from '../lib/errors/b2b-error';

// Lifecycle hook types

/**
 * Hook called before each GraphQL request.
 * Allows modification of fetch options (headers, etc).
 * Matches @bigcommerce/catalyst-client pattern.
 */
export type BeforeRequestHook = (
  fetchOptions: RequestInit,
) => Promise<Partial<RequestInit> | void> | Partial<RequestInit> | void;

/**
 * Hook called when an error occurs during a GraphQL operation.
 * Useful for centralized error logging or triggering auth redirects.
 * Matches @bigcommerce/catalyst-client pattern.
 */
export type OnErrorHook = (
  error: B2BError,
  operationType: 'query' | 'mutation',
) => Promise<void> | void;

/**
 * Event data for token exchange hook.
 */
export interface TokenExchangeEvent {
  /** Type of token exchange event */
  type: 'success' | 'error';
  /** Customer ID involved in the exchange */
  customerId: string;
  /** JWT token (only present on success) */
  token?: string;
  /** Token expiration time (only present on success) */
  expiresAt?: string;
  /** Error that occurred (only present on error) */
  error?: B2BError;
}

/**
 * Hook called when a token exchange occurs.
 * Useful for debugging, analytics, or syncing token state.
 */
export type OnTokenExchangeHook = (event: TokenExchangeEvent) => Promise<void> | void;

// Customer information for token exchange
export const CustomerSchema = z.object({
  id: z.string().min(1, 'Customer ID cannot be empty'),
  accessToken: z.string().min(1, 'Customer access token cannot be empty'),
  expiresAt: z.string().optional(),
});

// Main B2B client configuration
export const B2BConfigSchema = z.object({
  storeHash: z.string().min(1, 'Store hash cannot be empty'),
  b2bApiToken: z.string().min(1, 'B2B API token cannot be empty'),
  channelId: z.string().default('1'),
  // Optional customer for token exchange
  customer: CustomerSchema.optional(),
  // Optional endpoint overrides (mainly for testing)
  b2bApiHost: z.string().url().default('https://api-b2b.bigcommerce.com'),
  graphqlEndpoint: z.string().url().default('https://api-b2b.bigcommerce.com/graphql'),
  // Enable logging (defaults to false, matching catalyst-client pattern)
  logger: z.boolean().default(false),
  // Lifecycle hooks (validated at runtime via TypeScript, not Zod)
  beforeRequest: z.custom<BeforeRequestHook>().optional(),
  onError: z.custom<OnErrorHook>().optional(),
  onTokenExchange: z.custom<OnTokenExchangeHook>().optional(),
});

export type B2BConfig = z.input<typeof B2BConfigSchema>;
export type ValidatedB2BConfig = z.output<typeof B2BConfigSchema>;
export type Customer = z.infer<typeof CustomerSchema>;

// Cache for validated configurations to avoid redundant validation
const configCache = new WeakMap<B2BConfig, ValidatedB2BConfig>();

export function validateConfig(config: B2BConfig): ValidatedB2BConfig {
  // Check cache first to avoid redundant validation
  if (configCache.has(config)) {
    return configCache.get(config)!;
  }

  try {
    const validated = B2BConfigSchema.parse(config);
    // Cache the validated configuration
    configCache.set(config, validated);
    return validated;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issues = error.issues.map((issue: z.ZodIssue) => `${issue.path.join('.')}: ${issue.message}`).join(', ');
      throw B2BError.config(`Invalid configuration: ${issues}`, error.issues);
    }
    throw B2BError.config('Configuration validation failed', error as Error);
  }
}