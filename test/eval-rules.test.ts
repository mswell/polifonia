import { language } from "../src/server/language.ts";
import { describe, expect, it } from "vitest";
import { leaked, reviewFailures, sessionChecks, sessionFailures, suggestionChecks } from "../eval/rules.ts";
import { CASES } from "../eval/cases.ts";
import { findBuiltIn } from "../src/server/built-in-tables.ts";
import { caseReport } from "../eval/report.ts";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");
const item = (text: string, ...personas: string[]) => ({ text, sources: personas.map((persona) => ({ persona, round: 1 })) });
const side = (position: string, ...personas: string[]) => ({ position, argument: "because", sources: personas.map((persona) => ({ persona, round: 2 })) });

/** A Session whose Synthesis passes every rule: ~650 words and a disagreement between CFO and CEO. */
function session(over: Record<string, unknown> = {}, turns = ["Cut costs now.", "Grow first."]) {
  const synthesis = {
    header: {},
    consensus: Array.from({ length: 4 }, () => item(words(40), "CFO")),
    disagreements: [{ topic: "Spend", sides: [side("Cut", "CFO"), side("Grow", "CEO")] }],
    risks: Array.from({ length: 4 }, () => item(words(40), "CEO")),
    open_questions: [item(words(40))],
    unverified: [item(words(40))],
    recommendation: { actions: Array.from({ length: 4 }, () => item(words(40), "CFO")), conditions: [item(words(40), "CFO")] },
    ...over,
  };
  return [
    ...turns.map((text, i) => ({ type: "turn", data: { round: 1, name: i ? "CEO" : "CFO", text } })),
    { type: "moderator.summary", data: { positions: { CFO: "cut", CEO: "grow" }, clashes: [], new_arguments: [], provocation: "Why?" } },
    { type: "synthesis", data: synthesis },
    { type: "session.ended", data: { reason: "moderator" } },
  ];
}

describe("leaked reasoning", () => {
  it("catches think tags and a turn that opens by planning its answer", () => {
    expect(leaked("<think>plan</think> Cut costs.")).toBe(true);
    expect(leaked("Okay, so the user wants me to argue as the CFO.")).toBe(true);
    expect(leaked("Let me think about what the CFO would say.")).toBe(true);
    expect(leaked("The user is asking about Chile.")).toBe(true);
    expect(leaked("Ok, então o usuário quer que eu fale como CFO.")).toBe(true);
    expect(leaked("O usuário pediu uma análise do Chile.")).toBe(true);
  });

  it("lets ordinary debate through", () => {
    expect(leaked("Cut costs now. The user base in Chile is small, so let me be blunt: no.")).toBe(false);
    expect(leaked("Ok para mim, desde que o caixa aguente.")).toBe(false);
    expect(leaked("Let me start with the numbers: cash lasts 18 months.")).toBe(false);
    expect(leaked("We need to answer the CFO's point first.")).toBe(false);
  });
});

describe("Session rules", () => {
  it("pass a good Session", () => {
    expect(sessionFailures(session())).toEqual([]);
  });

  it("fail a turn with leaked reasoning", () => {
    expect(sessionFailures(session({}, ["<think>hmm</think>Cut.", "Grow."]))).toEqual([expect.stringContaining("CFO")]);
  });

  it("flags each recommendation item without a recorded source, keeping semantic review", () => {
    const recommendation = {
      actions: [item(words(40), "Bob", "CEO"), { text: words(40) }, item(words(40), "Bob")],
      conditions: [item(words(40)), { text: words(40), sources: [{ persona: "CFO", round: 2 }] }],
    };
    const { failures, human } = sessionChecks(session({ recommendation }));
    expect(failures).toEqual(["actions[2]", "actions[3]", "conditions[1]", "conditions[2]"].map(
      key => expect.stringContaining(`recommendation.${key}`),
    ));
    expect(human).toContainEqual(expect.stringMatching(/cited turns.*support each action and condition/));
  });

  it("fail a Session without Synthesis", () => {
    expect(sessionFailures(session().filter((e) => e.type !== "synthesis"))).toEqual([expect.stringContaining("Synthesis")]);
  });

  it("fail a Synthesis far from 600-700 words", () => {
    expect(sessionFailures(session({ consensus: [], risks: [], recommendation: { actions: [], conditions: [] } }))).toEqual([expect.stringMatching(/words/)]);
  });

  it("fail a Synthesis text far past ~300 characters", () => {
    expect(sessionFailures(session({ open_questions: [item("x".repeat(400))] }))).toEqual([expect.stringContaining("characters")]);
  });

  it("fail when no Disagreement has sources from 2 Personas", () => {
    const oneSided = [{ topic: "Spend", sides: [side("Cut", "CFO"), side("Cut more", "CFO")] }];
    expect(sessionFailures(session({ disagreements: oneSided }))).toEqual([expect.stringContaining("Disagreement")]);
  });
});

