---
name: Polifonia
description: Uma Mesa de Personas de IA que debatem o seu Tema e entregam uma Síntese.
colors:
  stage-dark: "#0b0b0c"
  surface-dark: "#151517"
  raised-dark: "#1f1f22"
  hairline-dark: "#2a2a2e"
  voice-dark: "#ededee"
  whisper-dark: "#8e8e95"
  stage-light: "#f3f3f1"
  surface-light: "#ffffff"
  raised-light: "#eeeeeb"
  hairline-light: "#e2e2de"
  voice-light: "#141416"
  whisper-light: "#6a6a70"
  alarm-dark: "#ff7a6e"
  alarm-light: "#c8342a"
  seat-coral-dark: "#ff7a6e"
  seat-sky-dark: "#4cc3ff"
  seat-violet-dark: "#b49bff"
  seat-amber-dark: "#ffcf4a"
  seat-mint-dark: "#3fe0c0"
  seat-rose-dark: "#ff8fd1"
  seat-coral-light: "#ff5a4e"
  seat-sky-light: "#1f9cf0"
  seat-violet-light: "#8b5cf6"
  seat-amber-light: "#f5a400"
  seat-mint-light: "#14b89a"
  seat-rose-light: "#e0559f"
typography:
  display:
    fontFamily: "Bricolage Grotesque Variable, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.05em"
  headline:
    fontFamily: "Bricolage Grotesque Variable, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
  title:
    fontFamily: "Bricolage Grotesque Variable, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  body-lead:
    fontFamily: "DM Sans Variable, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.375
  body:
    fontFamily: "DM Sans Variable, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  reading:
    fontFamily: "DM Sans Variable, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.625
  label:
    fontFamily: "JetBrains Mono Variable, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  bubble: "20px"
  panel: "22px"
  composer: "24px"
  pill: "9999px"
spacing:
  gutter: "14px"
  card: "16px"
  card-roomy: "20px"
---

# Visual Identity: Polifonia

> Fonte canônica detalhada: `DESIGN.md` e `src/web/index.css`.

## Overview
**Creative North Star: "A Sala de Coro"**

Polifonia é várias vozes soando juntas sem se confundir. A interface é a sala: um palco silencioso, neutro, quase sem cor, que recua para que cada Persona seja ouvida com seu próprio timbre visual — uma cor e uma forma (`▲ ● ◆ ■ ⬟ ★`). Quando as vozes se juntam, formam o gradiente *O Acorde*. O modo escuro é o palco principal; o modo claro é a mesma sala com as luzes acesas. A densidade é de conversa e leitura, não de painel de controle.

**Rejeições visuais confirmadas:** sem controles nativos de SO (`<select>`), sem sombras estruturais em cards/botões/composer, sem gradientes decorativos fora dos 3 lugares permitidos, sem cores de Persona em elementos genéricos de UI.

## Colors
- **Neutros (Palco / Superfície / Relevo / Fio / Voz / Sussurro):** escala de cinzas quase sem matiz no escuro (`#0b0b0c` → `#151517` → `#1f1f22` → `#2a2a2e`, texto `#ededee` / `#8e8e95`) e no claro (`#f3f3f1` → `#ffffff` → `#eeeeeb` → `#e2e2de`, texto `#141416` / `#6a6a70`).
- **Alarme (`#ff7a6e` dark / `#c8342a` light):** exclusivo para erros e ações destrutivas.
- **As Seis Vozes (`seat-0` a `seat-5`):** Coral, Sky, Violet, Amber, Mint, Rose (versões próprias mais saturadas/escuras no tema claro). Como texto, sempre misturadas à Voz (`color-mix(in srgb, <seat> 55%, var(--foreground))`) para garantir WCAG AA.
- **O Acorde (`--gradient`: coral → âmbar → menta → céu):** permitido **somente** em três lugares: contorno do composer do Tema, título "Qual é o Tema?" e medidor de gasto.

### Named Rules
- **The Palco Neutro Rule.** Nenhum elemento de interface (botão, link, foco, seleção) usa cor de Persona ou o gradiente.
- **The Cadeira Rule.** A cor e a forma de uma Persona vêm da cadeira (`seat % 6`), nunca de escolha manual.

## Typography
- **Display / Headline / Title:** `Bricolage Grotesque Variable` (800 no Display `-0.05em`, 700 em Headline/Title).
- **Body / Body Lead / Reading:** `DM Sans Variable` (400; `text-reading` em `0.9375rem` / `1.625` para falas e Síntese).
- **Label / Mono:** `JetBrains Mono Variable` (`0.75rem`, sempre na cor Sussurro).
- **Named Rule — The Partitura Rule:** todo dado técnico (modelo, custo em US$, id `provedor/modelo`) usa JetBrains Mono `0.75rem` em Sussurro. Texto humano nunca usa mono.

## Elevation, Shapes & Layout
- **Profundidade:** sistema plano por camadas de tom separadas por fio de `1px`. Exceção estrutural: menus flutuantes (`shadow-md`).
- **Named Rule — The Só as Vozes Brilham Rule:** sombra e brilho pertencem apenas ao Glyph de Persona (`>18px`, Halo da Voz). Cards, painéis, botões e composer são planos; destaque vem de borda (`foreground/40`) ou tom.
- **Formas:** pílula (`9999px`) para ações primárias/secundárias/outline/destructive e triggers inline; `22px` (`rounded-panel`) para painéis/cartões; `20px` (`rounded-bubble`) para balões; `24px` para o composer; `16px` para menus; `8px` para inputs e botões ghost.
- **Layout atual (`src/web/Shell.tsx`):** barra superior com wordmark + navegação em pílula flutuante + menu do usuário; estágio central focado (`max-w-[1440px]`, e quando há `aside` de Sessão, grade `lg:grid-cols-[360px_1fr]`). Leitura de falas e Moderador limitada a `620px`. Área de toque mínima de `44px` em `pointer: coarse` (`.hit`).
- **Movimento:** CSS puro em `src/web/index.css` (`typing-hop`, `turn-in`, `synthesis-in`, `menu-pop`) com curva `cubic-bezier(0.16, 1, 0.3, 1)` e fallback completo em `prefers-reduced-motion: reduce`.

## Logo & Assets
- **Wordmark atual (em uso em `src/web/Shell.tsx`):** `polifonia` em minúsculas, `Bricolage Grotesque Variable`, peso `800`, `tracking-tight`, na cor Voz.
- **Arquivos vetoriais / ícone / favicon:** `TBD` — ainda não existem arquivos SVG/PNG oficiais de marca no repositório. Não inventar símbolo sem aprovação.

## Photography & Illustration Direction
- `TBD` — o produto não usa fotografia nem ilustrações decorativas na interface; o elemento visual assinatura é o **Glyph da Persona** (círculo na cor da cadeira + forma geométrica em `#111` + Halo da Voz).
