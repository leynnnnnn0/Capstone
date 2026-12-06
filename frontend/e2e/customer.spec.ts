import { expect, test } from "@playwright/test";

import { mockApi, signInAsCustomer } from "./mock-api";

test.beforeEach(async ({ page, baseURL }) => {
  await mockApi(page);
  await signInAsCustomer(page, baseURL);
});

test("customer dashboard shows appointment and work-job summaries", async ({ page }) => {
  await page.goto("/account");

  await expect(page.getByText("Welcome back")).toBeVisible();
  await expect(page.getByRole("button", { name: "Notifications" })).toBeVisible();
  const pendingCard = page.locator("article").filter({
    has: page.getByRole("heading", { name: "Pending Appointments" }),
  });
  await expect(pendingCard).toBeVisible();
  await expect(pendingCard).toHaveCSS("background-color", "rgb(39, 92, 154)");
  await expect(page.locator(".customer-portal")).toHaveCSS("background-image", /customer-dashboard-waves\.webp/);
  for (const surface of [pendingCard, page.locator(".customer-panel-surface").first(), page.locator(".customer-record-surface").first()]) {
    await expect.poll(() => surface.evaluate((element) => getComputedStyle(element, "::before").backgroundImage))
      .toContain("customer-dashboard-waves.webp");
  }
  await expect(page.getByText("Active Appointments")).toBeVisible();
  await expect(page.getByText("APT-000001-20260523")).toBeVisible();
  await expect(page.getByText("WJ-000001-20260523").first()).toBeVisible();
});

test("customer can access notifications on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account");

  const notificationButton = page.getByRole("button", { name: "Notifications" });
  await expect(notificationButton).toBeVisible();
  await notificationButton.click();
  await expect(page.getByText("No notifications yet.")).toBeVisible();
});

test("customer appointment date uses the shared calendar field", async ({ page }) => {
  await page.goto("/account/appointments/new");

  const dateField = page.getByLabel("Preferred Date");
  await expect(dateField).toBeVisible();
  await expect(dateField).toHaveAttribute("type", "button");
  await expect(page.locator('input[type="date"]')).toHaveCount(0);

  await dateField.click();
  const calendar = page.locator('[data-slot="calendar"]');
  await expect(calendar).toBeVisible();
  await calendar.locator('button[data-day]:not([disabled])').nth(1).click();
  await expect(dateField).not.toContainText("Pick a date");

  await page.getByRole("button", { name: "Clear date" }).click();
  await expect(dateField).toContainText("Pick a date");
});

test("customer appointment details show progress and tabs on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/account/appointments/1");

  const progress = page.getByRole("region", { name: "Appointment progress" });
  const currentStage = progress.locator('[aria-current="step"]');
  await expect(currentStage).toContainText("Confirmed");
  await expect(currentStage.locator("time")).toHaveAttribute("datetime", "2026-05-23T03:00:00.000000Z");
  await expect(page.getByRole("link", { name: "View Work Job" })).toBeVisible();
  await expect(page.getByText("Appointment confirmed.")).toBeVisible();
  await expect(page.getByRole("tab", { name: "Activity" })).toHaveCount(0);

  const quotationTab = page.getByRole("tab", { name: "Quotation" });
  await expect(quotationTab).toHaveAccessibleDescription("Action required");
  const pulse = quotationTab.locator(".bg-red-500");
  await expect(pulse).toBeVisible();
  await quotationTab.click();
  await expect(pulse).toBeHidden();
  await expect(quotationTab.locator("span.bg-red-600")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Quotation", exact: true })).toBeVisible();
  await expect(progress).toBeVisible();
});

