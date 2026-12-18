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
    fontFamily: "Space Grotesk Variable, system-ui, sans-serif"
    fontSize: "3.375rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Space Grotesk Variable, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
  title:
    fontFamily: "Space Grotesk Variable, system-ui, sans-serif"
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
components:
  button-primary-dark:
    backgroundColor: "{colors.voice-dark}"
    textColor: "{colors.stage-dark}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "8px 16px"
  button-primary-light:
    backgroundColor: "{colors.voice-light}"
    textColor: "{colors.stage-light}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "8px 16px"
  button-secondary-dark:
    backgroundColor: "{colors.raised-dark}"
    textColor: "{colors.voice-dark}"
    rounded: "{rounded.pill}"
    height: "36px"
    padding: "8px 16px"
  card-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.voice-dark}"
    rounded: "{rounded.panel}"
    padding: "{spacing.card}"
  input-dark:
    backgroundColor: "{colors.raised-dark}"
    textColor: "{colors.voice-dark}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "4px 12px"
  menu-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.voice-dark}"
    rounded: "{rounded.xl}"
    padding: "6px"
  speech-bubble-dark:
    backgroundColor: "{colors.surface-dark}"
    textColor: "{colors.voice-dark}"
    rounded: "{rounded.bubble}"
    padding: "10px 16px"
---

# Design System: Polifonia

## Overview

### Mirante 07, Café da Chuva e Farol da Maré

