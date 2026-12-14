import { createApp } from './app.ts'
import { conservationArea } from './checker/specs/conservation-area.ts'
import { InMemoryCheckRepository } from './checks/check-repository.ts'
import { CheckService } from './checks/check-service.ts'
import { InProcessJobQueue } from './checks/job-queue.ts'
import { createWorker } from './checks/worker.ts'
import { loadConfig } from './config.ts'
import { consoleLogger as logger } from './logger.ts'

const config = loadConfig()

// The only place that chooses implementations. Swapping the store or the queue is a change here.
const repository = new InMemoryCheckRepository()
const worker = createWorker({ repository, spec: conservationArea, logger })

function logFailedJob (error: unknown, checkId: string): void {
  logger.error({ checkId, err: error }, 'Job failed')
}

const queue = new InProcessJobQueue(worker, logFailedJob, config.checkDelayMs)
const service = new CheckService(repository, queue, conservationArea.dataset)
const app = createApp({ service, logger, maxUploadBytes: config.maxUploadBytes })

queue.start()
app.listen(config.port, function onListening () {
  logger.info({ port: config.port }, 'Listening')
})
