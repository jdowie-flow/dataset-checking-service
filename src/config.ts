export type Config = {
  port: number
  maxUploadBytes: number
  checkDelayMs: number
  logLevel: string
}

type Environment = Record<string, string | undefined>

function wholeNumber (env: Environment, name: string, fallback: number): number {
  const value = env[name]
  if (value === undefined || value === '') return fallback

  const number = Number(value)
  // Stop at startup with a clear message, not later with a confusing one.
  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`${name} must be a whole number that is 0 or more`)
  }
  return number
}

export function loadConfig (env: Environment = process.env): Config {
  return {
    port: wholeNumber(env, 'PORT', 3000),
    maxUploadBytes: wholeNumber(env, 'MAX_UPLOAD_BYTES', 5 * 1024 * 1024),
    // An artificial wait before each check, so the pending state can be seen in a demo.
    checkDelayMs: wholeNumber(env, 'CHECK_DELAY_MS', 0),
    logLevel: env.LOG_LEVEL ?? 'info',
  }
}
