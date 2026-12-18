# Arquivo da Polifonia

Estes cinco estudos ajudam a entender as decisões da primeira versão.
Os links abrem os arquivos originais no commit de cada estudo.
Para instalar a versão atual, consulte o [guia de instalação](../../README.pt-BR.md#começo-rápido).

## Qualidade das Sessões

O primeiro teste comparou a Síntese de uma Mesa com a resposta de um único modelo.
A segunda versão passou a explicitar os Interesses das Personas e a usar o resumo do Moderador entre Rodadas.
Ela venceu nas três comparações registradas, todas sobre segurança e avaliadas por outro modelo.
A [análise dos resultados](../decisao.md#4-viabilidade) descreve os limites dessa amostra.

[Experimento original](https://github.com/mswell/polifonia/tree/8dabd1a7bfddace19609f09049030ce58add1c5b/prototypes/sessao-qualidade) · [Segunda versão](https://github.com/mswell/polifonia/blob/8dabd1a7bfddace19609f09049030ce58add1c5b/prototypes/sessao-qualidade/sessao_v2.py) · [Casos de avaliação atuais](../../eval/cases.ts)

## Mesas prontas

As cinco Mesas foram testadas com os respectivos Temas.
O caso Dia a dia tem duas Sínteses, que permitem comparar o efeito da revisão da Persona Amigo sincero.

[Papéis e Interesses](https://github.com/mswell/polifonia/blob/0cd245754a6022a50876167a6ca080ece7e19aaa/prototypes/sessao-qualidade/mesas_prontas.py) · [Primeira Síntese](https://github.com/mswell/polifonia/blob/0cd245754a6022a50876167a6ca080ece7e19aaa/prototypes/sessao-qualidade/saida-mesas/dia-a-dia-v1.md) · [Síntese revisada](https://github.com/mswell/polifonia/blob/0cd245754a6022a50876167a6ca080ece7e19aaa/prototypes/sessao-qualidade/saida-mesas/dia-a-dia.md) · [Mesas atuais](../../src/server/built-in-tables.ts)

## Provedores e modelos

A [pesquisa sobre o pi-ai 1.4.0](https://github.com/mswell/polifonia/blob/e2d9917bdc77aafb75c111bf48692284d2f15b7c/research/pi-ai-modelos.md) descreve como o catálogo, os preços e as credenciais influenciaram a integração.
Ao atualizar a dependência, confira o [cálculo de custo](../../src/server/llm.ts) e os [testes dos provedores](../../test/providers.test.ts).

## Concorrentes

O [levantamento de outubro de 2026](https://github.com/mswell/polifonia/blob/e7cb0f8968719805280ff02b99c2be701ff9b82e/research/concorrentes.md) comparou Delibora, Verdikt e SynthBoard com a proposta de executar a Polifonia no computador de quem instala.
Leia também a [decisão de posicionamento](../decisao.md#2-posicionamento).
Verifique as ofertas atuais antes de reutilizar a comparação.

## Marca

A [pesquisa de outubro de 2026](https://github.com/mswell/polifonia/blob/aac4b8486c2778db9dc0786e476e597e20778dd1/research/marca.md) registra as buscas pelo nome Polifonia e as fontes consultadas na época.
Consulte os registros atuais antes de tomar decisões sobre a marca.
As [orientações de identidade visual](../../brand/visual-identity.md) documentam o uso da marca no produto.
