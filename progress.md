# NewEra CRM progress

Updated 21 December 2026.

## Product context

NewEra Solutions installs and maintains air conditioners, heat pumps, recirculation pumps, pressure pumps and solar operated cold storage. The product goal is an industrial SaaS CRM covering sales, field work, stock, collections and employee operations.

The current application is a single-company pilot. Multi-tenant SaaS infrastructure is still pending. This file records the requirements, implemented behavior, verification and remaining work so development can continue with context.

Repository is https://github.com/aarshnomorecool/techforcesoftware on main.

## Agreed product direction

- Use React, TypeScript, Express and PostgreSQL, with PGlite for local development.
- Keep two panels, Admin and Employee. The owner is the sole Admin.
- Provide employee roles for Engineer, HR, Sales / Installation, Accounts and Inventory management.
- Let the owner grant role permissions and individual overrides. Assignment supports coordination and does not restrict visibility within an enabled module.
- Use the supplied CRM references and original format.html for the design direction. Current screens use white cards, light grey backgrounds and teal accents.
- Keep lead creation simple and make the next action depend on completed work.
- Exclude solar-specific documentation, finance and net metering stages from the lead flow.
- Use fixed departments. The expense feature called Rework still needs clarification before implementation.

## Architecture and source map

The React client is built with Vite. Express validates actions and access. The database stores company records in a versioned JSONB workspace with optimistic revision checks. PostgreSQL is supported through DATABASE_URL. Local PGlite uses ./data.

| Files | Responsibility |
| --- | --- |
| main.tsx | Navigation, forms, authentication screens and application state |
| Sales.tsx, sales.css | Lead list, pipeline, lead detail and dashboard |
| flow.ts | Required next step, dispatch eligibility and installation defaults |
| Operations.tsx, operations.css | Calendar, receipt collection views and GPS address lookup |
| Related.tsx | Customers, projects, attendance and spreadsheet lead import |
| Workflows.tsx | Operational module screens |
| model.ts, business.ts | Schemas, permission defaults and calculations |
| server.ts, access.ts | API, persistence, sessions and legacy access migration |
| DeliveryEditor.tsx, delivery.ts | Quotation items, delivery lines and stock reconciliation |
| Popup.tsx, popup.css | Detail dialogs, editing and print presentation |
| Reports.tsx, Analytics.tsx, cashflow.ts | Reports, charts and money flow |
| demo.ts, samples.ts | Isolated sample records |
| verify.mjs, popup-check.mjs | Workflow, access and browser checks |

## Completed work

### Access and people

HR manages payroll, expenses and complaints without waiting for owner approval for ordinary permitted actions. The owner controls salary and permissions. Sales / Installation has leads, visits, quotations and installation access by default. Engineers have their configured operational access. Accounts starts without optional modules and can receive Payments access from the owner. Inventory management covers stock, assignments, challans and installations.

The owner can impersonate an active employee without their password. Switch events are recorded. The impersonated session uses employee permissions and performs real changes.

### Lead creation and detail

Lead creation supports customer contact, equipment, employee assignment with role labels, source, priority and follow-up date. The unnecessary time input was removed. Duplicate phone detection can open the existing customer or confirm a separate enquiry. CSV and XLSX imports support templates and batch validation.

The lead page now includes a contact header, summary values, one icon progress tracker, tabs and contact and requirement cards. Earlier steps show completed checkmarks and the current stage has a glow. The primary action changes with the required work. Clicking ahead prompts the user to perform the required next action.

### Workflow and follow-ups

The intended path is New lead → Follow-up → Site visit and BOM → Quotation → Payment → Dispatch → Installation → Completed.

Required actions derive from linked records, meeting outcome and receipts. The stored lead stage and required next action can differ. A completed quotation may remain the displayed stage while Collect payment is the next action.

Successful follow-ups advance to the visit. Callback outcomes retain a future date. Lost outcomes require a reason and can be reopened. Follow-ups have upcoming queues and interaction history. Old follow-up dates are suppressed for progressed leads. The Next dropdown and Time field were removed from the follow-up form.

Quotation access follows the module permission, available to Admin and Sales / Installation by default. Dispatch and installation actions on the lead page are Admin-only. Warehouse and field employees continue to use their separately permitted modules.

### Site visits and installations

Site visits separate appointments from reports. Creation time is automatic. Reports record the actual engineer visit date, Yes/No client meeting outcome, GPS and photo.

A missed client meeting permits a report and requires another visit before quoting. A successful meeting requires materials. One BOM editor supports inventory selection and manually entered materials. Quotation creation carries material rows into pricing.

New installations copy the location, requirements, engineer and dispatched material details from the lead records. Installation completion requires GPS and a fitting photo. GPS displays the site address and offers an explicit OpenStreetMap address lookup.

