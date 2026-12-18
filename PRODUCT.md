# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Em ordem de prioridade (confirmado em 15/11/2026, segue `docs/decisao.md` §2):

1. O próprio autor.
2. Quem já roda IA auto-hospedada: o público de Ollama, OpenRouter e Open WebUI.
3. Equipes técnicas e de segurança que não querem mandar Temas para um SaaS.

Quem instala e quem usa podem ser pessoas diferentes. Alguém técnico sobe o container uma vez. Quem abre o navegador pode não ser técnico e nunca precisa saber o que é harness, terminal ou chave de API.

O uso principal hoje é uma **decisão pontual**. A pessoa tem uma decisão difícil, leva o Tema, roda uma Sessão de ~2–3 min, lê a Síntese e age. São poucas visitas, e cada uma importa.

## Product Purpose

Uma Mesa de Personas debate o Tema de quem usa e entrega uma Síntese: consensos, divergências, riscos, perguntas em aberto e uma recomendação, cada item ligado a quem disse. Roda onde a pessoa hospedar, com os modelos que ela já usa, sem programar.

O sucesso é a pessoa sair da Sessão com uma decisão mais bem pensada do que teria sozinha ou com uma chamada única a um modelo, e saber de onde veio cada ponto.

## Positioning

- **Contra frameworks** (CrewAI, LangGraph, AutoGen, llm-council): esses exigem programar. A Polifonia é abrir o navegador e usar.
- **Contra SaaS** (Delibora, Verdikt, SynthBoard): neles os dados saem e o modelo é do fornecedor. A Polifonia é só auto-hospedada, via `docker compose`.
- **Diferenciais:**
  1. um modelo por Persona, inclusive modelo local;
  2. Personas com Interesse explícito (o que ganham ou perdem), mais um Moderador que resume e provoca os choques.

## Operating Context

- **Uma Sessão:** Tema → Mesa (sugerida pelo Tema, salva ou pronta) → Rodadas ao vivo num chat em grupo → Síntese na mesma página, exportável.
- **Primeiro uso:** criar o admin com o código de instalação → conectar um provedor → as Mesas prontas com Temas de exemplo, onde um clique já leva a "Começar Sessão".
- **Custo:** cada Sessão custa dinheiro real da chave da pessoa (~US$ 0,35 com os padrões). O custo aparece ao vivo, e cada Mesa tem um Limite de gasto.
- **Idioma:** a interface é pt-BR e en, com todos os textos em `src/web/translations.ts`. A Sessão responde na língua do Tema.

## Capabilities and Constraints

- Os termos de domínio seguem o `GLOSSARY.md`: Persona, Interesse, Mesa, Mesa pronta, Leitura da Mesa, Tema, Sessão, Rodada, Abertura, Moderador, Síntese, Limite de gasto. Não usar sinônimos como agente, painel ou prompt.
- A Mesa tem de 2 a 6 Personas. Mesas prontas não se editam: a pessoa duplica.
- **Contas:** locais (e-mail e senha), só por convite, sem SSO. O admin cuida de provedores, modelos, contas e gasto.
- **Provedores:** OpenRouter, Anthropic, OpenAI, Google, qualquer endpoint compatível com OpenAI, e Bedrock, Azure e Vertex por variáveis de ambiente.
- **Stack:** TypeScript ponta a ponta num container só. React, Tailwind, shadcn/Radix na interface.
- **Limites declarados:** a Síntese é opinião de modelos, não fonte de verdade.
- **Fora da v1:** auditoria, vários humanos ao vivo e SSO.

### Em aberto

- **Uso recorrente e comparação de Sessões.** A ideia é a pessoa voltar várias vezes, refinar Personas e Mesas e comparar Sessões entre si. Ainda não foi validada. Quando for, vira issue ou spec, via `/to-tickets`. Até lá, o design otimiza para a decisão pontual.
- **Servidor MCP.** Expor a Polifonia como servidor MCP, para que um harness (Claude Code, Codex etc.) chame uma Mesa e receba a Síntese de dentro do fluxo de trabalho do agente. Ainda não validada. Também vira spec via `/to-tickets`.

## Brand Commitments

- O nome é **Polifonia**, e em inglês "AI persona table".
- A interface bonita e agradável é parte central do produto (`docs/conceito/handoff-2026-10-21.md`, decisão 3).
- A direção visual registrada em `docs/v1.md` §10 (variante D, "Ágora") é a vigente. O que ela define:
  - a interface é neutra, e a cor vem só das Personas e do gradiente formado por elas;
  - cada Persona tem uma cor e uma forma.

## Evidence on Hand

- `docs/examples/session.png`: captura de uma Sessão real.
- `docs/examples/synthesis.md`: uma Síntese exportada de verdade.
- `docs/conceito/mesa-de-agentes.html`: o protótipo de conceito.
- Consulte os protótipos de [fluxo das telas](https://github.com/mswell/polifonia/blob/dc571066d0f4aabbc88b4323bd9b8d513f7abe9b/prototypes/telas-fluxo/index.html) e [direção visual](https://github.com/mswell/polifonia/blob/0b05c7c730bd651a1d03153a11d66d2969fe24f9/prototypes/direcao-visual/index.html).
- Não existem depoimentos, clientes, números de uso nem benchmarks públicos. Não inventar.

## Product Principles

1. **Zero atrito para quem só usa.** Nada de jargão técnico na frente de quem não é técnico. O avançado fica escondido, mas disponível.
2. **As Personas são o centro.** Cor, forma e voz pertencem a elas. O resto da interface recua.
3. **Toda conclusão tem dono.** Cada item da Síntese leva a quem disse e em que Rodada.
4. **Custo sempre à vista.** A pessoa paga cada chamada, então o gasto é visível e limitado, nunca uma surpresa.
5. **Do lado de quem usa.** A interface é auto-hospedada e independente de modelo, e nunca empurra um fornecedor.

## Accessibility & Inclusion

- WCAG 2.2 AA: contraste, operação completa por teclado, foco visível e semântica para leitores de tela.
- A Persona se distingue pela forma além da cor (▲ ● ◆ ■…), para quem não distingue cores.
- pt-BR e en com paridade. Nenhum texto fica fora do arquivo de traduções.
