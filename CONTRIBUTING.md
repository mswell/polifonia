![Help build Polifonia. Four Personas at Café da Chuva.](docs/examples/community-en.png)

**English** · [Português](CONTRIBUTING.pt-BR.md) · [Back to README](README.md) · [Browse issues](https://github.com/mswell/polifonia/issues)

# How to contribute

Start with a decision worth debating, a clearer translation or a problem you encountered in a Session.

## Choose a contribution

| I want to | What to include |
| --- | --- |
| Suggest a Table | The Topic, who should participate and why those Personas might disagree. |
| Report a bug | Steps to reproduce, expected and actual behavior, version, browser and installation method. |
| Improve a translation | The language, screen, current wording and suggested wording in context. |
| Change the code | The behavior that changes for the user and an example of how to verify it. |

[Search existing issues](https://github.com/mswell/polifonia/issues) before opening another.
Use fictional examples and remove installation codes, emails, keys, tokens and personal content from screenshots and logs.

### Example Table proposal

> **Topic** · Should we launch the app on Friday?
>
> **Personas** · Product, Engineering, Support and Design.
>
> **Disagreement** · Product wants to meet the promised date.
> Support has fewer people on call over the weekend.
>
> **Expected Synthesis** · When can we open access, and who stops the test if something goes wrong?

[Read the two Rounds and sample Synthesis](src/web/public/examples/polifonia-product-en.pdf).

## Test without an API key

Fork the repository and clone your copy.
From the project root, use the Node.js version in [mise.toml](mise.toml).

```sh
npm ci
node scripts/sandbox.ts
```

The terminal prints the address, test credentials and a link to a long Session.
The server uses a simulated provider and an in-memory database.
Open the root URL to view the site or `/app/` to sign in to the app.
Stopping the sandbox with `Ctrl+C` discards its data.

## Prepare your pull request

1. Create a branch for your change.
   Read the [coding standards](CODING_STANDARDS.md), [design guide](DESIGN.md) and [glossary](GLOSSARY.md).
2. Add a test for the behavior you changed.
   Keep interface copy in [English and Portuguese](src/web/translations.ts).
3. Run the checks below.
   If you changed prompts or models in `src/server/prompts.ts` or `src/server/llm.ts`, also run `npm run eval` and review the report.
   This evaluation uses live models through OpenRouter and may incur charges.
4. Describe the change, link a related issue if applicable and explain what you tested.
   For visual changes, include desktop and mobile screenshots using simulated data.

```sh
npm run typecheck
npm test
npm run build
npm run build:site
```

## Site and documentation

The static site builds to `dist/site`.
Check both languages, reduced motion, Synthesis sources and copying the installation commands.
If the installation changes, update both READMEs alongside the [site commands](src/web/sobre/install.sh).

With Chrome installed and the sandbox running, open another terminal in the project root.
Replace the value of `SESSION_URL` with the full URL printed after `Stress-case Session`, including the `#session/…` fragment.

```sh
SESSION_URL='http://localhost:PORT/app/#session/ID'
node scripts/choir-smoke.ts "$SESSION_URL"
```

| When you change | How to refresh the repository assets |
| --- | --- |
| Scenes, branding or banner titles | `WRITE_BANNERS=only node scripts/choir-smoke.ts "$SESSION_URL"` |
| Samples or print styles | `WRITE_REPORTS=only node scripts/choir-smoke.ts "$SESSION_URL"` |

Inspect the generated files in both languages and include the changed files in your pull request.

[Pull request template](.github/pull_request_template.md) · [MIT license](LICENSE)

## Como contribuir

[Leia o guia completo em português](CONTRIBUTING.pt-BR.md).
