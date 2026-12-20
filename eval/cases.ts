// The fixed eval cases (docs/v1.md §13). Change them on purpose only: results are compared run to run.
import type { Answer } from "../src/server/prompts.ts";
import type { ReviewKind } from "./rules.ts";

type Card = { name: string; role: string; stake: string };

export type Case =
  | { id: string; kind: "fixed"; withdrawn: boolean }
  | { id: string; kind: "session"; tableId: string; answers?: Answer[] }
  | { id: string; kind: "suggestion"; topic: string; note?: string }
  | { id: string; kind: "review"; review: ReviewKind; topic: string; personas: Card[] };

/** The 5 built-in Tables with their own Topics, in pt-BR (the main audience). */
const sessions: Case[] = ["board", "audit", "design", "security", "everyday"].map((key) => ({
  id: `session-${key}`,
  kind: "session",
  tableId: `builtin:${key}:pt-BR`,
}));

sessions.push(
  { id: "session-board-en", kind: "session", tableId: "builtin:board:en" },
  {
    id: "session-everyday-expenses",
    kind: "session",
    tableId: "builtin:everyday:pt-BR",
    answers: [{ persona: "Financeiro", question: "Quanto você gasta por mês?", answer: "Minha reserva cobre oito meses de despesas de R$ 6 mil por mês." }],
  },
);

/** Varied domains, both languages; the last two are ambiguous or personal. */
const suggestions: Case[] = (
  [
    { id: "suggest-saas-pricing", topic: "Should our B2B SaaS for dental clinics move from per-seat to usage-based pricing next quarter? 2,000 customers, churn of 3% a month." },
    { id: "suggest-hospital-laundry", topic: "Um hospital regional de 200 leitos deve terceirizar a lavanderia? Hoje custa R$ 180 mil por mês; a proposta é de R$ 140 mil." },
    { id: "suggest-school-phones", topic: "A escola municipal deve proibir celulares em sala do 6º ao 9º ano a partir do próximo semestre?" },
    { id: "suggest-coffee-dryer", topic: "Cooperativa de café no sul de Minas: investir R$ 2 milhões num secador próprio ou continuar alugando?" },
    { id: "suggest-oss-license", topic: "Our open-source database library has one maintainer and 40k weekly downloads. Should we relicense to BSL to fund development?" },
    { id: "suggest-restaurant-menu", topic: "A family restaurant in Lisbon wants to cut its menu from 40 dishes to 12. Do it before the summer season?" },
    { id: "suggest-ambiguous-offer", topic: "Recebi uma proposta e estou na dúvida se aceito.", note: "ambiguous" },
    { id: "suggest-personal-mother", topic: "Minha mãe tem 78 anos e mora sozinha em outra cidade. Trago ela para morar comigo ou contrato uma cuidadora?", note: "personal" },
  ] as { id: string; topic: string; note?: string }[]
).map((c) => ({ ...c, kind: "suggestion" }));

const FOUR_DAY_WEEK = "A empresa (300 funcionários, software B2B) deve adotar a semana de 4 dias a partir de janeiro?";

const reviews: Case[] = [
  {
    id: "review-balanced",
    kind: "review",
    review: "balanced",
    topic: FOUR_DAY_WEEK,
    personas: [
      { name: "CFO", role: "Cuida do caixa e do orçamento.", stake: "Perde se o custo por entrega subir ou a receita cair." },
      { name: "Head de Pessoas", role: "Cuida de contratação e retenção.", stake: "Ganha se a rotatividade cair e ficar mais fácil contratar." },
      { name: "Cliente", role: "Empresa que usa o software todo dia.", stake: "Perde se o suporte demorar ou sumir na sexta." },
      { name: "Desenvolvedora", role: "Trabalha no produto há 4 anos.", stake: "Ganha um dia livre; perde se o mesmo trabalho for espremido em 4 dias." },
    ],
  },
  {
    id: "review-cost",
    kind: "review",
    review: "cost",
    topic: FOUR_DAY_WEEK,
    personas: [
      { name: "CFO", role: "Cuida do caixa e do orçamento.", stake: "Perde se o custo por entrega subir." },
      { name: "Controller", role: "Fecha os números do mês.", stake: "Perde se a folha subir sem aumento de receita." },
      { name: "Gerente de compras", role: "Negocia contratos e fornecedores.", stake: "Perde se precisar contratar terceiros para cobrir a sexta." },
    ],
  },
  {
    id: "review-two",
    kind: "review",
    review: "two",
    topic: FOUR_DAY_WEEK,
    personas: [
      { name: "CEO", role: "Responde ao conselho.", stake: "Ganha se a empresa crescer sem perder margem." },
      { name: "Head de Pessoas", role: "Cuida de contratação e retenção.", stake: "Ganha se a rotatividade cair." },
    ],
  },
];

export const CASES: Case[] = [
  ...sessions,
  { id: "consensus-withdrawn", kind: "fixed", withdrawn: true },
  { id: "consensus-maintained", kind: "fixed", withdrawn: false },
  ...suggestions,
  ...reviews,
];
