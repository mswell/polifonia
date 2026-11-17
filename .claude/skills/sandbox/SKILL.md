---
name: sandbox
description: Run a throwaway Polifonia with a seeded stress-case Session and screenshot or print it to PDF. Use to see a UI or report change in the real app, check layout at mobile/dark, or reproduce a visual bug the user reported.
---

# Sandbox

1. Start it in the background: `node scripts/sandbox.ts`. Wait for the banner. It prints the URL, the login and the stress-case Session link.
   - In-memory database, the faux provider from `test/helpers.ts` (no key, no cost), admin already created.
   - The seeded Session is the **stress case**: 6 Personas with long names, a long Topic, Markdown in every turn, long Synthesis items. Bugs the user found on real Sessions (overflowing chips, a blank PDF page, raw Markdown) show up here.
   - Vite serves `src/web` with HMR: edits show up without restarting. Restart only after server changes.
   - New Sessions started from the UI work too, with the same scripted replies (`reply` in the script).
2. Capture: `node scripts/shot.ts "<url>" <out.png|out.pdf> [--mobile] [--dark] [--pt] [--pdf]`. Write the output to the scratchpad, then Read it. It signs in by itself and logs page errors.
3. For clicks or forms, write a short script that imports `playwright-core` (a devDependency) and launches `chromium.launch({ channel: "chrome" })`. Copy the sign-in from `scripts/shot.ts`.
4. Stop it with `kill` on the PID you started. Nothing is left on disk.

The user's own instance on `:3000` (`npm start`) serves `dist/web` straight from disk: after `npm run build`, a hard reload (⌘⇧R) shows the change, with no restart. Use it only when the user asks you to look at their data.
