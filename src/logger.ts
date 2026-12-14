import type { RequestHandler } from 'express'
import { pino } from 'pino'
import type { DestinationStream, Logger as PinoLogger } from 'pino'
import { pinoHttp } from 'pino-http'

// The part of a logger that the service uses. pino fits it, and so does a pair of test doubles.
export type Logger = {
  info (details: object, message: string): void
  error (details: object, message: string): void
}

// One line of JSON per event. Writes to standard output unless a test passes somewhere else.
export function createLogger (level: string, destination?: DestinationStream): PinoLogger {
  return destination === undefined ? pino({ level }) : pino({ level }, destination)
}

// Logs every request when it finishes: the method, the path, the status and how long it took.
// Request bodies are never logged, so nothing from an uploaded file reaches the log.
export function createRequestLogger (logger: PinoLogger): RequestHandler {
  return pinoHttp({
    logger,
    autoLogging: {
      // The health check is called every few seconds and would drown out everything else.
      ignore: (req) => req.url === '/health',
    },
    serializers: {
      req: (req) => ({ method: req.method, url: req.url }),
      res: (res) => ({ statusCode: res.statusCode }),
    },
  })
}
