# Pesquisa: ADK + gateway LiteLLM cabem em 4 h/semana? (issue #10)

Data: 2026-10-22. Fontes primárias: repositórios no GitHub (releases, CHANGELOG, LICENSE, security advisories via `gh api`), PyPI/npm JSON, docs oficiais (adk.dev, docs.litellm.ai). Itens marcados **[não verificado]** são julgamento ou não foram confirmados na fonte.
Reaproveita a pesquisa anterior (`stack.md`, issue #5) para Postgres + SSE + Better Auth + React/Vite, sem refazer.

## TL;DR

- **Cabe no limite e sem folga.** Estimativa em regime: **≈ 12–18 h/mês ≈ 2,8–4,2 h/semana** (antes ~1,3–1,8). Sobra pouco ou nada para bugs e suporte. Picos previsíveis: upgrades de segurança do LiteLLM (17 advisories em 2026, 4 críticos) e breaking changes do ADK em versões *minor*.
- **ADK Python** (Apache-2.0) é maduro e muito ativo: 2.0 GA em 2026-05-19, release a cada ~1–2 semanas, linha 1.x ainda recebe releases. TypeScript (`@google/adk` 2.3.0, Apache-2.0), Go, Java e Kotlin também existem.
- **LiteLLM**: o núcleo é MIT, e o que precisamos é OSS: virtual keys, budgets por key/team/usuário, rate limits, spend logs, retenção de logs, Prometheus. São **pagos**: audit logs, SSO do admin UI acima de 5 usuários, Organizations/RBAC multi-tenant, budgets por modelo/tag, relatórios de spend, secret managers, rotação de chaves, várias integrações de guardrail.
- **Risco de licença no on-prem:** a imagem Docker oficial e o extra `litellm[proxy]` **embarcam código proprietário** (`enterprise/` e o pacote PyPI `litellm-enterprise`, `LicenseRef-Proprietary`), cuja licença proíbe distribuir. Redistribuir o proxy num produto vendido precisa de revisão jurídica ou de acordo com a BerriAI.
- **Topologia**: `web` (Node/TS) + `engine` (Python/ADK) + `litellm` + `postgres` (um só, dois bancos). Redis só com mais de uma instância do LiteLLM. `ollama` como profile opcional.

---

## 1. Google ADK (Agent Development Kit)

### Maturidade, cadência e breaking changes (Python)

- Repo `google/adk-python`, criado em 2025-04-01, ~22k estrelas, licença **Apache-2.0** (`gh api repos/google/adk-python`). PyPI `google-adk` 2.12.0, `requires_python >=3.11` (https://pypi.org/project/google-adk/).
- **2.0.0 GA em 2026-05-19** (https://github.com/google/adk-python/releases/tag/v2.0.0), depois de alphas e beta desde 2026-03-18. Desde então: 2.1 → 2.12 em ~5 meses, **uma minor a cada ~1–2 semanas** (2.12.0 em 2026-10-13, 2.11.0 em 10-02, 2.10.0 em 09-25…).
- A **linha 1.x ainda é mantida em paralelo**: v1.39.1 saiu em 2026-08-27. Não há data de fim de suporte publicada (https://adk.dev/2.0/, https://adk.dev/release-notes/).
- **Breaking changes saem em minors, não só em majors** (o projeto não segue SemVer estrito). Exemplos no CHANGELOG (https://github.com/google/adk-python/blob/main/CHANGELOG.md):
  - 2.6.0 (2026-07-29): "namespace file artifacts by app"; "require patched async LangGraph runtime".
  - 2.7.0 (2026-08-13): `pyarrow` saiu do extra `gcp`.
  - 2.12.0: "consider new fields under storage services as breaking changes" e remoção de breaking changes "falso-positivos" de 2.9.0/2.11.0, ou seja, o próprio processo ainda está calibrando.
  - Na 1.x houve vários blocos `⚠ BREAKING CHANGES` (ex.: Python mínimo 3.10, credential manager com `tool_context`). Em 1.22 o schema do `DatabaseSessionService` mudou de pickle para JSON e exigiu migração com `adk migrate session` (https://github.com/google/adk-docs/blob/main/docs/sessions/session/migrate.md).
- Breaking changes do 2.0 (https://adk.dev/2.0/): novos campos no schema de `Event` (`node_info`, `output`) quebram validadores rígidos; `BaseAgent` passou a herdar `BaseNode`, e **sobrescrever `_run_async_impl()` agora é ignorado em silêncio**; não se deve anexar eventos direto à sessão; `except` amplo atrapalha retries e pausas.
- O **adaptador LiteLLM** é um ponto de atrito constante: dezenas de correções no CHANGELOG 2.x (parse de tool-call, reasoning/thinking, timeout em ms→s na 2.x, finish reason no stream, schemas de tools). Ou seja, funciona, mas mexe a cada release.
- Telemetria: a CLI `adk` ganhou telemetria com checagem de consentimento (CHANGELOG 2.7/2.8). Em produção usaríamos o `Runner` embutido e não a CLI. **[não verificado]** se algo é emitido fora da CLI; conferir antes do on-prem.

### Outras linguagens

| Linguagem | Repo / pacote | Versão atual | Licença |
|---|---|---|---|
| Python | `google/adk-python`, `google-adk` | 2.12.0 (2026-10-13) | Apache-2.0 |
| TypeScript | `google/adk-js`, npm `@google/adk` | 2.3.0 (2026-10-13). 2.0 GA em 2026-08-21 | Apache-2.0 |
| Go | `google/adk-go` | v2.6.0 / v1.9.0 | Apache-2.0 |
| Java | `google/adk-java` | v1.13.0 (sem 2.0 ainda) | Apache-2.0 |
| Kotlin | listado em https://adk.dev/ | — | **[não verificado]** |

Observação: o **ADK TypeScript existe e já tem graph workflows (2.0)**. Daria para ter **uma linguagem só** (TS) em vez de Python + TS. Ele é mais novo (repo de 2025-08, ~1,4k estrelas contra 22k do Python), e o LiteLLM SDK é Python. Em TS a conexão com o gateway seria pelo endpoint OpenAI-compatível do proxy, o que exige verificar que o ADK-TS tenha um model wrapper OpenAI-compatível **[não verificado]**.

### Como modelar uma Sessão com primitivas do ADK

Duas opções no 2.x:

**(a) Workflow agents clássicos** (`SequentialAgent`, `LoopAgent`, ainda suportados em Python; em TS dão aviso de depreciação no 2.0, segundo https://adk.dev/2.0/):

```
SequentialAgent "sessao"
├── LoopAgent "rodadas" (max_iterations = N máx. de Rodadas)
│   ├── SequentialAgent "rodada"
│   │   ├── LlmAgent persona_1 … persona_k   (output_key → state)
│   │   └── LlmAgent moderador  (tool exit_loop → tool_context.actions.escalate = True)
└── LlmAgent sintese  (output_schema = Síntese: consenso, divergências, riscos, recomendação)
```

O `LoopAgent` encerra por `max_iterations` ou por `escalate` (https://adk.dev/agents/workflow-agents/loop-agents/). As personas leem a conversa do histórico de eventos ou do `state`.

**(b) Dynamic workflow (recomendado no 2.x)**: a Sessão vira um laço Python comum dentro de um nó (https://github.com/google/adk-docs/blob/main/docs/graphs/dynamic.md):

```python
from google.adk import Workflow, Context
from google.adk.workflow import node

@node(rerun_on_resume=True)
async def sessao(ctx: Context, tema: str):
    for rodada in range(MAX_RODADAS):
        for p in personas:                     # LlmAgent por persona
            await ctx.run_node(p, node_input=...)
        decisao = await ctx.run_node(moderador, node_input=...)
        if decisao == "encerrar": break
    return await ctx.run_node(sintese, node_input=...)

root_agent = Workflow(name="sessao", edges=[("START", sessao)])
```

Vantagem: o ADK faz **checkpoint por nó** e retoma do ponto onde parou. Também há grafos com roteamento condicional (`edges` com `{route: node}`, ver https://github.com/google/adk-docs/blob/main/docs/graphs/routes.md).

Nota: o fluxo da Sessão é determinístico (laço de turnos). O ADK traz checkpoint/retomada, eventos padronizados e streaming. Sem ele, o mesmo fluxo cabe em ~100–200 linhas de `asyncio` + SDK **[julgamento]**. Ver Riscos.

### Streaming para o browser

- `Runner.run_async(...)` gera `Event`s; com `RunConfig(streaming_mode=SSE)` sai em nível de token **[nome exato do enum não verificado nesta pesquisa; ver `src/google/adk/agents/_streaming_mode.py`]**.
- O API server do ADK expõe `POST /run_sse` (eventos SSE, `streaming: true` para token a token) e CRUD de sessões em `/apps/{app}/users/{user}/sessions/{id}` (https://adk.dev/runtime/api-server/). Cada evento traz `author`, `content.parts`, `actions.stateDelta` e `invocationId`, o que mapeia direto para "mensagem de persona X" no chat em grupo.
- Recomendação: o `engine` expõe um endpoint SSE interno. O `web` (Node) autentica o usuário e repassa o stream ao browser no mesmo formato SSE da pesquisa anterior. O browser nunca fala com o engine direto.
- Persistência: `DatabaseSessionService` (SQLAlchemy, Postgres) existe no pacote. Pode usar o mesmo Postgres com um schema próprio, aceitando migrações de schema esporádicas (precedente da 1.22).

### Integração ADK ↔ LiteLLM proxy

- ADK usa o wrapper `LiteLlm` e **exige o SDK `litellm>=1.84` instalado no engine** (https://adk.dev/agents/models/litellm/; extra `all` do `google-adk` declara `litellm>=1.84`).
- Para apontar ao proxy, use o provider `litellm_proxy/` com `api_base` e `api_key` (a virtual key da org ou da Sessão) (https://docs.litellm.ai/docs/providers/litellm_proxy):

```python
LlmAgent(model=LiteLlm(model="litellm_proxy/persona-default",
                        api_base="http://litellm:4000",
                        api_key=session_virtual_key), ...)
```

  Kwargs extras do `LiteLlm` são repassados ao `litellm.completion` **[repasse de `api_base`/`api_key` pelo wrapper: inferido do código e do CHANGELOG ("resolve nested provider behind litellm_proxy prefix", "custom headers via RunConfig"); testar no spike]**.
- Consequência: **há duas cópias do LiteLLM para manter atualizadas** (SDK no engine e proxy). O ataque de supply chain de 2026-03-24 (versões 1.82.7/1.82.8 no PyPI, coletando credenciais) atingiria justamente o SDK no engine. A própria doc do ADK mantém o aviso (https://adk.dev/agents/models/litellm/; relatos: https://www.bitsight.com/blog/litellm-versions-1-82-7-1-82-8-supply-chain-compromise).

---

## 2. LiteLLM proxy

### Custo operacional

- **Containers**: 1 (imagem `docker.litellm.ai/berriai/litellm:<versão>` ou `ghcr.io/berriai/litellm`). **Postgres é obrigatório** para virtual keys, budgets e spend logs. **Redis só com mais de uma instância** (https://docs.litellm.ai/docs/proxy/prod).
- Recursos sugeridos: **1 vCPU e 4 GiB por worker** ("4Gi como piso") (mesma página). É o container mais pesado da stack.
- Migrações: roda `prisma migrate deploy` no startup (ou `DISABLE_SCHEMA_UPDATE=true` + job separado). `LITELLM_SALT_KEY` não pode mudar depois (cifra as credenciais guardadas). Imagem non-root com `LITELLM_NON_ROOT=true`.
- Spend logs crescem no Postgres. Retenção com `maximum_spend_logs_retention_period` é OSS (https://docs.litellm.ai/docs/proxy/spend_logs_deletion).
- **Cadência**: nightly 2×/semana, rc aos sábados, **stable semanal** (minor a cada semana). "Once a new weekly stable is available, support for the older one ends" (https://docs.litellm.ai/docs/proxy/release_cycle). Releases no GitHub: 23 em ago, 36 em set e 41 até 21 de out/2026. Patches de segurança são aplicados a várias linhas ao mesmo tempo (ex.: 1.103.6/1.104.4/1.105.2/1.106.1 em 2026-10-20). Versão atual 1.106.2.
- **Breaking changes**: oficialmente só em major (nunca houve 2.x), mas minors "podem adicionar tabelas no DB" (mesma página). **[não verificado]** quantas minors quebraram config na prática; o volume de releases sugere ler release notes a cada upgrade.
- **Segurança**: 17 GitHub Security Advisories publicados em 2026 (https://github.com/BerriAI/litellm/security/advisories), sendo **4 críticos**: SQL injection na verificação de API key (CVE-2026-42208), auth bypass via Host header (CVE-2026-49468), auth bypass via cache OIDC (CVE-2026-35030) e escalada a admin via salt key (GHSA-7hp6-4w63-5g45, 2026-09-30). Há ainda vários *high* (RCE via MCP stdio, SSTI, leitura de arquivo, SSRF). Somando o supply chain de março, conte com **~1–3 upgrades urgentes/mês**. Mitigação forte: o proxy **fica só na rede interna do compose**, sem porta publicada, com admin UI e MCP/guardrails/skills desligados.

### Cobertura de provedores

"100+ providers" em formato OpenAI (https://docs.litellm.ai/docs/enterprise). Inclui OpenRouter, Bedrock, Azure, Vertex, Ollama e vLLM/OpenAI-compatível (https://docs.litellm.ai/docs/providers). Atende a restrição de independência de fornecedor.

### O que é MIT (OSS) vs enterprise (pago)

Base: `LICENSE` do repo. Tudo fora de `enterprise/` é MIT, e `enterprise/` segue `enterprise/LICENSE.md` (https://github.com/BerriAI/litellm/blob/main/LICENSE). Lista de features em https://docs.litellm.ai/docs/enterprise, budgets em https://docs.litellm.ai/docs/proxy/users.

| Necessidade da Polifonia | OSS (MIT) | Enterprise (pago) |
|---|---|---|
| Virtual keys (chave por org / por Sessão) | ✅ | |
| Budget por key (`max_budget`, `budget_duration`) → limite por Sessão | ✅ | budget **por modelo** na key |
| Budget por team (team = org da Polifonia) e por usuário | ✅ (não marcado como enterprise) | |
| Rate limits TPM/RPM | ✅ | |
| Log por chamada (spend logs, custo por chamada) + retenção | ✅ | export para GCS/Azure Blob, logging por team |
| Prometheus | ✅ (exceto métricas de batch gerenciado) (https://docs.litellm.ai/docs/proxy/prometheus) | |
| Admin UI | ✅ | **SSO no admin UI acima de 5 usuários** |
| **Audit logs** (quem mudou key/team/modelo) | | ✅ pago |
| Organizations / RBAC / multi-tenant de verdade | | ✅ pago |
| Budgets por tag, aumento temporário, alertas de soft budget, relatórios de spend | | ✅ pago |
| Secret managers, rotação de chaves, IP allowlist, JWT auth | | ✅ pago |

Leitura prática: **o que a Polifonia precisa do gateway (keys, budgets, logs) é OSS.** SSO e audit trail enterprise devem ficar **na própria Polifonia** (Better Auth + tabela de auditoria no Postgres, como na pesquisa anterior). O admin UI do LiteLLM não é exposto ao cliente, então o SSO dele não importa. Modelar org da Polifonia = **team** do LiteLLM, não "Organization", que é paga.

### Dá para embarcar no on-prem vendido?

- **Código MIT: sim**, com aviso de copyright.
- **Problema**: o proxy como distribuído **inclui o código proprietário**:
  - o `Dockerfile` copia `enterprise/` para a imagem ("enterprise/ is imported by source path at runtime") (https://github.com/BerriAI/litellm/blob/main/Dockerfile);
  - o extra PyPI `litellm[proxy]` depende de `litellm-enterprise==0.1.76.post1`, licença `LicenseRef-Proprietary` (https://pypi.org/pypi/litellm/json, https://pypi.org/project/litellm-enterprise/).
- A licença enterprise diz que o software "may only be used in production" com licença válida e que "it is forbidden to copy, merge, publish, distribute, sublicense, and/or sell the Software" (https://github.com/BerriAI/litellm/blob/main/enterprise/LICENSE.md). Fora disso, só permite uso em dev/teste.
- Opções, da menos para a mais trabalhosa:
  1. **SaaS**: não há distribuição. Usar só features OSS. Risco baixo **[não verificado juridicamente]**.
  2. **On-prem, o compose aponta para a imagem oficial** (o cliente baixa do registry da BerriAI, nós não redistribuímos). Reduz o risco de "distribute", mas o código enterprise fica presente e dormente no ambiente do cliente. Zona cinzenta → **revisão jurídica**.
  3. **Imagem própria só com o MIT** (sem `enterprise/` e sem `litellm-enterprise`). **[não verificado]** se o proxy sobe sem esse pacote; vira um mini-fork com custo semanal.
  4. **Acordo OEM/revenda com a BerriAI.** O modelo de suporte enterprise está "being deprecated" desde 2026-05-18, com substituto a anunciar (https://docs.litellm.ai/docs/proxy/release_cycle).

---

## 3. Topologia `docker compose` e horas de manutenção

### Serviços

| Serviço | Imagem / stack | Exposto | Notas |
|---|---|---|---|
| `web` | Node 22 + Hono (API, SSE, Better Auth) + build React/Vite | **sim** (único público) | Igual à Combinação A da pesquisa anterior, sem o pi-ai |
| `engine` | Python 3.12 + FastAPI/uvicorn + `google-adk` + SDK `litellm` | interno | Executa Sessões e emite SSE para o `web`. Guarda estado em Postgres (schema `engine`/ADK) |
| `litellm` | `docker.litellm.ai/berriai/litellm:<versão fixa>` | **interno** (sem `ports:`) | Keys por org (team), key por Sessão com `max_budget`, spend logs. UI desligada ou só em localhost |
| `postgres` | imagem oficial | interno | Um servidor, bancos `polifonia` e `litellm` |
| `redis` | — | — | **Não** no MVP. Só com mais de uma réplica do `litellm` |
| `ollama` / `vllm` | profile opcional | interno | Modelos locais via LiteLLM |

Fluxo: browser —SSE→ `web` —HTTP/SSE→ `engine` —OpenAI API→ `litellm` → provedor (OpenRouter/Bedrock/Azure/Vertex/Ollama).
Na criação da Sessão, o `web` ou o `engine` gera uma virtual key com `max_budget` via API admin do LiteLLM (master key só no backend). **[não verificado]** se o enforcement de budget é pré-chamada ou se pode estourar por chamadas em voo; testar no spike.

### Estimativa de manutenção (regime, após MVP)

| Peça | O que dá trabalho | h/mês |
|---|---|---|
| TS: Better Auth, Hono, React/Vite, Drizzle, Node/CI (pesquisa anterior sem o pi-ai) | conforme `stack.md` | **3,5–4,5** |
| ADK Python (+ SDK litellm no engine) | minor a cada 1–2 semanas; breaking em minors; adaptador LiteLLM mexe muito; migração de schema de sessão esporádica | **3–5** |
| Serviço Python (FastAPI, uv/lock, imagem base, testes, 2º pipeline de CI) | segunda linguagem e segundo toolchain | **1,5–2** |
| LiteLLM proxy | stable semanal; suporte só à última; 17 advisories/ano até out (4 críticos); migrações Prisma no startup; config | **3–5** |
| Contrato TS ↔ Python (schema de eventos SSE, tipos duplicados, testes de integração) | cada mudança de evento toca dois lados | **1–2** |
| Postgres extra (2º banco, backups) | | **0,25** |
| **Total** | | **≈ 12–18,5 h/mês ≈ 2,8–4,3 h/semana** |

Comparação: a stack anterior (TS + pi-ai) dava ~1,3–1,8 h/semana. **O novo desenho cabe no teto de 4 h só no cenário bom e consome quase toda a folga** para bugs e suporte. Os números das peças novas são **[julgamento]** baseado na cadência observada, não em medição.

### Maiores riscos e mitigações

1. **Licença do LiteLLM no on-prem** (código proprietário dentro da imagem e do extra `proxy`). *Mitigar:* revisão jurídica antes de vender on-prem; no SaaS, seguir. Alternativa: no on-prem, trocar o proxy por SDK `litellm` (MIT, sem o extra `proxy`) in-process no engine, com budgets e logs na própria Polifonia.
2. **Superfície de segurança do LiteLLM** (4 críticos em 2026 e supply chain). *Mitigar:* nunca expor a porta; desligar UI, MCP, guardrails e skills; pin por digest; Renovate com auto-PR para patches; assinar o feed de advisories.
3. **Churn do ADK** (breaking em minors, `_run_async_impl` ignorado em silêncio, eventos com campos novos). *Mitigar:* pin exato; isolar o ADK atrás de um módulo `sessao.py` (entrada: Mesa+Tema; saída: stream de eventos próprios da Polifonia, não os `Event` crus do ADK); upgrade mensal, não semanal; teste de ponta a ponta com modelo fake.
4. **Duas linguagens** custam ~1,5–3,5 h/mês a mais (toolchain + contrato). *Mitigar:* considerar **ADK TypeScript** (2.0 GA, graph workflows) falando com o proxy via endpoint OpenAI-compatível, e assim voltar a uma linguagem só **[viabilidade do wrapper de modelo em TS não verificada]**.
5. **Peso do gateway para o objetivo** (keys por org, limite por Sessão, log por chamada). Tudo isso dá para fazer com o SDK `litellm` in-process (custo por chamada vem na resposta) e uma tabela no Postgres. *Mitigar:* começar o MVP **sem o container `litellm`** e adicioná-lo quando um cliente exigir o gateway central. Isso economiza ~3–5 h/mês e tira o risco 1 do on-prem.
6. **Overkill do ADK para um laço determinístico.** *Julgamento:* o ganho real é checkpoint/retomada e o formato de eventos. Se o spike mostrar atrito, um laço `asyncio` próprio + SDK é menor e mais estável.

### Spike sugerido (≤ 1 dia)

Dynamic workflow com 3 personas + moderador + síntese, `LiteLlm("litellm_proxy/...")` → proxy → Ollama local. Checar: streaming token a token pelo `web`; key por Sessão com `max_budget` bloqueando de fato; spend logs com `session_id` nos metadados; proxy sem porta publicada.
