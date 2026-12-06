import { test, expect } from '@playwright/test';

test('worker upcoming cards render orange without a blue gradient', async ({ page, baseURL }) => {
  await page.context().addCookies([
    { name: 'auth_token', value: 'e2e-token', url: baseURL! },
    { name: 'user_role', value: 'staff', url: baseURL! },
  ]);
  await page.route('**/api/**', route => route.fulfill({ json: new URL(route.request().url()).pathname === '/api/user'
    ? { data: { id: 1, first_name: 'CJ', full_name: 'CJ Worker', role: 'staff', roles: ['staff'], permissions: [] } }
    : { data: [] } }));
  await page.goto('/dashboard');
  for (const title of ['Upcoming Appointments', 'Upcoming Work Jobs']) {
    const card = page.locator('article.staff-summary').filter({ has: page.getByRole('heading', { name: title, exact: true }) });
    await expect(card).toHaveCSS('background-color', 'rgb(241, 111, 27)');
    await expect(card).toHaveCSS('background-image', 'none');
    await expect(card).toHaveCSS('color', 'rgb(255, 255, 255)');
  }
});
