import { test, expect } from '@playwright/test';
import { appointment, workJob } from './mock-api';

test('owner operations show five upcoming confirmed appointments and unfinished work jobs as links', async ({ page, baseURL }) => {
  await page.clock.install({ time: new Date('2026-12-06T06:30:00Z') });
  await page.context().addCookies([
    { name: 'auth_token', value: 'e2e-token', url: baseURL! },
    { name: 'user_role', value: 'owner', url: baseURL! },
  ]);
  const appointments = Array.from({ length: 7 }, (_, i) => ({ ...appointment, id: i + 1, status: 'confirmed', appointment_number: `CONFIRMED-${i + 1}`, appointment_date: `2026-12-${String(i + 6).padStart(2, '0')}` }));
  appointments.push({ ...appointment, id: 21, status: 'pending', appointment_number: 'PENDING', appointment_date: '2026-12-06' });
  appointments.push({ ...appointment, id: 22, status: 'confirmed', appointment_number: 'PAST', appointment_date: '2026-12-05' });
  const jobs = ['pending', 'confirmed', 'rescheduled', 'on_the_way', 'in_progress', 'reopened', 'completed', 'cancelled', 'no_show'].map((status, i) => ({ ...workJob, id: i + 1, status, work_job_number: `JOB-${status}` }));
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    const body = path === '/api/user'
      ? { data: { id: 9, full_name: 'Owner', role: 'owner', roles: ['owner'], permissions: [] } }
      : { data: path === '/api/v1/appointments' ? appointments : path === '/api/v1/work-jobs' ? jobs : [] };
    return route.fulfill({ json: body });
  });
  await page.goto('/dashboard');
  const upcoming = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Upcoming Appointments', exact: true }) });
  const active = page.locator('[data-slot="card"]').filter({ has: page.getByRole('heading', { name: 'Active Work Jobs', exact: true }) });
  await expect(upcoming.getByRole('link')).toHaveCount(5);
  await expect(upcoming.getByText('PENDING', { exact: true })).toHaveCount(0);
  await expect(upcoming.getByText('PAST', { exact: true })).toHaveCount(0);
  await expect(upcoming.getByRole('link').first()).toHaveAttribute('href', '/dashboard/appointments/1');
  await expect(active.getByRole('link')).toHaveCount(6);
  for (const status of ['completed', 'cancelled', 'no_show']) await expect(active.getByText(`JOB-${status}`, { exact: true })).toHaveCount(0);
  await expect(active.getByRole('link').first()).toHaveAttribute('href', '/dashboard/work-jobs/1');
});
