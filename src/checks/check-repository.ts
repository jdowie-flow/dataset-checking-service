import type { Check } from './check.ts'

// The methods return promises so that a database can replace the map without changing any caller.
export interface CheckRepository {
  save (check: Check): Promise<void>
  get (id: string): Promise<Check | undefined>
}

export class InMemoryCheckRepository implements CheckRepository {
  readonly #checks = new Map<string, Check>()

  async save (check: Check): Promise<void> {
    this.#checks.set(check.id, check)
  }

  async get (id: string): Promise<Check | undefined> {
    return this.#checks.get(id)
  }
}
