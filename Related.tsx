import React, { useState } from "react";
import { day, type Row, units } from "./model";
import { digits, schedule } from "./business";
type Action = (a: string, k: string, v: Row) => unknown;
export function ShiftBar({
  rows,
  me,
  run,
}: {
  rows: Row[];
  me: Row;
  run: Action;
}) {
  const shift = rows.find(
    (r) => r.kind === "Attendance" && r.by === me.id && r.Date === day(),
  );
  const news = rows.find((r) => r.kind === "Announcement");
  return (
    <>
      <section className="line">
        <strong>
          {shift
            ? shift.Out
              ? "Shift completed"
              : "Punched in · " + new Date(shift.In).toLocaleTimeString()
            : "Not punched in yet"}
        </strong>
        {!shift?.Out && (
          <button
            onClick={() =>
              run("punch", "Team", { Event: shift ? "Out" : "In" })
            }
          >
            {shift ? "Punch out" : "Punch in"}
          </button>
        )}
        {me.Panel === "Admin" && (
          <button
            onClick={() => {
              const msg = prompt("Announcement for staff");
              if (msg?.trim()) run("announce", "Company", { Message: msg });
            }}
          >
            Post announcement
          </button>
        )}
      </section>
      {news && (
        <p className="notice">
          {news.Message} · {news.created.slice(0, 10)}
        </p>
      )}
    </>
  );
}
export function Related({
  rows,
  page,
  preview,
  get,
  start,
  can,
}: {
  page: string;
  rows: Row[];
  me: Row;
  get: (id: string) => Row;
  preview: (x: Row) => void;
  start: (k: string, x: Row) => void;
  can: (k: string) => boolean;
}) {
  const [query, set] = useState(""),
    [date, pick] = useState(day());
  const matches = (x: Row) =>
    [
      x.Customer,
      x.Phone,
      x.City,
      x.Code,
      get(x.by)?.Name,
      get(x.Lead)?.Customer,
    ].some((s) => s?.toLowerCase().includes(query.toLowerCase()));
  const leads = rows.filter((x) => x.kind === "Leads");
  const groups = new Map<string, Row[]>();
  for (const x of leads) {
    const k = digits(x.Phone).slice(-10);
    groups.set(k, [...(groups.get(k) || []), x]);
  }
  const projects = leads.filter(
    (x) =>
      matches(x) &&
      (["Payment", "Dispatch", "Installation", "Completed"].includes(x.Stage) ||
        rows.some(
          (q) =>
            q.kind === "Quotes" && q.Lead === x.id && q.Decision === "Buying",
        )),
  );
  const attendance = rows.filter(
    (x) => x.kind === "Attendance" && x.Date === date && matches(x),
  );
  return (
    <>
      <div className="tools">
        <input
          style={{ maxWidth: 320 }}
          placeholder="Search records"
          value={query}
          onChange={(e) => set(e.target.value)}
        />
        {page === "Attendance" && (
          <input
            type="date"
            value={date}
            onChange={(e) => pick(e.target.value)}
          />
        )}
      </div>
      {page === "Attendance" ? (
        <section>
          <h3>{attendance.length} recorded shifts</h3>
          {attendance.map((x) => (
            <p key={x.id}>
              {get(x.by)?.Name} · {new Date(x.In).toLocaleTimeString()} –{" "}
              {x.Out ? new Date(x.Out).toLocaleTimeString() : "On duty"}
            </p>
          ))}
        </section>
      ) : page === "Projects" ? (
        <section>
          <h3>{projects.length} confirmed or paid enquiries</h3>
          {projects.map((x) => (
            <button key={x.id} className="summary" onClick={() => preview(x)}>
              {x.Code} · {x.Customer} · {x.Equipment} · {x.Stage}
            </button>
          ))}
        </section>
      ) : (
        <div className="wfGrid">
          {[...groups.values()]
            .filter((g) => g.some(matches))
            .map((g) => {
              const x = g[0];
              return (
                <div className="wfCard" key={x.id}>
                  <h3>{x.Customer}</h3>
                  <small>
                    {x.Phone} · {x.City}
                  </small>
                  {g.map((r) => (
                    <button
                      className="summary"
                      key={r.id}
                      onClick={() => preview(r)}
                    >
                      {r.Code} · {r.Equipment} · {r.Stage}
                    </button>
                  ))}
                  {rows
                    .filter(
                      (r) =>
                        ["Complaints", "Warranties"].includes(r.kind) &&
                        digits(r.Phone).slice(-10) ===
                          digits(x.Phone).slice(-10),
                    )
                    .map((r) => (
                      <button key={r.id} onClick={() => preview(r)}>
                        {r.kind} · {r.Status || r.Expiry}
                      </button>
                    ))}
                  <button
                    onClick={() =>
                      start("Leads", {
                        Customer: x.Customer,
                        Phone: x.Phone,
                        City: x.City,
                        Repeat: "yes",
                      })
                    }
                  >
                    New enquiry
                  </button>
                </div>
              );
            })}
        </div>
      )}
    </>
  );
}
export async function excel(
  name: string,
  sections: { k: string; header: string[]; data: string[][] }[],
) {
  const Excel = (await import("exceljs")).default;
  const book = new Excel.Workbook();
  for (const { k, header, data } of sections) {
    const sheet = book.addWorksheet(k);
    sheet.addRow(header);
    sheet.addRows(data);
    sheet.getRow(1).font = { bold: true };
    sheet.columns.forEach((c) => (c.width = 22));
    sheet.views = [{ state: "frozen", ySplit: 1 }];
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]));
  a.download = name + ".xlsx";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Spreadsheet({ items, run }: { items: Row[]; run: Action }) {
  const [msg, set] = useState("");
  const header = [
    "Customer",
    "Phone",
    "City",
    "Equipment",
    "Source",
    "Priority",
    "Budget",
    "Followup",

    "Notes",
  ];
  async function upload(file: File) {
    try {
      if (file.size > 3000000) throw Error("Choose a file under 3 MB");
      let data: string[][] = [];
      if (file.name.toLowerCase().endsWith(".xlsx")) {
        const Excel = (await import("exceljs")).default;
        const book = new Excel.Workbook();
        await book.xlsx.load(await file.arrayBuffer());
        book.worksheets[0].eachRow((row) => {
          data.push(
            Array.from({ length: row.cellCount }, (_, i) => {
              const cell = row.getCell(i + 1);
              return cell.value instanceof Date
                ? cell.value.toISOString().slice(0, 10)
                : cell.text.trim();
            }),
          );
        });
      } else {
        const csv = (await import("papaparse")).default.parse<string[]>(
          await file.text(),
          { skipEmptyLines: "greedy" },
        );
        if (csv.errors.length) throw Error(csv.errors[0].message);
        data = csv.data;
      }
      const keys = data.shift()?.map((k) => k.trim()) || [];
      if (!header.slice(0, 4).every((k) => keys.includes(k)))
        throw Error("Required columns – Customer, Phone, City, Equipment");
      const batch = data.map((row) =>
        Object.fromEntries(header.map((k) => [k, row[keys.indexOf(k)] || ""])),
      );
      if (!batch.length || batch.length > 500) throw Error("Select 1–500 rows");
      if (confirm("Import " + batch.length + " enquiries assigned to you?"))
        set(
          (await run("import", "Leads", { Batch: JSON.stringify(batch) }))
            ? "Imported " + batch.length + " leads"
            : "Review the import error above.",
        );
    } catch (e) {
      set(String(e));
    }
  }
  return (
    <div className="tools">
      <button
        onClick={() =>
          excel("Leads", [
            {
              k: "Leads",
              header: [...header, "Code", "Stage"],
              data: items.map((x) =>
                [...header, "Code", "Stage"].map((k) => x[k] || ""),
              ),
            },
          ])
        }
      >
        Export Excel
      </button>
      <button
        onClick={() =>
          excel("Template", [
            { k: "Leads", header, data: [] },
            {
              k: "Equipment",
              header: ["Supported equipment"],
              data: units.split("|").map((s) => [s]),
            },
          ])
        }
      >
        Template
      </button>
      <label className="importBtn">
        Import CSV / Excel
        <input
          type="file"
          accept=".csv,.xlsx"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) upload(file);
            e.target.value = "";
          }}
        />
      </label>
      <small role="status">{msg}</small>
    </div>
  );
}
