# SnakeByte database on Render

The Node.js server uses MongoDB when `MONGODB_URI` is set. If it is
unset, the existing local JSON mode remains available for development.
If it is set but the database is unreachable, startup fails rather than
silently switching to local storage.

## Provision Atlas and prepare data

1. Create or select an Atlas cluster. For the Singapore Render service,
   prefer a nearby region. Create a database user with read/write access
   to the application database only (default name: `snakebyte`).
2. In Render, open the web service and copy **Connect → Outbound** IP
   ranges. Add these to the Atlas project's IP access list. Do not open
   the IP list to the whole internet. For a one-off import from another
   machine, allow its IP temporarily and remove that entry afterward.
3. If you need an existing question bank or presets, export/back up the
   original data **before** redeploying the service. Use the app's
   `db.json` snapshot; do not confuse the repository's sample with
   a backup of production data. With `MONGODB_URI` and, if needed,
   `MONGODB_DB` set in a private shell, run from `backend/`:

   ```sh
   npm ci
   npm run db:import -- /path/to/db.json
   ```

   Run the import before the first app start against that database. It
   refuses to overwrite an existing SnakeByte snapshot. If only the
   original question spreadsheet is available, the admin can import it
   using the game's existing upload screen after setting up MongoDB.

## Deploy and verify

- Set `MONGODB_URI` in the Render service's **Environment** tab; never
  commit it or paste it into issue or build logs. Set `MONGODB_DB` only
  if you choose a name other than `snakebyte`.
- Deploy a tested commit that contains the MongoDB code. Keep existing
  services and the live branch unchanged until the staging checks pass.
- Check that startup logs say `storage: MongoDB`. Create a test room,
  join from a second browser, and check that the expected question
  bank and presets are present. Test persistence across restart in a
  staging deployment before enabling it on the live service.

## Storage limits

- This initial migration keeps the current game's rooms, question
  bank, and presets in one atomic document in `app_state`. MongoDB's
  16 MiB BSON document limit applies. A larger or long-running
  installation should split rooms, questions, and presets into
  separate collections and add retention policies.
- Existing in-memory Express login sessions, Socket.IO connections,
  and scheduled bonus/earthquake timers are not restored by this
  migration. Persisted game data is separate from those runtime objects.
- The HTTP flow test always runs against a temporary local JSON file.
  To also verify the real MongoDB driver, set `SNAKEBYTE_TEST_MONGODB_URI`
  to a **disposable local/test cluster**, then run `npm test`. The
  integration test uses its own randomly named database.
