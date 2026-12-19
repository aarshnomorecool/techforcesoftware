import { day, type Row } from "./model";
export function cashflow(
  rows: Row[],
  period: number,
  can: (k: string) => boolean,
  today = day(),
) {
  const months = Array.from({ length: period }, (_, i) => {
    const d = new Date(today.slice(0, 7) + "-01");
    d.setUTCMonth(d.getUTCMonth() + i - period + 1);
    return { month: d.toISOString().slice(0, 7), income: 0, out: 0 };
  });
  const modes: Record<string, number> = {},
    spend: Record<string, number> = {};
  const paise = (n: string) => Math.round(Number(n) * 100);
  let salary = 0,
    expenses = 0,
    income = 0,
    estimated = false;
  for (const r of rows) {
    const payment = r.kind === "Payments" && can("Payments");
    const payroll = ["Payroll", "Advances"].includes(r.kind) && can("Payroll");
    const separate =
      r.kind === "Expenses" &&
      can("ReviewExpenses") &&
      r.Status === "Paid separately";
    if (!payment && !payroll && !separate) continue;
    const date = separate ? r.PaidOn || r.Date : r.Date;
    const m = months.find((x) => date?.startsWith(x.month));
    if (!m || date > today) continue;
    if (payment) {
      const amount = paise(r.Amount);
      m.income += amount;
      income += amount;
      modes[r.Mode] = (modes[r.Mode] || 0) + amount;
    } else {
      const amount = paise(
        payroll ? r.Total || r.Salary || r.Amount : r.Amount,
      );
      const base = payroll ? paise(r.Net || r.Salary || r.Amount) : 0;
      if (separate && !r.PaidOn) estimated = true;
      m.out += amount;
      salary += base;
      expenses += amount - base;
      if (payroll) {
        spend.Salaries = (spend.Salaries || 0) + base;
        spend["With salary"] = (spend["With salary"] || 0) + amount - base;
      } else spend[r.Category] = (spend[r.Category] || 0) + amount;
    }
  }
  return {
    months,
    modes,
    spend,
    salary,
    expenses,
    income,
    out: salary + expenses,
    estimated,
  };
}