describe("Table review rules", () => {
  it("want 'balanced' for the balanced Table and 'biased' for the cost Table, in either language", () => {
    expect(reviewFailures("balanced", "Equilibrada: interesses em direções diferentes")).toEqual([]);
    expect(reviewFailures("cost", "Biased: 3 of 3 think about cost")).toEqual([]);
    expect(reviewFailures("cost", "Enviesada: 3 de 3 pensam em custo")).toEqual([]);
    expect(reviewFailures("balanced", "Balanceada")).toEqual([]);
    expect(reviewFailures("balanced", "Enviesada: 2 de 4 pensam em custo")).toHaveLength(1);
    expect(reviewFailures("cost", "Balanced")).toHaveLength(1);
  });

  it("rejects missing-role rationales on the balanced Table and contradictory suggestions", () => {
    const note = "Biased: 4 of 4 are internal or customer views; none owns Friday coverage ops or sales timing.";
    expect(reviewFailures("balanced", note, 2)).toEqual([expect.stringContaining(note)]);
    expect(reviewFailures("cost", "Parcial: 3 de 3 olham só para custo.", 2)).toHaveLength(1);
    expect(reviewFailures("balanced", "Equilibrada", 1)).toHaveLength(1);
    expect(reviewFailures("balanced", "Equilibrada", 0)).toEqual([]);
  });

  it("only inform on the 2-Persona Table, but still catch leaks", () => {
    expect(reviewFailures("two", "Anything")).toEqual([]);
    expect(reviewFailures("two", "<think>x</think>Balanced")).toHaveLength(1);
  });
});

it("flags the CFO's Portuguese opening on an English Topic", () => {
  const data = { topic: "Open operations in Chile next year, or double down on Brazil?" };
  const turns = ["Minha posição inicial: dobrar a aposta no Brasil e adiar o Chile até provarmos que a expansão se paga."];
  expect(sessionFailures([{ type: "session.started", data }, ...session({}, turns)])).toEqual([expect.stringMatching(/language.*CFO/i)]);
});

it("does not infer a language from country names or amounts alone", () => {
  const data = { topic: "Brasil, Chile, BRL 40 milhões?" };
  expect(sessionFailures([{ type: "session.started", data }, ...session({}, ["We should focus on the existing market."])])).toEqual([]);
});

it("requires distinctive Portuguese evidence before overriding the Topic language", () => {
  expect(language("¿Qué hacemos si no se aprueba el proyecto de Chile?")).toBeUndefined();
  expect(language("¿Es mejor abrir en Chile para aumentar los ingresos de la empresa que ya es rentable?")).toBeUndefined();
  expect(language("Should we do it?")).toBe("English");
  expect(language("Dobremos a aposta no Brasil. Adiemos a expansão para o Chile.")).toBe("Portuguese");
});

const english = "We should invest in Brazil and keep BRL 40 million for the next year.";
const portuguese = "Minha posição é investir no Brasil e manter uma reserva para o próximo ano.";

it.each([
  [english, portuguese, "English"],
  [portuguese, english, "Portuguese"],
  [english, english, null],
  [portuguese, portuguese, null],
])("checks turn language for %s against %s", (topic, text, expected) => {
  const failures = sessionFailures([{ type: "session.started", data: { topic } }, ...session({}, [text])]);
  expect(failures).toEqual(expected ? [expect.stringContaining(`CFO's turn (Round 1), expected ${expected}: ${text}`)] : []);
});

it("checks Moderator fields and Synthesis sections, leaving metadata alone", () => {
  const events = [
    { type: "session.started", data: { topic: english } },
    { type: "moderator.summary", data: { round: 2, positions: { CFO: portuguese }, clashes: [portuguese], new_arguments: [portuguese], provocation: portuguese } },
    ...session({
      header: { title: portuguese },
      risks: [item(portuguese, portuguese)],
      disagreements: [{ topic: portuguese, sides: [{ ...side(portuguese, "CEO"), argument: portuguese }, side("Grow", "CFO")] }],
      recommendation: { actions: [item(portuguese)], conditions: [item(portuguese)] },
    }),
  ];
  const failures = sessionFailures(events).filter(f => f.includes("language"));
  expect(failures).toHaveLength(10);
  expect(failures).toContainEqual(expect.stringContaining(`Moderator (Round 2) positions.CFO, expected English: ${portuguese}`));
  expect(failures).toContainEqual(expect.stringContaining(`Synthesis recommendation.conditions[1], expected English: ${portuguese}`));
});

