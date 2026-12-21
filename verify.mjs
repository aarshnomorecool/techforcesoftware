import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const pw = randomUUID();
const { migrateAccess } = await import("./access.ts");
const legacy = ["Admin", "Superadmin"].map((Panel, i) => ({
  kind: "Team",
  Panel,
  Access: "Active",
  id: String(i),
}));
assert.ok(migrateAccess(legacy));
assert.deepEqual(
  legacy.slice(0, 2).map((x) => x.Panel),
  ["Employee", "Admin"],
);
assert.equal(migrateAccess(legacy), false);
const { cashflow } = await import("./cashflow.ts");
const totals = cashflow(
  [
    { kind: "Payroll", Salary: "5000", Total: "5100", Date: "2026-01-01" },
    ...["Paid with salary", "Pending", "Rejected", "Paid separately"].map(
      (Status) => ({
        kind: "Expenses",
        Status,
        Date: "2025-12-01",
        PaidOn: "2026-01-01",
        Category: "Fuel",
        Amount: "100",
      }),
    ),
    { kind: "Payments", Amount: "4200", Date: "2026-01-05", Mode: "UPI" },
  ],
  1,
  () => true,
  "2026-01-20",
);
assert.equal(totals.out, 520000);
assert.equal(totals.income, 420000);
Object.assign(process.env, {
  CRM_TEST_DEMO: "1",
  PORT: "3397",
  ADMIN_PASSWORD: pw,
  PG_LOCAL: "memory://",
  DATABASE_URL: "",
  HOST: "127.0.0.1",
  PUBLIC_URL: "",
});
await import("./server.ts");
const url = "http://127.0.0.1:3397";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e);
  });
  await page.goto(url);
  await page.locator("input").nth(0).fill("owner");
  await page.locator("input").nth(1).fill(pw);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("Sales pipeline").waitFor();
  const initial = await (
    await page.request.post(url + "/api", { data: { action: "load" } })
  ).json();
  const { forms } = await import("./model.ts");
  for (const kind of Object.keys(forms)) {
    const entries = initial.rows.filter((x) => x.kind === kind);
    assert.ok(entries.length, kind);
    for (const x of entries)
      for (const [key, t] of Object.entries(forms[kind])) {
        if (t.startsWith("@") && x[key])
          assert.ok(
            initial.rows.some(
              (y) => y.kind === t.slice(1).replace("?", "") && y.id === x[key],
            ),
            kind + key,
          );
      }
  }
  console.log("Mock records and links verified across all modules");
  await page.reload();
  await page.getByText("Sales pipeline").waitFor();
  await page.screenshot({ path: "dashboard.png" });
  await page.locator(".pipeline button").nth(1).click();
  assert.equal(await page.locator(".summary").count(), 3);
  await page.locator(".chips button").first().click();
  assert.equal(await page.locator(".summary").count(), 18);
  await page.mouse.move(0, 0);
  await page.getByPlaceholder("Search records").fill("Noida");
  assert.equal(await page.locator(".summary").count(), 3);
  await page.getByPlaceholder("Search records").fill("");
  await page.screenshot({ path: "leads.png" });
  await page.locator(".summary").first().click();
  assert.equal(await page.locator('a[href*="wa.me"]').count(), 0);
  await page.locator(".leadPage").getByText("Back", { exact: true }).click();
  await page.getByRole("button", { name: "Pipeline", exact: true }).click();
  assert.equal(await page.locator(".board .summary").count(), 18);
  await page.screenshot({ path: "board.png" });
  await page.locator(".board .summary").first().click();
  await page.locator(".leadPage").getByText("Back", { exact: true }).click();
  assert.equal(await page.locator(".board .summary").count(), 18);
  await page.getByRole("button", { name: "List", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= 390),
  );
  await page.locator(".mobile").click();
  await page.locator("aside button").first().click();
  await page.screenshot({ path: "mobile.png" });
  await page.setViewportSize({ width: 1280, height: 800 });
  const tab = (title) =>
    page.locator("nav button[title='" + title + "']").click();
  const analytics = page.getByTitle("Analytics", { exact: true });
  await tab("Reports");
  await page.getByRole("checkbox", { name: "Leads", exact: true }).check();
  await page.getByRole("checkbox", { name: "Stock", exact: true }).check();
  await page.getByText("Generate report").click();
  assert.equal(await page.locator("#records tbody tr").count(), 36);
  await tab("Follow-ups");
  assert.equal(
    await page.locator(".follow .summary").count(),
    initial.rows.filter((x) => x.kind === "Leads" && x.Step === "Follow-up")
      .length,
  );
  await tab("Calendar");
  assert.ok((await page.locator(".tiles button").count()) >= 28);
  await page.screenshot({ path: "calendar.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= 390),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByText("Add task or appointment").click();
  await page
    .getByLabel("Title", { exact: true })
    .fill("Inspect mounting points");
  await page.getByText("Save", { exact: true }).click();
  await page
    .locator(".dayPlan")
    .getByText(/Inspect mounting points/)
    .click();
  await page.getByText("Mark done", { exact: true }).click();
  await page
    .locator(".dayPlan")
    .getByText(/Done · Inspect mounting points/)
    .waitFor();
  await page.getByLabel("Next month").click();
  await page.getByLabel("Previous month").click();
  await tab("Warranties");
  const card = initial.rows.find((x) => x.kind === "Warranties");
  await page
    .getByPlaceholder("Phone, serial or customer")
    .fill("+91 " + card.Phone);
  assert.equal(await page.locator(".summary").count(), 1);
  await tab("Site visits");
  await page.getByText("Start report").first().click();
  assert.equal(
    await page.getByLabel("Status", { exact: true }).inputValue(),
    "Reported",
  );
  await page.keyboard.press("Escape");
  await page.locator(".wfTabs").getByText("Reports", { exact: true }).click();
  await page.getByText("Create quotation", { exact: true }).first().click();
  assert.equal(await page.locator("form .product").count(), 2);
  assert.equal(
    await page.locator("form .product").nth(1).getByLabel("Qty").inputValue(),
    "4",
  );
  await page.keyboard.press("Escape");
  await tab("Inventory");
  await page.getByText("Add item", { exact: true }).click();
  const product = initial.rows.find((x) => x.kind === "Stock");
  await page.getByLabel("Item", { exact: true }).fill(product.Item);
  assert.equal(
    await page.getByLabel("Unit", { exact: true }).inputValue(),
    product.Unit,
  );
  assert.equal(
    await page.getByLabel("Threshold", { exact: true }).inputValue(),
    product.Threshold,
  );
  await page.keyboard.press("Escape");
  if (await page.locator("dialog").count()) await page.keyboard.press("Escape");
  await analytics.click();
  await page.locator(".reports").waitFor();
  assert.equal(await page.locator(".ring").count(), 4);
  await page.screenshot({ path: "analytics.png", fullPage: true });
  await page.getByLabel("Reporting period").selectOption("12");
  assert.equal(await page.locator(".bars button").count(), 12);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= 390),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await tab("Employees");
  await page.locator(".summary").filter({ hasText: "Neha Sharma" }).click();
  await page.getByText("Edit", { exact: true }).click();
  await page.getByLabel("AccessMode").selectOption("Custom");
  await page.getByRole("checkbox", { name: "Inventory", exact: true }).check();
  await page.getByRole("checkbox", { name: /Analytics/ }).check();
  await page.getByText("Save", { exact: true }).click();
  await page.locator("form").waitFor({ state: "hidden" });
  await page.locator(".summary").filter({ hasText: "Riya Dubey" }).click();
  await page.getByText("View as employee").click();
  await page.getByText(/No features assigned/).waitFor();
  assert.equal(await page.locator("nav button").count(), 1);
  const blocked = await page.request.post(url + "/api", {
    data: { action: "impersonate", id: initial.user },
  });
  assert.equal(blocked.ok(), false);
  await page.getByText("Return to Admin").click();
  await page.getByText("Sales pipeline").waitFor();
  await tab("Inventory");
  assert.equal(await page.locator(".summary").count(), 18);
  await page.screenshot({ path: "inventory.png" });
  await page.getByPlaceholder("Search records").fill("Out of stock");
  assert.equal(await page.locator(".summary").count(), 1);
  await page.getByPlaceholder("Search records").fill("Copper pipe · 1/4");
  await page.locator(".summary").click();
  await page.getByText("Create challan").click();
  await page.setViewportSize({ width: 1550, height: 1650 });
  const transport = {
    Driver: "Amit",
    "Vehicle number": "UP 77",
    "Vehicle model": "Ace",
  };
  async function vehicle() {
    for (const [key, val] of Object.entries(transport))
      await page.getByLabel(key, { exact: true }).fill(val);
  }
  await page.getByLabel("Lead", { exact: true }).selectOption({ index: 1 });
  assert.ok(await page.getByLabel("Quotation", { exact: true }).inputValue());
  assert.equal(await page.getByText("Include unpaid customers").count(), 0);
  while (await page.getByLabel("Remove item").count())
    await page.getByLabel("Remove item").first().click();
  await page.locator("form").getByText("Add item", { exact: true }).click();
  await page
    .getByLabel("Item", { exact: true })
    .selectOption(
      initial.rows.find((x) => x.Item === "Copper pipe · 1/4 inch").id,
    );
  await vehicle();
  await page.getByLabel("Quantity").fill("49");
  assert.equal(
    await page
      .getByLabel("Quantity")
      .evaluate((el) => el.validity.rangeOverflow),
    true,
  );
  await page.getByLabel("Quantity").fill("3");
  await page.getByText("Save", { exact: true }).click();
  await page.locator("form").waitFor({ state: "hidden" });
  assert.match(await page.locator(".summary").innerText(), /45 m/);
  await tab("Quotations");
  await page.locator(".summary").filter({ hasText: "Unpaid" }).first().click();
  assert.equal(await page.getByText("Create challan").count(), 0);
  await page.keyboard.press("Escape");
  await page
    .locator(".summary")
    .filter({ hasText: "Zoya Siddiqui" })
    .first()
    .click();
  await page.getByText("Create challan").click();
  assert.equal(await page.locator(".product").count(), 2);
  assert.equal(
    await page.getByLabel("Quantity", { exact: true }).nth(1).inputValue(),
    "4",
  );
  await page.getByLabel("Quantity", { exact: true }).nth(1).fill("2");
  await page.setViewportSize({ width: 1150, height: 1500 });
  await page.screenshot({ path: "challan.png", fullPage: true });
  await vehicle();
  await page.getByText("Save", { exact: true }).click();
  await page.locator("form").waitFor({ state: "hidden" });
  await tab("Delivery challans");
  await page.locator(".summary").first().click();
  assert.equal(await page.locator(".deliveryTable tbody tr").count(), 2);
  await page.getByText("Edit", { exact: true }).click();
  await page.getByLabel("Quantity", { exact: true }).nth(1).fill("3");
  await page.getByText("Add item", { exact: true }).click();
  await page
    .getByLabel("Item", { exact: true })
    .nth(2)
    .selectOption(
      initial.rows.find(
        (x) => x.kind === "Stock" && x.Item === "Pressure gauge",
      ).id,
    );
  await page.getByLabel("Quantity", { exact: true }).nth(2).fill("2");
  await page.getByText("Save", { exact: true }).click();
  await page.locator("form").waitFor({ state: "hidden" });
  await tab("Inventory");
  assert.match(
    await page
      .locator(".summary")
      .filter({ hasText: "Power cable" })
      .innerText(),
    /257 m/,
  );
  assert.match(
    await page
      .locator(".summary")
      .filter({ hasText: "Pressure gauge" })
      .innerText(),
    /5 units/,
  );
  await tab("Payments");
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.screenshot({ path: "payments.png" });
  await page
    .getByPlaceholder("Customer, receipt, collector…")
    .fill(initial.rows.find((r) => r.ReceiptNo).ReceiptNo);
  assert.equal(await page.locator(".receiptBook tbody tr").count(), 1);
  await page.getByText("Collect payment", { exact: true }).click();
  assert.equal(
    await page.getByLabel("Quote", { exact: true }).locator("option").count(),
    6,
  );
  await page.locator("form .line button").first().click();
  await tab("Dashboard");
  await page.getByText("New lead", { exact: true }).click();
  await page.locator("form input").nth(0).fill("Test client");
  await page.locator("form input").nth(1).fill("9876543210");
  await page.locator("form input").nth(2).fill("Delhi");
  await page.getByText("Save", { exact: true }).click();
  await page.locator(".leadPage h1").getByText("Test client").waitFor();
  await page.screenshot({ path: "workspace.png" });
  await page.getByText("Log follow-up", { exact: true }).click();
  await page.getByLabel("Remark", { exact: true }).fill("Call after lunch");
  await page.getByText("Save", { exact: true }).click();
  await page.getByText("Add visit", { exact: true }).waitFor();
  assert.equal(
    await page.getByText("Log follow-up", { exact: true }).count(),
    0,
  );
  await page
    .locator(".caseTabs")
    .getByText("Follow-ups", { exact: true })
    .click();
  await page.locator(".logEntry").getByText("Call after lunch").waitFor();
  await page.getByText("Add visit", { exact: true }).click();
  await page.getByLabel("Engineer", { exact: true }).selectOption({ index: 1 });
  await page.getByLabel("Scheduled", { exact: true }).fill("2026-12-02T10:00");
  await page.getByText("Save", { exact: true }).click();
  await page.getByText("Start report", { exact: true }).click();
  await page.context().grantPermissions(["geolocation"]);
  await page.context().setGeolocation({ latitude: 26.84, longitude: 80.94 });
  const report = async (met) => {
    await page.locator("#field-Met").selectOption(met);
    await page.getByText("Capture GPS", { exact: true }).click();
    await page.locator(".geo").waitFor();
    await page
      .getByLabel("Photo", { exact: true })
      .setInputFiles("dashboard.png");
    await page.locator("form img").waitFor();
  };
  await report("No");
  assert.equal(
    await page.getByText("Add materials", { exact: true }).count(),
    0,
  );
  await page.getByText("Save", { exact: true }).click();
  await page.getByText("Reschedule visit", { exact: true }).waitFor();
  assert.equal(
    await page.getByText("Create quotation", { exact: true }).count(),
    0,
  );
  await page.getByText("Reschedule visit", { exact: true }).click();
  await page.getByLabel("Scheduled", { exact: true }).fill("2026-12-03T11:00");
  await page.getByText("Save", { exact: true }).click();
  await page.getByText("Start report", { exact: true }).click();
  await report("Yes");
  await page.getByText("Add materials", { exact: true }).click();
  await page.getByPlaceholder("Description").fill("Custom fitting");
  await page.getByText("Save", { exact: true }).click();
  await page.getByText("Create quotation", { exact: true }).click();
  await page.getByLabel("Tax", { exact: true }).selectOption("18");
  await page.locator("form input[type=number]").nth(1).fill("100");
  await page.getByText("Save", { exact: true }).click();
  await page.locator("form").waitFor({ state: "hidden" });
  await page.locator(".caseTabs").getByText("Overview").click();
  await page.screenshot({ path: "workspace.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "lead-phone.png" });
  assert.ok(
    await page.evaluate(() => document.documentElement.scrollWidth <= 390),
  );
  await page.setViewportSize({ width: 1400, height: 900 });
  page.once("dialog", (d) => d.accept());
  await page.locator(".milestones").getByText("Completed").click();
  await page.getByLabel("Quote", { exact: true }).waitFor();
  assert.equal(
    await page.getByLabel("Amount", { exact: true }).inputValue(),
    "118.00",
  );
  await page.keyboard.press("Escape");
  console.log(
    "Browser login, lead, missed visit, successful report, quotation and payment redirect OK",
  );
  let cookie = "",
    rev;
  async function call(action, kind, values = {}, fail = false) {
    const r = await fetch(url + "/api", {
      method: "POST",
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ action, kind, values, id: values.id, rev }),
    });
    const body = await r.json();
    assert.equal(r.ok, !fail, JSON.stringify(body.error || action));
    if (action === "login") cookie = r.headers.get("set-cookie").split(";")[0];
    if (body.rev !== undefined) rev = body.rev;
    return body.rows;
  }
  const login = (Username) => call("login", null, { Username, Password: pw });
  const owner = await login("owner");
  assert.deepEqual(errors, []);
  const adminCookie = cookie;
  await save("Departments", { Name: "Forbidden" }, true);
  const q0 = owner.find((r) => r.kind === "Quotes");
  const shared = await fetch(url + "/quotation/view", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token: q0.ShareToken }),
  });
  assert.ok(shared.ok);
  const copied = await shared.json();
  assert.equal(copied.total, 118);
  assert.ok(!copied.ShareToken && !copied.Lead && copied.items[0].length <= 4);
  assert.ok((await call("load")).find((r) => r.id === q0.id).Seen);

  const Lead = owner.find((x) => x.kind === "Leads").id,
    Quote = owner.find((x) => x.kind === "Quotes").id;
  async function save(kind, values, fail = false) {
    await call("save", kind, values, fail);
    return (await call("load")).find((x) => x.kind === kind);
  }
  const Date = "2026-12-01",
    Mode = "UPI",
    Phone = "9876543210";
  await call("punch", "Team", { Event: "In" });
  await call("load");
  await call("punch", "Team", { Event: "In" }, true);
  await call("punch", "Team", { Event: "Out" });
  await call("load");
  const imported = {
    Phone: "9988776655",
    Customer: "Spreadsheet client",
    City: "Mumbai",
    Equipment: "Heat pump",
  };
  await call(
    "import",
    "Leads",
    { Batch: JSON.stringify([imported, imported]) },
    true,
  );
  assert.ok(
    !(await call("load")).some((x) => x.Customer === imported.Customer),
  );
  await call("import", "Leads", { Batch: JSON.stringify([imported]) });
  assert.ok(
    (await call("load")).some(
      (x) => x.Customer === imported.Customer && x.Code,
    ),
  );
  await save("Leads", { ...imported, Stage: "Lead" }, true);
  const draft = await save("Quotes", {
    Lead,
    Items: '[["","1",""]]',
    Tax: "5",
    Date,
    State: "Draft",
  });
  assert.ok(!draft.ShareToken);
  await save("Payments", { Quote: draft.id, Amount: "1", Date, Mode }, true);
  await save(
    "Challans",
    {
      ...transport,
      Lead,
      Quotation: draft.id,
      Date,
      Recipient: "Client",
      Lines: "[]",
    },
    true,
  );
  const complete = await save("Quotes", {
    ...draft,
    Items: '[["Test","2","100"]]',
    State: "Completed",
  });
  assert.ok(complete.ShareToken);
  assert.equal(complete.id, draft.id);
  const dispatchItem = await save("Stock", {
    Item: "Test",
    Unit: "pcs",
    Quantity: "5",
    Threshold: "1",
  });
  const dispatchQuote = {
    ...transport,
    Lead,
    Quotation: complete.id,
    Date,
    Recipient: "Buyer",
    Exception: "",
    Lines: JSON.stringify([
      { Item: dispatchItem.id, Quantity: "1", Index: "0" },
    ]),
  };
  await save("Challans", dispatchQuote, true);
  await save("Payments", { Quote: complete.id, Amount: "10", Date, Mode });
  assert.equal(
    (await call("load")).find((x) => x.id === Lead).Stage,
    "Payment",
  );
  await save("Challans", { ...dispatchQuote, Exception: "bypass" }, true);
  await save("Payments", { Quote: complete.id, Amount: "137", Date, Mode });
  const settings = owner.find((x) => x.kind === "Company");
  await save("Company", { ...settings, "Dispatch minimum (%)": "80" });
  await save("Challans", dispatchQuote, true);
  await save("Company", { ...settings, "Dispatch minimum (%)": "70" });
  const partial = await save("Challans", {
    ...dispatchQuote,
    "E-way bill": "Test EWB",
    Photo: owner.find((x) => x.kind === "Visits" && x.Photo).Photo,
  });
  assert.ok(partial.Photo && partial["E-way bill"] === "Test EWB");
  assert.equal(partial.PaymentAtIssue, "Partial");
  await save("Payments", { Quote: complete.id, Amount: "63", Date, Mode });
  const edited = await save("Challans", { ...partial, Driver: "Alternate" });
  assert.equal(edited.PaymentAtIssue, "Paid");
  assert.equal(JSON.parse(edited.History)[0].Driver, transport.Driver);
  assert.equal(
    (await call("load")).find((x) => x.id === dispatchItem.id).Quantity,
    "4",
  );
  await save("Quotes", draft, true);
  await call("follow", "Leads", { id: Lead }, true);
  const fresh = (await call("load")).find(
    (x) => x.Customer === imported.Customer,
  );
  await call("follow", "Leads", { id: fresh.id, Followup: "2099-05-01" });
  assert.equal((await call("load")).find((x) => x.id === fresh.id).DoneOn, "");
  await call("follow", "Leads", { id: fresh.id });
  assert.equal(
    (await call("load")).find((x) => x.id === fresh.id).Step,
    "Visit",
  );
  await save(
    "Quotes",
    { Lead: fresh.id, Items: '[["Bypass","1","20"]]', Tax: "18", Date },
    true,
  );
  assert.equal(
    (
      await save("Expenses", {
        Lead,
        Date,
        Mode,
        Amount: "50",
        Category: "Food",
        Description: "Owner",
      })
    ).Status,
    "Separate",
  );
  await save("Payments", { Quote, Date, Mode, Amount: "50" });
  await save("Payments", { Quote, Date, Mode, Amount: "70" }, true);
  await save("Payments", { Quote, Date, Mode, Amount: "68" });
  assert.equal(
    (await call("load")).find((x) => x.id === Lead).Stage,
    "Dispatch",
  );
  const Item = (
    await save("Stock", {
      Item: "Pipe",
      Unit: "m",
      Quantity: "5",
      Threshold: "3",
    })
  ).id;
  await save(
    "Challans",
    {
      ...transport,
      Lead,
      Quotation: complete.id,
      Item,
      Quantity: "6",
      Recipient: "A",
      Date,
    },
    true,
  );
  await save(
    "Challans",
    {
      ...transport,
      Exception: "",
      Lead,
      Item,
      Quantity: "3",
      Recipient: "A",
      Date,
    },
    true,
  );
  await save("Challans", {
    ...transport,
    Lead,
    Quotation: complete.id,
    Item,
    Quantity: "3",
    Recipient: "A",
    Date,
  });
  assert.equal((await call("load")).find((x) => x.id === Item).Quantity, "2");
  const receipt = await save("Stock", {
    Item: " PIPE ",
    Quantity: "1",
    Unit: "m",
    Threshold: "3",
    Vendor: "Test",
  });
  assert.equal(receipt.id, Item);
  assert.equal(receipt.Quantity, "3");
  assert.equal(JSON.parse(receipt.Receipts).length, 2);
  await save("Stock", { ...receipt, Quantity: "2" });
  await save(
    "Stock",
    { Item: "Pipe", Quantity: "1", Unit: "kg", Threshold: "3" },
    true,
  );
  const profile = {
    Phone,
    Password: pw,
    Salary: "5000",
    Joined: Date,
    Access: "Active",
  };
  assert.equal(owner.filter((x) => x.Panel === "Admin").length, 1);
  assert.ok(
    owner.every((x) => !x.Panel || ["Admin", "Employee"].includes(x.Panel)),
  );
  await save(
    "Team",
    {
      ...profile,
      Username: "manager",
      Name: "Manager",
      Panel: "Admin",
    },
    true,
  );
  const Employee = (
    await save("Team", {
      ...profile,
      Username: "tech",
      Name: "Tech",
      Panel: "Employee",
    })
  ).id;
  const assigned = await save("Assignments", {
    Item,
    Employee,
    Lead,
    Quantity: "2",
    Date,
  });
  const count = async () =>
    (await call("load")).find((x) => x.id === Item).Quantity;
  assert.equal(await count(), "0");
  const issued = {
    ...transport,
    Quotation: complete.id,
    Lead,
    Recipient: "Test",
    Date,
    Lines: JSON.stringify([{ Item, Quantity: "1", Assignment: assigned.id }]),
  };
  const dispatched = await save("Challans", issued);
  assert.equal(await count(), "0");
  await save(
    "Challans",
    {
      ...issued,
      id: dispatched.id,
      Lines: JSON.stringify([{ Item, Quantity: "3", Assignment: assigned.id }]),
    },
    true,
  );
  assert.equal(
    (await call("load")).find((x) => x.id === assigned.id).Remaining,
    "1",
  );
  await call("return", "Assignments", { id: assigned.id });
  assert.equal(await count(), "1");
  await call("return", "Assignments", { id: assigned.id }, true);
  await login("tech");
  await call("impersonate", "Team", { id: Employee }, true);
  await call(
    "save",
    "Payroll",
    { Employee, Date, Salary: "5000", Month: "2026-12", Mode },
    true,
  );
  await save("Stock", {}, true);
  const e = await save("Expenses", {
    Lead,
    Date,
    Mode,
    Amount: "100",
    Category: "Fuel",
    Description: "Visit",
  });
  const review = { id: e.id, Status: "With salary", Payout: Mode };
  await call("review", "Expenses", review, true);
  const hr = await login("hr");
  assert.ok(hr.some((x) => x.id === Employee && x.Salary === "5000"));
  await call(
    "save",
    "Team",
    { ...profile, Username: "forbidden", Name: "Test", Panel: "Employee" },
    true,
  );
  await call(
    "save",
    "Roles",
    { Name: "Escalate", Permissions: "Payroll" },
    true,
  );
  await call(
    "save",
    "Payroll",
    { Employee, Date, Salary: "6000", Month: "2026-12", Mode },
    true,
  );
  await call("review", "Expenses", { ...review, Status: "Rejected" });
  await call("load");
  await call("review", "Expenses", review);
  await call("load");
  await save("Advances", {
    Employee,
    Date,
    Mode,
    Month: "2026-12",
    Amount: "300",
  });
  await save("PaySettings", {
    ...hr.find((x) => x.kind === "PaySettings"),
    Basis: "30 days",
    Rate: "50",
  });
  assert.equal(
    (
      await save("Payroll", {
        Employee,
        Date,
        Salary: "5000",
        Month: "2026-12",
        Days: "27",
        OT: "2",
        Deductions: "50",
        Incentives: "200",
        Mode,
      })
    ).Total,
    "4550",
  );
  await save(
    "Installations",
    {
      Lead,
      Engineer: Employee,
      Scheduled: Date,
      Location: "Site",
      Materials: "Pipe",
      Details: "Test",
      Requirements: "Test",
      Cost: "10",
      GPS: "1,2",
      Status: "Installed",
    },
    true,
  );
  cookie = "";
  await call("public", "Complaints", {
    Equipment: "Air conditioner",
    Customer: "Test",
    Phone,
    City: "Delhi",
    Description: "Cooling",
  });
  cookie = adminCookie;
  assert.equal(
    (await call("load")).find((x) => x.kind === "Complaints").Status,
    "Open",
  );
  const dispatchedLead = (await call("load")).find((x) => x.id === Lead);
  assert.equal(dispatchedLead.Step, "Installation");
  const defaults = JSON.parse(dispatchedLead.JobDefaults);
  assert.match(defaults.Materials, /Pipe/);
  assert.match(defaults.Location, /Delhi/);
  const job = {
    ...defaults,
    Lead,
    Cost: "10",
    Scheduled: Date + "T10:00",
    Status: "Installed",
    GPS: "26.84, 80.94 · test · Site address",
  };
  await save("Installations", job, true);
  await save("Installations", { ...job, Fitting: partial.Photo });
  assert.equal(
    (await call("load")).find((x) => x.id === Lead).Step,
    "Completed",
  );
  const switchRole = async (username) => {
    await page.request.post(url + "/api", { data: { action: "logout" } });
    const response = await page.request.post(url + "/api", {
      data: { action: "login", values: { Username: username, Password: pw } },
    });
    assert.ok(response.ok());
    await page.reload();
    await page.locator("article h1").waitFor();
    return response.json();
  };
  const warehouse = await switchRole("adil");
  assert.ok(warehouse.rows.some((x) => x.kind === "Installations"));
  assert.ok(
    warehouse.refs
      .filter((x) => x.kind === "Quotes")
      .every((q) => !q.Total && JSON.parse(q.Items).every((i) => i[2] === "")),
  );
  assert.ok(!warehouse.rows.some((x) => x.kind === "Leads"));
  await tab("Delivery challans");
  await page.getByText("Add challan", { exact: true }).click();
  assert.ok(
    (await page.getByLabel("Lead", { exact: true }).locator("option").count()) >
      1,
  );
  assert.equal(
    await page
      .getByLabel("Item", { exact: true })
      .locator("option")
      .filter({ hasText: "Voltage stabilizer" })
      .count(),
    0,
  );
  const accounts = await switchRole("riya");
  assert.ok(
    accounts.rows.every((x) => x.kind === "Roles" || x.id === accounts.user),
  );
  assert.equal(accounts.refs.length, 0);
  assert.equal(await page.locator("nav button").count(), 1);
  const accountant = owner.find((x) => x.Username === "riya");
  await save("Team", {
    ...accountant,
    AccessMode: "Custom",
    Permissions: "Payments",
  });
  await page.reload();
  await tab("Payments");
  const scope = await (
    await page.request.post(url + "/api", { data: { action: "load" } })
  ).json();
  assert.ok(!scope.rows.some((r) => r.kind === "Quotes"));
  const unpaid = scope.refs.find(
    (q) => q.kind === "Quotes" && q.PaymentState === "Unpaid",
  );
  assert.ok(!unpaid.Items && unpaid.Total);
  await page.getByText("Collect payment", { exact: true }).click();
  await page.getByLabel("Quote", { exact: true }).selectOption(unpaid.id);
  await page.getByLabel("Amount", { exact: true }).fill("1");
  await page.getByText("Save", { exact: true }).click();
  await page
    .locator(".receiptBook tbody tr")
    .filter({ hasText: accountant.Name })
    .first()
    .waitFor();
  await page
    .locator(".receiptBook tbody tr")
    .filter({ hasText: accountant.Name })
    .first()
    .locator(".summary")
    .click();
  await page
    .getByText(/Collected by Riya/)
    .first()
    .waitFor();
  await page.keyboard.press("Escape");
  const sales = await switchRole("manoj");
  for (const k of ["Leads", "Visits", "Quotes", "Installations"])
    assert.ok(sales.rows.some((x) => x.kind === k));
  assert.ok(!sales.rows.some((x) => x.kind === "Payments"));
  await tab("Quotations");
  assert.ok(
    (await page
      .locator(".summary .badge")
      .getByText("Paid", { exact: true })
      .count()) > 0,
  );
  const worker = await switchRole("employee");
  assert.ok(!worker.rows.some((x) => x.kind === "Quotes"));
  assert.equal(await page.locator('nav button[title="Quotations"]').count(), 0);
  await page.getByText("My assigned stock").waitFor();
  assert.ok(worker.rows.some((x) => x.kind === "Stock"));
  assert.ok(
    !worker.rows.some(
      (x) => x.kind === "Team" && x.id !== worker.user && x.Salary,
    ),
  );
  await analytics.click();
  assert.equal(await page.locator(".flow").count(), 0);
  assert.equal(await page.locator(".ring").count(), 2);
  assert.ok(
    worker.rows
      .filter((x) => x.kind === "Expenses")
      .every((e) => e.by === worker.user),
  );
  await tab("Expenses");
  assert.equal(await page.locator(".summary").count(), 2);
  const hrState = await switchRole("hr");
  assert.ok(hrState.rows.some((x) => x.kind === "Complaints"));
  assert.equal(await analytics.count(), 0);
  await tab("Payroll");
  await page.getByText("Add salary payment", { exact: true }).click();
  await page.getByLabel("Employee", { exact: true }).selectOption({ index: 1 });
  assert.ok(
    await page
      .getByLabel("Salary", { exact: true })
      .evaluate((e) => e.readOnly),
  );
  await page.getByText("Save", { exact: true }).click();
  await page.locator("form").waitFor({ state: "hidden" });
  await tab("Expenses");
  await page.locator(".summary").filter({ hasText: "Pending" }).first().click();
  await page.getByText("Review", { exact: true }).click();
  await page.getByLabel("Status", { exact: true }).selectOption("Separate");
  await page.getByText("Save", { exact: true }).click();
  await page.locator("form").waitFor({ state: "hidden" });
  await page
    .locator(".summary")
    .filter({ hasText: "Separate" })
    .first()
    .click();
  await page.getByText("Mark paid", { exact: true }).click();
  await page.locator(".paper").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
  console.log(
    "Warehouse dispatch, sales, personal overrides, scoped analytics, HR payroll and expense review passed",
  );
  console.log(
    "Payments, stock, permissions, payroll, fitting requirement and public intake OK",
  );
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit(process.exitCode || 0);
}
