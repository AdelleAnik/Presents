# Production category visibility cutover

**Prepared for approval.** The local QA and disposable integration checks passed. Production evidence, deploy IDs, service owners and the maintenance window still need to be recorded.

The operator reported PostgreSQL 15.20, Hasura `v2.51.10-cloud.1` with a `read-committed` source, zero mixed categories, and ten ownerless gifts with zero public-visible flags. The disposable rehearsal uses PostgreSQL 15.20 and public Hasura `v2.51.10`. Reconfirm production counts before cutover and preserve the ownerless gifts. Pending operator checks are limited to privileged bypasses, replication write-back, ownerless-gift maintenance, and destructive photo paths.

## 1. Read-only preflight

Record the Hasura project and source, PostgreSQL database, Netlify site and currently published deploy ID, Cloudinary product environment, approved release revision, maintenance window, and operator for each service. Keep metadata exports and evidence containing credentials or identifying data in a private location outside Git.

### PostgreSQL and existing flags

Use the target source's read-only operator connection. The following queries return aggregate counts and catalog information. Keep user identities and individual flags out of the preflight report.

```sql
BEGIN READ ONLY;
SET LOCAL statement_timeout = '15s';

SELECT current_database(), current_setting('server_version'),
       current_setting('default_transaction_isolation'), current_setting('transaction_isolation');

SELECT c.relkind, n.nspname, c.relname
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('users', 'presents');

SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND (
  (table_name = 'presents' AND column_name IN ('id','owner_id','category','category_hidden','is_public'))
  OR (table_name = 'users' AND column_name IN ('user_id','clerk_id'))
)
ORDER BY table_name, column_name;

SELECT t.tgname, t.tgenabled, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE t.tgrelid = 'public.presents'::regclass AND NOT t.tgisinternal;

WITH mixed AS (
  SELECT count(*) FILTER (WHERE NOT category_hidden) AS flags_to_change,
         count(*) FILTER (WHERE is_public AND NOT category_hidden) AS public_gifts_to_hide
  FROM public.presents
  GROUP BY owner_id, category
  HAVING bool_or(category_hidden) <> bool_and(category_hidden)
)
SELECT count(*) AS mixed_categories,
       coalesce(sum(flags_to_change), 0) AS flags_to_change,
       coalesce(sum(public_gifts_to_hide), 0) AS public_gifts_to_hide
FROM mixed;

SELECT count(*) AS ambiguous_clerk_mappings FROM (
  SELECT 1 FROM public.users WHERE clerk_id IS NOT NULL
  GROUP BY clerk_id HAVING count(*) > 1
) AS duplicates;

SELECT count(*) AS unusable_clerk_mappings FROM public.users
WHERE clerk_id IS NULL OR clerk_id !~ '^user_[A-Za-z0-9]+$';

SELECT count(*) AS missing_gift_owner
FROM public.presents p LEFT JOIN public.users u ON u.user_id = p.owner_id
WHERE u.user_id IS NULL;
ROLLBACK;
```

Use `node --test server/sql/atomic-category-visibility.test.cjs` for the PostgreSQL 16 rehearsal. For PostgreSQL 15.20, set `$env:PRESENTS_TEST_POSTGRES_MAJOR = '15'` in the test shell before running the same command. The source session must use `read committed`. Check the Hasura source configuration, since the operator session can differ. Expect ordinary tables, integer IDs, text-compatible category and Clerk columns, Boolean visibility columns, and `category_hidden NOT NULL DEFAULT false`. Confirm the existing inheritance trigger is enabled and compare its definition with the checked-in baseline. Inspect constraints and indexes with `\d+ public.presents` and `\d+ public.users`. Confirm the ownership foreign key. Distinguish NULL owner IDs from unmatched non-NULL IDs. Existing private ownerless gifts can remain untouched when they have consistent flags and fall outside owner permissions. The trigger rejects visibility or membership writes without an owner to lock, including maintenance deletes, so confirm no active writer relies on those operations. A nonzero mixed count requires separate normalization approval specifying the categories, flags, and public-gift counts. Until approved, stop the cutover.

### Hasura and database writers

