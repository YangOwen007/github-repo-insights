import { spawnSync } from "node:child_process";

// Report the full audit and fail on every moderate-or-higher advisory; there are no suppressed findings.
// pnpm supplies its own entry path, avoiding Windows command-shell argument handling.
const entry = process.env.npm_execpath;
if (!entry) { console.error("Run this check through pnpm audit:security."); process.exit(1); }
const result = spawnSync(process.execPath, [entry, "audit", "--json"], { encoding: "utf8", timeout: 60000, maxBuffer: 16 * 1024 * 1024 });
let audit;
try { audit = JSON.parse(result.stdout); } catch {
  console.error("Dependency audit could not run. Check registry/network availability.");
  process.exit(1);
}
if (!audit.metadata?.vulnerabilities) {
  console.error("Unexpected audit response; no security result available.");
  process.exit(1);
}
let blocked = false;
for (const advisory of Object.values(audit.advisories ?? {})) {
  if (!["moderate", "high", "critical"].includes(advisory.severity)) continue;
  console.error(`${advisory.severity}: ${advisory.module_name} (${advisory.github_advisory_id})`);
  blocked = true;
}
console.log(JSON.stringify(audit.metadata.vulnerabilities));
process.exitCode = blocked ? 1 : 0;
