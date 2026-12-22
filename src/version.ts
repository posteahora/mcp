import { readFileSync } from "node:fs";

// package.json is the single source of the version number.
export const VERSION: string = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
