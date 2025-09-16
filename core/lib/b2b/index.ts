import { getB2BClient, isB2BCustomer as checkB2BCustomer, getB2BCustomerInfo } from './client';
import { isB2BEnabled } from './config';

// Re-export types from the B2B client
export { graphql, readFragment } from '@bigcommerce/b2b-client';
export type { FragmentOf, ResultOf, VariablesOf, B2BGraphQLClient } from '@bigcommerce/b2b-client';

// Re-export client utilities
export { getB2BClient, getB2BCustomerInfo } from './client';
export { isB2BEnabled } from './config';

// For TypeScript compatibility with gql.tada documents
type TypedDocument<TResult = unknown, TVariables = Record<string, unknown>> = {
  __apiType?: (variables: TVariables) => TResult;
  [key: string]: any;
};

interface B2BDataOptions {
  skipIfDisabled?: boolean;
  throwOnError?: boolean;
}

export async function isB2BCustomer(): Promise<boolean> {
  return checkB2BCustomer();
}

export async function withB2BData<TResult = any, TVariables = Record<string, unknown>>(
  query: TypedDocument<TResult, TVariables> | any,
  variables?: TVariables,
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
    const result = await client.query(query, variables);
    
    return result as TResult;
  } catch (error) {
    console.error('B2B data fetch failed:', error);
    
    if (throwOnError) {
      throw error;
    }
    
    return null;
  }
}

export async function withB2BMutation<TResult = any, TVariables = Record<string, unknown>>(
  mutation: TypedDocument<TResult, TVariables> | any,
  variables?: TVariables,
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
    const result = await client.mutation(mutation, variables);
    
    return result as TResult;
  } catch (error) {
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