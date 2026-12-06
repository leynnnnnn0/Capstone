import { test, expect } from '@playwright/test';
import { workJob } from './mock-api';

for (const role of ['owner', 'staff']) {
  test(`${role} work job rescheduling access`, async ({ page, baseURL }) => {
    await page.clock.install({ time: new Date('2026-12-05T02:00:00Z') });
    await page.context().addCookies([
      { name: 'auth_token', value: 'e2e-token', url: baseURL! },
      { name: 'user_role', value: role, url: baseURL! },
    ]);
    let saved = false;
    const record = () => ({ ...workJob, status: saved ? 'rescheduled' : 'confirmed',
      scheduled_date: '2026-12-06', scheduled_time_from: '09:00:00', scheduled_time_until: '10:00:00',
      fabrication: { ...workJob.fabrication, status: 'not_required', progress_percentage: 100 },
    });
    await page.route('**/api/**', async route => {
      const path = new URL(route.request().url()).pathname;
      let body: unknown = { data: [] };
      if (path === '/api/user') body = { data: { id: 9, full_name: 'User', role, roles: [role], permissions: [] } };
      if (path === '/api/v1/work-jobs/1') body = { data: record() };
      if (path === '/api/v1/workers/available') body = { data: [{ id: 1, full_name: 'Admin User' }] };
      if (path === '/api/v1/work-jobs/1/reschedule') {
        const payload = route.request().postDataJSON();
        expect(payload.scheduled_time_from).toBe('09:00');
        expect(payload.worker_ids).toEqual([1]);
        expect(payload.reason).toBe('Customer requested a new visit.');
        saved = true;
        body = { data: record() };
      }
      await route.fulfill({ json: body });
    });
    await page.goto('/dashboard/work-jobs/1');
    const button = page.getByRole('button', { name: 'Reschedule', exact: true });
    if (role === 'staff') { await expect(page.getByRole('heading', { name: workJob.full_name })).toBeVisible(); await expect(button).toHaveCount(0); return; }
    await button.click();
    const modal = page.getByRole('dialog', { name: 'Reschedule work job', exact: true });
    await modal.getByLabel('Reason', { exact: true }).fill('Customer requested a new visit.');
    await modal.getByRole('button', { name: 'Save new schedule', exact: true }).click();
    await expect(modal).not.toBeVisible();
    await expect(page.getByText('Work job rescheduled.', { exact: true })).toBeVisible();
    expect(saved).toBe(true);
  });
}