test("customer work-job detail shows the current stage and switches between detail tabs", async ({ page }) => {
  await page.goto("/account/work-jobs/1");

  await expect(page.getByRole("heading", { name: "WJ-000001-20260523" })).toBeVisible();
  const progress = page.getByRole("region", { name: "Work job progress" });
  const currentStage = progress.locator('[aria-current="step"]');
  await expect(currentStage).toContainText("In progress");
  await expect(currentStage.locator("time")).toHaveAttribute("datetime", "2026-05-23T05:00:00.000000Z");
  const confirmedStage = progress.getByRole("listitem").first();
  await expect(confirmedStage).toContainText("Confirmed");
  await expect(confirmedStage.locator("time")).toHaveAttribute("datetime", "2026-05-23T04:00:00.000000Z");
  await expect(progress.getByRole("listitem")).toHaveCount(4);
  await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Linked Appointment")).toBeVisible();
  await expect(page.getByRole("tabpanel").getByRole("listitem").first()).toContainText("Installation started.");

  await page.getByRole("tab", { name: "Fabrication" }).click();
  await expect(page.getByRole("heading", { name: "Ready for Installation" })).toBeVisible();

  await page.getByRole("tab", { name: "Quotation" }).click();
  await expect(page.getByRole("heading", { name: "Quotation", exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Quotation" }).press("ArrowRight");
  await expect(page.getByRole("heading", { name: "Payments", exact: true })).toBeVisible();

  await page.getByRole("tab", { name: "Activity" }).click();
  await expect(page.getByRole("tabpanel").getByRole("listitem").first()).toContainText("Installation started.");
  await expect(progress).toBeVisible();
});

test("protected customer pages redirect to login when there is no auth cookie", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await mockApi(page);

  await page.goto("/account");

  await expect(page).toHaveURL(/\/login$/);
  await context.close();
});

test("customer cannot access staff dashboard routes by changing the URL", async ({ page }) => {
  await page.goto("/dashboard/users");

  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText("Welcome back")).toBeVisible();
});

test("pending appointment offers cancellation and a visible back link on edit", async ({ page }) => {
  await page.route("**/api/v1/customer/appointments/1", (route) => route.fulfill({ json: { data: {
    id: 1,
    appointment_number: "APT-PENDING",
    first_name: "Mara",
    last_name: "Santos",
    full_name: "Mara Santos",
    email: "mara@example.com",
    phone_number: "+639123456789",
    address: "General Trias, Cavite",
    preferred_date: "2026-12-05",
    preferred_time: "afternoon",
    appointment_date: "2026-12-05",
    appointment_time_from: "13:00",
    appointment_time_until: "14:00",
    service_type: "inspection",
    additional_notes: "",
    status: "pending",
    status_label: "Pending",
    can_edit: true,
    can_cancel: true,
    can_reschedule: false,
    customer_change_cutoff_passed: false,
    workers: [],
    remarks: [],
    quotation: null,
    work_job: null,
    consent: true,
  } } }));

  await page.goto("/account/appointments/1");
  await expect(page.getByRole("button", { name: "Cancel Appointment", exact: true })).toBeVisible();
  await expect(page.getByText(/The deadline to cancel or reschedule/)).toHaveCount(0);
  await expect(page.getByText("1:00 PM - 2:00 PM", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Edit Appointment", exact: true }).click();
  const back = page.getByRole("link", { name: "Back to appointment", exact: true });
  await expect(back).toBeVisible();
  await expect(back).not.toHaveCSS("color", "rgb(255, 255, 255)");
  await back.click();
  await expect(page).toHaveURL(/\/account\/appointments\/1$/);
});


for (const recordType of ["appointments", "work-jobs"]) {
  test(`customer can approve quotation from ${recordType} after work job creation`, async ({ page }) => {
    const fixtures = await import("./mock-api");
    let approved = false;
    const quote = () => ({ ...fixtures.appointment.quotation, expires_at: null, items: fixtures.appointment.quotation.items.map(item => ({ ...item, status: approved ? "approved" : "for_acceptance" })) });
    const record = () => recordType === "appointments"
      ? { ...fixtures.appointment, status: "completed", quotation: quote(), work_job: { id: 1, work_job_number: "WJ-1", status: "confirmed" } }
      : { ...fixtures.workJob, status: "confirmed", quotation: quote(), appointment: { ...fixtures.appointment, status: "completed", quotation: quote() } };
    await page.route(`**/api/v1/customer/${recordType}/1`, route => route.fulfill({ json: { data: record() } }));
    await page.route(`**/api/v1/customer/${recordType}/1/quotation/approve`, async route => {
      expect(route.request().postDataJSON().item_ids).toEqual([1]);
      approved = true;
      await route.fulfill({ json: { data: record() } });
    });
    await page.goto(`/account/${recordType}/1`);
    await page.getByRole("tab", { name: "Quotation", exact: true }).click();
    await page.getByRole("button", { name: "Approve quotation", exact: true }).click();
    const approvalModal = page.getByRole("dialog", { name: "Approve this quotation?", exact: true });
    await expect(approvalModal).toBeVisible();
    expect(approved).toBe(false);
    await approvalModal.getByRole("button", { name: "Go back", exact: true }).click();
    expect(approved).toBe(false);
    await page.getByRole("button", { name: "Approve quotation", exact: true }).click();
    await approvalModal.getByRole("button", { name: "Confirm approval", exact: true }).click();
    await expect(page.getByRole("button", { name: "Approve quotation", exact: true })).toHaveCount(0);
    await expect(page.getByText("Quotation approved. You can now sign it.")).toBeVisible();
  });
}


for (const state of ["approval", "down_payment", "deposit_paid", "final_payment", "paid"]) {
  test(`work job attention follows ${state}`, async ({ page }) => {
    const { workJob, appointment } = await import("./mock-api");
    const pending = state === "approval";
    const paid = state === "paid";
    const quote = { ...appointment.quotation, expires_at: null, signature_status: "unsigned", items: appointment.quotation.items.map(item => ({ ...item, status: pending ? "for_acceptance" : "approved" })) };
    await page.route("**/api/v1/customer/work-jobs/1", route => route.fulfill({ json: { data: {
      ...workJob, status: state === "final_payment" || paid ? "completed" : "confirmed", quotation: quote,
      appointment: { ...appointment, status: "completed", quotation: quote },
      payment_summary: { ...workJob.payment_summary,
        is_fully_paid: paid,
        down_payment_required: true,
        down_payment_remaining_amount: state === "down_payment" ? 3960 : 0,
        can_accept_payment: !pending && !paid,
        next_due_type: pending || paid ? null : state,
        next_due_amount: pending || paid ? 0 : 3960,
        remaining_amount: paid ? 0 : 3960,
        remaining_after_pending_amount: paid ? 0 : 3960,
      },
    } } }));
    await page.goto("/account/work-jobs/1");
    const quotationTab = page.getByRole("tab", { name: "Quotation", exact: true });
    const paymentsTab = page.getByRole("tab", { name: "Payments", exact: true });
    if (pending) await expect(quotationTab).toHaveAttribute("aria-description", "Action required");
    else await expect(quotationTab).not.toHaveAttribute("aria-description");
    const aftercareTab = page.getByRole("tab", { name: "Aftercare", exact: true });
    if (paid) {
      await expect(aftercareTab).toHaveAttribute("aria-description", "Action required");
      await expect(aftercareTab.locator(".relative.size-full")).toHaveClass(/bg-yellow-500/);
      await aftercareTab.click();
      const stars = page.getByRole("button", { name: "4 stars", exact: true });
      await stars.click();
      const gold = await page.evaluate(() => {
        const sample = document.createElement("span");
        sample.style.color = "var(--color-amber-500)";
        document.body.appendChild(sample);
        const color = getComputedStyle(sample).color;
        sample.remove();
        return color;
      });
      await expect(stars).toHaveCSS("color", gold);
    } else await expect(aftercareTab).not.toHaveAttribute("aria-description");
    if (state === "down_payment" || state === "final_payment") await expect(paymentsTab).toHaveAttribute("aria-description", "Action required");
    else await expect(paymentsTab).not.toHaveAttribute("aria-description");
  });
}


test("customer quotation loads product and before/after photos through the local asset route", async ({ page }) => {
  const { appointment } = await import("./mock-api");
  await page.route("**/storage/**", route => route.fulfill({
    contentType: "image/png",
    body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aJ1kAAAAASUVORK5CYII=", "base64"),
  }));
  await page.route("**/api/v1/customer/appointments/1", route => route.fulfill({ json: { data: {
    ...appointment,
    quotation: { ...appointment.quotation, items: appointment.quotation.items.map(item => ({
      ...item,
      product: { id: 1, name: item.name, cover_image: "https://old-tunnel.ngrok-free.dev/storage/products/window.png" },
      before_images: [{ id: 1, image_url: "https://old-tunnel.ngrok-free.dev/storage/quotation/before.png", caption: "Before installation" }],
      after_images: [{ id: 2, image_url: "http://localhost:8000/storage/quotation/after.png", caption: "After installation" }],
    })) },
  } } }));
  await page.goto("/account/appointments/1");
  await page.getByRole("tab", { name: "Quotation", exact: true }).click();
  const thumbnail = page.locator('img[src="/storage/products/window.png"]');
  await expect(thumbnail).toBeVisible();
  await expect.poll(() => thumbnail.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: /View Before \/ After Photos/ }).click();
  for (const caption of ["Before installation", "After installation"]) {
    const photo = page.getByRole("img", { name: caption, exact: true });
    await expect(photo).toBeVisible();
    await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  }
});
