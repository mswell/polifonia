# Polifonia: documento de decisão

Fechado em 29/10/2026, ao fim do mapa [Polifonia: stack, viabilidade e posicionamento](https://github.com/mswell/polifonia/issues/1). Cada seção resume uma decisão e aponta para o ticket que guarda o detalhe. Os termos seguem o [GLOSSARY.md](../GLOSSARY.md).

**Resumo:** construir a Polifonia é viável. Debater com Personas em modelos diferentes rende mais do que uma chamada única, a Sessão custa uns US$ 0,30–0,45 e a stack escolhida pede ~1,2–1,6 h/semana de manutenção, abaixo do teto de 4 h. O próximo passo é o segundo mapa: a especificação do MVP.

O [arquivo histórico](arquivo/README.md) reúne os experimentos e as pesquisas que embasaram estas decisões.

## 1. O que é

Uma Mesa de Personas debate o Tema de quem usa e entrega uma Síntese. Roda onde a pessoa hospedar, com os modelos que ela já usa, sem programar.

- **Objetivo:** ferramenta pessoal que vira open source quando o MVP rodar de ponta a ponta. Receita fica como possibilidade futura, fora deste documento. Ver [posicionamento](https://github.com/mswell/polifonia/issues/9).
- **Separação da empresa:** o projeto é feito fora do horário e do equipamento da empresa. Ferramentas abertas podem ser usadas; código, configurações e prompts da empresa, nunca. Antes de abrir o código, reler a cláusula de propriedade intelectual do contrato.

## 2. Posicionamento

- **Entrega:** só auto-hospedada, via `docker compose`, na máquina pessoal ou num servidor. Alguém técnico sobe uma vez; quem usa só abre o navegador. Sem SaaS.
- **Público, em ordem:** o próprio autor; depois quem já roda IA auto-hospedada (Ollama, OpenRouter, o público do Open WebUI); depois equipes técnicas e de segurança que não querem mandar Temas para um SaaS.
- **Contra quem:**
  - frameworks (CrewAI, LangGraph, AutoGen, llm-council), que exigem programar;
  - SaaS (Delibora, Verdikt, SynthBoard), onde os dados saem e o modelo é do fornecedor. Nenhum dos três é instalado no cliente ([concorrentes](https://github.com/mswell/polifonia/issues/4)).
- **Diferenciais:**
  1. um modelo por Persona, incluindo modelo local;
  2. o protocolo que venceu no protótipo: conflito de interesse explícito e Moderador que resume (seção 4);
  3. Mesas prontas e sugestão de Personas.
- **Fora:** auditoria, vários humanos ao vivo e SSO. Eram brechas do posicionamento corporativo, que foi abandonado.

## 3. Stack

TypeScript ponta a ponta, num container só. Detalhe em [qual stack fechamos?](https://github.com/mswell/polifonia/issues/7) e no [ADR 0001](adr/0001-pi-typescript-antes-do-adk.md).

| Peça | Escolha |
|---|---|
| Acesso a modelos | `@earendil-works/pi-ai` em versão fixa, isolado em `llm.ts`. Fala com OpenRouter, Bedrock, Azure (só modelos OpenAI), Vertex (só Gemini) e qualquer endpoint compatível com OpenAI (Ollama, vLLM, um LiteLLM já existente; nesses, cada modelo precisa ser declarado). Devolve o custo de cada chamada pela tabela de preços embutida, sem distinguir preço zero de desconhecido ([pesquisa](https://github.com/mswell/polifonia/issues/19)). |
| Motor da Sessão | Laço próprio em `sessao.ts`: Rodadas → Personas → Moderador → Síntese. Emite eventos da Polifonia, nunca os crus da biblioteca. |
| Backend | Node 22 + Hono num processo só: API, SSE, login, execução das Sessões e arquivos estáticos. |
| Interface | SPA com React + Vite + Tailwind + shadcn/ui. |
| Login | Better Auth, com contas locais. O primeiro usuário vira admin (com código de instalação, ver [README e primeiro uso](https://github.com/mswell/polifonia/issues/28)) e convida os demais. Sem SSO. |
| Banco | SQLite + Drizzle. Postgres quando houver muita gente usando ao mesmo tempo (custa uma tarde). |
| Ao vivo | Cada evento é gravado e enviado por SSE. Dá para assistir ao vivo ou ler depois, e recarregar a página reconstrói a Sessão. |
| Execução | Tarefa no próprio processo, sem fila. Se o container reiniciar, a Sessão fica marcada como interrompida. |

**Fora do MVP:** ADK, proxy LiteLLM, fila, Kubernetes e streaming token a token. Uma versão com ADK pode vir depois da validação, trocando só o `sessao.ts`.

**Lock-in aceito:**
- O pi-ai só é conhecido pelo `llm.ts`. A saída é o cliente OpenAI ou o Vercel AI SDK.
- O Better Auth é a peça mais presa, porque é dono das tabelas de usuário.

## 4. Viabilidade

### Qualidade: o risco número um, validado com ressalvas

- **v1** ([protótipo](https://github.com/mswell/polifonia/issues/6)): a linha de base (um prompt ao Opus) ganhou da Sessão às cegas.
- **v2** ([protótipo](https://github.com/mswell/polifonia/issues/11)): a Sessão venceu nos 3 Temas, com notas 12/11/12 contra 8/7/8. Ela trouxe argumentos que a chamada única não trouxe. O que fez a diferença:
  - Personas em modelos fortes e diferentes, cada uma com conflito de interesse explícito;
  - Rodadas que recebem o resumo do Moderador, não a transcrição;
  - Síntese obrigada a dizer quem discorda de quem.
- **Ressalvas:**
  - o juiz foi um subagente Claude, não o usuário;
  - o cego vazou um pouco;
  - foram só 3 Temas, todos de segurança.

### Custo por Sessão

Ver [alavancas de custo](https://github.com/mswell/polifonia/issues/12).

- A Mesa padrão custa ~US$ 0,30–0,45 e ~2,5 min. É cerca de 10x a chamada única, e quem usa paga o próprio modelo.
- **Limite de gasto:** US$ 1 por Sessão, ajustável. Ao chegar perto, o Moderador encerra as Rodadas e a Síntese sai mesmo assim.
- Até 4 Rodadas, com a trava de "nenhum argumento novo". Sem modo "rápido/profundo".
- O custo aparece ao vivo. Um modelo sem preço mostra "custo desconhecido".

### Manutenção

Estimativa de ~1,2–1,6 h/semana, contra o teto de 4 h. Os números vêm do ritmo de releases, não de medição.

| Peça | h/mês |
|---|---|
| pi-ai | 2–3 |
| Better Auth | 1,5–2 |
| Hono | 0,25 |
| React/Vite/Tailwind | 0,5 |
| Drizzle + SQLite | 0,5 |
| Node, CI, Renovate | 0,5 |

**Rotina:**
- dependências fixadas na versão exata, com o Renovate abrindo PRs;
- pi-ai atualizado uma vez por mês;
- Better Auth atualizado na hora quando sair alerta de segurança;
- teste de ponta a ponta de uma Sessão com o `fauxProvider`.

**Gatilho:** se o pi-ai passar de 4 h/mês em 3 meses, a stack é reaberta. O pi-ai teve 29 releases com quebras em ~14 meses ([pesquisa](https://github.com/mswell/polifonia/issues/5)).

A alternativa ADK + LiteLLM foi estimada em ~2,8–4,3 h/semana, no limite do teto ([pesquisa](https://github.com/mswell/polifonia/issues/10)).

## 5. Nome, marca, domínio e licença

- **Nome:** Polifonia, no repositório `mswell/polifonia`. O README usa "mesa de personas com IA" para se diferenciar do projeto acadêmico europeu de música ([nome e domínio](https://github.com/mswell/polifonia/issues/8)).
- **Marca:** parece livre nas classes 9 e 42 no INPI e no USPTO, com risco baixo a médio. Atenção à Polifonia Educação e Cultura (classe 41) caso o projeto entre em educação. É um levantamento, não um parecer jurídico ([marca](https://github.com/mswell/polifonia/issues/3)).
- **Domínio:** nenhum até o código abrir. Preferido: polifonia.app. Se o polifonia.org ficar livre depois de 18/11/2026, ele passa a ser o preferido ([domínios](https://github.com/mswell/polifonia/issues/2)).
- **Licença:** MIT para código e conteúdo (Personas e Mesas prontas). Nada fica reservado para uma versão paga e não há CLA. O copyright é de Wellington Moraes, pessoa física. As dependências do MVP são todas compatíveis ([licença](https://github.com/mswell/polifonia/issues/13)).

## 6. Riscos que seguem para o MVP

- **Qualidade fora de segurança:** a v2 só foi testada com Temas de segurança. A validação completa (duas Mesas, cinco Temas) é execução e vem depois.
- **Raciocínio vazado:** o protótipo mostrou parágrafos de raciocínio interno nas respostas. O `llm.ts` precisa filtrá-los.
- **Limites de tamanho ignorados:** a Síntese saiu com ~910 palavras contra um teto de 450. O MVP precisa de outro jeito de controlar o tamanho.
- **O Moderador vai até o máximo de Rodadas:** foi justificado na v2, mas vale observar.
- **Ritmo do pi-ai:** coberto pelo gatilho da seção 4.

## 7. Próximo passo

Abrir o segundo mapa: a especificação do MVP (Personas, Mesas, Sessão ao vivo, Síntese e exportação), partindo deste documento.

Feito: a especificação está em [v1.md](v1.md).

Ficam com o autor, fora dos mapas:
- comprar o domínio;
- registrar a marca;
- reler a cláusula de propriedade intelectual.
