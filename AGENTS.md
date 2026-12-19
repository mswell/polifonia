# Polifonia

A ideia original e as primeiras decisões (21/10, anteriores ao código): `docs/conceito/handoff-2026-10-21.md`.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `mswell/polifonia`. See `docs/agents/issue-tracker.md`.

### Triage labels

Triage uses the five canonical labels without overrides. See `docs/agents/triage-labels.md`.

### Domain docs

This repository uses a single-context domain-doc layout. See `docs/agents/domain.md`.

## Testes de regressão da Sessão

### Recuperação da Sessão

Ao alterar a transmissão ou a reconstrução da Sessão, teste a reconexão sem duplicar Rodadas ou falas e simule uma leitura lenta em que a Sessão termina durante a reprodução do histórico.
Verifique que o cliente recebe os eventos pendentes antes de fechar a conexão e que, ao reabrir a Sessão, exibe a Síntese recuperada e o custo atualizado mesmo quando foram gravados após o encerramento.

### Chamadas de modelos

Ao alterar a ordem das falas, as novas tentativas ou o cálculo de custos, use um provedor simulado para testar os cenários afetados de forma determinística.
Faça as Personas responderem fora da ordem da Mesa e confirme que as falas aparecem ao vivo na ordem de chegada, enquanto a primeira Síntese e a nova tentativa recebem a mesma transcrição em ordem de Rodada e de assento.
Simule respostas rejeitadas seguidas de sucesso e de esgotamento das tentativas.
Verifique que cada custo informado conta uma única vez, inclusive o das respostas rejeitadas, e que o total exibido coincide com o persistido.
Para o OpenRouter, compare o total com a soma dos valores válidos de `usage.cost` das respostas simuladas, mesmo quando o preço de catálogo divergir.
Inclua uma resposta com custo zero e outra com o mesmo custo informado em vários eventos da transmissão.
Confirme que o zero prevalece sobre a estimativa e que os eventos repetidos contam como uma única cobrança por resposta.
Ao vincular gastos de preparação à Sessão, confira que entram uma única vez no total e ficam fora do Limite de gasto.

### Avaliação de idioma

Ao alterar a avaliação de idioma das falas, dos textos do Moderador ou da Síntese, use testes determinísticos com Temas em português e em inglês.
Para cada idioma, confirme que a avaliação aceita um trecho no idioma do Tema e reprova um trecho no outro idioma.
Inclua nomes próprios, siglas, frases em maiúsculas e negações nos dois controles.
Repita os casos com e sem pontuação final, incluindo nomes de instituições isolados e frases curtas do Moderador em um terceiro idioma, como o espanhol.
Confirme que nomes e siglas isolados não geram falhas, que frases claramente em outro idioma são reprovadas e que trechos inconclusivos ficam pendentes de revisão humana.

## Documentação bilíngue

Ao alterar documentação em português e inglês, compare as duas versões renderizadas e confira se as instruções, os exemplos e as ressalvas têm o mesmo sentido.
Verifique os links e as âncoras em ambas as versões.
Recalcule os exemplos numéricos de forma independente a partir dos dados e das fontes indicados e confira as unidades e os resultados nos dois idiomas.
