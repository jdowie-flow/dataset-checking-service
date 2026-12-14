import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

const sampleFile = fileURLToPath(new URL('../fixtures/conservation-area-sample.csv', import.meta.url))

// axe finds only some accessibility problems. Passing is a floor, not proof of an accessible page.
async function expectNoAccessibilityViolations (page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()

  expect(results.violations).toEqual([])
}

// Collects anything the browser reports as an error, including a script or style blocked by the content security policy.
function collectBrowserErrors (page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (error) => { errors.push(error.message) })
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  return errors
}

test('a publisher uploads a file and sees the issues', async ({ page }) => {
  const browserErrors = collectBrowserErrors(page)

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Check your conservation area data' })).toBeVisible()
  await expectNoAccessibilityViolations(page)

  await page.getByLabel('Upload a CSV file').setInputFiles(sampleFile)
  await page.getByRole('button', { name: 'Check file' }).click()

  // The upload returns before the file is checked, so the first page says it is being checked.
  await expect(page.getByRole('heading', { level: 1, name: 'Checking your file' })).toBeVisible()
  await expectNoAccessibilityViolations(page)

  // No click here: the page updates itself when the check has finished.
  await expect(page.getByRole('heading', { level: 1, name: 'Your file has errors' })).toBeVisible()
  await expect(page).toHaveTitle('Your file has errors – Dataset checking service')
  await expect(page.getByText('conservation-area-sample.csv has 10 errors and 1 warning in 12 rows.')).toBeVisible()

  const table = page.getByRole('table', { name: 'Issues found' })
  await expect(table.getByRole('row')).toHaveCount(12)
  await expect(table.getByRole('row', { name: /WGS84 out of bounds of England/ }))
    .toContainText('Check that longitude comes before latitude in each point.')
  await expectNoAccessibilityViolations(page)

  expect(browserErrors).toEqual([])
})

test('a publisher who selects no file is told what to do', async ({ page }) => {
  const browserErrors = collectBrowserErrors(page)

  await page.goto('/')
  await page.getByRole('button', { name: 'Check file' }).click()

  await expect(page).toHaveTitle('Error: Check your conservation area data – Dataset checking service')
  const errorSummary = page.locator('.govuk-error-summary')
  await expect(errorSummary.getByRole('alert')).toContainText('There is a problem')
  // GOV.UK Frontend's script moves focus to the error summary, so a screen reader announces it.
  await expect(errorSummary).toBeFocused()

  // The link in the summary takes the user to the control that needs fixing.
  await errorSummary.getByRole('link', { name: 'Select a CSV file' }).click()
  await expect(page.getByLabel('Upload a CSV file')).toBeFocused()
  await expect(page.getByLabel('Upload a CSV file')).toHaveAccessibleDescription(/Error:\s+Select a CSV file/)
  await expectNoAccessibilityViolations(page)

  // A 400 response is reported in the console as a failed resource; it is the expected response here.
  expect(browserErrors.filter((error) => !error.includes('400'))).toEqual([])
})
