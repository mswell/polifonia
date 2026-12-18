![Ajude a construir a Polifonia. Quatro Personas no Café da Chuva.](docs/examples/community-pt-BR.png)

[English](CONTRIBUTING.md) · **Português** · [Voltar ao README](README.pt-BR.md) · [Ver issues](https://github.com/mswell/polifonia/issues)

# Como contribuir

Você pode começar com uma pergunta que mereça uma Mesa, uma melhoria no texto ou um problema que encontrou durante uma Sessão.

## Escolha uma contribuição

| Quero | O que incluir |
| --- | --- |
| Sugerir uma Mesa | O Tema, quem deveria participar e por que essas Personas podem discordar. |
| Relatar um problema | Passos para reproduzir, resultado esperado, o que aconteceu, versão, navegador e método de instalação. |
| Melhorar uma tradução | O idioma, a tela, o texto atual e sua sugestão no contexto. |
| Alterar o código | O comportamento que muda para a pessoa e um exemplo de como verificar a mudança. |

[Pesquise nas issues](https://github.com/mswell/polifonia/issues) antes de abrir uma nova.
Use exemplos fictícios e remova de imagens e logs o código de instalação, e-mails, chaves, tokens e conteúdo pessoal.

### Exemplo de proposta de Mesa

> **Tema** · Vale lançar o app na sexta-feira?
>
> **Personas** · Produto, Engenharia, Suporte e Design.
>
> **Divergência** · Produto quer cumprir a data prometida.
> Suporte tem uma equipe menor no fim de semana.
>
> **Síntese esperada** · Em que condições podemos abrir o acesso e quem interrompe o teste se algo der errado?

[Leia as duas Rodadas e a Síntese de exemplo](src/web/public/examples/polifonia-product-pt-BR.pdf).

## Teste sem chave de API

Faça um fork e clone sua cópia do repositório.
Na raiz do projeto, use a versão do Node.js indicada em [mise.toml](mise.toml).

```sh
npm ci
node scripts/sandbox.ts
```

O terminal imprime o endereço, as credenciais fictícias e o link de uma Sessão longa.
O servidor usa um provedor simulado e um banco em memória.
Abra a raiz do endereço para ver o site ou `/app/` para entrar no aplicativo.
Ao encerrar com `Ctrl+C`, os dados desse ambiente são descartados.

## Prepare o pull request

1. Crie uma branch para a mudança.
   Confira os [padrões de código](CODING_STANDARDS.md), o [guia visual](DESIGN.md) e o [glossário](GLOSSARY.md).
2. Inclua um teste para o comportamento alterado.
   Mantenha os textos de interface em [português e inglês](src/web/translations.ts).
3. Execute as verificações abaixo.
   Se alterou prompts ou modelos em `src/server/prompts.ts` ou `src/server/llm.ts`, rode também `npm run eval` e revise o relatório.
   Essa avaliação usa modelos reais via OpenRouter e pode gerar custos.
4. Descreva a mudança, vincule a issue quando houver e informe o que testou.
   Para alterações visuais, inclua capturas em desktop e celular com dados fictícios.

```sh
npm run typecheck
npm test
npm run build
npm run build:site
```

## Site e documentação

O site estático sai em `dist/site`.
Confira os dois idiomas, a preferência por movimento reduzido, as fontes da Síntese e a cópia dos comandos.
Se mudar a instalação, atualize os dois READMEs junto com [os comandos do site](src/web/sobre/install.sh).

Com o Chrome instalado e o ambiente de teste aberto, use outro terminal na raiz do projeto.
Substitua o valor de `SESSION_URL` pela URL completa impressa após `Stress-case Session`, incluindo o trecho `#session/…`.

```sh
SESSION_URL='http://localhost:PORTA/app/#session/ID'
node scripts/choir-smoke.ts "$SESSION_URL"
```

| Quando mudar | Como atualizar os arquivos do repositório |
| --- | --- |
| Cenas, marca ou títulos das capas | `WRITE_BANNERS=only node scripts/choir-smoke.ts "$SESSION_URL"` |
| Exemplos ou estilos de impressão | `WRITE_REPORTS=only node scripts/choir-smoke.ts "$SESSION_URL"` |

Confira os arquivos gerados nos dois idiomas e inclua os que mudaram no pull request.

[Modelo de pull request](.github/pull_request_template.md) · [Licença MIT](LICENSE)
