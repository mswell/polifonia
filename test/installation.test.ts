import { existsSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { samples } from "../src/web/translations.ts";

const read = (file: string) => readFileSync(file, "utf8");

it("installs the public image on localhost with Compose and shows the installation code", () => {
  const commands = read("src/web/sobre/install.sh");
  expect(commands).toContain("https://raw.githubusercontent.com/mswell/polifonia/main/compose.yaml");
  expect(commands).toContain("docker compose up -d --pull always");
  expect(commands).toContain("docker compose logs -f polifonia");
  expect(commands).not.toMatch(/git clone|docker (build|login|run)\b/);
  const compose = read("compose.yaml");
  expect(compose).toContain("image: ghcr.io/mswell/polifonia:1");
  expect(compose).toContain('"127.0.0.1:3000:3000"');
  expect(compose).toContain("./data:/data");
});

for (const language of ["", ".pt-BR"]) {
  it(`keeps the Docker steps in README${language} in sync with the site`, () => {
    const readme = read(`README${language}.md`);
    const commands = [...readme.matchAll(/```sh\n([\s\S]*?)\n```/g)].slice(0, 2).map(match => match[1]);
    expect(commands).toEqual(read("src/web/sobre/install.sh").trim().split(" &&\n\n"));
    const sample = samples[language ? "pt-BR" : "en"].product;
    expect(readme).toContain(sample.question);
    expect(readme).toContain(sample.recommendation[0]);
    expect(readme).toContain("http://localhost:3000/app/");
    expect(readme).toContain(`(CONTRIBUTING${language}.md)`);
  });

  it(`resolves local links and images in the ${language || "English"} community guides`, () => {
    for (const name of ["README", "CONTRIBUTING"]) {
      const file = `${name}${language}.md`;
      for (const [, target] of read(file).matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
        if (!target.startsWith("http")) expect(existsSync(target), `${file} -> ${target}`).toBe(true);
      }
    }
  });
}
