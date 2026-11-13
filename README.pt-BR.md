# Polifonia

**AI persona table: uma mesa de personas de IA que debatem o seu tema e entregam uma síntese. Roda no seu servidor, com qualquer modelo.**

[English](README.md)

![Uma Sessão da Polifonia, com a Síntese no topo](docs/examples/session.png)

## O que faz

Você faz uma pergunta e escolhe uma Mesa de Personas: um board executivo, uma auditoria, uma agência de design ou uma que você monta.
As Personas debatem ao vivo por algumas Rodadas, cada uma no modelo que você escolher, com um Moderador mantendo o foco.
Você recebe uma Síntese: consensos, divergências, riscos, perguntas em aberto e uma recomendação, cada item ligado a quem disse. [Veja uma de verdade](docs/examples/synthesis.md).

## Começo rápido

```sh
curl -O https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml
echo "POLIFONIA_SECRET=$(openssl rand -base64 32)" > .env
docker compose up -d
open http://localhost:3000
```

Crie o admin com o código de instalação que aparece em `docker compose logs`, conecte um provedor e comece uma Sessão por uma das Mesas prontas.

## Requisitos

- Docker com Compose v2.24 ou mais novo, em amd64 ou arm64.
- Uma chave de API de um provedor suportado, ou um servidor de modelos local como o Ollama.

## Provedores suportados

- **Na tela:** OpenRouter (recomendado: uma chave, todos os fornecedores), Anthropic, OpenAI, Google (Gemini API) e qualquer endpoint compatível com OpenAI (Ollama, vLLM, LiteLLM).
- **Por variáveis de ambiente:** Amazon Bedrock, Azure OpenAI e Vertex AI.

Cada Persona pode usar um modelo diferente. Veja [provedores por ambiente](docs/self-hosting.md#providers-configured-through-the-environment) (em inglês).

## Custo

A Polifonia é gratuita. Os modelos, não: uma Sessão com os modelos padrão custa cerca de **US$ 0,35**, pagos direto ao provedor, com a sua chave. Cada Mesa tem um Limite de gasto, e o app mostra o custo de cada Sessão. Modelos locais não custam nada.

## Limites

- A Síntese é a opinião de modelos de linguagem, não fonte de verdade. Confira os fatos antes de agir.
- As contas são locais (e-mail e senha), só por convite. Sem SSO.

## Operação

[Proxy reverso e HTTPS, atualização, backup, variáveis de ambiente e senha do admin esquecida](docs/self-hosting.md) (em inglês).

## Licença

[MIT](LICENSE)
