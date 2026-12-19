# Releasing Polifonia

No fixed cadence. A release usually ships with the monthly pi-ai update (new catalog and prices).
Versions follow SemVer. `compose.yaml` pins the major (`:1`), so a minor or patch must never need anything
from the person who installed beyond `docker compose pull && docker compose up -d`.

## Checklist

The first public release is `v1.0.0`: `compose.yaml` pulls `:1`, which a 0.x release never publishes.

1. **Version.** Set `version` in `package.json` to the new version. The backup taken before a migration is
   named after it, and the release refuses a tag that doesn't match.
2. **Renovate PRs.** Review and merge the open ones. Dependencies are pinned to exact versions
   (`.npmrc` has `save-exact`, `renovate.json` pins ranges and action digests); CI must be green on each.
3. **End-to-end test with the `fauxProvider`.** `npm test`. The API tests drive whole Sessions,
   suggestions, accounts and the Admin against pi-ai's scripted provider. CI runs them on every PR too.
4. **`npm run eval` passes.** Run locally through OpenRouter with a US$ 3 cap per run.
   Keep CI on simulated responses.
   Read the local Markdown in `eval/reports/` and rerun skipped or failing cases individually with `npm run eval -- --case=<id>`.
   Two consecutive rule failures block release, including wrong-language turns, Moderator notes or Synthesis fields.
   Check inconclusive passages against the Topic, including the English Executive board case.
   Even after PASS, record human findings separately for each Session on support from cited turns, preserved disagreements and facts versus assumptions.
   Follow the [reserve example and full protocol](v1.md#13-qualidade-dos-prompts).
5. **Upgrade test from the previous version, with data.**
   ```sh
   mkdir /tmp/upgrade && cd /tmp/upgrade
   cp <repo>/compose.yaml . && echo "POLIFONIA_SECRET=$(openssl rand -base64 32)" > .env
   # in compose.yaml, set image: ghcr.io/mswell/polifonia:<previous x.y.z>
   docker compose up -d
   # create the admin, connect a provider, invite someone, run a Session
   docker compose down
   docker build -t polifonia:candidate <repo>
   # in compose.yaml, set image: polifonia:candidate (a local image is used without pulling)
   docker compose up -d && docker compose logs
   ```
   Check: it starts, `./data/backups/pre-<new version>.db` exists when the release has a migration,
   and the admin, the account, the provider and the Session are all still there.
6. **CHANGELOG.** Move "Unreleased" in `CHANGELOG.md` under the new version and date.
   Say when there is a migration or a new environment variable.
7. **Tag.** Commit the version and the CHANGELOG, then:
   ```sh
   git tag vX.Y.Z && git push origin main vX.Y.Z
   ```
   The `Release` workflow runs CI, checks that the tag matches `package.json` (the backup file is named
   after it), and publishes `ghcr.io/mswell/polifonia` for amd64 and arm64 as `X.Y.Z`, `X.Y`, `X` and `latest`.

**Security fix:** may skip step 4 when it touches neither `src/server/prompts.ts` nor `src/server/llm.ts`.

## What the app does on upgrade

Migrations run on start and only go forward. Before migrating, the app writes
`VACUUM INTO /data/backups/pre-<version>.db` and keeps the 3 newest copies. If a migration fails,
the container stops and the log names the file to restore: stop the container, copy that file over
`./data/polifonia.db` (removing `polifonia.db-wal` and `-shm`), and run the previous version.
The steps for whoever installed are in [self-hosting.md](self-hosting.md#upgrading).

## One-time setup

- Install the Renovate GitHub app on `mswell/polifonia`.
- After the first release, make the `polifonia` package public in the GitHub package settings,
  so `docker compose pull` works without a login.
