# Pesquisa: concorrentes a fundo (Delibora, Verdikt, SynthBoard)

Issue: mswell/polifonia#4 · Pesquisado em 2026-10-22 · Fontes: sites, páginas de preço, central de ajuda, docs, changelog e DPA dos próprios fornecedores. Não criei conta em nenhum.

**Legenda:** *[fornecedor]* = o fornecedor afirma, sem verificação independente. *[não encontrado]* = as fontes públicas não mencionam; não quer dizer que não exista.

## Resposta curta

**Sim, a brecha corporativa continua aberta.** Nenhum dos três oferece instalação no cliente, modelo aprovado pelo cliente (BYOK ou modelo local governado pelo cliente), trilha de auditoria formal, nem vários humanos assistindo e intervindo na mesma sessão ao vivo. Os três são SaaS multi-tenant para indivíduos ou equipes pequenas.

Cada um cobre uma parte do resto:

- **Verdikt:** pacotes de painéis por segmento e documentos internos (sem citação).
- **Delibora:** escolha de modelo por participante, "Cloud + local", transcrição persistida e humano intervindo ao vivo.
- **SynthBoard:** fatos com fonte e uma linha de decisões encadeadas.

O que ninguém oferece é a combinação desses itens com implantação no cliente.

---

## 1. Delibora / Multi Agent Debates

Fontes: https://multiagentdebates.com/ · https://www.delibora.com/ · FAQ em https://multiagentdebates.com/#faq

