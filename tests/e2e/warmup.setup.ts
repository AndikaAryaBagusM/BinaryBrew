import { readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { expect, type Page, test as setup } from "@playwright/test";

// Runs once before every project (playwright.config.ts "warmup"): `next dev`
// compiles each route on its first request, which can take longer than a
// test's wait. So every API route and page is requested here first. The
// list comes from src/app, so new routes are warmed without editing this
// file. Any answer counts (404, 401, 405, a redirect): the route compiled.
// Pages load in the browser, signed in where they need it, so their client
// code compiles too.

const APP_DIR = "src/app";
const OWNER_EMAIL = "pemilik@e2e.test"; // global-setup.ts
const STAFF_PIN = "1470"; // global-setup.ts
const PLACEHOLDER = "warmup0000000000000000"; // 22 characters, like a token
const PARALLEL = 4;

// "src/app/(owner)/owner/(app)/menu/page.tsx" → "/owner/menu"; route groups
// drop out, dynamic segments get a value (the real table QR for menus).
function urlOf(file: string): string {
  const segments = relative(APP_DIR, file)
    .split(sep)
    .slice(0, -1)
    .filter((segment) => !/^\(.*\)$/.test(segment))
    .map((segment) =>
      segment === "[qrToken]"
        ? process.env.E2E_QR_TOKEN!
        : segment.startsWith("[")
          ? PLACEHOLDER
          : segment,
    );
  return `/${segments.join("/")}`;
}

function filesNamed(name: string, dir = APP_DIR): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return filesNamed(name, path);
    return entry.name === name ? [path] : [];
  });
}

// A GET compiles the route even when it only takes POST (405). Streams are
// left as soon as their headers arrive.
async function warmRoutes(baseURL: string) {
  const urls = filesNamed("route.ts").map(urlOf);
  const queue = [...urls];
  await Promise.all(
    Array.from({ length: PARALLEL }, async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        const controller = new AbortController();
        const response = await fetch(new URL(url, baseURL), {
          redirect: "manual",
          signal: controller.signal,
        });
        controller.abort();
        expect(response.status, url).toBeLessThan(500);
      }
    }),
  );
  return urls.length;
}

// A page that redirects on the client (a signed-in user on a login page)
// can cut the load short; the route compiled anyway, so try once more.
async function visit(page: Page, url: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await page.goto(url, { waitUntil: "load" });
      expect(response?.status() ?? 0, url).toBeLessThan(500);
      return;
    } catch (error) {
      if (attempt > 1 || !String(error).includes("ERR_ABORTED")) throw error;
    }
  }
}

setup("compile every route before the tests", async ({ page, baseURL }) => {
  setup.setTimeout(300_000);
  const started = Date.now();
  const routes = await warmRoutes(baseURL!);

  const pages = filesNamed("page.tsx").map(urlOf);
  // Login pages are warmed before signing in; the rest after.
  const signedIn = (prefix: string) =>
    pages.filter((url) => url.startsWith(prefix) && url !== `${prefix}/login`);
  const owner = signedIn("/owner");
  const counter = signedIn("/counter");
  const other = pages.filter(
    (url) => !url.startsWith("/owner") && !url.startsWith("/counter"),
  );
  const headers = { origin: baseURL! };

  for (const url of other) await visit(page, url);

  // The Counter, as staff on the seeded tablet.
  await page.context().addCookies([
    {
      name: "bb_device",
      value: process.env.E2E_DEVICE_TOKEN!,
      url: baseURL!,
    },
  ]);
  await visit(page, "/counter/login");
  const { data } = await (await page.request.get("/api/auth/pin-users")).json();
  const staff = data.users.find(
    (user: { role: string }) => user.role !== "owner",
  );
  const login = await page.request.post("/api/auth/pin-login", {
    headers,
    data: { userId: staff.id, pin: STAFF_PIN },
  });
  expect(login.ok()).toBe(true);
  for (const url of counter) await visit(page, url);
  await page.request.post("/api/auth/logout", { headers });

  // The owner area, signed in.
  await visit(page, "/owner/login");
  const ownerLogin = await page.request.post("/api/auth/owner-login", {
    headers,
    data: {
      email: OWNER_EMAIL,
      password: process.env.E2E_OWNER_PASSWORD!,
    },
  });
  expect(ownerLogin.ok()).toBe(true);
  for (const url of owner) await visit(page, url);
  await page.request.post("/api/auth/logout", { headers });

  console.log(
    `warm-up: ${routes} routes and ${pages.length} pages in ${Math.round(
      (Date.now() - started) / 1000,
    )} s`,
  );
});
