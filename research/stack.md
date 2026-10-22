# Pesquisa: o pi-ai e o resto da stack cabem em 4 h/semana? (issue #5)

Data da coleta: 2026-10-22. Fontes primárias: registry do npm (`registry.npmjs.org`, `api.npmjs.org`), API do GitHub (`gh api`), README/CHANGELOG do repositório, tarball publicado do pacote e docs oficiais. Itens marcados **[não verificado]** não foram confirmados numa fonte primária.

## TL;DR

- **O pi-ai é viável**, mas o nome do pacote mudou. `@mariozechner/pi-ai` está **deprecated** (último release 0.73.1, de 2026-05-07, com a mensagem *"please use @earendil-works/pi-ai instead going forward"*). O pacote certo hoje é **`@earendil-works/pi-ai`** (1.4.0, de 2026-10-21, MIT). O repositório `badlogic/pi-mono` agora redireciona para `earendil-works/pi`.
- Ele cobre todos os provedores exigidos e tem streaming, uso de tokens e custo por chamada, além de tool calling. **Não tem modo servidor/proxy**: é uma biblioteca in-process, o que combina com a restrição de "sem gateway".
- O maior risco é o **churn da API**: 29 releases com "Breaking Changes" em cerca de 14 meses, sendo 4 nas 3 semanas depois do 1.0. Isso se controla fixando a versão exata e isolando o pi-ai num único módulo `llm.ts`.
- Combinação recomendada (A): **Node 22 + Hono + SPA React/Vite + SSE + Postgres + Drizzle + Better Auth (+ plugin SSO depois) + execução de debates in-process persistida no Postgres (pg-boss quando precisar)**. Isso dá 2 containers no `docker compose`.
- Manutenção estimada em regime: **cerca de 1,5–2 h/semana**, então cabe em 4 h/semana com folga para bugs e suporte. Os picos previsíveis vêm de refactors grandes do pi-ai (4–8 h) e de correções de segurança do Better Auth (frequentes).

---

## 1. pi-ai

### 1.1 Identidade, licença e maturidade

| Item | Dado | Fonte |
|---|---|---|
| Pacote atual | `@earendil-works/pi-ai`, latest **1.4.0** (2026-10-21); tag `legacy-node20` = 0.74.2 | https://registry.npmjs.org/@earendil-works/pi-ai |
| Pacote antigo | `@mariozechner/pi-ai`, 0.73.1, *deprecated* → apontando para o novo scope | https://registry.npmjs.org/@mariozechner/pi-ai |
| Licença | MIT (npm e repo) | https://github.com/earendil-works/pi/blob/main/LICENSE |
| Repo | `earendil-works/pi` (monorepo, `packages/ai`). Org "Earendil" | https://github.com/earendil-works/pi |
| Primeiro release | 2025-08-30 (no scope antigo). 1.0.0 em 2026-10-01 | npm `time` |
| Adoção | ~4,65 M downloads/semana (12–18 out 2026). Repo com ~117 k stars e ~15 k forks | https://api.npmjs.org/downloads/point/last-week/@earendil-works/pi-ai, `gh api repos/earendil-works/pi` |
| Node | `engines.node >= 22.19.0` (subiu em 0.75.0) | package.json 1.4.0, CHANGELOG 0.75.0 |
| Dependências | SDKs oficiais `openai`, `@anthropic-ai/sdk`, `@google/genai`, `@aws-sdk/client-bedrock-runtime`, mais `typebox` e `partial-json`. Tarball descompactado ≈ 6,5 MB | package.json 1.4.0 |

### 1.2 Cadência e histórico de breaking changes

