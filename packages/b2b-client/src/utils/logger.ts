export interface Logger {
  error(message: string, context?: unknown): void;
  info(message: string): void;
}

export const logger: Logger = {
  error: (message: string, context?: unknown) => {
    console.error(`[B2B Client Error]: ${message}`, context || '');
  },
  info: (message: string) => {
    console.info(`[B2B Client]: ${message}`);
  },
};