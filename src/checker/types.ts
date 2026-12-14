export type Severity = 'error' | 'warning'

export type Issue = {
  rowNumber: number
  field: string
  issueType: string
  severity: Severity
  message: string
}

export type Row = Record<string, string>

export type RuleContext = {
  rowNumber: number
  field: string
  row: Row
}

export type Rule = (value: string, context: RuleContext) => Issue | undefined

export type FieldSpec = {
  name: string
  required: boolean
  unique?: boolean
  rules: Rule[]
}

export type DatasetSpec = {
  dataset: string
  fields: FieldSpec[]
}

export type Summary = {
  rows: number
  errors: number
  warnings: number
  rowsWithErrors: number
  passed: boolean
}

export type CheckResult = {
  summary: Summary
  issues: Issue[]
}
