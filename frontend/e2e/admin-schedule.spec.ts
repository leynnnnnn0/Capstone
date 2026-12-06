import { test, expect } from '@playwright/test';
import { appointment } from './mock-api';

for (const status of ['pending', 'rescheduled']) {
test(`owner selects staff and time for ${status} appointment`, async ({ page, baseURL }) => {
  await page.clock.install({ time: new Date('2026-12-05T02:00:00Z') });
  await page.context().addCookies([
    { name: 'auth_token', value: 'e2e-token', url: baseURL! },
    { name: 'user_role', value: 'owner', url: baseURL! },
  ]);
  await page.route('**/api/**', async route => {
    const url = new URL(route.request().url());
    let body: unknown = { data: [] };
    if (url.pathname === '/api/user') body = { data: { id: 9, full_name: 'Owner', role: 'owner', roles: ['owner'], permissions: [] } };
    if (url.pathname === '/api/v1/appointments/1') body = { data: { ...appointment, status, preferred_date: '2026-12-06', appointment_date: '2026-12-06' } };
    if (url.pathname === '/api/v1/workers') body = { data: [{ id: 1, full_name: 'Admin User' }, { id: 2, full_name: 'Second Worker' }] };
    if (url.pathname.endsWith('/available-slots')) {
      expect(url.searchParams.getAll('worker_ids[]')).toEqual(['1']);
      body = { slots: [{ start_time: '10:30', end_time: '12:30' }], disabled_dates: ['2026-12-07'] };
    }
    await route.fulfill({ json: body });
  });
  await page.goto('/dashboard/appointments/1');
  if (status === 'rescheduled') {
    await page.getByRole('tab', { name: 'Status', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Mark as On the Way', exact: true })).toBeVisible();
  }
  await page.getByRole('tab', { name: 'Schedule', exact: true }).click();
  await page.getByRole('button', { name: status === 'pending' ? 'Set Schedule' : 'Reschedule', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: status === 'pending' ? 'Set appointment schedule' : 'Reschedule appointment' });
  await expect(dialog.locator('input[type=time]')).toHaveCount(0);
  await dialog.getByRole('combobox', { name: 'Available Time', exact: true }).click();
  await page.getByRole('option', { name: '10:30 AM - 12:30 PM', exact: true }).click();
  await expect(dialog.getByRole('button', { name: 'Review Slot', exact: true })).toBeEnabled();
});

}