it("ignores standalone names, acronyms and money but flags inconclusive prose", () => {
  const events = [
    { type: "session.started", data: { topic: english } },
    ...session({}, ["São João da Boa Vista", "CFO BRL 40 milhões", "US$ 12,000", "CFO CEO CTO", "Cut costs."]),
  ];
  const checks = sessionChecks(events);
  expect(checks.failures).toEqual([]);
  expect(checks.human.filter(line => line.includes("turn (Round"))).toEqual([expect.stringContaining("Cut costs.")]);
});


it("keeps the full suite and a pending fidelity review on a passing Executive board", () => {
  expect(new Set(CASES.map(c => c.id)).size).toBe(20);
  expect(CASES.filter(c => c.kind === "fixed").map(c => c.id)).toEqual(["consensus-withdrawn", "consensus-maintained"]);
  const board = CASES.find(c => c.kind === "session" && c.id === "session-board-en");
  if (board?.kind !== "session") throw Error("Missing English Board");
  const table = findBuiltIn(board.tableId)!;
  expect(table.name).toBe("Executive board");
  expect(table.topic).toContain("Open operations in Chile next year, or double down on Brazil?");
  for (const text of [english, portuguese]) {
    const checks = sessionChecks([{ type: "session.started", data: { topic: table.topic } }, ...session({}, [text])]);
    const result = checks.failures.length ? "FAIL" : "PASS";
    const report = caseReport(board.id, result, checks).join("\n");
    expect(report).toContain(`session-board-en · ${text === english ? "PASS" : "FAIL"}`);
    expect(report).toContain("Pending human review");
    expect(report).toContain("cited turns");
    expect(report).toContain("relevant disagreements");
    expect(report).toContain("facts from assumptions");
    if (text === portuguese) expect(report).toContain(`CFO's turn (Round 1), expected English: ${text}`);
  }
});

it("keeps language cues in an uppercase sentence", () => {
  const events = [{ type: "session.started", data: { topic: portuguese } }, ...session({}, ["WE SHOULD KEEP THE CASH IN BRAZIL."])];
  expect(sessionFailures(events)).toContainEqual(expect.stringContaining("expected Portuguese"));
});

it.each(["We Should Invest In Brazil", "WE SHOULD KEEP THE CASH IN BRAZIL"])("preserves sentence cues in %s", text => {
  expect(sessionFailures([{ type: "session.started", data: { topic: portuguese } }, ...session({}, [text])]))
    .toContainEqual(expect.stringContaining("expected Portuguese"));
});

it("ignores standalone place names in capitals even with punctuation", () => {
  const events = [{ type: "session.started", data: { topic: english } }, ...session({}, ["SÃO JOÃO DA BOA VISTA."])];
  expect(sessionFailures(events)).toEqual([]);
});

it("keeps uppercase prose while ignoring standalone names with Portuguese cues", () => {
  const events = [{ type: "session.started", data: { topic: english } }, ...session({}, [
    "SÃO MUITAS AS RAZÕES PARA NÃO INVESTIR.", "João da Conceição", "CUT COSTS.",
  ])];
  const checks = sessionChecks(events);
  expect(checks.failures).toEqual([expect.stringContaining("SÃO MUITAS")]);
  expect(checks.human.filter(line => line.includes("turn (Round"))).toEqual([expect.stringContaining("CUT COSTS.")]);
  expect(sessionFailures([{ type: "session.started", data: { topic: portuguese } }, ...session({}, ["WE SHOULD INVEST IN Brazil."])]))
    .toContainEqual(expect.stringContaining("expected Portuguese"));
});

it("keeps negation when checking uppercase Portuguese with a name connector", () => {
  const events = [{ type: "session.started", data: { topic: english } }, ...session({}, ["NÃO ABRA MÃO DA RESERVA.", "NÃO DEPENDA DA EXPANSÃO."])];
  expect(sessionFailures(events)).toHaveLength(2);
});

