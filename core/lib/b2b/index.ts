import type { B2BFetchOptions } from '@bigcommerce/b2b-client';
import type { TadaDocumentNode } from 'gql.tada';

import { b2bClient, getB2BCustomer, isB2BCustomer as checkIsB2BCustomer } from './client';
import { isB2BEnabled } from './config';

// Re-export types from the B2B client
export { graphql, readFragment } from '@bigcommerce/b2b-client';
export type {
  B2BClient,
  B2BError,
  B2BFetchOptions,
  FragmentOf,
  ResultOf,
  VariablesOf,
} from '@bigcommerce/b2b-client';

// Re-export client utilities
export { b2bClient } from './client';
export { isB2BEnabled } from './config';

export interface WithB2BDataOptions {
  skipIfDisabled?: boolean;
  fetchOptions?: B2BFetchOptions;
}

export interface B2BDataResult<T> {
  data: T | null;
  error: Error | null;
}

export async function isB2BCustomer(): Promise<boolean> {
  return checkIsB2BCustomer();
}

export async function withB2BData<TResult, TVariables = Record<string, never>>(
  document: TadaDocumentNode<TResult, TVariables>,
  variables?: TVariables,
  options: WithB2BDataOptions = {},
): Promise<B2BDataResult<TResult>> {
  const { skipIfDisabled = true, fetchOptions } = options;

  // Return null if B2B is disabled and skipIfDisabled is true
  if (!isB2BEnabled() && skipIfDisabled) {
    return { data: null, error: null };
  }

  if (!b2bClient) {
    return { data: null, error: null };
  }

  const customer = await getB2BCustomer();

  if (!customer) {
    return { data: null, error: null };
  }

  const response = await b2bClient.fetch({
    document,
    variables,
    customer,
    fetchOptions,
    errorPolicy: 'all', // Return errors instead of throwing
  });

  // Convert GraphQL error to Error object if present
  const error = response.errors?.[0] ? new Error(response.errors[0].message) : null;

  return {
    data: response.data,
    error,
  };
}

export async function withB2BMutation<TResult, TVariables = Record<string, never>>(
  document: TadaDocumentNode<TResult, TVariables>,
  variables?: TVariables,
  options: WithB2BDataOptions = {},
): Promise<B2BDataResult<TResult>> {
  // Same implementation - fetch() handles both queries and mutations
  return withB2BData(document, variables, options);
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
