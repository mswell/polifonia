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

For a fresh installation, use **Git, Docker and OpenSSL** in a Bash or Zsh terminal.
Start Docker and make sure port 3000 is available.
If you already use [Docker Compose](docs/self-hosting.md#docker-compose), continue with your existing installation and data.

### 1. Build the Docker image

Choose a directory for the project and wait for the build to finish.

```sh
git clone https://github.com/mswell/polifonia.git &&
cd polifonia &&
docker build -t polifonia:local .
```

### 2. Start the server

Stay in the same terminal, in the `polifonia` directory.
This command creates `.env` without overwriting an existing file and stores Sessions in the `polifonia-data` volume.
Keep the secret in that file so you can read saved credentials.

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

Note the latest **Installation code** in the terminal.
Press `Ctrl+C` to stop following the logs and leave the server running.

### 3. Create your local admin account

Open [localhost:3000/app/](http://localhost:3000/app/) on the same computer.
Enter the code, your name, email and a new password.
Run `docker logs polifonia` to see the code again before creating the account.

The [homepage](http://localhost:3000/) shows prepared examples without signing in or calling a model.
The installed app uses local email and password accounts and supports invitations.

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

Polifonia is free.
External providers receive the content needed to respond and may charge for usage.
The Table’s Spending limit covers known dollar costs.
To keep content on your computer, configure local models for every stage, including preparation and Synthesis.

## Operations and community

- To stop and resume the same installation, run `docker stop polifonia` and `docker start polifonia`.
- Read the [self-hosting guide](docs/self-hosting.md) for upgrades, backups, HTTPS and password recovery.
- To publish only the site, install dependencies, run `npm run build:site` and host `dist/site`.
- [Suggest a Table, improve the docs or contribute code](CONTRIBUTING.md).

[Issues](https://github.com/mswell/polifonia/issues) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
