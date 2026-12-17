# Category visibility manual QA

Open [QA controls](http://127.0.0.1:4317/__qa/). Use the owner dashboard and open the visitor profile in another tab. Use a second owner tab for contention.

## Startup and shutdown

From `front-end/`, with Docker running and the two images available locally:

```powershell
docker pull postgres:16-alpine
docker pull hasura/graphql-engine:v2.48.5
node server/qa/start.mjs
```

The runner prints its loopback URL and disposable Docker scope. It uses a separate Vite configuration and ignores workspace env files. The browser talks to the same-origin GraphQL proxy. Hasura and PostgreSQL have no published ports and run on an internal Docker network. Sign-in is synthetic, and the photo endpoint stores JPEGs in memory. The product importer is disabled in QA.

Click **Stop QA and discard fixtures** on the controls page or press Ctrl+C in the startup terminal. Shutdown removes the runner's containers, network, and data. A restart reseeds the original fixtures. If the runner is forcibly killed, use the exact printed Docker scope to remove only its two containers (suffixes `-pg` and `-hasura`) and its network.

## Checklist

| Scenario | Check |
| --- | --- |
| Hide and show | Hide **Books** and reload the visitor tab. Neither book is visible. Show it again. **Public book** returns while **Private book** stays private. |
| Rename | Rename **Hidden** to a new name. Its gift stays hidden to visitors. Try renaming to **Art** and check that the duplicate is rejected. |
| Create and move | Create a public gift in the hidden category. It stays off the public page. Move it to **Art** and check that it appears. Move **Private book** to **Art** and confirm it stays private. |
| Delete | Delete **Delete me** after reviewing and confirming its gifts. For a stale-confirmation check, add a gift to the category from another owner tab before confirming. The dialog requires a fresh confirmation. |
| Contention | Prepare a hide/show, gift save, or deletion in one owner tab. Click **Hold owner lock for 18 seconds** in another tab and submit. Check that the blocked action shows a recovery message. After the lock releases, refresh or reconfirm as prompted and retry. The other owner's dashboard can still save while the lock is held. |
| Photo cleanup | Add a JPEG while the owner lock is held and save. On a confirmed conflict, **In-memory photo activity** should show upload and delete for that image. For an uncertain response, arm **Drop the next successful gift save response**, then save a gift with a new JPEG. Refresh to confirm the gift was saved and the image was retained. |
