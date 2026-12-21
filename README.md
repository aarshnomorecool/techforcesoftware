# NewEra Solutions CRM

See [progress.md](progress.md) for the project context, completed workflows, verification history and remaining work.

An operations CRM for installation and maintenance companies working with air conditioners, heat pumps, recirculation pumps, pressure pumps and solar cold storage. The intended product is an industrial SaaS platform. The current implementation supports one company per deployment.

## Managing leads

Use **Leads → New lead** to capture a call. The form starts with the signed-in person as owner and a follow-up for today. Save opens the enquiry. You can also save and log the first follow-up or enter another lead. A matching phone offers the existing record or a separate enquiry. The Customers view groups numbers by their last ten digits, so confirm the name on shared numbers.

Use **Log follow-up** for the result and a remark. Callback outcomes ask for a date. A successful conversation advances to the visit. A lost outcome requires a reason and can be reopened. The Follow-ups tab separates scheduled calls from history. Edit a lead to add an address, budget or collaborators. Assignment does not change permissions.

The pipeline and the lead header open the next required form. Selecting a later milestone prompts you to finish the required step. A site report needs the engineer’s visit date, meeting result, GPS and a photo. If the client was absent, reschedule the visit. If present, choose inventory or enter custom materials in one bill of materials. Sales and admins can quote by default. The admin can grant quotation access to other employees.

Payments shows balances by status and searchable numbered receipts. Grant Payments access to an Accounts employee to let them collect payments. The lead page keeps dispatch and installation actions with the admin. Warehouse and field teams can still use their permitted modules. A new installation copies the visit location, requirements, engineer and dispatched items. GPS capture shows the site address. Choosing **Look up GPS address via OpenStreetMap** sends the coordinates to Nominatim and requires internet access.

Calendar combines permitted work records by date. Select a tile to view the day’s agenda. Users with Leads access can create and complete shared tasks and appointments. Orders come from confirmed or paid quotations.

Use **Template** for the spreadsheet headings and valid equipment names. Upload up to 500 rows per batch, up to 3 MB, as CSV or XLSX. Use text phone numbers and YYYY-MM-DD dates. A duplicate phone cancels the batch. The spreadsheet library loads on demand.

Dashboard attendance supports one punch in and out per India calendar day. Payroll still uses manually entered worked days. Only the owner posts announcements. Reports include interactions, lead sources, stage distribution, employee performance, attendance, and quote balances by due date. Export selected reports as CSV or Excel, or print to PDF.

## Project context and architecture

The frontend uses React 19, TypeScript and Vite. Express provides authentication, permissions and workflow validation. PostgreSQL stores versioned JSONB records, with embedded PGlite for local use. The interface follows format.html and the supplied reference screens, with light grey backgrounds, white cards and teal accents. Dialogs organize details in landscape layouts with pagination on smaller screens.

The two panels are Admin and Employee. The owner is Admin. Employee roles include Engineer, HR, Sales / Installation, Accounts and Inventory management. Role defaults and individual overrides control feature access. Accounts begins without optional modules. HR handles payroll, expenses and complaints independently. The owner can impersonate active employees without passwords, with switch events recorded.

The sales flow is Lead → Visit and bill of materials → Quotation → Payment → Dispatch → Installation → Completion. Supporting modules include follow-ups, complaints, warranties, stock receipts and assignments, expenses, payroll, reports, KRA and KPI targets, and financial analytics. Company branding, signatures and bank QR images appear on printable paperwork.

## Source layout

| Files | Purpose |
| --- | --- |
| main.tsx, Workflows.tsx | Application shell and operational screens |
| model.ts, business.ts | Schemas, permissions, calculations and metrics |
| server.ts, access.ts | API, storage, sessions and owner migration |
| DeliveryEditor.tsx, delivery.ts | Quotation items, dispatch and stock reconciliation |
| Popup.tsx | Responsive detail and editing dialogs |
| Analytics.tsx, cashflow.ts, Reports.tsx | Charts, financial totals and report exports |
| samples.ts, demo.ts | Isolated sample leads and linked demo records |
| verify.mjs, popup-check.mjs | Workflow, access and browser regression checks |
| format.html | Original visual reference template |