A [jornada no Doop](https://doop.design/c/q-8JUxyXxZ/proto?page=GB4oTR70_z) e os [relatórios A4](https://doop.design/c/q-8JUxyXxZ/proto?page=-lRDhMlyKh) orientam as telas de Sessão.
Os cenários, os seis avatares e os ícones ficam em `src/web/rooms/art`.
As cores da interface e as variações da Síntese ficam em `src/web/rooms/journey.css`.

A sala inicial pertence à Sessão.
O navegador lembra a última troca por Sessão.
A troca de sala preserva rodada, fala e estado de reprodução.
A marca do login, com quatro barras coloridas e o nome polifonia, aparece em todas as páginas, inclusive no debate em telas pequenas.
A apresentação em `/` estende a paisagem do Mirante até as bordas da página e permite explorar quatro Sessões de exemplo sem login ou chamadas a modelos.
Cada Tema apresenta a Síntese em papel claro, com fontes que abrem a fala da Rodada correspondente.
O PDF reúne a Síntese e a transcrição das duas Rodadas no idioma escolhido.
A prévia das salas mantém as Personas da Mesa selecionada.
A instalação pública mostra quatro etapas numeradas, com navegação vertical no desktop e horizontal no celular.
O terminal permite copiar uma etapa ou todos os comandos.
As capas dos guias no GitHub usam a marca, os títulos e as salas do site no idioma do documento.
As quatro Personas alternam falas enquanto a Mesa está visível e o navegador permite animações.
O app instalado fica em `/app/`.
Na leitura, a cena e o painel de fala ficam lado a lado no desktop e empilhados no celular.
O painel acompanha a fala longa sem deslocar a página, respeitando a preferência por movimento reduzido.
As falas avançam automaticamente, sem botão de pausa ou contagem regressiva, inclusive com movimento reduzido.
Ao abrir uma fala completa, o texto escolhido permanece no diálogo enquanto a conversa segue ao fundo.
O painel avisa quando o servidor começa a gerar a Síntese e abre o resultado assim que fica pronto.
Em “Rever debate”, o painel indica a posição da fala na conversa e volta à Síntese no fim da reprodução.

A interface mantém a base da Sala de Coro.

Cada cadeira identifica uma Persona por nome, cor e personagem.
A mesma identidade acompanha a preparação, a fala, as fontes e o relatório.

O resto é contido de propósito.
As superfícies são planas e escalonadas por tom, com bordas finas e cantos generosos.
A tipografia faz a hierarquia.
A Space Grotesk destaca títulos e nomes na Sala de Coro.
A DM Sans carrega a leitura.
A JetBrains Mono anota o lado técnico (modelo, custo) em voz baixa, como a partitura ao lado da música.
O escuro é o palco principal, e o claro é a mesma sala com as luzes acesas.

A densidade é de conversa, não de painel de controle. Os balões de fala, os cartões de Persona e a Síntese pedem leitura, então há espaço para respirar.

**Key Characteristics:**
- O palco é neutro, e a cor vem só das Personas e do gradiente formado por elas.
- Cada Persona é identificada por forma + cor, nunca só por cor.
- Superfícies planas por tom, sem sombra estrutural.
- Cantos macios: painéis de 22px e controles em pílula.
- Três vozes tipográficas: display para nomear, sans para ler, mono para anotar.

## Colors

Uma paleta de cinzas quase sem matiz, onde seis cores saturadas são reservadas às Personas.

### Primary
- **As Seis Vozes** (`seat-coral`, `seat-sky`, `seat-violet`, `seat-amber`, `seat-mint`, `seat-rose`): a cor de cada cadeira da Mesa, atribuída por posição (`--seat-0` a `--seat-5`). Aparecem no Glyph, na faixa de 4px no topo do cartão de Persona, no nome dentro do balão de fala, nos pontos de "digitando" e na faixa do topo de cada lado de "Onde discordam". No claro elas são mais saturadas e escuras, para manter o contraste sobre o papel. Como **texto** (nome no balão, chips do impresso), a cor da cadeira vai misturada à Voz (`color-mix(in srgb, <seat> 55%, var(--foreground))`), para passar AA também no âmbar e no menta.
- **O Acorde** (`--gradient`: coral → âmbar → menta → céu): as vozes juntas. Ele só aparece em três lugares: o contorno da caixa do Tema, o título "Qual é o Tema?" e o medidor de gasto.

### Neutral
- **Palco** (`stage-dark` / `stage-light`): o fundo da página.
- **Superfície** (`surface-dark` / `surface-light`): cartões, painéis laterais, balões e menus.
- **Relevo** (`raised-dark` / `raised-light`): botões secundários, hover de item e fundo de campo no escuro.
- **Fio** (`hairline-dark` / `hairline-light`): todas as bordas e divisores.
- **Voz** (`voice-dark` / `voice-light`): o texto principal e o botão primário.
- **Sussurro** (`whisper-dark` / `whisper-light`): texto secundário, rótulos, metadados em mono e placeholders.
- **Alarme** (`alarm-dark` / `alarm-light`): só para erros e ações destrutivas. Não é a cor de uma Persona, mesmo parecida com o coral.

### Named Rules
**The Palco Neutro Rule.** Nenhum elemento de interface (botão, link, foco, seleção) usa uma cor de Persona ou o gradiente. Se algo tem cor e não é uma Persona nem o Acorde, está errado.

**The Cadeira Rule.** A cor de uma Persona é dada pela cadeira dela na Mesa (`seat % 6`), nunca escolhida à mão. A mesma cadeira tem a mesma cor e a mesma forma em todas as telas da Sessão.

## Typography

**Display Font:** Space Grotesk Variable (com system-ui)
**Body Font:** DM Sans Variable (com system-ui)
**Label/Mono Font:** JetBrains Mono Variable (com ui-monospace)

**Character:** a Space Grotesk diferencia os títulos do texto das falas.
A DM Sans é geométrica e calma para ler, e a JetBrains Mono marca o que é dado técnico.

### Hierarchy
- **Display** (700, 2.25rem no celular e 3.375rem no desktop, 1, -0.025em): o título "Qual é o Tema?" do Início.
Uma vez por tela, no máximo.
- **Headline** (700, 1.5rem): títulos de seção (Admin, Personas, cabeçalhos da Síntese).
- **Title** (700, 1rem, Space Grotesk): nomes de Persona, de Mesa e de cartão.
- **Body Lead** (400, 1.25rem, 1.375): o texto do Tema dentro do composer.
- **Body** (400, 0.875rem): o texto padrão, inclusive os Interesses e os formulários.
- **Leitura** (400, 0.9375rem, 1.625): as falas e os itens da Síntese, o texto que se lê de ponta a ponta. Classe `text-reading`.
- **Label** (400, 0.75rem, mono): modelo, fornecedor, custo e ids técnicos. Sempre na cor Sussurro.

### Named Rules
**The Partitura Rule.** Todo dado técnico (nome de modelo, custo em US$, id `provedor/modelo`) é JetBrains Mono em 0.75rem e na cor Sussurro. Texto humano nunca é mono.

## Layout

No desktop, o cenário fica ao lado da fala e dos controles.
Até 900px, ele aparece acima deles.
A escolha de sala passa de três colunas para três linhas com miniaturas à esquerda.

- **Leitura:** balões de fala e a faixa do Moderador têm no máximo 620px de largura.
- **Grades de cartões** (Personas e Mesas prontas): uma coluna no celular e duas a partir de 640px, com 12px de vão.
- **Toque** (`pointer: coarse`): todo controle pequeno ganha uma área de toque de 44px pela classe `.hit`, sem mudar o visual. Itens de menu e linhas de lista crescem de verdade (`pointer-coarse:py-2.5`), para que a área de um não invada a do vizinho. Campos têm 16px de fonte abaixo de `md`, para o iOS não dar zoom.
O PDF usa capa escura e páginas claras com a paleta da sala escolhida.
Cada seção pode ocupar mais de uma folha.
As referências apontam para as falas quando a transcrição está incluída.

## Elevation & Depth

O sistema é plano. A profundidade vem de camadas de tom (Palco → Superfície → Relevo) separadas por um fio de 1px, nunca de sombra. A única exceção estrutural são os menus flutuantes: Superfície com borda e a `shadow-md` do shadcn, porque eles flutuam sobre o conteúdo. A única luz da interface é o halo do Glyph: um anel de 4px da cor da Persona a 18%, mais um brilho difuso de 24px. A intensidade do brilho sobe no escuro (`--glow` 0.45) e desce no claro (0.25).

### Shadow Vocabulary
- **Halo da Voz** (`box-shadow: 0 0 0 4px color-mix(in srgb, <seat> 18%, transparent), 0 0 24px color-mix(in srgb, <seat> calc(var(--glow) * 100%), transparent)`): só no Glyph da Persona que fala (balão, cartão, painel). Glyphs pequenos de autoria e de escalação (≤18px: fontes da Síntese, elenco das Mesas, exemplos do Início) vão sem halo.

### Named Rules
**The Só as Vozes Brilham Rule.** Sombra e brilho são privilégio das Personas. Cartões, painéis, botões e o composer ficam planos. Se precisar destacar, use borda (`foreground/40` no hover) ou tom, não sombra.

## Shapes

Cantos macios e generosos em todo lugar. A escala vai do controle pequeno ao painel grande:
- **Pílula (9999px):** botões de ação do fluxo e gatilhos de seleção inline.
- **Painel (22px, `rounded-panel`):** cartões e colunas.
- **Balão (20px, `rounded-bubble`):** a fala, com o canto inferior esquerdo em 6px, apontando para quem falou.
- **Composer (24px):** a caixa do Tema, com 2px de contorno em gradiente.
- **Menus (16px):** com itens de 12px dentro.
- **Campos de formulário (8px).**

As bordas são sempre de 1px. A exceção é a provocação do Moderador, numa faixa com borda tracejada (`foreground/60`). Ela não pertence a nenhuma Persona, por isso não tem cor.

## Components

### Buttons
- **Character:** macios e contidos. Na tela, o texto pesa mais que a forma.
- **Shape:** a forma vem da variante do `Button`, sem `rounded-*` na chamada. Primary, secondary, outline e destructive são pílula (Montar a Mesa, Começar Sessão, Salvar como Mesa). Ghost usa 8px (Trocar, Salvar Persona, Editar). Sem sombra em nenhuma variante.
- **Primary:** o fundo é a cor Voz e o texto é a cor Palco. É branco no escuro e preto no claro. Há só um por área de ação.
- **Secondary:** fundo Relevo e texto Voz.
- **Ghost:** transparente, com fundo Relevo no hover.
- **Hover / Focus:** no hover, a opacidade do fundo cai para 90%. No foco, aparece o contorno único do app: 2px na cor `ring`, afastado 2px. Desabilitado fica a 50% de opacidade.

### Cards / Containers
- **Corner Style:** 22px.
- **Background:** Superfície, com borda Fio.
- **Shadow Strategy:** nenhuma (ver Elevation & Depth).
- **Internal Padding:** 16px. Na Síntese e no Admin, 20px.
- **Cartão de Persona:** uma faixa de 4px na cor da cadeira no topo, o Glyph de 30px, o nome em Title, o papel em Sussurro, o Interesse em Body, o modelo e o custo em Label, e as ações ghost.
- **Cartão selecionável** (Mesa pronta): no hover, a borda vai para `foreground/40`. Quando selecionado (`aria-pressed`), a borda fica na cor Voz.
- **Lado da divergência** (Síntese): cartão de 16px com a mesma faixa de 4px no topo, na cor da cadeira de quem sustenta aquele lado.

### Inputs / Fields
- **Style:** 36px de altura, raio de 8px e fundo transparente. A borda é o token `--input` (`#8a8a90` no claro, `#646469` no escuro), mais forte que o Fio para passar 3:1 (WCAG 1.4.11). No escuro, o fundo é Relevo a 30%.
- **Focus:** a borda vira `ring`, mais o contorno único do app (2px `ring`, afastado 2px).
- **Composer do Tema:** um textarea sem borda em Body Lead, dentro de um cartão de 22px envolto por 2px de gradiente. No foco, o gradiente engrossa para 3px e o cartão ganha o contorno único do app (2px `ring`, afastado 2px), como todo campo de texto em foco.

### Seleção (menu)
- **Gatilho inline** (Mesa no composer): pílula de 32px com borda Fio, o rótulo da escolha e um chevron de 14px em Sussurro.
- **Gatilho de formulário** (modelos, provedor): a mesma caixa do Input, com 36px e raio de 8px. O preço fica em Sussurro à direita.
- **Lista:** Superfície com raio de 16px e itens de 12px. O item escolhido tem um ponto de rádio, e o foco usa o fundo Relevo. Grupos com rótulo em Sussurro e um separador.
- **Nunca `<select>` nativo:** ele quebra o palco no escuro.

### Navigation

A barra superior dá acesso ao Início, às Sessões, às Mesas e às Personas.
O menu da conta reúne idioma, aparência, animações das salas, administração e saída.

### Glyph da Persona (signature)
É a assinatura do sistema: um círculo na cor da cadeira, com a forma em `#111` no centro e o Halo da Voz. O tamanho padrão é 36px, com 30px nos cartões, e a forma ocupa 42% do diâmetro. O Glyph é decorativo (`aria-hidden`), porque o nome da Persona sempre o acompanha em texto.

### Balão de fala
Na Sessão ao vivo, cada fala é um balão de Superfície com raio de 20px e o canto inferior esquerdo em 6px, até 620px de largura. Ao lado vai o Glyph. O nome da Persona vem na cor dela, e o modelo e o custo em Label. Quem ainda vai falar mostra três pontos na cor da cadeira, saltando em sequência (`typing-hop`, 1s, defasagem de 0.15s).

### Faixa do Moderador
Fica entre as Rodadas: uma faixa de raio de 18px, com borda tracejada `foreground/60` e fundo `foreground/5`. Tem até 620px e fica centralizada. Não tem cor de Persona.

## Motion

O Mirante anima a iluminação, o Café anima chuva, vapor e o gato, e o Farol anima o feixe de luz, o barco e a maré.
O mapa do Farol acende conforme entram as falas.
Os efeitos de cena ficam em `src/web/rooms/scene.css` e param na impressão ou quando a pessoa prefere movimento reduzido.
Os controles de leitura continuam disponíveis.
- **Digitando:** três pontos na cor da cadeira, saltando em sequência (`typing-hop`, 1s, defasagem de 0.15s).
- **Fala chegando:** o balão sobe 6px e aparece (`turn-in`, 280ms), no lugar dos pontos.
- **Síntese chegando:** o momento para o qual a Sessão inteira trabalha. Sobe 14px e aparece (`synthesis-in`, 520ms).
- **Menus:** crescem a partir do gatilho, de 96% para 100%, em 160ms (`menu-pop`), e somem em 100ms.
- **Curva:** `cubic-bezier(0.16, 1, 0.3, 1)` nas entradas, sem bounce. A saída é sempre mais rápida que a entrada.
- **Movimento reduzido** (`prefers-reduced-motion: reduce`): nada se desloca. Os pontos pulsam só em opacidade (`typing-breathe`, 1.6s), as entradas viram fade, e o salto até a fonte de uma conclusão é instantâneo.

## Do's and Don'ts

### Do:
- **Do** dar cor só a Personas (`--seat-N`) e ao Acorde (`--gradient`), conforme The Palco Neutro Rule.
- **Do** acompanhar toda cor de Persona da forma dela (▲ ● ◆ ■ ⬟ ★), para quem não distingue cores.
- **Do** usar pílula nas ações do fluxo e 22px nos cartões e painéis.
- **Do** escrever modelo, custo e ids em JetBrains Mono 0.75rem na cor Sussurro.
- **Do** usar os primitivos Radix/shadcn de `src/web/components/ui` para menus, seleções e diálogos, com a pele do sistema.
- **Do** testar toda tela nos dois temas: o claro tem cores de Persona próprias, mais saturadas.

### Don't:
- **Don't** usar `<select>` nativo nem qualquer controle com o visual do sistema operacional.
- **Don't** pôr sombra em cartões, painéis, botões ou no composer. Só o Glyph brilha.
- **Don't** usar uma cor de Persona ou o gradiente em botão, link, foco ou estado de interface.
- **Don't** usar o gradiente fora dos três lugares: contorno do Tema, título do Início e medidor de gasto.
- **Don't** escolher a cor de uma Persona à mão: ela vem da cadeira.
- **Don't** escrever texto humano em mono, nem dado técnico em DM Sans.
