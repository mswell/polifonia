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

Para uma instalação nova, use **Git, Docker e OpenSSL** em um terminal Bash ou Zsh.
Inicie o Docker e confira se a porta 3000 está disponível.
Se já usa [Docker Compose](docs/self-hosting.md#docker-compose), continue com os dados dessa instalação.

### 1. Prepare a imagem do Docker

Escolha uma pasta para baixar o projeto e aguarde o fim da compilação.

```sh
git clone https://github.com/mswell/polifonia.git &&
cd polifonia &&
docker build -t polifonia:local .
```

### 2. Inicie o servidor

Use o mesmo terminal, na pasta `polifonia`.
O comando cria o arquivo `.env` sem sobrescrever um existente e usa o volume `polifonia-data` para guardar as Sessões.
Guarde o segredo do arquivo para conseguir ler as chaves salvas.

```sh
(umask 077 && set -C &&
  secret=$(openssl rand -base64 32) &&
  echo "POLIFONIA_SECRET=$secret" > .env) &&
docker run -d --name polifonia --env-file .env \
  -p 127.0.0.1:3000:3000 -v polifonia-data:/data \
  --add-host host.docker.internal:host-gateway \
  polifonia:local &&
docker logs -f polifonia
```

Anote o último **Installation code** exibido no terminal.
Pressione `Ctrl+C` para sair dos logs e deixar o servidor rodando.

### 3. Crie a conta de administrador

Abra [localhost:3000/app/](http://localhost:3000/app/) no mesmo computador.
Informe o código, seu nome, e-mail e uma nova senha.
Para rever o código antes de criar a conta, execute `docker logs polifonia`.

A [página inicial](http://localhost:3000/) apresenta a Polifonia com exemplos prontos, sem login ou chamadas a modelos.
O app instalado usa contas locais com e-mail e senha e permite convidar outras pessoas.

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

A Polifonia é gratuita.
Provedores externos recebem o conteúdo necessário para responder e podem cobrar pelo uso.
O Limite de gasto da Mesa considera os custos conhecidos em dólares.
Para manter o conteúdo no computador, configure modelos locais para todas as etapas, incluindo preparação e Síntese.

## Operação e comunidade

- Para parar e retomar a mesma instalação, use `docker stop polifonia` e `docker start polifonia`.
- Consulte o [guia de hospedagem](docs/self-hosting.md) para atualizações, backups, HTTPS e recuperação de acesso.
- Para publicar apenas o site, execute `npm run build:site` após instalar as dependências e hospede `dist/site`.
- [Sugira uma Mesa, melhore a documentação ou contribua com código](CONTRIBUTING.pt-BR.md).

[Issues](https://github.com/mswell/polifonia/issues) · [Histórico de mudanças](CHANGELOG.md) · [Licença MIT](LICENSE)
