import { randomUUID } from "node:crypto";
import { templates, type Row } from "./model";

// The original owner was created before the CRM added timestamps to new accounts.
export function migrateAccess(rows: Row[]) {
  const accounts = rows.filter((r) => r.kind === "Team");
  if (accounts.some((r) => r.Owner === "yes" && r.AccessVersion === "2"))
    return false;
  const active = accounts.filter(
    (r) => r.Access === "Active" && ["Superadmin", "Admin"].includes(r.Panel),
  );
  const owner =
    active.find((r) => r.Owner === "yes") ||
    active.find((r) => r.Panel === "Superadmin" && !r.created) ||
    active.find((r) => r.Panel === "Superadmin" && r.Username === "owner") ||
    active.find((r) => r.Panel === "Superadmin") ||
    active.find((r) => r.Username === "owner") ||
    active[0];
  if (!owner) throw Error("Missing active workspace owner");
  const aliases: Row = {
    sales: "Sales / Installation",
    "accounts officer": "Accounts",
    storekeeper: "Inventory management",
  };
  for (const role of rows.filter((x) => x.kind === "Roles")) {
    const old = role.Name.trim().toLowerCase();
    const name =
      aliases[old] ||
      Object.keys(templates).find((k) => k.toLowerCase() === old);
    if (name && name !== "Engineer") {
      role.Name = name;
      role.Permissions = templates[name];
    }
  }
  for (const [Name, Permissions] of Object.entries(templates)) {
    if (
      !rows.some(
        (r) =>
          r.kind === "Roles" &&
          r.Name.trim().toLowerCase() === Name.toLowerCase(),
      )
    )
      rows.push({
        kind: "Roles",
        Name,
        Permissions,
        id: randomUUID(),
        by: owner.id,
      });
  }
  for (const a of accounts) {
    if (a === owner) {
      a.Owner = "yes";
      a.AccessVersion = "2";
      a.Panel = "Admin";
      continue;
    }
    if (!a.Role && !a.AccessMode && a.Panel === "Employee") {
      a.AccessMode = "Custom";
      a.Permissions = templates.Engineer;
    }
    a.Panel = "Employee";
    a.AccessMode ||= "Role";
  }
  return true;
}
