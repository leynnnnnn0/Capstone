import { expect, test } from "@playwright/test";

test("worker calendar shows each shared assignment once", async ({ page, baseURL }) => {
  await page.context().addCookies([
    { name: "auth_token", value: "e2e-token", url: baseURL! },
    { name: "user_role", value: "staff", url: baseURL! },
  ]);

  const workers = [{ id: 1, full_name: "CJ Worker" }, { id: 2, full_name: "Other Worker" }];
  await page.route("**/api/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const data = path === "/api/user"
      ? { data: { id: 1, full_name: "CJ Worker", role: "staff", roles: ["staff"], permissions: ["calendar.view"] } }
      : path.endsWith("/appointments")
        ? { data: [{ id: 10, appointment_number: "APT-10", full_name: "Customer", appointment_date: "2026-12-10", appointment_time_from: "15:00", appointment_time_until: "16:00", status: "completed", workers }] }
        : path.endsWith("/work-jobs")
          ? { data: [{ id: 20, work_job_number: "WJ-20", full_name: "Customer", scheduled_date: "2026-12-11", scheduled_time_from: "15:00", scheduled_time_until: "16:00", status: "confirmed", workers }] }
          : { data: [], unread_count: 0 };
    return route.fulfill({ json: data });
  });

  await page.goto("/dashboard/calendar");
  await expect(page.locator(".fc-event")).toHaveCount(2);
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.locator(".fc-list-event")).toHaveCount(2);
});