### Quotations, payments and dispatch

Quotations support multiple items, inventory identities and units, service lines, GST 5% or 18%, warranty, terms, drafts and buying decisions. Company branding, signature and uploaded bank QR are used in printable paperwork.

Shared quotation links record the first online retrieval. Offline PDF reading cannot be detected. The opened indicator does not identify who viewed it.

Payments includes Paid, Partially paid and Unpaid filters, Collect payment, customer and receipt search, mode and date filters, numbered receipts, collector identity and amounts. Receipts record money collected outside the CRM.

Dispatch requires receipts against the same completed quotation to meet the company SOP. Dispatch minimum (%) is editable by Admin and defaults to 70%. The unpaid exception option was removed. Selecting an eligible quotation fetches remaining product quantities and units. Partial deliveries, multiple lines, edits, driver name, vehicle number and model are supported. E-way bill and photo are optional. History retains previous versions. Stock adjusts by the change when editing a challan.

### Inventory and supporting operations

Inventory supports card and list views, product selection, new names retained for reuse, vendors, GRNs, quantities and custom units. Receiving an existing matching product increases available stock. Stock assignments reserve inventory for employees and support dispatch and returns. The add flow no longer exposes the reminder threshold input.

Complaints support equipment, customer details, city, description and optional photo through the service form. Warranties include customer phone, equipment, serial, expiry and card image. Signed-in users with access can search by phone.

Expenses support bill images, categories, modes, inline review, rejection recovery and payment with salary or separately. Owner expenses are automatically approved for separate payment. Payroll includes monthly navigation, worked days, overtime, incentives, deductions, advances and approved expenses. Attendance and overtime inputs are entered manually.

Reports support multiple permitted data sets, date ranges and exports. Monthly KRA/KPI targets support automatic activity metrics and custom measurements. Analytics is the final sidebar destination and shows permitted pipeline, equipment and cash flow data.

### Calendar and interface

Calendar now has month navigation, date tiles, search, event filters and a selected-day agenda. It combines follow-ups, tasks, appointments, visits, orders, payment dues and receipts, delivery, installation, complaints, stock assignments, targets and warranty expiry from permitted records.

Users with Leads access can create and complete tasks and appointments. Dialogs use landscape layouts with pagination when content exceeds available space. Phone layouts and print views are covered by browser checks.

## Verification record

The previous implementation session on 19 December 2026 passed production build, workflow/access regression tests and popup checks. Tests covered successful and missed visits, quotation prerequisites, redirects from later milestones, the exact 70% dispatch boundary, stock reconciliation, installation fitting evidence, Accounts collection after permission grant, payroll, HR review, desktop dialogs and phone layouts.

Publication checks on 21 December 2026 passed for npm.cmd run build, npm.cmd test and node --import tsx popup-check.mjs. Git diff whitespace checks passed. The build reports a large optional spreadsheet bundle and ignored dependency use-client directives. These are non-fatal build warnings. Checks used disposable demo data and did not modify the local company database.

## Running and configuration

Use Node 22 and Google Chrome for browser checks.

- Install with npm.cmd ci and build with npm.cmd run build.
- Start with npm.cmd start. Default address is http://localhost:3000.
- Run npm.cmd run demo for the isolated demo at http://127.0.0.1:3001.
- Run npm.cmd test, then node --import tsx popup-check.mjs separately. Both use port 3397.
- The demo resets on restart and uses placeholder evidence. Its documented password is demo-only.
- Configure DATABASE_URL, HOST, PORT and PUBLIC_URL in the process environment. Environment files are not loaded automatically.
- Set WA_PHONE_ID, WA_TOKEN and WA_VERSION for manual WhatsApp Cloud API text sending. Click-to-chat links are also available.

Dependencies, generated builds, screenshots, environment files, company databases and backups are excluded from Git.

## Remaining work and limitations

- Implement tenant isolation and SaaS provisioning before hosting multiple companies.
- Split the JSONB workspace into indexed tables and move images into private object storage for scale.
- Replace process-memory sessions and prepare production deployment, monitoring and backup recovery.
- WhatsApp automated reminders, templates, webhooks and PDF attachments remain pending. Existing messaging requires business configuration.
- Payroll attendance and overtime are entered manually. Recording payroll or payment does not transfer funds.
- GPS address lookup needs internet access and sends coordinates to OpenStreetMap Nominatim when requested.
- Printing uses browser Print / Save PDF. Shared links need an externally reachable PUBLIC_URL.
- Legacy challans without quotation references cannot reconstruct which quotation quantities were delivered.
- Existing records are preserved. Earlier sample records in the main database may need separate cleanup.
- Clarify the proposed expense Rework workflow before adding it.
- Passing regression checks does not establish that every industrial edge case is covered. Continue adding meaningful regression cases as issues are identified.
