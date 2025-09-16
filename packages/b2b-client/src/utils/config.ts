import { z } from 'zod';
import { B2BError } from '../lib/errors/b2b-error';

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