## Verification and remaining work

Run `npm.cmd test` for workflow and access checks. Run `node --import tsx popup-check.mjs` for desktop and phone dialog checks. Both need Google Chrome and use disposable data on port 3397. Run them separately after building. These checks passed for the current implementation.

Commercial SaaS deployment still needs tenant isolation, scalable relational storage, persistent sessions and deployment infrastructure. Payroll accepts entered attendance and overtime. Automatic WhatsApp messaging, delivery webhooks and PDF attachments remain unimplemented. The proposed expense Rework feature awaits a defined workflow. Quotation online retrieval can be tracked, while offline PDF reads cannot. Local databases, dependencies, backups, environment files and generated screenshots are excluded from the source repository.

## Run on Windows

Use Node 22 and PowerShell in the project directory. Dependencies and the production client are already built locally. On a fresh checkout run npm.cmd ci and npm.cmd run build first.

    npm.cmd start

Open http://localhost:3000. On first database initialization the server prints a generated password for owner. Save it before closing the terminal. Alternatively set ADMIN_PASSWORD in the process environment before initialization. Changing that variable later does not reset an existing account. Edit the owner under Employees to set a new password and complete the profile.

Run npm.cmd run build after client changes. Run npm.cmd test with Chrome installed and port 3397 available. Tests use a disposable in-memory database.

## Demo workspace

Run `npm.cmd run demo` and open http://127.0.0.1:3001. Choose Admin for the owner or an employee role. Use the sign-out icon to switch accounts. The demo runs on loopback in a separate in-memory database. Restarting resets the sample records. WhatsApp is disabled. Uploaded evidence in the fixtures is represented by placeholder QR images with sample identifiers.

For other examples sign in as ravi (engineer with custom access), adil (warehouse) or riya (accounts) with the demo-only password `NewEraDemo!`. Keep real information out of this workspace. The main CRM on port 3000 no longer imports samples on sign-in. Existing records, including earlier example leads, are preserved. Restart the main server after server code changes.

## Configuration

Set process environment variables before starting the server. There is no automatic .env loading.

- DATABASE_URL selects a PostgreSQL database where the service can create the workspace table. Without it the server runs single-process PGlite in ./data. Switching databases does not migrate records.
- HOST defaults to 127.0.0.1 and PORT to 3000. Set PUBLIC_URL to the externally accessible HTTPS origin without a trailing slash behind your reverse proxy. This controls service links and QR codes. Localhost links only work on the server computer.
- WA_PHONE_ID, WA_TOKEN and WA_VERSION (the Graph API version including v) enable manual Cloud API text sends by managers. Use a configured WhatsApp Business sender and a recipient eligible for free-form messages. Click-to-chat links open a draft and assume +91 for ten-digit numbers. No webhook, automated outbound reminders, template messages or PDF attachments are configured.
- Company settings control logo, signature, uploaded bank QR, address, quotation title, accent, footer and warranty alert window. The service QR opens /complaint. Print to PDF from record details. Payments and salary payouts are manually recorded. No money is transferred.

## Operating notes

The owner is the only Admin. Other accounts use the Employee panel. On upgrade, the original active owner retains administration and additional managers become employees. Existing unassigned employees retain their prior modules as a custom selection. New employees without a role can submit expenses and can be granted personal payslip access separately.

Use Roles & permissions to change the role defaults or create another role. In Employees, open a person, select Edit, then choose their role and Feature access. Customize for this employee starts with a copy of the role defaults. Later role changes affect only staff using Follow role defaults. Enabled operational modules are shared across the company, including customer contact data. Assignment does not restrict record visibility.

HR can approve or reject other employees' claims, mark separate payments and record payroll independently at the salary set by the owner. HR cannot approve their own claim. The owner can grant payroll and expense review separately. Payroll includes eligible approved claims up to the payment date, and each employee can be paid once per month. Payouts record transactions made outside the CRM.

