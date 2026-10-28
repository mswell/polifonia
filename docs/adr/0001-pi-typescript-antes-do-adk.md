# Polifonia começa em TypeScript com o pi, não com ADK + LiteLLM

Em 22/10/2026 o mapa fixou ADK (Python) + proxy LiteLLM, em parte para treinar o que o autor usa no trabalho. Em 28/10/2026 a decisão de stack inverteu isso: o objetivo agora é **validar a ideia** com o menor custo, e a stack TypeScript ponta a ponta com o `pi-ai` dá ~1,2–1,6 h/semana de manutenção, contra ~2–3 h com ADK. Ela também usa uma linguagem só e tem um container só. Uma versão com ADK pode vir depois da validação: o laço da Sessão fica isolado em `sessao.ts` e o acesso a modelos em `llm.ts`, então a troca não toca o resto.

## Considered Options

- **ADK Python + FastAPI + proxy LiteLLM:** treina o que o autor usa no trabalho. Custo maior por causa das duas linguagens, do ritmo de quebras do ADK em versões minor e do histórico de segurança do proxy.
- **LangGraph:** mais estável que o ADK, mas a Sessão é um laço determinístico, e nem checkpoint nem streaming token a token entram no MVP.
- **Sem framework (cliente OpenAI direto):** quase igual ao escolhido. O pi-ai ganhou porque devolve o custo por chamada e cobre os provedores sem código extra.

## Consequences

- Sem proxy LiteLLM no MVP: o limite de gasto por Sessão é aplicado pela própria Polifonia, somando o custo por chamada. Quem já roda um gateway aponta para ele como endpoint compatível com OpenAI.
- Gatilho de reavaliação: se, em 3 meses, as atualizações do pi-ai passarem de 4 h/mês, a escolha é reaberta.
