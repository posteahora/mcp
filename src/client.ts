// Thin fetch wrapper around the PosteAhora public REST API. The MCP server
// never touches the database directly — it calls the same `api/` gateway that
// enforces auth, quota and ownership.
//
// Two auth modes:
//  - key:    local stdio server → Authorization: Bearer pah_… (a user's key)
//  - bridge: hosted remote server → X-MCP-Bridge-Secret + X-MCP-User-Id, after
//            it resolved the user from their connector token.

import { chosenWorkspaceId } from "./workspace.js";

/** The public PosteAhora REST API. */
export const DEFAULT_API_URL = "https://api.posteahora.com/functions/v1/api";

export type PosteAhoraAuth =
  | { apiKey: string }
  | { bridgeSecret: string; userId: string; workspaceId?: string };

export interface PosteAhoraClientOptions {
  baseUrl: string;
  auth: PosteAhoraAuth;
}

export class PosteAhoraClient {
  private baseUrl: string;
  private authHeaders: Record<string, string>;
  private bridge: boolean;

  constructor({ baseUrl, auth }: PosteAhoraClientOptions) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.bridge = !("apiKey" in auth);
    if ("apiKey" in auth) {
      this.authHeaders = { Authorization: `Bearer ${auth.apiKey}` };
    } else {
      this.authHeaders = { "X-MCP-Bridge-Secret": auth.bridgeSecret, "X-MCP-User-Id": auth.userId };
      // The gateway membership-checks this header (authenticateBridge). Omit it
      // for legacy connectors with no bound workspace → falls back to Personal.
      if (auth.workspaceId) this.authHeaders["X-MCP-Workspace-Id"] = auth.workspaceId;
    }
  }

  private async request<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
    // Set when the call named a workspace of a connection that covers several.
    // Bridge only: an API key is bound to its workspace by the gateway.
    const chosen = this.bridge ? chosenWorkspaceId() : undefined;
    const res = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        ...this.authHeaders,
        ...(chosen ? { "X-MCP-Workspace-Id": chosen } : {}),
        "Content-Type": "application/json",
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let data: unknown = undefined;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
    }

    if (!res.ok) {
      const msg = (data && typeof data === "object" && "error" in data)
        ? String((data as { error: unknown }).error)
        : `HTTP ${res.status}`;
      throw new Error(msg);
    }

    return data as T;
  }

  get<T = unknown>(path: string): Promise<T> {
    return this.request<T>("GET", path);
  }

  post<T = unknown>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("POST", path, body);
  }

  patch<T = unknown>(path: string, body?: unknown): Promise<T> {
    return this.request<T>("PATCH", path, body);
  }

  del<T = unknown>(path: string): Promise<T> {
    return this.request<T>("DELETE", path);
  }
}
