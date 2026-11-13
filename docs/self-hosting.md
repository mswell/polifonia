# Self-hosting Polifonia

Everything beyond the [Quickstart](../README.md#quickstart). Polifonia is one container with its data in
`./data` (SQLite) and its secret in `.env`, next to `compose.yaml`.

- [Reverse proxy and HTTPS](#reverse-proxy-and-https)
- [Upgrading](#upgrading)
- [Backup and restore](#backup-and-restore)
- [Environment variables](#environment-variables)
- [Providers configured through the environment](#providers-configured-through-the-environment)
- [Forgotten admin password](#forgotten-admin-password)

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
In `compose.yaml`: `ports: ["127.0.0.1:3000:3000"]`. To use another port, change the left side, e.g. `"8080:3000"`.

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

Everything lives in two places: `./data` (database, pre-migration backups) and `.env` (`POLIFONIA_SECRET`).
Back up both, together.

```sh
docker compose stop
tar czf polifonia-$(date +%F).tgz data .env
docker compose start
```

To restore, put `data/` and `.env` back next to `compose.yaml` and run `docker compose up -d`.

Without the matching `.env`, the provider keys saved on the Admin screen can't be read: the app still starts,
and the Admin says the saved keys are unreadable and asks for them again. Everything else (accounts, Personas, Tables, Sessions)
is intact. Keys set through the environment are not affected.

## Environment variables

Put them in `.env`; `compose.yaml` hands the whole file to the container.

| Variable | Default | What it does |
|---|---|---|
| `POLIFONIA_SECRET` | none, required | Signs sessions and encrypts the provider keys saved in the database. Create it once with `openssl rand -base64 32` and keep it. The app refuses to start without it. Changing it makes saved provider keys unreadable. |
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

Ollama running on the host is reachable from the container at `http://host.docker.internal:11434`
(`compose.yaml` maps that name). Connect it on the Admin screen as an OpenAI-compatible endpoint.

## Forgotten admin password

An admin resets anyone else's password from the Admin screen: it creates a single-use link to hand over.
For the admin's own password, run on the server:

```sh
docker compose exec polifonia polifonia reset-password admin@example.com
```

It prints a link that works once, within 7 days. The link starts with `POLIFONIA_URL` (or `http://localhost:3000`
when it isn't set); behind a proxy, set it first or change the host in the link by hand.
