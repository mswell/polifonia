# Pesquisa: "Polifonia" está livre como marca (INPI, USPTO)?

Issue: mswell/polifonia#3 · Data da pesquisa: 2026-10-22

> **Aviso:** levantamento informativo feito em bases públicas, **não é parecer jurídico**. A análise de colidência real (afinidade de produtos/serviços, distintividade, marcas notórias) deve ser feita por um advogado ou agente de PI antes de depositar o pedido. As bases mudam todo dia, e pedidos depositados nos últimos meses podem ainda não aparecer.

## Resposta curta

| Escritório | Classes 9 / 42 | Veredito |
|---|---|---|
| **INPI (BR)** | Nenhum registro ou pedido vivo de "POLIFONIA" em NCL 9 ou 42. Há registros vivos em **NCL 41** (educação/cultura/editora). | **Livre em 9/42, com risco baixo a médio** por causa dos registros em 41 |
| **USPTO (EUA)** | Nenhum registro ou pedido de "POLIFONIA". Os vizinhos fonéticos vivos em 9/42 são **POLYPHONIC** (J&J, medtech) e **POLYPHONE** (PolyAI, SaaS de IA de voz). | **Livre, com risco baixo a médio** (POLYPHONE é o mais próximo em serviços) |
| **WIPO Global Brand Database** | 23 resultados com a palavra "polifonia". **Nenhum em classe 9 ou 42.** | Sem conflito direto encontrado |

## Método

- **INPI** (pePI, pesquisa básica por marca, modo *radical*), consultado diretamente em `https://busca.inpi.gov.br/pePI/servlet/MarcasServletController`. Termos pesquisados: `polifonia`, `polifon`, `polyphonia`, `poliphonia`, `polifonica`/`polifônica`, `polifonic`, `polyphony`. O termo `polyfonia` não retornou resultado (a página veio sem contagem; não verificado).
- **USPTO**: API JSON do novo Trademark Search (`https://tmsearch.uspto.gov`, mesmo backend da UI), consultada por wordmark com curinga: `polifon*`, `polyphon*`, `polyfon*`, `poliphon*`. Também houve uma busca de texto livre por `polifonia` e `polyphonia`.
- **WIPO GBD**: busca "brand name contains 'polifonia'" em https://branddb.wipo.int/en/similarname/results?sort=score%20desc&start=0&rows=100&asStructure=%7B%22boolean%22:%22AND%22,%22bricks%22:%5B%7B%22key%22:%22brandName%22,%22value%22:%22polifonia%22,%22strategy%22:%22Simple%22%7D%5D%7D
- **Não verificado:** EUIPO/TMview. A API do TMview não respondeu daqui, e a GBD não listou nenhuma marca da UE (EUTM) para "polifonia". Isso sugere que não existe, mas falta confirmar em https://www.tmdn.org/tmview/. Também ficou sem busca a variante "POLYPHONY"/"POLYPHONIC" na GBD (só foi feita no USPTO e no INPI).
- Também foram feitas buscas na web, no GitHub (`gh search repos`), em lojas de apps, no Product Hunt e checagem de DNS de domínios.

## INPI (Brasil): processos encontrados

Fonte: pePI INPI, busca radical "polifonia" (16 processos) e "polifon" (29 processos).

### Vivos ou pendentes (os que importam)

| Processo | Marca | Titular | Classe | Situação | Risco p/ Polifonia em 9/42 |
|---|---|---|---|---|---|
| 906999243 | POLIFONIA | Polifonia Educação e Cultura Ltda | NCL 41 | Registro em vigor | **Médio**. A marca é idêntica. Classe 41 (educação/treinamento) não é 9/42, mas o INPI aceita oposição por afinidade se o SaaS for vendido para educação/treinamento. Evite incluir serviços da 41 no depósito. |
| 914916858 | POLIFONIA | Polifonia Educação e Cultura Ltda - ME | NCL 41 | Registro em vigor (concedido em 07/05/2019, segundo a GBD) | Mesmo caso acima (mesmo titular). |
| 917991010 | Editora Polifonia | Débora Luciene Porto Boenavides | NCL 41 | Registro em vigor | Baixo (atua no mercado editorial). |
| 944901590 | Polifonia Idiomas | Ana Luiza Leite Bado | NCL 41 | Pedido de 20/08/2026, aguardando prazo de oposição | Baixo (escola de idiomas). Mostra que o termo continua sendo depositado na 41. |
| 909049580 | POLYPHONIA KHOROS | Cantares Produções Artísticas | NCL 41 | Registro em vigor | Baixo. |
| 942638654 | Polifônica | Rosembergue Pereira de Souza | NCL 41 | Aguardando exame de mérito | Baixo. |
| 933185472 | ORQUESTRA POLIFÔNICA DE FAVELA | Rodrigo Ferreira Machado | NCL 41 | Registro em vigor | Desprezível. |
| 919055125 | POLIPHONIA | Granacer | NCL 33 (bebidas) | Registro em vigor | Desprezível (classe sem afinidade). |
| 919876188 | POLYPHONY DIGITAL | Sony Interactive Entertainment | NCL 9 | Registro em vigor | **Baixo**. Está na classe 9, mas a marca é composta ("Polyphony Digital", estúdio do Gran Turismo) e tem grafia e idioma diferentes. Vale citar por ser de um titular grande. |

