import { payable, type Row } from "./model";
import { lines } from "./delivery";

export const sopKey = "Dispatch minimum (%)";
export const callbacks = [
  "Needs more time",
  "Call not answered",
  "Phone switched off",
  "Price too high",
  "Rescheduled",
];
export const localTime = () =>
  new Date()
    .toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" })
    .slice(0, 16)
    .replace(" ", "T");
export const minimum = (rows: Row[]) =>
  Number(rows.find((x) => x.kind === "Company")?.[sopKey] || 70);
export function received(q: Row, rows: Row[]) {
  return rows.reduce(
    (n, p) =>
      p.kind === "Payments" && p.Quote === q.id
        ? n + Math.round(+p.Amount * 100)
        : n,
    0,
  );
}
export function eligible(q: Row, rows: Row[]) {
  const total = Math.round(payable(q) * 100),
    paid = received(q, rows);
  return (
    q.State !== "Draft" &&
    q.Decision !== "Not buying" &&
    total > 0 &&
    paid > 0 &&
    paid * 10000 >= total * Math.round(minimum(rows) * 100)
  );
}
// Rows are newest first. A new appointment supersedes an earlier missed visit.
export function flow(lead: Row, rows: Row[]) {
  const linked = rows.filter((x) => x.Lead === lead.id);
  const visit = linked.find((x) => x.kind === "Visits");
  const order = linked.find((x) => x.kind === "Challans");
  const job = linked.find((x) => x.kind === "Installations");
  const quotations = linked.filter(
    (x) =>
      x.kind === "Quotes" && x.State !== "Draft" && x.Decision !== "Not buying",
  );
  const quote =
    quotations.find((q) => eligible(q, rows)) ||
    quotations.find((q) => received(q, rows) > 0) ||
    quotations[0];
  const met = visit?.Status === "Reported" && visit.Met === "Yes";
  const last: Row | undefined = JSON.parse(lead.Journal || "[]").find(
    (r: Row) => r.Outcome !== "Note",
  );
  const successful =
    last &&
    !callbacks.includes(last.Outcome) &&
    !["Reopened", "Lost", "Purchased elsewhere", "Not interested"].includes(
      last.Outcome,
    );
  const step =
    lead.Stage === "Lost"
      ? "Lost"
      : job?.Status === "Installed"
        ? "Completed"
        : order || job
          ? "Installation"
          : quote
            ? eligible(quote, rows)
              ? "Dispatch"
              : "Payment"
            : met
              ? "Quotation"
              : visit ||
                  successful ||
                  lead.DoneOn ||
                  (lead.Contacted && !lead.Followup)
                ? "Visit"
                : "Follow-up";
  return { step, visit, job, quote, order, met };
}
export function jobDefaults(lead: Row, rows: Row[]) {
  const { visit, order } = flow(lead, rows);
  const materials = rows
    .filter((r) => r.kind === "Challans" && r.Lead === lead.id)
    .flatMap((r) =>
      lines(r).map((l) => {
        const stock = rows.find((x) => x.id === l.Item);
        return [
          l.Product || stock?.Item || l.Description,
          l.Quantity,
          l.Unit || stock?.Unit,
        ]
          .filter(Boolean)
          .join(" ");
      }),
    )
    .join("\n");
  return {
    Location:
      visit?.Location || [lead.Address, lead.City].filter(Boolean).join(", "),
    Requirements: visit?.Requirements || lead.Equipment,
    Materials: materials || visit?.Materials || "",
    Engineer: visit?.Engineer || "",
    Details: order?.Notes || visit?.Details || "",
  };
}
