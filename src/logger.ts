// These two methods have the same shape as pino's, so a pino logger can be passed in as it is.
export type Logger = {
  info (details: object, message: string): void
  error (details: object, message: string): void
}

function line (level: string, details: object, message: string): string {
  return JSON.stringify({ level, time: new Date().toISOString(), message, ...details })
}

export const consoleLogger: Logger = {
  info (details, message) {
    console.log(line('info', details, message))
  },
  error (details, message) {
    console.error(line('error', details, message))
  },
}
