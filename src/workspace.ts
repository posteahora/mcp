// Which workspace a tool call acts in.
//
// A connection approved for one workspace needs nothing: the credential decides.
// One approved for several must be told on every call. There is deliberately no
// "current workspace" to switch: a client can run calls in parallel and from
// several chats at once, and a remembered choice is how a post for one brand
// ends up on another brand's accounts.

import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";

export interface WorkspaceRef {
  id: string;
  name: string;
}

export interface WorkspaceScope {
  /** The user approved more than one workspace, so every call has to name one. */
  several: boolean;
  /** Connected at the address of a single workspace: say nothing about the others. */
  ownAddress: boolean;
  /** The approved workspaces the user is still a member of. */
  load: () => Promise<WorkspaceRef[]>;
}

const active = new AsyncLocalStorage<string>();

/** Run `fn` with every gateway request inside it sent to this workspace. */
export const inWorkspace = <T>(id: string, fn: () => T): T => active.run(id, fn);

/** The workspace chosen for the current tool call, if one was. */
export const chosenWorkspaceId = (): string | undefined => active.getStore();

const describe = (list: WorkspaceRef[]): string =>
  list.map((w) => `${JSON.stringify(w.name)} (${w.id})`).join(", ");

/**
 * The workspace a call is for, by id or name. Null means "the credential's own",
 * which is only possible when it has just one. Never guesses: an unknown or
 * ambiguous name throws a message the model can act on.
 */
export async function chooseWorkspace(
  scope: WorkspaceScope,
  wanted: string | undefined,
): Promise<WorkspaceRef | null> {
  const query = wanted?.trim();
  if (!query && !scope.several) return null;

  const list = await scope.load();
  if (!list.length) throw new Error("You no longer have access to the workspaces of this connection. Connect PosteAhora again.");
  if (!query) {
    throw new Error(
      `This connection covers several workspaces: ${describe(list)}. Repeat the call with \`workspace\` set to one of them. ` +
        "If the user has not said which one, ask; do not guess.",
    );
  }

  const byId = list.find((w) => w.id === query.toLowerCase());
  if (byId) return byId;
  const byName = list.filter((w) => w.name.trim().toLowerCase() === query.toLowerCase());
  if (byName.length === 1) return byName[0];
  if (byName.length > 1) {
    throw new Error(`Several workspaces are called ${JSON.stringify(query)}. Pass the id instead: ${describe(byName)}.`);
  }
  throw new Error(
    `This connection has no workspace ${JSON.stringify(query)}. It covers: ${describe(list)}. ` +
      "To use another one, the user connects PosteAhora again and ticks it at sign-in.",
  );
}

/** Sent to the client on connect, when there is a choice to make. */
export const SEVERAL_WORKSPACES_INSTRUCTIONS =
  "This connection covers several PosteAhora workspaces (usually separate brands or clients). " +
  "Pass `workspace` (name or id, from list_workspaces) on every other tool call. " +
  "If the user has not said which workspace they mean, ask before you act, and name the workspace when you report what you did.";

/**
 * A stable, opaque id for "this person with these workspaces". ChatGPT uses it
 * to tell two connected accounts of the same plugin apart, so the same person
 * connected to another workspace has to look like a different profile.
 */
export const profileId = (userId: string, workspaceIds: string[]): string =>
  createHash("sha256").update([userId, ...[...workspaceIds].sort()].join("|")).digest("hex").slice(0, 32);
