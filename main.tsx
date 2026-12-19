import React, { useState, useEffect } from "react";
import { demo } from "./samples";
import { Analytics } from "./Analytics";
import { Popup, FitGrid, RecordView } from "./Popup";
import { DeliveryEditor, QuoteEditor } from "./DeliveryEditor";
import { lines, prepareDelivery } from "./delivery";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import {
  LayoutDashboard,
  Contact,
  MapPin,
  FileText,
  Wallet,
  Boxes,
  Truck,
  Wrench,
  Headphones,
  ShieldCheck,
  Receipt,
  Coins,
  Users,
  Building,
  KeyRound,
  Settings,
  Plus,
  LogOut,
  Search,
  RefreshCw,
  X,
  ChevronRight,
  MessageCircle,
  Menu,
  Bell,
  ChevronsLeft,
  ChevronsRight,
  Snowflake,
  ChartPie,
  PackageCheck,
  Pencil,
  Save,
  ArrowLeft,
} from "lucide-react";
import {
  forms,
  day,
  label,
  allowed,
  modules,
  permissions,
  permissionNames,
  optional,
  payable,
  stages,
  mode,
  type Row,
} from "./model";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "./style.css";
import { Target, CalendarClock, Files } from "lucide-react";
import { Workflows, SharedQuote, StockInput } from "./Workflows";
import { pay, digits, metricModules } from "./business";
import "./workflows.css";
const icons = [
  LayoutDashboard,
  Contact,
  MapPin,
  FileText,
  Wallet,
  Boxes,
  Truck,
  PackageCheck,
  Wrench,
  Headphones,
  ShieldCheck,
  Receipt,
  Coins,
  Users,
  Building,
  KeyRound,
  Settings,
  Target,
  Coins,
  Settings,
];
const titles: Row = {
  Overview: "Dashboard",
  Leads: "Leads",
  Followups: "Follow-ups",
  Targets: "KRA & KPI",
  Visits: "Site visits",
  Quotes: "Quotations",
  Stock: "Inventory",
  Challans: "Delivery challans",
  Assignments: "Stock assignments",
  Company: "Company settings",
  Team: "Employees",
  Roles: "Roles & permissions",
};
const singular: Row = {
  Leads: "Lead",
  Visits: "Site visit",
  Quotes: "Quotation",
  Payments: "Payment",
  Stock: "Inventory item",
  Challans: "Delivery challan",
  Assignments: "Stock assignment",
  Installations: "Installation",
  Complaints: "Complaint",
  Warranties: "Warranty",
  Expenses: "Expense",
  Payroll: "Payroll",
  Targets: "Target",
  Advances: "Advance",
  PaySettings: "Payroll settings",
  Team: "Employee",
  Departments: "Department",
  Roles: "Role",
  Company: "Company settings",
};
function quantity(value: string, unit: string) {
  return (
    value +
    " " +
    (+value === 1
      ? (
          {
            units: "unit",
            kits: "kit",
            panels: "panel",
            boxes: "box",
            pairs: "pair",
          } as Row
        )[unit] || unit
      : unit)
  );
}
const money = (v: any) =>
  Number(v).toLocaleString("en-IN", { style: "currency", currency: "INR" });
const initials = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
const dateText = (s: string) =>
  s
    ? new Date(s.slice(0, 10) + "T12:00:00").toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";