Analytics is the final sidebar destination. The owner can grant employees Analytics alongside the relevant modules. The 3, 6 and 12 month charts use collected payments, salary totals including reimbursements, and separately paid expenses. Older claims without a recorded payout date use the expense date. Net cash flow requires access to all three sources. Lead and equipment charts show the current pipeline across all dates. Analytics includes any earlier sample records still in this workspace.

Select a lead to schedule work or issue a quote. Completed actions advance stages automatically. Payment balances are tracked per quote. Reports store location and capture time alongside images, without rewriting image EXIF. The dashboard flags stock, warranty and follow-up reminders. Open lists refresh every 20 seconds. Refresh before editing if another user just made changes.

This is a single-company pilot. Records including compressed images share a versioned JSONB row. For a large deployment split this into indexed tables and private object storage. Sessions are in memory. Before public use configure HTTPS, backups, access reviews, request limits and monitoring. Confirm payroll calculations and document wording before issuing paperwork. Experience letters use today's date as the end date.

## Access and dispatch

HR manages payroll, expenses and complaints. Sales / Installation handles leads and follow-ups, visits, installations and quotations. Accounts starts with no modules. Inventory management covers stock, assignments, delivery challans and installations. Engineer remains available. Individual custom selections override the role defaults.

In Employees, select an active employee and choose View as employee. The owner session switches to that employee's permissions across tabs. Changes are real. Use Return to Admin to switch back. The database records switch events in impersonation_events. No employee password is needed.

Select an inventory product when quoting to retain its identity and unit. Mark labour as a service to omit it from delivery. Create a challan from a quotation or select a customer in Delivery challans. The latest eligible quotation is selected automatically. You can select another eligible quotation for the same customer. Verify older free-text items against inventory before dispatch. Remove lines or reduce quantities for partial deliveries. Editing a saved challan adjusts stock by the net difference. Legacy challans without a quotation link cannot automatically count toward a specific quote.

In Inventory, select an item and choose Assign inventory to reserve stock for an employee and optionally a customer. Select Dispatch from on the matching challan line to use assigned stock. Use Stock assignments to return the unused balance. Employees with site visit or installation access can see their remaining assignments on their dashboard.

## Operating the new workflows

- Leads and Follow-ups share access. Marking a follow-up done clears its reminder. Rescheduling sets the next date. Site visits have separate scheduled and reported views. Warranty search accepts a phone number from a signed-in user with warranty access.
- Save a draft after selecting a customer. Completing a quotation fixes the prices and GST. The buying decision stays editable. Drafts cannot receive a payment or supply a challan.
- Set PUBLIC_URL to an accessible HTTPS origin before sharing links. Anyone with the link can see that quotation, including its customer name, commercial terms and payment QR. Treat the URL like a private document. The blue tick records the first retrieval of that online copy, including staff or automated opens. It cannot identify the viewer or detect offline PDF reads.
- Set **Dispatch minimum (%)** in Company settings. The default is 70%. A challan requires a matching quotation with enough receipts to reach the minimum. Record the driver, registration and model. An e-way bill number and photo are optional. History preserves prior versions.
- Add item and Receive stock increase the matching balance. Matching ignores case and spacing. Units must match. Enter a GRN or let the system generate one. Edit changes the current balance directly. Receipts list stock received through the add flow. Departments are fixed. Existing departments remain available on employee profiles.
- The owner's expenses are approved for separate payment automatically. Reviewers may approve a rejected claim. Mark paid only after settlement. Payroll settings determine the monthly divisor and hourly overtime rate. Gross equals monthly salary prorated by worked days plus overtime and incentives. Blank days use the full divisor. Deductions and advances reduce net pay. Approved salary claims through the pay date increase the payout once. Historical payments retain their saved totals.
- Grant Reports along with the desired source modules. Choose one or more data sets and a date range to preview, print or export CSV. Dates use the record date, scheduled date or creation date in that order. KRA & KPI management supports monthly activity counts, collections and manual custom measurements. Automatic metrics require the relevant source permission.
