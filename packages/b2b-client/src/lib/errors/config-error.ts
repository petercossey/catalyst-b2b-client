export class ConfigError extends Error {
  readonly code = 'INVALID_CONFIG' as const;
  readonly missingFields: string[];

  constructor(missingFields: string[]) {
    super(`Missing required configuration fields: ${missingFields.join(', ')}`);
    this.name = 'ConfigError';
    this.missingFields = missingFields;
  }
}