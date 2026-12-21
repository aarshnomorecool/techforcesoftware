import React, { useState } from "react";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { mode, day, type Row } from "./model";
import { monthStep, money, schedule } from "./business";

type Props = {
  rows: Row[];
  get: (id: string) => Row;
  preview: (r: Row) => void;
  balance: (q: Row) => number;
};
const fmt = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const status = (q: Row) =>
  q.PaymentState === "Partial" ? "Partially paid" : q.PaymentState;
export function Receipts({
  rows,
  get,
  preview,
  balance,
  start,
}: Props & { start: (k: string, x: Row) => void }) {
  const [query, search] = useState(""),
    [method, filter] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [state, choose] = useState("");
  const invoices = rows.filter(
    (r) =>
      r.kind === "Quotes" && r.State !== "Draft" && r.Decision !== "Not buying",
  );
  const match = (q: Row, p?: Row) =>
    [
      get(q.Lead)?.Customer,
      get(q.Lead)?.Phone,
      get(q.Lead)?.Code,
      q.id,
      p?.ReceiptNo,
      p?.Reference,
      p && get(p.by)?.Name,
    ].some((v) => v?.toLowerCase().includes(query.trim().toLowerCase()));
  const receipts = rows
    .filter(
      (p) =>
        p.kind === "Payments" &&
        get(p.Quote) &&
        match(get(p.Quote), p) &&
        (!state || status(get(p.Quote)) === state) &&
        (!method || method === p.Mode) &&
        (!from || p.Date >= from) &&
        (!to || p.Date <= to),
    )
    .sort((a, b) => b.Date.localeCompare(a.Date));
  const accounts = invoices.filter(
    (q) => match(q) && (!state || state === status(q)),
  );
  return (
    <div className="collections">
      <div className="buckets">
        {["Paid", "Partially paid", "Unpaid"].map((s) => {
          const group = invoices.filter((q) => status(q) === s);
          return (
            <button
              key={s}
              aria-pressed={state === s}
              onClick={() => choose(state === s ? "" : s)}
            >
              <span>{s}</span>
              <b>{group.length}</b>
              <small>
                {s === "Paid"
                  ? "Settled quotations"
                  : money(group.reduce((n, q) => n + balance(q), 0)) +
                    " outstanding"}
              </small>
            </button>
          );
        })}
      </div>
      <div className="payFilters">
        <label>
          Search
          <input
            type="search"
            placeholder="Customer, receipt, collector…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <label>
          Payment mode
          <select value={method} onChange={(e) => filter(e.target.value)}>
            <option value="">All modes</option>
            {mode.split("|").map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
        <label>
          From
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          To
          <input
            type="date"
            min={from}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            search("");
            filter("");
            setFrom("");
            setTo("");
            choose("");
          }}
        >
          Reset
        </button>
      </div>
      {from && to && from > to && (
        <p role="alert">End date must be on or after the start date.</p>
      )}
      {(state || query) && accounts.length > 0 && (
        <section className="accountList">
          <h3>{state || "Matching"} quotations</h3>
          {accounts.map((q) => (
            <div key={q.id} className="line">
              <strong>{get(q.Lead)?.Customer}</strong>
              <small>
                #{q.id.slice(0, 6)} · {status(q)}
              </small>
              <span>{money(balance(q))} due</span>
              {balance(q) > 0 && (
                <button onClick={() => start("Payments", { Quote: q.id })}>
                  Collect balance
                </button>
              )}
            </div>
          ))}
        </section>
      )}
      <section className="receiptBook">
        <div className="line">
          <h3>Receipts · {receipts.length}</h3>
          <strong>
            {money(receipts.reduce((n, p) => n + Number(p.Amount), 0))}{" "}
            collected
          </strong>
        </div>
        <table>
          <thead>
            <tr>
              {[
                "Receipt no.",
                "Date",
                "Customer",
                "Mode",
                "Collected by",
                "Amount",
              ].map((k) => (
                <th key={k}>{k}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {receipts.map((p) => {
              const collector = get(p.by);
              return (
                <tr key={p.id}>
                  <td>
                    <button className="summary" onClick={() => preview(p)}>
                      {p.ReceiptNo}
                    </button>
                  </td>
                  <td>{fmt(p.Date)}</td>
                  <td>
                    {get(get(p.Quote).Lead)?.Customer}
                    <small>{status(get(p.Quote))}</small>
                  </td>
                  <td>
                    {p.Mode}
                    <small>{p.Reference}</small>
                  </td>
                  <td>
                    {collector?.Name}
                    <small>
                      {collector?.RoleName ||
                        get(collector?.Role)?.Name ||
                        collector?.Panel}
                    </small>
                  </td>
                  <td>{money(+p.Amount)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!receipts.length && <p>No receipts match these filters.</p>}
      </section>
    </div>
  );
}

export function GPSPoint({
  value,
  address,
  change,
}: {
  value: string;
  address: string;
  change: (s: string) => void;
}) {
  const [coords, stamp, place] = value.split(" · ");
  const [message, set] = useState("");
  async function lookup() {
    const [lat, lon] = coords.split(",").map(Number);
    set("Looking up address…");
    try {
      const res = await fetch(
        "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
          lat +
          "&lon=" +
          lon,
        { signal: AbortSignal.timeout(9000) },
      );
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!data.display_name) throw Error();
      change([coords, stamp, data.display_name].join(" · "));
      set("");
    } catch {
      set("Address unavailable. Check the site address or open the map.");
    }
  }
  return (
    <div className="geo">
      <strong>{place || "Site address · " + address}</strong>
      <small>
        {coords} · {stamp}
      </small>
      <a
        target="_blank"
        rel="noreferrer"
        href={
          "https://www.google.com/maps/search/?api=1&query=" +
          encodeURIComponent(coords)
        }
      >
        <MapPin />
        View map
      </a>
      {!place && (
        <button
          disabled={message.startsWith("Looking")}
          type="button"
          onClick={lookup}
        >
          Look up GPS address via OpenStreetMap
        </button>
      )}{" "}
      {message}
      {place && <small>© OpenStreetMap contributors</small>}
    </div>
  );
}

type Event = {
  date: string;
  time: string;
  type: string;
  customer: string;
  details: string;
  person: string;
  place: string;
  r: Row;
};
export function CalendarView({
  rows,
  get,
  preview,
  balance,
  start,
  user,
  collect,
}: Props & {
  collect?: (q: Row) => void;
  start?: (k: string, x: Row) => void;
  user: string;
}) {
  const [selected, pick] = useState(day()),
    [filter, choose] = useState(""),
    [query, search] = useState("");
  const month = selected.slice(0, 7),
    first = new Date(month + "-01"),
    offset = first.getUTCDay();
  const days = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  const all: Event[] = [];
  for (const r of rows) {
    const lead = r.kind === "Leads" ? r : get(r.Lead || get(r.Quote)?.Lead);
    const add = (
      type: string,
      datetime: string,
      details: string,
      person = get(r.Assigned || r.Engineer || r.Employee || r.by)?.Name,
    ) => {
      if (!datetime) return;
      all.push({
        date: datetime.slice(0, 10),
        time: datetime.slice(11, 16),
        type,
        customer: lead?.Customer || r.Customer || get(r.Item)?.Item || "",
        details,
        person,
        place:
          r.Location ||
          [lead?.Address, lead?.City || r.City].filter(Boolean).join(", "),
        r,
      });
    };
    switch (r.kind) {
      case "Leads":
        if (schedule(r) !== "Done")
          add(
            "Follow-up",
            r.Followup,
            [r.Equipment, r.Notes].filter(Boolean).join(" · "),
          );
        break;
      case "Tasks":
        if (r.Status !== "Cancelled")
          add(
            r.Type,
            r.Scheduled,
            [r.Status, r.Title, r.Details].filter(Boolean).join(" · "),
          );
        break;
      case "Visits":
        add(
          "Site visit",
          r["Visited at"] || r.Scheduled,
          [r.Status, r.Requirements].join(" · "),
        );
        break;
      case "Installations":
        add(
          "Installation",
          r.Scheduled,
          [r.Status, r.Requirements].join(" · "),
        );
        break;
      case "Challans":
        add(
          "Delivery",
          r.Date,
          [r["Vehicle number"], r.Recipient].join(" · "),
          r.Driver,
        );
        break;
      case "Balance":
      case "Quotes":
        if (r.State !== "Draft" && r.Decision !== "Not buying") {
          if (r.kind === "Quotes")
            add(
              r.Decision === "Buying" ||
                ["Paid", "Partial"].includes(r.PaymentState)
                ? "Order"
                : "Quotation",
              r.Date,
              "#" + r.id.slice(0, 6) + " · " + status(r),
            );
          if (balance(r) > 0)
            add(
              "Payment due",
              r.Due,
              money(balance(r)) + " outstanding",
              get(lead?.Assigned)?.Name,
            );
        }
        break;
      case "Payments":
        add(
          "Payment received",
          r.Date,
          [r.ReceiptNo, money(+r.Amount), r.Mode].join(" · "),
        );
        break;
      case "Assignments":
        add("Stock assignment", r.Date, get(r.Item)?.Item + " × " + r.Quantity);
        break;
      case "Complaints":
        add(
          "Complaint",
          r.created?.slice(0, 10),
          r.Status + " · " + r.Description,
        );
        break;
      case "Targets":
        if (r.Month)
          add(
            "Target",
            new Date(Date.parse(monthStep(r.Month, 1) + "-01") - 86400000)
              .toISOString()
              .slice(0, 10),
            r.KPI + " · " + r.Target,
          );
        break;
      case "Warranties":
        add("Warranty expiry", r.Expiry, r.Equipment + " · " + r.Serial);
        break;
    }
  }
  const events = all
    .filter(
      (e) =>
        (!filter || filter === e.type) &&
        [e.customer, e.details, e.place, e.person, e.type]
          .join(" ")
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => a.time.localeCompare(b.time));
  const agenda = events.filter((e) => e.date === selected);
  const tone = (e: Event) =>
    e.type === "Payment due" || e.type === "Complaint"
      ? "dueEvent"
      : e.type === "Payment received"
        ? "cashEvent"
        : e.type === "Follow-up"
          ? "taskEvent"
          : "fieldEvent";
  return (
    <section className="planner">
      <div className="calendarTools">
        {start && (
          <button
            className="primary"
            onClick={() =>
              start("Tasks", { Scheduled: selected + "T10:00", Assigned: user })
            }
          >
            Add task or appointment
          </button>
        )}
        <button
          aria-label="Previous month"
          onClick={() => pick(monthStep(month, -1) + "-01")}
        >
          <ChevronLeft />
        </button>
        <h3>
          {first.toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
          })}
        </h3>
        <button
          aria-label="Next month"
          onClick={() => pick(monthStep(month, 1) + "-01")}
        >
          <ChevronRight />
        </button>
        <button onClick={() => pick(day())}>Today</button>
        <input
          type="date"
          aria-label="Jump to date"
          value={selected}
          onChange={(e) => e.target.value && pick(e.target.value)}
        />
        <select
          aria-label="Event type"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">All events</option>
          {[...new Set(all.map((e) => e.type))].sort().map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <input
          placeholder="Search calendar"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="plannerLayout">
        <div className="tiles">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <b key={d}>{d}</b>
          ))}
          {Array.from(
            { length: Math.ceil((offset + days) / 7) * 7 },
            (_, i) => {
              const n = i - offset + 1;
              if (n < 1 || n > days) return <span key={i} />;
              const date = month + "-" + String(n).padStart(2, "0"),
                list = events.filter((e) => e.date === date);
              return (
                <button
                  key={i}
                  aria-label={fmt(date) + " · " + list.length + " events"}
                  aria-pressed={date === selected}
                  className={date === day() ? "now" : ""}
                  onClick={() => pick(date)}
                >
                  <b>{n}</b>
                  {list.slice(0, 2).map((e, j) => (
                    <span key={j} className={tone(e)}>
                      {e.time} {e.type}
                    </span>
                  ))}
                  {list.length > 2 && <em>+{list.length - 2} more</em>}
                </button>
              );
            },
          )}
        </div>
        <div className="dayPlan">
          <h3>
            {fmt(selected)} · {agenda.length}
          </h3>
          {!agenda.length && <p>No events for this date.</p>}
          {agenda.map((e, i) => (
            <button
              key={i}
              onClick={() =>
                e.type === "Payment due" && collect
                  ? collect(e.r)
                  : preview(e.r)
              }
            >
              <span className={tone(e)}>
                {e.time} {e.type}
              </span>
              <strong>{e.customer}</strong>
              <div>{e.details}</div>
              <small>{e.person}</small>
              {e.place && (
                <small>
                  <MapPin />
                  {e.place}
                </small>
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
