// Retired: the former isolated UAT runner targeted an alternate Neon branch.
// PKE is owner-mandated to use one designated Neon Production branch only.
// This command is intentionally fail-closed; it never opens a database connection.
export function validateUatTarget(_env = process.env) {
  return {
    ok: false,
    problems: ["The multi-branch Neon UAT runner is retired. Use the single-Production-branch integration runner only after explicit owner-controlled test approval."],
  };
}

export async function main() {
  const result = validateUatTarget();
  console.error("[uat-readonly] BLOCKED:", result.problems.join(" "));
  return 1;
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], "file://").href) {
  main().then(code => { process.exitCode = code; }).catch(() => { process.exitCode = 1; });
}
