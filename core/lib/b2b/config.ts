import type { AuthClientConfig, GraphQLClientConfig } from '@bigcommerce/b2b-client';

interface B2BConfig {
  enabled: boolean;
  apiToken?: string;
  apiHost: string;
  storeHash?: string;
  channelId?: string;
}

const B2B_EDITION_ENABLED = process.env.B2B_EDITION_ENABLED === 'true';
const B2B_API_TOKEN = process.env.B2B_API_TOKEN;
const B2B_API_HOST = process.env.B2B_API_HOST || 'https://api-b2b.bigcommerce.com';
const STORE_HASH = process.env.BIGCOMMERCE_STORE_HASH;
const CHANNEL_ID = process.env.BIGCOMMERCE_CHANNEL_ID;

export const b2bConfig: B2BConfig = {
  enabled: B2B_EDITION_ENABLED,
  apiToken: B2B_API_TOKEN,
  apiHost: B2B_API_HOST,
  storeHash: STORE_HASH,
  channelId: CHANNEL_ID,
};

if (b2bConfig.enabled) {
  if (!b2bConfig.apiToken) {
    console.warn(
      'B2B Edition is enabled but B2B_API_TOKEN is not provided. B2B features will be disabled.',
    );
    b2bConfig.enabled = false;
  }

  if (!b2bConfig.storeHash) {
    console.warn(
      'B2B Edition is enabled but BIGCOMMERCE_STORE_HASH is not provided. B2B features will be disabled.',
    );
    b2bConfig.enabled = false;
  }
}

export function getAuthClientConfig(): AuthClientConfig | null {
  if (!b2bConfig.enabled || !b2bConfig.apiToken || !b2bConfig.storeHash) {
    return null;
  }

  return {
    storeHash: b2bConfig.storeHash,
    b2bApiToken: b2bConfig.apiToken,
    channelId: b2bConfig.channelId,
    b2bApiHost: b2bConfig.apiHost,
  };
}

export function getGraphQLClientConfig(jwtToken: string): GraphQLClientConfig | null {
  if (!b2bConfig.enabled || !b2bConfig.storeHash) {
    return null;
  }

  return {
    storeHash: b2bConfig.storeHash,
    jwtToken,
    channelId: b2bConfig.channelId,
    graphqlEndpoint: `${b2bConfig.apiHost}/graphql`,
  };
}

export function isB2BEnabled(): boolean {
  return b2bConfig.enabled;
}