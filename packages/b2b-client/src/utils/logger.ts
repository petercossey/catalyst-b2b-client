export interface Logger {
  error(message: string, context?: unknown): void;
  info(message: string): void;
}

// Noop logger for when logging is disabled (default)
const noopLogger: Logger = {
  error: () => {},
  info: () => {},
};

// Active logger that outputs to console
const activeLogger: Logger = {
  error: (message: string, context?: unknown) => {
    console.error(`[B2B Client Error]: ${message}`, context || '');
  },
  info: (message: string) => {
    console.info(`[B2B Client]: ${message}`);
  },
};

/**
 * Create a logger based on whether logging is enabled.
 * Matches the pattern from @bigcommerce/catalyst-client.
 */
export function createLogger(enabled: boolean): Logger {
  return enabled ? activeLogger : noopLogger;
}

// Default export for backward compatibility (always logs)
// This will be removed once all usages are updated to use createLogger
export const logger: Logger = activeLogger;