type Checks = { failures: string[]; human: string[] };

export function caseReport(id: string, label: string, checks: Checks) {
  return [
    `### ${id} · ${label}`,
    "",
    ...checks.failures.map(f => `- ❌ ${f}`),
    ...(checks.failures.length ? [""] : []),
    ...(checks.human.length ? [
      "**Pending human review**",
      "",
      ...checks.human.map(h => `- [ ] ${h} (yes/no, evidence: )`),
      "",
    ] : []),
  ];
}
