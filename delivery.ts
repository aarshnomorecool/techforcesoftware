import { paymentState } from "./business";
import type { Row } from "./model";
export const rounded = (n: number) => Number(n.toFixed(9));
export function lines(r?: Row): Row[] {
  if (!r) return [];
  if (r.Lines) return JSON.parse(r.Lines);
  return r.Item ? [{ Item: r.Item, Quantity: r.Quantity }] : [];
}
export function source(line: Row) {
  return line.Assignment || line.Item;
}
export function quoteLines(q: Row, rows: Row[], exclude?: string) {
  const sent = rows
    .filter(
      (x) => x.kind === "Challans" && x.Quotation === q.id && x.id !== exclude,
    )
    .flatMap(lines);
  const items: string[][] = JSON.parse(q.Items);
  return items.map(([Description, qty, , unit, id], i) => {
    const matches = rows.filter(
      (r) =>
        r.kind === "Stock" &&
        (id
          ? r.id === id
          : r.Item.trim().toLowerCase() === Description.trim().toLowerCase()),
    );
    const product = matches.length === 1 ? matches[0] : undefined;
    const Index = String(i);
    const used = sent
      .filter((x) => x.Index === Index)
      .reduce((a, x) => a + Number(x.Quantity), 0);
    return {
      Index,
      Description,
      Item: product?.id || "",
      Unit: unit || product?.Unit || "",
      Quantity: id === "service" ? "0" : String(rounded(+qty - used)),
    };
  });
}
export function prepareDelivery(v: Row, rows: Row[], selection?: string): Row {
  const qs = rows
    .filter(
      (x) =>
        x.kind === "Quotes" &&
        x.Lead === v.Lead &&
        x.State !== "Draft" &&
        (v.Allow === "yes" ||
          selection === x.id ||
          paymentState(x, rows) !== "Unpaid"),
    )
    .sort(
      (a, b) =>
        b.Date.localeCompare(a.Date) ||
        (b.created || "").localeCompare(a.created || ""),
    );
  const q =
    selection === undefined ? qs[0] : qs.find((x) => x.id === selection);
  const l = q
    ? quoteLines(q, rows, v.id).filter((x) => +x.Quantity > 0)
    : [{ Item: v.Item || "", Quantity: v.Quantity || "1" }];
  return { ...v, Quotation: q?.id || "", Lines: JSON.stringify(l) };
}
function requireValid(value: unknown, msg: string): asserts value {
  if (!value) throw Error(msg);
}
export function reconcile(rows: Row[], r: Row, old?: Row) {
  const byId = (id: string) => rows.find((x) => x.id === id);
  const original = lines(old);
  const next = lines(r);
  requireValid(
    Array.isArray(next) && next.length && next.length <= 100,
    "Add at least one delivery item (up to 100).",
  );
  const quote = byId(r.Quotation);
  if (r.Quotation)
    requireValid(
      quote?.kind === "Quotes" && quote.Lead === r.Lead,
      "Choose a quotation for this customer.",
    );
  const pending = quote ? quoteLines(quote, rows, old?.id) : [];
  const delta = new Map<string, number>();
  function adjust(line: Row, sign: number) {
    const id = source(line);
    delta.set(id, rounded((delta.get(id) || 0) + sign * Number(line.Quantity)));
  }
  original.forEach((x) => adjust(x, 1));
  const result = next.map((x: Row) => {
    const stock = byId(x.Item);
    requireValid(
      stock?.kind === "Stock",
      "Select an inventory item for every line.",
    );
    requireValid(
      /^\d+(\.\d{1,9})?$/.test(x.Quantity) &&
        +x.Quantity > 0 &&
        Number.isFinite(+x.Quantity),
      "Enter positive delivery quantities.",
    );
    if (x.Assignment) {
      const a = byId(x.Assignment);
      requireValid(
        a?.kind === "Assignments" &&
          a.Item === x.Item &&
          (!a.Lead || a.Lead === r.Lead),
        "Invalid stock assignment.",
      );
    }
    const line: Row = {
      Item: x.Item,
      Quantity: String(x.Quantity),
      Product: stock.Item,
      Unit: stock.Unit,
      Description: String(x.Description || stock.Item).trim(),
      Assignment: x.Assignment || "",
    };
    if (x.Index !== undefined) {
      const expected = pending.find((p) => p.Index === x.Index);
      requireValid(
        expected && (!expected.Item || expected.Item === x.Item),
        "Product does not match the quotation.",
      );
      requireValid(
        !expected.Unit || expected.Unit === stock.Unit,
        "The quoted unit must match inventory.",
      );
      expected.Quantity = String(
        rounded(+expected.Quantity - Number(x.Quantity)),
      );
      requireValid(
        +expected.Quantity >= 0,
        "Delivery exceeds the remaining quoted quantity for " + stock.Item,
      );
      line.Index = x.Index;
    } else if (pending.some((p) => p.Item === x.Item)) {
      throw Error(
        "Use the quoted row for " +
          stock.Item +
          " or choose a manual delivery.",
      );
    }
    adjust(line, -1);
    return line;
  });
  for (const [id, change] of delta) {
    const item = byId(id);
    requireValid(
      item && (item.kind === "Stock" || item.kind === "Assignments"),
      "Original stock is unavailable.",
    );
    const key = item.kind === "Stock" ? "Quantity" : "Remaining";
    const value = rounded(+item[key] + change);
    requireValid(
      value >= 0 && Number.isFinite(value),
      "Insufficient available stock for " +
        ((item.Item && byId(item.Item)?.Item) || item.Item),
    );
    if (item.kind === "Assignments") {
      if (item.Status === "Returned" && change > 0) {
        const stock = byId(item.Item)!;
        stock.Quantity = String(rounded(+stock.Quantity + change));
        continue;
      }
      if (item.Status !== "Returned")
        item.Status = value ? "Assigned" : "Dispatched";
    }
    item[key] = String(value);
  }
  r.Lines = JSON.stringify(result);
}