1. Read the deployed Hasura version and export metadata using `POST /v1/metadata` with `{"type":"export_metadata","version":2,"args":{}}`. Save the response, including `resource_version`, privately. Call `{"type":"get_inconsistent_metadata","args":{}}`. Expect a consistent schema. Verify the selected source connects to the database above with `read-committed` isolation. The disposable GraphQL rehearsal checks that a real mutation succeeds under that source setting and fails under a repeatable-read control. Treat production metadata as configuration evidence. A runtime probe of a production mutation is outside the read-only preflight. To rehearse the public Hasura v2.51.10 release, set `$env:PRESENTS_TEST_HASURA_VERSION = 'v2.51.10'` before running the same integration command. Record the distinction if production uses a Cloud-specific build.
2. Inspect `public.users`, `public.presents`, relationships, JWT session claims and inherited roles. Expect one profile mapped to the verified Clerk subject, owner-only reads and writes for `user`, an owner-scoped insert check, no direct owner transfer through user UPDATE, and anonymous SELECT limited to `is_public = true AND category_hidden = false`. The current `user` role must have explicit direct UPDATE access to `category_hidden`, with no INSERT access or preset for it. List any other or inherited role with a gift mutation. Reuse the prior deployed permission evidence and check for drift in the fresh export. Use approved owner, second-owner, and anonymous **queries** to check the current behavior. Keep bearer tokens and admin secrets out of shell histories and logs.
3. Enumerate write-capable database roles and connect them to actual jobs and credentials. Use the catalog query below, connection inventory, and available recent audit or statement statistics. Inventory GraphQL clients, REST endpoints, event triggers, actions, scheduled jobs, workers, scripts, imports, support/admin access and direct database connections. Ask service owners to confirm their writers. A quiet activity snapshot is insufficient evidence that a credential or intermittent job is unused.

```sql
BEGIN READ ONLY;
SELECT rolname, rolcanlogin, rolsuper, rolreplication,
       has_table_privilege(oid, 'public.presents', 'INSERT,UPDATE,DELETE,TRUNCATE') AS table_write,
       has_any_column_privilege(oid, 'public.presents', 'INSERT,UPDATE') AS column_write
FROM pg_roles
WHERE rolsuper OR rolreplication
   OR has_table_privilege(oid, 'public.presents', 'INSERT,UPDATE,DELETE,TRUNCATE')
   OR has_any_column_privilege(oid, 'public.presents', 'INSERT,UPDATE')
ORDER BY rolname;

SELECT usename, application_name, state, count(*)
FROM pg_stat_activity WHERE datname = current_database()
GROUP BY usename, application_name, state ORDER BY usename, application_name, state;

SELECT classid, objid, objsubid, mode, granted
FROM pg_locks WHERE locktype = 'advisory' AND database = (
  SELECT oid FROM pg_database WHERE datname = current_database()
) AND classid = 184763021;
ROLLBACK;
```

Confirm who can change table ownership, trigger state, or the Clerk mapping. Arrange a freeze on those operations, plus privileged jobs that could bypass the gate. Ordinary DML from Hasura, historical clients, local development, and direct database connections is covered by the same statement trigger. Determine whether any scheduled or direct writer changes visibility, membership, or deletes the ten ownerless gifts. The existing rows can remain unchanged. A writer that relies on those operations must be disabled or adapted before release.

For the two reported slots, inspect their type and scope without sharing slot names. Check the provider's replication panel or ask the database owner to classify any provider-managed or external consumer. Inspect the architecture for incoming apply or a downstream consumer that writes back to this source.

```sql
BEGIN READ ONLY;
SELECT slot_type, plugin, active, temporary,
       database IS NULL AS instance_scope,
       database = current_database() AS current_database_scope
FROM pg_replication_slots ORDER BY slot_type, plugin;
SELECT count(*) AS subscriptions FROM pg_subscription;
SELECT count(*) AS wal_senders FROM pg_stat_replication;
SELECT count(*) AS wal_receivers FROM pg_stat_wal_receiver;
ROLLBACK;
```

An outgoing slot alone does not write back to this database. Missing historical activity is optional evidence once the slots are classified as outbound and write-back has been ruled out. A credible incoming, write-back, or privileged path that cannot be controlled is a blocker. Leave slots and roles unchanged. The Hasura connection role must be able to execute the invoker function and have underlying SELECT and UPDATE access. Freeze DB and metadata administration for the window.

### Step 4B — Destructive photo paths only

Cloudinary stays online throughout cutover and rollback. Inspect the current and still-reachable retained or preview photo handlers, plus local adapters that can delete production assets. Use Netlify deploy records and the local configuration to identify only two things: whether the handler can delete production assets, and whether its delete path verifies references against the same production Hasura database. Include direct SDK/API deletion, bulk/admin deletion and automation if any are known. The reviewed current and historical gift-photo handlers require ownership and reject deletion when their Hasura reference query reports a reference or fails. The query is owner-scoped. That existing limitation is outside this cutover.

Keep a short list of confirmed or plausible destructive paths that check another source or bypass the reference check. Pause only those writers and wait for their in-flight deletions to finish. If such a path remains reachable and cannot be isolated, **stop the cutover**. Exhaustive fingerprints and historical usage logs are optional evidence. Keep uploads and authenticated delivery online. An upload during the gate can leave an orphan if the save is rejected. Review any reported orphan separately, under separate cleanup authorization.

## 2. Approval checkpoint

