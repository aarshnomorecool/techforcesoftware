import { randomUUID } from "node:crypto";
import { day, payable, stages, units, templates, type Row } from "./model";
import { sampleLeads } from "./samples";
import QR from "qrcode";

// Used only by the isolated loopback demo and the disposable test database.
export async function demoRecords(
  owner: Row,
  company: Row,
  passwordHash: () => string,
) {
  const today = day();
  const date = (n: number) =>
    new Date(Date.parse(today) + 86400000 * n).toISOString().slice(0, 10);
  const rows: Row[] = [];
  const add = (kind: string, values: Row) => {
    const x: Row = {
      id: randomUUID(),
      kind,
      by: owner.id,
      created: new Date().toISOString(),
      Demo: "yes",
      ...values,
    };
    rows.push(x);
    return x;
  };
  Object.assign(owner, {
    Name: "Asha Kapoor",
    Phone: "0000001099",
    Salary: "68000",
    Joined: date(-1180),
  });
  Object.assign(company, {
    Address: "Demo office, Gomti Nagar, Lucknow",
    Phone: "0000001098",
    Accent: "#16665b",
    Footer: "Training sample only. No payment is due.",
    Name: "NewEra Solutions · Demo",
  });
  const departments = [
    "Field service",
    "Sales",
    "Accounts",
    "Warehouse",
    "Human resources",
  ].map((Name) => add("Departments", { Name }));
  const roles = [
    "Engineer",
    "Sales / Installation",
    "Accounts",
    "Inventory management",
    "HR",
  ].map((Name, i) =>
    add("Roles", {
      Name,
      Permissions: [
        templates.Engineer,
        templates["Sales / Installation"],
        templates.Accounts,
        templates["Inventory management"],
        templates.HR,
      ][i],
    }),
  );
  const team = [
    "Neha Sharma",
    "Ravi Verma",
    "Manoj Singh",
    "Riya Dubey",
    "Adil Khan",
    "Kavita Sen",
  ].map((Name, i) => {
    const role = [0, 0, 1, 2, 3, 4][i];
    return add("Team", {
      Name,
      Phone: "000000" + (1050 + i),
      Username: ["employee", "ravi", "manoj", "riya", "adil", "hr"][i],
      Panel: "Employee",
      AccessMode: i === 1 ? "Custom" : "Role",
      Permissions:
        i === 1 ? "Visits,Installations,Warranties,Expenses,Stock" : "",
      Hash: passwordHash(),
      Role: roles[role].id,
      Department: departments[role].id,
      Access: "Active",
      Joined: date(-540 + i * 38),
      Salary: String([34000, 32000, 28000, 41000, 24000, 54000][i]),
    });
  });
  const products = units.split("|");
  const catalog: [string, string, number, number, number?][] = [
    ["Split AC · 1.5 ton", "units", 12, 4],
    ["Heat pump · 200 L", "units", 3, 3],
    ["Recirculation pump · 25 mm", "units", 6, 2],
    ["Pressure booster · 1 HP", "units", 8, 3],
    ["Solar cold room · 5 t", "kits", 2, 1],
    ["Copper pipe · 1/4 inch", "m", 48, 50],
    ["Copper pipe · 1/2 inch", "m", 125, 50, 0],
    ["Insulation sleeve · 13 mm", "m", 110, 40],
    ["Drain hose · 20 mm", "m", 28, 30],
    ["AC outdoor bracket", "pairs", 14, 6],
    ["Voltage stabilizer · 4 kVA", "units", 0, 2],
    ["Solar module · 540 W", "panels", 32, 10, 3],
    ["Inverter · 5 kW", "units", 4, 2, -2],
    ["Ball valve · 25 mm", "units", 18, 8],
    ["Pressure gauge", "units", 7, 5],
    ["Non-return valve · 1 inch", "units", 3, 4],
    ["Power cable · 4 sq mm", "m", 270, 100],
    ["Anchor bolts · M10", "boxes", 5, 2],
  ];
  const stock = catalog.map(([Item, Unit, q, t], index) =>
    add("Stock", {
      Item,
      Unit,
      Quantity: String(q),
      Threshold: String(t),
      Vendor: "Demo Supplies",
      GRN: "GRN-" + String(100 + index),
      Receipts: JSON.stringify([
        {
          Date: date(-45),
          Vendor: "Demo Supplies",
          GRN: "GRN-" + String(100 + index),
          Quantity: String(q),
        },
      ]),
    }),
  );
  add("Targets", {
    Employee: team[0].id,
    Month: date(0).slice(0, 7),
    KRA: "Field service",
    KPI: "Visits reported",
    Target: "12",
  });
  add("Advances", {
    Employee: team[0].id,
    Month: date(0).slice(0, 7),
    Date: date(0),
    Amount: "500",
    Mode: "UPI",
  });
  const leads = sampleLeads().map((lead, i) =>
    add("Leads", {
      ...lead,
      Source: ["Phone", "Referral", "IndiaMART"][i % 3],
      Priority: ["Hot", "Warm", "Cold"][i % 3],
      Budget: String(
        [49000, 85000, 17000, 21000, 400000][products.indexOf(lead.Equipment)],
      ),
      Contacted: lead.Stage === "Lead" && i > 4 ? "yes" : "",
      Next: "Call",

      Assigned: team[i % 2 ? 2 : 0].id,
    }),
  );
  add("Tasks", {
    Type: "Appointment",
    Title: "Confirm equipment requirements",
    Scheduled: date(0) + "T15:30",
    Assigned: team[2].id,
    Lead: leads[0].id,
    Location: leads[0].Address,
    Status: "Open",
  });
  // Placeholders carry a non-URL sample identifier; no bank details or real site photos.
  const sample = (name: string) =>
    QR.toDataURL("DEMO ONLY / " + name, { width: 128 });
  for (const [i, x] of leads.entries()) {
    const stage = stages.indexOf(x.Stage),
      p = products.indexOf(x.Equipment),
      Lead = x.id,
      Engineer = team[i % 2].id;
    const field = {
      Lead,
      Engineer,
      Location: x.Address + ", " + x.City,
      Requirements: "Verify power supply and mounting clearance",
      Materials: stock[p].Item + ", fittings and cable",
      Details: x.Notes,
    };
    const at = stage === 6 ? -i * 9 : stage === 4 ? -38 : -8;
    const gps = "26.8467, 80.9462 · " + date(at) + "T05:30:00Z";
    if (stage >= 1) {
      const done = stage > 1 || i === 1;
      add("Visits", {
        ...field,
        Scheduled: date(done ? at : [1, 8, 13].indexOf(i) - 1) + "T10:30",
        Status: done ? "Reported" : "Scheduled",
        Met: done ? "Yes" : "Pending",
        ...(done
          ? {
              GPS: gps,
              Photo: await sample("Site " + i),
              "Bill of materials": field.Materials,
              Products: JSON.stringify([
                [stock[p].Item, "1", "0", stock[p].Unit, stock[p].id],
                [stock[16].Item, "4", "0", stock[16].Unit, stock[16].id],
              ]),
            }
          : {}),
      });
    }
    if (stage >= 2) {
      const rate = [38500, 74000, 9700, 18000, 350000][p];
      const q = add("Quotes", {
        Lead,
        Items: JSON.stringify([
          [stock[p].Item, "1", String(rate), stock[p].Unit, stock[p].id],
          ["Power cable · 4 sq mm", "4", "150", stock[16].Unit, stock[16].id],
          ["Fittings and labour", "1", "1600", "service", "service"],
        ]),
        Tax: "18",
        Warranty: "12 months",
        Terms: "Includes installation. Valid for 15 days.",
        Date: date(at + 1),
      });
      if (stage >= 3)
        add("Payments", {
          Quote: q.id,
          Amount: String(
            payable(q) * (stage === 3 ? (i === 3 ? 0.75 : 0.5) : 1),
          ),
          Mode: i % 2 ? "UPI" : "Bank transfer",
          Reference: "DEMO-PAY-" + (101 + i),
          Date: date(at + 2),
        });
    }
    if (stage >= 4) {
      const item = stock[p];
      add("Challans", {
        Driver: "Demo driver",
        "Vehicle model": "Tata Ace",
        "Vehicle number": "DEMO-101",
        PaymentAtIssue: "Paid",
        Lead,
        Quotation: rows.find((x) => x.kind === "Quotes" && x.Lead === Lead)!.id,
        Lines: JSON.stringify([
          {
            Item: item.id,
            Index: "0",
            Product: item.Item,
            Description: item.Item,
            Unit: item.Unit,
            Quantity: "1",
          },
        ]),
        Recipient: x.Customer,
        Date: date(at + 3),
      });
      item.Quantity = String(+item.Quantity - 1);
    }
    if (stage >= 5) {
      const done = stage === 6;
      add("Installations", {
        ...field,
        Cost: "2200",
        Scheduled: date(done ? at + 4 : 0) + "T14:00",
        Status: done ? "Installed" : "Scheduled",
        ...(done
          ? {
              GPS: gps.replace(date(at), date(at + 4)),
              Fitting: await sample("Fitting " + i),
            }
          : {}),
      });
    }
    if (stage === 6) {
      const contact = {
        Customer: x.Customer,
        Phone: x.Phone,
        City: x.City,
        Equipment: x.Equipment,
      };
      const n = [6, 12, 17].indexOf(i);
      add("Warranties", {
        ...contact,
        Serial: "NE-DEMO-" + (2400 + i),
        Expiry: date([240, 12, -16][n]),
        Card: await sample("Warranty NE-DEMO-" + (2400 + i)),
      });
      add("Complaints", {
        ...contact,
        Description: [
          "Water takes too long to heat",
          "Indoor unit dripping water",
          "Noise at startup",
        ][n],
        Status: ["Open", "In progress", "Resolved"][n],
        Engineer,
        by: "public",
      });
    }
  }
  for (const [i, e] of team.entries()) {
    const month = new Date(Date.parse(today.slice(0, 7) + "-01") - 86400000)
      .toISOString()
      .slice(0, 7);
    for (let back = 1; back <= 4; back++) {
      const dt = new Date(month + "-01");
      dt.setUTCMonth(dt.getUTCMonth() - back);
      const m = dt.toISOString().slice(0, 7);
      add("Payroll", {
        Employee: e.id,
        Month: m,
        Salary: e.Salary,
        Total: e.Salary,
        Mode: "Bank transfer",
        Date: m + "-28",
      });
    }
    const payroll = add("Payroll", {
      Employee: e.id,
      Month: month,
      Salary: e.Salary,
      Days: String(
        new Date(Date.parse(today.slice(0, 7) + "-01") - 86400000).getUTCDate(),
      ),
      Gross: String(+e.Salary + 500),
      OT: "0",
      Incentives: "500",
      Deductions: "500",
      Net: e.Salary,
      Advance: "0",
      Reimbursed: i === 0 ? "480" : "0",
      Total: String(+e.Salary + (i === 0 ? 480 : 0)),
      Mode: "Bank transfer",
      Date: month + "-28",
    });
    const Status = [
      "Pending",
      "With salary",
      "Separate",
      "Paid separately",
      "Rejected",
      "Pending",
    ][i];
    add("Expenses", {
      by: e.id,
      Lead: leads[i + 1].id,
      Category: ["Fuel", "Transport", "Food", "Stay", "Other", "Transport"][i],
      Description: [
        "Site inspection travel",
        "Van hire",
        "Lunch on site",
        "Overnight stay",
        "Packing supplies",
        "Client meeting travel",
      ][i],
      Amount: String([680, 1250, 320, 1800, 210, 760][i]),
      Mode: i % 2 ? "Cash" : "UPI",
      Date: date(-i),
      Status,
      ...(Status === "Paid separately" ? { PaidOn: date(-1) } : {}),
      ...(Status === "Pending"
        ? {}
        : { reviewer: owner.id, Payout: "Bank transfer" }),
    });
    if (!i)
      add("Expenses", {
        by: e.id,
        Lead: leads[6].id,
        Category: "Fuel",
        Description: "Installation travel",
        Amount: "480",
        Mode: "UPI",
        Date: month + "-15",
        Status: "Paid with salary",
        Payroll: payroll.id,
        Payout: "Bank transfer",
        reviewer: owner.id,
      });
  }
  add("Assignments", {
    Item: stock[16].id,
    Employee: team[0].id,
    Lead: leads[1].id,
    Quantity: "10",
    Remaining: "10",
    Date: today,
    Status: "Assigned",
  });
  stock[16].Quantity = String(+stock[16].Quantity - 10);
  return rows;
}