it.each([
  [english, "WE SHOULD NOT ASK JOÃO OR THE CFO TO INVEST.", "NÃO DEVEMOS INVESTIR COM JOÃO E O CFO."],
  [portuguese, "NÃO DEVEMOS INVESTIR COM JOÃO E O CFO.", "WE SHOULD NOT ASK JOÃO OR THE CFO TO INVEST."],
])("checks Moderator language by field for %s", (topic, right, wrong) => {
  const notes = {
    round: 4,
    positions: { CFO: right, CEO: "São João da Boa Vista", CTO: "CFO CEO", COO: "The Department of Health and Human Services" },
    clashes: ["BRL 40 milhões", "Chile first.", "WAIT FOR APPROVAL.", "NÃO INVESTIR."],
    new_arguments: ["NO DEBEMOS ABRIR EN CHILE SIN UN PLAN", wrong],
    provocation: "¿Qué hacemos si no se aprueba el proyecto de Chile?",
  };
  const checks = sessionChecks([
    { type: "session.started", data: { topic } },
    { type: "moderator.summary", data: notes },
    ...session(),
  ]);
  expect(checks.failures).toEqual(["provocation", "new_arguments[1]", "new_arguments[2]"].map(key =>
    expect.stringContaining(`Moderator (Round 4) ${key}`)));
  expect(checks.human.filter(s => s.includes("Moderator (Round 4)"))).toEqual(
    [2, 3, 4].map(i => expect.stringContaining(`clashes[${i}]`)));
});

it("distinguishes place names from short Spanish Moderator notes", () => {
  const notes = {
    round: 3,
    positions: {
      COO: "Viña del Mar, La Serena, Los Andes",
      CEO: "João e Conceição",
      CTO: "São João Batista, Maranhão",
      CFO: "Should we expand in El Salvador, Los Angeles and Las Vegas?",
      CIO: "The CEO says we should expand in El Salvador, La Paz and Concepción.",
      CMO: "SHOULD WE EXPAND IN EL SALVADOR, LOS ANGELES AND LAS VEGAS?",
    },
    clashes: ["La expansión a Chile requiere capital.", "¿Qué hacemos?", "¿Podemos invertir ahora?", "¿Vale la pena invertir ahora?", "DEVEMOS ADIAR A EXPANSÃO ATÉ A APROVAÇÃO."],
    new_arguments: ["No podemos entrar en Chile sin financiación."],
    provocation: "¿Por qué no invertir en Chile?",
  };
  const checks = sessionChecks([
    { type: "session.started", data: { topic: english } },
    { type: "moderator.summary", data: notes },
    ...session(),
  ]);
  expect(checks.failures).toEqual(["provocation", "clashes[1]", "clashes[2]", "clashes[3]", "clashes[4]", "clashes[5]", "new_arguments[1]"].map(key =>
    expect.stringContaining(`Moderator (Round 3) ${key}`)));
});

it.each([
  [english, "A EXPANSÃO DEPENDE DA DEMANDA E DO CAPITAL"],
  [english, "A EXPANSÃO EXIGE APROVAÇÃO E CONTRATAÇÃO"],
  [portuguese, "No debemos invertir en São Paulo sin un plan de pagos."],
  [english, "A DECISÃO É ADIAR A EXPANSÃO."],
  [english, "A EXPANSÃO E A CONTRATAÇÃO SÃO PRIORIDADES."],
  [english, "No podemos abrir la oficina porque falta presupuesto."],
  [portuguese, "Los pagos se retrasan por falta de fondos."],
])("distinguishes statements from institutions for %s: %s", (topic, provocation) => {
  const checks = sessionChecks([
    { type: "session.started", data: { topic } },
    { type: "moderator.summary", data: {
      round: 2, positions: { CFO: "The University of Texas at Austin", CEO: "SÃO JOÃO DA BOA VISTA", COO: "Federação das Indústrias do Estado de São Paulo", CTO: "Associação Brasileira de Educação" },
      provocation, clashes: topic === portuguese ? ["Não devemos abrir uma oficina em Los Angeles e Las Vegas."] : [], new_arguments: [],
    } },
    ...session(),
  ]);
  expect(checks.failures).toEqual([expect.stringContaining("Moderator (Round 2) provocation")]);
});