function Brand() {
  return (
    <div className="brand">
      <span className="logo">
        <Snowflake />
      </span>
      <div>
        NewEra Solutions<small>HVAC & Pumping CRM</small>
      </div>
    </div>
  );
}
const pub = location.pathname === "/complaint";
async function api(action: string, data = {}) {
  const res = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...data }),
  });
  const body = await res.json();
  if (!res.ok) throw Object.assign(Error(body.error), { status: res.status });
  return body;
}
async function photo(f: File) {
  const img = await createImageBitmap(f),
    c = document.createElement("canvas"),
    scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  c.width = img.width * scale;
  c.height = img.height * scale;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.83);
}
function App() {
  const [demoMode, setDemoMode] = useState(false),
    [demoAvailable, setDemoAvailable] = useState(false);
  const demoURL = "http://127.0.0.1:3001";
  useEffect(() => {
    if (!["localhost", "127.0.0.1"].includes(location.hostname)) return;
    if (location.port === "3000") {
      fetch(demoURL + "/workspace-info")
        .then((r) => r.json())
        .then((x) => setDemoAvailable(x.demo === true))
        .catch(() => {});
    } else if (["3001", "3397"].includes(location.port)) {
      fetch("/workspace-info")
        .then((r) => r.json())
        .then((x) => setDemoMode(x.demo === true))
        .catch(() => {});
    }
  }, []);
  const [collapsed, collapse] = useState(false),
    [menu, toggle] = useState(false),
    [stage, filterStage] = useState(""),
    [query, lookup] = useState("");
  const [data, set] = useState<any>({}),
    [page, go] = useState("Overview"),
    [search, find] = useState(""),
    [form, open] = useState(pub ? "Complaints" : ""),
    [v, edit] = useState<Row>({}),
    [doc, preview] = useState<Row>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const rows: Row[] = data.rows || [],
    references: Row[] = [...rows, ...(data.refs || [])],
    get = (id: string) => references.find((x) => x.id === id)!,
    list = (k: string) => rows.filter((x) => x.kind === k);
  const me = get(data.user),
    staff = me?.Panel === "Employee",
    co = list("Company")[0] || { Name: "NewEra Solutions" },
    today = day();
  const [month, setMonth] = useState(day().slice(0, 7));
  const can = (k: string) =>
    me && allowed(me, rows, k === "Followups" ? "Leads" : k);
  const share = (x: Row) =>
    data.url?.replace(/\/complaint$/, "/quotation#") + x.ShareToken;
  const canReview = (x: Row) =>
    can("ReviewExpenses") && (!staff || x.by !== me.id);
  const name = (x: Row): string =>
    (x?.kind === "Assignments" ? get(x.Employee)?.Name : "") ||
    x?.Customer ||
    x?.Name ||
    get(x?.Lead)?.Customer ||
    get(x?.Employee)?.Name ||
    get(get(x?.Quote)?.Lead)?.Customer ||
    get(x?.Item)?.Item ||
    x?.Item ||
    "";
  const total = (q: Row) =>
    q.Total !== undefined ? Number(q.Total) : payable(q);
  const balance = (q: Row) =>
    Math.round(
      100 *
        (total(q) -
          (q.Paid !== undefined
            ? Number(q.Paid)
            : list("Payments")
                .filter((x) => x.Quote === q.id)
                .reduce((a, x) => a + Number(x.Amount), 0))),
    ) / 100;
  function options(kind: string) {
    return references.filter(
      (x) =>
        x.kind === kind &&
        (!["Assignments", "Targets", "Advances"].includes(form) ||
          kind !== "Team" ||
          x.Panel === "Employee") &&
        (form !== "Payroll" ||
          kind !== "Team" ||
          (x.Panel === "Employee" &&
            !list("Payroll").some(
              (p) => p.Employee === x.id && p.Month === v.Month,
            ))) &&
        (x.id === v.Engineer ||
          x.id === v.Assigned ||
          x.Access !== "Disabled") &&
        (kind !== "Quotes" || (x.State !== "Draft" && balance(x) > 0)) &&
        (kind !== "Stock" || +x.Quantity > 0),
    );
  }
  const status = (x: Row) =>
    x.Expiry
      ? x.Expiry < today
        ? "Expired"
        : Date.parse(x.Expiry) - Date.parse(today) <=
            Number(co["Warranty alert days"]) * 86400000
          ? "Expiring soon"
          : "Active"
      : x.kind === "Stock"
        ? +x.Quantity === 0
          ? "Out of stock"
          : +x.Quantity <= +x.Threshold
            ? "Low stock"
            : "In stock"
        : x.kind === "Quotes"
          ? x.State === "Draft"
            ? "Draft"
            : balance(x) < 0.005
              ? "Paid"
              : balance(x) < payable(x)
                ? "Partial"
                : "Unpaid"
          : x.Stage || x.Status || x.Panel || "";
  const alerts = rows.filter(
    (x) =>
      [
        "Expired",
        "Expiring soon",
        "Low stock",
        "Out of stock",
        "Pending",
        "Open",
      ].includes(status(x)) ||
      (!x.DoneOn &&
        x.Followup &&
        x.Followup <= today &&
        x.Stage !== "Completed") ||
      (x.Status === "Scheduled" && x.Scheduled.slice(0, 10) <= today),
  );
  function nav(k: string) {
    toggle(false);
    filterStage("");
    lookup("");
    go(k);
    find("");
    warn("");
    window.scrollTo(0, 0);
  }
  function start(k: string, x: Row = {}) {
    const initial: Row = {};
    for (const [f, t] of Object.entries(forms[k] || {})) {
      if (t.includes("|")) initial[f] = t.split("|")[0];
      if (t === "date" && f === "Date") initial[f] = today;
      if (t === "month") initial[f] = today.slice(0, 7);
      if (t === "items") initial[f] = '[["","1","0"]]';
    }
    if (k === "Targets")
      initial.KPI =
        Object.keys(metricModules).find((m) => can(metricModules[m])) ||
        "Custom";
    const next: Row = {
      ...initial,
      ...(["Payroll", "Advances"].includes(k) ? { Month: month } : {}),
      ...x,
    };
    if (
      k === "Challans" &&
      (x.Exception ||
        get(x.Quotation)?.PaymentState === "Unpaid" ||
        (x.Lead &&
          !x.Quotation &&
          !references.some(
            (r) =>
              r.kind === "Quotes" &&
              r.Lead === x.Lead &&
              ["Paid", "Partial"].includes(r.PaymentState),
          )))
    )
      next.Allow = "yes";
    if (k === "Challans") {
      next.Recipient ??= get(x.Lead)?.Customer || "";
      edit(
        x.id
          ? { ...next, Lines: JSON.stringify(lines(x)) }
          : prepareDelivery(next, references, x.Quotation),
      );
    } else edit(next);
    warn("");
    open(k);
  }
  function expire() {
    set({});
    nav("Overview");
    edit({});
    preview(undefined);
    open("Login");
    warn("Your session ended. Sign in again.");
  }
  async function run(action: string, kind = form, values = v) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      const result = await api(action, {
        kind,
        values,
        id: values.id,
        actor: me?.id,
        rev: data.rev,
      });
      if (action === "public") {
        set(result);
        return;
      }
      if (action === "logout") {
        location.reload();
        return;
      }
      set(["login", "load"].includes(action) ? result : await api("load"));
      if (action === "impersonate" || action === "restore") nav("Overview");
      open("");
      preview(undefined);
      edit({});
    } catch (e: any) {
      if (e.status === 401 && me) {
        expire();
        return;
      }
      if (/Records changed|Concurrent change/.test(e.message)) {
        const next = await api("load").catch(() => null);
        if (next) {
          const current = next.rows.find((x: Row) => x.id === values.id);
          if (
            values.id &&
            JSON.stringify(current) !== JSON.stringify(get(values.id))
          ) {
            open("");
            preview(current);
            edit({});
            warn(
              "This record was changed elsewhere. Review the latest version before editing.",
            );
          } else
            warn(
              "The workspace changed. Latest data loaded. Check the details and save again.",
            );
          set(next);
          return;
        }
      }
      warn(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!pub)
      api("load")
        .then(set)
        .catch(() => open("Login"));
  }, []);
  useEffect(() => {
    if (!me || form || doc) return;
    const timer = setInterval(
      () =>
        api("load")
          .then((next) => {
            if (next.user !== me.id) {
              nav("Overview");
              set(next);
            } else
              set((previous: any) =>
                next.rev >= previous.rev ? next : previous,
              );
          })
          .catch((e) => {
            if (e.status === 401) expire();
          }),
      20000,
    );
    return () => clearInterval(timer);
  }, [me, form, doc, data.rev]);
  const schema =
    form === "Login"
      ? { Username: "text", Password: "password" }
      : form === "Review"
        ? { Status: "With salary|Separate|Rejected", Payout: mode }
        : form === "WhatsApp"
          ? { phone: "tel", message: "area" }
          : form === "Reschedule"
            ? { Followup: "date" }
            : forms[form] || {};
  const closePopup = () => {
    if (busy) return;
    warn("");
    if (form) {
      open("");
      edit({});
    } else preview(undefined);
  };
  const FormIcon = icons[Object.keys(forms).indexOf(form) + 1] || FileText;
  const dialog = (
    <form
      data-module={form}
      onSubmit={(e) => {
        e.preventDefault();
        run(
          pub
            ? "public"
            : form === "Login"
              ? "login"
              : form === "Review"
                ? "review"
                : form === "WhatsApp"
                  ? "send"
                  : form === "Reschedule"
                    ? "follow"
                    : "save",
          form === "Reschedule"
            ? "Leads"
            : form === "Review"
              ? "Expenses"
              : form,
          form === "Quotes" ? { ...v, State: "Completed" } : v,
        );
      }}
    >
      <div className="line popupHead">
        {me && (
          <span className="moduleIcon">
            <FormIcon />
          </span>
        )}
        <div className="headText">
          {me && (
            <small>
              {doc ? name(doc) + " · #" + doc.id.slice(0, 6) : co.Name}
            </small>
          )}
          <h2 id="popup-title" tabIndex={-1}>
            {pub
              ? "Request service"
              : form === "Login"
                ? "Sign in"
                : form === "Review"
                  ? "Review expense"
                  : form === "WhatsApp"
                    ? form
                    : (v.id ? "Edit " : "Add ") +
                      (singular[form] || form).toLowerCase()}
          </h2>
        </div>
        {me && (
          <button
            type="button"
            aria-label={doc ? "Back to record" : "Close"}
            onClick={closePopup}
          >
            {doc ? <ArrowLeft /> : <X />}
          </button>
        )}
      </div>
      {form === "Review" && get(v.id) && (
        <p className="notice">
          {get(get(v.id).by)?.Name} · {get(v.id).Category} ·{" "}
          {money(get(v.id).Amount)}
        </p>
      )}
      {form === "Stock" && !v.id && (
        <p>
          Choose a product or type a new name. Existing stock increases by the
          quantity received.
        </p>
      )}
      {form === "Payroll" && (
        <small>
          Leave days blank for full monthly pay. OT rate{" "}
          {money(list("PaySettings")[0]?.Rate || 0)} per hour.
        </small>
      )}
      {form === "Installations" && (
        <p>To mark installed, capture GPS and upload a fitting photo.</p>
      )}
      {form === "Assignments" && v.Item && get(v.Item) && (
        <p className="notice">
          Available · {quantity(get(v.Item).Quantity, get(v.Item).Unit)}
        </p>
      )}
      {form === "Payments" && v.Quote && get(v.Quote) && (
        <p className="notice">Balance · {money(balance(get(v.Quote)))}</p>
      )}
      {form === "Quotes" && v.Items && (
        <p className="notice">
          Final price including GST ·{" "}
          {money(payable({ ...v, Tax: v.Tax || "0" }))}
        </p>
      )}
      {form === "Visits" && (
        <p>
          To submit a report, add the meeting outcome, GPS, photo and bill of
          materials.
        </p>
      )}
      {form === "Payroll" && v.Employee && (
        <p>
          {(() => {
            const p = pay(v, rows, data.reimbursements);
            return (
              "Gross " +
              money(p.gross) +
              " · Advances " +
              money(p.advance) +
              " · Net " +
              money(p.net) +
              " · Including approved expenses " +
              money(p.total)
            );
          })()}
        </p>
      )}
      <FitGrid variant="fields">
        {Object.entries(schema as Row).map(([f, type]) => {
          if (
            form === "Challans" &&
            ["Lead", "Quotation", "Exception"].includes(f)
          )
            return null;
          if (form === "Targets" && f === "Actual" && v.KPI !== "Custom")
            return null;
          if (pub && ["Engineer", "Status"].includes(f)) return null;
          if (
            form === "Team" &&
            v.Panel === "Admin" &&
            [
              "Role",
              "Department",
              "Permissions",
              "AccessMode",
              "Access",
            ].includes(f)
          )
            return null;
          if (
            form === "Team" &&
            f === "Permissions" &&
            v.AccessMode !== "Custom"
          ) {
            return (
              <div key={f} className="wide permissionSummary">
                <strong>
                  Access from {get(v.Role)?.Name || "default settings"}
                </strong>
                <small>
                  {permissions(v, rows)
                    .map((k) => permissionNames[k] || k)
                    .join(" · ") || "No optional features"}
                </small>
              </div>
            );
          }
          const t = type.replace("?", ""),
            val = v[f] || "",
            change = (s: string) =>
              edit((prev) => ({
                ...prev,
                [f]: s,
                ...(form === "Payroll" &&
                f === "Month" &&
                list("Payroll").some(
                  (p) => p.Employee === prev.Employee && p.Month === s,
                )
                  ? { Employee: "", Salary: "" }
                  : {}),
                ...(f === "AccessMode" && s === "Custom"
                  ? {
                      Permissions: permissions(
                        { ...prev, AccessMode: "Role" },
                        rows,
                      ).join(","),
                    }
                  : {}),
                ...(f === "Employee" ? { Salary: get(s)?.Salary || "" } : {}),
                ...(f === "Quote"
                  ? { Amount: s ? balance(get(s)).toFixed(2) : "" }
                  : {}),
                ...(f === "Lead" && form === "Challans"
                  ? { Recipient: get(s)?.Customer || "" }
                  : {}),
              }));
          const props = {
            id: "field-" + f,
            value: val,
            required:
              !optional(type) || (form === "Team" && f === "Password" && !v.id),
            "aria-label": f,
            onChange: (e: any) => change(e.target.value),
          };
          return (
            <div
              key={f}
              data-type={t}
              className={
                ["area", "permissions", "items", "gps", "delivery"].includes(t)
                  ? "wide"
                  : ""
              }
            >
              <label htmlFor={"field-" + f}>
                {(
                  {
                    AccessMode: "Feature access",
                    Tax: "GST (%)",
                    Days: "Days worked",
                    OT: "OT hours",
                    Rate: "Pay per OT hour",
                    Quantity:
                      form === "Stock" && !v.id
                        ? "Quantity received"
                        : "Quantity",
                    Followup: "Next follow-up",
                  } as Row
                )[f] || f}
                {props.required ? " *" : ""}
              </label>
              {form === "Stock" && ["Item", "Unit", "Vendor"].includes(f) ? (
                <StockInput field={f} v={v} rows={rows} edit={edit} />
              ) : t === "delivery" ? (
                <DeliveryEditor v={v} edit={edit} rows={references} />
              ) : t === "items" ? (
                <QuoteEditor
                  value={val}
                  change={change}
                  stock={references.filter((x) => x.kind === "Stock")}
                />
              ) : t === "permissions" ? (
                <div className="permissionGrid">
                  {modules.map((k) => (
                    <label key={k}>
                      <input
                        type="checkbox"
                        checked={val.split(",").includes(k)}
                        onChange={(e) =>
                          change(
                            modules
                              .filter((m) =>
                                m === k
                                  ? e.target.checked
                                  : val.split(",").includes(m),
                              )
                              .join(","),
                          )
                        }
                      />
                      {permissionNames[k] || k}
                    </label>
                  ))}
                </div>
              ) : t === "gps" ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      navigator.geolocation?.getCurrentPosition(
                        (p) =>
                          change(
                            p.coords.latitude +
                              ", " +
                              p.coords.longitude +
                              " · " +
                              new Date().toISOString(),
                          ),
                        () =>
                          warn(
                            "Enable GPS and allow location on HTTPS or localhost",
                          ),
                        { enableHighAccuracy: true },
                      )
                    }
                  >
                    Capture GPS
                  </button>{" "}
                  {val}
                </>
              ) : t === "image" ? (
                <>
                  {val && <img alt={f} src={val} />}
                  <input
                    id={"field-" + f}
                    aria-label={f}
                    type="file"
                    accept="image/*"
                    required={
                      !val &&
                      (!optional(type) ||
                        (f === "Fitting" && v.Status === "Installed"))
                    }
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        wait(true);
                        try {
                          change(await photo(file));
                        } catch {
                          warn("Unable to read photo");
                        } finally {
                          wait(false);
                        }
                      }
                    }}
                  />
                </>
              ) : t === "area" ? (
                <textarea {...props} />
              ) : t.startsWith("@") ? (
                <>
                  <select {...props}>
                    <option value="">Select…</option>
                    {options(t.slice(1)).map((x) => (
                      <option key={x.id} value={x.id}>
                        {name(x)} · {x.id.slice(0, 6)}{" "}
                        {x.kind === "Quotes" && money(balance(x))}
                        {x.kind === "Stock" && quantity(x.Quantity, x.Unit)}
                      </option>
                    ))}
                  </select>
                  {!options(t.slice(1)).length && props.required && (
                    <small>
                      {f === "Quote"
                        ? "No outstanding quotes."
                        : f === "Employee"
                          ? "No unpaid active employees for this month."
                          : f === "Item"
                            ? "No stock available. Add or restock an item first."
                            : "No available " + t.slice(1).toLowerCase() + "."}
                    </small>
                  )}
                </>
              ) : t.includes("|") ? (
                <select {...props}>
                  {t
                    .split("|")
                    .filter(
                      (k) =>
                        f !== "KPI" || k === "Custom" || can(metricModules[k]),
                    )
                    .map((k) => (
                      <option key={k} value={k}>
                        {f === "AccessMode"
                          ? k === "Role"
                            ? "Follow role defaults"
                            : "Customize for this employee"
                          : form === "Review"
                            ? (
                                {
                                  Separate: "Pay separately",
                                  "With salary": "Pay with salary",
                                } as Row
                              )[k] || k
                            : k}
                      </option>
                    ))}
                </select>
              ) : (
                <input
                  {...props}
                  type={t}
                  readOnly={form === "Payroll" && staff && f === "Salary"}
                  min={t === "number" ? 0 : undefined}
                  max={
                    form === "Assignments" && f === "Quantity"
                      ? get(v.Item)?.Quantity
                      : form === "Payments" && f === "Amount" && get(v.Quote)
                        ? balance(get(v.Quote))
                        : undefined
                  }
                  step={
                    ["Salary", "Cost", "Amount"].includes(f) ? "0.01" : "any"
                  }
                  placeholder={
                    f === "Password" && me
                      ? "10+ characters, leave blank to keep"
                      : f === "Tax"
                        ? "Percentage"
                        : ""
                  }
                />
              )}
            </div>
          );
        })}
      </FitGrid>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="validation" role="alert" />
      <footer className="popupFoot">
        {me && (
          <>
            <small>* Required fields</small>
            <button type="button" onClick={closePopup}>
              Cancel
            </button>
          </>
        )}
        {form === "Quotes" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => run("save", "Quotes", { ...v, State: "Draft" })}
          >
            Save draft
          </button>
        )}
        <button
          className="primary submit"
          disabled={busy || (form === "Challans" && !lines(v).length)}
        >
          {me && <Save />}
          {busy
            ? "Working…"
            : pub
              ? "Submit request"
              : form === "Login"
                ? "Sign in"
                : form === "WhatsApp"
                  ? "Send via WhatsApp"
                  : "Save"}
        </button>
      </footer>
    </form>
  );
  if (!me)
    return (
      <main className="login">
        <section>
          <Brand />
          {demoAvailable && !pub && <a href={demoURL}>Open demo workspace</a>}
          {demoMode && !pub && (
            <>
              <p>Demo workspace · resets when the server restarts</p>
              <div className="actions">
                {["owner", "employee", "hr", "manoj", "adil", "riya"].map(
                  (Username) => (
                    <button
                      key={Username}
                      disabled={busy}
                      onClick={() =>
                        run("login", "Login", {
                          Username,
                          Password: "NewEraDemo!",
                        })
                      }
                    >
                      {
                        (
                          {
                            owner: "Admin",
                            employee: "Engineer",
                            hr: "HR",
                            manoj: "Sales / Installation",
                            adil: "Inventory management",
                            riya: "Accounts",
                          } as Row
                        )[Username]
                      }
                    </button>
                  ),
                )}
              </div>
            </>
          )}
          {data.ticket ? (
            <h2>Request received · #{data.ticket}</h2>
          ) : (
            form && dialog
          )}
        </section>
      </main>
    );
  function show(x: Row, k: string) {
    if (k === "Lines")
      return (
        <table className="deliveryTable">
          <thead>
            <tr>
              <th>Product / description</th>
              <th>Qty</th>
              <th>Unit</th>
            </tr>
          </thead>
          <tbody>
            {lines(x).map((l, i) => (
              <tr key={i}>
                <td>
                  {l.Product || get(l.Item)?.Item}
                  {l.Description && l.Description !== l.Product && (
                    <small>{l.Description}</small>
                  )}
                </td>
                <td>{l.Quantity}</td>
                <td>{l.Unit || get(l.Item)?.Unit}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    const value = x[k],
      t = forms[x.kind]?.[k] || "";
    if (t.startsWith("@") && get(value))
      return name(get(value)) + " · " + value.slice(0, 6);
    if (t.startsWith("image")) return <img src={value} />;
    if (k === "Items")
      return (
        <table>
          <thead>
            <tr>
              <th>Material / service</th>
              <th>Qty</th>
              <th>Unit</th>
              <th>Rate</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {JSON.parse(value).map(([a, b, c, unit]: string[], i: number) => (
              <tr key={i}>
                <td>{a}</td>
                <td>{b}</td>
                <td>{unit || "—"}</td>
                <td>{money(c)}</td>
                <td>{money(+b * +c)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    if (k === "Tax") return value + "% GST";
    return [
      "Salary",
      "Amount",
      "Cost",
      "Total",
      "Gross",
      "Net",
      "Reimbursed",
      "Advance",
      "Incentives",
      "Deductions",
    ].includes(k)
      ? money(value)
      : value;
  }
  function actions(x: Row) {
    const k = x.kind,
      lead = get(x.Lead) || get(get(x.Quote)?.Lead) || x,
      phone = lead.Phone?.replace(/\D/g, ""),
      num =
        data.demo || demo(lead)
          ? undefined
          : phone?.length === 10
            ? "91" + phone
            : phone;
    const message =
      "Hello " +
      name(x) +
      ", " +
      co.Name +
      " • " +
      k +
      " #" +
      x.id.slice(0, 6) +
      " " +
      status(x) +
      (x.Items ? " · Balance " + money(balance(x)) : "") +
      (x.ShareToken ? " · View quotation " + share(x) : "") +
      " · Service request " +
      data.url;
    return (
      <div className="actions">
        {k === "Team" &&
          me.Owner === "yes" &&
          x.Panel === "Employee" &&
          x.Access === "Active" && (
            <button
              className="primary"
              onClick={() => run("impersonate", k, { id: x.id })}
            >
              View as employee
            </button>
          )}
        {k === "Stock" && can("Assignments") && +x.Quantity > 0 && (
          <button
            onClick={() => start("Assignments", { Item: x.id, Quantity: "1" })}
          >
            Assign inventory
          </button>
        )}
        {k === "Assignments" && can(k) && x.Status === "Assigned" && (
          <button onClick={() => run("return", k, { id: x.id })}>
            Return remaining stock
          </button>
        )}
        {k === "Quotes" && x.State === "Draft" && (
          <button className="primary" onClick={() => start(k, x)}>
            Edit draft
          </button>
        )}
        {k === "Quotes" && x.ShareToken && (
          <a target="_blank" rel="noreferrer" href={share(x)}>
            Online quotation ↗
          </a>
        )}
        {k === "Leads" && !x.DoneOn && x.Followup && (
          <button onClick={() => run("follow", k, { id: x.id })}>
            Mark done
          </button>
        )}
        {k === "Quotes" && x.State !== "Draft" && can("Challans") && (
          <button
            onClick={() => start("Challans", { Lead: x.Lead, Quotation: x.id })}
          >
            Create challan
          </button>
        )}
        {k === "Stock" && can("Challans") && +x.Quantity > 0 && (
          <button
            onClick={() => start("Challans", { Item: x.id, Quantity: "1" })}
          >
            Create challan
          </button>
        )}
        {can(k) &&
          ![
            "Quotes",
            "Payments",
            "Advances",
            "Expenses",
            "Payroll",
            "Assignments",
          ].includes(k) && (
            <button className="primary editRecord" onClick={() => start(k, x)}>
              <Pencil />
              Edit
            </button>
          )}
        {k === "Leads" &&
          ["Visits", "Quotes", "Challans", "Installations"]
            .filter(can)
            .map((a, i) => (
              <button
                key={a}
                onClick={() =>
                  start(a, {
                    Lead: x.id,
                    ...(a === "Quotes"
                      ? {
                          Items: JSON.stringify([
                            [
                              list("Visits").find((z) => z.Lead === x.id)?.[
                                "Bill of materials"
                              ] || x.Equipment,
                              "1",
                              "0",
                            ],
                          ]),
                        }
                      : {}),
                  })
                }
              >
                {a}
              </button>
            ))}
        {x.Items &&
          x.State !== "Draft" &&
          balance(x) > 0.004 &&
          can("Payments") && (
            <button
              onClick={() =>
                start("Payments", {
                  Quote: x.id,
                  Amount: balance(x).toFixed(2),
                })
              }
            >
              Record payment
            </button>
          )}
        {k === "Expenses" &&
          canReview(x) &&
          (["Pending", "Rejected"].includes(x.Status) ? (
            <button
              onClick={() =>
                start("Review", {
                  id: x.id,
                  Status: "With salary",
                  Payout: "UPI",
                })
              }
            >
              Review
            </button>
          ) : x.Status === "Separate" ? (
            <button onClick={() => run("paid", k, x)}>Mark paid</button>
          ) : null)}
        {["Departments", "Roles"].includes(k) && (
          <button
            onClick={() =>
              confirm("Delete " + x.Name + "?") && run("delete", k, x)
            }
          >
            Delete
          </button>
        )}
        {k === "Team" && (
          <button onClick={() => preview({ ...x, letter: "yes" })}>
            Experience letter
          </button>
        )}
        {num && (
          <a
            href={
              "https://wa.me/" + num + "?text=" + encodeURIComponent(message)
            }
            target="_blank"
          >
            <MessageCircle /> WhatsApp
          </a>
        )}
        {num && data.cloud && !staff && (
          <button onClick={() => start("WhatsApp", { phone: num, message })}>
            Cloud message
          </button>
        )}
      </div>
    );
  }

  function documentView(x: Row) {
    const client = get(x.Lead) || get(get(x.Quote)?.Lead),
      quote = x.Items || x.Quote,
      q = x.Items ? x : get(x.Quote);
    const heading = x.letter
      ? "Experience letter"
      : x.kind === "Roles" || x.kind === "Departments"
        ? x.Name
        : name(x) || singular[x.kind];
    const summary = x.letter ? (
      <p>
        This is to certify that {x.Name} has worked with {co.Name} as{" "}
        {get(x.Role)?.Name || "an employee"} in{" "}
        {get(x.Department)?.Name || "our team"} from {x.Joined} through {today}.
      </p>
    ) : quote && q ? (
      <div className="recordTotals">
        Total <strong>{money(total(q))}</strong> Balance{" "}
        <strong>{money(balance(q))}</strong>
      </div>
    ) : null;
    return (
      <>
        <RecordView
          key={x.id + x.letter}
          x={x}
          co={co}
          rows={rows}
          get={get}
          heading={heading}
          title={x.Items ? co.Heading : singular[x.kind]}
          status={x.letter ? "" : status(x)}
          Icon={icons[Object.keys(forms).indexOf(x.kind) + 1]}
          show={show}
          summary={summary}
          error={error}
          actions={
            x.letter ? (
              <button onClick={() => preview({ ...x, letter: "" })}>
                <ArrowLeft /> Employee details
              </button>
            ) : (
              actions(x)
            )
          }
          close={closePopup}
        />
        {createPortal(
          <section
            className="printDocument"
            style={{
              borderTop:
                "4px solid " + (quote || x.letter ? co.Accent : "var(--teal)"),
            }}
          >
            {co.Logo && <img src={co.Logo} />}
            <h2>{co.Name}</h2>
            {[co.Address, co.Phone, co.GSTIN].filter(Boolean).join(" · ")}
            {error && <p className="error">{error}</p>}
            <h2>
              {x.letter
                ? "Experience letter"
                : x.Items
                  ? co.Heading
                  : x.Quote
                    ? "Payment receipt"
                    : x.kind === "Challans"
                      ? "Delivery challan"
                      : titles[x.kind] || x.kind}{" "}
              · #{x.id.slice(0, 6)}
            </h2>
            {client && (
              <p>
                {client.Customer} · {client.Phone} · {client.Address}{" "}
                {client.City}
              </p>
            )}
            {x.letter ? (
              <p>
                This is to certify that {x.Name} has worked with {co.Name} as{" "}
                {get(x.Role)?.Name || "an employee"} in{" "}
                {get(x.Department)?.Name || "our team"} from {x.Joined} through{" "}
                {today}.
              </p>
            ) : (
              Object.keys({
                ...forms[x.kind],
                Gross: "",
                Net: "",
                Advance: "",
                Reimbursed: "",
                PaymentAtIssue: "",
                State: "",
                Total: "",
                Status: "",
                Payout: "",
                PaidOn: "",
                Remaining: "",
                Returned: "",
                ReturnedOn: "",
              })
                .filter(
                  (k) =>
                    (x[k] || (k === "Lines" && x.kind === "Challans")) &&
                    ![
                      "Password",
                      "Decision",
                      "Exception",
                      "PaymentAtIssue",
                    ].includes(k),
                )
                .map((k) => (
                  <div key={k} className="detail">
                    <label>{k}</label>
                    {show(x, k)}
                  </div>
                ))
            )}
            {x.kind === "Team" && !x.letter && (
              <p>
                {x.Panel === "Admin"
                  ? "Admin · Owner"
                  : "Employee · " +
                    (permissions(x, rows)
                      .map((k) => permissionNames[k] || k)
                      .join(" · ") || "No optional features")}
              </p>
            )}
            {x.kind === "Expenses" && <p>Submitted by {get(x.by)?.Name}</p>}
            {quote && q && (
              <>
                <h3>
                  Total {money(total(q))} · Balance {money(balance(q))}
                </h3>
                {q.ShareToken && (
                  <p>
                    <a href={share(q)}>
                      View online quotation #{q.id.slice(0, 6)}
                    </a>
                  </p>
                )}
                {co["Bank QR"] && (
                  <>
                    <label>Scan to pay</label>
                    <img src={co["Bank QR"]} />
                  </>
                )}
              </>
            )}
            {co.Signature && (quote || x.letter || x.kind === "Challans") && (
              <>
                <label>Authorized signature</label>
                <img src={co.Signature} />
              </>
            )}
            {quote && <p>{co.Footer}</p>}
            {quote && (
              <>
                <label>Scan to request service</label>
                <img src="/qr" />
              </>
            )}
          </section>,
          document.body,
        )}
      </>
    );
  }
  const overview = page === "Overview",
    leads = list("Leads"),
    all = list(page === "Followups" ? "Leads" : page);
  const matches = (x: Row, s: string) =>
    [
      name(x),
      status(x),
      get(x.by)?.Name,
      get(x.Item)?.Item,
      get(x.Department)?.Name,
      get(x.Role)?.Name,
      ...Object.values(x),
    ].some(
      (v) =>
        typeof v === "string" &&
        v.length < 10000 &&
        v.toLowerCase().includes(s.trim().toLowerCase()),
    );
  const filtered = (overview ? alerts : all).filter(
    (x) =>
      (!stage || x.Stage === stage) &&
      (page === "Warranties" && digits(search).length >= 7
        ? digits(x.Phone).slice(-10).includes(digits(search).slice(-10))
        : matches(x, search)),
  );
  const team = page === "Team",
    sales = page === "Leads";
  const sections: Row = {
    Leads: "Sales",
    Stock: "Operations",
    Expenses: "Finance",
    Team: "Administration",
  };
  const modulesList = [
    "Overview",
    "Leads",
    "Followups",
    ...Object.keys(forms).filter(
      (k) => !["Leads", "Departments", "Advances", "PaySettings"].includes(k),
    ),
    "Reports",
  ];
  const iconFor = (k: string) =>
    k === "Followups"
      ? CalendarClock
      : k === "Reports"
        ? Files
        : icons[Object.keys(forms).indexOf(k) + 1];
  const date = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  const metrics: Row = {
    Leads:
      leads.filter((x) => x.Stage !== "Completed").length + " active leads",
    Visits:
      list("Visits").filter((x) => x.Status === "Scheduled").length +
      " scheduled",
    Complaints:
      list("Complaints").filter((x) => x.Status !== "Resolved").length +
      " unresolved",
    Warranties:
      list("Warranties").filter((x) => status(x) === "Expiring soon").length +
      " expiring soon",
  };
  const names: Row = {
    Leads: "lead",
    Visits: "site visit",
    Team: "employee",
    Installations: "installation",
    Payments: "payment",
    Stock: "item",
    Quotes: "quotation",
    Challans: "challan",
    Assignments: "assignment",
    Complaints: "complaint",
    Warranties: "warranty",
    Expenses: "expense",
    Payroll: "salary payment",
    Targets: "target",
    Roles: "role",
    Departments: "department",
  };
  function table(items: Row[]) {
    const columns = team
      ? ["Employee", "Department", "Role", "Mobile", "Joined", "Gross / mo"]
      : sales
        ? ["Customer", "Equipment", "City", "Follow-up", "Stage"]
        : page === "Stock"
          ? ["Item", "Reorder level", "Available", "Status"]
          : page === "Quotes"
            ? ["Customer", "Date", "Total / Due", "Status"]
            : page === "Challans"
              ? ["Customer", "Item", "Quantity", "Recipient"]
              : page === "Expenses"
                ? ["Expense", "Category", "Amount", "Status"]
                : ["Record", "Details", "Reference", "Status"];
    return items.length ? (
      <div className={"directory " + (team ? "team" : sales ? "leads" : "")}>
        <div className="headrow">
          {columns.map((c) => (
            <span key={c}>{c}</span>
          ))}
          <i />
        </div>
        {items.map((x) => {
          const title = name(x) || label(x),
            lead = x.kind === "Leads",
            due = lead && alerts.includes(x);
          const detail =
            (x.kind === "Stock"
              ? "At " + x.Threshold + " " + x.Unit
              : x.kind === "Challans"
                ? lines(x)
                    .map((l) => l.Product || get(l.Item)?.Item)
                    .join(", ")
                : x.kind === "Assignments"
                  ? get(x.Item)?.Item +
                    " · " +
                    quantity(x.Remaining, get(x.Item)?.Unit || "") +
                    " left"
                  : x.kind === "Quotes"
                    ? dateText(x.Date)
                    : "") ||
            x.Equipment ||
            x.Category ||
            x.Description ||
            x.Location ||
            x.Month ||
            x.Phone ||
            x.Unit ||
            x.Mode ||
            "";
          const when =
            x.Expiry ||
            x.Scheduled ||
            (x.kind !== "Quotes" && x.Date) ||
            x.Followup;
          const badge = (
            <span
              className={
                "badge " +
                (alerts.includes(x)
                  ? "hot"
                  : x.Stage === "Visit" || x.Status === "Scheduled"
                    ? "sky"
                    : "")
              }
            >
              {status(x)}
            </span>
          );
          return (
            <button className="summary" key={x.id} onClick={() => preview(x)}>
              <div className="person">
                <span className="avatar">{initials(title)}</span>
                <div>
                  <strong>{title}</strong>
                  <small>
                    {demo(x) || x.Demo ? "Demo · " : ""}
                    {lead
                      ? x.Phone
                      : team
                        ? x.Username + " · " + x.Panel
                        : x.kind + " · " + x.id.slice(0, 6)}{" "}
                    {x.kind === "Expenses" && get(x.by)?.Name}
                  </small>
                </div>
              </div>
              {team ? (
                <>
                  <div>{get(x.Department)?.Name || "—"}</div>
                  <div>
                    <span className="badge">
                      {get(x.Role)?.Name || x.Panel}
                    </span>
                    {x.Access === "Disabled" && <small>Disabled</small>}
                  </div>
                  <div>{x.Phone || "—"}</div>
                  <div>{dateText(x.Joined)}</div>
                  <div>{money(x.Salary)}</div>
                </>
              ) : sales ? (
                <>
                  <div>{x.Equipment}</div>
                  <div>{x.City}</div>
                  <div className={due ? "due" : ""}>
                    {dateText(x.Followup)}
                    {due && (
                      <small>
                        {x.Followup === today ? "Today" : "Overdue"}
                      </small>
                    )}
                  </div>
                  <div>{badge}</div>
                </>
              ) : (
                <>
                  <div>
                    {detail || "—"}
                    <small>
                      {when &&
                        (!lead
                          ? dateText(when)
                          : when === today
                            ? "Follow up today"
                            : "Follow up · " + dateText(when))}
                      {x.Scheduled && " · " + x.Scheduled.slice(11, 16)}
                    </small>
                  </div>
                  <div>
                    {x.Items ? (
                      <>
                        {money(payable(x))}
                        <small>Due {money(balance(x))}</small>
                      </>
                    ) : x.Amount || x.Total ? (
                      money(x.Total || x.Amount)
                    ) : x.kind === "Challans" ? (
                      lines(x)
                        .map((l) =>
                          quantity(
                            l.Quantity,
                            l.Unit || get(l.Item)?.Unit || "",
                          ),
                        )
                        .join(", ")
                    ) : x.Quantity ? (
                      quantity(x.Quantity, x.Unit || get(x.Item)?.Unit || "")
                    ) : (
                      x.Serial ||
                      get(x.Assigned || x.Engineer)?.Name ||
                      x.City ||
                      "—"
                    )}
                  </div>
                  <div>{status(x) ? badge : x.Recipient}</div>
                </>
              )}
              <ChevronRight />
            </button>
          );
        })}
      </div>
    ) : (
      <div className="empty">
        {search || stage
          ? "No matching records"
          : overview
            ? "You’re all caught up"
            : "No records here yet"}
      </div>
    );
  }
  return (
    <div className={(collapsed ? "compact " : "") + (menu ? "opened" : "")}>
      {menu && (
        <button
          className="scrim"
          aria-label="Close menu"
          onClick={() => toggle(false)}
        />
      )}
      <aside>
        <Brand />
        <nav>
          {modulesList.map((k, i) => {
            const Icon = iconFor(k),
              count = alerts.filter((x) => x.kind === k).length;
            return k === "Overview" ||
              can(k) ||
              (k === "Payroll" && can("Payslips")) ? (
              <React.Fragment key={k}>
                {sections[k] && <label>{sections[k]}</label>}
                <button
                  title={titles[k] || k}
                  className={page === k ? "active" : ""}
                  onClick={() => nav(k)}
                >
                  <Icon />
                  <span>
                    {k === "Payroll" && !can(k)
                      ? "My payslips"
                      : titles[k] || k}
                  </span>
                  {!!count && <em>{count}</em>}
                </button>
              </React.Fragment>
            ) : null;
          })}
        </nav>
        {can("Analytics") && (
          <button
            title="Analytics"
            className={"analyticsNav " + (page === "Analytics" ? "active" : "")}
            onClick={() => nav("Analytics")}
          >
            <ChartPie />
            <span>Analytics</span>
          </button>
        )}
        <button
          className="collapse"
          title={collapsed ? "Expand" : "Collapse"}
          onClick={() => collapse(!collapsed)}
        >
          {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
          <span>Collapse</span>
        </button>
      </aside>
      <main className="workspace">
        {data.impersonating && (
          <div className="actorBar">
            <strong>
              Viewing as {me.Name} · Changes are saved as this employee
            </strong>
            <button onClick={() => run("restore", "Team", {})}>
              Return to Admin
            </button>
          </div>
        )}
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          {can("Leads") ? (
            <div className="search global">
              <Search />
              <input
                placeholder="Search leads by name, mobile, city…"
                value={query}
                onChange={(e) => lookup(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    nav("Leads");
                    find(query);
                  }
                  if (e.key === "Escape") lookup("");
                }}
              />
              {query && (
                <>
                  <button aria-label="Clear" onClick={() => lookup("")}>
                    <X />
                  </button>
                  <div className="matches">
                    {leads
                      .filter((x) => matches(x, query))
                      .slice(0, 6)
                      .map((x) => (
                        <button
                          key={x.id}
                          onClick={() => {
                            lookup("");
                            preview(x);
                          }}
                        >
                          {x.Customer}
                          <small>
                            {x.City} · {x.Phone}
                          </small>
                        </button>
                      ))}
                    <button
                      onClick={() => {
                        nav("Leads");
                        find(query);
                      }}
                    >
                      View matching leads <ChevronRight />
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <strong>{co.Name}</strong>
          )}
          <div className="tools">
            <button title="Refresh" onClick={() => run("load")}>
              <RefreshCw />
            </button>
            <button
              title="Needs attention"
              onClick={() => {
                nav("Overview");
                requestAnimationFrame(() =>
                  document.getElementById("records")?.scrollIntoView(),
                );
              }}
            >
              <Bell />
              {!!alerts.length && <i />}
            </button>
            <div className="person">
              <span className="avatar">{initials(me.Name)}</span>
              <div>
                {me.Name}
                <small>
                  {staff
                    ? "Employee" +
                      (get(me.Role) ? " · " + get(me.Role).Name : "")
                    : "Admin · Owner"}
                </small>
              </div>
            </div>
            <button title="Sign out" onClick={() => run("logout")}>
              <LogOut />
            </button>
          </div>
        </header>
        <article>
          {data.demo && (
            <div className="demoBar">
              Demo workspace · Changes reset on restart · Messaging off
            </div>
          )}
          {overview && demoAvailable && (
            <a href={demoURL}>Open demo workspace</a>
          )}
          <div className="line title">
            <div>
              <h1>
                {overview
                  ? "Welcome, " + me.Name
                  : page === "Payroll" && !can(page)
                    ? "My payslips"
                    : titles[page] || page}
              </h1>
              <small>
                {overview
                  ? date + " · " + co.Name
                  : team
                    ? "Team directory, access and monthly pay"
                    : sales
                      ? "Track enquiries from first contact to installation"
                      : co.Name + " · " + me.Panel + " panel"}
              </small>
            </div>
            {!["Analytics", "Reports", "Followups"].includes(page) &&
              can(overview ? "Leads" : page) && (
                <button
                  className="primary"
                  onClick={() =>
                    page === "Company"
                      ? start(page, co)
                      : start(overview ? "Leads" : page)
                  }
                >
                  {page === "Company" ? <Settings /> : <Plus />}
                  {page === "Company"
                    ? "Edit profile"
                    : overview
                      ? "New lead"
                      : "Add " + names[page]}
                </button>
              )}
          </div>
          {error && !form && <p className="error">{error}</p>}
          {overview && (
            <>
              {staff && !permissions(me, rows).length && (
                <section>
                  No features assigned yet. The owner can grant access in
                  Employees.
                </section>
              )}
              <div className="cards">
                {[
                  "Leads",
                  "Visits",
                  "Complaints",
                  "Warranties",
                  "Expenses",
                  "Stock",
                  "Installations",
                  "Quotes",
                  "Assignments",
                  "Challans",
                  "Payments",
                  "Payroll",
                ]
                  .filter(can)
                  .slice(0, 4)
                  .map((k) => {
                    const Icon = iconFor(k);
                    return (
                      <button key={k} onClick={() => nav(k)}>
                        <Icon />
                        <span>{titles[k] || k}</span>
                        <b>{list(k).length}</b>
                        <small>
                          {metrics[k] ||
                            alerts.filter((x) => x.kind === k).length +
                              " need attention"}
                        </small>
                      </button>
                    );
                  })}
              </div>
              {can("Leads") && (
                <section className="sales">
                  <div className="line">
                    <h3>Sales pipeline</h3>
                    <button className="link" onClick={() => nav("Leads")}>
                      All leads <ChevronRight />
                    </button>
                  </div>
                  <div className="pipeline">
                    {stages.map((s) => {
                      const count = leads.filter((x) => x.Stage === s).length;
                      return (
                        <button
                          key={s}
                          onClick={() => {
                            nav("Leads");
                            filterStage(s);
                          }}
                        >
                          {s}
                          <b>{count}</b>
                          <span>
                            <i
                              style={{
                                width:
                                  (count / Math.max(1, leads.length)) * 100 +
                                  "%",
                              }}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
          {page === "Complaints" && (
            <section className="notice">
              <a href={data.url} target="_blank">
                Open public complaint form ↗
              </a>{" "}
              <button onClick={() => navigator.clipboard.writeText(data.url)}>
                Copy link
              </button>{" "}
              <a href="/qr" target="_blank">
                View QR
              </a>
            </section>
          )}
          {page === "Expenses" && (
            <section className="notice">
              Submitted {money(all.reduce((a, x) => a + Number(x.Amount), 0))} ·
              Awaiting review {all.filter((x) => x.Status === "Pending").length}
            </section>
          )}
          {overview && data.myStock?.length > 0 && (
            <section>
              <h3>My assigned stock</h3>
              {data.myStock.map((item: Row) => (
                <div key={item.id} className="line detail">
                  <span>
                    {item.Item}
                    <small>{item.Customer || "General assignment"}</small>
                  </span>
                  <strong>{quantity(item.Quantity, item.Unit)}</strong>
                </div>
              ))}
            </section>
          )}
          {page === "Stock" && (
            <section className="notice">
              {all.length} items ·{" "}
              {all.filter((x) => status(x) === "Low stock").length} low ·{" "}
              {all.filter((x) => +x.Quantity === 0).length} out of stock
              {can("Assignments") && (
                <button onClick={() => nav("Assignments")}>
                  Stock assignments <ChevronRight />
                </button>
              )}
              {can("Challans") && (
                <button onClick={() => nav("Challans")}>
                  Delivery challans <ChevronRight />
                </button>
              )}
            </section>
          )}
          {page === "Analytics" ? (
            can("Analytics") && <Analytics rows={rows} can={can} />
          ) : (
            <section id="records">
              <div className="line toolbar">
                <h3>
                  {overview
                    ? "Team overview"
                    : page === "Payroll" && can("Payroll")
                      ? "Payroll filters"
                      : page === "Reports"
                        ? "Report builder"
                        : filtered.length + " records"}
                </h3>
                <div className="search">
                  <Search />
                  <input
                    placeholder={
                      page === "Warranties"
                        ? "Phone, serial or customer"
                        : "Search records"
                    }
                    value={search}
                    onChange={(e) => find(e.target.value)}
                  />
                </div>
                {sales && (
                  <select
                    aria-label="Stage"
                    value={stage}
                    onChange={(e) => filterStage(e.target.value)}
                  >
                    <option value="">All stages</option>
                    {stages.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                )}
              </div>
              <Workflows
                key={page}
                {...{
                  rows,
                  items:
                    page === "Reports"
                      ? rows.filter((x) => matches(x, search))
                      : filtered,
                  search,
                  get,
                  name,
                  can,
                  canReview,
                  status,
                  preview,
                  start,
                  run,
                  page,
                  month,
                  setMonth,
                  table,
                  share,
                  claims: data.reimbursements,
                  isDemo: (x: Row) => data.demo || demo(x),
                }}
              />
            </section>
          )}
        </article>
      </main>
      {(form || doc) && (
        <Popup close={closePopup} view={form || doc?.id || ""}>
          {form ? dialog : doc && documentView(doc)}
        </Popup>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  location.pathname === "/quotation" ? <SharedQuote /> : <App />,
);
