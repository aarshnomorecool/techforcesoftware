import { excel } from "./Related";
import { day } from "./model";
import React, { useState } from "react";
import { createPortal } from "react-dom";
import { payable, type Row } from "./model";
import { dateOf, progress, metricModules } from "./business";
const groups = {
  Sales: [
    "Leads",
    "Follow-ups",
    "Lead sources",
    "Conversion funnel",
    "Employee performance",
    "Visits",
    "Quotes",
    "Payments",
  ],
  Operations: [
    "Stock",
    "Challans",
    "Assignments",
    "Installations",
    "Complaints",
    "Warranties",
  ],
  Money: ["Collection and dues"],
  People: ["Attendance", "Expenses", "Advances", "Payroll", "Targets"],
};
const fields: Row = {
  Leads: "Phone Equipment Stage Followup Assigned",
  Visits: "Engineer Status Location",
  Quotes: "State Decision Tax Warranty Final",
  Payments: "Amount Mode Reference",
  Stock: "Item Quantity Unit Vendor GRN Threshold",
  Challans: "Recipient Driver Vehicle PaymentAtIssue Exception",
  Assignments: "Employee Quantity Remaining Status",
  Installations: "Engineer Status Cost",
  Complaints: "Equipment Engineer Status",
  Warranties: "Equipment Serial Expiry Status",
  Expenses: "Claimant Amount Category Status Payout",
  Advances: "Month Amount Mode",
  Payroll: "Month Days OT Incentives Gross Deductions Advance Net Total",
  Targets: "Month KRA KPI Target Actual",
};
export function Reports({
  rows,
  get,
  can,
  name,
  status,
  items,
}: {
  rows: Row[];
  items: Row[];
  get: (id: string) => Row;
  can: (k: string) => boolean;
  name: (x: Row) => string;
  status: (x: Row) => string;
}) {
  const [selected, set] = useState<string[]>([]),
    [from, a] = useState(""),
    [to, b] = useState(""),
    [ready, show] = useState(false);
  const access = (k: string) =>
    k === "Collection and dues"
      ? can("Quotes") && can("Payments")
      : [
            "Follow-ups",
            "Lead sources",
            "Conversion funnel",
            "Employee performance",
          ].includes(k)
        ? can("Leads")
        : k === "Attendance"
          ? can("Payroll")
          : can(k);
  const sections = selected.filter(access).map((k) => {
    const between = (s: string) => (!from || s >= from) && (!to || s <= to);
    if (k === "Conversion funnel" || k === "Employee performance") {
      const leads = items.filter(
        (x) => x.kind === "Leads" && between(dateOf(x)),
      );
      const won = (x: Row) =>
        ["Payment", "Dispatch", "Installation", "Completed"].includes(x.Stage);
      if (k === "Employee performance")
        return {
          k,
          header: [
            "Assigned to",
            "Enquiries",
            "Paid or later",
            "Lost",
            "Completed",
          ],
          data: [...new Set(leads.map((l) => l.Assigned))].map((id) => {
            const assigned = leads.filter((x) => x.Assigned === id);
            return [
              get(id)?.Name || "Unassigned",
              String(assigned.length),
              String(assigned.filter(won).length),
              String(assigned.filter((x) => x.Stage === "Lost").length),
              String(assigned.filter((x) => x.Stage === "Completed").length),
            ];
          }),
        };
      return {
        k,
        header: ["Current stage", "Count", "Share"],
        data: [
          "Lead",
          "Visit",
          "Quotation",
          "Payment",
          "Dispatch",
          "Installation",
          "Completed",
          "Lost",
        ].map((s) => {
          const n = leads.filter((x) => x.Stage === s).length;
          return [
            s,
            String(n),
            Math.round((100 * n) / (leads.length || 1)) + "%",
          ];
        }),
      };
    }
    if (k === "Attendance")
      return {
        k,
        header: ["Employee", "Date", "In", "Out"],
        data: items
          .filter((x) => x.kind === "Attendance" && between(x.Date))
          .map((x) => [get(x.by)?.Name || "", x.Date, x.In, x.Out || ""]),
      };
    if (k === "Lead sources") {
      const counts = new Map<string, number>();
      for (const l of items.filter(
        (x) => x.kind === "Leads" && between(dateOf(x)),
      ))
        counts.set(
          l.Source || "Unknown",
          (counts.get(l.Source || "Unknown") || 0) + 1,
        );
      return {
        k,
        header: ["Source", "Leads"],
        data: [...counts].map(([s, n]) => [s, String(n)]),
      };
    }
    if (k === "Follow-ups")
      return {
        k,
        header: [
          "Lead",
          "Customer",
          "Date",
          "Employee",
          "Outcome",
          "Remark",
          "Next action",
        ],
        data: items
          .filter((x) => x.kind === "Leads")
          .flatMap((x) =>
            (JSON.parse(x.Journal || "[]") as Row[])
              .filter((j) => between(dateOf(j)))
              .map((j) => [
                x.Code,
                x.Customer,
                dateOf(j),
                get(j.by)?.Name || "",
                j.Outcome,
                j.Remark,
                j.Next,
              ]),
          ),
      };
    if (k === "Collection and dues")
      return {
        k,
        header: [
          "Project",
          "Stage",
          "Quotation",
          "Contract",
          "Received",
          "Balance",
          "Due",
          "Overdue",
          "Collected",
        ],
        data: items
          .filter(
            (x) =>
              x.kind === "Quotes" &&
              x.State !== "Draft" &&
              x.Decision !== "Not buying" &&
              between(x.Date),
          )
          .map((x) => {
            const l = get(x.Lead),
              total = payable(x),
              paid = rows
                .filter((p) => p.Quote === x.id)
                .reduce((a, p) => a + Number(p.Amount), 0),
              balance = (total - paid).toFixed(2);
            return [
              l.Code + " · " + l.Customer,
              l.Stage,
              x.id.slice(0, 6),
              String(total),
              paid.toFixed(2),
              balance,
              x.Due || "",
              x.Due && x.Due < day() ? balance : "0",
              total ? Math.round((paid / total) * 100) + "%" : "—",
            ];
          }),
      };
    const keys = fields[k].split(" ");
    const data = items
      .filter(
        (x) =>
          x.kind === k &&
          (!from || dateOf(x) >= from) &&
          (!to || dateOf(x) <= to),
      )
      .map((x) => [
        x.id.slice(0, 6),
        dateOf(x),
        name(x),
        ...keys.map((f) => {
          if (["Assigned", "Engineer", "Employee", "Claimant"].includes(f))
            return get(f === "Claimant" ? x.by : x[f])?.Name || "";
          if (f === "Final") return String(payable(x));
          if (f === "Vehicle")
            return [x["Vehicle number"], x["Vehicle model"]].join(" ");
          if (f === "Actual")
            return x.KPI === "Custom" || can(metricModules[x.KPI])
              ? String(progress(x, rows))
              : "";
          if (f === "Status") return status(x);
          if (k === "Payroll" && ["Net", "Gross"].includes(f))
            return x[f] || x.Salary;
          return x[f] || "";
        }),
      ]);
    return { k, data, header: ["ID", "Date", "Record", ...keys] };
  });
  function download() {
    const csv = sections
      .flatMap(({ k, data, header }) => [[k], header, ...data, []])
      .map((row) =>
        row
          .map(
            (v) =>
              '"' +
              String(v)
                .replace(/^\s*[=+@-]/, "'$&")
                .replaceAll('"', '""') +
              '"',
          )
          .join(","),
      )
      .join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
    );
    link.download = "NewEra-report.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const output = (
    <div className="wfScroll">
      {sections.map(({ k, header, data }) => (
        <div key={k}>
          <h3>
            {k} · {data.length}
          </h3>
          <table>
            <thead>
              <tr>
                {header.map((f) => (
                  <th key={f}>{f}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i}>
                  {row.map((v, j) => (
                    <td key={j}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
  return (
    <div className="reportForm" onChange={() => show(false)}>
      <div className="wfGrid thirds">
        {Object.entries(groups).map(([group, keys]) => (
          <div key={group}>
            <h3>{group}</h3>
            {keys.filter(access).map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={selected.includes(k)}
                  onChange={(e) =>
                    set(
                      e.target.checked
                        ? [...selected, k]
                        : selected.filter((x) => x !== k),
                    )
                  }
                />
                {k}
              </label>
            ))}
          </div>
        ))}
      </div>
      <div className="reportBody">
        <div className="wfTabs">
          <label>
            From
            <input
              type="date"
              value={from}
              onChange={(e) => a(e.target.value)}
            />
          </label>
          <label>
            Through
            <input type="date" value={to} onChange={(e) => b(e.target.value)} />
          </label>
          <button
            className="primary"
            disabled={!selected.length || (!!to && to < from)}
            onClick={() => show(true)}
          >
            Generate report
          </button>
          {ready && (
            <>
              <button onClick={() => excel("Reports", sections)}>Excel</button>
              <button onClick={download}>Download CSV</button>
              <button onClick={() => window.print()}>Print / PDF</button>
            </>
          )}
        </div>
        {ready && (
          <>
            {output}
            {createPortal(
              <div className="printReports">{output}</div>,
              document.body,
            )}
          </>
        )}
      </div>
    </div>
  );
}
