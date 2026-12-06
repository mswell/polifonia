# Voice and Tone: Polifonia

## Language & Locale
- **Idiomas oficiais:** `pt-BR` (primário na documentação e design) e `en` (paridade obrigatória).
- **Fonte única de copy da interface:** `src/web/translations.ts`. Nenhum texto visível ao usuário deve ficar hardcoded fora desse arquivo.
- A Sessão responde no idioma do Tema enviado por quem usa.

## Voice Pillars
1. **Editorial e claro** — escreve para ser lido com calma, não para impressionar.
   - **Do:** "Escolha uma Mesa ou descreva o Tema para começar."
   - **Don't:** "Desbloqueie decisões exponenciais com nossa plataforma multi-agente."
2. **Calmo e contido** — recua para deixar as vozes das Personas em primeiro plano.
   - **Do:** "Síntese pronta. 3 consensos, 2 divergências."
   - **Don't:** "Incrível! Sua Síntese revolucionária acabou de ficar pronta!"
3. **Direto e sem jargão técnico** — quem usa no navegador nunca precisa entender de terminal, harness ou API.
   - **Do:** "Limite de gasto atingido. O Moderador encerrou as rodadas e gerou a Síntese."
   - **Don't:** "Budget cap exceeded: pipeline terminated at turn N, invoking fallback synthesizer."
4. **Honesto e do lado de quem usa** — expõe custo, autoria e limites sem esconder nem culpar.
   - **Do:** "Não foi possível conectar ao provedor. Verifique a chave em Admin."
   - **Don't:** "Ops! Algo deu errado :( Tente novamente mais tarde."

## Tone by Context
- **Interface do produto:** sóbrio, funcional, frases curtas em voz ativa.
- **Estados vazios:** objetivos e orientados à próxima ação real (ex.: levar um Tema ou escolher uma Mesa pronta), sem gracejos nem emojis decorativos.
- **Erros:** dizem o que falhou e o próximo passo concreto, sem culpar quem usa e sem jargão cru de stack trace.
- **Confirmações destrutivas:** explícitas sobre o que será apagado ou interrompido, com verbo específico no botão (ex.: "Excluir Persona", nunca só "Confirmar" ou "Sim").
- **Custo e limites:** sempre objetivos, com valores claros em moeda e sem alarmismo fora de erro real.

## Vocabulary & Formatting
Seguir estritamente `GLOSSARY.md` (não substituir por sinônimos):

| Termo canônico (pt-BR) | Canonical term (en) | Evitar |
|---|---|---|
| **Persona** | Persona | agente, conselheiro, bot |
| **Interesse** | Stake | conflito de interesse, motivação, agenda |
| **Mesa** | Table | painel, board, conselho |
| **Mesa pronta** | Built-in table | template, modelo de mesa |
| **Leitura da Mesa** | Table review | nota da mesa, análise, diagnóstico |
| **Tema** | Topic | prompt, tópico, ideia |
| **Sessão** | Session | debate (formal), conversa, reunião |
| **Rodada** | Round | turno, round (em pt-BR) |
| **Abertura** | Opening | opinião independente, rodada inicial |
| **Rodada de crítica** | Critique round | réplica, contra-argumentação, crítica cruzada |
| **Moderador** | Moderator | orquestrador, mediador |
| **Síntese** | Synthesis | resumo, veredito, relatório |
| **Limite de gasto** | Spending limit | budget, orçamento |

### Clichês proibidos
- Evitar hype de IA ("mágico", "inteligência de ponta", "revolucione", "potencialize", "superpoderes").
- Evitar emojis decorativos na interface e em títulos.
- Não usar dados técnicos (IDs de modelo, custos) fora da tipografia mono (`JetBrains Mono`) em cor Sussurro.
