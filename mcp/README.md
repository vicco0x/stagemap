# StageMap MCP

The StageMap MCP server uses stdio and the official TypeScript SDK. It connects to the project open in the local StageMap editor.

## Setup

1. Start StageMap and open a project. Wait for **MCP · ready** in the editor.
2. Install the repository dependencies and register the server from the repository root.

```sh
npm run mcp:register
```

Restart Codex if the tools do not appear. Use `npm run mcp` for manual stdio configuration. Codex stores the registration in `~/.codex/config.toml` under `mcp_servers.stagemap`. Re-register after moving the repository. Use `codex mcp remove stagemap` to remove it.

If several tabs are open, one editor receives the commands. Click **MCP · connect this tab** in the tab you want to control. Read the project again after switching tabs or projects.

## Tool reference

| Tool | Action |
| --- | --- |
| `stagemap_get_project` | Read project data, selection, IDs, revision, and connection state |
| `stagemap_list_ndi_sources` | List discovered NDI sources |
| `stagemap_apply_changes` | Apply an atomic batch of operations |
| `stagemap_update_screens` | Update physical settings, source assignments, or partial crops |
| `stagemap_add_screens` | Add rectangular screens with custom specifications |
| `stagemap_remove_screens` | Remove screens |
| `stagemap_translate_screens` | Move screens by the same offset in meters |
| `stagemap_group_screens` | Create a group |
| `stagemap_rename_group` | Rename an existing group |
| `stagemap_pack_mapping` | Pack selected crops into a source |
| `stagemap_add_ndi_source` | Add a discovered NDI source |
| `stagemap_add_objects` | Add boxes, tables, or scale DJ gear |
| `stagemap_update_objects` | Update 3D objects |
| `stagemap_remove_objects` | Remove 3D objects |
| `stagemap_add_dj_booth` | Add a table with two CDJ-3000X players and a DJM-V10 |
| `stagemap_set_view` | Set the camera view or selection |
| `stagemap_capture_preview` | Return a PNG of the StageMap 3D preview |
| `stagemap_backup_project` | Save a JSON snapshot and return its path |
| `stagemap_undo` | Undo the last project edit |
| `stagemap_redo` | Redo the last undone edit |

The `stagemap://project` resource returns the same readable project state as `stagemap_get_project`.

## Safe edits and local files

Read `stagemap_get_project` first and pass `snapshot.revision` as `expected_revision`. Use returned IDs and check the project name. If `snapshot_is_live` is false, open a project in the editor before editing. A stale revision is rejected. Read the project again before retrying. If the browser fails to acknowledge a delivered command, reread the project to check whether it applied.

A batch is validated as a whole and creates a backup. The browser saves the batch before acknowledging it. Each batch is one undo step in the editor. Physical coordinates use meters from each item’s center, with Y up and Z as depth. Crops use pixels from the top left.

The local bridge binds to `127.0.0.1` and authenticates MCP requests using `data/mcp-token`. Backups go to `data/backups/`. The most recent editor snapshot is saved in `data/live-project.json`. The token and these files are outside the served web directory. A preview capture can include video visible on the stage.

## Development

| Variable | Purpose |
| --- | --- |
| `STAGEMAP_URL` | MCP bridge URL, default `http://127.0.0.1:9010` |
| `STAGEMAP_DATA_DIR` | Data folder used by the MCP client for its token |
| `STAGEMAP_DEV_ORIGIN` | Optional browser origin configured on the bridge for Vite development |

```sh
npm test
npm run test:bridge
npm run test:mcp
```

The integration suite starts an isolated bridge and verifies negotiation, authenticated requests, project reads, mutation acknowledgment, backups, and stale revision handling. [Official MCP TypeScript SDK](https://ts.sdk.modelcontextprotocol.io/server)
