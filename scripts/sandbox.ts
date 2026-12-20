// A throwaway Polifonia for checking the UI: in-memory database, the scripted faux provider from the tests
// (no key, no cost), the first admin already created, and one finished stress-case Session.
// Run: node scripts/sandbox.ts   ·   Stop: Ctrl+C (nothing is left on disk).
// Prints the URL and the login; vite serves src/web with HMR, so edits show up without a restart.
import { createServer as listen } from "node:net";
import { serve } from "@hono/node-server";
import { contentText, fauxAssistantMessage, fauxToolCall, getSystemMessageText, type FauxResponseFactory } from "@earendil-works/pi-ai";
import { createServer as vite } from "vite";
import { openDb } from "../src/server/db.ts";
import { ADMIN, call, makeApp, makeFaux, signUpAdmin } from "../test/helpers.ts";

const freePort = () =>
  new Promise<number>((resolve) => {
    const s = listen().listen(0, () => {
      const { port } = s.address() as { port: number };
      s.close(() => resolve(port));
    });
  });

// The stress case: what broke on real Sessions and not on short test data (long names, long Topic, Markdown).
const PERSONAS = [
  ["Arquiteta de Segurança da Informação e Conformidade Regulatória", "Responde por LGPD, SOC 2 e auditorias externas"],
  ["Diretor Financeiro (CFO) com foco em eficiência operacional", "Perde bônus se o caixa encolher"],
  ["Head de Produto", "Ganha se a funcionalidade sair neste trimestre"],
  ["Cliente corporativo de grande porte do setor bancário", "Paga mais caro se o prazo atrasar"],
  ["Engenheira de Plataforma e Infraestrutura em Nuvem", "Fica de plantão se a migração falhar"],
  ["Advogado do diabo", "Não ganha nada: discorda por ofício"],
] as const;
const TOPIC =
  "Devemos migrar toda a infraestrutura de dados de clientes para uma nuvem pública multi-região até o fim do próximo trimestre, mesmo com a auditoria de conformidade marcada para o mesmo período e o orçamento de TI congelado desde março?";
const turn = (name: string, round: number) =>
  `**${name}**, Rodada ${round}: o ponto central é o *risco de prazo*.\n\n- Primeiro, o custo real da migração inclui \`egress\` e retrabalho.\n- Segundo, a auditoria pede evidências que só existem no ambiente atual.\n\n> Sem um piloto, estamos apostando o trimestre numa planilha.\n\n1. Piloto com 10% dos dados.\n2. Decisão final depois da auditoria.`;
const names = PERSONAS.map(([n]) => n);
const src = (i: number, round: number) => ({ persona: names[i], round });
const long = "Um item propositalmente longo para testar quebra de linha, chips de fonte e paginação do PDF quando o texto ocupa várias linhas na coluna.";
const SYNTHESIS = {
  consensus: [
    { text: "Fazer um **piloto** antes de migrar tudo.", sources: [src(0, 1), src(1, 2), src(4, 3)] },
    { text: long, sources: [src(2, 1), src(3, 2)] },
  ],
  disagreements: [
    {
      topic: "Prazo da migração frente à auditoria",
      sides: [
        { position: "Migrar agora", argument: long, sources: [src(2, 2)] },
        { position: "Esperar a auditoria", argument: "A auditoria precisa de evidências do ambiente atual.", sources: [src(0, 2), src(5, 3)] },
      ],
    },
  ],
  risks: [{ text: "Vazamento de dados durante a cópia entre regiões.", sources: [src(0, 1)] }, { text: long, sources: [src(4, 2)] }],
  open_questions: [{ text: "Quanto custa o tráfego de saída por mês?", sources: [] }],
  unverified: [{ text: "A nuvem reduz o custo em 40% no primeiro ano.", sources: [src(2, 1)] }],
  recommendation: {
    actions: [
      { alternative: "Piloto", when: "antes da migração", text: "Rodar um piloto com 10% dos dados por seis semanas.", sources: [src(4, 3)] },
      { alternative: "Piloto", when: "antes da migração", text: long, sources: [src(1, 3)] },
    ],
    conditions: [{ alternative: "Piloto", when: "antes da migração", text: "Salvo se a auditoria for adiada.", sources: [src(0, 2)] }],
  },
};
const summary = (last: boolean) => ({
  positions: Object.fromEntries(names.map((n) => [n, "Prefere um piloto antes de decidir."])),
  clashes: [`${names[1]} x ${names[2]}: orçamento contra prazo`],
  new_arguments: last ? [] : ["O custo de egress não estava no plano."],
  continue: !last,
  provocation: "E se a auditoria reprovasse o ambiente novo?",
});

