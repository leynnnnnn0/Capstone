import { test, expect } from '@playwright/test';

test('resizes adjacent calendar columns without horizontal overflow', async ({ page, baseURL }) => {
  await page.context().addCookies([
    { name: 'auth_token', value: 'e2e-token', url: baseURL! },
    { name: 'user_role', value: 'manager', url: baseURL! },
  ]);
  await page.route('**/api/**', async route => {
    const path = new URL(route.request().url()).pathname;
    const body = path === '/api/user'
      ? { data: { id: 1, full_name: 'Calendar Manager', role: 'manager', roles: ['manager'], permissions: [] } }
      : path.includes('/notifications') ? { data: [], unread_count: 0 }
      : { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    await route.fulfill({ json: body });
  });
  await page.goto('/dashboard/calendar');
  await page.getByRole('button', { name: 'Full screen', exact: true }).click();
  const headers = page.locator('.fc-col-header-cell');
  await expect(headers).toHaveCount(7);
  const before = await headers.nth(0).boundingBox();
  const nextBefore = await headers.nth(1).boundingBox();
  const handle = headers.nth(0).getByRole('separator');
  const box = await handle.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x + box!.width / 2 + 45, box!.y + box!.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await headers.nth(0).boundingBox())!.width).toBeGreaterThan(before!.width + 20);
  expect((await headers.nth(1).boundingBox())!.width).toBeLessThan(nextBefore!.width - 20);
  const dayWidth = await page.locator('.fc-timegrid-col[data-date]').first().boundingBox();
  expect(Math.abs(dayWidth!.width - (await headers.first().boundingBox())!.width)).toBeLessThan(3);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await expect(page.getByRole('button', { name: /Expand .* row/ })).toHaveCount(0);
  const rowHandle = page.locator('.fc-timegrid-slot-label[data-time="09:00:00"]').locator('[role=separator]');
  const row = page.locator('.fc-timegrid-slot-label[data-time="09:00:00"]');
  const rowBefore = await row.boundingBox();
  const rowBox = await rowHandle.boundingBox();
  await page.mouse.move(rowBox!.x + rowBox!.width / 2, rowBox!.y + rowBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(rowBox!.x + rowBox!.width / 2, rowBox!.y + rowBox!.height / 2 + 60, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await row.boundingBox())!.height).toBeGreaterThan(rowBefore!.height + 35);

});