- **O que é:** plataforma de debate multiagente estruturado, em **beta fechado** e "not yet generally available" ([delibora.com](https://www.delibora.com/)). Tem 10 a 12 formatos, entre eles Decision stress-test, Expert panel, Judged debate, Team Battle, Shark Tank, Focus Group, TribeMind, Idea Tournament, Interview Simulator e MultiFormat. Cada formato aceita de 2 a 100 participantes.
- **Preço:** gratuito durante o beta, sem cartão. Não há planos pagos publicados ([multiagentdebates.com](https://multiagentdebates.com/)). Segundo o FAQ, o custo de uma execução depende dos modelos, do número de participantes, das rodadas e da pesquisa usada.
- **Público:** horizontal. O site cita campanhas políticas, pesquisa acadêmica, marketing, jurídico e due diligence, estratégia de produto, educação, jornalismo e entretenimento.
- **Protocolo de sessão:**
  - Um "protocolo" decide quem fala, e **apenas um participante fala por turno**. Cada participante tem briefing e contexto privados.
  - Os turnos são persistidos à medida que acontecem, e a execução pode ser retomada ([delibora.com](https://www.delibora.com/)).
  - O moderador depende do formato:
    - No Judged debate e no Team Battle, um **Arbiter neutro** pontua.
    - No Focus Group, um **moderador neutro** segue um roteiro editável: abertura, 1 a 6 seções de tópico e encerramento.
  - A saída também depende do formato: memorando de decisão, veredito pontuado, scorecard com 5 dimensões, temas e citações, ou relatório em PDF.
  - Limites de turnos, tempo e custo são configuráveis.
- **Instalação no cliente:** *[não encontrado]*. O FAQ diz que os dados ficam no Supabase configurado da plataforma.
- **Escolha de modelo:** **sim, por participante**, a partir de um catálogo com Anthropic, OpenAI, Gemini, xAI, DeepSeek, Qwen, Meta, Kimi, Perplexity e outros. Há ordem de fallback, e os relatórios nomeiam o modelo que produziu cada turno.
  - A home lista rotas "Cloud + local", mas o FAQ não explica como configurar modelos locais *[fornecedor, sem detalhe]*.
  - BYOK *[não encontrado]*.
- **Documentos internos com citação:**
  - **Parcial.** É possível anexar "Evidence Packs" (arquivos e texto colado), e os participantes argumentam a partir deles, com trechos limitados de propósito.
  - O site afirma: "Claims and citations remain visible in the persisted run" *[fornecedor]*.
  - Não há descrição de como a citação aponta para o trecho do documento.
- **Trilha de auditoria:** **a melhor dos três, mas não é auditoria corporativa.** Inclui:
  - todo turno persistido em ordem;
  - acesso ao contexto exato que cada participante recebeu;
  - logs de execução, com metadados de tokens e custo;
  - exportação em JSON portátil.

  Não há log de ações de usuários, imutabilidade ou retenção governada *[não encontrado]*.
- **Vários humanos na mesma sessão:**
  - Um humano pode **injetar mensagens ao vivo** ou enfileirar o próprio turno.
  - O formato "1:1 Human Dialogue" existe.
  - Os "Teams" são times de agentes salvos, não de pessoas.
  - Workspaces compartilhados, papéis e coespectadores *[não encontrado]*.

## 2. Verdikt

Fontes: https://getverdikt.com/ · central de ajuda em https://verdikt-help.web.app/ (subpáginas sessions, documents, sharing) · DPA em https://getverdikt.com/dpa

- **O que é:** um "conselho consultivo de IA" para **donos de pequenos negócios** (restaurante, loja, franquia, serviços). Promete resultado "in under 3 minutes" *[fornecedor]*.
- **Preço** ([getverdikt.com](https://getverdikt.com/)):

  | Plano | Mensal | Anual | Créditos Strategic/mês | Membros |
  |---|---|---|---|---|
  | Trial (7 dias) | US$ 0 | — | 10 | até 3 |
  | Solo | US$ 49 | US$ 490 | 10 | 1 |
  | Team | US$ 99 | US$ 990 | 20 | até 3 |
  | Business | US$ 179 | US$ 1.790 | 250 | até 7 |
  | Premium | US$ 249 | US$ 2.490 | 750 | até 12 |

  - Pacotes de créditos avulsos: 50 por US$ 29, 150 por US$ 69 e 500 por US$ 179.
  - Sessões Quick são ilimitadas nos planos pagos.
  - O DPA menciona um tier Enterprise, mas não há página para ele.
- **Público:** PME. São **16 pacotes por segmento** (restaurante e hospitalidade, saúde, varejo, construção, jurídico, …), oito personas centrais e 23 modelos de entregável, como Decision Brief, SWOT e Risk Register, exportáveis em PDF e DOCX.
- **Protocolo de sessão** ([sessions.html](https://verdikt-help.web.app/sessions.html)):
  1. Na tela de Briefing, o usuário define o dilema, o modo, o nível de risco ("stake") e os sliders de contexto.
  2. Um "Intelligence Router" classifica o dilema em uma de 9 categorias e monta o painel: **3 conselheiros**, ou 5 no plano Premium. O usuário pode trocar conselheiros.
  3. A quantidade de **rodadas** depende do nível de risco: 1 (Quick Take), 3 (Standard) ou 5 (Deep Dive). Do Trial ao Business o máximo é 3; no Premium, 5.
     - Standard: abertura, contestação mútua e refinamento.
     - Deep Dive: acrescenta interrogatório cruzado ("cross-examination") e síntese.
  4. **Sem moderador explícito.** A saída é um veredito com recomendação pontuada de cada conselheiro e uma "Verdikt Synthesis". O modo Strategic inclui resumo executivo e matriz de riscos.
  5. Durante o debate, o usuário pode fazer **interjeições**, que os conselheiros respondem na rodada seguinte. A quantidade é limitada, mas o limite não é informado.
- **Instalação no cliente:** **não.** Roda em Firebase/GCP nos EUA ([DPA](https://getverdikt.com/dpa)).
- **Escolha de modelo:** **não.** O fornecedor fixa o modelo por plano: Gemini Flash no Quick; Gemini 2.5 Pro ou Claude Sonnet no Strategic, conforme o plano ([sessions.html](https://verdikt-help.web.app/sessions.html)). O DPA lista Gemini como principal e Anthropic como fallback, ambos nos EUA, e diz que o conteúdo enviado é "redacted".
- **Documentos internos com citação:**
  - **Documentos, sim; citação, não encontrada.** O "Deep Context Vault" é exclusivo do Premium e aceita até **10 documentos por organização**, com até 50 mil caracteres cada. Formatos: txt, csv, md, json, pdf de texto e docx.
  - Os documentos ativos entram como contexto no início da sessão; não é RAG declarado.
  - Escopo de time ou pessoal, com isolamento entre organizações "enforced at the database level" *[fornecedor]* ([documents.html](https://verdikt-help.web.app/documents.html)).
- **Trilha de auditoria:**
  - **Não formal.** Há histórico de sessões (de 7 dias a ilimitado, conforme o plano), um Decision Journal com acompanhamento de resultados, analytics e relatórios em PDF.
  - Um perfil no LinkedIn atribuído ao fundador fala em "audit trail" ([peerpush](https://peerpush.com/p/verdikt)/LinkedIn) *[fornecedor, não verificado; pode ser outro projeto]*.
  - O fornecedor envia relatório SOC 2 "on request, under NDA" *[fornecedor]*. O próprio DPA, porém, só atribui SOC 2 e ISO à infraestrutura do Google.
- **Vários humanos:**
  - **Assíncrono.** Há assentos de equipe (até 12) e sessões privadas, compartilhadas com pessoas específicas ou com toda a organização.
  - Membros podem **comentar** sessões compartilhadas. Quem não é dono vê nomes e empresas redigidos ([sharing.html](https://verdikt-help.web.app/sharing.html)).
  - Papéis: admin ou membro.
  - Coespectadores ou intervenção ao vivo *[não encontrado]*.
- **Reviews:** nenhuma review independente encontrada; só a listagem do próprio fornecedor no PeerPush.

## 3. SynthBoard.ai

Fontes: https://synthboard.ai/ · https://synthboard.ai/enterprise · docs (how-sessions-work, world-model, reconvene) · changelog em https://synthboard.ai/docs/changelog

- **O que é:** um "AI chief of staff" com uma bancada de **24 especialistas** sintéticos (CFO, Skeptic, Lawyer, Operator…).
  - O chief of staff responde o que é simples, sozinho.
  - Para decisões maiores, chama um especialista ou monta um board de até 12.
  - Integra com Notion, Google Docs, Slack, Linear, Gmail, Stripe e HubSpot, com leitura por padrão e escrita mediante confirmação.
  - Também oferece API REST, webhooks e servidor MCP.
- **Empresa:** fundada em 2026, com sede em Israel, segundo diretórios ([Slashdot](https://slashdot.org/software/p/SynthBoard/), [Capterra](https://www.capterra.co.nz/software/1097942/SynthBoard)) *[não verificado]*.
- **Preço:** créditos a US$ 0,01 cada.

  | Plano | Preço | Créditos/mês | Especialistas por mesa | Modelos |
  |---|---|---|---|---|
  | Free | US$ 0 | 150 | até 3 | Standard |
  | Pro | US$ 200/ano (US$ 20/mês) | 2.500 | até 8 | Premium |
  | Max | US$ 500/ano (US$ 50/mês) | 7.000 | até 12 | Frontier |
  | Ultra | US$ 990/ano (US$ 99/mês) | 15.000 | até 12 | Frontier |

  - Um board de 3 custa cerca de 95 créditos.
  - O site mostra US$ 16,67, US$ 41,67 e US$ 82,50 por mês, que equivalem ao valor anual dividido por 12.
- **Público:** fundadores, operadores solo, consultores, PMEs, investidores e decisões pessoais.
- **Protocolo de sessão** ([how-sessions-work](https://synthboard.ai/docs/how-sessions-work)):
  - No **Boardroom**, cada especialista pesquisa sozinho e depois **reage uma vez aos outros**. Na prática, são cerca de 2 fases, não N rodadas.
  - **Sem moderador explícito.** O chief of staff dimensiona a mesa e entrega o resultado.
  - Síntese: um memorando com a decisão, a confiança ("never rated above 90", e a confiança cai quando há mais dissenso), o raciocínio, as premissas, as divergências e os próximos passos com data.
  - **Reconvene:** a sessão não continua depois de entregue. Uma nova "Round N+1" parte do veredito anterior somado ao que mudou.
  - O humano aprova o "card" com custo e tempo antes da execução e pode corrigir as premissas.
- **Instalação no cliente:** **não.** A página Enterprise diz "No separate enterprise edition". Os dados ficam em PostgreSQL gerenciado em eu-west-1 (Irlanda), com RLS. Sem SSO/SCIM ("Not today"). SOC 2 e ISO 27001: "Not yet" ([enterprise](https://synthboard.ai/enterprise)).
- **Escolha de modelo:**
  - **Não pelo usuário.** As cadeiras são distribuídas entre GPT, Claude, Gemini e Grok, e o plano define o nível (Standard, Premium ou Frontier).
  - O site não diz que o usuário escolhe o modelo de cada especialista. Diretórios mencionam um mapeamento fixo, como Opus para papéis contrários e GPT para papéis operacionais ([Slashdot](https://slashdot.org/software/p/SynthBoard/)) *[não verificado]*.
  - Há fallback entre provedores, segundo o changelog de 2026-07-18.
- **Documentos internos com citação:**
  - **Parcial.** "Your World" é um registro de fatos em que "cada linha carrega fonte e data", e o chief of staff diz de onde veio o fato quando o usa ([world-model](https://synthboard.ai/docs/world-model)).
  - O contexto vem de conectores (Notion, Docs…). Upload de arquivos e citação de trecho de documento *[não encontrado]*.
- **Trilha de auditoria:**
  - **Trilha de decisões, não de auditoria.** Cada rodada fica "exactly as delivered", ligada às anteriores em cadeia, com registro do que se sabia e do que mudou ([reconvene](https://synthboard.ai/docs/reconvene)).
  - Há também "actions with receipts", webhooks com logs de entrega e um "record" do acerto de cada especialista.
  - Exporta PDF e Markdown.
  - Log administrativo *[não encontrado]*.
- **Vários humanos:** **não.** A página Enterprise diz: "SynthBoard is not a shared team workspace". Só há links de leitura compartilháveis.

---

## Tabela comparativa

| Critério | Delibora | Verdikt | SynthBoard | **Polifonia (hipótese)** |
|---|---|---|---|---|
| Estágio | Beta fechado | GA | GA | — |
| Preço | Grátis no beta | US$ 49–249/mês | US$ 0–99/mês (créditos) | — |
| Público | Horizontal (pesquisa, marketing, jurídico, política) | Dono de PME | Fundador, solo, consultor, pessoal | Corporativo |
| Rodadas | Turnos por protocolo, variam por formato | 1, 3 ou 5, conforme o risco | Pesquisa + 1 reação; "reconvene" | Rodadas |
| Moderador | Sim em alguns formatos (Arbiter, moderador de focus group) | Não explícito | Não (chief of staff faz a triagem) | Moderador |
| Síntese | Memorando, veredito pontuado, scorecard (varia) | Veredito, síntese, matriz de riscos | Memorando com decisão, confiança e dissenso | Consenso, divergências, riscos, questões em aberto, recomendação |
| Instalação no cliente | Não encontrado | **Não** (GCP EUA) | **Não** ("no separate enterprise edition") | **Sim** |
| Escolha de modelo | **Sim, por participante**; "Cloud + local" declarado | Não (Gemini/Claude fixos) | Não (mix fixo, tier por plano) | Modelo aprovado pelo cliente |
| Docs internos | Evidence Packs | Vault: 10 docs, só no Premium | Conectores, "Your World" | Sim |
| Citação de documento | Declarada, sem detalhe | Não encontrada | Fonte e data por fato | **Com citação** |
| Trilha de auditoria | Turnos, contexto, custo, exportação JSON | Histórico e journal | Cadeia de rodadas e recibos de ação | **Auditoria formal** |
| Vários humanos ao vivo | Não (1 humano injeta) | Não (comentários assíncronos) | Não ("not a shared team workspace") | **Sim** |
| Biblioteca por segmento | Não (formatos, não segmentos) | **Sim** (16 pacotes) | Não (24 especialistas genéricos) | Sim |
| SSO / certificação | Não encontrado | SOC 2 "on request" (ambíguo) | Sem SSO; sem SOC 2/ISO | Necessário |

## A brecha corporativa continua aberta?

**Sim.** Os critérios, um a um:

1. **Instalação no cliente:** nenhum dos três oferece. Verdikt e SynthBoard declaram SaaS hospedado; o Delibora não diz nada.
2. **Modelo aprovado pelo cliente:** só o Delibora chega perto, com modelo por participante e "Cloud + local". Ainda assim, é SaaS, sem BYOK documentado.
3. **Documentos internos com citação:** existe de forma parcial. A citação de trecho de documento interno não está documentada em nenhum.
4. **Trilha de auditoria:** ninguém tem auditoria corporativa (quem fez o quê, imutável, com retenção governada). O Delibora (turnos e contexto) e o SynthBoard (cadeia de rodadas) têm o embrião.
5. **Biblioteca de painéis por segmento:** o **Verdikt tem** (16 pacotes), mas voltada a PME. É a parte menos exclusiva da tese.
6. **Vários humanos na sessão ao vivo:** ninguém oferece. É o diferencial mais limpo.

**Risco:** o Delibora é o mais próximo em protocolo, com formatos, árbitro, moderador, modelo por participante, persistência e humano injetando mensagens. Se lançar uma versão enterprise ou self-hosted, encosta na tese. Vale acompanhar.

## Outros concorrentes encontrados (fora da lista)

- **Suprmind** (https://suprmind.ai/):
  - Põe GPT, Claude, Gemini, Grok e Perplexity na mesma conversa, com modos Sequential, Super Mind (um sexto modelo sintetiza consenso e divergência), Debate, Red Team e Research Symphony (com citações).
  - Tem um "Scribe" que registra decisões e riscos.
  - Preço: US$ 19–195/mês, mais **Enterprise sob consulta** *[fornecedor; on-prem não mencionado]*.
  - É o mais próximo em síntese de consenso e divergência.
- **Consensus Room** (consensusroom.com, via [Product Hunt](https://www.producthunt.com/posts/1232701)): modelos respondem, criticam uns aos outros e um **moderador** sintetiza com consensus scores. Os papéis são configuráveis e há Panel API. Pagamento por uso, a partir de US$ 5. Sem enterprise.
- **atypica.AI** (https://atypica.ai/): focus groups com personas sintéticas e moderador de IA, voltado a pesquisa de mercado. O "atypica Enterprise" fala em segurança e colaboração em equipe; on-prem *[não encontrado]*.
- **Boardroom AI** (app iOS, [appfollow](https://apps.appfollow.io/ios/boardroomai-app/6755253237?country=us)): board de 2 a 9 personas, voltado ao consumidor.
- **Faça você mesmo e pesquisa:**
  - Frameworks como CrewAI, AutoGen e LangGraph permitem montar a mesma coisa internamente. Esse é o "concorrente" real no corporativo: o time de TI do cliente.
  - Há também um protótipo acadêmico (Servi.AI, *Applied System Innovation* 2026, https://doi.org/10.3390/asi9090179): mesa-redonda de agentes com cadeia de evidências rastreável sobre um grafo de conhecimento. Não é um produto.
