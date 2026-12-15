/*
 * The conservation area specification, written as data.
 * - Each entry is one column: its name, whether it is required, and the rules for its values.
 * - Adding a field or a rule is a change here, not in the checker.
 * - A second dataset would be a second file like this one.
 */

import { notBefore, realDate } from '../rules/date.ts'
import { geometry } from '../rules/geometry.ts'
import { organisation } from '../rules/organisation.ts'
import { httpUrl } from '../rules/url.ts'
import type { DatasetSpec } from '../types.ts'

export const conservationArea: DatasetSpec = {
  dataset: 'conservation-area',
  fields: [
    { name: 'reference', required: true, unique: true, rules: [] },
    { name: 'name', required: true, rules: [] },
    { name: 'organisation', required: true, rules: [organisation] },
    { name: 'geometry', required: true, rules: [geometry] },
    { name: 'start-date', required: false, rules: [realDate] },
    { name: 'end-date', required: false, rules: [realDate, notBefore('start-date')] },
    { name: 'documentation-url', required: false, rules: [httpUrl] },
  ],
}
