![Polifonia. Uma pergunta. Várias vozes. Uma síntese. Quatro Personas no Mirante 07.](docs/examples/polifonia-pt-BR.png)

[English](README.md) · **Português** · [Instalar](#começo-rápido) · [Provedores](#provedores) · [Como contribuir](CONTRIBUTING.pt-BR.md)

# Polifonia

Reúna Personas de IA para discutir uma decisão e receba uma **Síntese** com uma recomendação, próximos passos, acordos, divergências, riscos e perguntas em aberto.
Abra a fonte de cada ponto para ler o que a Persona disse naquela Rodada.

## Vale lançar o app na sexta-feira?

Produto prometeu uma prévia aos clientes.
Suporte lembra que a equipe de plantão é menor no fim de semana.

> **Recomendação da Mesa**
>
> Convide um grupo na sexta e decida na segunda se já dá para abrir para todos.

Explore os relatórios de exemplo com duas Rodadas e quatro Personas cada.
Os PDFs incluem as falas e podem ser lidos sem instalar o app.

[Produto](src/web/public/examples/polifonia-product-pt-BR.pdf) · [Carreira](src/web/public/examples/polifonia-career-pt-BR.pdf) · [Negócios](src/web/public/examples/polifonia-business-pt-BR.pdf) · [Tecnologia](src/web/public/examples/polifonia-tech-pt-BR.pdf)

Veja também uma [Sessão exportada em Markdown](docs/examples/synthesis.md) em inglês.

## Começo rápido

Use **Docker Compose 2.24 ou superior** para baixar a [imagem pública](https://github.com/mswell/polifonia/pkgs/container/polifonia) sem login no GitHub.
Inicie o Docker, confira se a porta 3000 está livre e abra o Bash ou Zsh com curl e OpenSSL disponíveis.

Já usa a Polifonia?
Veja como [atualizar pelo Compose](docs/self-hosting.md#upgrading) ou [manter a instalação com volume nomeado](docs/self-hosting.md#local-docker-build) antes de criar outra.

### 1. Baixe o compose.yaml

Para uma instalação nova, escolha onde criar a pasta `polifonia`.

```sh
mkdir polifonia &&
cd polifonia &&
curl -fLO https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml
```

### 2. Inicie o servidor

Continue no mesmo terminal, dentro da pasta `polifonia`.
O comando cria a chave de criptografia em `.env` sem sobrescrever um arquivo existente.
O Compose baixa a imagem `ghcr.io/mswell/polifonia:1` e inicia o app no seu computador.
Preserve o arquivo `.env` e a pasta `./data` com suas Sessões.

```sh
(umask 077 && set -C &&
  secret=$(openssl rand -base64 32) &&
  echo "POLIFONIA_SECRET=$secret" > .env) &&
docker compose up -d --pull always &&
docker compose logs -f polifonia
```

Anote o último **Installation code** exibido no terminal.
Pressione `Ctrl+C` para sair dos logs e deixar o servidor rodando.

### 3. Crie a conta de administrador

Abra [localhost:3000/app/](http://localhost:3000/app/) no mesmo computador.
Informe o código, seu nome, e-mail e uma nova senha.
Para rever o código antes de criar a conta, execute `docker compose logs polifonia`.

A [página inicial](http://localhost:3000/) apresenta a Polifonia com exemplos prontos, sem login ou chamadas a modelos.
O app instalado usa contas locais com e-mail e senha e permite convidar outras pessoas.
Não há login único (SSO).

### 4. Gere sua primeira Síntese

1. Acesse **Admin > Provedores** ou **Ver todos os provedores** na primeira conexão.
   Escolha uma das [opções abaixo](#provedores).
2. Em **Início**, digite uma pergunta, escolha uma Mesa pronta e clique em **Revisar Mesa**.
3. Selecione **Consultar a Mesa**, responda às perguntas que quiser e clique em **Escolher sala**.
4. Escolha Mirante 07, Café da Chuva ou Farol da Maré.
   As Personas debatem automaticamente até a Síntese.
   Confira os fatos nas fontes antes de decidir.

## Provedores

| Conexão | Como usar |
| --- | --- |
| Plano pessoal do ChatGPT | Em uma instalação pessoal local, escolha **Continuar com ChatGPT**, autorize o uso de um plano elegível e selecione um modelo para toda a Sessão. |
| API | Configure OpenRouter, OpenAI, Anthropic ou Google (Gemini) no painel. |
| Servidor de modelos | Conecte o Ollama, vLLM ou LiteLLM pelo endereço compatível com a API da OpenAI e selecione os modelos. |
| Ambiente | Configure Amazon Bedrock, Azure OpenAI ou Vertex AI pelas [variáveis de ambiente](docs/self-hosting.md#providers-configured-through-the-environment). |

Nos provedores da instalação, cada Persona pode usar um modelo diferente.
A conexão pessoal do ChatGPT vale só para sua conta e consome a franquia ou créditos autorizados.
Quando o limite é atingido, a Polifonia interrompe as chamadas sem trocar para uma API paga.
Para voltar, escolha **Usar provedores da instalação**.
[Veja o guia do plano pessoal](docs/self-hosting.md#personal-chatgpt-plan).

## Quanto custa uma Sessão?

A Polifonia é gratuita.
Provedores externos recebem o conteúdo necessário para responder.

- **API**. O provedor cobra pelo uso na conta associada à chave de API.
- **Plano pessoal do ChatGPT**. As chamadas consomem a franquia do plano ou créditos autorizados.
- **Modelos locais**. Rodar todas as etapas localmente, inclusive preparação e Síntese, usa seu equipamento e energia elétrica sem cobrança de API externa.

Antes de iniciar outra Rodada, a Polifonia soma os custos conhecidos do debate em dólares à estimativa de mais uma Rodada e da Síntese.
Se a soma ultrapassar o **Limite de gasto** da Mesa, a Polifonia encerra as Rodadas e segue para a Síntese.
O custo real pode superar a estimativa.
Se algum preço for desconhecido, o total fica incompleto, então confira o consumo no provedor.
Chamadas de preparação, como sugerir uma Mesa, podem gerar cobrança mesmo que você desista do debate.
Quando vinculadas à Sessão, entram uma vez no total e ficam fora do limite.

### Exemplo de cálculo via API

Em 18 de dezembro de 2026, o catálogo `@earendil-works/pi-ai` 1.4.0 do projeto indicava US$ 0,40 por milhão de tokens de entrada e US$ 1,60 por milhão de tokens de saída para o `gpt-4.1-mini` da OpenAI.
Usando esse modelo em todo o [cálculo de exemplo](src/server/llm.ts#L373-L385), quatro Personas em três Rodadas geram 12 falas, três chamadas ao Moderador e uma Síntese.
São 39.000 tokens de entrada e 8.700 de saída, sem preparação nem novas tentativas.

**Total ilustrativo de US$ 0,02952** = (39.000 × US$ 0,40 + 8.700 × US$ 1,60) / 1.000.000.
A cobrança varia conforme o provedor, os modelos, o tamanho da conversa e o número de chamadas.

## Como conferir uma Síntese

A Síntese pode conter erros.
Abra uma referência para comparar a afirmação com a fala da Persona naquela Rodada.
Para os itens em **Não verificado**, escolha **Ver falas** para ler o debate e confira os fatos em fontes independentes antes de decidir.

## Operação e comunidade

- Para parar e retomar a mesma instalação, use `docker compose stop` e `docker compose start`.
- Consulte o [guia de hospedagem](docs/self-hosting.md) para atualizações, backups, HTTPS e recuperação de acesso.
- Para publicar apenas o site, execute `npm run build:site` após instalar as dependências e hospede `dist/site`.
- [Sugira uma Mesa, melhore a documentação ou contribua com código](CONTRIBUTING.pt-BR.md).

[Issues](https://github.com/mswell/polifonia/issues) · [Histórico de mudanças](CHANGELOG.md) · [Licença MIT](LICENSE)
