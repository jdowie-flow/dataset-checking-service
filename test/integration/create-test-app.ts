import type { NextFunction, Request, Response } from 'express'
import { vi } from 'vitest'
import { createApp } from '../../src/app.ts'
import { conservationArea } from '../../src/checker/specs/conservation-area.ts'
import type { DatasetSpec } from '../../src/checker/types.ts'
import { InMemoryCheckRepository } from '../../src/checks/check-repository.ts'
import type { CheckRepository } from '../../src/checks/check-repository.ts'
import { CheckService } from '../../src/checks/check-service.ts'
import { InProcessJobQueue } from '../../src/checks/job-queue.ts'
import { createWorker } from '../../src/checks/worker.ts'

type Options = {
  spec?: DatasetSpec
  repository?: CheckRepository
  maxUploadBytes?: number
}

// The real app, queue, worker and store, wired as server.ts wires them.
// The queue is not started, so each test decides when checks run.
export function createTestApp (options: Options = {}) {
  const spec = options.spec ?? conservationArea
  const repository = options.repository ?? new InMemoryCheckRepository()
  const logger = { info: vi.fn(), error: vi.fn() }
  const requestLogger = vi.fn((req: Request, res: Response, next: NextFunction) => { next() })

  const queue = new InProcessJobQueue(createWorker({ repository, spec, logger }), vi.fn())
  const service = new CheckService(repository, queue, spec.dataset)
  const app = createApp({ service, logger, requestLogger, maxUploadBytes: options.maxUploadBytes ?? 5 * 1024 * 1024 })

  return { app, queue, logger, requestLogger }
}