### Mortos (só contexto; não bloqueiam)

- 817035559, 818542144 (**NCL 9**), 818521600, 818542306 (**NCL 9**), 823348270: POLIFONIA / POLIFONIA ESTÚDIOS / POLIFONIA RECORDS, da Serrassônica Produtora de Áudio. Todos extintos. Mostram que já existiu "POLIFONIA" na classe 9 e que hoje não existe mais.
- 820441538 / 820441546: POLIFONIA, da Rádio Relógio Federal (classes 38 e 41). Arquivados.
- 830617825: POLIFONIA ELDORADO, da Rádio Eldorado (41). Extinto.
- 830967893 BANDA POLIFONIA, 908486456 POLIFONIA (Sonora, 41, indeferido), 909275300 Polifonia (35, arquivado).
- 913731196: **Polifono**, da Amonati Tecnologia da Informação, **NCL 42**. Extinto. Era o vizinho mais próximo em software e já caiu.
- 906363136: POLIFOND (42), arquivado. 827999666 POLIFONE TELEINFORMATICA (9), extinto.

**Conclusão INPI:** a classe 9 está livre e a classe 42 também. O único ponto de atenção é a **Polifonia Educação e Cultura Ltda**, com dois registros vivos de "POLIFONIA" nominativa em 41 e site em https://polifonia.com.br (Squarespace, título "Polifonia"; o conteúdo não foi detalhado). Uma marca idêntica em classe vizinha pode gerar oposição se o Polifonia for vendido para educação ou cultura. Isso pode ser mitigado com um depósito misto (nome + logotipo) e uma especificação bem delimitada em 9/42.

## USPTO (EUA): registros encontrados

