# @posteahora/mcp

MCP server for [PosteAhora](https://posteahora.com) — let AI agents add ideas,
create, schedule, and publish social posts across Instagram, X/Twitter,
LinkedIn, Threads, Facebook, Google Business (and more) straight from a chat.

It has 61 tools: posts, ideas, media, analytics and reports, the inbox (messages and
comments), auto-replies, CSV import, RSS feeds, link-in-bio pages and team access.

It's a thin wrapper over the PosteAhora public REST API: every call is
authenticated with your API key and goes through the same quota, ownership, and
publishing pipeline as the web app.

## Hosted server (no install, no API key)

Any MCP client that supports OAuth can connect straight to:

```
https://mcp.posteahora.com/mcp
```

Claude (web and desktop), ChatGPT, Cursor and Codex sign you in with your
PosteAhora account and let you tick the workspaces they may use; no key to copy. Setup guides:
[posteahora.com/docs/mcp/claude](https://posteahora.com/docs/mcp/claude).
The rest of this README covers the npm package, for clients that need a local
stdio server.

[![PosteAhora MCP server](https://glama.ai/mcp/servers/posteahora/mcp/badge)](https://glama.ai/mcp/servers/posteahora/mcp)
[![PosteAhora MCP server on MCPRush](https://mcprush.com/badge/posteahora-mcp/card.svg)](https://mcprush.com/to/posteahora-mcp?ref=badge)

## Get an API key

1. Open PosteAhora → **Settings → API & integrations**.
2. Create a key and copy it (it's shown once). It looks like `pah_live_…`.

## Workspaces

An API key is **bound to one workspace**, the one that was active when you created
it. (The hosted server can cover several workspaces in one connection.) So `list_accounts`, `list_posts`, `list_ideas` and
`get_analytics` return **that workspace's** data, not everything you own. To work
in another workspace, create a separate key there. Writes are
**role-gated**: a **viewer** key can read but not `create_post`, `schedule_post`,
`update_post`, `delete_post` or `publish_post_now` (those return `403`).

## Install (Claude Code / Cursor / Windsurf)

Add to your MCP client config:

```json
{
  "mcpServers": {
    "posteahora": {
      "command": "npx",
      "args": ["-y", "@posteahora/mcp"],
      "env": {
        "POSTEAHORA_API_KEY": "pah_live_xxxxxxxx"
      }
    }
  }
}
```

- **Claude Code:** `claude mcp add posteahora -e POSTEAHORA_API_KEY=pah_live_… -- npx -y @posteahora/mcp`
- **Cursor / Windsurf:** add the JSON above to the MCP settings file.

## Tools

| Area | Tools |
|------|-------|
| Accounts | `list_workspaces`, `list_accounts`, `list_boards`, `list_presets`, `list_account_media` |
| Posts | `create_post`, `schedule_post`, `update_post`, `publish_post_now`, `delete_post`, `list_posts`, `get_post_status`, `approve_post`, `request_post_changes` |
| Bulk and RSS | `import_posts`, `undo_import`, `list_feeds`, `create_feed`, `update_feed`, `delete_feed` |
| Ideas | `list_ideas`, `create_idea`, `update_idea`, `delete_idea` |
| Media | `upload_media` (reads a local file, this package only), `create_upload_url`, `media_import_url`, `upload_media_inline`, `list_media`, `delete_media` |
| Inbox | `list_inbox`, `get_conversation`, `send_message`, `reply_to_comment`, `mark_conversation` |
| Auto-replies | `list_automations`, `get_automation`, `create_automation`, `update_automation`, `delete_automation`, `list_automation_events` |
| Link in bio | `list_link_pages`, `get_link_page`, `create_link_page`, `update_link_page`, `delete_link_page`, `add_link_to_page`, `update_link_block`, `delete_link_block`, `publish_link_page`, `get_link_page_stats` |
| Analytics | `get_analytics`, `get_best_times`, `list_reports`, `get_report`, `create_report` |
| Team | `list_team`, `invite_member`, `cancel_invitation`, `change_member_role`, `remove_member` |

**These tools act on real accounts.** They publish posts, send direct messages and
public replies, email invitations and delete content. Read-only and destructive tools
are marked with MCP annotations, so your client can ask before a call.

**Upgrading from 0.x:** a key keeps the permissions it was created with, so an older
key may not cover the inbox, RSS, team and media library tools. If a call answers
`Missing required scope`, create a new key.

### Typical flow

1. `list_accounts` → grab the `id` for each platform you want to post to.
2. (optional) get a `publicUrl` for your media:
   - **Local mode:** `upload_media` with an absolute `filePath` → `publicUrl`.
   - **Remote/hosted mode:** `create_upload_url` with `filename`/`sizeBytes` →
     `uploadUrl` + `publicUrl`; then `HTTP PUT` the raw bytes to `uploadUrl` with
     the matching `Content-Type` header
     (e.g. `curl -T ./slide.jpg "<uploadUrl>" -H 'Content-Type: image/jpeg'`).
     This works for any size, including video, and is required for TikTok photos
     (they must be served from our verified `cdn.posteahora.com` domain).
3. Pinterest only: `list_boards` with the Pinterest `accountId` → pick a board
   and pass its `id` as `platformOptions: { pinterest: { boardId } }`.
4. `create_post` with `accountMappings: [{ platform, accountId }]`, `mediaUrls`,
   and `status: "published"` (or `schedule_post` with `scheduledAt`).

## Remote / hosted mode (experimental)

`npm run start:http` starts a stateless Streamable HTTP server on `/mcp`
(`PORT`, default 8787). The caller's `Authorization: Bearer pah_…` header is used
as the API key (falls back to `POSTEAHORA_API_KEY`). Put OAuth in front for a
production multi-tenant connector.

## Development

```bash
npm install
npm run build
POSTEAHORA_API_KEY=pah_live_… npm start
```
