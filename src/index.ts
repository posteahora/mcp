#!/usr/bin/env node
// PosteAhora MCP server — stdio transport.
//
// Default entry point for local AI agents (Claude Code, Cursor, Windsurf).
// Configure with env vars:
//   POSTEAHORA_API_KEY  — a `pah_…` key minted in Settings → API & integrations
//   POSTEAHORA_API_URL  — optional, overrides the public API address

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { DEFAULT_API_URL, PosteAhoraClient } from "./client.js";
import { registerTools } from "./tools.js";
import { VERSION } from "./version.js";

const apiKey = process.env.POSTEAHORA_API_KEY;
const baseUrl = process.env.POSTEAHORA_API_URL || DEFAULT_API_URL;

if (!apiKey) {
  console.error("Missing POSTEAHORA_API_KEY environment variable.");
  process.exit(1);
}

const server = new McpServer({ name: "posteahora", version: VERSION });
registerTools(server, new PosteAhoraClient({ baseUrl, auth: { apiKey } }), { localFiles: true });

const transport = new StdioServerTransport();
await server.connect(transport);
console.error("PosteAhora MCP server running on stdio");