Fonte: API do USPTO Trademark Search (https://tmsearch.uspto.gov).

- **`polifon*` (wordmark):** 2 resultados, nenhum "POLIFONIA".
  - POLIFONIC: serial 99140120, reg. 8173854, **vivo**, IC 25 (roupas), Polifonic Srl (Itália). Risco **desprezível**.
  - THE MYSTERY OF BULGARIAN POLYPHONY: reg. 7128836, vivo, IC 9 (gravações e software de música). Risco **baixo**: marca composta, nicho musical.
- **`polyphonia`:** só POLYPHONIA, reg. 0317061 (Hohner, gaitas, 1934), **morta**.
- **`polyfon*` / `poliphon*`:** POLYFON (MeadWestvaco, IC 1, químico). Sem relevância.
- **`polyphon*`:** 28 resultados. Os vivos e relevantes:

| Serial | Marca | Titular | Classes | Status | Risco |
|---|---|---|---|---|---|
| 99802260 | **POLYPHONE** | PolyAI Ltd (UK) | **IC 42**: SaaS/PaaS de IA conversacional, agentes virtuais de voz, IVR | Pedido vivo, depositado em 04/05/2026 | **Médio**. É o mais próximo: SaaS de IA na classe 42. Por outro lado, "Polyphone" ≠ "Polifonia" em grafia e sentido, e o foco é voz/call center, não painéis de personas. Um examinador nos EUA pode comparar as marcas pela fonética e pela classe. |
| 98293960 | **POLYPHONIC** | Johnson & Johnson | **IC 9, 42**, 35, 44: software cirúrgico/médico | Pedido vivo (2023) | **Baixo a médio**. A classe coincide, mas o campo (saúde/cirurgia) é bem distinto e o titular é grande. |
| 86501497 | POLYPHONIC | Network Music Partners | IC 41 (música) | Registro vivo (5064899) | Baixo. |
| 76635579 / 75982247 / 75983361 | P POLYPHONY DIGITAL / POLYPHONY DIGITAL | Sony | IC 9 (jogos), 16, 28, 41, 42 | Registros vivos | Baixo (marca composta, games). |
| 99440458 | POLYPHONA | Amy Elizabeth Vidor | IC 41 (consultoria educacional) | Registro vivo | Baixo. |

Mortos com algum interesse: POLYPHONIC CAPITAL (IC 36/42, SaaS, abandonado), CLASSWAVE/WIRELESS POLYPHONY (9/42, abandonados), POLYPHONICS (IC 9, cancelado).

**Conclusão USPTO:** não existe "POLIFONIA" no USPTO. Para o mercado dos EUA, o risco vem da família "POLYPHON-", e o caso mais sensível é o **POLYPHONE da PolyAI em 42 (IA conversacional)**. Também há um ponto de distintividade: para um examinador americano, "polifonia" é uma palavra estrangeira cuja tradução ("polyphony") é sugestiva, e não descritiva, para um software de debate entre múltiplas vozes. A doutrina de equivalentes estrangeiros pode levar o examinador a comparar com POLYPHONY e POLYPHONIC.

## WIPO Global Brand Database

Fonte: busca no link acima (23 resultados para "polifonia"). Além dos processos brasileiros já listados:

- POLIFONIA, Espanha: M2965286 (cl. 33), M2066092 e M2737562 (cl. 39). Também POLIFONIA CAFE, N0391898 (cl. 43).
- POLIFONIA, Moldávia: 29134 (cl. 33).
- POLIFONIA, México: 2687465, Instituto Politécnico Nacional (cl. 41), registrado em 2024.
- POLIFONÍA EDITORA, Peru (cl. 16/41), expirado. LA POLIFONIA DELLA SCUOLA ROMANA, Itália (cl. 41).

**Nenhum** desses registros está nas classes 9 ou 42. Não houve resultado de EUIPO, de registro internacional (Madrid) ou dos EUA para "polifonia" (cobertura da GBD não verificada para cada escritório).

## Uso como nome de produto de software (de fato, sem registro)

- **Projeto Polifonia (UE, Horizon 2020, 2021–abr/2024):** é o uso mais conhecido do nome em software. Era um consórcio acadêmico liderado pela Universidade de Bologna e produziu o "Polifonia Ecosystem" (ontologias, datasets e ferramentas open source sobre patrimônio musical europeu) e o Polifonia Web Portal. Fontes: https://polifonia-project.eu/?p=54, https://kmi.open.ac.uk/news/article/881, repositórios em https://github.com/polifonia-project. **Risco:** baixo do ponto de vista de marca, porque não há registro nas classes 9/42 e o projeto encerrou. Mas ele **domina os resultados de busca** (SEO) para "Polifonia" + software/IA, e isso é um problema de descoberta, não jurídico.
- **GitHub (`gh search repos polifonia`):** além do projeto europeu e do próprio `mswell/polifonia`, aparecem projetos pequenos: `Taoshan98/polifonia` ("Polifonia Audio Studio", compositor de áudio para Linux, 1 estrela), `AlexandreCassilhas/prj-polifonia`, `Polifoniaschool/PolifoniaSchool` e `TechMusik/POLIFON-A`. Nenhum é um produto comercial relevante.
- **App stores:** nenhum app "Polifonia" encontrado na busca web. Existe o "PolyFauna" do Radiohead (nome diferente) e um "Polyphono" na App Store (https://apps.apple.com/kz/app/polyphono/id6450939490), um app de música. **Não verificado** diretamente nas lojas (a busca foi indireta, pela web).
- **Product Hunt:** nenhuma listagem encontrada para Polifonia, Polyphonia ou "Polyphonic AI". A busca foi indireta, pela web; o Product Hunt não foi consultado diretamente.
- **Concorrentes de "painel de personas que debatem":** nenhum produto com nome parecido foi encontrado. Os resultados são papers e projetos open source genéricos (ex.: https://arxiv.org/html/2406.19643v3).
- **Domínios** (por DNS, em 2026-10-22):

| Domínio | Situação |
|---|---|
| `polifonia.com` | Resolve para IP de parking (página "polifonia.com") |
| `polifonia.com.br` | Site Squarespace "Polifonia" (provavelmente a escola titular dos registros em 41; não confirmado) |
| `polifonia.ai`, `polifonia.app`, `polifonia.io` | Sem registro A. Isso **não prova** que estão livres para registro (whois não consultado). |

## Recomendações práticas (não jurídicas)

1. **INPI:** depositar "POLIFONIA" em NCL 9 (software baixável) e NCL 42 (SaaS) é viável. Vale considerar marca **mista** e especificação focada em "software de IA para deliberação e análise", sem citar educação ou cultura, para reduzir o atrito com a Polifonia Educação e Cultura (41).
2. **USPTO:** viável, mas com probabilidade real de office action citando POLYPHONE (PolyAI, 42) ou POLYPHONIC (J&J, 9/42) por equivalência de idioma estrangeiro. Pedir um *clearance search* profissional antes de investir em marca nos EUA.
3. Confirmar o **EUIPO/TMview** (não verificado aqui) se houver plano para a Europa.
4. Considerar o problema de SEO causado pelo projeto europeu e ver se um nome composto (ex.: "Polifonia AI") ajuda na descoberta, sem perder a distintividade.
