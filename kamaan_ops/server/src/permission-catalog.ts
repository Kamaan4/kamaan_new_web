/** Stable permission keys for RBAC (company custom roles). */

export type PermissionCatalogEntry = {
  key: string;
  label: string;
  group: string;
};

export const PERMISSION_CATALOG: PermissionCatalogEntry[] = [
  { group: "Clients", key: "clients.view", label: "View clients & client detail" },
  { group: "Clients", key: "clients.create", label: "Create clients" },
  { group: "Clients", key: "clients.edit", label: "Edit client profile & billing address" },
  { group: "Clients", key: "clients.delete", label: "Delete clients" },
  { group: "Clients", key: "clients.internal_notes", label: "View / edit internal notes" },
  { group: "Clients", key: "clients.billing_plans", label: "Manage billing plans" },
  { group: "Clients", key: "clients.billable_items", label: "Manage billable items" },
  { group: "Quotes & invoices", key: "quotes.view", label: "View quotes" },
  { group: "Quotes & invoices", key: "quotes.manage", label: "Create / edit / send quotes" },
  { group: "Quotes & invoices", key: "invoices.view", label: "View invoices & drafts" },
  { group: "Quotes & invoices", key: "invoices.manage", label: "Create / edit / send invoices" },
  { group: "Catalog", key: "products.view", label: "View products" },
  { group: "Catalog", key: "products.manage", label: "Manage products" },
  { group: "Finance", key: "bank_accounts.view", label: "View bank accounts" },
  { group: "Finance", key: "bank_accounts.manage", label: "Manage bank accounts" },
  { group: "CRM", key: "crm.view", label: "Open CRM workspace" },
  { group: "CRM", key: "crm.manage", label: "Edit CRM pipeline & contacts" },
  { group: "Sales", key: "sales.cockpit", label: "Use the Sales cockpit (cold outreach leads)" },
  { group: "EMS", key: "ems.view", label: "Open EMS workspace" },
  { group: "EMS", key: "ems.manage", label: "Manage shifts, calendar, hiring" },
  { group: "Tasks", key: "tasks.view", label: "Tasks / home overview" },
  { group: "Tasks", key: "tasks.kanban", label: "Kanban boards" },
  { group: "Tasks", key: "tasks.chat", label: "Team chat & direct messages" },
  { group: "Tasks", key: "tasks.assign", label: "Assign tasks to other people" },
  { group: "Tasks", key: "departments.view", label: "Departments view — see & allocate every person's tasks" },
  { group: "Projects", key: "projects.view", label: "View projects" },
  { group: "Projects", key: "projects.manage", label: "Create / edit projects & allocate work" },
  { group: "Projects", key: "requests.triage", label: "Receive & triage incoming client requests" },
  { group: "Marketing", key: "marketing.view", label: "View marketing (SEO, Meta, Google Ads)" },
  { group: "Marketing", key: "marketing.manage", label: "Manage marketing campaigns & settings" },
  { group: "Client services", key: "client_services.view", label: "Open Client services mode" },
  { group: "Client services", key: "client_services.manage", label: "Add / edit service clients, connections & key info" },
  { group: "Admin", key: "admin.users", label: "Manage user accounts" },
  { group: "Admin", key: "admin.roles", label: "Manage roles & permissions" },
  { group: "Settings", key: "settings.company", label: "Company settings" },
];

export const ALL_PERMISSION_KEYS: string[] = PERMISSION_CATALOG.map((p) => p.key);

/** Keys granted to legacy `USER` rows with no custom role.
 * Slim employee baseline: work + chat + HR view — not Money, CRM manage, Sales cockpit,
 * departments, marketing, or admin. Use a custom role to grant more. */
export const LEGACY_USER_DEFAULT_PERMISSION_KEYS: string[] = ALL_PERMISSION_KEYS.filter(
  (k) =>
    !k.startsWith("admin.") &&
    !k.startsWith("marketing.") &&
    !k.startsWith("client_services.") &&
    !k.startsWith("invoices.") &&
    !k.startsWith("quotes.") &&
    !k.startsWith("products.") &&
    !k.startsWith("bank_accounts.") &&
    !k.startsWith("crm.") &&
    !k.startsWith("sales.") &&
    k !== "clients.create" &&
    k !== "clients.edit" &&
    k !== "clients.delete" &&
    k !== "clients.billing_plans" &&
    k !== "clients.billable_items" &&
    k !== "clients.internal_notes" &&
    k !== "departments.view" &&
    k !== "settings.company" &&
    k !== "requests.triage" &&
    k !== "projects.manage" &&
    k !== "ems.manage"
);
