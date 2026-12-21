import {
  flow,
  minimum,
  sopKey,
  eligible,
  received,
  jobDefaults,
  localTime,
  callbacks,
} from "./flow";
import {
  digits,
  pay,
  productKey,
  paymentState,
  metricModules,
} from "./business";
import express from "express";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import QR from "qrcode";
import { demoRecords } from "./demo";
import { migrateAccess } from "./access";
import { lines, reconcile, rounded } from "./delivery";
import {
  permissions,
  forms,
  allowed,
  optional,
  payable,
  mode,
  stages,
  day,
  modules,
  type Row,
} from "./model";
const sandbox =
  process.argv.includes("--demo") || process.env.CRM_TEST_DEMO === "1";
const env = sandbox
    ? {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: process.argv.includes("--demo") ? "3001" : "3397",
        PUBLIC_URL: "",
        DATABASE_URL: "",
        PG_LOCAL: "memory://",
        ADMIN_PASSWORD: process.argv.includes("--demo")
          ? "NewEraDemo!"
          : process.env.ADMIN_PASSWORD,
        WA_TOKEN: "",
      }
    : process.env,
  port = Number(env.PORT || 3000),
  base = env.PUBLIC_URL || "http://localhost:" + port;
const db = env.DATABASE_URL
  ? new Pool({ connectionString: env.DATABASE_URL })
  : new PGlite(env.PG_LOCAL || "./data");
async function query(sql: string, args: any[] = []) {
  return (
    await (db instanceof Pool ? db.query(sql, args) : db.query(sql, args))
  ).rows as any[];
}
await query(
  "CREATE TABLE IF NOT EXISTS workspace (id int primary key, rev int, records jsonb)",
);
const hash = (p: string, s = randomUUID() as string) =>
  s + ":" + scryptSync(p, s, 64).toString("hex");
if (!(await query("SELECT id FROM workspace")).length) {
  const password = env.ADMIN_PASSWORD || randomUUID();
  if (!env.ADMIN_PASSWORD) console.log("First login: owner / " + password);
  const initial: Row[] = [
    {
      id: randomUUID(),
      kind: "Team",
      Name: "Owner",
      Username: "owner",
      Panel: "Admin",
      Access: "Active",
      Hash: hash(password),
      Salary: "0",
    },
    {
      id: randomUUID(),
      kind: "Company",
      Name: "NewEra Solutions",
      Heading: "Quotation",
      Accent: "#1765da",
      "Warranty alert days": "30",
    },
  ];
  if (sandbox)
    initial.push(
      ...(await demoRecords(initial[0], initial[1], () => hash(password))),
    );
  migrateAccess(initial);
  await query("INSERT INTO workspace VALUES(1,0,$1)", [
    JSON.stringify(initial),
  ]);
}
const [workspace] = await query("SELECT * FROM workspace WHERE id=1");
const initialRows: Row[] = workspace.records;
const before = JSON.stringify(initialRows);
let serial = Math.max(
  1000,
  ...initialRows
    .filter((r) => r.Code?.startsWith("LD-"))
    .map((r) => +r.Code.slice(3) || 0),
);
for (const r of initialRows)
  if (r.kind === "Leads") r.Code ||= "LD-" + ++serial;
const receiptNo = (n: number) => "RC-" + String(n).padStart(6, "0");
let receiptCount = 0;
for (const r of [...initialRows].reverse()) {
  if (r.kind === "Payments") {
    receiptCount++;
    r.ReceiptNo ||= receiptNo(receiptCount);
  }
  if (r.kind === "Company") r[sopKey] ||= "70";
  if (
    r.kind === "Visits" &&
    r.Met === "Yes" &&
    !r.Products &&
    (r["Bill of materials"] || r.Materials)
  )
    r.Products = JSON.stringify([
      [r["Bill of materials"] || r.Materials, "1", "0"],
    ]);
}
migrateAccess(initialRows);
if (!initialRows.some((r) => r.kind === "Departments"))
  for (const Name of [
    "Field service",
    "Sales",
    "Accounts",
    "Warehouse",
    "Human resources",
  ])
    initialRows.push({ kind: "Departments", id: randomUUID(), Name });
if (!initialRows.some((r) => r.kind === "PaySettings"))
  initialRows.push({
    kind: "PaySettings",
    id: randomUUID(),
    Basis: "Calendar days",
    Rate: "0",
  });
for (const r of initialRows)
  if (r.kind === "Quotes" && r.State !== "Draft") {
    r.ShareToken ??= randomUUID();
    r.State = "Completed";
    r.Decision ??= "Undecided";
  }
