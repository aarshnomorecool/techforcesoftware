import { chromium } from "playwright-core";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const pw = randomUUID();
Object.assign(process.env, { CRM_TEST_DEMO: "1", ADMIN_PASSWORD: pw });
await import("./server.ts");
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  const failures = [];
  page.on("pageerror", (e) => failures.push(e.message));
  const url = "http://127.0.0.1:3397";
  await page.request.post(url + "/api", {
    data: { action: "login", values: { Username: "owner", Password: pw } },
  });
  await page.goto(url);
  await page.locator("nav").waitFor();
  const check = async (name, pic = false, follow = true) => {
    await page.evaluate(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(() => ok())),
        ),
    );
    const r = await page.locator("dialog").evaluate((el) => {
      const b = el.getBoundingClientRect();
      const shown = [
        ...el.querySelectorAll("button,input,select,textarea,.fact"),
      ].filter((x) => x.offsetWidth);
      const over = shown.filter((x) => {
        const box = x.getBoundingClientRect();
        return (
          box.left < 0 ||
          box.right > innerWidth ||
          box.y < 0 ||
          box.bottom > innerHeight + 1
        );
      });
      return [
        Math.round(b.width),
        Math.round(b.height),
        el.scrollWidth - el.clientWidth,
        el.scrollHeight - el.clientHeight,
        over.length,
        el.querySelector(".pagebar:not([hidden]) span")?.innerText || "",
      ];
    });
    if (r[2] > 1 || r[3] > 1 || r[4] || r[1] > page.viewportSize().height)
      failures.push([name, ...r]);
    else if (pic) console.log(name, ...r);
    if (pic) await page.screenshot({ path: name + ".png" });
    if (follow && r[5]) {
      const prev = page.getByLabel("Previous page", { exact: true });
      const next = page.getByLabel("Next page", { exact: true });
      while (await prev.isEnabled()) await prev.click();
      await check(name, false, false);
      while (await next.isEnabled()) {
        await next.click();
        await check(name, false, false);
      }
    }
  };
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height });
    for (const title of [
      "Warranties",
      "Employees",
      "Leads",
      "Site visits",
      "Installations",
      "KRA & KPI",
      "Quotations",
      "Roles & permissions",
      "Company settings",
      "Expenses",
      "Inventory",
      "Complaints",
      "Payments",
      "Payroll",
      "Stock assignments",
      "Delivery challans",
    ]) {
      if (width <= 900) await page.getByLabel("Menu", { exact: true }).click();
      await page.locator("nav button[title='" + title + "']").click();
      if (title === "Payroll") await page.getByLabel("Previous month").click();
      const row =
        title === "Employees"
          ? page.locator(".summary").filter({ hasText: "Neha Sharma" })
          : title === "Warranties"
            ? page.locator(".summary").last()
            : page.locator(".summary").first();
      if (title === "Leads") {
        await page.getByText("New lead", { exact: true }).click();
        await check("New lead " + width);
        await page.keyboard.press("Escape");
      }
      await row.click();
      if (title === "Leads") {
        await page
          .locator(".leadPage")
          .getByText("Edit", { exact: true })
          .click();
      }
      await check(title + width, title === "Warranties" && width !== 844);
      if (title === "Warranties" && width === 1280) {
        await page.emulateMedia({ media: "print" });
        assert.equal(await page.locator(".printDocument").isVisible(), true);
        console.log(
          "print details",
          await page.locator(".printDocument .detail").count(),
          await page.locator(".printDocument").isVisible(),
        );
        await page.emulateMedia({ media: "screen" });
      }
      if (await page.locator(".editRecord").count()) {
        await page.locator(".editRecord").click();
        if (title === "Employees") {
          if (!(await page.getByLabel("AccessMode").isVisible()))
            await page.getByLabel("Next page").click();
          await page.getByLabel("AccessMode").selectOption("Custom");
        }
        await check(
          title + "-edit" + width,
          width === 1280 &&
            ["Employees", "Warranties", "Delivery challans"].includes(title),
        );
        await page.keyboard.press("Escape");
      }
      await page.keyboard.press("Escape");
    }
  }
  assert.deepEqual(failures, []);
  console.log("Record, edit and print checks passed.");
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exitCode = process.exitCode || 0;
  await import("node:timers/promises").then((m) => m.setTimeout(30));
  setTimeout(() => process.exit(process.exitCode), 100);
}
