import { isB2BEnabled } from './config';
import { getB2BClient, isB2BCustomer as clientIsB2BCustomer } from './client';

// Re-export types from the B2B client
export { graphql, readFragment } from '@bigcommerce/b2b-client';
export type { B2BClient, FragmentOf, ResultOf, VariablesOf } from '@bigcommerce/b2b-client';

// Re-export client utilities
export { getB2BClient } from './client';
export { isB2BEnabled } from './config';

interface B2BDataOptions {
  skipIfDisabled?: boolean;
  throwOnError?: boolean;
}

export async function isB2BCustomer(): Promise<boolean> {
  return clientIsB2BCustomer();
}

export async function withB2BData<TResult = unknown>(
  query: unknown,
  variables?: unknown,
  options: B2BDataOptions = {},
): Promise<TResult | null> {
  const { skipIfDisabled = true, throwOnError = false } = options;

  // Return null if B2B is disabled and skipIfDisabled is true
  if (!isB2BEnabled() && skipIfDisabled) {
    return null;
  }

  const client = await getB2BClient();

  // No B2B client available (user not B2B or not logged in)
  if (!client) {
    if (!skipIfDisabled && throwOnError) {
      throw new Error('B2B client not available');
    }

    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
    const result = await client.query(query as any, variables);

    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
    return result as TResult;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('B2B data fetch failed:', error);

    if (throwOnError) {
      throw error;
    }

    return null;
  }
}

export async function withB2BMutation<TResult = unknown>(
  mutation: unknown,
  variables?: unknown,
  options: B2BDataOptions = {},
): Promise<TResult | null> {
  const { skipIfDisabled = true, throwOnError = false } = options;

  // Return null if B2B is disabled and skipIfDisabled is true
  if (!isB2BEnabled() && skipIfDisabled) {
    return null;
  }

  const client = await getB2BClient();

  // No B2B client available (user not B2B or not logged in)
  if (!client) {
    if (!skipIfDisabled && throwOnError) {
      throw new Error('B2B client not available');
    }

    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-explicit-any
    const result = await client.mutation(mutation as any, variables);

    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
    return result as TResult;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('B2B mutation failed:', error);

    if (throwOnError) {
      throw error;
    }

    return null;
  }
}

export async function requireB2BCustomer(): Promise<void> {
  const isB2B = await isB2BCustomer();

  if (!isB2B) {
    throw new Error('This action requires a B2B customer account');
  }
}

export function withB2BFallback<T>(b2bValue: T | null, fallbackValue: T): T {
  return b2bValue ?? fallbackValue;
}