if (before !== JSON.stringify(initialRows)) {
  const migrated = await query(
    "UPDATE workspace SET records=$1,rev=rev+1 WHERE id=1 AND rev=$2 RETURNING rev",
    [JSON.stringify(workspace.records), workspace.rev],
  );
  if (!migrated.length)
    throw Error(
      "Workspace changed during access migration. Restart the server.",
    );
}
const sessions = new Map<string, { id: string; until: number; as?: string }>();
await query(
  "CREATE TABLE IF NOT EXISTS impersonation_events (at_time timestamptz default now(), owner_id text, employee_id text, event text)",
);
const app = express();
const cookieName = sandbox ? "ne_demo" : "ne";
app.get("/workspace-info", (req, res) => {
  if (
    sandbox &&
    /^http:\/\/(localhost|127\.0\.0\.1):3000$/.test(req.headers.origin || "")
  )
    res.set("Access-Control-Allow-Origin", req.headers.origin!);
  res.json({ demo: sandbox });
});
app.use(express.static("dist"));
await query(
  "CREATE TABLE IF NOT EXISTS quote_views (token text primary key, seen timestamptz default now())",
);
app.get("/quotation", (_, res) => res.sendFile("index.html", { root: "dist" }));
app.post(
  "/quotation/view",
  express.json({ limit: "1kb" }),
  async (req, res) => {
    const token = req.body?.token;
    if (typeof token !== "string" || token.length !== 36)
      return res.sendStatus(404);
    const records: Row[] = (
      await query("SELECT records FROM workspace WHERE id=1")
    )[0].records;
    const q = records.find(
      (x) =>
        x.kind === "Quotes" &&
        x.ShareToken === token &&
        x.State === "Completed",
    );
    if (!q) return res.sendStatus(404);
    const c = records.find((x) => x.kind === "Company")!;
    await query(
      "INSERT INTO quote_views(token) VALUES($1) ON CONFLICT DO NOTHING",
      [token],
    );
    res.set("Cache-Control", "no-store").json({
      company: c.Name,
      address: c.Address,
      logo: c.Logo,
      signature: c.Signature,
      bank: c["Bank QR"],
      phone: c.Phone,
      customer: records.find((x) => x.id === q.Lead)?.Customer,
      id: q.id.slice(0, 6),
      date: q.Date,
      items: JSON.parse(q.Items).map((i: string[]) => i.slice(0, 4)),
      tax: q.Tax,
      total: payable(q),
      terms: q.Terms,
      warranty: q.Warranty,
      footer: c.Footer,
    });
  },
);
app.get("/complaint", (_, res) => res.sendFile("index.html", { root: "dist" }));
app.get("/qr", async (_, res) => {
  res.type("png").send(await QR.toBuffer(base + "/complaint"));
});
const limits = new Map<string, number>();
setInterval(() => {
  limits.clear();
  for (const [key, v] of sessions)
    if (v.until < Date.now()) sessions.delete(key);
}, 60000).unref();
app.post("/api", express.json({ limit: "15mb" }), async (req, res) => {
  try {
    const { action, kind, id, values = {}, rev } = req.body;
    const check = (ok: any, msg = "Access denied") => {
      if (!ok) throw new Error(msg);
    };
    const token =
      req.headers.cookie?.match(
        new RegExp("(?:^|; *)" + cookieName + "=([a-f0-9-]+)"),
      )?.[1] || "";
    if (action === "logout") {
      sessions.delete(token);
      res.clearCookie(cookieName).json({});
      return;
    }
    const session = sessions.get(token);
    if (action === "login" || action === "public") {
      const ip = req.ip || "";
      limits.set(ip, (limits.get(ip) || 0) + 1);
      check(limits.get(ip)! <= 15, "Please try again in a minute");
    }
    const [state] = await query("SELECT * FROM workspace WHERE id=1");
    let rows: Row[] = state.records;
    const principal = rows.find(
      (r) =>
        r.kind === "Team" &&
        r.Access === "Active" &&
        (action === "login"
          ? r.Username === values.Username
          : session && session.until > Date.now() && r.id === session.id),
    );
    const pub = action === "public";
    const actor = action === "login" || pub ? undefined : session?.as;
    if (action === "impersonate" || action === "restore") {
      if (
        !session ||
        !principal ||
        principal.Owner !== "yes" ||
        principal.Panel !== "Admin"
      )
        throw Error("Owner access required");
      if (action === "impersonate") {
        check(
          !actor &&
            rows.some(
              (r) =>
                r.kind === "Team" &&
                r.id === id &&
                r.Panel === "Employee" &&
                r.Access === "Active",
            ),
          "Choose an active employee",
        );
      } else check(actor);
      await query(
        "INSERT INTO impersonation_events(owner_id,employee_id,event) VALUES($1,$2,$3)",
        [principal.id, actor || id, action],
      );
      session.as = action === "restore" ? undefined : id;
      res.json({});
      return;
    }
    const user = actor
      ? principal?.Owner === "yes"
        ? rows.find(
            (r) =>
              r.id === actor && r.Panel === "Employee" && r.Access === "Active",
          )
        : undefined
      : principal;
    if (!pub && !user) {
      res
        .status(401)
        .json({ error: "Sign in with your username and password" });
      return;
    }
    const u = user!,
      staff = u?.Panel === "Employee";
    if (!pub && action !== "login" && action !== "load")
      check(
        (!actor && !req.body.actor) || req.body.actor === user?.id,
        "Account changed. Reload this page.",
      );
    const permit = (kind: string) => !!u && allowed(u, rows, kind);
    const review = permit("ReviewExpenses");
    const payroll = permit("Payroll");
    if (action === "login") {
      check(
        timingSafeEqual(
          Buffer.from(u.Hash),
          Buffer.from(hash(values.Password, u.Hash.split(":")[0])),
        ),
        "Incorrect password",
      );
      const key = randomUUID();
      sessions.set(key, { id: u.id, until: Date.now() + 43200000 });
      res.cookie(cookieName, key, {
        httpOnly: true,
        sameSite: "strict",
        secure: base.startsWith("https"),
      });
    }
    if (action === "login" || action === "load") {
      const leadFields = (l: Row) => {
        const { step, visit, job, quote } = flow(l, rows);
        return {
          Step: step,
          ...(step === "Follow-up" ? {} : { Followup: "", Next: "" }),
          ...(permit("Visits") ? { LatestVisit: visit?.id || "" } : {}),
          ...(permit("Installations") && step === "Installation" && !job
            ? { JobDefaults: JSON.stringify(jobDefaults(l, rows)) }
            : {}),
          ...(permit("Payments") || permit("Quotes") || permit("Challans")
            ? { ActiveQuote: quote?.id || "" }
            : {}),
          ...(permit("Quotes") && step === "Quotation"
            ? { BOM: visit?.Products || "" }
            : {}),
        };
      };
      const quoteFields = (q: Row) => ({
        PaymentState: paymentState(q, rows),
        DispatchOK: eligible(q, rows) ? "yes" : "no",
      });
      const visible = rows
        .filter(
          (r) =>
            !staff ||
            (r.kind === "Attendance" && (r.by === u.id || payroll)) ||
            (r.kind === "Announcement" && !!permissions(u, rows).length) ||
            (r.kind === "Team" &&
              (r.id === u.id ||
                [
                  "Leads",
                  "Payments",
                  "Visits",
                  "Complaints",
                  "Installations",
                  "Assignments",
                  "ReviewExpenses",
                  "Targets",
                  "Payroll",
                ].some(permit))) ||
            (r.kind === "Company" &&
              ["Quotes", "Challans", "Payroll", "Payslips"].some(permit)) ||
            (r.kind === "Roles" && r.id === u.Role) ||
            (r.kind === "Payroll" &&
              ((r.Employee === u.id && permit("Payslips")) ||
                (payroll &&
                  rows.some(
                    (e) => e.id === r.Employee && e.Panel === "Employee",
                  )))) ||
            (r.kind !== "Payroll" &&
              allowed(u, rows, r.kind) &&
              (r.kind !== "Expenses" || review || r.by === u.id)),
        )
        .map(({ Hash, ...r }) =>
          staff && r.kind === "Team" && r.id !== u.id
            ? {
                id: r.id,
                kind: r.kind,
                Name: r.Name,
                CalendarAccess: allowed(r, rows, "Tasks") ? "yes" : "no",
                RoleName: rows.find((x) => x.id === r.Role)?.Name || r.Panel,
                Access: r.Access,
                Panel: r.Panel,
                ...(payroll && r.Panel === "Employee"
                  ? { Salary: r.Salary }
                  : {}),
              }
            : r,
        );
      const refs: Row[] = [];
      if (staff) {
        for (const r of rows) {
          if (
            r.kind === "Company" &&
            permit("Payments") &&
            !visible.some((x) => x.id === r.id)
          )
            visible.push({
              id: r.id,
              kind: r.kind,
              Name: r.Name,
              Phone: r.Phone,
              Address: r.Address,
              Logo: r.Logo,
              Accent: r.Accent,
            } as any);
          if (
            r.kind === "Leads" &&
            !permit("Leads") &&
            [
              "Visits",
              "Installations",
              "Quotes",
              "Expenses",
              "Challans",
              "Assignments",
              "Payments",
            ].some(permit)
          )
            refs.push({
              id: r.id,
              kind: r.kind,
              Customer: r.Customer,
              ...leadFields(r),
              City: r.City,
              ...(permit("Visits")
                ? { Address: r.Address, Equipment: r.Equipment }
                : {}),
            });
          if (
            r.kind === "Stock" &&
            !permit("Stock") &&
            (permit("Challans") ||
              permit("Assignments") ||
              permit("Quotes") ||
              permit("Visits"))
          )
            refs.push({
              id: r.id,
              kind: r.kind,
              Item: r.Item,
              Unit: r.Unit,
              Quantity:
                permit("Challans") || permit("Assignments") ? r.Quantity : "",
            });
          if (
            r.kind === "Quotes" &&
            r.State !== "Draft" &&
            !permit("Quotes") &&
            (permit("Payments") || permit("Challans"))
          )
            refs.push({
              id: r.id,
              kind: r.kind,
              Lead: r.Lead,
              ...quoteFields(r),
              Decision: r.Decision,
              Date: r.Date,
              Due: r.Due,
              ...(permit("Payments") ? { Total: String(payable(r)) } : {}),
              ...(permit("Challans")
                ? {
                    Date: r.Date,
                    created: r.created,
                    Items: JSON.stringify(
                      JSON.parse(r.Items).map((a: string[]) => [
                        a[0],
                        a[1],
                        "",
                        a[3] || "",
                        a[4] || "",
                      ]),
                    ),
                  }
                : {}),
            });
          if (r.kind === "Quotes" && permit("Quotes") && !permit("Payments")) {
            const q = visible.find((x) => x.id === r.id) as Row;
            q.Paid = String(
              rows
                .filter((x) => x.Quote === r.id)
                .reduce((sum, x) => sum + Number(x.Amount), 0),
            );
          }
        }
      }
      const seen = new Map(
        (permit("Quotes")
          ? await query("SELECT token, seen FROM quote_views")
          : []
        ).map((x: any) => [x.token, x.seen]),
      );
      res.json({
        sop: minimum(rows),
        rows: visible.map((x: any) =>
          x.kind === "Leads"
            ? { ...x, ...leadFields(x) }
            : x.kind === "Quotes"
              ? {
                  ...x,
                  ...quoteFields(x),
                  Seen: seen.get(x.ShareToken),
                }
              : x,
        ),
        myStock:
          staff && (permit("Installations") || permit("Visits"))
            ? rows
                .filter(
                  (x) =>
                    x.kind === "Assignments" &&
                    x.Employee === u.id &&
                    x.Status === "Assigned",
                )
                .map((x) => {
                  const stock = rows.find((s) => s.id === x.Item);
                  return {
                    id: x.id,
                    Item: stock?.Item,
                    Unit: stock?.Unit,
                    Quantity: x.Remaining,
                    Customer: rows.find((c) => c.id === x.Lead)?.Customer,
                  };
                })
            : [],
        refs,
        reimbursements: payroll
          ? rows
              .filter(
                (x) => x.kind === "Expenses" && x.Status === "With salary",
              )
              .map((x) => ({ by: x.by, Date: x.Date, Amount: x.Amount }))
          : [],
        demo: sandbox,
        user: u.id,
        impersonating: !!actor,
        rev: state.rev,
        url: base + "/complaint",
        cloud: !!env.WA_TOKEN,
      });
      return;
    }
    if (action === "send") {
      check(
        !sandbox && !staff && env.WA_TOKEN && env.WA_PHONE_ID && env.WA_VERSION,
      );
      check(
        /^\d{8,15}$/.test(values.phone) && values.message?.length <= 4096,
        "Check number and message",
      );
      const result = await fetch(
        "https://graph.facebook.com/" +
          env.WA_VERSION +
          "/" +
          env.WA_PHONE_ID +
          "/messages",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + env.WA_TOKEN,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: values.phone,
            type: "text",
            text: { body: values.message },
          }),
        },
      );
      check(
        result.ok,
        "WhatsApp declined this message. Check business credentials and conversation window.",
      );
      res.json({});
      return;
    }
    check(Object.hasOwn(forms, kind) && kind !== "Departments");
    const old = rows.find((r) => r.id === id && r.kind === kind);
    if (pub) check(kind === "Complaints" && !id);
    else {
      check(rev === state.rev, "Records changed. Refresh and retry.");
      check(
        (allowed(u, rows, kind) ||
          (action === "punch" && kind === "Team" && !id)) &&
          (!id || old),
      );
      if (staff && kind === "Expenses" && old)
        check(
          review && old.by !== u.id,
          "You cannot approve or pay your own expense.",
        );
    }
    let r: Row = {
      id: old?.id || randomUUID(),
      kind,
      by: old?.by || u?.id || "public",
      created: old?.created || new Date().toISOString(),
    };
    if (action === "import" && kind === "Leads") {
      const batch = JSON.parse(values.Batch);
      check(
        Array.isArray(batch) && batch.length > 0 && batch.length <= 500,
        "Choose 1–500 leads",
      );
      let counter = Math.max(
        1000,
        ...rows
          .filter((x) => x.kind === "Leads")
          .map((x) => Number(x.Code?.slice(3)) || 0),
      );
      for (const item of batch) {
        const lead: Row = {
          ...r,
          id: randomUUID(),
          Code: "LD-" + ++counter,
          Stage: "Lead",
          Assigned: u.id,
          Next: "Call",
          Followup: day(),
          Priority: "Warm",
          Source: "Other",
        };
        for (const k of [
          "Customer",
          "Phone",
          "City",
          "Equipment",
          "Source",
          "Priority",
          "Budget",
          "Notes",
          "Followup",
        ]) {
          const v = String(item[k] || "").trim();
          if (v) lead[k] = v.slice(0, 1000);
        }
        const tel = digits(lead.Phone).slice(-10);
        check(
          lead.Customer &&
            lead.City &&
            tel.length >= 7 &&
            /^\+?[0-9 -]{7,20}$/.test(lead.Phone) &&
            forms.Leads.Equipment.split("|").includes(lead.Equipment),
          "Check customer, phone, city and equipment on " + lead.Code,
        );
        check(
          !rows.some(
            (x) => x.kind === "Leads" && digits(x.Phone).slice(-10) === tel,
          ),
          "Duplicate phone for " + lead.Customer + ". No leads imported.",
        );
        check(
          !lead.Budget || (Number.isFinite(+lead.Budget) && +lead.Budget >= 0),
          "Invalid budget",
        );
        check(
          new Date(lead.Followup).toISOString().slice(0, 10) === lead.Followup,
          "Use YYYY-MM-DD dates",
        );
        for (const k of ["Priority", "Source"])
          check(
            forms.Leads[k].replace("?", "").split("|").includes(lead[k]),
            "Invalid " + k,
          );
        rows.unshift(lead);
      }
    } else if (action === "punch" && kind === "Team") {
      const shift = rows.find(
        (x) => x.kind === "Attendance" && x.by === u.id && x.Date === day(),
      );
      if (shift) {
        check(!shift.Out && values.Event === "Out", "Already punched");
        shift.Out = r.created;
      } else {
        check(values.Event === "In", "Punch in first");
        rows.unshift({ ...r, kind: "Attendance", Date: day(), In: r.created });
      }
    } else if (action === "announce" && kind === "Company") {
      check(
        !staff && String(values.Message || "").trim(),
        "Enter an announcement",
      );
      rows.unshift({
        ...r,
        kind: "Announcement",
        Message: String(values.Message).slice(0, 1500),
      });
    } else if (action === "follow") {
      if (!old || kind !== "Leads") throw Error("Select a lead");
      const text = (k: string) =>
        String(values[k] || "")
          .trim()
          .slice(0, 2000);
      const outcome =
        text("Outcome") || (values.Followup ? "Rescheduled" : "Completed");
      const lost = ["Not interested", "Purchased elsewhere", "Lost"].includes(
        outcome,
      );
      const note = text("Remark");
      if (!["Note", "Reopened"].includes(outcome))
        check(
          flow(old, rows).step === "Follow-up",
          "Follow-up already complete. Open the next step.",
        );
      const date = callbacks.includes(outcome) ? text("Followup") : "";
      if (callbacks.includes(outcome)) check(date, "Choose a follow-up date");
      if (date)
        check(
          /^\d{4}-\d\d-\d\d$/.test(date) &&
            date >= day() &&
            new Date(date).toISOString().slice(0, 10) === date,
          "Choose today or later",
        );
      if (lost) {
        check(note, "Add a lost reason");
        old.Previous = old.Stage;
        old.Stage = "Lost";
      }
      if (outcome === "Reopened") {
        check(old.Stage === "Lost");
        old.Stage = old.Previous || "Lead";
      }
      if (outcome !== "Note") {
        old.DoneOn = date || outcome === "Reopened" ? "" : day();
        old.Followup = date || (outcome === "Reopened" ? day() : "");
        old.Time = "";
        old.Next = date ? "Call" : "";
        if (!["Rescheduled", "Reopened"].includes(outcome))
          old.Contacted = "yes";
      }
      old.Journal = JSON.stringify([
        {
          Outcome: outcome,
          Remark: note,
          Next: date && !lost ? "Call · " + date : "",
          by: u.id,
          created: new Date().toISOString(),
        },
        ...JSON.parse(old.Journal || "[]"),
      ]);
    } else if (action === "decision") {
      check(
        old &&
          kind === "Quotes" &&
          old.State === "Completed" &&
          forms.Quotes.Decision.split("|").includes(values.Decision),
      );
      if (values.Decision === "Not buying")
        check(!received(old!, rows), "This quotation already has receipts");
      old!.Decision = values.Decision;
    } else if (action === "return") {
      if (!old || kind !== "Assignments" || old.Status !== "Assigned")
        throw Error("This assignment is no longer open.");
      const stock = rows.find((x) => x.kind === "Stock" && x.id === old.Item)!;
      stock.Quantity = String(rounded(+stock.Quantity + Number(old.Remaining)));
      Object.assign(old, {
        Status: "Returned",
        Returned: old.Remaining,
        Remaining: "0",
        ReturnedOn: day(),
      });
    } else if (action === "delete") {
      check(!staff && ["Roles", "Departments"].includes(kind) && old);
      check(
        !rows.some((x) => x.Role === id || x.Department === id),
        "Reassign team members first",
      );
      rows = rows.filter((x) => x.id !== id);
    } else if (action === "review") {
      check(
        review &&
          old?.kind === "Expenses" &&
          ["Pending", "Rejected"].includes(old.Status),
      );
      check(
        ["Rejected", "With salary", "Separate"].includes(values.Status) &&
          mode.split("|").includes(values.Payout),
      );
      Object.assign(old!, {
        Status: values.Status,
        Payout: values.Payout,
        reviewer: u.id,
      });
    } else if (action === "paid") {
      check(review && old?.kind === "Expenses" && old.Status === "Separate");
      old!.Status = "Paid separately";
      old!.PaidOn = day();
      old!.PaidBy = u.id;
    } else {
      check(pub || action === "save");
      check(
        !old ||
          ![
            "Payments",
            "Payroll",
            "Assignments",
            "Expenses",
            "Advances",
            ...(old?.State === "Draft" ? [] : ["Quotes"]),
          ].includes(kind),
      );
      if (pub) {
        values.Status = "Open";
        values.Engineer = "";
      }
      if (kind === "Leads") values.Stage = old?.Stage || "Lead";
      if (kind === "Company") values[sopKey] ??= old?.[sopKey] || "70";
      if (kind === "Visits") {
        if (values.Status !== "Reported") {
          values.Met = "";
          values["Visited at"] = "";
        }
        if (values.Met !== "Yes") values.Products = "";
      }
      if (kind === "Quotes") values.Decision ??= "Undecided";
      if (kind === "Team") values.AccessMode ??= "Role";
      if (kind === "Stock" && old && old.Unit !== values.Unit) {
        check(
          !rows.some(
            (x) =>
              (x.kind === "Assignments" && x.Item === id) ||
              (x.kind === "Challans" && lines(x).some((l) => l.Item === id)) ||
              (x.kind === "Quotes" &&
                JSON.parse(x.Items).some((l: string[]) => l[4] === id)),
          ),
          "This unit is used in existing records. Add a separate stock item for a different unit.",
        );
      }
      if (kind === "Challans" && !values.Lines && values.Item)
        values.Lines = JSON.stringify(lines(values));
      for (const [key, type] of Object.entries(forms[kind])) {
        const t = type.replace("?", ""),
          v = String(values[key] ?? "").trim();
        if (t === "date" && v)
          check(
            /^\d{4}-\d\d-\d\d$/.test(v) &&
              Number.isFinite(Date.parse(v)) &&
              new Date(v).toISOString().slice(0, 10) === v,
            "Invalid " + key,
          );
        if (!v && optional(type)) {
          r[key] = "";
          continue;
        }
        check(
          v &&
            v.length <=
              (t === "image" ? 3000000 : t === "delivery" ? 100000 : 10000),
          "Check " + key,
        );
        if (t === "datetime-local")
          check(
            /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(v) &&
              Number.isFinite(Date.parse(v)),
            "Check " + key,
          );
        if (t === "month")
          check(/^\d{4}-(0[1-9]|1[012])$/.test(v), "Invalid month");
        if (t === "number")
          check(Number.isFinite(+v) && +v >= 0, "Check " + key);
        if (
          [
            "Amount",
            "Salary",
            "Cost",
            "Deductions",
            "Rate",
            "Incentives",
          ].includes(key)
        )
          check(
            /^\d+(\.\d{1,2})?$/.test(v),
            "Use up to two decimal places for " + key,
          );
        if (key === "Quantity")
          check(/^\d+(\.\d{1,9})?$/.test(v), "Check quantity");
        if (t === "tel") check(/^\+?[\d -]{7,20}$/.test(v), "Check phone");
        if (t === "image")
          check(
            /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
            "Use JPG, PNG or WebP",
          );
        if (t.includes("|")) check(t.split("|").includes(v), "Check " + key);
        if (t.startsWith("@"))
          check(
            rows.some((x) => x.kind === t.slice(1) && x.id === v),
            "Check " + key,
          );
        if (t === "people")
          check(
            v
              .split(",")
              .every((id) =>
                rows.some((x) => x.kind === "Team" && x.id === id),
              ),
            "Check team members",
          );
        if (t === "bom") {
          const products = JSON.parse(v);
          check(
            Array.isArray(products) &&
              products.length &&
              products.every(
                (i) =>
                  Array.isArray(i) &&
                  i.length >= 3 &&
                  i.length <= 5 &&
                  i.every((v: unknown) => typeof v === "string") &&
                  i[0].trim() &&
                  Number.isFinite(+i[1]) &&
                  +i[1] > 0 &&
                  (!i[4] ||
                    i[4] === "service" ||
                    rows.some(
                      (x) =>
                        x.kind === "Stock" && x.id === i[4] && x.Unit === i[3],
                    )),
              ),
            "Check materials and units",
          );
        }
        if (t === "items") {
          const items = JSON.parse(v);
          check(
            items.length &&
              items.every(
                (i: any) =>
                  Array.isArray(i) &&
                  i.length >= 3 &&
                  i.length <= 5 &&
                  (!i[4] ||
                    i[4] === "service" ||
                    rows.some(
                      (s) =>
                        s.kind === "Stock" && s.id === i[4] && s.Unit === i[3],
                    )) &&
                  typeof i[0] === "string" &&
                  (values.State === "Draft" || i[0].trim()) &&
                  (!i[3] || typeof i[3] === "string") &&
                  (+i[1] > 0 || (values.State === "Draft" && i[1] === "")) &&
                  (String(i[2]).trim() !== "" || values.State === "Draft") &&
                  +i[2] >= 0,
              ) &&
              Number.isFinite(payable(values)),
            "Check item details",
          );
        }
        r[key] = v;
      }
      if (kind === "Tasks")
        check(
          rows.some(
            (x) =>
              x.id === r.Assigned &&
              allowed(x, rows, "Tasks") &&
              x.Access === "Active",
          ),
          "Select an active employee with leads access",
        );
      if (kind === "Team" || kind === "Roles") {
        if (r.Permissions)
          check(
            r.Permissions.split(",").every((m) => modules.includes(m)),
            "Unknown feature",
          );
      }
      if (kind === "Team") {
        r.Panel = old?.Owner === "yes" ? "Admin" : "Employee";
        check(
          !values.Panel || values.Panel === r.Panel,
          "Only the owner is Admin",
        );
        if (old?.Owner === "yes") {
          r.Owner = "yes";
          r.AccessVersion = "2";
        }
        if (r.AccessMode === "Role") r.Permissions = "";
        check(
          !rows.some((x) => x.Username === r.Username && x.id !== id),
          "Username taken",
        );
        check(
          (old && !r.Password) || r.Password.length >= 10,
          "Use at least 10 password characters",
        );
        r.Hash = r.Password ? hash(r.Password) : old!.Hash;
        delete r.Password;
        if (id === u.id)
          check(
            r.Panel === u.Panel && r.Access === "Active",
            "Keep your own access active",
          );
      }
      if (kind === "Company" || kind === "PaySettings") check(old);
      if (kind === "Company")
        check(
          +r[sopKey] > 0 &&
            +r[sopKey] <= 100 &&
            /^\d+(\.\d{1,2})?$/.test(r[sopKey]),
          "Set the dispatch minimum above 0 and up to 100%",
        );
      if (["Visits", "Quotes", "Installations", "Challans"].includes(kind)) {
        const parent = rows.find((x) => x.id === r.Lead)!;
        check(!old || old.Lead === r.Lead, "Cannot change the lead");
        check(parent.Stage !== "Lost", "Reopen this lead first");
        const state = flow(parent, rows);
        if (kind === "Visits") {
          check(
            (state.step === "Visit" ||
              (old && state.step === "Quotation" && r.Met === "Yes")) &&
              (old
                ? state.visit?.id === old.id
                : state.visit?.Status !== "Scheduled"),
            "Complete the follow-up or open the current site visit",
          );
          check(
            old?.Status !== "Reported" || r.Status === "Reported",
            "Cannot undo a report",
          );
        }
        if (kind === "Quotes")
          check(
            state.met &&
              ["Quotation", "Payment"].includes(state.step) &&
              (!state.quote || !received(state.quote, rows)),
            "Report a successful client meeting before quoting. Paid orders are locked.",
          );
        if (kind === "Installations")
          check(
            state.order &&
              (old
                ? old.Status !== "Installed" || r.Status === "Installed"
                : !state.job),
            "Issue a delivery challan first or open the existing installation",
          );
      }
      if (kind === "Leads") {
        const phone = digits(r.Phone).slice(-10);
        check(phone.length >= 7, "Enter a valid phone number");
        if (!old || digits(old.Phone).slice(-10) !== phone)
          check(
            values.Repeat === "yes" ||
              !rows.some(
                (x) =>
                  x.kind === "Leads" && digits(x.Phone).slice(-10) === phone,
              ),
            "Phone already exists. Open the customer or confirm a new enquiry.",
          );
        r.Code =
          old?.Code ||
          "LD-" +
            (1 +
              Math.max(
                1000,
                ...rows
                  .filter((x) => x.kind === "Leads")
                  .map((x) => Number(x.Code?.slice(3)) || 0),
              ));
        for (const k of ["Journal", "Contacted", "Previous"])
          if (old?.[k]) r[k] = old[k];
      }
      if (kind === "Leads" && old?.DoneOn) r.DoneOn = old.DoneOn;
      if (kind === "Quotes" && values.State !== "Draft")
        check(payable(r) > 0, "Enter a positive quotation total");
      if (kind === "Quotes") {
        r.State = values.State === "Draft" ? "Draft" : "Completed";
        if (r.State === "Completed") r.ShareToken = randomUUID();
      }
      if (kind === "Stock") {
        const match = rows.find(
          (x) =>
            x.kind === "Stock" &&
            productKey(x.Item) === productKey(r.Item) &&
            x.id !== id,
        );
        check(
          !old || !match,
          "Item already exists. Use Add item to receive stock.",
        );
        if (!old) {
          const received = r.Quantity;
          if (match) {
            check(
              productKey(match.Unit) === productKey(r.Unit),
              "Use the existing unit: " + match.Unit,
            );
            check(+received > 0, "Enter received quantity");
            r.id = match.id;
            r.created = match.created;
            r.Item = match.Item;
            r.Unit = match.Unit;
            r.Quantity = String(rounded(+match.Quantity + +received));
          }
          r.GRN ||= "GRN-" + randomUUID().slice(0, 8);
          r.Receipts = JSON.stringify([
            {
              Date: day(),
              Vendor: r.Vendor,
              GRN: r.GRN,
              Quantity: received,
              Unit: r.Unit,
              by: u.id,
            },
            ...JSON.parse(match?.Receipts || "[]"),
          ]);
        } else r.Receipts = old.Receipts || "[]";
      }
      if (["Targets", "Advances"].includes(kind)) {
        check(
          rows.some((x) => x.id === r.Employee && x.Panel === "Employee"),
          "Select an employee",
        );
        if (kind === "Targets") {
          check(+r.Target > 0, "Enter a positive target");
          check(
            r.KPI === "Custom" || permit(metricModules[r.KPI]),
            "Enable the KPI module first",
          );
        } else
          check(
            +r.Amount > 0 &&
              !rows.some(
                (x) =>
                  x.kind === "Payroll" &&
                  x.Employee === r.Employee &&
                  x.Month === r.Month,
              ),
            "Check amount or salary already paid",
          );
      }
      if (["Installed", "Resolved"].includes(r.Status))
        r.CompletedOn = old?.CompletedOn || day();

      if (kind === "Expenses") {
        check(+r.Amount > 0, "Enter amount");
        r.Status = staff ? "Pending" : "Separate";
        if (!staff) {
          r.Payout = r.Mode;
          r.reviewer = u.id;
        }
      }
      if (kind === "Visits" && r.Status === "Reported") {
        check(
          r.Met && r.GPS && r.Photo,
          "Add meeting outcome, GPS and site photo",
        );
        if (r.Met === "Yes") check(r.Products, "Add the bill of materials");
        r["Visited at"] ||= localTime();
        check(
          /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r["Visited at"]) &&
            Number.isFinite(Date.parse(r["Visited at"])) &&
            r["Visited at"] <= localTime(),
          "Check the actual visit date and time",
        );
      }
      if (kind === "Installations" && r.Status === "Installed")
        check(r.Fitting && r.GPS, "Fitting photo and GPS required");
      if (kind === "Payments") {
        const q = rows.find((x) => x.id === r.Quote)!;
        check(
          q.Decision !== "Not buying" &&
            rows.find((x) => x.id === q.Lead)?.Stage !== "Lost",
          "This quotation is closed",
        );
        r.ReceiptNo = receiptNo(
          1 + rows.filter((x) => x.kind === "Payments").length,
        );
        check(
          q.State !== "Draft" &&
            +r.Amount > 0 &&
            rows
              .filter((x) => x.Quote === q.id)
              .reduce((a, x) => a + Number(x.Amount), +r.Amount) <=
              payable(q) + 0.00001,
          "Amount exceeds balance or is zero",
        );
      }
      if (kind === "Payroll") {
        const employee = rows.find(
          (e) => e.kind === "Team" && e.id === r.Employee,
        );
        check(employee?.Panel === "Employee", "Select an employee");
        if (staff)
          check(
            +r.Salary === Number(employee?.Salary),
            "Only the owner can adjust salary",
          );
        check(
          !rows.some(
            (x) =>
              x.kind === "Payroll" &&
              x.Employee === r.Employee &&
              x.Month === r.Month,
          ),
          "Already paid for this month",
        );
        const p = pay(r, rows);
        check(
          p.worked <= p.days && p.net >= 0 && Number.isFinite(p.total),
          "Check days worked, advances and deductions",
        );
        Object.assign(r, {
          Gross: String(p.gross),
          Days: String(p.worked),
          Rate: String(p.rate),
          Advance: String(p.advance),
          Net: String(p.net),
          Reimbursed: String(p.expenses),
          Total: String(p.net),
        });
        for (const e of rows.filter(
          (x) =>
            x.kind === "Expenses" &&
            x.by === r.Employee &&
            x.Status === "With salary" &&
            x.Date <= r.Date,
        )) {
          r.Total = String(Math.round((+r.Total + +e.Amount) * 100) / 100);
          e.Status = "Paid with salary";
          e.Payroll = r.id;
          e.PaidOn = r.Date;
          e.PaidBy = u.id;
          e.Payout = r.Mode;
        }
      }
      if (kind === "Challans") {
        if (old)
          check(
            old.Lead === r.Lead,
            "Cannot change the customer of an issued challan.",
          );
        if (!permit("Assignments"))
          check(
            ![...lines(r), ...lines(old)].some((l) => l.Assignment),
            "Assignment access required",
          );
        const quote = rows.find(
          (x) => x.kind === "Quotes" && x.id === r.Quotation,
        );
        check(
          quote && quote.Lead === r.Lead && eligible(quote, rows),
          "Collect at least " +
            minimum(rows) +
            "% of this quotation before dispatch",
        );
        r.PaymentAtIssue = paymentState(quote!, rows);
        r.SOP = String(minimum(rows));
        const { History, ...snapshot } = old || {};
        r.History = JSON.stringify(
          old ? [snapshot, ...JSON.parse(History || "[]")] : [],
        );
        r.EditedBy = u.id;
        r.EditedAt = new Date().toISOString();
        reconcile(rows, r, old);
      }
      if (kind === "Assignments") {
        check(
          rows.some(
            (x) =>
              x.kind === "Team" &&
              x.Panel === "Employee" &&
              x.Access === "Active" &&
              x.id === r.Employee,
          ),
          "Choose an active employee",
        );
        r.Status = "Assigned";
        r.Remaining = r.Quantity;
        const stock = rows.find((x) => x.id === r.Item)!;
        check(
          +r.Quantity > 0 && +stock.Quantity >= +r.Quantity,
          "Check available stock",
        );
        stock.Quantity = String(
          Number((+stock.Quantity - Number(r.Quantity)).toFixed(9)),
        );
      }
      const parent = r.Lead || rows.find((x) => x.id === r.Quote)?.Lead;
      const lead = rows.find((x) => x.id === parent && x.kind === "Leads");
      const next: Record<string, number> = {
        Visits: 1,
        Quotes: r.State === "Draft" ? -1 : 2,
        Payments: 3,
        Challans: 4,
        Installations: r.Status === "Installed" ? 6 : 5,
      };
      if (
        lead &&
        lead.Stage !== "Lost" &&
        next[kind] > stages.indexOf(lead.Stage)
      )
        lead.Stage = stages[next[kind]];
      rows = rows.filter((x) => x.id !== r.id);
      rows.unshift(r);
    }
    if (actor) {
      const changed = rows.find((x) => x.id === (old?.id || r.id));
      if (changed)
        Object.assign(changed, {
          ActingAdmin: principal!.id,
          ActingEmployee: actor,
          ActedAt: new Date().toISOString(),
        });
    }
    const saved = await query(
      "UPDATE workspace SET records=$1,rev=rev+1 WHERE id=1 AND rev=$2 RETURNING rev",
      [JSON.stringify(rows), state.rev],
    );
    check(saved.length, "Concurrent change. Please retry.");
    res.json({ ticket: r.id.slice(0, 8), ...(!pub ? { id: r.id } : {}) });
  } catch (e: any) {
    res.status(400).json({ error: e.message });
  }
});
app.listen(port, env.HOST || "127.0.0.1", () => console.log(base));
