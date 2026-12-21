import React, { useLayoutEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Printer,
  X,
  Expand,
  ArrowLeft,
  CalendarClock,
  Phone,
  MapPin,
  UserRound,
  Hash,
  Package,
  FileText,
} from "lucide-react";
import type { Row } from "./model";
import { forms, permissions, permissionNames } from "./model";
import { lines } from "./delivery";
import "./popup.css";

export function Popup({
  children,
  close,
  view,
}: {
  children: React.ReactNode;
  close: () => void;
  view: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useLayoutEffect(() => {
    ref.current
      ?.querySelector<HTMLElement>("h2")
      ?.focus({ preventScroll: true });
  }, [view]);
  return (
    <dialog
      className="overlay"
      ref={ref}
      aria-labelledby="popup-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      {children}
    </dialog>
  );
}

// Measure complete grid rows so pagination also responds to font size, zoom and validation errors.
export function FitGrid({
  children,
  variant,
}: {
  children: React.ReactNode;
  variant: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const state = useRef({ index: 0, groups: [] as HTMLElement[][] });
  const [counter, setCounter] = useState([0, 1]);
  function display(index: number) {
    const { groups } = state.current;
    const page = Math.max(0, Math.min(index, groups.length - 1));
    state.current.index = page;
    groups.forEach((group, i) =>
      group.forEach((el) => {
        el.hidden = page !== i;
      }),
    );
    setCounter((old) =>
      old[0] === page && old[1] === groups.length ? old : [page, groups.length],
    );
  }
  useLayoutEffect(() => {
    const box = root.current!;
    const panel = box.closest<HTMLElement>(".overlay>form,.overlay>.paper");
    if (!panel) return;
    const nav = box.nextElementSibling as HTMLElement;
    function measure() {
      if (!panel || !box.isConnected) return;
      const all: HTMLElement[] = [];
      function collect(parent: HTMLElement) {
        for (const node of Array.from(parent.children) as HTMLElement[]) {
          if (node.dataset.fit) node.hidden = false;
          const css = getComputedStyle(node);
          if (css.display === "contents") collect(node);
          else if (css.display !== "none") {
            node.dataset.fit = "1";
            all.push(node);
          }
        }
      }
      collect(box);
      const height = (window.visualViewport?.height || window.innerHeight) - 32;
      const available =
        height - (panel.offsetHeight - box.offsetHeight - nav.offsetHeight);
      const groups: HTMLElement[][] = [[]];
      const limit = box.offsetHeight > available ? available - 44 : available;
      let first = all[0]?.offsetTop || 0,
        prev = -1;
      for (const el of all) {
        const y = el.offsetTop;
        if (
          prev !== y &&
          y + el.offsetHeight - first > limit &&
          groups.at(-1)!.length
        ) {
          groups.push([]);
          first = y;
        }
        groups.at(-1)!.push(el);
        prev = y;
      }
      const before = state.current.groups;
      state.current.groups = groups;
      const focus = groups.findIndex((g) =>
        g.some((el) => el.contains(document.activeElement)),
      );
      display(
        focus >= 0
          ? focus
          : before.length &&
              all.length > before.flat().length &&
              all.some((el) => el.classList.contains("product"))
            ? groups
                .map((g) => g.some((el) => el.classList.contains("product")))
                .lastIndexOf(true)
            : state.current.index,
      );
    }
    measure();
    const id = requestAnimationFrame(measure);
    const resize = () => measure();
    window.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("resize", resize);
    panel.addEventListener("load", resize, true);
    let invalid = false;
    const onInvalid = (e: Event) => {
      e.preventDefault();
      if (invalid) return;
      invalid = true;
      const input = e.target as HTMLInputElement;
      const index = state.current.groups.findIndex((g) =>
        g.some((el) => el.contains(input)),
      );
      if (index >= 0) display(index);
      input.focus({ preventScroll: true });
      input.setAttribute("aria-invalid", "true");
      const error = panel.querySelector<HTMLElement>(".validation");
      if (error)
        error.textContent =
          (input.getAttribute("aria-label") || input.placeholder || "Field") +
          " · " +
          input.validationMessage;
      queueMicrotask(() => {
        invalid = false;
      });
    };
    const clear = (e: Event) => {
      (e.target as HTMLElement).removeAttribute("aria-invalid");
      const error = panel.querySelector<HTMLElement>(".validation");
      if (error) error.textContent = "";
    };
    panel.addEventListener("invalid", onInvalid, true);
    panel.addEventListener("input", clear);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("resize", resize);
      panel.removeEventListener("load", resize, true);
      panel.removeEventListener("invalid", onInvalid, true);
      panel.removeEventListener("input", clear);
    };
  }, [children]);
  return (
    <>
      <div className={variant + " fitGrid"} ref={root}>
        {children}
      </div>
      <div className="pagebar" hidden={counter[1] < 2}>
        <button
          type="button"
          aria-label="Previous page"
          disabled={!counter[0]}
          onClick={() => display(counter[0] - 1)}
        >
          <ChevronLeft /> Previous
        </button>
        <span aria-live="polite">
          Page {counter[0] + 1} of {counter[1]}
        </span>
        <button
          type="button"
          aria-label="Next page"
          disabled={counter[0] + 1 === counter[1]}
          onClick={() => display(counter[0] + 1)}
        >
          Next <ChevronRight />
        </button>
      </div>
    </>
  );
}

const labels: Row = {
  Card: "Warranty card",
  Expiry: "Expiry date",
  Serial: "Serial number",
  Assigned: "Assigned to",
  Phone: "Phone number",
  AccessMode: "Feature access",
  Fitting: "Fitting photo",
  Photo: "Site photo",
  PaidOn: "Paid on",
  "Bank QR": "Payment QR",
  Role: "Role",
  Lead: "Customer",
  Tax: "GST",
  PaymentAtIssue: "Payment at issue",
  Reimbursed: "Paid with salary",
};
const symbols: Record<string, typeof Hash> = {
  Customer: UserRound,
  Name: UserRound,
  City: MapPin,
  Phone,
  Serial: Hash,
  Expiry: CalendarClock,
  Equipment: Package,
};
export function RecordView({
  x,
  rows,
  co,
  title,
  heading,
  Icon,
  status,
  show,
  actions,
  close,
  summary,
  error,
  get,
}: {
  x: Row;
  rows: Row[];
  co: Row;
  title: string;
  heading: string;
  Icon: typeof Hash;
  status: string;
  show: (r: Row, k: string) => React.ReactNode;
  actions: React.ReactNode;
  close: () => void;
  summary: React.ReactNode;
  error: string;
  get: (id: string) => Row;
}) {
  const [image, setImage] = useState(0),
    [zoom, enlarge] = useState(false);
  const fields = Object.entries({
    ...forms[x.kind],
    Gross: "",
    Advance: "",
    Net: "",
    Reimbursed: "",
    PaymentAtIssue: "",
    State: "",
    Total: "",
    Status: "",
    Payout: "",
    PaidOn: "",
    Remaining: "",
    Returned: "",
    ReturnedOn: "",
  } as Row);
  const photos = fields
    .filter(([k, t]) => x[k] && t.startsWith("image"))
    .map(([k]) => ({ caption: labels[k] || k, url: x[k] }));
  if (x.Items || x.Quote) {
    if (co["Bank QR"])
      photos.push({ caption: "Payment QR", url: co["Bank QR"] });
    photos.push({ caption: "Service request", url: "/qr" });
  }
  const photo = photos[image];
  const tone = ["Expired", "Rejected", "Disabled", "Out of stock"].includes(
    status,
  )
    ? "danger"
    : [
          "Expiring soon",
          "Open",
          "Pending",
          "Low stock",
          "Unpaid",
          "Partial",
        ].includes(status)
      ? "warning"
      : "";
  const render = (k: string, value: React.ReactNode, wide = false, key = k) => {
    const Symbol = symbols[k];
    return (
      <div className={"fact " + (wide ? "full" : "")} key={key}>
        <span>
          {Symbol && <Symbol />}
          {labels[k] || k}
        </span>
        <div>{value}</div>
      </div>
    );
  };
  if (x.Items) {
    const order = ["Lead", "Date", "Tax", "Items", "Terms"];
    fields.sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  }
  const info = fields.flatMap(([k, t]) => {
    if (k === "Products" && x.Products)
      return JSON.parse(x.Products).map((a: string[], i: number) =>
        render(
          "Material " + (i + 1),
          a[0] + " × " + a[1] + " " + (a[3] || ""),
          true,
          "product" + i,
        ),
      );
    if (k === "Items" && x.Items)
      return JSON.parse(x.Items).map(([a, b, c, u]: string[], i: number) =>
        render(
          "Item " + (i + 1),
          <>
            {a} · {b} {u} × ₹{c} <b>₹{(+b * +c).toLocaleString("en-IN")}</b>
          </>,
          true,
          "item" + i,
        ),
      );
    if (k === "Lines" && x.kind === "Challans")
      return lines(x).map((l, i) =>
        render(
          "Item " + (i + 1),
          <>
            {l.Product || get(l.Item)?.Item} · {l.Quantity}{" "}
            {l.Unit || get(l.Item)?.Unit}
            {l.Description && l.Description !== l.Product && (
              <small>{l.Description}</small>
            )}
          </>,
          true,
          "line" + i,
        ),
      );
    if (
      !x[k] ||
      t.startsWith("image") ||
      ["Password", "Permissions", "Status"].includes(k)
    )
      return [];
    if (t === "date" || t === "date?")
      return [
        render(
          k,
          new Date(x[k] + "T12:00:00").toLocaleDateString("en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          }),
        ),
      ];
    const value = show(x, k);
    if (typeof value === "string" && value.length > 110)
      return (value.match(/[\s\S]{1,110}/g) || []).map((v, i) =>
        render(i ? k + " (continued)" : k, v, true, k + i),
      );
    return [render(k, value, t === "area" || t === "area?")];
  });
  if (x.kind === "Roles" || x.kind === "Team") {
    const access =
      x.kind === "Roles"
        ? (x.Permissions || "").split(",").filter(Boolean)
        : permissions(x, rows);
    info.push(
      render(
        "Features",
        x.Panel === "Admin"
          ? "All features"
          : access.map((k) => permissionNames[k] || k).join(" · ") || "None",
        true,
      ),
    );
  }
  if (x.kind === "Expenses") info.push(render("Submitted by", get(x.by)?.Name));
  return (
    <section
      data-module={x.kind}
      className={"paper recordPanel " + (photo ? "withPhoto" : "")}
    >
      <div className="line popupHead controls">
        <span className="moduleIcon">
          <Icon />
        </span>
        <div className="headText">
          <small>
            {title} · {x.ReceiptNo || "#" + x.id.slice(0, 6)}
          </small>
          <h2 tabIndex={-1} id="popup-title">
            {heading}
          </h2>
        </div>
        {status && <span className={"statePill " + tone}>{status}</span>}
        <button
          className="printBtn"
          aria-label="Print / Save PDF"
          onClick={() => window.print()}
        >
          <Printer />
          <span>Print / Save PDF</span>
        </button>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {zoom && photo ? (
        <div className="zoomPhoto">
          <img alt={photo.caption} src={photo.url} />
          <button onClick={() => enlarge(false)}>
            <ArrowLeft /> Back to details
          </button>
        </div>
      ) : (
        <>
          <div className="recordLayout">
            <div className="recordFacts">
              <FitGrid variant="facts">
                {x.letter ? render("Experience letter", summary, true) : info}
              </FitGrid>
            </div>
            {photo && (
              <div className="attachment">
                <div className="attachTitle">
                  <FileText />
                  {photo.caption}
                </div>
                <button
                  className="photoOpen"
                  aria-label={"Enlarge " + photo.caption}
                  onClick={() => enlarge(true)}
                >
                  <img src={photo.url} alt={photo.caption} />
                  <Expand />
                </button>
                {photos.length > 1 && (
                  <div className="photoChoice">
                    {photos.map((p, i) => (
                      <button
                        key={p.caption}
                        aria-pressed={i === image}
                        onClick={() => setImage(i)}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          {!x.letter && summary}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <footer className="popupFoot">
            <small>{co.Name}</small>
            {actions}
          </footer>
        </>
      )}
    </section>
  );
}
