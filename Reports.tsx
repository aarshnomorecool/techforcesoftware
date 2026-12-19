import React, { useState } from "react";
import { createPortal } from "react-dom";
import { payable, type Row } from "./model";
import { dateOf, progress, metricModules } from "./business";
const groups = {
  Sales: ["Leads", "Visits", "Quotes", "Payments"],
  Operations: [
    "Stock",
    "Challans",
    "Assignments",
    "Installations",
    "Complaints",
    "Warranties",
  ],
  People: ["Expenses", "Advances", "Payroll", "Targets"],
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
  const sections = selected.filter(can).map((k) => {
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
            {keys.filter(can).map((k) => (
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
      <div className="wfTabs">
        <label>
          From
          <input type="date" value={from} onChange={(e) => a(e.target.value)} />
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
            <button onClick={download}>Download CSV</button>
            <button onClick={() => window.print()}>Print</button>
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
  );
}
