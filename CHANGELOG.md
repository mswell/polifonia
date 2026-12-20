# Changelog

All notable changes to Polifonia. Versions follow [SemVer](https://semver.org).

## Unreleased

- Check each proposed agreement against the latest relevant stance of every Persona.
  Compare withdrawal and continued support in the standard evaluation using fixed turns.

- Require the proposed alternative and timing for each action and condition in a new Synthesis.
  Include both in the saved text and guide human review in Portuguese and English.

- Ask suggested Personas to preserve ambiguous offers, stated relationships and competing interests.
  Show all card fields and add human review questions in Portuguese and English.

- Ask the Table to accept stated facts, show how it calculated savings and keep assumptions explicit.
  Add human review criteria for unsupported balances and contradictory statements in both languages.

- Ask the Synthesis to keep incompatible proposals separate and track changes of position.
  Drop consensus items without a recorded citation for every Persona and guide human review in Portuguese and English.

- Use the cost reported by OpenRouter for each completed response, including zero, and keep catalog estimates as a fallback.

- Require a recorded turn for every action and condition in a new Synthesis.
  Retry once if a citation is missing and flag unsourced recommendations in eval reports.

- Retry Moderator notes once when a field clearly switches away from the Topic’s English or Portuguese, including switches to Spanish.
  If both attempts fail, keep the turns and proceed to Synthesis.

- Explain Session costs, the Spending limit and how to check a Synthesis in both READMEs.

- Check Moderator and Synthesis language alongside turns in eval reports and track human review of each Synthesis.

- Keep the original Table order within each Round when retrying a failed Synthesis.

- Show the recovered Synthesis and final cost when reopening a Session after a successful retry.

- Judge Table balance by what Personas stand to gain or lose.
  Missing roles alone no longer count as evidence of bias in the review instructions.

- Retry Persona turns that clearly switch between English and Portuguese against the Topic, within the existing attempt limit.
  The Session total includes the cost of discarded replies.
- Record each model reply once before checking its content, from Table preparation through Synthesis.
- Ask Personas to state assumptions before calculations and the Synthesis to flag unsupported personal claims and identify missing inputs.

- Collect the five original studies in the [project archive](docs/arquivo/README.md) and link to the prototypes at their original commits.

- Install the public image with Docker Compose from the website or either README.
  New Compose downloads bind to `127.0.0.1:3000` by default and store Sessions in `./data`.
  Existing local builds can keep using their named volume with the [self-hosting guide](docs/self-hosting.md#local-docker-build).

## 1.1.0 - 2026-12-18

- Open the installed app at `/app/` after upgrading. The root URL now shows the public site.
- Migration `0007_personal_connection` adds encrypted, per-account provider connections.
  On upgrade, Polifonia saves the previous database to `/data/backups/pre-1.1.0.db` before applying the migration.
  Keep the existing `POLIFONIA_SECRET` and data directory.
- Optionally set `POLIFONIA_HOST` to choose the server's bind address. Docker Compose requires no new settings.

- Show the Mirante scene, title and description when sharing the public site.

- Use the Polifonia mark as the favicon and correct SVG rendering in two rooms.

- Keep sensitive URLs out of HTTP access logs and exclude local credentials from Git, Docker and Vercel.
- Update Vite and ws and add browser security headers to the static site.

- Follow four Docker setup steps on the public site and copy individual commands or the full installation.
- Align both README quickstarts, localized contribution guides and self-hosting instructions with the installed app.
- Explore four example Tables in English and Portuguese, inspect each Persona’s contributions and download a PDF with the Synthesis and transcript.
- Preview the three animated rooms, compare provider options and find answers and contribution guides on the public site.

- Show a bilingual introduction at `/` with a looping Table conversation, sample Synthesis, GitHub link and Docker setup instructions.
- Keep the installed app at `/app/` and build the public site separately for static hosting on Vercel.
- Show when Synthesis generation begins and keep the conversation moving without a visible countdown.
- Use the Polifonia logo across the app and in report headers.
- Connect a personal ChatGPT plan directly in Admin > Providers on localhost, choose a model for the whole Session, and switch back to installation providers.
- Keep personal authorizations encrypted per account and pause ChatGPT calls when plan usage is unavailable.
- Include the room definitions required by the server in the Docker runtime image.

- Keep the conversation moving without a pause button, even while someone reads an expanded turn.
- Give Table setup a pixel-art action and keep Session history beside it.
- Show the Synthesis as soon as it is ready.
- Advance turns automatically without a skip button and show the turn number during optional replay.
- Preview the three animated rooms at sign-in, switch languages, reveal the password and find account help.
- Choose Mirante 07, Café da Chuva or Farol da Maré after the Table's questions and switch rooms during playback without starting another Session.
- Animate the speakers and rooms on desktop and mobile, with replay, reduced motion and a room animation preference.
- Carry each room into the Synthesis and the A4 report, with illustrated covers, positions by Round and links to optional transcripts.

- Adopt the Sala de Coro V3 layout and motion on desktop and mobile, with separate Table review, questions and Session start.
- Add a round-table view, confirmation before ending a debate, Session history and source previews with links to the transcript.
- Keep preparation on local models when local mode is selected and report an error if none are available.

## 1.0.0 — 2026-11-20

- First release: Personas, Tables, live Sessions with a Spending limit, Synthesis and export,
  built-in Tables, suggestions, accounts and admin, pt-BR and en.
- The Table can ask up to 3 questions before the Session starts.
- Print / Save as PDF gives an editorial report of the Synthesis; Markdown and copy export too.
- Ended Sessions can be deleted.
- Needs `POLIFONIA_SECRET`; see [self-hosting](docs/self-hosting.md) for the other variables.
