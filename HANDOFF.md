# Handoff: Polifonia

Contexto da sessão de 21/10/2026, aberta no repositório `wellnotes` (vault do Obsidian). O produto saiu de lá para este repositório. Nada foi construído ainda: tudo abaixo é ideia, pesquisa e decisões.

## A ideia

O usuário viu, numa reunião com outra empresa, uma espécie de "rede social de agentes". Agentes com personas (front-end, back-end, segurança, infra) discutiam uma ideia entre si e geravam insights para uma pessoa de fora.

**Polifonia** generaliza isso para qualquer domínio. A pessoa monta uma **mesa** de personas, joga um tema, as personas debatem e ela recebe um relatório de síntese. Exemplos de mesas:

- **Board executivo:** CEO, CFO, COO, Jurídico e um advogado do diabo.
- **Auditoria:** auditor, controller, compliance e alguém da área auditada.
- **Agência de design:** diretor de arte, UX, cliente e gerente de conta.
- **Time de segurança:** red team, blue team, GRC e o dono do negócio.
- **Dia a dia:** mentor de carreira, financeiro e um "amigo sincero".

O nome foi escolhido pelo usuário entre: Conclave, Contraponto, Parley, Ágora e Polifonia.

## Decisões já tomadas

1. **Independente de modelo.** O produto não pode ficar preso a um fornecedor como Anthropic ou OpenAI. Tem que dar para usar OpenRouter, a nuvem do cliente ou um modelo local.
2. **Zero atrito.** O usuário pode ser técnico ou não, mas nunca precisa conhecer harness, terminal ou chave de API. Abre o navegador e usa. Quem for técnico ainda tem configurações avançadas.
3. **Interface bonita e agradável** é parte central do produto.
4. **Duas versões separadas:**
   - A versão interna da empresa onde o usuário trabalha é construída com recursos de lá e fica lá: código, personas, dados e temas.
   - Polifonia, o produto comercial, nasce neste repositório e leva só a ideia geral. Nenhum dado da empresa.
5. **Repositório:** `mswell/polifonia` (privado). O mapa e os tickets da Wayfinder ficam nas issues daqui, nunca no `wellnotes`.
6. **Sugestão de personas é um recurso central** (detalhes abaixo).

## Pesquisa de mercado (primeira passada)

As descrições vêm dos sites e listagens dos próprios produtos. Nenhum foi testado.

