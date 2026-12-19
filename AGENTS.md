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
Ao vincular gastos de preparação à Sessão, confira que entram uma única vez no total e ficam fora do Limite de gasto.
