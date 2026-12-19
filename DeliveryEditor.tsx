import { paymentState } from "./business";
import React from "react";
import type { Row } from "./model";
import {
  lines,
  prepareDelivery,
  source,
  quoteLines,
  rounded,
} from "./delivery";
import { Trash2, Plus } from "lucide-react";
import "./delivery.css";

export function QuoteEditor({
  value,
  change,
  stock,
}: {
  value: string;
  change: (v: string) => void;
  stock: Row[];
}) {
  const items: string[][] = JSON.parse(value);
  function save() {
    change(JSON.stringify(items));
  }
  return (
    <div className="products">
      {items.map((a, i) => (
        <div className="product" key={i}>
          <div className="line">
            <strong>Item {i + 1}</strong>
            <button
              type="button"
              aria-label="Remove item"
              disabled={items.length === 1}
              onClick={() => {
                items.splice(i, 1);
                save();
              }}
            >
              <Trash2 />
            </button>
          </div>
          <select
            aria-label="Product"
            value={a[4] || ""}
            onChange={(e) => {
              const id = e.target.value,
                s = stock.find((x) => x.id === id);
              items[i] = [
                s?.Item || "",
                a[1],
                a[2],
                s?.Unit || (id === "service" ? "service" : ""),
                id,
              ];
              save();
            }}
          >
            <option value="">Custom product</option>
            <option value="service">Service · no dispatch</option>
            {stock.map((s) => (
              <option key={s.id} value={s.id}>
                {s.Item} · {s.Unit}
              </option>
            ))}
          </select>
          <label>
            Description
            <input
              required
              placeholder="Description"
              value={a[0]}
              onChange={(e) => {
                a[0] = e.target.value;
                save();
              }}
            />
          </label>
          <div className="qtyGrid">
            <label>
              Qty
              <input
                required
                type="number"
                min="0.000000001"
                step="any"
                value={a[1]}
                onChange={(e) => {
                  a[1] = e.target.value;
                  save();
                }}
              />
            </label>
            <label>
              Unit
              <input
                value={a[3] || ""}
                readOnly={!!a[4]}
                placeholder="pcs, m, kg"
                onChange={(e) => {
                  a[3] = e.target.value;
                  save();
                }}
              />
            </label>
            <label>
              Rate (₹)
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={a[2]}
                onChange={(e) => {
                  a[2] = e.target.value;
                  save();
                }}
              />
            </label>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => {
          items.push(["", "1", "0"]);
          save();
        }}
      >
        <Plus /> Add item
      </button>
    </div>
  );
}

export function DeliveryEditor({
  v,
  edit,
  rows,
}: {
  v: Row;
  edit: (x: Row) => void;
  rows: Row[];
}) {
  const get = (id: string) => rows.find((x) => x.id === id);
  const stock = rows.filter((x) => x.kind === "Stock");
  const items = lines(v);
  const old = lines(get(v.id));
  const eligible = (x: Row) =>
    x.kind === "Quotes" &&
    x.State !== "Draft" &&
    (v.Allow === "yes" ||
      x.id === v.Quotation ||
      paymentState(x, rows) !== "Unpaid");
  const quotes = rows.filter((x) => eligible(x) && x.Lead === v.Lead);
  const q = get(v.Quotation);
  const pending = q ? quoteLines(q, rows, v.id) : [];
  function save() {
    edit({ ...v, Lines: JSON.stringify(items) });
  }
  function available(id: string) {
    const r = get(id);
    if (!r) return 0;
    return rounded(
      Number(r.Remaining ?? r.Quantity) +
        old
          .filter((l) => source(l) === id)
          .reduce((a, l) => a + Number(l.Quantity), 0),
    );
  }
  return (
    <div className="products">
      <label>
        <input
          type="checkbox"
          checked={v.Allow === "yes"}
          onChange={(e) =>
            v.id
              ? edit({ ...v, Allow: e.target.checked ? "yes" : "" })
              : edit(
                  prepareDelivery(
                    {
                      ...v,
                      Allow: e.target.checked ? "yes" : "",
                      Exception: "",
                      Lead: "",
                      Recipient: "",
                    },
                    rows,
                  ),
                )
          }
        />{" "}
        Include unpaid customers
      </label>
      <label>
        Customer
        <select
          aria-label="Lead"
          value={v.Lead || ""}
          required
          disabled={!!v.id}
          onChange={(e) => {
            const Lead = e.target.value;
            edit(
              prepareDelivery(
                {
                  ...v,
                  Lead,
                  Exception: "",
                  Recipient: get(Lead)?.Customer || "",
                },
                rows,
              ),
            );
          }}
        >
          <option value="">Select customer…</option>
          {rows
            .filter(
              (r) =>
                r.kind === "Leads" &&
                (v.Allow === "yes" ||
                  r.id === v.Lead ||
                  rows.some((x) => eligible(x) && x.Lead === r.id)),
            )
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.Customer} · {x.City} · {x.id.slice(0, 6)}
              </option>
            ))}
        </select>
      </label>
      {v.Lead && (
        <label>
          Source
          <select
            aria-label="Quotation"
            value={v.Quotation || ""}
            onChange={(e) => edit(prepareDelivery(v, rows, e.target.value))}
          >
            <option value="">Manual delivery</option>
            {quotes.map((r) => (
              <option key={r.id} value={r.id}>
                Quotation #{r.id.slice(0, 6)} · {r.Date} ·{" "}
                {paymentState(r, rows)}
              </option>
            ))}
          </select>
        </label>
      )}
      {v.Lead && (!q || paymentState(q, rows) === "Unpaid") && (
        <label>
          Unpaid or manual delivery · exception reason
          <input
            aria-label="Exception"
            required
            value={v.Exception || ""}
            onChange={(e) => edit({ ...v, Exception: e.target.value })}
          />
        </label>
      )}
      {q && (
        <small>
          Undelivered products from quotation #{q.id.slice(0, 6)}. Services are
          excluded. Reduce quantities or remove rows for a partial delivery.
        </small>
      )}
      {!items.length && (
        <p>
          No items selected. Add a product or choose a quotation with remaining
          units.
        </p>
      )}
      {items.map((l, i) => {
        const s = get(l.Item);
        const assignments = rows.filter(
          (a) =>
            a.kind === "Assignments" &&
            a.Item === l.Item &&
            (!a.Lead || a.Lead === v.Lead) &&
            (available(a.id) > 0 || l.Assignment === a.id),
        );
        const expected = pending.find((x) => x.Index === l.Index);
        const limit = rounded(
          available(source(l)) -
            items
              .filter((x) => x !== l && source(x) === source(l))
              .reduce((n, x) => n + Number(x.Quantity), 0),
        );
        return (
          <div className="product" key={i}>
            <div className="line">
              <strong>
                {expected
                  ? "Quoted · " + expected.Description
                  : "Item " + (i + 1)}
              </strong>
              <button
                aria-label="Remove item"
                type="button"
                onClick={() => {
                  items.splice(i, 1);
                  save();
                }}
              >
                <Trash2 />
              </button>
            </div>
            <label>
              Inventory product
              <select
                required
                aria-label="Item"
                value={l.Item || ""}
                onChange={(e) => {
                  l.Item = e.target.value;
                  l.Assignment = "";
                  if (!expected) l.Description = get(l.Item)?.Item || "";
                  save();
                }}
              >
                <option value="">Match an inventory item…</option>
                {stock
                  .filter(
                    (x) =>
                      x.id === l.Item ||
                      (!expected?.Item &&
                        (available(x.id) > 0 ||
                          rows.some(
                            (a) =>
                              a.kind === "Assignments" &&
                              a.Item === x.id &&
                              +a.Remaining > 0,
                          ))),
                  )
                  .map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.Item} · {x.Unit}
                    </option>
                  ))}
              </select>
            </label>
            {assignments.length > 0 && (
              <label>
                Dispatch from
                <select
                  aria-label="Dispatch from"
                  value={l.Assignment || ""}
                  onChange={(e) => {
                    l.Assignment = e.target.value;
                    save();
                  }}
                >
                  <option value="">Warehouse</option>
                  {assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {get(a.Employee)?.Name} · {available(a.id)} {s?.Unit} ·{" "}
                      {a.id.slice(0, 6)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Description
              <input
                required
                value={l.Description ?? s?.Item ?? ""}
                onChange={(e) => {
                  l.Description = e.target.value;
                  save();
                }}
              />
            </label>
            <div className="qtyGrid">
              <label>
                Quantity
                <input
                  aria-label="Quantity"
                  required
                  type="number"
                  min="0.000000001"
                  step="any"
                  max={Math.min(limit, Number(expected?.Quantity ?? Infinity))}
                  value={l.Quantity}
                  onChange={(e) => {
                    l.Quantity = e.target.value;
                    save();
                  }}
                />
              </label>
              <label>
                Unit
                <input readOnly value={s?.Unit || l.Unit || ""} />
              </label>
              <label>
                Available
                <strong>
                  {limit} {s?.Unit}
                </strong>
              </label>
            </div>
            {expected && (
              <small>
                Remaining on quote · {expected.Quantity} {expected.Unit}
              </small>
            )}
          </div>
        );
      })}
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            items.push({ Item: "", Quantity: "1" });
            save();
          }}
        >
          <Plus /> Add item
        </button>
        {pending
          .filter(
            (l) => +l.Quantity > 0 && !items.some((x) => x.Index === l.Index),
          )
          .map((l) => (
            <button
              type="button"
              key={l.Index}
              onClick={() => {
                items.push(l);
                save();
              }}
            >
              Restore {l.Description}
            </button>
          ))}
      </div>
    </div>
  );
}
