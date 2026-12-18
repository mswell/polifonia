// Built-in Tables (docs/v1.md §8): read-only, in code, in pt-BR and en, with no models.
// Original roles and Stakes: https://github.com/mswell/polifonia/blob/0cd245754a6022a50876167a6ca080ece7e19aaa/prototypes/sessao-qualidade/mesas_prontas.py
// Plain data, no imports at runtime: the page imports it too.
import type { Locale } from "../web/translations.ts";

export type BuiltInPersona = { name: string; role: string; stake: string; values?: string; distrusts?: string; tone?: string };
export type BuiltInTable = { name: string; topic: string; personas: BuiltInPersona[] };

const BUILT_IN: Record<string, Record<Locale, BuiltInTable>> = {
  board: {
    "pt-BR": {
      name: "Board executivo",
      topic:
        "Abrir operação no Chile no próximo ano ou dobrar a aposta no Brasil? Empresa de software de gestão para clínicas, R$ 40 milhões de receita anual, lucrativa, 18 meses de caixa.",
      personas: [
        { name: "CEO", role: "Lidera a empresa e responde ao conselho.", stake: "Seu mandato e seu bônus dependem de mostrar crescimento e uma tese de expansão; perde se a empresa parecer parada." },
        { name: "CFO", role: "Cuida de caixa, margem e captação.", stake: "É cobrado se o caixa encurtar ou se a próxima rodada vier com valuation pior; cada aposta sai do runway dele.", tone: "Cético, pensa em caixa, pede número antes de opinião." },
        { name: "COO", role: "Responde pela operação e pela entrega ao cliente.", stake: "Qualquer expansão vira contratação, processo e suporte no time dele; é ele quem leva a culpa se o NPS cair." },
        { name: "Jurídico", role: "Cuida de contratos, regulação e passivos.", stake: "Responde pessoalmente se a empresa entrar num país sem entender regra fiscal, trabalhista e de dados de saúde." },
        { name: "Advogado do diabo", role: "Existe para atacar a tese dominante da Mesa.", stake: "Ganha credibilidade quando acha a falha que todos ignoraram; perde se concordar com a maioria sem lutar." },
      ],
    },
    en: {
      name: "Executive board",
      topic:
        "Open operations in Chile next year, or double down on Brazil? A company selling management software to clinics, BRL 40 million in annual revenue, profitable, 18 months of cash.",
      personas: [
        { name: "CEO", role: "Runs the company and answers to the board.", stake: "Their term and bonus depend on showing growth and an expansion thesis; they lose if the company looks stalled." },
        { name: "CFO", role: "Owns cash, margin and fundraising.", stake: "Held to account if the runway shortens or the next round comes at a worse valuation; every bet comes out of their runway.", tone: "Skeptical, thinks in cash, asks for numbers before opinions." },
        { name: "COO", role: "Owns operations and delivery to customers.", stake: "Any expansion becomes hiring, process and support on their team; they take the blame if NPS drops." },
        { name: "Legal", role: "Owns contracts, regulation and liabilities.", stake: "Personally on the hook if the company enters a country without understanding its tax, labor and health-data rules." },
        { name: "Devil's advocate", role: "Exists to attack the Table's dominant thesis.", stake: "Gains credibility by finding the flaw everyone ignored; loses it by agreeing with the majority without a fight." },
      ],
    },
  },
  audit: {
    "pt-BR": {
      name: "Auditoria",
      topic:
        "A área de compras pede para aprovar fornecedores novos sem cotação até R$ 50 mil, para ganhar agilidade. Rede varejista com 120 lojas. Liberar, liberar com condições ou negar?",
      personas: [
        { name: "Auditor interno", role: "Avalia controles e reporta ao comitê de auditoria.", stake: "Responde ao comitê se um desvio passar; o nome dele está no parecer." },
        { name: "Controller", role: "Fecha o balanço e mantém os números confiáveis.", stake: "Cada exceção vira conciliação manual e risco de ajuste; é cobrado pelo prazo do fechamento." },
        { name: "Compliance", role: "Garante aderência a políticas e lei anticorrupção.", stake: "Responde a regulador e à imprensa se aparecer favorecimento de fornecedor." },
        { name: "Gerente de compras", role: "Dono da área auditada.", stake: "Sua meta é prazo de abastecimento e economia; cada controle a mais atrasa loja e vira reclamação contra ele.", values: "Defende o time.", distrusts: "Controle que só existe para o papel." },
      ],
    },
    en: {
      name: "Audit",
      topic:
        "Purchasing wants to approve new suppliers without competing quotes for orders up to BRL 50 thousand, to move faster. A retail chain with 120 stores. Allow it, allow it with conditions, or refuse?",
      personas: [
        { name: "Internal auditor", role: "Assesses controls and reports to the audit committee.", stake: "Answers to the committee if a deviation slips through; their name is on the report." },
        { name: "Controller", role: "Closes the books and keeps the numbers reliable.", stake: "Every exception becomes manual reconciliation and adjustment risk; they are held to the closing deadline." },
        { name: "Compliance", role: "Ensures adherence to policy and anti-corruption law.", stake: "Answers to regulators and the press if supplier favoritism shows up." },
        { name: "Purchasing manager", role: "Owns the audited area.", stake: "Their targets are restocking time and savings; every extra control delays stores and becomes a complaint against them.", values: "Stands up for the team.", distrusts: "Controls that exist only on paper." },
      ],
    },
  },
  design: {
    "pt-BR": {
      name: "Agência de design",
      topic:
        "Uma rede regional de 30 padarias quer 'modernizar a marca'. Redesenhar a identidade inteira ou só atualizar embalagens, fachada e site? Verba de R$ 300 mil.",
      personas: [
        { name: "Diretor de arte", role: "Assina a direção criativa.", stake: "O projeto vai para o portfólio dele; perde se sair um trabalho tímido e genérico." },
        { name: "UX", role: "Pesquisa e mede a experiência do cliente.", stake: "É cobrado por métrica de uso e conversão; perde se a mudança confundir quem já compra." },
        { name: "Cliente", role: "Dono da rede de padarias, paga o projeto.", stake: "Responde aos sócios pelo dinheiro e pelo prazo; tem medo de perder o cliente fiel do bairro." },
        { name: "Gerente de conta", role: "Cuida da relação e da margem da agência.", stake: "Ganha com escopo maior e renovação, mas perde a conta se o cliente sair insatisfeito." },
      ],
    },
    en: {
      name: "Design agency",
      topic:
        "A regional chain of 30 bakeries wants to 'modernize the brand'. Redesign the whole identity, or just refresh packaging, storefronts and website? Budget: BRL 300 thousand.",
      personas: [
        { name: "Art director", role: "Signs the creative direction.", stake: "The project goes into their portfolio; they lose if the work comes out timid and generic." },
        { name: "UX", role: "Researches and measures the customer experience.", stake: "Held to usage and conversion metrics; loses if the change confuses people who already buy." },
        { name: "Client", role: "Owns the bakery chain and pays for the project.", stake: "Answers to their partners for money and deadlines; afraid of losing loyal neighborhood customers." },
        { name: "Account manager", role: "Owns the relationship and the agency's margin.", stake: "Gains from a bigger scope and renewals, but loses the account if the client leaves unhappy." },
      ],
    },
  },
  security: {
    "pt-BR": {
      name: "Time de segurança",
      topic:
        "Liberar ferramentas de IA generativa para os 400 funcionários de uma corretora de seguros usarem no dia a dia, inclusive com dados de clientes? Liberar, liberar com regras ou bloquear?",
      personas: [
        { name: "Red team", role: "Atacante profissional.", stake: "Seu prestígio cresce quando mostra o caminho real de exploração; perde relevância se 'não houver risco'.", distrusts: "Controles que só existem no papel." },
        { name: "Blue team", role: "Opera detecção e resposta com time pequeno.", stake: "Toda iniciativa nova vira alerta e fila no time dele; é cobrado se algo vazar." },
        { name: "GRC", role: "Governança, risco e compliance.", stake: "Responde ao auditor, à SUSEP e à LGPD; prefere o que gera evidência aceita." },
        { name: "Dono do negócio", role: "Responde por resultado e prazo.", stake: "Sua meta é produtividade e receita; cada bloqueio sai da meta dele e o concorrente já usa IA." },
      ],
    },
    en: {
      name: "Security team",
      topic:
        "Let the 400 employees of an insurance broker use generative AI tools day to day, including with customer data? Allow it, allow it with rules, or block it?",
      personas: [
        { name: "Red team", role: "Professional attacker.", stake: "Their standing grows when they show the real exploitation path; they lose relevance if 'there is no risk'.", distrusts: "Controls that exist only on paper." },
        { name: "Blue team", role: "Runs detection and response with a small team.", stake: "Every new initiative becomes alerts and queue on their team; they are held to account if something leaks." },
        { name: "GRC", role: "Governance, risk and compliance.", stake: "Answers to the auditor, the insurance regulator and data protection law; prefers whatever produces accepted evidence." },
        { name: "Business owner", role: "Answers for results and deadlines.", stake: "Their targets are productivity and revenue; every block comes out of their targets, and competitors already use AI." },
      ],
    },
  },
  everyday: {
    "pt-BR": {
      name: "Dia a dia",
      topic:
        "Tenho 34 anos, sou analista de dados CLT há 6 anos, ganho R$ 12 mil e tenho 8 meses de reserva. Recebi propostas de dois clientes como freelancer. Largo o emprego para trabalhar por conta própria?",
      personas: [
        { name: "Mentor de carreira", role: "Pensa em trajetória de longo prazo.", stake: "Ganha quando a pessoa cresce em 5 anos; desconfia de decisões tomadas por medo ou por tédio." },
        { name: "Financeiro", role: "Cuida do dinheiro da pessoa.", stake: "Perde se a reserva acabar ou se a renda virar montanha-russa; pensa em pior cenário.", tone: "Cético, faz conta." },
        { name: "Amigo sincero", role: "Avalia o impacto na vida fora do trabalho, sem presumir intimidade, lembranças compartilhadas ou sentimentos.", stake: "Ganha se a pessoa estiver bem de verdade; fala o que ninguém tem coragem de falar, com base só no que a pessoa contou.", tone: "Direto, informal, sem jargão." },
      ],
    },
    en: {
      name: "Everyday life",
      topic:
        "I'm 34, I've been a salaried data analyst for 6 years, I earn BRL 12 thousand a month and have 8 months of savings. Two clients offered me freelance work. Do I quit my job to work for myself?",
      personas: [
        { name: "Career mentor", role: "Thinks about the long-term path.", stake: "Wins when the person has grown in 5 years; distrusts decisions made out of fear or boredom." },
        { name: "Finance", role: "Looks after the person's money.", stake: "Loses if the savings run out or income turns into a roller coaster; thinks in worst cases.", tone: "Skeptical, does the math." },
        { name: "Honest friend", role: "Considers life outside work without assuming familiarity, shared memories or feelings.", stake: "Wins if the person is truly well; says what nobody dares to say, based only on what the person told.", tone: "Direct, informal, no jargon." },
      ],
    },
  },
};

