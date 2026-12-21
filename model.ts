export type Row = Record<string, string>;
export const units =
  "Air conditioner|Heat pump|Recirculation pump|Pressure pump|Solar cold storage";
const contact = {
  Customer: "text",
  Phone: "tel",
  City: "text",
  Equipment: units,
};
const field = {
  Lead: "@Leads",
  Engineer: "@Team",
  Scheduled: "datetime-local",
  Location: "text",
  Requirements: "area",

  Details: "area?",
  GPS: "gps?",
  Photo: "image?",
};
export const mode = "UPI|Bank transfer|Card|Cash|Cheque|Other";
export const stages = [
  "Lead",
  "Visit",
  "Quotation",
  "Payment",
  "Dispatch",
  "Installation",
  "Completed",
];
export const forms: Record<string, Row> = {
  Leads: {
    ...contact,
    Address: "text?",
    Assigned: "@Team?",
    Collaborators: "people?",
    Followup: "date?",

    Source: "Referral|Website|Phone|Walk-in|IndiaMART|WhatsApp|Other?",
    Priority: "Warm|Hot|Cold?",
    Budget: "number?",

    Notes: "area?",
    Stage: [...stages, "Lost"].join("|"),
  },
  Visits: {
    ...field,
    "Visited at": "datetime-local?",
    Met: "Yes|No?",
    Products: "bom?",
    Status: "Scheduled|Reported",
  },
  Quotes: {
    Lead: "@Leads",
    Items: "items",
    Tax: "18|5",
    Due: "date?",
    Warranty: "text?",
    Decision: "Undecided|Buying|Not buying",
    Terms: "area?",
    Date: "date",
  },
  Payments: {
    Quote: "@Quotes",
    Amount: "number",
    Mode: mode,
    Date: "date",
    Reference: "text?",
  },
  Stock: {
    Item: "text",
    Unit: "text",
    Quantity: "number",
    Threshold: "number",
    Vendor: "text?",
    GRN: "text?",
  },
  Challans: {
    Lead: "@Leads",
    Quotation: "@Quotes",
    Lines: "delivery",
    Date: "date",
    Recipient: "text",
    Driver: "text",
    "Vehicle number": "text",
    "Vehicle model": "text",
    "E-way bill": "text?",
    Photo: "image?",
    Notes: "area?",
  },
  Assignments: {
    Item: "@Stock",
    Employee: "@Team",
    Lead: "@Leads?",
    Quantity: "number",
    Date: "date",
    Notes: "area?",
  },
  Installations: {
    ...field,
    Materials: "area",
    Cost: "number",
    Fitting: "image?",
    Status: "Scheduled|Installed",
  },
  Complaints: {
    ...contact,
    Description: "area",
    Photo: "image?",
    Engineer: "@Team?",
    Status: "Open|In progress|Resolved",
  },
  Warranties: { ...contact, Serial: "text", Expiry: "date", Card: "image" },
  Expenses: {
    Lead: "@Leads?",
    Category: "Food|Fuel|Transport|Stay|Other",
    Description: "text",
    Amount: "number",
    Mode: mode,
    Date: "date",
    Receipt: "image?",
  },
  Payroll: {
    Employee: "@Team",
    Month: "month",
    Salary: "number",
    Days: "number?",
    OT: "number?",
    Incentives: "number?",
    Deductions: "number?",
    Mode: mode,
    Date: "date",
  },
  Team: {
    Name: "text",
    Phone: "tel",
    Username: "text",
    Password: "password?",
    Role: "@Roles?",
    Department: "@Departments?",
    AccessMode: "Role|Custom",
    Permissions: "permissions?",
    Salary: "number",
    Joined: "date",
    Access: "Active|Disabled",
  },
  Departments: { Name: "text" },
  Roles: { Name: "text", Permissions: "permissions?" },
  Company: {
    Name: "text",
    Address: "area",
    Phone: "tel",
    GSTIN: "text?",
    Logo: "image?",
    Signature: "image?",
    "Bank QR": "image?",
    Heading: "text",
    Footer: "area?",
    Accent: "color",
    "Dispatch minimum (%)": "number",
    "Warranty alert days": "number",
  },
  Targets: {
    Employee: "@Team",
    Month: "month",
    KRA: "text",
    KPI: "Leads created|Visits reported|Installations completed|Complaints resolved|Payments collected|Custom",
    Target: "number",
    Actual: "number?",
  },
  Advances: {
    Employee: "@Team",
    Month: "month",
    Amount: "number",
    Mode: mode,
    Date: "date",
    Notes: "text?",
  },
  Tasks: {
    Type: "Task|Appointment",
    Title: "text",
    Scheduled: "datetime-local",
    Assigned: "@Team",
    Lead: "@Leads?",
    Location: "text?",
    Details: "area?",
    Status: "Open|Done|Cancelled",
  },
  PaySettings: { Basis: "Calendar days|26 days|30 days", Rate: "number" },
};
export const optional = (t: string) => t.endsWith("?");
export const payable = (r: Row) =>
  Math.round(
    JSON.parse(r.Items).reduce(
      (a: number, b: string[]) => a + Number(b[1]) * Number(b[2]),
      0,
    ) *
      (100 + Number(r.Tax)),
  ) / 100;
export const day = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
export const modules = [
  "Leads",
  "Visits",
  "Installations",
  "Complaints",
  "Warranties",
  "Expenses",
  "Stock",
  "Quotes",
  "Payments",
  "Challans",
  "Assignments",
  "Payslips",
  "ReviewExpenses",
  "Payroll",
  "Analytics",
  "Reports",
  "Targets",
];
export const templates: Record<string, string> = {
  Engineer: "Leads,Visits,Installations,Complaints,Warranties,Expenses",
  HR: "Expenses,ReviewExpenses,Payroll,Complaints",
  "Sales / Installation": "Leads,Visits,Installations,Quotes",
  Accounts: "",
  "Inventory management": "Stock,Challans,Installations,Assignments",
};
export const permissionNames: Row = {
  Targets: "Manage KRA and KPI targets",
  Leads: "Leads and follow-ups",
  Assignments: "Assign inventory",
  Payslips: "View own payslips",
  Expenses: "Submit own expenses",
  ReviewExpenses: "Review and pay team expenses",
  Payroll: "Manage payroll and view salaries",
  Analytics: "Analytics for permitted modules",
  Visits: "Site visits",
  Quotes: "Quotations",
  Stock: "Inventory",
  Challans: "Delivery challans",
};
export function permissions(u: Row, rows: Row[]) {
  const role = rows.find((r) => r.kind === "Roles" && r.id === u.Role);
  const csv =
    u.AccessMode === "Custom"
      ? u.Permissions
      : role
        ? role.Permissions
        : u.Role
          ? ""
          : "Expenses";
  return (csv || "").split(",").filter((k) => modules.includes(k));
}
export function allowed(u: Row, rows: Row[], kind: string) {
  if (u.Panel === "Admin") return true;
  if (u.Panel !== "Employee") return false;
  const features = permissions(u, rows);
  if (kind === "Tasks") return features.includes("Leads");
  if (kind === "PaySettings" || kind === "Advances")
    return features.includes("Payroll");
  return (
    features.includes(kind) ||
    (kind === "Expenses" && features.includes("ReviewExpenses"))
  );
}
export const label = (r: Row) =>
  r.Customer || r.Name || r.Item || r.kind + " " + r.id.slice(0, 6);
