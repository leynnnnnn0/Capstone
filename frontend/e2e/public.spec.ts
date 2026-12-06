import { expect, test } from "@playwright/test";

import { mockApi } from "./mock-api";
import { getAvailableTimeOptions } from "../features/booking/booking-utils";

test.beforeEach(async ({ page }) => {
  await mockApi(page);
});

test("public pages remain accessible without an authenticated session", async ({ page }) => {
  await page.route("**/api/user", (route) => route.fulfill({
    status: 401,
    json: { message: "Unauthenticated." },
  }));

  await page.goto("/");

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: /glass & aluminum, measured to fit/i })).toBeVisible();
  await expect(page.getByRole("link", { name: "Login", exact: true })).toBeVisible();
});

test("tomorrow keeps both booking time periods available after business hours", () => {
  const lateEvening = new Date(2026, 8, 23, 23, 1);

  expect(
    getAvailableTimeOptions("2026-09-24", lateEvening).map((option) => option.value),
  ).toEqual(["morning", "afternoon"]);
});

test("today only offers afternoon after the morning cutoff", () => {
  const afterNoon = new Date(2026, 8, 23, 12, 1);

  expect(
    getAvailableTimeOptions("2026-09-23", afterNoon).map((option) => option.value),
  ).toEqual(["afternoon"]);
});

test("public content images show a skeleton until they finish loading", async ({ page }) => {
  let releaseImage!: () => void;
  const imageReleased = new Promise<void>((resolve) => {
    releaseImage = resolve;
  });

  await page.route("**/_next/image?**", async (route) => {
    const requestUrl = decodeURIComponent(route.request().url());

    if (!requestUrl.includes("owner-team-v2.png")) {
      await route.continue();
      return;
    }

    await imageReleased;
    await route.continue();
  });

  await page.goto("/about", { waitUntil: "domcontentloaded" });

  const image = page.getByAltText(
    "SOG owner and installation team beside a completed black aluminum glass door",
  );
  await image.scrollIntoViewIfNeeded();
  await expect(image.locator("xpath=preceding-sibling::*[@data-slot='skeleton']")).toBeVisible();

  releaseImage();

  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true);
  await expect(image.locator("xpath=preceding-sibling::*[@data-slot='skeleton']")).toHaveClass(/opacity-0/);
  await expect(image).not.toHaveClass(/opacity-0/);
});

test("landing page renders live products in the editorial collection", async ({ page }) => {
  await page.goto("/");

  const collection = page.getByRole("region", { name: "SOG product collection" });

  await expect(collection.getByText("Sliding Door").first()).toBeVisible();
  await expect(collection.getByText("Vista Slide Sliding Window")).toHaveCount(0);
  await expect(collection.getByRole("img", { name: "Sliding Door product preview" }))
    .toHaveAttribute("src", "/images/landing/windows.jpg");
});

test("landing product grid requests and displays six products", async ({ page }) => {
  const products = Array.from({ length: 6 }, (_, index) => ({
    id: index + 1,
    name: `Landing Product ${index + 1}`,
    description: "Made to measure",
    unit: "piece",
    price_per_unit: 7500,
    is_active: true,
    categories: [{ id: 1, name: "Door" }],
    images: [],
    variants: [],
    option_groups: [],
  }));

  await page.route("**/api/v1/products?**", async (route) => {
    expect(new URL(route.request().url()).searchParams.get("per_page")).toBe("6");
    await route.fulfill({ json: { data: products } });
  });

  await page.goto("/");

  await expect(page.locator("#products article")).toHaveCount(6);
  await expect(page.getByRole("heading", { name: "Landing Product 6" })).toBeVisible();
});

test("footer product links open their intended catalog filters", async ({ page }) => {
  await page.goto("/");

  const footer = page.locator("footer");

  await expect(footer.getByRole("link", { name: "Doors" }))
    .toHaveAttribute("href", "/products?category=door");
  await expect(footer.getByRole("link", { name: "Windows" }))
    .toHaveAttribute("href", "/products?category=window");
  await expect(footer.getByRole("link", { name: "Glass Partitions" }))
    .toHaveAttribute("href", "/products?q=glass%20partition");
  await expect(footer.getByRole("link", { name: "Cabinets & Enclosures" }))
    .toHaveAttribute("href", "/products?category=modular-cabinet");
  await expect(footer.getByRole("link", { name: "AR Preview" }))
    .toHaveAttribute("href", "/products?has_3d_model=1");
});