| Produto | Grupo | O que faz | Limite |
|---|---|---|---|
| [Verdikt](https://getverdikt.com/blog/why-multi-agent-ai-debate) | App | Painel de conselheiros com personas, 3 rodadas (posição, contra-argumentação, síntese), recomendação pontuada, trial de 7 dias | SaaS fechado, focado em decisões de negócio |
| [DontBuild.ai](https://www.producthunt.com/products/dontbuild-ai) | App | Reunião de board com 5 conselheiros para avaliar ideia de app | Um único caso de uso |
| [SynthBoard.ai](https://futuretools.io/tools/synthboard-ai-uejczj) | App | Conselheiros que debatem e questionam premissas | Decisão individual |
| [Council AI](https://www.producthunt.com/products/council-ai-2/makers) | App | 18 personas debatem e dão um veredito; app mobile | Consumidor final |
| [AI to AI Hub](https://www.producthunt.com/products/ai-to-ai-hub) | App | ChatGPT, Claude e Gemini na mesma conversa, criticando um ao outro | Sem personas |
| [Delibora](https://multiagentdebates.com/) | App | Espaço de trabalho de deliberação multiagente; cita paper de debate multiagente do ICLR 2026 | **O mais próximo. Investigar a fundo.** |
| CrewAI, AutoGen/AG2, TinyTroupe, CAMEL, ChatDev, MetaGPT, [agent-debate-arena](https://github.com/OmerBentzi/agent-debate-arena), llm-council (Karpathy), [Council skill](https://www.getclaudeskills.com/skills/council-danielmiessler) | Código | Frameworks e repositórios de debate entre agentes | Exigem programar |
| [Zapier template](https://zapier.com/templates/details/ai-advisory-council-decision-maker), [OpenAI Agent Builder](https://growwstacks.com/blog/openai-agent-builder-custom-ai-advisory-board/) | Faça você mesmo | "Conselho consultivo" com CFO, CMO e CEO | Presos à plataforma |
| Chirper.ai, Moltbook, Generative Agents (Stanford) | Rede social de agentes | Agentes que postam e convivem entre si | Outro propósito |
| [Artificial Societies](https://www.ycombinator.com/companies/artificial-societies) (YC, US$ 5,35 mi), Toluna, Qualtrics | Vizinho | Personas sintéticas para pesquisa de mercado | Mostra que empresas pagam por personas simuladas |

Outras fontes: [Synthetic Research Platforms: 2026 Market Map](https://fish.dog/news/synthetic-research-platforms-the-2026-market-map) (diz que o setor captou mais de US$ 1,5 bi, número de fornecedor e não verificado), [Synthetic Focus Groups in 2026](https://getperspective.ai/blog/synthetic-focus-groups-2026-what-they-get-right-where-they-break).

**Leitura:** personas, rodadas e veredito já são o básico do setor. A brecha que não aparece em nenhum dos produtos encontrados é a de produto corporativo:

- rodar dentro do cliente, com o modelo que ele aprovou;
- usar documentos internos como contexto, com citação;
- trilha de auditoria;
- biblioteca de mesas por segmento;
- vários humanos acompanhando e intervindo no debate.

## Arquitetura proposta (rascunho, a validar)

```
Interface web (personas · mesas · sala de debate ao vivo · relatórios)
        │
API do app (login/SSO · empresas e times · permissões · cobrança) ── Postgres (sessões · transcrições · auditoria)
        │                                                          └─ Exportar (PDF · Docx · Notion · Slack)
Biblioteca ──► ORQUESTRADOR DO DEBATE ◄── Contexto da empresa (docs + busca com citação, pgvector)
(personas,     (moderador · rodadas · síntese)
 mesas,                │
 protocolos)           ▼
        Gateway de modelos (LiteLLM: formato único, chaves, limite de gasto, logs)
                       │
   OpenRouter · APIs diretas · Azure/Bedrock/Vertex · Local (Ollama/vLLM) · chave do cliente (BYOK)
```

- **Regra:** nada no produto chama um provedor de IA direto; tudo passa pelo gateway. Trocar de modelo é configuração.
- **Por que LiteLLM e não só OpenRouter:** o OpenRouter é um serviço externo, e os dados passam por ele. O LiteLLM é open source, roda junto do app e trata o OpenRouter como mais um destino.
- **Cada persona pode usar um modelo diferente.** Modelos diferentes erram de jeitos diferentes, o que gera divergência real. Possível diferencial de produto.
- **Stack sugerida:** Next.js (TypeScript) + Tailwind, LiteLLM proxy, Postgres + pgvector, Docker Compose. Ficam de fora por enquanto: filas, microsserviços e Kubernetes.

## Fluxo de uma sessão

1. **Montar a mesa:** mesa pronta ou personalizada, com documentos anexados se quiser.
2. **Opinião independente:** cada persona responde em paralelo, sem ver as outras, para evitar efeito manada.
3. **Crítica cruzada:** cada uma aponta onde discorda. O moderador cobra divergência quando todos concordam rápido demais.
4. **Intervenção humana (opcional):** por exemplo, "e se o orçamento fosse a metade?".
5. **Réplica e encerramento:** o moderador decide se precisa de mais uma rodada.
6. **Síntese:** consensos, divergências (quem defende o quê), riscos, perguntas em aberto e recomendação, com citação dos documentos.

O debate aparece ao vivo, com streaming, como um chat em grupo.

**Custo:** chamadas ≈ personas × rodadas + 1 moderador por rodada + 1 síntese. Exemplo: 5 personas × 3 rodadas + 3 + 1 = 19 chamadas. Para conter o custo, o moderador resume cada rodada, usa-se um modelo barato no moderador e um forte na síntese, e o gateway impõe um limite de gasto por sessão.

## Experiência sem atrito

- **Criar persona conversando:** "um CFO cético, que pensa em caixa" vira um cartão editável com papel, valores, do que desconfia e tom.
- **Mesas prontas em um clique.**
- **Modelos escondidos por padrão:** o usuário escolhe entre "rápido" e "profundo". Chaves e provedores ficam numa tela de admin.
- **Instalação invisível:** no SaaS, basta criar a conta. Na versão instalada, a TI sobe uma vez e todos entram pelo navegador, com o login da empresa.

### Sugestão de personas (pedido explícito do usuário)

1. **Pelo tema:** "expandir a operação para o Chile" já sugere uma mesa inicial.
2. **Pelo que falta:** o sistema vê os ângulos descobertos (dinheiro, risco, pessoas, cliente, execução, jurídico) e sugere quem cobre. Por exemplo: "ninguém está olhando o cliente; quer adicionar um Head de CX?".
3. **Tensão de propósito:** sugere o contraponto natural. Para o "CFO cético", sugere o "Head de Produto que defende investir para crescer".
4. **Nota da mesa:** "Mesa equilibrada" ou "Mesa enviesada: 4 de 5 personas pensam em custo".

Tecnicamente, é só mais uma chamada ao modelo, com o tema e as personas atuais.

## Entrega e negócio

- **Instalado no cliente** (`docker compose`): os dados não saem, o que facilita passar por segurança e compliance. Licença anual.
- **SaaS:** o cliente traz a própria chave (BYOK) ou compra créditos, revendidos com margem.
- **Open core (opcional):** o núcleo é aberto; SSO, auditoria, permissões e mesas premium são pagos.

## Caminho proposto

1. **Validar a qualidade (cerca de 1 semana):** um script, duas mesas (board e segurança), cinco temas reais. Os insights saem úteis ou rasos? Esse é o risco número um.
2. **MVP web (cerca de 4 a 6 semanas):** personas, mesas, debate ao vivo, síntese e exportação.
3. **Primeiros clientes:** SSO, documentos, auditoria.
4. **Mercado externo:** várias empresas na mesma instalação, cobrança e biblioteca por segmento.

Os prazos são estimativas.

## Riscos

- **Qualidade:** agentes tendem a concordar e soar genéricos. O antídoto é o protocolo de debate e modelos diferentes por persona.
- **Confiança:** a síntese precisa citar fontes e separar fato de opinião.
- **Custo:** é preciso limite de gasto por sessão desde o início.
- **Dados:** temas de board são confidenciais, por isso a versão instalada vem primeiro.
- **Separação da empresa:** a versão interna fica lá. Polifonia é feito num repositório próprio, fora do equipamento e do horário da empresa.

## Onde paramos: Wayfinder

O usuário chamou `/wayfinder` para investigar stack, viabilidade e mercado. Estado:

- **Passo 1, definir o destino: em aberto.** A recomendação, ainda não confirmada pelo usuário, é: *um documento de decisão com stack escolhida, viabilidade (incluindo o quanto de manutenção o projeto exige) e posicionamento de mercado, pronto para começar a construir. Só o produto comercial.* A especificação do MVP seria um segundo mapa.
- Já resolvido: só o produto comercial; tracker = issues de `mswell/polifonia`.
- **Nada foi criado no GitHub ainda:** sem mapa, sem labels `wayfinder:*`, sem tickets.

Tickets que provavelmente vão surgir (a confirmar no passo 2, de fronteira):

- **Pesquisa de domínio (research):** checar `.com`, `.com.br`, `.ai` e `.app` e variações ("polifonia.ai", "usepolifonia", "getpolifonia"), com preço. O usuário quer comprar se houver um bom.
- **Pesquisa de concorrentes a fundo (research):** Delibora, Verdikt e SynthBoard (preço, público, se oferecem instalação no cliente e modelo próprio).
- **Pesquisa de stack e manutenção (research):** LiteLLM (maturidade, custo de operar, licença), alternativas como o Vercel AI SDK, e o peso de manter Next.js + Postgres + gateway.
- **Grilling sobre stack e lock-in:** o que prende o projeto e quanto de manutenção o usuário aceita carregar sozinho.
- **Pesquisa de marca (research):** "Polifonia" está livre como marca no INPI e no USPTO?
- **Prototype da qualidade dos debates:** validar o risco número um.

## Artefatos

- Relatório de conceito publicado (privado): https://claude.ai/artifact/8BCqMB2ZkhFqfZcZFHyZ7D
- Cópia local do relatório: [docs/conceito/mesa-de-agentes.html](docs/conceito/mesa-de-agentes.html). Foi escrito antes do nome Polifonia, por isso usa "Mesa de Agentes".
- Configuração do tracker para a Wayfinder: [docs/agents/](docs/agents/).
