# Brief: Polifonia

## Brand / Product
- **Name:** Polifonia (em inglês: *AI persona table*)
- **Summary:** Uma Mesa de Personas de IA que debate o Tema de quem usa em Rodadas ao vivo e entrega uma Síntese estruturada — consensos, divergências, riscos, perguntas em aberto e recomendação, cada item ligado a quem disse e em que Rodada.
- **Platform:** `web` (auto-hospedada via `docker compose`, container único)
- **Stack:** TypeScript ponta a ponta, React, Tailwind CSS, shadcn/Radix (`src/web/components/ui`)

## Users
Em ordem de prioridade:
1. O próprio autor.
2. Quem já roda IA auto-hospedada (público de Ollama, OpenRouter e Open WebUI).
3. Equipes técnicas e de segurança que não querem mandar Temas para um SaaS.

**Situação e job-to-be-done:** quem instala (pessoa técnica, sobe o container uma vez) e quem usa (pode não ser técnico e nunca precisa saber o que é harness, terminal ou chave de API) podem ser pessoas diferentes. O uso principal é **decisão pontual**: a pessoa traz uma decisão difícil, roda uma Sessão de ~2–3 minutos, lê a Síntese e age. São poucas visitas e cada uma importa.

## Positioning
- **Contra frameworks** (CrewAI, LangGraph, AutoGen, llm-council): exigem programar; a Polifonia é abrir o navegador e usar.
- **Contra SaaS** (Delibora, Verdikt, SynthBoard): enviam dados para fora e prendem ao modelo do fornecedor; a Polifonia é exclusivamente auto-hospedada via `docker compose`.
- **Diferenciais:**
  1. Um modelo por Persona, incluindo modelos locais.
  2. Personas com **Interesse** explícito (o que ganham ou perdem), somadas a um **Moderador** que resume e provoca os choques.
- **Anti-referências confirmadas:** não parecer framework de desenvolvedor, não parecer painel de controle corporativo carregado, não parecer SaaS que empurra fornecedor.

## Core Offer & Operating Context
- **Fluxo de Sessão:** Tema → Mesa (sugerida pelo Tema, salva ou Mesa pronta; 2 a 6 Personas) → Rodadas ao vivo em chat de grupo → Síntese na mesma página, exportável/imprimível.
- **Primeiro uso:** criar admin com código de instalação → conectar provedor → Mesas prontas com Temas de exemplo (um clique leva a "Começar Sessão").
- **Provedores:** OpenRouter, Anthropic, OpenAI, Google, endpoints compatíveis com OpenAI, além de Bedrock, Azure e Vertex por variáveis de ambiente.
- **Contas:** locais (e-mail e senha), só por convite, sem SSO.
- **Custo:** transparente ao vivo (~US$ 0,35 por Sessão nos padrões) e limitado por **Limite de gasto**.
- **Fora da v1:** auditoria, vários humanos ao vivo e SSO.

## Product Principles
1. **Zero atrito para quem só usa.** Sem jargão técnico na frente de quem não é técnico; o avançado fica disponível sem ocupar o centro.
2. **As Personas são o centro.** Cor, forma e voz pertencem a elas; o resto da interface recua.
3. **Toda conclusão tem dono.** Cada item da Síntese liga à Persona e à Rodada de origem.
4. **Custo sempre à vista.** Gasto visível ao vivo e contido por limite, sem surpresas.
5. **Do lado de quem usa.** Auto-hospedada, independente de modelo, sem empurrar fornecedor.

## Evidence on Hand
- `docs/examples/session.png`: captura de uma Sessão real.
- `docs/examples/synthesis.md`: Síntese real exportada.
- `docs/conceito/mesa-de-agentes.html`: protótipo de conceito original.
- Consulte os protótipos de [fluxo das telas](https://github.com/mswell/polifonia/blob/dc571066d0f4aabbc88b4323bd9b8d513f7abe9b/prototypes/telas-fluxo/index.html) e [direção visual](https://github.com/mswell/polifonia/blob/0b05c7c730bd651a1d03153a11d66d2969fe24f9/prototypes/direcao-visual/index.html).
- `PRODUCT.md`, `DESIGN.md`, `GLOSSARY.md`: especificações canônicas.

### Absences (do not fabricate)
- Não existem depoimentos, logos de clientes, números de uso, métricas de conversão nem benchmarks públicos. Nunca inventar.

## Accessibility & Inclusion
- **Padrão obrigatório:** `WCAG 2.2 AA` (contraste, operação completa por teclado, foco visível, semântica para leitores de tela).
- **Independência de cor:** toda Persona é identificada por forma (`▲ ● ◆ ■ ⬟ ★`) além da cor.
- **Idiomas:** `pt-BR` e `en` com paridade total; todo texto de interface vive em `src/web/translations.ts`.
