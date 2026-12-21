import { day, payable, type Row } from "./model";
export const amount = (v: number) => Math.round(v * 100) / 100;
export const productKey = (s: string) =>
  s.trim().replace(/\s+/g, " ").toLowerCase();
export const digits = (s: string) => (s || "").replace(/\D/g, "");
export const dateOf = (r: Row) =>
  r.Date ||
  r["Visited at"]?.slice(0, 10) ||
  r.Scheduled?.slice(0, 10) ||
  r.created?.slice(0, 10) ||
  "";
export const monthStep = (m: string, n: number) => {
  const d = new Date(m + "-01");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};
export function paymentState(q: Row, rows: Row[]) {
  if (q.State === "Draft") return "Draft";
  if (q.PaymentState) return q.PaymentState;
  const paid = rows
    .filter((x) => x.kind === "Payments" && x.Quote === q.id)
    .reduce((a, x) => a + Number(x.Amount), 0);
  return !paid ? "Unpaid" : amount(paid) >= payable(q) ? "Paid" : "Partial";
}
export function schedule(r: Row, today = day()) {
  return r.DoneOn ||
    (r.Stage && r.Stage !== "Lead") ||
    (r.Step && r.Step !== "Follow-up")
    ? "Done"
    : !r.Followup
      ? "Unscheduled"
      : r.Followup < today
        ? "Overdue"
        : r.Followup === today
          ? "Today"
          : "Upcoming";
}
export function pay(
  r: Row,
  rows: Row[],
  claims: Row[] = rows.filter(
    (e) => e.kind === "Expenses" && e.Status === "With salary",
  ),
) {
  const cfg = rows.find((x) => x.kind === "PaySettings");
  const m = r.Month || day().slice(0, 7);
  const days =
    Number.parseInt(cfg?.Basis || "") ||
    new Date(Date.parse(monthStep(m, 1) + "-01") - 86400000).getUTCDate();
  const worked = Number(r.Days || days),
    rate = Number(cfg?.Rate || 0);
  const gross = amount(
    (Number(r.Salary || 0) * worked) / days +
      Number(r.OT || 0) * rate +
      Number(r.Incentives || 0),
  );
  const advance = amount(
    rows
      .filter(
        (e) =>
          e.kind === "Advances" && e.Employee === r.Employee && e.Month === m,
      )
      .reduce((a, x) => a + Number(x.Amount), 0),
  );
  const net = amount(gross - Number(r.Deductions || 0) - advance);
  const expenses = amount(
    claims
      .filter((e) => e.by === r.Employee && e.Date <= (r.Date || day()))
      .reduce((a, x) => a + Number(x.Amount), 0),
  );
  return {
    days,
    worked,
    rate,
    gross,
    advance,
    net,
    expenses,
    total: amount(net + expenses),
  };
}
export function progress(t: Row, rows: Row[]) {
  if (t.KPI === "Custom") return Number(t.Actual || 0);
  const inMonth = (s: string) => s?.slice(0, 7) === t.Month;
  let count = 0;
  for (const r of rows) {
    switch (t.KPI) {
      case "Leads created":
        if (r.kind === "Leads" && r.by === t.Employee && inMonth(r.created))
          count++;
        break;
      case "Visits reported":
        if (
          r.kind === "Visits" &&
          r.Engineer === t.Employee &&
          r.Status === "Reported" &&
          inMonth(r["Visited at"] || r.Scheduled)
        )
          count++;
        break;
      case "Installations completed":
        if (
          r.kind === "Installations" &&
          r.Engineer === t.Employee &&
          r.Status === "Installed" &&
          inMonth(r.CompletedOn || r.Scheduled)
        )
          count++;
        break;
      case "Complaints resolved":
        if (
          r.kind === "Complaints" &&
          r.Engineer === t.Employee &&
          r.Status === "Resolved" &&
          inMonth(r.CompletedOn || r.created)
        )
          count++;
        break;
      case "Payments collected":
        if (r.kind === "Payments" && r.by === t.Employee && inMonth(r.Date))
          count += Number(r.Amount);
        break;
    }
  }
  return amount(count);
}
export const metricModules: Row = {
  "Leads created": "Leads",
  "Visits reported": "Visits",
  "Installations completed": "Installations",
  "Complaints resolved": "Complaints",
  "Payments collected": "Payments",
};
export const money = (v: any) =>
  Number(v).toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