Obtain explicit approval for the named production targets, release revision, operators, maintenance window, and any production smoke fixture. If the locked recount finds mixed flags, obtain explicit approval for normalization based on the current counts. This checkpoint is the end of the preparation phase.

## 3. Approved cutover procedure

| Step | Operator action | Expected result and stop condition |
| --- | --- | --- |
| 1. Freeze | Record the live Netlify deploy and rollback artifact. Suspend automatic publication. Coordinate privileged writers and stop operator and local edits. Isolate any destructive photo path identified in Step 4B and drain that path. Stage the reviewed frontend revision without publishing. Verify the build targets production Hasura and uses the normal Vite config. | Release and rollback artifacts are identified. Privileged bypasses and any unsafe deletion paths are controlled. Cloudinary remains online. |
| 2. Pause gift writes | Commit `pause-presents-writes.sql` with the bounded transaction below. Verify the pause trigger is `ALWAYS` enabled, then run the zero-row SQL write probe below. | The table lock drains in-flight writers. Reads still work and the probe returns `presents_writes_paused_for_cutover`. Keep the gate installed if a later check fails. |
| 3. Apply SQL | Recount mixed flags under the migration lock. Use the normal or separately approved normalization procedure below. Grant EXECUTE only to the Hasura database connection role if it differs from the function owner. | SQL commits atomically, both the inheritance and statement guard triggers are installed, mixed count is zero, and the pause trigger remains enabled. On failure, roll back the SQL transaction and keep the committed gate in place. |
| 4. Apply Hasura metadata | Export fresh metadata v2. From `front-end/`, generate and privately inspect the resource-versioned payload using the commands below. Submit it to the correct production `/v1/metadata` endpoint. | Response says `is_consistent: true` with no inconsistent objects. A resource version conflict requires a fresh export and a new review of the scoped diff. |
| 5. Publish and check | Publish the reviewed frontend through the approved Netlify process. Keep the gift gate installed. Verify the deploy ID/revision, Hasura endpoint, role-scoped reads, and delivery of an existing photo. | Owner, other owner and visitor views match the agreed access boundaries. The new mutation is present for `user`, absent for `anonymous`, and the direct `category_hidden` field is gone from the user's UPDATE input. Old tabs must reload for category visibility actions. |
| 6. Resume | Obtain the release operator's go-ahead and apply `resume-presents-writes.sql`. Run the approved smoke fixture and monitor for mixed flags, conflicts and failed photo cleanup. If verification fails, re-establish the database gate and follow rollback. | Hide/show, public/private results, move and confirmed deletion match QA. The ten ownerless rows remain unchanged. Keep identified unsafe deletion paths isolated until separately reviewed. |

### SQL commands

In an approved `psql` session from `front-end/`, use `\set ON_ERROR_STOP on`. Use site-approved timeouts. The example acquisition timeout is five seconds and should be reviewed for the window.

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
\i server/sql/pause-presents-writes.sql
COMMIT;

