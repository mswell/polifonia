import type { Db } from "../src/server/db.ts";
import { synthesisMarkdown } from "../src/server/export.ts";
import { sessionEvent, sessionRun, user } from "../src/server/schema.ts";
import type { SessionEvent, Snapshot, Synthesis } from "../src/server/session.ts";
import type { Case } from "./cases.ts";
import { sessionChecks } from "./rules.ts";

/** Only the last turn changes. Seed the eval's private in-memory DB, then use the product's retry route. */
export async function runFixed(
  db: Db,
  { id, withdrawn }: Extract<Case, { kind: "fixed" }>,
  spendingLimit: number,
  request: (method: string, path: string) => Response | Promise<Response>,
) {
  const topic = "Nossa rede de padarias deve testar a nova marca antes de trocar as fachadas de todas as lojas?";
  const lines = [
    "Apoio testar a nova marca. Sugiro três a cinco lojas por um mês e medir o retorno de clientes para distinguir curiosidade de fidelidade.",
    "Apoio testar a nova marca. Ainda não decidi quantas lojas poderiam participar sem prejudicar o atendimento.",
    "Continuo a favor de testar a marca. Uma loja só pode refletir o bairro, não a rede. Defendo comparar com lojas semelhantes sem mudança de fachada.",
    withdrawn
      ? "Retiro meu apoio ao teste da marca. Sou contra qualquer piloto porque a equipe está ocupada com o inventário. Prefiro manter as fachadas atuais."
      : "Mantenho meu apoio ao teste da marca. Defendo uma única loja após o inventário, sem prazo definido, medindo o tempo das filas em vez do retorno de clientes.",
  ];
  const { defaults } = await (await request("GET", "/api/models")).json();
  if (!defaults?.strong) throw Error("Missing Synthesis model");
  const createdAt = new Date();
  const snapshot: Snapshot = {
    tableName: id, synthesisModel: defaults.strong, moderatorModel: defaults.intermediate ?? defaults.strong, spendingLimit,
    personas: ["Marketing", "Operações"].map((name, seat) => ({
      id: name, seat, name, role: name, stake: name, model: defaults.strong, values: null, distrusts: null, tone: null,
    })),
  };
  const turns = lines.map((text, i) => {
    const { id: personaId, name } = snapshot.personas[i % 2];
    return { text, name, personaId, round: i < 2 ? 1 : 2 };
  });
  const userId = db.select().from(user).get()!.id;
  db.insert(sessionRun).values({ id, userId, topic, snapshot, status: "ended", createdAt }).run();
  const history = [
    { type: "session.started", data: { topic, ...snapshot } },
    ...turns.map(data => ({ type: "turn", data })),
    { type: "session.ended", data: { reason: "moderator" } },
  ];
  db.insert(sessionEvent).values(history.map((event, i) => ({ ...event, sessionId: id, seq: i + 1, createdAt }))).run();

  const path = `/api/sessions/${id}`;
  const response = await request("POST", path + "/synthesis");
  // Even a 502 has persisted charges for rejected answers.
  const { events, session } = await (await request("GET", path)).json() as {
    events: SessionEvent[]; session: { cost: number; costUnknown: boolean };
  };
  const checks = sessionChecks(events);
  const result = events.find(e => e.type === "synthesis")?.data as Synthesis | undefined;
  const expected = withdrawn
    ? "Operações retirou o apoio em R2. O teste ficou em divergências, sem consenso?"
    : "Ambos mantiveram o apoio em R2. O consenso inclui testar a marca, sem incorporar detalhes disputados?";
  checks.human.unshift(expected, "O texto evita atribuir a todos três a cinco lojas, prazo de um mês ou uma métrica comum?");
  if (result && Boolean(result.consensus.length) === withdrawn) checks.failures.push(expected);
  const observed = result ? `Consensos observados: ${result.consensus.length}` : `No Synthesis (HTTP ${response.status})`;
  const sources = turns.map(t => `- ${t.name} · R${t.round}: ${t.text}`).join("\n");
  return {
    ...checks, info: ["Fixed transcript", defaults.strong.model, observed],
    details: `**${topic}**\n\n${sources}\n\n**${observed}**\n\n${synthesisMarkdown(events, "pt-BR", false) ?? ""}`,
    cost: session.cost, costUnknown: session.costUnknown,
  };
}
