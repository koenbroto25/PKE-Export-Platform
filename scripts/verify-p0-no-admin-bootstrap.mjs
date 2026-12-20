import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const scripts = pkg.scripts || {};
const offenders = Object.entries(scripts).filter(([name, command]) =>
  name.toLowerCase().includes("bootstrap:admin") ||
  String(command).includes("scripts/bootstrap-admin.mjs") ||
  String(command).includes(String.raw`scripts\bootstrap-admin.mjs`)
);
if (offenders.length) {
  console.error("FAIL: retired Admin bootstrap executable reference remains:", offenders.map(([name]) => name).join(", "));
  process.exit(1);
}
if (fs.existsSync(path.join(root, "scripts", "bootstrap-admin.mjs"))) {
  console.error("FAIL: retired scripts/bootstrap-admin.mjs still exists.");
  process.exit(1);
}
const workflowRoot = path.join(root, ".github", "workflows");
if (fs.existsSync(workflowRoot)) {
  const files = fs.readdirSync(workflowRoot).filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"));
  for (const file of files) {
    const source = fs.readFileSync(path.join(workflowRoot, file), "utf8");
    if (source.includes("bootstrap-admin.mjs") || source.includes("bootstrap:admin")) {
      console.error("FAIL: Admin bootstrap referenced by workflow:", file);
      process.exit(1);
    }
  }
}
console.log("PASS: retired Admin bootstrap command, script, and workflow references are absent.");