SELECT tgname, tgenabled FROM pg_trigger
WHERE tgrelid = 'public.presents'::regclass AND tgname = 'presents_cutover_write_pause';
-- Expect A. Probe in a separate transaction and explicitly roll back on error.
BEGIN;
UPDATE public.presents SET category_hidden = category_hidden WHERE false;
ROLLBACK;
```

The probe must return `presents_writes_paused_for_cutover`. A probe result of `UPDATE 0` indicates the pause is absent or ineffective. The probe changes no rows even if the pause is missing. With `ON_ERROR_STOP` in a batch, the expected error terminates that batch and the disconnect rolls back.

For the normal path, run the migration in a fresh transaction.

```sql
BEGIN;
SET LOCAL lock_timeout = '5s';
\i server/sql/atomic-category-visibility.sql
-- If a separate connection role needs it, substitute its verified role name.
-- GRANT EXECUTE ON FUNCTION public.change_present_category(json,text,text,text) TO "hasura_database_role";
COMMIT;
```

For approved normalization only, start a fresh transaction with `SET LOCAL lock_timeout = '5s'` and acquire `LOCK TABLE public.presents IN ACCESS EXCLUSIVE MODE`. Repeat the aggregate mixed-group query. If the numbers differ from approval, roll back and stop. Back up the affected groups' original flags to the approved private location before changing them. In `psql`, use a single-line command with the actual private output path, then confirm the exported row count and secure the file.

```text
\copy (WITH mixed AS (SELECT owner_id, category FROM public.presents GROUP BY owner_id, category HAVING bool_or(category_hidden) <> bool_and(category_hidden)) SELECT p.id, p.owner_id, p.category, p.category_hidden, p.is_public FROM public.presents p JOIN mixed m ON p.owner_id = m.owner_id AND p.category IS NOT DISTINCT FROM m.category ORDER BY p.id) TO '/verified/private/category-flags-before.csv' CSV HEADER
```

While still holding the exclusive lock in the same transaction, run the following. If any step fails, roll back the whole transaction. Other sessions cannot write while the trigger is temporarily disabled.

```sql
ALTER TABLE public.presents DISABLE TRIGGER presents_cutover_write_pause;
SET LOCAL presents.approve_category_visibility_normalization = 'on';
\i server/sql/normalize-category-visibility.sql
\i server/sql/atomic-category-visibility.sql
-- Apply the explicit EXECUTE grant here if needed.
ALTER TABLE public.presents ENABLE ALWAYS TRIGGER presents_cutover_write_pause;
COMMIT;
```

Expect only originally false flags in mixed categories to change, and only to true. Preserve `is_public`. Repeat the aggregate query after commit and expect zero mixed categories. Reconfirm the pause trigger state.

### Metadata and release verification

Use a private directory and the exact source name. The generator writes a file, preserves unrelated metadata and requires a versioned export.

```powershell
node server/sql/category-visibility-metadata.cjs up <source-name> <private-export.json> <private-up.json>
```

Replace the bracketed placeholders before entering the command. POST the file body to `/v1/metadata` with admin authentication from approved secret tooling. Expect only `user`'s direct UPDATE column list and the new tracked function configuration/permission to change. Verify via fresh export and `get_inconsistent_metadata`. Use production owner, second owner, and anonymous fixture **reads** and the client GraphQL schema while paused. Check the public page omits private and hidden gifts, owner can see those gifts, and another user cannot read them as owner. Verify Hasura supplies the session argument and the browser sends only category/action/name. Never substitute admin-only query results for role-scoped verification. [Hasura Metadata API](https://hasura.io/docs/2.0/api-reference/metadata-api/index/)

In PowerShell, with `$HasuraBaseUrl`, `$PrivateDirectory` and `$UpPayloadPath` set to their reviewed values and `$HasuraAdminSecret` loaded in memory from approved secret tooling, use the following. Use the export and consistency calls alone during read-only preflight. At cutover, take the export before generating the payload, review the diff, then submit it.

```powershell
$metadataEndpoint = $HasuraBaseUrl.TrimEnd('/') + '/v1/metadata'
$metadataHeaders = @{ 'x-hasura-admin-secret' = $HasuraAdminSecret }
Invoke-WebRequest -Uri $metadataEndpoint -Method Post -Headers $metadataHeaders -ContentType 'application/json' -Body '{"type":"export_metadata","version":2,"args":{}}' -OutFile (Join-Path $PrivateDirectory 'hasura-export-v2.json')
Invoke-RestMethod -Uri $metadataEndpoint -Method Post -Headers $metadataHeaders -ContentType 'application/json' -Body '{"type":"get_inconsistent_metadata","args":{}}'
# Approved cutover only. For rollback, pass the reviewed down payload.
Invoke-RestMethod -Uri $metadataEndpoint -Method Post -Headers $metadataHeaders -ContentType 'application/json' -InFile $UpPayloadPath
```

Resume PostgreSQL writes with `BEGIN;`, `SET LOCAL lock_timeout = '5s';`, `\i server/sql/resume-presents-writes.sql`, then `COMMIT;`. The pause trigger catalog probe must return no row. After reopening, use only the specifically approved test fixture for write smoke checks. Check the mixed-group count again and monitor unauthorized writes, category conflicts, failed cleanups, and authenticated photo reads. Record the actual change times and deploy ID.

## 4. Rollback

1. Freeze privileged jobs, keep any identified unsafe photo deletion paths isolated, and re-establish the committed PostgreSQL pause if it has already been removed. Repeat the pause checks. If SQL did not commit, use the preflight baseline to determine which later steps need reversing.
2. If the new Hasura metadata was applied, export it fresh and run `node server/sql/category-visibility-metadata.cjs down <source-name> <private-export.json> <private-down.json>` from `front-end/`. Review and submit the payload. Expect the legacy `user` UPDATE field restored, the function untracked, and unrelated permissions unchanged.
3. Restore the previous reviewed UI with the gate active. Verify its photo deletion handler checks production references before republishing a retained deploy. Confirm the old UI's reads and mutation schema against the restored Hasura metadata. [Netlify deploy management and rollback](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/)
4. If the atomic SQL committed, remove the untracked RPC using `rollback-atomic-category-visibility.sql` in a transaction. Retain the owner lock and consistency guard. A stale old UI write that would leave mixed flags fails atomically. Keep repaired flags hidden. Restoring the flag backup is a separate data change that could expose gifts and needs explicit approval.
5. Remove the database pause after the rollback operator confirms the old UI and metadata match. If a required check fails, leave the database gate installed and investigate.