- **Cadência muito alta.** O scope antigo teve 308 versões entre ago/2025 e mai/2026. O novo scope tem 61 versões desde 2026-05-07. Só em outubro/2026 saíram 1.0.0 → 1.4.0 com 9 releases. Nos últimos 30 dias o repo teve ≥100 commits (`gh api …/commits?since=2026-09-22`).
- **Breaking changes:** o `packages/ai/CHANGELOG.md` tem 217 entradas de versão, e **29 delas trazem a seção "### Breaking Changes"** (https://github.com/earendil-works/pi/blob/main/packages/ai/CHANGELOG.md). Exemplos relevantes:
  - **0.80.0 (2026-06-23)**: reescrita da API pública. A API global `stream/complete/getModel` passou para `@earendil-works/pi-ai/compat` (temporário) e entrou a nova `createModels()` + provider factories. Foi o maior refactor.
  - 0.80.8: auth reescrita (`Models.checkAuth/getAuth`). 0.84.0: contrato de refresh de modelos dinâmicos. 0.86.0: providers custom recebem `TranscriptContext`. 0.99.0: modelos de imagem unificados.
  - **Mesmo depois do 1.0 o semver não é seguido à risca.** 1.0.3 (um patch!) renomeou o provider `azure-openai-responses` → `azure`. Também houve breaking em 1.1.0 (tipo do stream function), 1.3.0 (remoção de frames) e 1.4.0 (`telemetryContext` → `telemetry`, User-Agent).
  - A maioria das quebras recentes atinge **providers customizados, auth/OAuth, imagens e telemetria**. O caminho básico (`models.stream/complete`, `createProvider` com `openAICompletionsApi`) mudou de verdade só no 0.80.0.
- O pacote vizinho `@earendil-works/pi-durable` se declara *"Experimental. The API changes without notice between releases."* Não usar.

### 1.3 Mantenedores e bus factor

- Mantenedores no npm: `badlogic` (Mario Zechner), `mitsuhiko` (Armin Ronacher) e `rwachtler`.
- Commits (stats/contributors): badlogic 3687, mitsuhiko 908, davidbrai 332, christianklotz 196, cristinaponcela 193, vegarsti 164… O peso está concentrado em 1–2 pessoas, mas agora há uma organização por trás (Earendil) e vários contribuidores recorrentes. **Bus factor ≈ 2–3**, bem melhor que o do projeto pessoal de antes.
- Política de contribuição restritiva. Issues e PRs de contribuidores novos são **fechadas automaticamente**, e issues abertas de sexta a domingo não têm revisão garantida (https://github.com/earendil-works/pi/blob/main/CONTRIBUTING.md). Na prática, conseguir uma correção upstream rápida como outsider é difícil. Planeje *patch-package* ou um provider próprio via `createProvider`.
- Advisories de segurança publicados: 4, todos de 2026-06-08 e todos sobre o coding-agent/CLI, nenhum sobre `packages/ai` (`gh api repos/earendil-works/pi/security-advisories`).

### 1.4 Provedores (requisitos do Polifonia)

| Requisito | Suporte | Evidência |
|---|---|---|
| OpenRouter | ✅ built-in (`OPENROUTER_API_KEY`). Custo **reportado pelo provedor** quando disponível (`usage.cost.totalFromProvider`), catálogo personalizado por chave via `/models/user` | README "Quick Start"; `src/providers/openrouter.ts` |
| AWS Bedrock | ✅ built-in (Converse Stream). Credenciais AWS ambiente/perfil/bearer/ECS/web identity. Catálogo com Claude, Nova, Llama, Mistral, Qwen, DeepSeek, gpt-oss. **Só Node** (não roda no browser) | README "Environment Variables", "Browser Usage"; `dist/providers/data/amazon-bedrock.json` no tarball 1.4.0 |
| Azure OpenAI | ✅ provider `azure` (Responses + Chat Completions), `AZURE_OPENAI_API_KEY` + `AZURE_OPENAI_BASE_URL`/`RESOURCE_NAME`, mapa de deployments | README "Environment Variables"; CHANGELOG 1.0.3 |
| Google Vertex | ✅ `google-vertex`: **somente Gemini** no catálogo built-in. ADC/service account/API key. Claude via Vertex: **[não verificado]**, provavelmente exige provider custom | README; `dist/providers/data/google-vertex.json` |
| Ollama / vLLM / LM Studio / llama.cpp | ✅ via `createProvider` + `openAICompletionsApi()`. Flags `compat` (`supportsDeveloperRole`, `supportsReasoningEffort`, `supportsUsageInStreaming`…) para servidores que fogem do padrão. `fetchModels` para catálogo dinâmico | README "Custom Providers", "OpenAI Compatibility Settings" |
| Endpoint OpenAI-compatível arbitrário | ✅ igual ao anterior. Também há `anthropicMessagesApi()` para endpoints compatíveis com Anthropic e `headers` por modelo | README "Custom Providers" |
| Outros | OpenAI, Anthropic, Google AI Studio, Mistral, Groq, Cerebras, xAI, DeepSeek, Together, Fireworks, HF, Cloudflare, Vercel AI Gateway etc. | README "Supported Providers" |

### 1.5 Recursos

- **Streaming**: `models.stream()` retorna um async iterable com eventos tipados (`text_delta`, `thinking_delta`, `toolcall_delta`, `done`, `error`…) e `.result()` com a mensagem final. Erros depois do stream retornado **não lançam exceção**: viram evento `error` e `stopReason: "error"|"aborted"`. Cancelamento por `AbortSignal`. Fonte: README "Quick Start", "Error Handling", "Aborting Requests". Isso mapeia direto para SSE.
- **Tokens e custo por chamada**: `message.usage` traz `input`, `output`, `cacheRead`, `cacheWrite`, `totalTokens` e `cost.{input,output,…,total}` em USD. O custo vem do provedor (OpenRouter) ou é estimado pelo catálogo. Também há métricas `pi.ai.tokens`/`pi.ai.cost` via telemetria. **Não há tokenizer pré-chamada** (nenhum `countTokens` no README): a contagem só vem depois, da resposta. Para modelos locais ou de nuvem do cliente fora do catálogo, o custo é o que você declarar em `model.cost` (0 para local), e o uso depende do servidor suportar `stream_options.include_usage`.
- **Tool calling**: ferramentas com schema TypeBox, streaming de argumentos parciais, `validateToolCall`, constrained sampling. O catálogo de chat só inclui modelos com tool calling. Fonte: README "Tools".
- **Outros úteis para o Polifonia**: o contexto é serializável e permite hand-off entre modelos no meio da sessão (README "Cross-Provider Handoffs", "Context Serialization"), e `fauxProvider()` serve para testes sem rede (README "Faux Provider for Tests"). Isso ajuda muito num painel multi-modelo.

### 1.6 Modo servidor/proxy?

**Não.** O `pi-ai` é só biblioteca. O README diz que, no browser, você deve *"use a backend proxy that keeps your API keys secure"* (README "Browser Usage"). O que existe é `streamProxy` em `@earendil-works/pi-agent-core`: um **cliente** que manda o stream do browser para um backend seu (`proxyUrl`, `authToken`). O lado servidor é responsabilidade sua (https://github.com/earendil-works/pi/blob/main/packages/agent/README.md#proxy-usage). Existe um label `pkg:proxy` no repo, resto de um pacote de proxy antigo **[não verificado]**. Conclusão: dá para chamar o pi-ai direto do backend Node, sem gateway separado, que é exatamente a restrição do projeto.

### 1.7 Veredito pi-ai

Viável e o melhor encaixe para "TS + sem gateway + qualquer vendor". Mitigações obrigatórias:
1. Fixar a **versão exata** (`"@earendil-works/pi-ai": "1.4.0"`, sem `^`). Atualizar 1×/mês lendo o CHANGELOG.
2. Usar só a superfície estável: `createModels`, `models.stream/complete`, `createProvider` + `openAICompletionsApi`/`anthropicMessagesApi`, factories built-in. Não usar `/compat` (vai ser removido), `pi-durable` nem `pi-agent-core`.
3. Isolar tudo num único módulo (`llm.ts`) que expõe `streamTurn(persona, context, signal)` e devolve eventos/uso do domínio. Uma quebra passa a custar edição em 1 arquivo.
4. Usar o `fauxProvider` nos testes, para detectar quebra no upgrade.

---

## 2. Resto da stack

### 2.1 Framework web

| Opção | Versão / cadência | Prós | Contras |
|---|---|---|---|
| **Hono** (+ `@hono/node-server`) | 4.13.13. Última major: **4.0.0 em 2024-02** (sem major há 2,7 anos). ~45 M dl/sem | Pequeno, estável, `streamSSE` nativo (https://hono.dev/docs/helpers/streaming), integração oficial com Better Auth | Não renderiza UI. Precisa de SPA separada (Vite + React) |
| Fastify | 5.12.7. Majors a cada ~2 anos (4.0 em 2022-06, 5.0 em 2024-09) | Maduro, plugins | Mais cerimônia que o Hono para o mesmo resultado |
| SvelteKit (adapter-node) | **3.0.0 em 2026-10-01** (major recém-saída) | Full-stack num só framework | Migração 2→3 agora e ecossistema menor |
| Next.js | 16.4.2. **Uma major por ano, todo outubro** (13 em 2022, 14 em 2023, 15 em 2024, 16 em 2025) | Ecossistema enorme | Churn anual (RSC/caching), centrado na Vercel. O self-host funciona (`output: 'standalone'`), mas é o que mais custa manter **[julgamento]** |

Fonte das datas: `time` no registry npm de cada pacote. Para a UI, **Vite** tem uma major por ano (7.0 em 2025-06, 8.0 em 2026-03) e **React Router** 8.0 saiu em 2026-06. Para uma SPA simples, React + Vite sem roteador de framework basta.

### 2.2 Banco + ORM/migrations

- **Postgres** (imagem oficial no compose): sem serviço gerenciado, e também serve de fila e de pub/sub (LISTEN/NOTIFY) se for preciso.
- **Drizzle ORM** 0.45.4 (Apache-2.0, ~18 M dl/sem) + `drizzle-kit` para migrations SQL versionadas. Atenção: o **1.0 está em RC** (dist-tag `rc` = `1.0.0-rc.5`), então há uma migração 0.x→1.0 pela frente **[custo único estimado 2–6 h, não verificado]**. Se o 1.0 sair GA antes do início, comece nele.
- **Kysely** 0.29.7 (MIT): query builder tipado e estável. Também tem adapter no Better Auth. É a alternativa conservadora se o churn do Drizzle incomodar.
- **Prisma**: hoje a tag `latest` aponta para um **RC** (`8.0.0-rc.25`). Tem engine/CLI mais pesados. Não recomendo para quem é mantenedor solo.

### 2.3 Streaming ao vivo para o browser

- **SSE** (recomendado): o fluxo é unidirecional (servidor → chat). As ações do usuário (criar painel, parar) vão por `POST`. Funciona com HTTP comum, proxies e `EventSource` nativo, e o browser reconecta sozinho com `Last-Event-ID`. No Hono é `streamSSE` + `stream.writeSSE({ id, event, data })`, verificando `stream.aborted` (https://hono.dev/docs/helpers/streaming).
- Desenho que evita dor: cada evento do debate (delta agregado ou mensagem completa) é gravado no Postgres com `seq`. O endpoint SSE só faz "tail" desde `Last-Event-ID`. Assim o debate **não depende da aba aberta**, e reconectar não perde nada. Com uma instância só, um `EventEmitter` em memória acorda o tail. Com várias, troque por `LISTEN/NOTIFY` do Postgres.
- Atenção: em reverse proxy (nginx), desligue o buffering (`X-Accel-Buffering: no`).
- **WebSocket** só vale se surgir colaboração bidirecional em tempo real. Hoje é YAGNI.

### 2.4 Auth com caminho para SSO

- **Better Auth** 1.7.12 (MIT, ~7,8 M dl/sem): e-mail/senha, magic link, OAuth social (Google/Microsoft). O plugin **`@better-auth/sso`** suporta **OIDC, OAuth2 e SAML 2.0**, inclusive SAML iniciado pelo IdP, vínculo com organização e verificação de domínio, e cria a tabela `ssoProvider` via `npx auth migrate|generate` (https://www.better-auth.com/docs/plugins/sso). Sem SCIM nessa página (há um plugin `@better-auth/scim` à parte).
  - **Governança**: o Better Auth assumiu o Auth.js em 2025-09-22 (https://www.better-auth.com/blog/authjs-joins-better-auth) e anunciou **entrada na Vercel em 2026-07-07**, com intenção declarada (não contratual) de seguir *"open source, framework and platform agnostic"* (https://better-auth.com/blog/better-auth-joins-vercel). A licença MIT protege o self-host.
  - **Segurança: o ponto caro.** Foram **31 advisories publicados nos últimos 12 meses (3 critical, 19 high, 6 medium, 3 low)**, vários no plugin SSO e no SCIM (`gh api repos/better-auth/better-auth/security-advisories`; lista em https://github.com/better-auth/better-auth/security/advisories). Isso exige atualizar patches em dias, não meses. Ative só os plugins que usar.
- **Auth.js / next-auth**: em modo manutenção (só segurança/urgente) sob o Better Auth. Não usar em projeto novo.
- **Lucia**: *deprecated* no npm (3.2.2, 2024-10).
- **Alternativas para SSO enterprise**: `openid-client` 6.8.8 (panva, MIT, só OIDC, superfície pequena) ou BoxyHQ SAML Jackson (`@boxyhq/saml-jackson` 26.2.0, último release 2026-03-20, serviço extra). Delegar a um IdP self-hosted (Keycloak/Authentik/Zitadel) acrescenta um container pesado para manter. Para 4 h/semana, **não**.
- Recomendação: Better Auth agora (magic link + Google/Microsoft = zero fricção) e `@better-auth/sso` quando o primeiro cliente enterprise pedir.

### 2.5 Jobs em background

- Precisa? Um debate de N personas × R rodadas pode levar minutos e **não pode morrer quando a aba fecha**. Então ele roda desacoplado da request (o `POST` dispara e o SSE só lê).
- **Versão preguiçosa (MVP):** runner in-process (`void runDebate(id)`) com estado persistido por turno no Postgres. No boot, debates em `running` viram `interrupted` (ou retomam do último turno). Zero dependências.
- **Quando precisar** de retry, limite de concorrência por tenant ou agendamento: **pg-boss** 12.38.0 (MIT, só Postgres, sem Redis). Majors ~1×/ano (11.0 em 2025-09, 12.0 em 2025-11). Alternativa: graphile-worker 0.18.0. **BullMQ** exige Redis, um container a mais. Evitar.

---

## 3. Combinações candidatas e custo de manutenção

### Combinação A (recomendada): "Hono + SPA"

`docker compose`: **app** (Node 22 LTS; Hono servindo a API + SSE + o build estático React/Vite) + **postgres**. Ollama/vLLM como `profile` opcional.

| Peça | O que dá trabalho | Estimativa (h/mês, regime) |
|---|---|---|
| pi-ai (versão fixa, isolado em `llm.ts`) | ~2 releases com breaking/mês no histórico. Ler o changelog, ajustar o módulo, rodar testes com `fauxProvider`. Picos de 4–8 h em refactors tipo 0.80 (~1–2×/ano) | **2–3** |
| Better Auth (+SSO depois) | Patches de segurança frequentes (~2,5 advisories/mês). Renovate/Dependabot + testes de login. Minors ~a cada 2–4 meses | **1,5–2** |
| Hono + @hono/node-server | Sem major desde 2024 | 0,25 |
| React + Vite | Major do Vite ~1×/ano | 0,5 |
| Drizzle + drizzle-kit | Bumps e migração única 0.x→1.0 (2–6 h, uma vez) | 0,5 |
| Postgres (imagem) | Minors automáticos. Major a cada ~2 anos (dump/restore) | 0,25 |
| Jobs (in-process; pg-boss depois) | ~0 no MVP. pg-boss: major ~anual | 0–0,25 |
| Node / imagem base / CI / Dependabot | Node LTS anual, bumps de imagem | 0,5 |
| **Total** | | **≈ 5,5–7,5 h/mês ≈ 1,3–1,8 h/semana** |

Cabe em 4 h/semana e sobram ~2 h/semana para bugs e suporte. Fora da conta: o **onboarding de SSO por cliente enterprise** (configurar IdP, metadados SAML) é operação, estimado em 2–4 h por cliente **[não verificado, julgamento]**.

### Combinação B: "SvelteKit full-stack"

O mesmo, trocando Hono + React/Vite por **SvelteKit 3 (adapter-node)** com SSE em endpoints `+server.ts`. Vantagem: um framework só para UI e API, com menos código de cola. Desvantagem: a major 3.0 saiu em 2026-10-01 (ecossistema ainda migrando) e o pool de componentes e devs é menor. Custo de regime parecido (≈ 1,5–2 h/semana), com risco maior no primeiro ano por causa da major recente.

### Descartado

Next.js (major anual + churn de RSC/caching), Prisma (`latest` = RC), Lucia (deprecated), Auth.js (manutenção), BullMQ/Redis e IdP self-hosted (um serviço a mais cada) e qualquer gateway de modelos (contraria a restrição; o pi-ai já cobre).

## 4. Riscos em aberto

1. **Churn do pi-ai pós-1.0**: o semver não é seguido (breaking num patch 1.0.3). Mitigação: versão exata + módulo único + testes com faux. Gatilho de reavaliação: se em 3 meses os upgrades passarem de 4 h/mês.
2. **Ritmo de vulnerabilidades do Better Auth**, concentradas em SSO/SCIM: auto-merge de patches com testes de login no CI.
3. **Claude via Vertex** não está no catálogo built-in **[não verificado]**. Se um cliente exigir, escrever um provider custom (custo único).
4. **Contribuição upstream ao pi difícil** (auto-close para quem é novo): contar com `createProvider`/patch local em vez de PR.
