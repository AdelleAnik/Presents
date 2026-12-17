# Atomic category visibility

Use the [production operator checklist](atomic-category-visibility-production.md) for preflight, approval, cutover, and rollback.

Categories remain groups of gifts keyed by owner and exact category name. Membership edits and visibility writes use a transaction advisory lock for the owner, including direct GraphQL gift mutations. Contention aborts the transaction. Retry a confirmed conflict with a new request. For an unknown response, refresh before retrying. Failed deletions never request photo cleanup. A confirmed save rejection tries to remove only the just-uploaded photo. An unconfirmed save leaves that photo in place because the gift may still commit.

## Preflight and cutover

1. Verify the target PostgreSQL version, Hasura source isolation level (`read-committed`), the `users.clerk_id` mapping, owner CRUD predicates, and the anonymous filter on `presents`. Review other SQL writers for disabled triggers, privileged imports or conflicting advisory lock keys. Check and record the current active UI deployment and a private Hasura metadata export with its resource version.
2. Count mixed groups without changing data.

   ```sql
   SELECT count(*) AS mixed_categories FROM (
     SELECT 1 FROM public.presents GROUP BY owner_id, category
     HAVING bool_or(category_hidden) <> bool_and(category_hidden)
   ) AS mixed;
   ```

3. Rehearse on synthetic data with `node --test server/sql/atomic-category-visibility.test.cjs`. The runner creates an isolated PostgreSQL 16 and Hasura 2.48 environment. Its role checks use injected test headers through Hasura. Clerk token verification is outside this rehearsal.
4. After separately authorizing the target, establish the write pause below. Apply `atomic-category-visibility.sql` in one transaction. It takes a write-conflicting table lock and refuses mixed groups. **Production normalization requires explicit approval.** If approved, take an `ACCESS EXCLUSIVE` lock on `public.presents`, privately back up affected row IDs and flags, then temporarily disable only `presents_cutover_write_pause` inside that transaction. Set `SET LOCAL presents.approve_category_visibility_normalization = 'on';`, run `normalize-category-visibility.sql`, run the main migration, and re-enable the pause trigger with `ENABLE ALWAYS TRIGGER` before committing. The exclusive lock prevents other sessions from writing during the exception. Mixed groups become hidden. No gifts become newly public. Verify zero mixed groups after the migration.
5. If Hasura connects as a role other than the function owner, verify table access for the invoker and explicitly grant that database role EXECUTE on `public.change_present_category(json, text, text, text)`. Keep the PUBLIC revoke. Prepare the Hasura v2 `replace_metadata` payload offline from a fresh export using `node server/sql/category-visibility-metadata.cjs up SOURCE EXPORT_JSON OUTPUT_JSON`. Store the export and payload in a private directory outside Git. Inspect the diff before applying. The helper removes the user's direct UPDATE column and adds the function as a mutation with a Hasura-injected session and only the `user` function permission. Keep source isolation, existing row predicates, anonymous permissions and gift CRUD unchanged.
6. Publish the matching UI only as part of a separately approved rollout. With writes still paused, verify production schema, metadata, and read access. Verify write behavior on the disposable instance. To test SQL through the deployed stack before opening writes, arrange a separately authorized fixture rehearsal with an isolated source. Resume edits using the checks below. Old tabs must reload for category visibility actions after the permission switch. A client rename that refers to a category that has since disappeared returns no rows and refreshes the list.

## Write pause across clients

- Coordinate privileged jobs, local operators, and schema and identity-mapping changes. The database gate covers ordinary writes from all clients, including old deployments.
- Keep Cloudinary online. Isolate and drain any identified photo deletion path that can delete production assets without checking production references. An upload followed by a rejected gift save can leave an orphan for later review.
- Install and commit `pause-presents-writes.sql`. Its table lock drains in-flight gift writes. Its persistent statement trigger rejects writes from either GraphQL contract, direct SQL, and bulk operations while the SQL, Hasura metadata, and UI change independently. Verify the gate is enabled and old and new write paths fail closed using approved checks. Keep the gate in place if any cutover step fails.
- Verify the intended effects in a disposable rehearsal and confirm the production metadata and deployed client match the approved versions. Apply `resume-presents-writes.sql` once the team has authorized reopening. Verify an approved smoke fixture and watch for old-client errors.

## Rollback to the previous UI

Keep the database gate in place, or re-establish and verify it before rollback. Keep any identified unsafe photo deletion path isolated. Generate a scoped rollback payload from a **fresh** metadata export with the helper's `down` mode. Apply it and restore the previous UI together. This restores the old UI's `category_hidden` UPDATE field. Keep the write locks and database consistency guard installed. A stale previous UI hide or show that would leave mixed flags fails atomically, and the user can refresh and retry. The previous UI's rename continues to use its original ID selection. Roll back the mutation after it has been untracked with `rollback-atomic-category-visibility.sql`. Keep any repaired flags. Restoring historical flags can expose gifts and requires separate review.

The per-owner lock can produce retryable contention even for different categories belonging to one owner. Other owners can write concurrently. Empty categories have no saved state. An insert after the last gift was removed starts a new visible category, just as before. The migration does not add a category table.
