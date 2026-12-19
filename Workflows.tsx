import React, { useState, useEffect } from "react";
import {
  Phone,
  MessageCircle,
  LayoutGrid,
  List,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { units, day, payable, type Row } from "./model";
import {
  money,
  schedule,
  progress,
  pay,
  monthStep,
  digits,
  productKey,
  metricModules,
} from "./business";
import { lines } from "./delivery";
import { Reports } from "./Reports";
export function StockInput({
  field,
  v,
  rows,
  edit,
}: {
  field: string;
  v: Row;
  rows: Row[];
  edit: (x: Row) => void;
}) {
  const stock = rows.filter((x) => x.kind === "Stock");
  const products = rows
    .filter((x) => x.kind === "Quotes")
    .flatMap((x) => JSON.parse(x.Items) as string[][])
    .filter((i) => i[4] !== "service");
  const choices = new Set(
    [
      ...stock.map((x) => x[field]),
      ...(field === "Item"
        ? [...units.split("|"), ...products.map((i) => i[0])]
        : field === "Unit"
          ? [
              "kg",
              "mtr",
              "cm",
              "panel",
              "pcs",
              "box",
              "litre",
              ...products.map((i) => i[3]),
            ]
          : []),
    ].filter(Boolean),
  );
  return (
    <>
      <input
        id={"field-" + field}
        aria-label={field}
        required={field !== "Vendor"}
        list={field + "-list"}
        placeholder="Select or type a new value"
        value={v[field] || ""}
        onChange={(e) => {
          const val = e.target.value,
            match = stock.find((s) => productKey(s.Item) === productKey(val));
          edit({
            ...v,
            [field]: val,
            ...(field === "Item" && !v.id
              ? match
                ? {
                    Unit: match.Unit,
                    Threshold: match.Threshold,
                    Vendor: match.Vendor || "",
                  }
                : {
                    Unit: products.find((i) => i[0] === val)?.[3] || "",
                    Threshold: "",
                    Vendor: "",
                  }
              : {}),
          });
        }}
      />
      <datalist id={field + "-list"}>
        {[...choices].map((k) => (
          <option key={k} value={k} />
        ))}
      </datalist>
    </>
  );
}
type Ctx = {
  search: string;
  rows: Row[];
  items: Row[];
  get: (id: string) => Row;
  name: (x: Row) => string;
  can: (k: string) => boolean;
  canReview: (x: Row) => boolean;
  status: (x: Row) => string;
  preview: (x: Row) => void;
  start: (k: string, x?: Row) => void;
  run: (a: string, k: string, x: Row) => void;
  page: string;
  month: string;
  setMonth: (m: string) => void;
  table: (items: Row[]) => React.ReactNode;
  share: (x: Row) => string;
  claims: Row[];
  isDemo: (x: Row) => boolean;
};
export function Workflows(c: Ctx) {
  const {
    page,
    items,
    rows,
    get,
    name,
    preview,
    status,
    start,
    run,
    can,
    canReview,
    month,
    setMonth,
    claims,
  } = c;
  const [tab, choose] = useState(0);
  const tabs = (...labels: string[]) => (
    <div className="wfTabs">
      {labels.map((k, i) => (
        <button key={k} aria-pressed={tab === i} onClick={() => choose(i)}>
          {k === "Cards" ? <LayoutGrid /> : k === "List" ? <List /> : null}
          {k}
        </button>
      ))}
    </div>
  );
  const list = (k: string) => rows.filter((x) => x.kind === k);
  const badge = (s: string) => (
    <span
      className={
        "badge " +
        (/Unpaid|Pending|Low|Out of|Expired|Overdue|Rejected/.test(s)
          ? "hot"
          : "")
      }
    >
      <span>{s}</span>
    </span>
  );
  const open = (x: Row, content: React.ReactNode) => (
    <button className="summary" onClick={() => preview(x)}>
      {content}
    </button>
  );
  const empty = <p className="wfEmpty">No matching records</p>;
  const grid = (rs: Row[], render: (x: Row) => React.ReactNode, style = "") => (
    <div className={"wfGrid " + style}>
      {rs.length
        ? rs.map((x) => (
            <div className="wfCard" key={x.id}>
              {render(x)}
            </div>
          ))
        : empty}
    </div>
  );
  if (page === "Reports") return <Reports {...c} />;
  if (page === "Overview") {
    const tasks = items.filter((x) => x.kind === "Leads" || x.Scheduled);
    const ranks = list("Team")
      .map((e) => ({
        e,
        n: rows.filter(
          (r) =>
            r.Engineer === e.id &&
            ["Reported", "Installed", "Resolved"].includes(r.Status),
        ).length,
      }))
      .filter((x) => x.n)
      .sort((a, b) => b.n - a.n);
    return (
      <div className="wfGrid thirds">
        {[tasks, items.filter((x) => !tasks.includes(x))].map((group, i) => (
          <div className="wfCard" key={i}>
            <h3>
              {i ? "Needs attention" : "Tasks"} · {group.length}
            </h3>
            {group.length
              ? group.map((x) => (
                  <button key={x.id} onClick={() => preview(x)}>
                    <strong>{name(x) || x.Category || x.kind}</strong>
                    <small>
                      {x.kind} ·{" "}
                      {x.Followup ||
                        x.Scheduled?.replace("T", " ") ||
                        status(x)}
                    </small>
                  </button>
                ))
              : empty}
          </div>
        ))}
        <div className="wfCard">
          <h3>Top performers</h3>
          <small>
            Completed visits, installations and complaints · all time
          </small>
          {ranks.length
            ? ranks.slice(0, 5).map(({ e, n }, i) => (
                <p key={e.id}>
                  {i + 1}. {e.Name} {badge(String(n))}
                </p>
              ))
            : empty}
        </div>
      </div>
    );
  }
  if (page === "Stock")
    return (
      <>
        <div className="stockSwitch">{tabs("Cards", "List", "Receipts")}</div>
        {tab === 1 ? (
          c.table(items)
        ) : tab === 2 ? (
          <div className="wfScroll">
            <table>
              <thead>
                <tr>
                  {["Date", "Product", "Vendor", "GRN", "Received"].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.flatMap((x) =>
                  (JSON.parse(x.Receipts || "[]") as Row[]).map((r, i) => (
                    <tr key={x.id + i}>
                      <td>{r.Date}</td>
                      <td>{x.Item}</td>
                      <td>{r.Vendor}</td>
                      <td>{r.GRN}</td>
                      <td>
                        {r.Quantity} {r.Unit || x.Unit}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        ) : (
          grid(items, (x) => (
            <>
              {open(
                x,
                <>
                  <strong>{x.Item}</strong>
                  <div>{badge(status(x))}</div>
                  <b>
                    {x.Quantity} {x.Unit}
                  </b>
                  <small>
                    Threshold {x.Threshold} · {x.Vendor || "No vendor"} ·{" "}
                    {x.GRN || "No GRN"}
                  </small>
                </>,
              )}
              <button
                onClick={() =>
                  start("Stock", {
                    Item: x.Item,
                    Unit: x.Unit,
                    Threshold: x.Threshold,
                    Vendor: x.Vendor,
                  })
                }
              >
                + Receive stock
              </button>
            </>
          ))
        )}
      </>
    );
  if (page === "Leads")
    return (
      <div className="wfScroll">
        <table>
          <thead>
            <tr>
              {[
                "Lead",
                "Phone",
                "Contact",
                "System",
                "Stage",
                "Next follow-up",
                "Assigned to",
                "Created",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.map((x) => (
              <tr key={x.id}>
                <td>
                  {open(
                    x,
                    <>
                      <strong>{x.Customer}</strong>
                      <small>{x.City}</small>
                    </>,
                  )}
                </td>
                <td>{x.Phone}</td>
                <td>
                  {c.isDemo(x) ? (
                    <span
                      className="wfActions"
                      title="Calls and messages disabled in demo"
                    >
                      <Phone />
                      <MessageCircle />
                    </span>
                  ) : (
                    <div className="wfActions">
                      <a
                        aria-label={"Call " + x.Customer}
                        href={"tel:" + x.Phone}
                      >
                        <Phone />
                      </a>
                      <a
                        aria-label={"Message " + x.Customer}
                        href={
                          "https://wa.me/" +
                          (digits(x.Phone).length === 10 ? "91" : "") +
                          digits(x.Phone)
                        }
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle />
                      </a>
                    </div>
                  )}
                </td>
                <td>{x.Equipment}</td>
                <td>{badge(x.Stage)}</td>
                <td>
                  <div className="followDate">
                    {schedule(x) === "Done" ? "Done" : x.Followup || "—"}
                    {x.Followup && schedule(x) !== "Done" && (
                      <button
                        onClick={() => run("follow", "Leads", { id: x.id })}
                      >
                        Mark done
                      </button>
                    )}
                  </div>
                </td>
                <td>{get(x.Assigned)?.Name || "—"}</td>
                <td>{x.created?.slice(0, 10)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && empty}
      </div>
    );
  if (page === "Followups")
    return (
      <div className="wfGrid follow">
        {["Today", "Overdue", "Upcoming", "Done", "Unscheduled"].map((k) => {
          const group = items
            .filter((x) => schedule(x) === k)
            .sort((a, b) => a.Followup?.localeCompare(b.Followup));
          return (
            <div key={k}>
              <h3>
                {k} · {group.length}
              </h3>
              {group.map((x) => (
                <div className="wfCard" key={x.id}>
                  {open(
                    x,
                    <>
                      <strong>{x.Customer}</strong>
                      <small>
                        {x.Phone} · {x.DoneOn || x.Followup}
                      </small>
                      <small>{get(x.Assigned)?.Name}</small>
                    </>,
                  )}
                  {k !== "Done" && (
                    <button
                      onClick={() => run("follow", "Leads", { id: x.id })}
                    >
                      Mark done
                    </button>
                  )}
                  {x.Stage !== "Completed" && (
                    <button
                      onClick={() =>
                        start("Reschedule", { id: x.id, Followup: day() })
                      }
                    >
                      Reschedule
                    </button>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    );
  if (page === "Visits")
    return (
      <>
        {tabs("Scheduled", "Reports")}
        {grid(
          items.filter((x) => x.Status === (tab ? "Reported" : "Scheduled")),
          (x) => (
            <>
              {open(
                x,
                <>
                  <small>
                    SV-{x.id.slice(0, 6)} · {x.Scheduled.replace("T", " ")}
                  </small>
                  <strong>{name(x)}</strong>
                  <span>{x.Location}</span>
                  <small>
                    {get(x.Engineer)?.Name} ·{" "}
                    {x.GPS ? "Checked in" : "GPS pending"} ·{" "}
                    {x.Photo ? "Photo attached" : "Photo pending"}
                  </small>
                </>,
              )}
              {!tab && (
                <button
                  className="primary"
                  onClick={() =>
                    start(page, {
                      ...x,
                      Status: "Reported",
                      "Visited at": new Date()
                        .toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" })
                        .slice(0, 16)
                        .replace(" ", "T"),
                    })
                  }
                >
                  Start report
                </button>
              )}
            </>
          ),
          "pairs",
        )}
      </>
    );
  if (page === "Challans")
    return (
      <>
        {tabs("Delivery challans", "History")}
        {tab ? (
          <div className="timeline">
            {items
              .flatMap((x) => [x, ...(JSON.parse(x.History || "[]") as Row[])])
              .sort((a, b) =>
                (b.EditedAt || b.created).localeCompare(
                  a.EditedAt || a.created,
                ),
              )
              .map((x, i) => (
                <details key={i}>
                  <summary>
                    {(x.EditedAt || x.created).slice(0, 16).replace("T", " ")} ·
                    #{x.id.slice(0, 6)} · {name(x)} ·{" "}
                    {get(x.EditedBy || x.by)?.Name} · {x.PaymentAtIssue}
                  </summary>
                  {x.Driver} · {x["Vehicle number"]} · {x["Vehicle model"]} ·{" "}
                  {x.Exception}{" "}
                  {lines(x).map((l, j) => (
                    <p key={j}>
                      {l.Description || get(l.Item)?.Item} · {l.Quantity}{" "}
                      {l.Unit}
                    </p>
                  ))}
                </details>
              ))}
          </div>
        ) : (
          grid(
            items,
            (x) =>
              open(
                x,
                <>
                  <small>
                    DC-{x.id.slice(0, 6)} · {x.Date}
                  </small>
                  <strong>
                    {name(x)} · {lines(x).length} items
                  </strong>
                  <div>
                    {badge(x.PaymentAtIssue || "Issued")} {x.Exception}
                  </div>
                  <small>
                    {x.Driver} · {x["Vehicle number"]} · {x["Vehicle model"]}
                  </small>
                </>,
              ),
            "pairs",
          )
        )}
      </>
    );
  if (page === "Expenses")
    return grid(
      items,
      (x) => (
        <>
          {open(
            x,
            <>
              <strong>
                {get(x.by)?.Name} · {money(x.Amount)}
              </strong>
              <span>
                {x.Category} · {x.Description}
              </span>
              <small>
                {x.Date} · {name(x)}
              </small>
              <div>{badge(x.Status)}</div>
            </>,
          )}
          {canReview(x) && ["Pending", "Rejected"].includes(x.Status) && (
            <div className="wfActions">
              <button
                className="primary"
                onClick={() =>
                  start("Review", {
                    id: x.id,
                    Status: "With salary",
                    Payout: x.Mode,
                  })
                }
              >
                {x.Status === "Rejected"
                  ? "Approve after rejection"
                  : "Approve"}
              </button>
              {x.Status === "Pending" && (
                <button
                  aria-label="Reject expense"
                  onClick={() =>
                    run("review", page, {
                      id: x.id,
                      Status: "Rejected",
                      Payout: x.Mode,
                    })
                  }
                >
                  <X />
                </button>
              )}
            </div>
          )}
        </>
      ),
      "stack",
    );
  if (page === "Quotes")
    return grid(
      items,
      (x) => (
        <>
          {open(
            x,
            <>
              <strong>
                {name(x)} · {money(payable(x))}
              </strong>
              <small>
                #{x.id.slice(0, 6)} · {x.Date} · GST {x.Tax}% · Warranty{" "}
                {x.Warranty || "—"}
              </small>
              <div>
                {badge(status(x))} {x.State}{" "}
                {x.Seen ? (
                  <span className="seen">
                    <CheckCheck /> Link opened
                  </span>
                ) : x.ShareToken ? (
                  " · Link unopened"
                ) : (
                  ""
                )}
              </div>
            </>,
          )}
          {x.ShareToken ? (
            <div className="wfActions">
              <select
                aria-label="Buying decision"
                value={x.Decision}
                onChange={(e) =>
                  run("decision", page, { id: x.id, Decision: e.target.value })
                }
              >
                {["Undecided", "Buying", "Not buying"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
              <button
                onClick={() =>
                  navigator.clipboard
                    ? navigator.clipboard
                        .writeText(c.share(x))
                        .catch(() => prompt("Copy link", c.share(x)))
                    : prompt("Copy link", c.share(x))
                }
              >
                Copy link
              </button>
            </div>
          ) : (
            <button onClick={() => start(page, x)}>Edit draft</button>
          )}
        </>
      ),
      "stack",
    );
  if (page === "Targets")
    return grid(items, (x) => {
      const n = progress(x, rows);
      return open(
        x,
        <>
          <small>
            {name(x)} · {x.Month}
          </small>
          <strong>{x.KRA}</strong>
          {x.KPI}
          {x.KPI === "Custom" || can(metricModules[x.KPI]) ? (
            <>
              <progress value={n} max={+x.Target} />
              {n} / {x.Target}
            </>
          ) : (
            "Source access required"
          )}
        </>,
      );
    });
  if (page === "Payroll" && can("Payroll")) {
    const paid = items.filter((x) => x.Month === month);
    const searched = (r: Row) =>
      !c.search.trim() ||
      (
        (get(r.Employee)?.Name || r.Name || "") +
        " " +
        (r.Month || "") +
        " " +
        (r.Notes || "")
      )
        .toLowerCase()
        .includes(c.search.trim().toLowerCase());
    const people = list("Team").filter(
      (e) =>
        (searched(e) || paid.some((p) => p.Employee === e.id)) &&
        e.Panel === "Employee" &&
        (paid.some((r) => r.Employee === e.id) ||
          (e.Access === "Active" &&
            (!e.Joined || e.Joined.slice(0, 7) <= month) &&
            !list("Payroll").some(
              (r) => r.Employee === e.id && r.Month === month,
            ))),
    );
    const cfg = list("PaySettings")[0];
    const totals = (key: string) =>
      money(
        paid.reduce(
          (a, x) =>
            a +
            Number(x[key] || (["Gross", "Net"].includes(key) ? x.Salary : 0)),
          0,
        ),
      );
    return (
      <>
        <div className="wfActions">
          {tabs("Monthly", "Advances", "Settings")}
          <button
            aria-label="Previous month"
            onClick={() => setMonth(monthStep(month, -1))}
          >
            <ChevronLeft />
          </button>
          <input
            aria-label="Payroll month"
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
          <button
            aria-label="Next month"
            onClick={() => setMonth(monthStep(month, 1))}
          >
            <ChevronRight />
          </button>
        </div>
        {tab === 2 ? (
          <div className="wfEmpty">
            {cfg?.Basis} · {money(cfg?.Rate)} per OT hour{" "}
            <button onClick={() => start("PaySettings", cfg)}>
              Edit settings
            </button>
          </div>
        ) : tab === 1 ? (
          <>
            <button onClick={() => start("Advances")}>Add advance</button>
            {grid(
              list("Advances").filter((x) => x.Month === month && searched(x)),
              (x) =>
                open(
                  x,
                  <>
                    {name(x)} · {money(x.Amount)} · {x.Date} · {x.Mode}
                  </>,
                ),
            )}
          </>
        ) : (
          <>
            <div className="wfTabs">
              {[
                "Employees " + people.length,
                "Paid " + paid.length,
                "Gross " + totals("Gross"),
                "Deductions " + totals("Deductions"),
                "Advances applied " + totals("Advance"),
                "Net payout " + totals("Net"),
                "With expenses " + totals("Total"),
              ].map((t) => (
                <b key={t}>{t}</b>
              ))}
            </div>
            <div className="wfScroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Employee",
                      "Days worked",
                      "OT h",
                      "Incentives",
                      "Gross",
                      "Deductions",
                      "Advance",
                      "Net pay",
                      "Expenses",
                      "Final payout",
                    ].map((s) => (
                      <th key={s}>{s}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {people.map((e) => {
                    const x = paid.find((r) => r.Employee === e.id),
                      draft = {
                        Employee: e.id,
                        Salary: e.Salary,
                        Month: month,
                      },
                      p = pay(draft, rows, claims);
                    return (
                      <tr key={e.id}>
                        <td>
                          {x ? (
                            open(
                              x,
                              <>
                                <strong>{e.Name}</strong>
                                {badge("Paid")}
                              </>,
                            )
                          ) : (
                            <button onClick={() => start("Payroll", draft)}>
                              {e.Name}
                              <small>Estimate · Pay</small>
                            </button>
                          )}
                        </td>
                        <td>{x?.Days || "—"}</td>
                        <td>{x?.OT || "—"}</td>
                        {[
                          x?.Incentives || 0,
                          x?.Gross || x?.Salary || p.gross,
                          x?.Deductions || 0,
                          x?.Advance || (x ? 0 : p.advance),
                          x?.Net || x?.Salary || p.net,
                          x ? +x.Total - Number(x.Net || x.Salary) : p.expenses,
                          x?.Total || p.total,
                        ].map((n, i) => (
                          <td key={i}>{money(n)}</td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="wfEmpty">
              Totals reflect recorded payments. Estimates use full monthly pay
              and eligible claims through today. Enter worked days and overtime
              when paying.
            </p>
          </>
        )}
      </>
    );
  }
  return c.table(items);
}
export function SharedQuote() {
  const [q, set] = useState<any>();
  useEffect(() => {
    fetch("/quotation/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: location.hash.slice(1) }),
    })
      .then((r) => r.json())
      .then(set)
      .catch(() => set(null));
  }, []);
  return (
    <div className="shared">
      {q ? (
        <>
          {q.logo && <img src={q.logo} />}
          <h1>{q.company}</h1>
          {q.address} · {q.phone}
          <h2>
            Quotation #{q.id} · {q.customer}
          </h2>
          {q.date}
          <table>
            <tbody>
              {q.items.map(([s, n, r, u]: string[], i: number) => (
                <tr key={i}>
                  <td>{s}</td>
                  <td>
                    {n} {u}
                  </td>
                  <td>{money(r)}</td>
                  <td>{money(+r * +n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>
            Including {q.tax}% GST · {money(q.total)}
          </h2>
          <p>{q.warranty && "Warranty · " + q.warranty}</p>
          <p>{q.terms}</p>
          {q.bank && <img alt="Bank QR" src={q.bank} />}
          {q.signature && <img alt="Signature" src={q.signature} />}
          <p>{q.footer}</p>
          <button className="controls" onClick={() => window.print()}>
            Print / Save PDF
          </button>
        </>
      ) : q === null ? (
        "Quotation unavailable"
      ) : (
        "Loading quotation…"
      )}
    </div>
  );
}
