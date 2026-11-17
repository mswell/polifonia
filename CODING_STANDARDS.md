# Coding standards

Judgement calls for review. Mechanical rules live in checks instead (`test/ui-rules.test.ts`, `npm run typecheck`); add a new mechanical rule there, not here.

Visual tokens, type and components: `DESIGN.md`. Domain terms: `GLOSSARY.md`.

## Interface

- **Model text goes through `md()`** (`src/web/lib/markdown.tsx`) wherever it appears on screen: turns, Moderator summaries, Synthesis items, side panel. Models write light Markdown; printed raw, the `**` shows.
- **Mono is for data only**: model ids, costs, counts, codes, URLs. Human text (names, Topics, labels, model prose) uses the sans faces, even when it sits next to data.
- **Layouts survive the stress case**: 6 Personas, Persona names over 50 characters, a Topic over 200, long Synthesis items. Long text wraps or truncates with the full value in `title`; nothing overflows its box. Printed pages have no fixed heights that a long Topic can push onto an empty page. Check UI changes against the stress-case Session from the `sandbox` skill, at desktop, mobile and PDF.
- **Controls come from `src/web/components/ui`** or match them: no OS-default widgets that break the look (`<select>` is enforced by the check; a native `confirm()` in `src/web/admin/Accounts.tsx` is the known exception still to replace).
- **Every string the person reads is in `src/web/translations.ts`**, in both languages.
