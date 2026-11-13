# Polifonia

**AI persona table: a table of AI personas that debate your topic and hand you a synthesis. Self-hosted, any model.**

[Português](README.pt-BR.md)

![A Polifonia Session, with the Synthesis on top](docs/examples/session.png)

## What it does

You ask a question and pick a Table of Personas: an executive board, an audit team, a design agency, or one you build.
The Personas debate it over a few Rounds, live, each one on the model you choose, with a Moderator keeping them on track.
You get a Synthesis: consensus, disagreements, risks, open questions and a recommendation, each item linked to who said it. [See a real one](docs/examples/synthesis.md).

## Quickstart

```sh
curl -O https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml
echo "POLIFONIA_SECRET=$(openssl rand -base64 32)" > .env
docker compose up -d
open http://localhost:3000
```

Create the admin with the installation code from `docker compose logs`, connect a provider, and start a Session from one of the built-in Tables.

## Requirements

- Docker with Compose v2.24 or newer, on amd64 or arm64.
- An API key from a supported provider, or a local model server such as Ollama.

## Supported providers

- **On screen:** OpenRouter (recommended: one key, every vendor), Anthropic, OpenAI, Google (Gemini API), and any OpenAI-compatible endpoint (Ollama, vLLM, LiteLLM).
- **Through environment variables:** Amazon Bedrock, Azure OpenAI and Vertex AI.

Each Persona can run on a different model. See [providers configured through the environment](docs/self-hosting.md#providers-configured-through-the-environment).

## Cost

Polifonia is free. The models are not: a Session with the default models costs about **US$ 0.35**, paid straight to your provider with your own key. Each Table has a Spending limit, and the app shows the cost of every Session. Local models cost nothing.

## Limits

- The Synthesis is the opinion of language models, not a source of truth. Check facts before acting on them.
- Accounts are local (e-mail and password), by invite only. No SSO.

## Running it

[Reverse proxy and HTTPS, upgrading, backup, environment variables and a forgotten admin password](docs/self-hosting.md).

## License

[MIT](LICENSE)