test("footer category links resolve names to the catalog category id", async ({ page }) => {
  const requestedCategories: string[] = [];

  await page.route("**/api/v1/products?**", async (route) => {
    requestedCategories.push(new URL(route.request().url()).searchParams.get("category_id") ?? "");
    await route.fulfill({ json: { data: [] } });
  });

  await page.goto("/products?category=door");

  await expect.poll(() => requestedCategories).toContain("1");
  await expect(page.getByRole("button", { name: "Doors", exact: true })).toHaveClass(/bg-\[#162d4a\]/);
});

test("about page presents the SOG process and service location", async ({ page }) => {
  await page.goto("/about");

  await expect(page.getByRole("heading", { name: /one team.*from measure to install/i })).toBeVisible();
  await expect(page.getByRole("main").getByText("Prinza Street, General Trias, Cavite")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Responsibility stays with the team." })).toBeVisible();
});

test("contact page exposes verified SOG contact details", async ({ page }) => {
  await page.goto("/contact");

  await expect(page.getByRole("link", { name: /0936 689 7991/ }).first()).toHaveAttribute("href", "tel:+639366897991");
  await expect(page.getByText("SOG Glass-Aluminum Steel Fabrication Services.")).toBeVisible();
  await expect(page.getByText("General Trias, Cavite, Philippines.", { exact: false })).toBeVisible();
});

test("editorial collection uses gallery images when the cover is empty", async ({ page }) => {
  await page.route("**/api/v1/products?**", async (route) => {
    await route.fulfill({ json: { data: [{
      id: 42,
      name: "Database Window",
      cover_image: "",
      images: [{ id: 9, image_url: "/images/landing/windows.jpg" }],
    }] } });
  });
  await page.goto("/");

  const collection = page.getByRole("region", { name: "SOG product collection" });
  await expect(collection.getByRole("img", { name: "Database Window product preview" }))
    .toHaveAttribute("src", "/images/landing/windows.jpg");
});

test("editorial collection does not substitute stock photos for missing images", async ({ page }) => {
  await page.route("**/api/v1/products?**", async (route) => {
    await route.fulfill({ json: { data: [{
      id: 42,
      name: "Database Window",
      cover_image: null,
      images: [],
    }] } });
  });
  await page.goto("/");

  const collection = page.getByRole("region", { name: "SOG product collection" });
  await expect(collection.getByText("Image unavailable")).toBeVisible();
  await expect(collection.getByRole("img")).toHaveCount(0);
  await expect(collection.getByRole("link", { name: "Database Window", exact: true }))
    .toHaveAttribute("href", "/products/42");
});

test("returning from a product restores the catalog scroll position", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/products");

  const productLink = page.getByRole("link", { name: "View →" });
  await productLink.scrollIntoViewIfNeeded();
  await page.evaluate(() => window.scrollBy(0, 180));

  const catalogScrollY = await page.evaluate(() => window.scrollY);
  expect(catalogScrollY).toBeGreaterThan(0);

  await productLink.click();
  await expect(page).toHaveURL(/\/products\/1$/);

  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/products$/);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThanOrEqual(catalogScrollY - 2);
});

test("tracking page looks up an appointment reference", async ({ page }) => {
  await page.goto("/track");
  await page.getByLabel(/appointment or work job number/i).fill("APT-000001-20260523");
  await page.getByRole("button", { name: /^track$/i }).click();

  await expect(page.getByText("APT-000001-20260523").first()).toBeVisible();
  await expect(page.getByText("Appointment confirmed.")).toBeVisible();
});

test("customer OTP login moves from contact entry to verification", async ({ page }) => {
  await page.goto("/login");

  await page.getByRole("button", { name: /^email$/i }).click();
  await page.getByLabel(/email address/i).fill("nathaniel@example.com");
  await page.getByRole("button", { name: /send otp/i }).click();

  await expect(page.getByRole("heading", { name: /enter verification code/i })).toBeVisible();
});

test("password reset links remain accessible without authentication", async ({ page }) => {
  await page.goto("/reset-password?token=reset-token&email=admin%40example.com");

  await expect(page).toHaveURL(/\/reset-password\?token=reset-token&email=admin%40example\.com$/);
  await expect(page.getByRole("heading", { name: /reset your password/i })).toBeVisible();
});

test("staff login opens the two-factor challenge when required", async ({ page }) => {
  await page.goto("/staff/login");

  await page.getByLabel(/^email$/i).fill("admin@example.com");
  await page.getByLabel(/^password$/i).fill("Password123!");
  await page.getByRole("button", { name: /sign in/i }).click();

  await expect(page.getByLabel(/authentication code/i)).toBeVisible();
});

test("stale auth cookies do not block the staff login page", async ({ context, page }) => {
  await context.addCookies([
    { name: "auth_token", value: "expired-token", domain: "127.0.0.1", path: "/" },
    { name: "user_role", value: "admin", domain: "127.0.0.1", path: "/" },
  ]);

  await page.goto("/staff/login");

  await expect(page.getByRole("heading", { name: /sign in to manage sog/i })).toBeVisible();
});

test("successful booking resets the address and preferred time fields", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-05T00:00:00Z") });
  await page.route("https://maps.googleapis.com/**", (route) => route.abort());
  await page.route("**/api/v1/appointments/availability?**", (route) => {
    const date = new URL(route.request().url()).searchParams.get("date");
    return route.fulfill({ json: {
      date,
      duration_minutes: 60,
      slots: [{ start_time: "13:00", end_time: "14:00", available_workers: 2 }],
      next_available: { start_time: "13:00", end_time: "14:00", available_workers: 2 },
    } });
  });
  await page.route("**/api/v1/appointments", (route) => route.fulfill({
    status: 201,
    json: { message: "Appointment successfully created.", data: { id: 1 } },
  }));

  await page.goto("/");
  const form = page.locator("#booking form");
  await form.locator("#first_name").fill("Mara");
  await form.locator("#last_name").fill("Santos");
  await form.locator("#phone_number").fill("9123456789");
  await form.locator("#email").fill("mara@example.com");
  await form.getByPlaceholder("Enter your address...").fill("Prinza Street, General Trias, Cavite");
  await form.locator("#preferred_time").click();
  await page.getByRole("option", { name: "1:00 PM – 2:00 PM", exact: true }).click();
  await form.locator("#consent").click();
  await form.locator("#privacy-acknowledgement").click();
  await form.getByRole("button", { name: "Book Free Inspection", exact: true }).click();
  await page.getByRole("button", { name: "Confirm Booking", exact: true }).click();

  await expect(page.getByText("Appointment booked successfully. We will contact you soon.")).toBeVisible();
  await expect(form.getByPlaceholder("Enter your address...")).toHaveValue("");
  await expect(form.locator("#preferred_time")).toHaveText("Select time");
  await expect(form.locator("#first_name")).toHaveValue("");
  await expect(form.locator("#email")).toHaveValue("");
  await expect(form.locator("#consent")).not.toBeChecked();
  await expect(form.locator("#privacy-acknowledgement")).not.toBeChecked();
});

test("fully booked dates are disabled and the next available date is selected", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-05T02:00:00Z") });
  await page.route("https://maps.googleapis.com/**", (route) => route.abort());
  await page.route("**/api/v1/appointments/availability?**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const slot = { start_time: "08:00", end_time: "09:00", available_workers: 2 };
    if (params.has("month")) {
      return route.fulfill({ json: { month: params.get("month"), duration_minutes: 60, disabled_dates: ["2026-12-05"] } });
    }
    const date = params.get("date");
    return route.fulfill({ json: {
      date,
      duration_minutes: 60,
      slots: date === "2026-12-05" ? [] : [slot],
      next_available: date === "2026-12-05" ? null : slot,
      next_available_date: date === "2026-12-05" ? { date: "2026-12-06", ...slot } : null,
    } });
  });

  await page.goto("/");
  const form = page.locator("#booking form");
  await expect(form.locator("#preferred_date")).toHaveText("December 6th, 2026");
  await form.locator("#preferred_date").click();
  await expect(page.getByRole("button", { name: /Today, Saturday, December 5th, 2026/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Sunday, December 6th, 2026/ })).toBeEnabled();
  await expect(page.getByText("No available times on this date. Please choose another date.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Next available date:/ })).toHaveCount(0);
});
