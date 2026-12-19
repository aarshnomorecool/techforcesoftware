import React, { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Scale, Receipt } from "lucide-react";
import { stages, type Row } from "./model";
import { cashflow } from "./cashflow";
import "./analytics.css";
const colors = [
  "#198778",
  "#eca04a",
  "#567bb9",
  "#9474b9",
  "#d76965",
  "#59b4c2",
  "#7c9251",
];
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
const short = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n / 100);
const month = (m: string) =>
  new Date(m + "-01").toLocaleDateString("en-GB", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
function Pie({
  title,
  values,
  count = false,
}: {
  title: string;
  values: Record<string, number>;
  count?: boolean;
}) {
  const entries = Object.entries(values).filter(([, v]) => v > 0);
  const total = entries.reduce((a, [, v]) => a + v, 0);
  const fmt = count ? String : money;
  let pct = 0;
  const slices = entries
    .map(([, v], i) => {
      const at = pct;
      pct += (100 * v) / total;
      return colors[i % colors.length] + " " + at + "% " + pct + "%";
    })
    .join(",");
  return (
    <section className="piePanel">
      <h3>{title}</h3>
      {!total ? (
        <p className="empty">No records to display</p>
      ) : (
        <div className="pieBody">
          <div
            className="ring"
            style={{ background: "conic-gradient(" + slices + ")" }}
          >
            <div>
              <small>Total</small>
              <strong>{fmt(total)}</strong>
            </div>
          </div>
          <div>
            {entries.map(([key, v], i) => (
              <div key={key} className="legendRow">
                <i style={{ background: colors[i % colors.length] }} />
                <span>{key}</span>
                <b>{fmt(v)}</b>
                <small>
                  {v / total < 0.001
                    ? "<0.1"
                    : Number(((100 * v) / total).toFixed(1))}
                  %
                </small>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
export function Analytics({
  rows,
  can,
}: {
  rows: Row[];
  can: (k: string) => boolean;
}) {
  const [period, setPeriod] = useState(6),
    [selected, choose] = useState("");
  const { months, income, out, expenses, modes, spend, estimated } = cashflow(
    rows,
    period,
    can,
  );
  const incoming = can("Payments"),
    outgoing = can("Payroll") || can("ReviewExpenses");
  const complete = incoming && can("Payroll") && can("ReviewExpenses");
  const peak = Math.max(100, ...months.flatMap((m) => [m.income, m.out]));
  const current =
    months.find((m) => m.month === selected) || months[months.length - 1];
  const leads = rows.filter((r) => r.kind === "Leads");
  const pipeline = Object.fromEntries(
    stages.map((s) => [s, leads.filter((x) => x.Stage === s).length]),
  );
  const metrics = [
    { label: "Money in", value: income, icon: ArrowDownLeft, show: incoming },
    {
      label: complete ? "Money out" : "Visible payouts",
      value: out,
      icon: ArrowUpRight,
      show: outgoing,
    },
    {
      label: "Net cash flow",
      value: income - out,
      icon: Scale,
      show: complete,
    },
    {
      label: "Paid reimbursements",
      value: expenses,
      icon: Receipt,
      show: outgoing,
    },
  ].filter((x) => x.show);
  return (
    <div className="reports">
      {metrics.length > 0 && (
        <>
          <div className="line period">
            <div>
              <strong>
                {month(months[0].month)} –{" "}
                {month(months[months.length - 1].month)}
              </strong>
              <small>Recorded transactions through today</small>
            </div>
            <select
              aria-label="Reporting period"
              value={period}
              onChange={(e) => {
                setPeriod(Number(e.target.value));
                choose("");
              }}
            >
              {[3, 6, 12].map((n) => (
                <option key={n} value={n}>
                  Last {n} months
                </option>
              ))}
            </select>
          </div>
          <div className="reportStats">
            {metrics.map(({ label, value, icon: Icon }) => (
              <section key={label}>
                <Icon />
                <span>{label}</span>
                <b className={value < 0 ? "negative" : ""}>{money(value)}</b>
              </section>
            ))}
          </div>
          <section className="flow">
            <div className="line">
              <h3>Monthly cash flow</h3>
              <div className="keys">
                {incoming && (
                  <span>
                    <i />
                    Money in
                  </span>
                )}
                {outgoing && (
                  <span>
                    <i className="out" />
                    Money out
                  </span>
                )}
              </div>
            </div>
            <div className="plotArea">
              <div className="axis">
                {[4, 3, 2, 1, 0].map((n) => (
                  <span key={n}>{short((peak * n) / 4)}</span>
                ))}
              </div>
              <div className="bars">
                {months.map((m) => (
                  <button
                    key={m.month}
                    aria-pressed={m === current}
                    onClick={() => choose(m.month)}
                    title={[
                      month(m.month),
                      incoming && "In " + money(m.income),
                      outgoing && "Out " + money(m.out),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  >
                    <div>
                      {incoming && (
                        <i style={{ height: (100 * m.income) / peak + "%" }} />
                      )}
                      {outgoing && (
                        <i
                          className="out"
                          style={{ height: (100 * m.out) / peak + "%" }}
                        />
                      )}
                    </div>
                    <span>{month(m.month)}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="readout" aria-live="polite">
              <strong>{month(current.month)}</strong>
              {incoming && (
                <span>
                  In <b>{money(current.income)}</b>
                </span>
              )}
              {outgoing && (
                <span>
                  Out <b>{money(current.out)}</b>
                </span>
              )}
              {complete && (
                <span>
                  Net <b>{money(current.income - current.out)}</b>
                </span>
              )}
            </div>
            <small>
              {!complete && "Only permitted transaction types are included. "}
              {outgoing &&
                "Paid claims are counted once. Pending and rejected claims are excluded. "}
              {estimated &&
                "Older claims without a payment date use the expense date."}
            </small>
          </section>
          <div className="pieGrid">
            {incoming && (
              <Pie title="Collections by payment method" values={modes} />
            )}
            {outgoing && <Pie title="Payouts by category" values={spend} />}
          </div>
        </>
      )}
      {can("Leads") && (
        <div className="pieGrid">
          <Pie
            title="Current lead stages · all leads"
            values={pipeline}
            count
          />
          <Pie
            title="Equipment demand · all leads"
            values={leads.reduce<Record<string, number>>((a, l) => {
              a[l.Equipment] = (a[l.Equipment] || 0) + 1;
              return a;
            }, {})}
            count
          />
        </div>
      )}
      {!metrics.length && !can("Leads") && (
        <section>
          Ask the owner for access to sales or finance data to view these
          charts.
        </section>
      )}
    </div>
  );
}
