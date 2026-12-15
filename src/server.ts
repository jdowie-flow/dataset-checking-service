/*
 * The entry point. Running this file starts the service.
 * - Reads the settings, then wires together the store, the worker, the queue, the service and the app.
 * - Starts the queue and listens on the port. If it cannot listen, it logs why and exits with an error.
 * - On SIGTERM or Ctrl+C it stops taking requests and finishes accepted checks before it exits.
 */

import { createApp } from './app.ts'
import { conservationArea } from './checker/specs/conservation-area.ts'
import { InMemoryCheckRepository } from './checks/check-repository.ts'
import { CheckService } from './checks/check-service.ts'
import { InProcessJobQueue } from './checks/job-queue.ts'
import { createWorker } from './checks/worker.ts'
import { loadConfig } from './config.ts'
import { createLogger, createRequestLogger } from './logger.ts'

const config = loadConfig()
const logger = createLogger(config.logLevel)

// The only place that chooses implementations. Swapping the store or the queue is a change here.
const repository = new InMemoryCheckRepository()
const worker = createWorker({ repository, spec: conservationArea, logger })

function logFailedJob (error: unknown, checkId: string): void {
  logger.error({ checkId, err: error }, 'Job failed')
}

const queue = new InProcessJobQueue(worker, logFailedJob, config.checkDelayMs)
const service = new CheckService(repository, queue, conservationArea.dataset)
const app = createApp({
  service,
  logger,
  requestLogger: createRequestLogger(logger),
  maxUploadBytes: config.maxUploadBytes,
})

queue.start()
// Express calls this once, with an error if it could not listen, for example when the port is in use.
const server = app.listen(config.port, function onListening (error) {
  if (error) {
    logger.error({ port: config.port, err: error }, 'Could not listen. Is the port already in use? Set PORT to use another.')
    process.exitCode = 1
    return
  }
  logger.info({ port: config.port }, 'Listening')
})

// A container platform sends SIGTERM before it stops a container. Ctrl+C sends SIGINT.
async function shutDown (signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down')
  // Stop taking new requests. Requests already in progress are allowed to finish.
  server.close()
  // Checks that were already accepted are finished first. That matters once the store outlives the process.
  await queue.onIdle()
  logger.info({ signal }, 'Stopped')
  // Nothing is left to do, so Node exits by itself once open connections have closed.
}

process.once('SIGTERM', shutDown)
process.once('SIGINT', shutDown)
