import type { B2BConfig } from '@bigcommerce/b2b-client';

interface NextJsB2BConfig {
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

export const b2bConfig: NextJsB2BConfig = {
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

export function getB2BClientConfig(customer?: {
  id: string;
  accessToken: string;
}): B2BConfig | null {
  if (!b2bConfig.enabled || !b2bConfig.apiToken || !b2bConfig.storeHash) {
    return null;
  }

  return {
    storeHash: b2bConfig.storeHash,
    b2bApiToken: b2bConfig.apiToken,
    channelId: b2bConfig.channelId,
    graphqlEndpoint: `${b2bConfig.apiHost}/graphql`,
    customer,
  };
}

export function isB2BEnabled(): boolean {
  return b2bConfig.enabled;
}
