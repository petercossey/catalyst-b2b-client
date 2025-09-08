import { ConfigError } from '../lib/errors/config-error';

export interface AuthClientConfig {
  storeHash: string;
  b2bApiToken: string;
  channelId?: string;
  b2bApiHost?: string;
}

export interface GraphQLClientConfig {
  storeHash: string;
  jwtToken: string;
  channelId?: string;
  graphqlEndpoint?: string;
}

export function validateAuthConfig(config: AuthClientConfig): void {
  const required: (keyof AuthClientConfig)[] = ['storeHash', 'b2bApiToken'];
  const missing = required.filter((field) => !config[field]);

  if (missing.length > 0) {
    throw new ConfigError(missing);
  }
}

export function validateGraphQLConfig(config: GraphQLClientConfig): void {
  const required: (keyof GraphQLClientConfig)[] = ['storeHash', 'jwtToken'];
  const missing = required.filter((field) => !config[field]);

  if (missing.length > 0) {
    throw new ConfigError(missing);
  }
}

export function getDefaultAuthConfig(config: AuthClientConfig): Required<AuthClientConfig> {
  return {
    storeHash: config.storeHash,
    b2bApiToken: config.b2bApiToken,
    channelId: config.channelId || '1',
    b2bApiHost: config.b2bApiHost || 'https://api-b2b.bigcommerce.com',
  };
}

export function getDefaultGraphQLConfig(
  config: GraphQLClientConfig,
): Required<GraphQLClientConfig> {
  return {
    storeHash: config.storeHash,
    jwtToken: config.jwtToken,
    channelId: config.channelId || '1',
    graphqlEndpoint: config.graphqlEndpoint || 'https://api-b2b.bigcommerce.com/graphql',
  };
}