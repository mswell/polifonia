# Self-hosting Polifonia

[English quickstart](../README.md#quickstart) · [Início rápido em português](../README.pt-BR.md#começo-rápido) · [Configuration](#environment-variables)

## Which installation do you have?

| | [Docker Compose (recommended)](#docker-compose) | [Local Docker build](#local-docker-build) |
| --- | --- | --- |
| Image | Public release from GHCR | Built from a source checkout |
| Database | Host directory `./data` | Docker volume `polifonia-data` |
| Server logs | `docker compose logs polifonia` | `docker logs polifonia` |
| Stop and resume | `docker compose stop`, then `docker compose start` | `docker stop polifonia`, then `docker start polifonia` |

Both methods use a persistent `POLIFONIA_SECRET` in `.env`.
Keep the matching secret and data together as a set, with separate access controls.
Switching methods without transferring the database opens an empty installation.
The website lives at `/` and the installed app at `/app/`.

- [Personal ChatGPT plan](#personal-chatgpt-plan)
- [Reverse proxy and HTTPS](#reverse-proxy-and-https)
- [Upgrading](#upgrading)
- [Backup and restore](#backup-and-restore)
- [Environment variables](#environment-variables)
- [Providers configured through the environment](#providers-configured-through-the-environment)
- [Forgotten admin password](#forgotten-admin-password)

## Docker Compose

The [quickstart](../README.md#quickstart) uses the public image for Linux amd64 and arm64.
Use Docker Compose 2.24 or later.
You can also [download compose.yaml](https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml) into a new directory and follow the quickstart from step 2.
Run Compose commands in the directory containing `compose.yaml`.

The current file binds port 3000 to `127.0.0.1`.
If you use an older file, check the port mapping before starting.
For a different local port, change it to `"127.0.0.1:3001:3000"` and open `http://localhost:3001/app/`.
If your deployment requires access from another host, review the [reverse proxy instructions](#reverse-proxy-and-https) before replacing an existing mapping.

For an existing installation, keep the original `.env` and `./data` directory and follow [Upgrading](#upgrading).
To see the first admin code again, run `docker compose logs polifonia`.

## Local Docker build

Use this alternative to build from source or maintain an existing `polifonia-data` volume.
For a fresh install, start Docker and open Bash or Zsh with Git and OpenSSL available.

Choose a directory for the project and wait for the build to finish.

```sh
git clone https://github.com/mswell/polifonia.git &&
cd polifonia &&
docker build -t polifonia:local .
```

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

Open [the installed app](http://localhost:3000/app/) and use the code to create the first administrator.
Once an admin exists, subsequent starts skip that setup.

| Symptom | What to check |
| --- | --- |
| Port 3000 is busy | Check `docker ps` for an existing installation. For a separate server, change the published port to `127.0.0.1:3001:3000` and open `http://localhost:3001/app/`. |
| The container name already exists | Run `docker ps -a` and use `docker start polifonia` to resume a stopped container. |
| The shell refuses to overwrite `.env` | Reuse the original file. Skip secret generation and run just the `docker run` and `docker logs` commands when creating a new container. |
| The browser shows the demo | Append `/app/` to the URL to reach the local account screen. |
| No installation code appears | Check the latest logs and whether the volume already has an admin. Use [password recovery](#forgotten-admin-password) for an existing account. |

### Back up the named volume

Stop the container before copying its database.
This creates a new directory for the snapshot and leaves the original volume in place.

```sh
backup=$(mktemp -d "$HOME/polifonia-backup.XXXXXX") &&
docker stop polifonia &&
docker cp polifonia:/data/. "$backup/"
docker start polifonia
```

Keep a protected copy of the matching `.env` separately from the backup in your home directory.
To restore, create a stopped replacement container with a fresh volume and the original secret.
Use the [local build command](#local-docker-build) with `docker create` instead of `docker run -d`, a new name such as `polifonia-restored` and a new volume such as `polifonia-restored-data`.
With the original container stopped, run `docker cp "$backup/." polifonia-restored:/data/` and `docker start polifonia-restored`.
Check your Sessions before retiring the old volume.

### Update a local build

Read the [changelog](../CHANGELOG.md) and back up the data and secret first.
Update the checkout and rebuild with `docker build -t polifonia:local .`.
Stop the existing container and rename it with `docker rename polifonia polifonia-previous` if that name is available.
Run only the `docker run` and `docker logs` commands from [Local Docker build](#local-docker-build), using the existing volume and `.env`.
Recreating the container also picks up changes to environment variables.
A restart alone keeps the old image and configuration.
Migrations run on startup, so reverting to an older image may require restoring the corresponding backup.

## Personal ChatGPT plan

Use this connection only when you run Polifonia on your own computer under your exclusive control.
The [OpenAI terms](https://openai.com/policies/sign-in-with-chatgpt-terms/) prohibit sharing your allowance with other users.
The app’s local email and password login stays in place.
Invited users continue to use the installation providers.

Both current installation guides bind the published port to loopback.
After an update, recreate the container so the app and server use the same version.
A stale server can serve a new interface while returning 404 for the ChatGPT callback.

1. Publish the Docker port on loopback only, for example `ports: ["127.0.0.1:3000:3000"]`.
   Keep `POLIFONIA_URL` unset or set it to the exact local origin.
   Open `http://localhost:3000/app/` or `http://127.0.0.1:3000/app/` as the local admin.
   The browser must reach `http://127.0.0.1:<published-port>/auth/callback` on the same port.
2. Open **Admin > Providers** and find **ChatGPT**.
   Choose **Continue with ChatGPT**, sign in with OpenAI and allow plan usage.
   The [open-source sign-in flow](https://developers.openai.com/siwc/token-sharing-open-source/sign-in) requires no API key or client secret.
   Signing in without granting plan access leaves the installation providers in use.
3. The first visible model in your account’s catalog becomes active.
   Pick another model under **ChatGPT** to change it.
   Preparation, Personas, Moderator and Synthesis all use that model.
   For saved Tables with unavailable models, confirm the substitution before starting.
   The original Table stays unchanged.
4. Open **Manage usage** to view [limits and credits](https://chatgpt.com/settings/usage).
   A Session makes multiple requests and can continue after the tab closes.
   The dollar Spending limit does not cap this usage.
   If usage pauses, check ChatGPT settings and select the model again to retry.
5. Choose **Use installation providers** to switch back, or **Disconnect ChatGPT** to clear local tokens and request revocation.
   If revocation cannot be confirmed, remove access in ChatGPT settings.
   Disconnect before changing accounts, deleting the local account or retiring the installation.

Polifonia sends the Topic, Table details and discussion needed for each request to OpenAI.
It stores the account identifier, model choices and credentials encrypted in SQLite using a key derived from `POLIFONIA_SECRET`.
Protect backups and the secret separately.
Disconnecting retains the account registration for later sign-in.
Do not clone a connected database to another computer.

## Reverse proxy and HTTPS

The app speaks plain HTTP on port 3000 and never handles TLS. To serve it to other people, put a reverse
proxy in front of it and set the public address in `.env`:

```sh
POLIFONIA_URL=https://polifonia.example.com
```

`POLIFONIA_URL` is the origin the app trusts for sign-in, and the base of the links it prints (password reset).
Restart after changing it: `docker compose up -d`.

The live Session is a Server-Sent Events stream (`/api/sessions/<id>/events`), so the proxy must not buffer
responses. Caddy streams by default:

```caddy
polifonia.example.com {
	reverse_proxy localhost:3000
}
```

With nginx, turn buffering off:

```nginx
server {
    listen 443 ssl;
    server_name polifonia.example.com;
    # ssl_certificate ... (e.g. from certbot)

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;        # the live Session streams
        proxy_read_timeout 1h;      # a Session can run for many minutes
    }
}
```

When the proxy runs on the same host, publish the port on localhost only, so nobody reaches the app around it.
In `compose.yaml`: `ports: ["127.0.0.1:3000:3000"]`. To use another port, change the host port, e.g. `"127.0.0.1:8080:3000"`.

## Upgrading

```sh
docker compose pull && docker compose up -d
```

`compose.yaml` pins the major version (`ghcr.io/mswell/polifonia:1`), so this never pulls a breaking release.
Read [CHANGELOG.md](../CHANGELOG.md) before a new major.

Database migrations run on start and only go forward. Before migrating, the app copies the database to
`./data/backups/pre-<version>.db` and keeps the 3 newest copies. If a migration fails, the app exits (and Docker keeps
restarting it) and the log names the file to restore:

```sh
docker compose down
cp ./data/backups/pre-<version>.db ./data/polifonia.db
rm -f ./data/polifonia.db-wal ./data/polifonia.db-shm   # leftovers of the failed start
# in compose.yaml, set image: ghcr.io/mswell/polifonia:<previous version>
docker compose up -d
```

## Backup and restore

For Compose, back up `./data` and keep a protected copy of the matching `.env` separately.
For a local build with `polifonia-data`, follow [Back up the named volume](#back-up-the-named-volume).

```sh
docker compose stop
tar czf polifonia-$(date +%F).tgz data
docker compose start
```

To restore, put `data/` and `.env` back next to `compose.yaml` and run `docker compose up -d`.

Without the matching `.env`, the provider keys saved on the Admin screen can't be read: the app still starts,
and the Admin says the saved keys are unreadable and asks for them again. Everything else (accounts, Personas, Tables, Sessions)
is intact. Keys set through the environment are not affected.

## Environment variables

Put the variables in `.env`.
Both methods pass this file to the container when it is created.

| Variable | Default | What it does |
|---|---|---|
| `POLIFONIA_SECRET` | none, required | Signs sessions and encrypts the provider keys saved in the database. Create it once with `openssl rand -base64 32` and keep it. The app refuses to start without it. Changing it makes saved provider keys unreadable. |
| `POLIFONIA_HOST` | all interfaces | For a direct Node install, use `127.0.0.1` to listen only on this computer. In Docker, leave it unset and bind the published port to loopback. |
| `POLIFONIA_URL` | the request's own origin | Public address of the app, behind a reverse proxy. See [above](#reverse-proxy-and-https). |
| `PORT` | `3000` | Port inside the container. Leave it: the healthcheck and port mapping in `compose.yaml` expect 3000. Change the published port instead. |
| `POLIFONIA_DATA` | `/data` | Data folder inside the container. Leave it; `compose.yaml` mounts `./data` there. |

Provider keys can also come from the environment; see the next section.

## Providers configured through the environment

The Admin screen connects OpenRouter, Anthropic, OpenAI, Google (Gemini API) and any OpenAI-compatible endpoint
(Ollama, vLLM, LiteLLM). Any of the first four can come from `.env` instead, as long as no key for it was saved on
screen (a saved key wins). A provider set this way shows as "configured by the environment" and can't be edited on screen.

Amazon Bedrock, Azure OpenAI and Vertex AI are **environment only**. Set the variables, run
`docker compose up -d`, and the provider shows up connected, with its recommended models enabled.

| Provider | Variables |
|---|---|
| OpenRouter | `OPENROUTER_API_KEY` |
| Anthropic | `ANTHROPIC_API_KEY` |
| OpenAI | `OPENAI_API_KEY` |
| Google (Gemini API) | `GEMINI_API_KEY` |
| Amazon Bedrock | `AWS_REGION` (or `AWS_DEFAULT_REGION`), plus `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, or `AWS_BEARER_TOKEN_BEDROCK`, or `AWS_PROFILE` (mount `~/.aws` at `/root/.aws:ro`) |
| Azure OpenAI (OpenAI models only) | `AZURE_OPENAI_API_KEY`, and `AZURE_OPENAI_RESOURCE_NAME` or `AZURE_OPENAI_BASE_URL`. Optional: `AZURE_OPENAI_API_VERSION`, and `AZURE_OPENAI_DEPLOYMENT_NAME_MAP` when deployments aren't named after the model (`gpt-5.6-sol=my-deployment,gpt-5.6-terra=other`) |
| Vertex AI (Gemini models only) | `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION`, and `GOOGLE_APPLICATION_CREDENTIALS` pointing to a service-account file mounted into the container (or `GOOGLE_CLOUD_API_KEY`) |

Mounting a credentials file, for example for Vertex AI:

```yaml
# compose.yaml, under services.polifonia
volumes:
  - ./data:/data
  - ./gcp-key.json:/run/secrets/gcp-key.json:ro
```

```sh
# .env
GOOGLE_APPLICATION_CREDENTIALS=/run/secrets/gcp-key.json
GOOGLE_CLOUD_PROJECT=my-project
GOOGLE_CLOUD_LOCATION=us-central1
```

Both installation methods map `host.docker.internal` to the host.
If the Ollama server accepts connections from the container, use `http://host.docker.internal:11434` as the OpenAI-compatible endpoint in Admin.

## Forgotten admin password

An admin resets anyone else's password from the Admin screen: it creates a single-use link to hand over.
For the admin's own password in a local build, run `docker exec polifonia polifonia reset-password admin@example.com`.
For Compose, use the following command instead.

```sh
docker compose exec polifonia polifonia reset-password admin@example.com
```

It prints a link that works once, within 7 days. The link starts with `POLIFONIA_URL` (or `http://localhost:3000`
when it isn't set); behind a proxy, set it first or change the host in the link by hand.