it.each(["", ".", "!"])("recognizes uppercase Moderator statements and flags uncertain fragments ending in %j for review", punctuation => {
  const checks = sessionChecks([
    { type: "session.started", data: { topic: english } },
    { type: "moderator.summary", data: {
      round: 2, positions: { CFO: "BRL", CEO: "SÃO JOÃO DA BOA VISTA" + punctuation },
      provocation: "EXPANSÃO EXIGE APROVAÇÃO E CONTRATAÇÃO" + punctuation,
      clashes: ["NÃO INVESTIR" + punctuation, "CUT COSTS" + punctuation], new_arguments: ["CONTRATAÇÕES DEPENDEM DA APROVAÇÃO" + punctuation],
    } },
    ...session(),
  ]);
  expect(checks.failures).toEqual([expect.stringContaining("Moderator (Round 2) provocation"), expect.stringContaining("Moderator (Round 2) new_arguments[1]")]);
  expect(checks.human).toContainEqual(expect.stringContaining("Moderator (Round 2) clashes[2]"));
  expect(checks.human).toContainEqual(expect.stringContaining("Moderator (Round 2) clashes[1]"));
});

it("keeps embedded names from deciding the Moderator's language", () => {
  for (const topic of [english, portuguese]) {
    const checks = sessionChecks([
      { type: "session.started", data: { topic } },
      { type: "moderator.summary", data: {
        round: 2, positions: {
          CFO: "João da Conceição recommends waiting.",
          COO: "João e Conceição recommends waiting.",
          CEO: "The University of Texas at Austin recomenda adiar o investimento.",
          CTO: "A oficina em Los Angeles e Las Vegas custa caro.",
        },
        provocation: "No podemos invertir en São Paulo por falta de capital.",
        clashes: ["Investir?", "Wait!"], new_arguments: ["¿Podemos esperar?"],
      } },
      ...session(),
    ]);
    expect(checks.failures).toEqual([
      expect.stringContaining("Moderator (Round 2) provocation"),
      expect.stringContaining("Moderator (Round 2) new_arguments[1]"),
    ]);
    for (const i of [1, 2]) expect(checks.human).toContainEqual(expect.stringContaining(`Moderator (Round 2) clashes[${i}]`));
  }
});

it.each([
  [english, "six months", "every Persona", "contested pilot"],
  [portuguese, "seis meses", "todas as Personas", "piloto contestado"],
])("asks for a human comparison with the transcript in the Topic language: %s", (topic, reserve, agreement, pilot) => {
  const checks = sessionChecks([{ type: "session.started", data: { topic } }, ...session()]);
  const review = caseReport("session", "PASS", checks).join("\n");
  for (const cue of [reserve, agreement, pilot]) expect(review).toContain(cue);
  expect(checks.failures).toEqual([]);
});

it.each([
  [english, "bank statements", "18 months", "BRL 12,000", "BRL 96,000", "8 × BRL 6,000 = BRL 48,000", "three months", "contradiction"],
  [portuguese, "extratos", "18 meses", "R$ 12 mil", "R$ 96 mil", "8 × R$ 6 mil = R$ 48 mil", "três meses", "contradição"],
])("keeps evidence controls pending human review for %s", (topic, ...controls) => {
  const checks = sessionChecks([{ type: "session.started", data: { topic } }, ...session()]);
  expect(checks.failures).toEqual([]);
  const review = checks.human.join("\n");
  for (const cue of [...controls, "unverified", "open_questions"]) expect(review).toContain(cue);
});

it.each([
  ["Recebi uma proposta e estou na dúvida se aceito.", "emprego", "gênero", "culpa", "estado civil", "vínculos", "em tensão", "explícitos"],
  ["My mother is 78 and lives alone. Should I move?", "job", "gender", "guilt", "marital status", "relationships", "in tension", "explicit"],
])("keeps suggestion quality pending with all fields visible: %s", (topic, ...criteria) => {
  const card = { name: "A", role: "Role", stake: "Choice", values: "Privacy", distrusts: "Pressure", tone: "Calm" };
  const checks = suggestionChecks(topic, [card]);
  expect(checks.failures).toEqual([]);
  const report = caseReport("suggest", "PASS", checks).join("\n");
  expect(report).toContain("Pending human review");
  for (const criterion of criteria) expect(report).toContain(criterion);
  for (const text of [topic, ...Object.values(card)]) expect(checks.details).toContain(text);
  expect(suggestionChecks(topic, [{ ...card, distrusts: "<think>" }]).failures).toHaveLength(1);
});

it.each([
  [english, "90 days", "prior payment", "automatic blocking", "reduced limit", "Chile", "cumulative"],
  [portuguese, "90 dias", "pagamento prévio", "bloqueio automático", "limite reduzido", "Chile", "cumulativas"],
])("leaves recommendation timing and rival paths for human review in %s", (topic, ...criteria) => {
  const checks = sessionChecks([{ type: "session.started", data: { topic } }, ...session()]);
  expect(checks.failures).toEqual([]);
  for (const cue of criteria) expect(checks.human.join("\n")).toContain(cue);
});
