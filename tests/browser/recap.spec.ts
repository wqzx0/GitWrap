import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function fixture(page: Page, authenticated = false) {
  await page.route('https://api.github.com/**', async route => {
    const url = new URL(route.request().url())
    const body = url.pathname.includes('/repos') ? [{
      name: 'Library', full_name: 'example/Library', stargazers_count: 8, forks_count: 2, language: 'Rust',
      fork: false, description: 'A library', created_at: '2024-02-01T00:00:00Z', html_url: 'https://github.com/example/Library',
    }] : url.pathname.includes('/search/') ? { total_count: 2, incomplete_results: false } :
      { login: 'example', name: 'Example', avatar_url: '/logo.svg', created_at: '2019-01-01T00:00:00Z',
        public_repos: 1, followers: 5, following: 3, bio: 'Developer' }
    await route.fulfill({ json: body, headers: { 'Access-Control-Allow-Origin': '*' } })
  })
  if (authenticated) {
    await page.route('**/api/session', route => route.fulfill({ json: { authenticated: true } }))
    await page.route('**/api/year?*', route => route.fulfill({ json: {
      total: 14, commits: 12, reviews: 2, external: 1, complete: true, repositories: [{ name: 'a/b', count: 14 }],
      days: Array.from({ length: 14 }, (_, i) => ({ date: '2024-03-' + String(i+1).padStart(2, '0'), contributionCount: 1 })),
    } }))
    await page.route('**/?user=example&year=2024', async route => {
      const response = await route.fetch()
      await route.fulfill({ response, body: (await response.text()).replace('</head>', '<meta name="gitwrap-auth"></head>') })
    })
  }
}

test('invalid input, previous year, keyboard, themes and mobile layout', async ({ page }) => {
  await fixture(page)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto('/')
  const input = page.getByLabel('GitHub username')
  await input.fill('bad--login')
  await page.getByText('Generate Recap').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await input.fill('example')
  await page.getByLabel('Year', { exact: true }).selectOption('2024')
  await page.getByLabel('Theme').selectOption('Arctic')
  await page.getByText('Generate Recap').click()
  await expect(page.getByRole('heading', { name: 'Your 2024 on GitHub' })).toBeVisible()
  await expect(page.getByText('Public mode', { exact: false })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByText('Rust leads')).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('Your 2024 on GitHub')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

test('export PNG and anonymized SVG from a public link', async ({ page, context }) => {
  await fixture(page)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/?user=example&year=2024')
  await page.getByLabel('Go to Summary').click()
  await page.getByText('Export summary').click()
  await page.getByLabel('Resolution').selectOption('1920 × 1080')
  await page.getByLabel('Hide personal information').check()
  await page.getByLabel('Transparent background').check()
  await page.getByText('Copy link').click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('http://127.0.0.1:4173/?user=example&year=2024')
  for (const type of ['PNG', 'SVG']) {
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: type, exact: true }).click()
    const bytes = await readFile(await (await download).path())
    if (type === 'PNG') {
      expect(bytes.readUInt32BE(16)).toBe(1920)
      expect(bytes.readUInt32BE(20)).toBe(1080)
    } else {
      expect(bytes.toString()).not.toContain('@example')
      expect(bytes.toString()).not.toContain('<image')
    }
  }
  await page.getByText('Copy image').click()
  await expect(page.getByRole('status')).toContainText('Image copied')
})

test('authenticated responses enable activity, calendar and monthly slides', async ({ page }) => {
  await fixture(page, true)
  await page.goto('/?user=example&year=2024')
  await page.getByLabel('Go to Activity').click()
  await expect(page.locator('.heat button')).toHaveCount(14)
  await page.locator('.heat button').first().click()
  await expect(page.getByText('2024-03-01 · 1 contribution')).toBeVisible()
  await page.getByLabel('Go to Busiest month').click()
  await expect(page.getByText('Mar was busiest')).toBeVisible()
  await page.getByLabel('Go to Personality').click()
  await expect(page.getByText('The Consistent Builder')).toBeVisible()
})
