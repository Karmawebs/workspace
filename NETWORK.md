# Network

Network lives in the existing Workspace shell at `#/network/dashboard`. It reuses
Supabase Auth, Workspace membership, the compact sidebar, shared typography and
native dialog/form conventions. Its dark theme is scoped to Network. Work, Social,
Care, Karma and their schemas are unchanged.

## Data ownership

- Workspace `wrkoskqfjuefgrwhymqu`: `kw_network_*` domains, hosts, contracts, service
  lines, renewal snapshots, issues, packages, settings, imports and verified Money links.
- Money `vjsmsekbsjngdtuxfbmu`: authoritative `clients`, invoices and economic records.
  Network reads the live CRM through `network-money`; it has no independent client table.
- A contract may contain hosting, independent domains, email quantities and custom
  services. One unique `(contract_id, cycle_on)` renewal sums those service lines.
  Technical domains remain independent. Changing contract prices never rewrites an
  issued or historical snapshot.
- `cycle_on` identifies the cycle. `billing_on` is independently editable until
  issue/payment. Following cycles preserve the commercial billing date, month ends,
  and current contract terms. Row locks and unique keys prevent double generation.
- Historical records and suggested dates do not represent receivables. Imported
  `Renovado` never means an invoice or payment has been created.

## Initial reconciliation · 2026-11-30

Original XLSX, CSV and HTML are retained unchanged in the ignored local audit folder.
`scripts/network-import.py` compares all Excel data rows against the HTML seed and
all 74 provider source rows against the CSV. It emits private audit JSON, mapping
evidence and a transactional idempotent SQL import. Use bundled Python with openpyxl.
No customer data is committed in the repository.

Imported: 78 domain/reference records (73 unique names from 74 CSV rows), 5 hosts,
53 contracts, 56 service lines, 92 renewal records (47 historical, 45 review),
120 review/technical issues, 5 packages and default settings. The extra contract
represents a dedicated hosting association with no commercial tariff or cycle;
its provider cost is not interpreted as its selling price.

The 55 original commercial rows remain preserved, totalling €4,815 including
cancelled/historical entries. That is a source reconciliation total, not annual
revenue or debt. Massein has two independent domains and one €110 commercial cycle.
RetailEScool and Esencia likewise group their hosting/domain lines, with differing
source dates retained and flagged for review.

Annual provider estimate: €1,256.35 hosting + €508.63 known active domain costs =
€1,764.98, excluding 12 active domains with unknown cost. Domain costs are historical,
hosting costs require confirmation. Known active commercial contracts total €110;
€4,025 additional annual tariffs are provisional and one dedicated hosting tariff
is unknown. Neither estimate is a Money revenue posting.

29 contract/client associations use unique exact name/domain or website evidence;
24 remain unassigned with explicit issues. No fuzzy matches or new CRM clients.
The two `esenciabyadr.es` registration dates conflict: registration remains null,
both source rows survive, and expiry/status consensus is retained.

## Security and Money bridge

Network financial data is restricted to Workspace owners/admins through RLS.
Composite foreign keys constrain child records to their workspace. Anonymous,
ordinary-member and nonmember access is not intended. Client-side writes cannot
create a verified Money link. Snapshot guards run even for direct authenticated writes.

Money intentionally denies direct `service_role` SELECT on its financial tables.
That restriction is preserved. The migration under `supabase/money-migrations/`
must run **only on Money**, never as part of Workspace's migrations. It adds a fixed,
read-only private function with a service-only public invoker wrapper. It returns
only client fields or the requested invoice's identity, version, status, client
and net amount; no broad table grants, existing policy changes or financial writes.

The Edge Function verifies the Workspace JWT with `getUser`, current admin
membership and the configured Workspace ID. It uses server secrets
`NETWORK_MONEY_KEY` and `NETWORK_MONEY_WORKSPACE`; no private key enters the browser.
Contract saves validate client existence in Money. Invoice linking is a separate,
explicit action, verifying client and net amount against the current Money version.
A locked, service-only RPC rechecks the renewal and unique invoice association.
It does not create invoices, income, expenses, payments, emails or jobs.

Commercial invoice/payment states can be recorded with documentary references.
They are not automatic reconciliation of Money receipts. Alerts are internal lists
based on notice days and issue dates; no outbound notification was enabled.

## Operations and verification

- Initial backups: native `pg_dump` of Workspace public schema and data, plus Money
  public/private schema before adding its read function. Files, hashes and source
  copies live in `.local/network/`, excluded from git. A data-only restore of existing
  cyclic portal relations requires the usual constraint/trigger-aware restore order.
- Runtime CSV import validates and previews, groups duplicates, archives sources,
  updates only technical fields and keeps absent domains. It never writes contracts,
  tariff lines, client IDs, manual costs or billing dates. SHA-256 deduplication avoids
  applying the same file twice; the initial CSV hash is registered too.
- `supabase/network-enable.sql` enables only the existing Karma workspace after
  schema/import verification. Other workspaces require deliberate configuration.
- SQL tests in `supabase/tests/network.sql` are designed for a surrounding transaction
  and **ROLLBACK**. They exercise €110 aggregation, frozen snapshots, next-cycle
  idempotence, commercial dates, leap years, duplicate domains, stale revisions,
  technical-only imports, required resolutions and anonymous/nonmember denials.
- Initial import was exercised twice in one rolled-back transaction. Reconciliation
  queries after import confirm 55 source rows/€4,815, costs, unknown dates, 53 contracts
  and no Money links or invoiced/paid records created by migration.
- Frontend tests cover controls, Money-only clients, errors, duplicate submissions,
  unknown pricing, CSV conflicts and month boundaries. Existing module tests pass.
- Live checks: authenticated CRM (160 clients), 78 domain records, missing/invalid
  JWT rejection, existing Money member access and continued denial of broad service
  table reads. Temporary issue create/edit/reload/readback passes and is removed.
- Chrome review: six sections at 1440/390/320 px, no page overflow or JavaScript
  errors; contract extras and CSV preview; read-only navigation of existing modules.
  Local CRM calls use the live response with a development-only CORS header in the
  browser test harness. Production uses the actual permitted origin.
- Production verification: served JavaScript/CSS matched the tested build byte for
  byte; all 18 authenticated views and four existing modules passed with the real
  production CORS policy, no request interception and no JavaScript errors.
- Physical iPhone/keyboard behavior is not claimed as tested.

Deploy through Workspace `main` / Cloudflare Workers. Verify the served build and
authenticated production screens before declaring completion. Rollback frontend
by reverting the Network commit or disabling its `kw_apps` entry; retain Network
tables and imports so recorded work is not lost. Never drop populated tables as
part of a UI rollback.
