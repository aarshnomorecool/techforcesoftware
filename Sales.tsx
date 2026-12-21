import { Spreadsheet } from "./Related";
import React, { useState } from "react";
import {
  Phone,
  MessageCircle,
  Columns3,
  List,
  MapPin,
  UserPlus,
  CalendarClock,
  FileText,
  IndianRupee,
  Truck,
  Wrench,
  BadgeCheck,
  ArrowLeft,
  Check,
  Navigation,
  ArrowRight,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { day, payable, type Row } from "./model";
import { schedule, digits, money } from "./business";
import { demo as fake } from "./samples";
const steps = [
  "New",
  "Follow-up",
  "Visit",
  "Quotation",
  "Payment",
  "Dispatch",
  "Installation",
  "Completed",
];
const symbols = [
  UserPlus,
  Phone,
  MapPin,
  FileText,
  IndianRupee,
  Truck,
  Wrench,
  BadgeCheck,
];
export const leadStage = (x: Row) =>
  x.Stage === "Lead" ? (x.Contacted ? "Follow-up" : "New") : x.Stage;
const active = (x: Row) => !["Lost", "Completed"].includes(x.Stage);
type Base = {
  admin: boolean;
  sop: number;
  rows: Row[];
  get: (id: string) => Row;
  can: (k: string) => boolean;
  start: (k: string, r: Row) => void;
  preview: (r: Row) => void;
  run: (a: string, k: string, r: Row) => void;
  demo: boolean;
};
const linked = (x: Row, rows: Row[]) =>
  rows.filter(
    (r) =>
      r.Lead === x.id ||
      (r.Quote && rows.some((q) => q.id === r.Quote && q.Lead === x.id)),
  );
const quote = (x: Row, rows: Row[]) =>
  rows.find(
    (q) =>
      q.kind === "Quotes" &&
      q.Lead === x.id &&
      q.State !== "Draft" &&
      q.Decision !== "Not buying",
  );
function communication(x: Row, disabled: boolean) {
  const number = digits(x.Phone);
  return disabled || fake(x) ? (
    <span title="Demo contact">
      <Phone /> <MessageCircle />
    </span>
  ) : (
    <>
      <a aria-label="Call" href={"tel:" + number}>
        <Phone />
      </a>
      <a
        aria-label="WhatsApp"
        target="_blank"
        rel="noreferrer"
        href={"https://wa.me/" + (number.length === 10 ? "91" : "") + number}
      >
        <MessageCircle />
      </a>
    </>
  );
}
function due(x: Row) {
  if (x.Step && x.Step !== "Follow-up") return <span>—</span>;
  const s = schedule(x);
  return (
    <span className={"due " + s}>
      {s}{" "}
      {["Upcoming", "Overdue"].includes(s) &&
        new Date(x.Followup).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
        })}{" "}
    </span>
  );
}
function actionFor(c: Base, x: Row) {
  const { get, can, rows, start } = c;
  const q = get(x.ActiveQuote),
    visit = get(x.LatestVisit);
  const job = rows.find((r) => r.kind === "Installations" && r.Lead === x.id);
  const draft = rows.find(
    (r) => r.kind === "Quotes" && r.Lead === x.id && r.State === "Draft",
  );
  const action = (label: string, k: string, values: Row) => ({
    label,
    go: () => start(k, values),
  });
  switch (x.Step) {
    case "Follow-up":
      return action("Log follow-up", "Contact", { id: x.id });
    case "Visit":
      if (can("Visits"))
        return visit?.Status === "Scheduled"
          ? action("Start report", "Visits", { ...visit, Status: "Reported" })
          : action(
              visit?.Met === "No" ? "Reschedule visit" : "Add visit",
              "Visits",
              {
                Lead: x.id,
                Location:
                  visit?.Location ||
                  [x.Address, x.City].filter(Boolean).join(", "),
                Requirements: visit?.Requirements || x.Equipment,
                Engineer: visit?.Engineer || "",
              },
            );
      break;
    case "Quotation":
      if (can("Quotes"))
        return draft
          ? action("Finish quotation", "Quotes", draft)
          : action("Create quotation", "Quotes", { Lead: x.id });
      break;
    case "Payment":
      if (can("Payments") && q)
        return action("Collect payment", "Payments", { Quote: q.id });
      break;
    case "Dispatch":
      if (c.admin && q)
        return action("Create challan", "Challans", {
          Lead: x.id,
          Quotation: q.id,
        });
      break;
    case "Installation":
      if (c.admin)
        return job
          ? action("Complete installation", "Installations", {
              ...job,
              Status: "Installed",
            })
          : action("Schedule installation", "Installations", { Lead: x.id });
      break;
  }
}
function advance(c: Base, x: Row, target: string) {
  if (target === "Lost" && x.Step === "Follow-up")
    return c.start("Contact", { id: x.id, Outcome: "Not interested" });
  const action = actionFor(c, x);
  if (!action) {
    alert(
      "This lead is waiting for " +
        x.Step +
        ". A team member with access must complete that step.",
    );
    return;
  }
  if (
    steps.indexOf(target) > steps.indexOf(x.Step) &&
    !confirm("Complete " + x.Step + " first. " + action.label + " now?")
  )
    return;
  action.go();
}
const shortDate = (d: string) =>
  d
    ? new Date(d).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })
    : "";