// Replies by role, recognised from the system prompt (src/server/prompts.ts). Unknown calls get "OK",
// which also answers the test call made when the provider is saved.
let moderatorCalls = 0;
const turns = new Map<string, number>(); // ponytail: counts across Sessions, so a second Session's "Rodada" labels run on
const tool = (name: string, args: unknown) => fauxAssistantMessage([fauxToolCall(name, args as never)], { stopReason: "toolUse" });
const reply: FauxResponseFactory = (ctx) => {
  const system = ctx.messages.filter((m) => m.role === "system").map((m) => getSystemMessageText(m as never)).join("\n");
  if (system.startsWith("You are the Moderator")) return tool("record_summary", summary(++moderatorCalls >= 3));
  if (system.startsWith("You write the Synthesis")) {
    // Other Tables have different Personas and may stop before Round 3.
    const prompt = ctx.messages.filter(m => m.role === "user").map(m => contentText(m.content)).join("\n");
    if (prompt.includes(`[Round 3] **${names[4]}**:`)) return tool("record_synthesis", SYNTHESIS);
    const opening = [...prompt.matchAll(/^\[Round 1\] \*\*(.+?)\*\*:/gm)].map(match => ({ persona: match[1], round: 1 }));
    const recommendation = {
      actions: [{ alternative: "Piloto", when: "antes da migração", text: "Rodar um piloto com 10% dos dados.", sources: opening.slice(0, 1) }],
      conditions: [{ alternative: "Piloto", when: "antes da migração", text: "Reavaliar depois da auditoria.", sources: opening.slice(-1) }],
    };
    return tool("record_synthesis", { ...SYNTHESIS, recommendation });
  }
  if (system.startsWith("You set up a Table")) return tool("record_personas", { personas: PERSONAS.slice(0, 4).map(([name, stake]) => ({ name, role: name, stake })) });
  if (system.startsWith("You review a Table")) return tool("record_review", { note: "Equilibrada.", personas: [] });
  if (system.startsWith("You write a Persona")) return tool("record_persona", { name: names[0], role: names[0], stake: PERSONAS[0][1] });
  if (system.startsWith("Before a Table")) return tool("record_questions", { questions: [] });
  const name = /Persona "([^"]+)"/.exec(system)?.[1];
  if (name) {
    if (system.includes("Answer in English throughout")) {
      return fauxAssistantMessage("We should run a pilot with 10% of the data and reconsider after the audit.");
    }
    turns.set(name, (turns.get(name) ?? 0) + 1);
    return fauxAssistantMessage(turn(name, turns.get(name)!));
  }
  return fauxAssistantMessage("OK");
};

const [apiPort, webPort] = [await freePort(), await freePort()];
const web = `http://localhost:${webPort}`;
const f = makeFaux();
f.faux.setResponses(Array.from({ length: 10_000 }, () => reply)); // ponytail: 10k calls, restart the sandbox past that
const app = makeApp({ db: openDb(":memory:"), baseURL: web, llm: { extraProviders: [f.kind] } });
serve({ fetch: app.fetch, port: apiPort });

const cookie = await signUpAdmin(app);
await call(app, "PUT", "/api/admin/providers/faux", { apiKey: "sk-faux" }, cookie);
const ids: string[] = [];
for (const [name, stake] of PERSONAS) {
  const res = await call(app, "POST", "/api/personas", { name, role: name, stake }, cookie);
  ids.push(((await res.json()) as { persona: { id: string } }).persona.id);
}
const table = ((await (await call(app, "POST", "/api/tables", { name: "Conselho de Migração para Nuvem Pública", personaIds: ids }, cookie)).json()) as { table: { id: string } }).table;
const started = (await (await call(app, "POST", "/api/sessions", { tableId: table.id, topic: TOPIC }, cookie)).json()) as { session?: { id: string } };
if (!started.session) throw new Error(`could not start the stress-case Session: ${JSON.stringify(started)}`);
for (let i = 0; i < 400; i++) {
  const body = (await (await call(app, "GET", `/api/sessions/${started.session.id}`, undefined, cookie)).json()) as { session: { status: string } };
  if (body.session.status === "ended") break;
  await new Promise((r) => setTimeout(r, 25));
}

const proxy = { target: `http://localhost:${apiPort}` };
const server = await vite({ configFile: "vite.config.ts", server: { port: webPort, strictPort: true, proxy: { "^/api/": proxy, "/health": proxy } } });
await server.listen();
console.log(`
  Polifonia sandbox: ${web}
  Login: ${ADMIN.email} / ${ADMIN.password}
  Stress-case Session: ${web}/app/#session/${started.session.id}
  Screenshot: node scripts/shot.ts "${web}/app/#session/${started.session.id}" out.png [--mobile] [--dark] [--pt] [--pdf]
`);