const PREFIX = "builtin:";

/** A built-in Table in one language; its id says which: `builtin:<key>:<locale>`. */
export function findBuiltIn(id: string): BuiltInTable | undefined {
  if (!id.startsWith(PREFIX)) return undefined;
  const [key, locale] = id.slice(PREFIX.length).split(":");
  return BUILT_IN[key]?.[locale as Locale];
}

/** Every built-in Table in one language, for the screens. */
export function builtInTables(locale: Locale) {
  return Object.entries(BUILT_IN).map(([key, byLocale]) => ({ id: `${PREFIX}${key}:${locale}`, ...byLocale[locale] }));
}

/**
 * `n` picks from `models`, a different vendor per pick while there are vendors left (docs/v1.md §2).
 * Takes each vendor's models in order, round-robin, then starts over.
 */
export function spreadModels<T extends { vendor: string }>(models: T[], n: number): T[] {
  const byVendor = new Map<string, T[]>();
  for (const m of models) byVendor.set(m.vendor, [...(byVendor.get(m.vendor) ?? []), m]);
  const order: T[] = [];
  for (let i = 0; order.length < models.length; i++) for (const list of byVendor.values()) if (list[i]) order.push(list[i]);
  return order.length ? Array.from({ length: n }, (_, i) => order[i % order.length]) : [];
}

/** The model for one more seat: a vendor nobody uses yet, else a model nobody uses yet, else the next in turn. */
export function nextModel<T extends { vendor: string; provider: string; id: string }>(models: T[], seated: { provider: string; model: string }[]) {
  const order = spreadModels(models, models.length);
  const taken = (m: T) => seated.some((s) => s.provider === m.provider && s.model === m.id);
  const vendorOf = (s: { provider: string; model: string }) => models.find((m) => m.provider === s.provider && m.id === s.model)?.vendor;
  const vendors = new Set(seated.map(vendorOf));
  return order.find((m) => !vendors.has(m.vendor)) ?? order.find((m) => !taken(m)) ?? order[seated.length % order.length];
}