export function FollowHistory({ lead, get }: { lead: Row; get: Base["get"] }) {
  const events: Row[] = JSON.parse(lead.Journal || "[]");
  return (
    <>
      {events.length ? (
        events.map((e, i) => (
          <div key={i} className="logEntry">
            <strong>{e.Outcome}</strong>
            <small>
              {shortDate(e.created)} · {get(e.by)?.Name}
            </small>
            {e.Remark && <div>{e.Remark}</div>}
            {e.Next && <small>{e.Next}</small>}
          </div>
        ))
      ) : (
        <p>
          {lead.DoneOn
            ? "Completed " + shortDate(lead.DoneOn)
            : "No interactions recorded."}
        </p>
      )}
    </>
  );
}
export function LeadDesk(
  c: Base & {
    desk: Row;
    setDesk: React.Dispatch<React.SetStateAction<Row>>;
    me: Row;
    items: Row[];
    stage: string;
    filterStage: (v: string) => void;
    find: (v: string) => void;
    search: string;
  },
) {
  const { me, rows, get, stage, filterStage, search, find, preview, start } = c;
  const { owner = "", heat = "", when = "" } = c.desk,
    board = c.desk.board === "yes",
    filters = c.desk.filters === "yes";
  const patch = (key: string) => (v: string | boolean) =>
    c.setDesk((prev) => ({
      ...prev,
      [key]: typeof v === "boolean" ? (v ? "yes" : "") : v,
    }));
  const toggle = patch("board"),
    expand = patch("filters"),
    assign = patch("owner"),
    prioritize = patch("heat"),
    choose = patch("when");
  const pool = c.items.filter(
    (x) =>
      (!heat || x.Priority === heat) &&
      (!owner ||
        (owner === "none"
          ? !x.Assigned
          : x.Assigned === owner ||
            x.Collaborators?.split(",").includes(owner))) &&
      (!when || schedule(x) === when),
  );
  const match = (x: Row, k: string) =>
    !k ||
    (k === "Open" && active(x)) ||
    (k === "Lead" && x.Stage === "Lead") ||
    leadStage(x) === k;
  const visible = pool.filter((x) => match(x, stage));
  function value(x: Row) {
    const q = quote(x, rows);
    return q ? payable(q) : Number(x.Budget || 0);
  }
  const stages = [...steps, "Lost"];
  return (
    <div className="desk">
      <Spreadsheet items={visible} run={c.run} />
      <div className="chips">
        {["", "Open", ...stages].map((k) => (
          <button
            key={k}
            aria-pressed={stage === k}
            onClick={() => filterStage(k)}
          >
            {k || "All"} <b>{pool.filter((x) => match(x, k)).length}</b>
          </button>
        ))}
      </div>
      <div className="tools">
        <div className="search">
          <Search />
          <input
            placeholder="Search records"
            aria-label="Name, phone, city or lead ID"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
        </div>
        <button onClick={() => expand(!filters)}>
          <SlidersHorizontal /> Filters{" "}
          {[owner, heat, when].filter(Boolean).length || ""}
        </button>
        <button
          onClick={() => assign(owner === me.id ? "" : me.id)}
          aria-pressed={owner === me.id}
        >
          My leads
        </button>
        <div className="viewSwitch">
          <button aria-pressed={!board} onClick={() => toggle(false)}>
            <List /> List
          </button>
          <button aria-pressed={board} onClick={() => toggle(true)}>
            <Columns3 /> Pipeline
          </button>
        </div>
      </div>
      {filters && (
        <div className="tools">
          <select
            aria-label="Owner"
            value={owner}
            onChange={(e) => assign(e.target.value)}
          >
            <option value="">All owners</option>
            <option value="none">Unassigned</option>
            {rows
              .filter((x) => x.kind === "Team")
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.Name}
                </option>
              ))}
          </select>
          <select
            value={heat}
            aria-label="Priority"
            onChange={(e) => prioritize(e.target.value)}
          >
            <option value="">All priorities</option>
            {["Hot", "Warm", "Cold"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Due"
            value={when}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Any follow-up</option>
            {["Today", "Overdue", "Upcoming", "Unscheduled", "Done"].map(
              (s) => (
                <option key={s}>{s}</option>
              ),
            )}
          </select>
          <button
            onClick={() => {
              find("");
              assign("");
              choose("");
              prioritize("");
              filterStage("");
            }}
          >
            Clear all
          </button>
        </div>
      )}
      {!visible.length ? (
        <section>No matching leads</section>
      ) : board ? (
        <div className="board">
          {stages
            .filter(
              (k) =>
                !stage ||
                (stage === "Open" && steps.slice(0, -1).includes(k)) ||
                visible.some((x) => leadStage(x) === k),
            )
            .map((k) => {
              const group = visible.filter((x) => leadStage(x) === k);
              return (
                <div
                  key={k}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const x = visible.find(
                      (x) => x.id === e.dataTransfer.getData("text/plain"),
                    );
                    if (
                      x &&
                      active(x) &&
                      leadStage(x) !== k &&
                      (k === "Lost" ||
                        steps.indexOf(k) > steps.indexOf(leadStage(x)))
                    )
                      advance(c, x, k);
                  }}
                >
                  <div className="line">
                    <strong>
                      {k} · {group.length}
                    </strong>
                    <small>
                      {money(group.reduce((n, x) => n + value(x), 0))}
                    </small>
                  </div>
                  {group.map((x) => {
                    const next = actionFor(c, x);
                    return (
                      <section
                        key={x.id}
                        draggable
                        onDragStart={(e) =>
                          e.dataTransfer.setData("text/plain", x.id)
                        }
                      >
                        <button className="summary" onClick={() => preview(x)}>
                          <strong>{x.Customer}</strong>
                          <small>
                            {x.Code} · {x.City}
                          </small>
                          {x.Equipment} ·{" "}
                          {value(x) ? money(value(x)) : "Unpriced"}
                          <div className="line">
                            {due(x)}
                            <span
                              className="avatar"
                              title={get(x.Assigned)?.Name}
                            >
                              {get(x.Assigned)
                                ?.Name?.split(" ")
                                .map((w) => w[0])
                                .join("")
                                .slice(0, 2) || "–"}
                            </span>
                          </div>
                        </button>
                        {next && (
                          <button onClick={next.go}>{next.label} ›</button>
                        )}
                      </section>
                    );
                  })}
                </div>
              );
            })}
        </div>
      ) : (
        <section className="wfScroll">
          <table>
            <thead>
              <tr>
                {[
                  "Lead",
                  "Phone",
                  "System",
                  "Stage",
                  "Next follow-up",
                  "Owner",
                  "Created",
                  "Actions",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((x) => (
                <tr key={x.id}>
                  <td>
                    <button className="summary" onClick={() => preview(x)}>
                      <strong>{x.Customer}</strong>
                      <small>
                        {x.Code} · {x.City}
                      </small>
                    </button>
                  </td>
                  <td>
                    {x.Phone}
                    <div className="contact">{communication(x, c.demo)}</div>
                  </td>
                  <td>
                    {x.Equipment}
                    <small>{x.Priority}</small>
                  </td>
                  <td>
                    <span className="badge">{leadStage(x)}</span>
                  </td>
                  <td>
                    {due(x)}
                    <small>{x.Step === "Follow-up" && x.Next}</small>
                  </td>
                  <td>
                    {get(x.Assigned)?.Name || "Unassigned"}
                    <small>
                      {x.Collaborators?.split(",")
                        .map((id) => get(id)?.Name)
                        .join(", ")}
                    </small>
                  </td>
                  <td>{x.created?.slice(0, 10)}</td>
                  <td>
                    {actionFor(c, x) ? (
                      <button onClick={actionFor(c, x)?.go}>
                        {actionFor(c, x)?.label}
                      </button>
                    ) : (
                      <button onClick={() => preview(x)}>View</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
export function LeadPage(
  c: Base & {
    x: Row;
    back: () => void;
    status: (x: Row) => string;
    balance: (x: Row) => number;
    error: string;
  },
) {
  const { x, rows, get, back, can, start, preview, run } = c;
  const [tab, select] = useState("Overview");
  const records = linked(x, rows),
    q = get(x.ActiveQuote),
    current = steps.indexOf(leadStage(x)),
    action = actionFor(c, x);
  const track = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const el = track.current,
      step = el?.querySelector<HTMLElement>('[aria-current="step"]');
    if (el && step)
      el.scrollLeft =
        step.getBoundingClientRect().left -
        el.getBoundingClientRect().left +
        el.scrollLeft -
        (el.clientWidth - step.clientWidth) / 2;
  }, [current]);
  const upcoming = x.Step === "Follow-up";
  const history: Row[] = JSON.parse(x.Journal || "[]");
  const location = [x.Address, x.City].filter(Boolean).join(", ");
  const modules = [
    "Leads",
    "Leads",
    "Visits",
    "Quotes",
    "Payments",
    "Challans",
    "Installations",
    "Installations",
  ];
  const labels: Row = {
    Leads: "Follow-ups",
    Visits: "Site visit",
    Quotes: "Quotation",
    Payments: "Payment",
    Challans: "Dispatch",
    Installations: "Installation",
    Expenses: "Expenses",
  };
  const tabs = [
    "Overview",
    ...Object.keys(labels).filter(
      (k) => can(k) && (!["Challans", "Installations"].includes(k) || c.admin),
    ),
  ];
  const metric = (label: string, value: React.ReactNode) => (
    <div>
      <small>{label}</small>
      <strong>{value || "—"}</strong>
    </div>
  );
  const stageName = leadStage(x);
  const payment =
    q?.PaymentState === "Partial" ? "Partially paid" : q?.PaymentState;
  const quoted =
    q && (can("Quotes") || can("Payments")) ? Number(q.Total || payable(q)) : 0;
  const summary = (r: Row) =>
    (
      ({
        Visits: [
          r.Status,
          r.Met === "Yes"
            ? "Client met"
            : r.Met === "No"
              ? "Client absent"
              : "",
          r.Location,
        ],
        Quotes: [
          r.State || "Completed",
          r.Items ? money(payable(r)) : "",
          r.PaymentState === "Partial" ? "Partially paid" : r.PaymentState,
          r.Decision,
        ],
        Payments: [r.ReceiptNo, money(+r.Amount), r.Mode],
        Challans: [r.Driver, r["Vehicle number"], r.Recipient],
        Installations: [r.Status, r.Location],
        Expenses: [r.Category, money(+r.Amount), r.Status],
      }) as Record<string, string[]>
    )[r.kind];
  const showStep = (i: number) => {
    if (i > current && active(x)) return advance(c, x, steps[i]);
    select(i && tabs.includes(modules[i]) ? modules[i] : "Overview");
  };
  const nextText =
    x.Step === "Payment" &&
    q &&
    quoted > 0 &&
    (can("Quotes") || can("Payments"))
      ? "Collect " +
        money(
          Math.max(
            0,
            (Math.ceil(
              (Math.round(quoted * 100) * Math.round(c.sop * 100)) / 10000,
            ) -
              Math.round((quoted - c.balance(q)) * 100)) /
              100,
          ),
        ) +
        " more to reach " +
        c.sop +
        "% for dispatch."
      : x.Step === "Visit" && get(x.LatestVisit)?.Met === "No"
        ? "Client was absent. Arrange another visit."
        : "";
  return (
    <div className="leadPage caseFile">
      <div className="crumb">
        <button onClick={back}>
          <ArrowLeft /> Back
        </button>{" "}
        Leads <span>›</span> {x.Code}
      </div>
      <section className="identity">
        <div className="identityTop">
          <div>
            <div className="caseButtons">
              <h1>{x.Customer}</h1>
              <span className="badge">{stageName}</span>
            </div>
            <small>
              {[x.Code, x.City, x.Source, "Created " + shortDate(x.created)]
                .filter(Boolean)
                .join(" · ")}
            </small>
            <div className="caseButtons contactLinks">
              <strong>{x.Phone}</strong>
              {communication(x, c.demo)}
              {location && (
                <a
                  href={
                    "https://www.google.com/maps/search/?api=1&query=" +
                    encodeURIComponent(location)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <Navigation /> Navigate
                </a>
              )}
            </div>
          </div>
          <div className="caseButtons">
            {action ? (
              <button className="primary" onClick={action.go}>
                <ArrowRight />
                {action.label}
              </button>
            ) : active(x) ? (
              <span>Awaiting {x.Step?.toLowerCase()}</span>
            ) : x.Stage === "Lost" ? (
              <button
                onClick={() =>
                  run("follow", "Leads", { id: x.id, Outcome: "Reopened" })
                }
              >
                Reopen lead
              </button>
            ) : null}
            <button onClick={() => start("Leads", x)}>Edit</button>
            <button onClick={() => start("Note", { id: x.id })}>
              Add note
            </button>
          </div>
        </div>
        {c.error && <p role="alert">{c.error}</p>}
        <div className="leadFacts">
          {metric("Equipment", x.Equipment)}
          {(can("Quotes") || can("Payments")) && (
            <>
              {metric("Quoted", q ? money(quoted) : "—")}
              {metric("Payment", payment)}
              {metric("Balance", q ? money(c.balance(q)) : "—")}
            </>
          )}
          {metric(
            upcoming ? "Next follow-up" : "Next step",
            upcoming ? due(x) : active(x) ? x.Step : "Closed",
          )}
          {metric("Assigned to", get(x.Assigned)?.Name || "Unassigned")}
        </div>
        {current >= 0 && (
          <div className="milestones" ref={track}>
            {steps.map((s, i) => {
              const Icon = symbols[i],
                row =
                  i === 0
                    ? x
                    : i === 1
                      ? history.find(
                          (e) => !["Note", "Rescheduled"].includes(e.Outcome),
                        )
                      : records.find(
                          (r) => r.kind === modules[i] && r.State !== "Draft",
                        );
              const past = i < current;
              return (
                <button
                  key={s}
                  className={past ? "finished" : i === current ? "present" : ""}
                  onClick={() => showStep(i)}
                  aria-current={i === current ? "step" : undefined}
                >
                  <span>{past ? <Check /> : <Icon />}</span>
                  <b>{s === "Visit" ? "Site visit" : s}</b>
                  {i <= current && row && (
                    <>
                      <small>
                        {shortDate(
                          (i === 7 && row.CompletedOn) ||
                            row["Visited at"] ||
                            row.Date ||
                            row.Scheduled ||
                            row.created,
                        )}
                      </small>
                      <small>{get(row.Engineer || row.by)?.Name}</small>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        )}
        {nextText && <div className="caseHint">{nextText}</div>}
      </section>
      <div className="caseTabs">
        {tabs.map((t) => (
          <button key={t} aria-pressed={tab === t} onClick={() => select(t)}>
            {labels[t] || t}
          </button>
        ))}
      </div>
      {tab === "Overview" ? (
        <div className="casePair">
          <section>
            <h3>Contact</h3>
            <div className="leadFacts">
              {metric("Mobile", x.Phone)}
              {metric("City", x.City)}
              {metric("Address", location)}
              {metric("Source", x.Source)}
            </div>
          </section>
          <section>
            <h3>Requirement</h3>
            <div className="leadFacts">
              {metric("Equipment", x.Equipment)}
              {metric("Budget", x.Budget && money(+x.Budget))}
              {metric("Priority", x.Priority)}
              {metric("Notes", x.Notes)}
            </div>
          </section>
        </div>
      ) : tab === "Leads" ? (
        <div className="casePair">
          <section>
            <h3>Upcoming follow-ups</h3>
            {upcoming ? (
              <div className="caseButtons">
                {due(x)} {get(x.Assigned)?.Name}
                <button
                  onClick={() =>
                    start("Reschedule", { id: x.id, Followup: day() })
                  }
                >
                  Reschedule
                </button>
                <button onClick={() => run("follow", "Leads", { id: x.id })}>
                  Mark done
                </button>
              </div>
            ) : (
              <p>No pending follow-ups.</p>
            )}
          </section>
          <section>
            <h3>History</h3>
            <FollowHistory lead={x} get={get} />
          </section>
        </div>
      ) : (
        <section className="caseRecords">
          <h3>{labels[tab]}</h3>
          {tab === "Payments" && q && (
            <p>
              {payment} · {money(c.balance(q))} outstanding{" "}
              {x.Step !== "Payment" && c.balance(q) > 0 && (
                <button onClick={() => start("Payments", { Quote: q.id })}>
                  Collect balance
                </button>
              )}
            </p>
          )}
          {!records.some((r) => r.kind === tab) && <p>No records yet.</p>}
          {records
            .filter((r) => r.kind === tab)
            .map((r) => (
              <button className="summary" key={r.id} onClick={() => preview(r)}>
                <strong>{summary(r).filter(Boolean).join(" · ")}</strong>
                <small>
                  {shortDate(
                    r["Visited at"] || r.Scheduled || r.Date || r.created,
                  )}{" "}
                  · {get(r.Engineer || r.by)?.Name}
                </small>
              </button>
            ))}
        </section>
      )}
    </div>
  );
}
export function Overview({
  rows,
  can,
  nav,
  balance,
}: {
  rows: Row[];
  can: (k: string) => boolean;
  nav: (k: string) => void;
  balance: (q: Row) => number;
}) {
  const [days, set] = useState(30),
    today = day(),
    since = new Date(Date.parse(today) - (days - 1) * 86400000)
      .toISOString()
      .slice(0, 10);
  const list = (k: string) => rows.filter((x) => x.kind === k),
    l = list("Leads"),
    q = list("Quotes").filter((x) => x.State !== "Draft"),
    period = (x: Row) =>
      (x.Date || x.created?.slice(0, 10)) >= since &&
      (x.Date || x.created?.slice(0, 10)) <= today;
  const prev = new Date(Date.parse(since) - days * 86400000)
    .toISOString()
    .slice(0, 10);
  const prior = l.filter(
    (x) => x.created?.slice(0, 10) >= prev && x.created?.slice(0, 10) < since,
  ).length;
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today.slice(0, 7) + "-01");
    d.setUTCMonth(d.getUTCMonth() - 5 + i);
    const key = d.toISOString().slice(0, 7),
      leads = l.filter((x) => x.created?.startsWith(key));
    return {
      key,
      all: leads.length,
      paid: leads.filter((x) =>
        ["Payment", "Dispatch", "Installation", "Completed"].includes(x.Stage),
      ).length,
    };
  });
  const max = Math.max(1, ...months.map((m) => m.all));
  const cards: [string, string, string, string][] = [
    [
      "Leads",
      "New leads",
      String(l.filter(period).length),
      prior
        ? Math.round(100 * (l.filter(period).length / prior - 1)) +
          "% vs previous period"
        : "Last " + days + " days",
    ],
    [
      "Followups",
      "Follow-ups today",
      String(l.filter((x) => schedule(x) === "Today").length),
      l.filter((x) => schedule(x) === "Overdue").length + " overdue",
    ],
    [
      "Visits",
      "Site visits today",
      String(
        list("Visits").filter((x) => x.Scheduled.startsWith(today)).length,
      ),
      "Scheduled date",
    ],
    [
      "Quotes",
      "Issued / buying",
      q.filter(period).length +
        " / " +
        q.filter((x) => period(x) && x.Decision === "Buying").length,
      "Last " + days + " days",
    ],
    [
      "Payments",
      "Collected",
      money(
        list("Payments")
          .filter(period)
          .reduce((n, x) => n + Number(x.Amount), 0),
      ),
      "Last " + days + " days",
    ],
    [
      "Quotes",
      "Pending dues",
      money(
        q
          .filter((x) => x.Decision !== "Not buying")
          .reduce((n, x) => n + balance(x), 0),
      ),
      money(
        q
          .filter((x) => x.Decision !== "Not buying" && x.Due && x.Due < today)
          .reduce((a, x) => a + balance(x), 0),
      ) + " overdue",
    ],
    [
      "Installations",
      "Installed",
      String(
        list("Installations").filter(
          (x) => x.Status === "Installed" && period(x),
        ).length,
      ),
      "Last " + days + " days",
    ],
    [
      "Projects",
      "Projects running",
      String(
        l.filter((x) =>
          ["Payment", "Dispatch", "Installation"].includes(x.Stage),
        ).length,
      ),
      "Payment to installation",
    ],
    ...([
      [
        "Expenses",
        "Claims pending",
        String(list("Expenses").filter((x) => x.Status === "Pending").length),
        "Awaiting review",
      ],
      [
        "Complaints",
        "Open complaints",
        String(
          list("Complaints").filter((x) => x.Status !== "Resolved").length,
        ),
        "Service queue",
      ],
      [
        "Stock",
        "Low stock",
        String(list("Stock").filter((x) => +x.Quantity <= +x.Threshold).length),
        "At or below threshold",
      ],
      [
        "Assignments",
        "Stock assignments",
        String(
          list("Assignments").filter((x) => x.Status === "Assigned").length,
        ),
        "Open assignments",
      ],
    ] as [string, string, string, string][]),
  ];
  return (
    <>
      <div className="tools">
        <select
          aria-label="Dashboard period"
          value={days}
          onChange={(e) => set(+e.target.value)}
        >
          {[7, 30, 90, 365].map((n) => (
            <option key={n} value={n}>
              Last {n} days
            </option>
          ))}
        </select>
      </div>
      <div className="cards">
        {cards
          .filter(([k]) => can(k))
          .slice(0, 8)
          .map(([k, t, n, s], i) => {
            const Icon = symbols[i];
            return (
              <button key={t} onClick={() => nav(k)}>
                <Icon />
                <span>{t}</span>
                <b>{n}</b>
                <small>{s}</small>
              </button>
            );
          })}
      </div>
      {can("Leads") && (
        <section className="trend">
          <h3>Leads & conversions</h3>
          <small>
            Enquiries by creation month · Green shows all leads, amber shows
            those at payment or later
          </small>
          <div>
            {months.map((m) => (
              <div key={m.key}>
                <strong>
                  {m.all} / {m.paid}
                </strong>
                <div>
                  <i style={{ height: (80 * m.all) / max }} />
                  <i style={{ height: (80 * m.paid) / max }} />
                </div>
                <small>{m.key}</small>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
