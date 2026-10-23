# PROTÓTIPO DESCARTÁVEL: as Sessões saem úteis ou rasas?

Ticket: "Protótipo: as Sessões saem úteis ou rasas?" (mswell/polifonia#6). Não é código de produto.

1. Coloque seus 2 Temas reais em `temas.txt`, um por linha (nada da empresa).
2. Crie no OpenRouter uma chave com limite de US$ 20 e exporte:
   `export OPENROUTER_API_KEY=...`
3. Rode: `.venv/bin/python sessao.py`
4. Para cada tema, leia `saida/tema-N/A.md` e `B.md` e preencha `notas.md`.
5. Só depois abra `transcricao.md` e `gabarito.json` para ver qual era a Sessão e qual a linha de base.

`--seco` roda tudo com respostas falsas, sem chave e sem custo.
