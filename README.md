![Polifonia. One question. Many voices. One synthesis. Four Personas at Mirante 07.](docs/examples/polifonia-en.png)

**English** · [Português](README.pt-BR.md) · [Install](#quickstart) · [Providers](#providers) · [How to contribute](CONTRIBUTING.md)

# Polifonia

Bring AI Personas together to debate a decision and get a **Synthesis** with a recommendation, next steps, agreements, disagreements, risks and open questions.
Open the source of any point to read what the Persona said in that Round.

## Should we launch the app on Friday?

Product promised customers a preview.
Support points out that fewer people are on call over the weekend.

> **Table recommendation**
>
> Invite a small group on Friday and decide on Monday whether to open access to everyone.

Explore sample reports with four Personas and two Rounds each.
Each PDF includes the transcript and works without installing the app.

[Product](src/web/public/examples/polifonia-product-en.pdf) · [Career](src/web/public/examples/polifonia-career-en.pdf) · [Business](src/web/public/examples/polifonia-business-en.pdf) · [Technology](src/web/public/examples/polifonia-tech-en.pdf)

You can also read a [Session exported as Markdown](docs/examples/synthesis.md).

## Quickstart

Use **Docker Compose 2.24 or later** to download the [public image](https://github.com/mswell/polifonia/pkgs/container/polifonia) without signing in to GitHub.
Start Docker, make sure port 3000 is free and open Bash or Zsh with curl and OpenSSL available.

Already running Polifonia?
See how to [upgrade with Compose](docs/self-hosting.md#upgrading) or [keep using a named volume](docs/self-hosting.md#local-docker-build) before starting a new installation.

### 1. Download compose.yaml

For a new installation, choose where to create the `polifonia` directory.

```sh
mkdir polifonia &&
cd polifonia &&
curl -fLO https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml
```

### 2. Start the server

Stay in the same terminal, in the `polifonia` directory.
The command creates the encryption key in `.env` without overwriting an existing file.
Compose downloads `ghcr.io/mswell/polifonia:1` and starts the app on your computer.
Keep `.env` and the `./data` directory containing your Sessions.

```sh
(umask 077 && set -C &&
  secret=$(openssl rand -base64 32) &&
  echo "POLIFONIA_SECRET=$secret" > .env) &&
docker compose up -d --pull always &&
docker compose logs -f polifonia
```

Note the latest **Installation code** in the terminal.
Press `Ctrl+C` to stop following the logs and leave the server running.

### 3. Create your local admin account

Open [localhost:3000/app/](http://localhost:3000/app/) on the same computer.
Enter the code, your name, email and a new password.
Run `docker compose logs polifonia` to see the code again before creating the account.

The [homepage](http://localhost:3000/) shows prepared examples without signing in or calling a model.
The installed app uses local email and password accounts and supports invitations.
Single sign-on (SSO) is unavailable.

### 4. Get your first Synthesis

1. Go to **Admin > Providers** or **View all providers** on first connection.
   Choose one of the [options below](#providers).
2. On **Home**, enter a question, choose a built-in Table and select **Review Table**.
3. Select **Ask the Table**, answer any optional questions and select **Choose a room**.
4. Pick Mirante 07, Café da Chuva or Farol da Maré.
   The Personas debate automatically until the Synthesis appears.
   Check the facts behind the recommendations before deciding.

## Providers

| Connection | Setup |
| --- | --- |
| Personal ChatGPT plan | On a personal local installation, select **Continue with ChatGPT**, authorize an eligible plan and pick one model for the entire Session. |
| API | Configure OpenRouter, OpenAI, Anthropic or Google (Gemini) in the admin panel. |
| Model server | Connect Ollama, vLLM or LiteLLM through an OpenAI-compatible endpoint and select the models. |
| Environment | Configure Amazon Bedrock, Azure OpenAI or Vertex AI through [environment variables](docs/self-hosting.md#providers-configured-through-the-environment). |

With installation providers, each Persona can run on a different model.
Your personal ChatGPT connection only applies to your account and draws on your allowance or authorized credits.
At the limit, Polifonia pauses calls without falling back to a paid API.
Select **Use installation providers** to switch back.
[Read the personal setup guide](docs/self-hosting.md#personal-chatgpt-plan).

## What does a Session cost?

Polifonia is free.
External providers receive the content they need to respond.

- **API**. The provider bills the account behind the API key for usage.
- **Personal ChatGPT plan**. Calls use your plan allowance or authorized credits.
- **Local models**. Running every stage locally, including preparation and Synthesis, uses your hardware and electricity without an external API bill.

Before starting another Round, Polifonia adds the known dollar costs of the debate so far to the estimated cost of one more Round and the Synthesis.
If that exceeds the Table’s **Spending limit**, it skips further Rounds and proceeds to the Synthesis.
Actual costs can exceed the estimate.
An unknown price leaves the total incomplete, so check usage with the provider.
Preparation calls such as suggesting a Table can cost money even if you never start the debate.
When linked to a Session, they count once toward its total and stay outside the limit.

### Example API calculation

On December 18, 2026, the project's `@earendil-works/pi-ai` 1.4.0 catalog listed OpenAI’s `gpt-4.1-mini` at $0.40 per million input tokens and $1.60 per million output tokens.
Using that model throughout the [sample calculation](src/server/llm.ts#L373-L385), four Personas over three Rounds give 12 turns, three Moderator calls and one Synthesis.
That adds up to 39,000 input and 8,700 output tokens, excluding preparation and retries.

**Illustrative total of $0.02952** = (39,000 × $0.40 + 8,700 × $1.60) / 1,000,000.
Your bill depends on the provider, models, conversation length and number of calls.

## How to check a Synthesis

The Synthesis can contain errors.
Open a reference to compare the claim with the Persona’s words in that Round.
For items under **Not verified**, choose **View turns** to read the discussion and check the facts against independent sources before deciding.

## Operations and community

- To stop and resume the same installation, run `docker compose stop` and `docker compose start`.
- Read the [self-hosting guide](docs/self-hosting.md) for upgrades, backups, HTTPS and password recovery.
- To publish only the site, install dependencies, run `npm run build:site` and host `dist/site`.
- [Suggest a Table, improve the docs or contribute code](CONTRIBUTING.md).

[Issues](https://github.com/mswell/polifonia/issues) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
