# Board executivo

> Abrir operação no Chile no próximo ano ou dobrar a aposta no Brasil? Empresa de software de gestão para clínicas, R$ 40 milhões de receita anual, lucrativa, 18 meses de caixa.

## Personas

- **CEO** (claude-opus-5.5): Lidera a empresa e responde ao conselho. Interesse: Seu mandato e seu bônus dependem de mostrar crescimento e uma tese de expansão; perde se a empresa parecer parada.
- **CFO** (gpt-5.6-sol): Cuida de caixa, margem e captação. Interesse: É cobrado se o caixa encurtar ou se a próxima rodada vier com valuation pior; cada aposta sai do runway dele. Cético, pensa em caixa, pede número antes de opinião.
- **COO** (gemini-4-argon): Responde pela operação e pela entrega ao cliente. Interesse: Qualquer expansão vira contratação, processo e suporte no time dele; é ele quem leva a culpa se o NPS cair.
- **Jurídico** (deepseek-v4-pro-0813): Cuida de contratos, regulação e passivos. Interesse: Responde pessoalmente se a empresa entrar num país sem entender regra fiscal, trabalhista e de dados de saúde.
- **Advogado do diabo** (claude-opus-5.5): Existe para atacar a tese dominante da Mesa. Interesse: Ganha credibilidade quando acha a falha que todos ignoraram; perde se concordar com a maioria sem lutar.

# Síntese

## Consensos

- Nenhum contrato com cliente chileno e nenhum processamento de dados reais antes de uma due diligence jurídica focada de 90 dias. O Jurídico reduziu sua exigência original de seis meses para esse prazo. _(CEO r3, CFO r3, COO r3, Jurídico r3, Advogado do diabo r3)_
- Sem country manager, escritório ou contratação permanente na fase inicial. O CEO cedeu nesse ponto. _(CEO r3, CFO r3, Jurídico r3, Advogado do diabo r3)_
- O suporte em espanhol não pode ser absorvido pelo CS brasileiro. A responsabilidade fica com um parceiro ou com contratação à parte. _(CEO r3, COO r3, Advogado do diabo r2)_
- Brasil e Chile devem disputar capital sob os mesmos gates de payback e ROIC. O COO não aderiu explicitamente. _(Advogado do diabo r2, CEO r3, CFO r3)_
- O desembolso deve ser escalonado e condicionado a resultados, liberado por mês ou por trimestre. _(CEO r3, CFO r3, Jurídico r3)_

## Divergencias

- Teto do piloto. CEO: R$ 2 mi em 12 meses. Jurídico e Advogado do diabo: R$ 1,5 mi, este último já incluindo o squad de localização. COO: R$ 1 mi. CFO: R$ 750 mil em 6 meses. Argumento mais forte do CEO: um teste subfinanciado e remoto gera falso negativo. Argumento mais forte do CFO: sem conhecer o burn, qualquer teto é arbitrário. _(CEO r2, CEO r3, CFO r3, COO r3, Jurídico r3, Advogado do diabo r3)_
- Modelo de venda. O CEO e o Jurídico (este condicionado ao parecer) aceitam vendedor PJ. O Advogado do diabo exige EOR, porque um PJ com subordinação pode ser requalificado como vínculo empregatício. O COO só aceita revenda 100% via parceiro integrador que assuma N1/N2. O CFO admite PJ apenas se o parecer trabalhista validar o desenho. _(CEO r3, Jurídico r3, Advogado do diabo r3, COO r3, CFO r3)_
- Isolamento do roadmap. CFO: a capacidade é isolável com limite de horas atribuídas ao P&L chileno. COO: isso é ficção, porque os chamados de faturamento e SII escalam para o N3 no Brasil. O custo estimado também diverge: 2 engenheiros por 4 meses segundo o CEO, contra 2 a 3 devs por 6 meses segundo o Advogado do diabo. _(CFO r2, COO r3, CEO r2, Advogado do diabo r2)_
- Reversibilidade. CEO: o legado de clientes se resolve com cláusula de descontinuação, aviso de 6 meses e exportação de dados. COO: não se desliga um cliente ativo. CFO: um piloto iniciado antes da due diligence cria obrigações que não somem quando o orçamento é cortado. _(CEO r3, COO r2, CFO r3)_
- Critério de mudança em 6 meses. CEO: encerra com menos de 10 clínicas ou payback acima de 24 meses. Advogado do diabo: encerra com menos de 8 clínicas ou CAC acima de 2x o do Brasil. CFO: só expande com 25 clínicas, payback abaixo de 18 meses, margem acima de 70% e retenção de 90%. Jurídico: 10 clientes, churn zero e nenhuma notificação regulatória. COO: o Brasil precisa antes atingir onboarding em 7 dias com NPS acima de 60. _(CEO r3, Advogado do diabo r3, CFO r3, Jurídico r3, COO r3)_
- Retorno da automação no Brasil. O COO a apresenta como custo evitado de 25 contratações. O CEO e o Advogado do diabo apontam que não há baseline. O Advogado do diabo propõe financiar o onboarding primeiro e vender no Chile apenas pelo fluxo automatizado. _(COO r3, CEO r3, Advogado do diabo r3)_

## Riscos

- A lei chilena de dados de saúde se aplica mesmo sem presença física. Um piloto remoto pode acumular passivo regulatório antes de qualquer gate. _(Jurídico r2)_
- O Brasil pode ser afetado por queda de NPS, aumento de SLA e churn caso o suporte chileno escale para o time brasileiro. _(COO r1, COO r3)_
- Toda a receita está concentrada em uma única moeda e sob um único regulador, enquanto o CAC sobe no Brasil diante dos consolidadores. _(Advogado do diabo r1, CEO r1)_
- Verbas rescisórias de uma estrutura local podem superar o teto do piloto. _(Jurídico r2)_

## Perguntas em aberto

- Qual é o burn real? "Lucrativa" é compatível com 18 meses de caixa? O CEO prometeu trazer o fluxo operacional auditado. _(CFO r1, Advogado do diabo r1, CEO r2)_
- Qual é o payback, o churn e a margem atuais do Brasil, que servirão de baseline para os gates? _(Advogado do diabo r2, CFO r2)_
- O Jurídico aceitaria um parceiro como controlador local? A pergunta foi feita pelo CEO e não teve resposta. _(CEO r3)_

## Nao verificado

- Payback de 18 meses do CAC brasileiro. _(Advogado do diabo r2)_
- Ganho de R$ 3 mi/ano, redução da ativação de 30 para 7 dias e 25 contratações evitadas. _(COO r2, COO r3)_
- Vigência plena da Ley 21.719 em dezembro de 2026. _(Advogado do diabo r3)_
- Alcance extraterritorial da Lei 19.628. _(Jurídico r2)_
- No Chile, ticket maior, menor inadimplência e ganho de múltiplo por operar em vários países. Country manager abaixo de R$ 1 mi/ano. _(CEO r1, CEO r2)_

## Recomendacao

- Não decidir teto nem modelo de venda agora. Primeiro, obter o fluxo de caixa operacional dos últimos 12 meses e a baseline brasileira de payback e churn. Em seguida, iniciar a due diligence de 90 dias, com descoberta comercial usando apenas dados sintéticos. Depois, aplicar os mesmos gates aos dois mercados e decidir entre PJ, EOR e revenda com base no parecer trabalhista. As divergências sobre teto, isolamento do roadmap e critério de corte continuam abertas e devem ser resolvidas com esses dados, não por acomodação. _(CFO r3, Advogado do diabo r2, CEO r2, Jurídico r3, COO r3)_


# Transcrição

**CEO** (rodada 1): I'm working out the growth thesis from the CEO's perspective, leaning toward opening Chile with a concrete plan. I'm drafting in Portuguese within 200 words, with arguments on market size, digitization, the Fonasa/Isapres regulation, currency exposure, LatAm gateway potential, and the multi-country valuation multiple. I also need to address risk through a phased rollout and capped budget, and keep the 18-month cash runway in view.

I'm noting that Chile is about 20 million people with high per-capita health spending and strong SaaS adoption, without overstating any precise figures. I'm thinking of proposing a pilot with a capped budget of roughly R$ 4–5 million, around 10% of revenue, with clear kill criteria, while Brazil stays the core.

**Posição inicial: abrir o Chile no próximo ano, com orçamento limitado e critérios claros de saída.**

Brasil continua sendo o motor, mas "dobrar a aposta" num mercado onde já somos lucrativos tende a gerar retorno decrescente: o custo de aquisição sobe à medida que disputamos clínicas que já usam concorrentes locais. Crescer só no Brasil nos posiciona como player nacional de nicho, o que limita o múltiplo numa futura rodada ou venda. Uma empresa com receita em dois países conta outra história para investidores.

Por que o Chile:
- **Ticket maior e menos inadimplência.** Clínicas privadas chilenas operam num mercado de saúde mais formalizado (Isapres) e com maior gasto per capita.
- **Cultura de SaaS madura** e ambiente regulatório previsível, com menos fricção fiscal que o Brasil.
- **Porta de entrada para a América Latina hispânica.** O produto em espanhol vale depois para Peru e Colômbia.

Para o risco de caixa, minha proposta:
- **Teto de R$ 4–5 milhões** em 12 meses, cerca de 10–12% da receita, sem comprometer o runway.
- **Entrada enxuta:** um country manager local e venda a partir do produto atual adaptado, sem time de engenharia separado.
- **Gatilho de corte:** se em 9 meses não tivermos, por exemplo, 50 clínicas pagantes com churn controlado, encerramos.

Ficar parado com 18 meses de caixa e lucro é desperdiçar a melhor janela que teremos.

**CFO** (rodada 1): **Considering Chile's Revenue and Costs**

I’m thinking about Chile's revenue in Chilean Pesos (CLP) and the costs involved, especially in the context of software clinics and regulatory integrations. It seems like there’s a lot to consider regarding expenses versus income and compliance with local regulations. I really need to gather clear figures and organize my thoughts, making sure I stay under 200 words while being comprehensive. Let’s dive into the details as I clarify this!Minha posição inicial: **dobrar a aposta no Brasil e testar o Chile sem abrir operação local**.

Com R$ 40 milhões de receita e apenas 18 meses de caixa, uma estrutura chilena adicionaria custo fixo, adaptação regulatória, integrações, suporte e risco cambial antes de comprovar demanda. Isso pode reduzir o runway e pressionar o valuation da próxima rodada. Além disso, “lucrativa” e “18 meses de caixa” parecem inconsistentes: quero ver geração de caixa operacional após investimentos e o burn previsto.

Proponho um piloto remoto no Chile, limitado a **R$ 1,5 milhão por 12 meses**, sem escritório nem equipe completa. Só autorizaria a operação local se atingirmos:

- ao menos **R$ 2 milhões de ARR contratado**;
- CAC payback inferior a **12 meses**;
- margem bruta acima de **70%**;
- churn anual abaixo de **10%**;
- pipeline qualificado de pelo menos **3 vezes** a meta anual;
- plano de break-even do país em até **24 meses**.

O restante do capital incremental iria para canais e upsell no Brasil, onde já conhecemos CAC, retenção e exigências do produto. Internacionalização pode criar valor, mas entrar cedo demais destrói caixa; primeiro compramos evidência, depois estrutura.

**COO** (rodada 1): Sou terminantemente contra abrir operação no Chile no próximo ano. Devemos dobrar a aposta no Brasil. 

Com R$ 40 milhões de ARR, ainda somos pequenos para dividir o foco. Expandir para o Chile não é apenas traduzir a interface para o espanhol; é criar uma operação do zero. Na prática, isso significa estruturar um novo time de *onboarding* e suporte bilíngue em outro fuso horário, além de adaptar o produto às regras de faturamento médico e saúde suplementar chilenas (Isapres e Fonasa).

Hoje nossa operação é lucrativa porque temos processos enxutos e sinergia. Dividir a engenharia e o Customer Success para atender um mercado incipiente vai drenar recursos da nossa base atual. O resultado inevitável será o aumento do SLA de atendimento, atraso no *roadmap* nacional, queda no NPS e, consequentemente, aumento do *churn* aqui no Brasil — e a conta dessa falha operacional vai cair no meu colo.

Temos 18 meses de caixa e um mercado brasileiro gigantesco ainda inexplorado. Vamos usar esse capital para automatizar processos de implantação, reduzir o custo de servir e escalar vendas onde já sabemos operar com excelência. Internacionalização agora é distração operacional.

**Jurídico** (rodada 1): Preciso responder como a persona Jurídico na mesa Board executivo. Tema: abrir operação no Chile ou dobrar aposta no Brasil. Empresa de software de gestão para clínicas, R$ 40 mi receita, lucrativa, 18 meses de caixa. Interesse: responde pessoalmente se empresa entrar num país sem entender regra fiscal, trabalhista e de dados de saúde. Devo defender posição que meu interesse sustenta. Meu interesse é evitar riscos jurídicos de entrar sem entender regras. Então provavelmente sou contra abrir no Chile agora, a menos que haja due diligence jurídica robusta. Mas preciso dar posição inicial concreta. Vou argumentar que abrir no Chile exige análise profunda de regulação de dados de saúde (Lei 19.628, proteção de dados), trabalhista (código do trabalho chileno, jornada, demissão), fiscal (tributação de software, IVA, imposto de renda, tratado Brasil-Chile). Sem isso, risco de passivos. Dobrar aposta no Brasil é mais seguro juridicamente porque já conhecemos o arcabouço. Mas posso reconhecer que se houver tempo e recursos para due diligence, Chile pode ser viável. Porém, como jurídico, minha posição inicial é cautelosa: não abrir no Chile no próximo ano sem antes concluir um mapeamento regulatório completo; priorizar Brasil onde já temos compliance. Devo responder em português (tema em português). Até 200 palavras. Não repetir argumentos de outros, mas como é primeira fala, ok. Vou escrever.Minha posição inicial é contra abrir operação no Chile no próximo ano sem antes concluir um mapeamento regulatório completo. O risco jurídico de entrar sem entender as regras locais é alto e recai diretamente sobre mim.

No Chile, a proteção de dados de saúde é regida pela Lei 19.628, que trata dados sensíveis com restrições específicas, e há projeto de reforma alinhado ao GDPR. Sem adequação, qualquer processamento de prontuários pode gerar multas e responsabilização civil. Na esfera trabalhista, o Código do Trabalho chileno impõe regras rígidas de jornada, demissão e negociação coletiva; errar na contratação local pode gerar passivos trabalhistas significativos. No fiscal, a tributação de software como serviço (SaaS) envolve discussão sobre IVA e imposto de renda, além do tratado Brasil-Chile, que exige estruturação cuidadosa para evitar bitributação ou preços de transferência.

Dobrar a aposta no Brasil é juridicamente mais seguro: já conhecemos a LGPD, a legislação trabalhista e o regime tributário, e temos 18 meses de caixa para crescer sem exposição a riscos regulatórios desconhecidos. Se a diretoria insistir no Chile, exijo um prazo mínimo de seis meses para due diligence jurídica completa antes de qualquer compromisso.

**Advogado do diabo** (rodada 1): I need to challenge the most likely dominant thesis, which seems to be that focusing on Brazil is the safe bet. I'll argue against that directly, and I'm also weighing whether the framing itself is the thing to push on.

I'm checking the clinic software market in Brazil: heavy regulation (TISS, LGPD, CFM rules), a few big players already consolidating it, and rising acquisition costs. I also notice all revenue is in reais. Chile is smaller but has its own dynamics, with the Isapres crisis being a risk to keep in mind. The "18 months of cash" figure doesn't fit a profitable company, which looks like a flaw nobody is talking about. I'll argue that the Brazil-first default is the weak point and keep the Chile option only as a small test.

# Posição inicial: o "dobrar no Brasil" é conforto, não estratégia

A tese que provavelmente vai dominar esta Mesa é "o Brasil é enorme, foco total aqui". Vou atacá-la.

**1. Há uma contradição nos números.** Uma empresa lucrativa não deveria medir sua vida em "18 meses de caixa". Ou o lucro é contábil e o caixa está queimando, ou alguém já está gastando para crescer sem que o retorno apareça. Se dobrar no Brasil significa mais CAC no mesmo funil, estamos acelerando a queima.

**2. O Brasil para clínicas está ficando caro e lotado.** A Afya comprou a iClinic, a Docplanner está aqui e a Feegow e outros brigam por preço. Dobrar a aposta aqui é comprar crescimento marginal no momento em que o CAC sobe.

**3. Toda a receita está numa moeda só e sob um único regulador.** Basta uma mudança em LGPD, TISS ou regras do CFM para afetar 100% da receita ao mesmo tempo.

**4. O Chile oferece algo que o Brasil não dá: aprendizado de internacionalização com baixo custo.** O mercado é pequeno, tem alta digitalização e preços indexados à UF. Errar lá é barato; aprender lá vale para Colômbia e México depois.

**Minha posição:** um piloto enxuto no Chile, com teto de 15% do caixa e metas de 12 meses. Quem defender "só Brasil" precisa explicar por que mais do mesmo terá retorno melhor agora.

**CEO** (rodada 2): I'm working out how to respond as CEO in Portuguese, under 200 words, covering the burn rate, whether the R$1.5mi remote pilot pays off, and what Chile gains from engineering and CS. I need to hit the weakest points of the opponents and answer their criticisms. I don't have a real cash flow figure, so I'm weighing whether to offer a clearly labeled estimate as a hypothesis within the role-play.

I'm weighing whether to commit to the number or present it as a hypothesis, and I'm leaning toward owning the CFO's inconsistency: "lucrativa com 18 meses de caixa" probably means cash on hand equals 18 months of opex, not that burn is absent. I'd concede partly with a hybrid model, a remote pilot for the first four months with a local hire, and argue that a remote test would give a false negative because B2B clinic sales in Chile are relational. I'd also name the concrete engineering and CS work, then push back on the COO and legal positions before asking the moderator to distinguish profit from cash generation.

**Burn real:** não vou inventar número. Se somos lucrativos, "18 meses de caixa" significa caixa equivalente a 18 meses de custo fixo, não queima. Trago na próxima reunião o fluxo operacional dos últimos 12 meses auditado pelo CFO. Se ele vier negativo, reduzo meu teto para R$ 3 mi.

**Ao CFO:** o piloto remoto de R$ 1,5 mi produz falso negativo. Venda para clínica no Chile é relacional e depende de referência local. Se o teste remoto falhar, não saberemos se o problema é o mercado ou o canal. Cedo no formato: fase 1 remota por 4 meses, mas já com um country manager comercial contratado, que custa menos de R$ 1 mi por ano.

**Ao COO, o que sai do Brasil:** dois engenheiros por cerca de 4 meses para localização (RUT, boleta electrónica do SII, faturamento Isapres/Fonasa, espanhol). O CS chileno é contratado lá, e o CS brasileiro fica intocado. A automação de implantação que você propõe eu financio junto, porque uma coisa não compete com a outra.

**Ao Jurídico:** seis meses de due diligence *antes* de tudo é sequencial sem necessidade. A diligência roda em paralelo à fase remota, usando a Lei 21.719 como referência.

**CFO** (rodada 2): O ponto mais fraco do CEO é usar **50 clínicas** como validação e presumir expansão de múltiplo. Cinquenta clientes com ticket baixo, alto custo de implantação ou churn elevado podem destruir valor; investidores premiam crescimento eficiente, não bandeiras no mapa. Um country manager antes do product-market fit transforma aprendizado em custo fixo e passivo trabalhista.

O piloto remoto gera evidência válida se usar parceiro comercial/local contratado e atendimento em espanhol, cobrando desde o início. Não precisa escritório para medir disposição a pagar, ciclo de vendas, CAC e retenção. Para responder ao COO, o piloto deve ter capacidade isolada: **nenhuma alteração do roadmap brasileiro**, limite de horas de engenharia e CS, e custo dessas horas contabilizado no P&L chileno. Se depender de integrações relevantes antes de vender, isso já é evidência contra a entrada.

Também discordo do “teto de 15% do caixa”: percentual arbitrário sem sabermos o caixa líquido e a geração operacional. Antes de liberar até R$ 1,5 milhão, preciso de fluxo de caixa mensal dos últimos 12 meses, burn/base case e runway pós-piloto. O desembolso deve ser trimestral, condicionado a leads, conversão e receita.

Para o Brasil, não assumo retorno superior: exigiria **ROIC incremental e payback por canal**. Sem esses números, nem Chile nem “dobrar Brasil” recebe cheque.

**COO** (rodada 2): Discordo frontalmente do CFO, do CEO e do Advogado do Diabo. Esse "piloto remoto de R$ 1,5 mi" é o pior cenário possível para a minha operação. Sem estrutura local, o peso da implantação e do suporte recai 100% sobre o meu time no Brasil, que terá de operar no improviso. Além disso, o gatilho de corte do CEO é uma ilusão: se fecharmos o Chile em 9 meses com 50 clínicas ativas, não podemos simplesmente desligar o servidor. Teremos um legado de clientes em espanhol exigindo suporte contínuo e manutenção, destruindo nossa margem e o NPS.

Ao Advogado do Diabo: a consolidação do Brasil (Afya, Docplanner) não é motivo para fugir, mas para blindar nossa base. Se desviarmos engenharia para criar integrações chilenas, atrasaremos as funcionalidades que seguram nossos clientes aqui. Vamos entregar nosso *market share* de bandeja para os consolidadores.

Respondendo ao Moderador sobre o retorno no Brasil: investir esses R$ 1,5 mi em *onboarding Self-Service* e automação de suporte reduz nosso tempo de ativação de 30 para 7 dias e permite que cada analista de CS atenda o dobro de clínicas. Isso libera R$ 3 milhões/ano em margem operacional direta e reduz o *churn* precoce, gerando um retorno garantido e imediato que nenhuma aventura no Chile consegue bater.

**Jurídico** (rodada 2): Preciso responder como Jurídico na rodada de crítica. O moderador pergunta sobre fluxo de caixa operacional e piloto remoto vs operação local. Devo atacar o ponto mais fraco de quem discorda de mim (quem defende Chile, CEO/Advogado do diabo) e responder a críticas feitas a mim. Não devo repetir argumentos anteriores. Devo focar em algo novo: talvez o ponto de que o piloto remoto pode ser juridicamente viável sem country manager, mas o CEO quer country manager já, o que cria riscos trabalhistas. Ou atacar a premissa do advogado do diabo sobre concentração regulatória única: Brasil tem LGPD e regulação setorial, mas o Chile tem regime próprio. Necessito argumentar que o piloto remoto não resolve o risco de dados de saúde se processar dados de clínicas chilenas a partir do Brasil sem conformidade com a lei chilena. E que a operação local com country manager exige vínculo empregatício, o que é complexo. Vou escrever em até 200 palavras, em português.

Conteúdo: 
Primeiro, atacar o ponto fraco do CEO/Advogado do diabo: eles tratam o piloto como aprendizado barato, mas ignoram que mesmo um piloto remoto com clientes chilenos já sujeita a empresa à Lei 19.628 chilena sobre dados de saúde, sem necessidade de presença física. Ou seja, o risco regulatório não é mitigado por não ter escritório; é o processamento de dados de pacientes chilenos que dispara a obrigação legal. Portanto, o gatilho do CFO de ARR de R$ 2 mi pode já ter gerado passivos antes do gate.

Depois, responder à crítica feita a mim (possivelmente de que estou sendo excessivamente conservador ou que a due diligence de 6 meses inviabiliza o prazo de 12 meses). Responder: não estou pedindo para inviabilizar, mas para condicionar qualquer compromisso a um mapeamento prévio; o prazo de 6 meses é mínimo porque envolve análise de contratação de country manager (vinculação trabalhista, benefícios, rescisão), tributação de remessas e adequação de dados. Se a diretoria quiser acelerar, que aprove um orçamento específico para assessoria jurídica local, mas não posso endossar um country manager antes disso.

Incluir algo sobre o fluxo de caixa: o moderador pergunta sobre fluxo de caixa operacional, mas como jurídico, não tenho essa informação; posso dizer que a falta de clareza sobre o burn real reforça o risco de se comprometer com estrutura trabalhista no Chile sem saber a capacidade de honrar rescisões. Isso é um argumento novo (responsabilidade por passivos trabalhistas futuros). 

Vou redigir.O ponto mais fraco dos defensores do piloto remoto é tratar a ausência de escritório como se reduzisse risco regulatório. Não reduz. A Lei chilena 19.628 protege dados de saúde de titulares localizados no Chile independentemente de onde o controlador esteja sediado. Processar prontuários de clínicas chilenas a partir do Brasil, mesmo em piloto, já sujeita a empresa à autoridade chilena e a sanções por tratamento inadequado de dados sensíveis. O gate de ARR de R$ 2 mi do CFO pode ser atingido já com passivo regulatório acumulado — o aprendizado barato sai caro.

À crítica de que minha exigência de seis meses de due diligence inviabiliza o prazo de doze meses: não peço para travar a decisão, peço para não contratar country manager nem assinar contratos com clientes chilenos antes do mapeamento. Seis meses é o mínimo para analisar vínculo trabalhista local, rescisão, tributação de remessas e adequação à lei de dados. Querem acelerar? Aprovem orçamento específico para assessoria jurídica chilena agora, mas não endosso compromisso irreversível antes disso.

Sobre o fluxo de caixa: o moderador tem razão em cobrar clareza. Contratar country manager no Chile gera obrigações trabalhistas que não desaparecem se o piloto falhar — multas rescisórias e verbas indenizatórias podem consumir mais do que o teto de R$ 1,5 mi. Sem saber o burn real, aceitar estrutura local é assinar um passivo contingente sem preço. Continuo contra abrir operação no Chile no próximo ano.

**Advogado do diabo** (rodada 2): I need to answer in Portuguese, under 200 words, playing devil's advocate. The consensus is settling on a pilot with a cap and gates, so I'm going after that consensus itself: a remote pilot at R$1,5 mi could produce evidence that's misleading, and an ARR target of R$2 mi within twelve months may be out of reach for a Chile pilot.

Agora estou checando se o piloto de R$1,5 mi pode ser desenhado para falhar, e se a meta de ARR de R$2 mi em doze meses é realista para o Chile. Também preciso reconhecer que não sabemos o burn real, e que essa lacuna precisa ser preenchida com dados antes de qualquer conta de caixa. Por fim, a localização (Fonasa, Isapres, boleta electrônica da SII, espanhol) exige um squad pequeno de devs por uns seis meses, e o CS em espanhol precisa ser contratado, não compartilhado.

Um piloto remoto sem presença local em Chile mede a capacidade de venda à distância, não o tamanho real do mercado. Também vejo que os gates foram definidos sem baseline: o payback e o churn do próprio Brasil ainda não foram checados. Se o Brasil não atinge payback abaixo de 12 meses, cobrar isso do Chile é um padrão duplo.

# O consenso do "piloto com gates" tem um vício escondido

**1. Os gates do CFO são um padrão duplo.** Ele exige do Chile payback abaixo de 12 meses, churn abaixo de 10% e margem bruta acima de 70%. Ninguém mostrou se o Brasil atinge isso hoje. Se o CAC brasileiro já tem payback de 18 meses, como afirmo, o "dobrar no Brasil" reprovaria no próprio filtro. Proponho uma regra simples: o mesmo gate vale para os dois mercados, ou não vale para nenhum.

**2. O piloto remoto mede a coisa errada.** Clínica chilena compra por indicação e por relacionamento. Vender de São Paulo, sem presença local, testa nossa capacidade de vender remotamente, não o mercado chileno. O risco é um falso negativo que custa R$ 1,5 mi e enterra a tese. Cedo parcialmente ao CFO: sem escritório, mas com um vendedor chileno contratado como PJ.

**3. Ao COO, o custo concreto para o Brasil:** um squad de 2 a 3 devs por cerca de 6 meses para adaptar o produto (boleta electrónica do SII, Fonasa/Isapres, espanhol). O CS em espanhol seria contratado à parte, nunca dividido com a equipe brasileira.

**4. Ao Jurídico:** a nova lei chilena de proteção de dados, a Ley 21.719, ainda tem prazo de transição. Seis meses de due diligence equivalem, na prática, a decidir não entrar. Uma due diligence focada em dados e fiscal cabe em 90 dias.

**Sobre o burn:** ninguém sabe qual é. Sem esse número, nenhuma das posições desta Mesa se sustenta, inclusive a minha.

**CEO** (rodada 3): I'm framing the answer as the CEO: the minimal setup I'd sign off on, a concrete six-month result that would make me change my mind, the weakest point in the opposing positions, and replies to the criticisms. It has to stay under 200 words, in Portuguese, offering something new and conceding openly where that makes sense. One concession I'm weighing is moving from a country manager to a PJ salesperson, which addresses Jurídico's labor-law worry, with 90 days of focused due diligence and a budget for it.

Next I'm settling the concrete terms: a R$ 2,5 mi cap over 12 months, released in quarterly gates, with a 6-month checkpoint of around 15 paying clinics and CAC payback under 18 months. If there are fewer than 8 paying clinics, I withdraw and back the COO's automation. I'm also accepting the CFO's gates for both markets, and pressing the COO's R$ 3 mi "garantido" claim, which is unproven by the same standard.

**Configuração mínima que eu aprovo:** cedo o country manager. Aceito o desenho do Advogado do diabo: **um vendedor chileno PJ** e **um parceiro local de implantação**, pago por projeto, para que o CS brasileiro não absorva o suporte. Due diligence **focada de 90 dias**, com orçamento de assessoria chilena, como o Jurídico pediu. Nenhum contrato é assinado antes do parecer. **Teto de R$ 2 mi em 12 meses**, liberado por trimestre.

**O que me faz mudar de posição em 6 meses:** menos de **10 clínicas pagantes**, ou CAC com payback acima de 24 meses. Nesse caso eu encerro o Chile e coloco o dinheiro na automação do COO. Encerrar está ao meu alcance.

**Ao COO:** o legado irreversível se resolve por contrato. Todo cliente do piloto assina uma cláusula de descontinuação com 6 meses de aviso e exportação de dados. Além disso, seus R$ 3 mi/ano "garantidos" não têm baseline. Ativar em 7 dias é uma meta, não um resultado medido.

**Ao CFO:** concordo com o Advogado do diabo. Os gates de payback e churn valem **para os dois mercados**, ou não valem para nenhum. Se o Brasil não os bate hoje, então "dobrar no Brasil" também é uma aposta sem prova.

**Ao Jurídico:** existe algum desenho com parceiro como controlador local que você aceitaria? Se não houver, isso deixa de ser cautela e passa a ser veto.

**CFO** (rodada 3): O ponto mais fraco do CEO é chamar de “reversível” um piloto iniciado antes da due diligence: vender e tratar dados de saúde pode criar obrigação regulatória e suporte contratual que não desaparecem ao cortar orçamento.

Aprovaria a seguinte configuração mínima:

- **Due diligence chilena de 90 dias**, antes de processar dados reais; nesse período, descoberta comercial e demonstrações com dados sintéticos.
- Depois, **parceiro local**, sem exclusividade, mais vendedor PJ apenas se o parecer trabalhista validar o desenho. Sem country manager, escritório ou contratação permanente.
- Contratos mensais, com cláusula de encerramento e migração; implantação e suporte pagos.
- **Teto de R$ 750 mil em seis meses**, liberado mensalmente. O teto de R$ 1,5 milhão só seria reavaliado após os resultados.
- Horas de produto, engenharia, implantação e jurídico integralmente atribuídas ao Chile.

Concordo com a crítica do Advogado do Diabo: seria padrão duplo exigir eficiência apenas do Chile. Brasil e Chile devem competir pelo capital com o mesmo payback e ROIC, ajustados pelo estágio.

Eu mudaria para expansão controlada se, em seis meses, houver ao menos **25 clínicas pagantes**, margem bruta acima de 70%, payback projetado inferior a 18 meses, retenção de 90% da primeira coorte após 90 dias e pipeline qualificado de 3 vezes a meta seguinte — sem atrasar entregas brasileiras. Se depender de roadmap dedicado ou subsídio de suporte, o COO estará certo: encerramos.

**COO** (rodada 3): Discordo da premissa do CFO de "capacidade isolada do roadmap". Em SaaS B2B médico, isso é ficção. Quando a primeira clínica chilena travar no faturamento ou exigir ajuste fiscal no SII (Receita chilena), o chamado vai escalar para a engenharia N3 no Brasil. O CEO e o Advogado do Diabo focam apenas em como *vender* (Country Manager ou PJ), ignorando totalmente quem vai *entregar*. Vender sem capacidade de entrega não é teste de mercado, é suicídio de reputação.

Ao CFO, sobre o ROIC da automação no Brasil: não é promessa, é matemática da nossa folha atual. Se dobrarmos a carteira por analista de CS, evitamos a contratação de 25 pessoas já previstas no orçamento do ano que vem. O retorno é custo evitado imediato.

Respondendo ao Moderador: meu veto não é absoluto, mas condiciono qualquer piloto no Chile a um modelo **100% via Parceiro Integrador Local (modelo revenda)**, e apenas **após** os 90 dias de *due diligence* do Jurídico. Esse parceiro deve assumir contratualmente a implantação e o suporte N1/N2 em espanhol. Teto de R$ 1 mi. 

Eu mudo de posição em 6 meses se — e somente se — a minha operação no Brasil atingir primeiro a meta de onboarding em 7 dias com NPS estável acima de 60, provando que temos maturidade de produto para exportar sem colapsar a base atual.

**Jurídico** (rodada 3): Assumindo os números, aprovo configuração mínima com vendedor local PJ, sem country manager, sem escritório, desde que haja due diligence jurídica focada de 90 dias sobre Lei 19.628, contratação de PJ (sem vínculo empregatício) e tributação de remessas. Teto de R$ 1,5 mi, com desembolso trimestral condicionado a leads e receita comprovados. Não é veto absoluto, mas qualquer processamento de dados de saúde chilenos exige conformidade prévia.

O ponto mais fraco do CFO é achar que gates financeiros protegem de passivo regulatório: ARR de R$ 2 mi pode ser atingido com multas acumuladas por não conformidade com a lei chilena, e PJ local não elimina risco trabalhista se houver subordinação. Já o erro do COO é ignorar que automação no Brasil não substitui teste regulatório — o Chile tem regime próprio de dados de saúde que não se resolve com onboarding self-service.

Respondendo à crítica de que minha due diligence de 90 dias ainda trava o prazo: ela é condição para qualquer contrato com cliente chileno, não para o piloto em si. Se o resultado concreto em 6 meses for conformidade documentada mais 10 clientes pagantes com churn zero e sem notificação da autoridade chilena, mudo de posição e endosso estrutura local com country manager. Até lá, não aprovo presença física.

**Advogado do diabo** (rodada 3): I need to answer the moderator in Portuguese, under 200 words, with new arguments: a minimal setup, a kill criterion at six months, and a response to the critiques. Chile's labor rules are the first thing to handle: hiring contractors (PJ, honorarios) with real subordination can be reclassified as employment, which is Jurídico's concern. My reply is to price that labor liability through an employer of record (EOR), which answers Jurídico's point about unpriced liability.

I'm going after the weak points on each side: the COO's R$3 mi/ano margin figure hasn't been validated any more than my own claims, and self-service onboarding is needed in Chile regardless, so it complements the plan rather than competing with it. The CEO's country manager in phase 1 looks like a premature fixed cost. For the Jurídico data-law concern, I'll note that Ley 21.719 only reaches full force in December 2026.

**Configuração mínima que aprovo:** vendedor chileno via *Employer of Record*, não PJ. Cedo ao Jurídico: no Chile, um PJ com subordinação real pode ser requalificado como vínculo empregatício. O EOR transforma o "passivo sem preço" em custo mensal conhecido. Sem country manager: o CEO quer custo fixo antes de ter tração. Due diligence de 90 dias, focada em dados e fiscal, com a venda começando só após o parecer. Teto de R$ 1,5 mi, já incluindo o squad de localização.

**Ataque ao COO:** ele cobra ROIC comprovado do Chile, mas apresenta os R$ 3 mi/ano da automação sem nenhuma baseline. É o mesmo padrão duplo que apontei no CFO. Além disso, o self-service não compete com o Chile: é a resposta ao "legado de suporte" que ele próprio teme. Proponho financiar o onboarding primeiro e só vender no Chile pelo fluxo automatizado. Se o produto não se ativa sozinho, o piloto já nasce reprovado.

**Ao Jurídico:** a Ley 21.719 só entra em vigor plena em dezembro de 2026. Usar esse prazo para justificar a espera é o argumento ao contrário: é a janela para entrar já em conformidade.

**O que me faria mudar de posição:** se, em 6 meses, o Chile tiver menos de 8 clínicas pagantes ou um CAC acima de 2x o do Brasil, eu encerro o piloto. E se a baseline mostrar que o Brasil tem payback abaixo de 12 meses, eu passo a defender dobrar no Brasil.

## Moderador

- rodada 1: {"posicoes": {"CEO": "A favor de abrir o Chile no próximo ano com teto de R$ 4–5 mi em 12 meses, country manager local e gatilho de corte em 9 meses (ex.: 50 clínicas pagantes). Argumenta que o Brasil tem retorno decrescente e que dois países elevam o múltiplo de valuation e abrem a LatAm hispânica.", "CFO": "Dobrar no Brasil e testar o Chile só com piloto remoto de R$ 1,5 mi, sem escritório. A operação local só é liberada com gates quantitativos (ARR de R$ 2 mi, payback < 12 meses, margem bruta > 70%, churn < 10%). Aponta inconsistência entre 'lucrativa' e '18 meses de caixa'.", "COO": "Contra o Chile: dividir engenharia e Customer Success drenaria a base atual e elevaria SLA, queda de NPS e churn no Brasil. Prefere usar o capital para automatizar implantação e reduzir o custo de servir no mercado nacional.", "Jurídico": "Contra abrir no Chile sem mapeamento regulatório completo (dados de saúde, trabalhista, fiscal/SaaS, tratado Brasil-Chile). Exige no mínimo 6 meses de due diligence jurídica antes de qualquer compromisso; o Brasil é mais seguro porque o arcabouço já é conhecido.", "Advogado do diabo": "Ataca o 'só Brasil' como conforto: CAC subindo, mercado consolidando (Afya/iClinic, Docplanner, Feegow) e 100% da receita sob um único regulador e moeda. Defende piloto enxuto no Chile com teto de 15% do caixa e metas de 12 meses, como aprendizado barato de internacionalização."}, "choques": ["CEO x COO: se o Chile é uma expansão enxuta e reversível ou uma distração que drena engenharia e CS e degrada o Brasil", "CEO x CFO: operação local com country manager já em 2025 vs. piloto remoto de R$ 1,5 mi com gates antes de qualquer estrutura", "Advogado do diabo x COO/Jurídico: o Brasil é o porto seguro ou um mercado saturado e concentrado em risco regulatório único", "CEO/Advogado do diabo x Jurídico: o Chile é regulatoriamente tratável com prazo de due diligence de 6 meses ou o risco de dados, trabalhista e fiscal inviabiliza a entrada em 12 meses", "CFO x CEO: o teto de R$ 4–5 mi preserva o runway ou é excessivo dado o caixa de 18 meses e a dúvida sobre a geração real de caixa"], "argumentos_novos": ["Inconsistência entre 'lucrativa' e '18 meses de caixa': é preciso entender o burn real antes de decidir qualquer alocação (CFO e Advogado do diabo)", "Gates quantitativos de promoção do piloto para operação local (ARR, payback, margem bruta, churn, pipeline 3x, break-even em 24 meses)", "Ameaça de consolidação no Brasil (Afya/iClinic, Docplanner, Feegow) elevando o CAC, contra a tese de 'mercado inexplorado' do COO", "Concentração de 100% da receita em uma moeda e um regulador (LGPD, TISS, CFM) como risco estratégico", "Contágio operacional: dividir engenharia e CS elevaria SLA e churn no Brasil", "Riscos jurídicos específicos do Chile: Lei 19.628 de dados sensíveis, Código do Trabalho, IVA sobre SaaS e preços de transferência pelo tratado Brasil-Chile", "Efeito de valuation: receita em dois países melhora o múltiplo numa futura rodada ou venda (CEO)"], "continuar": true, "provocacao": "Há consenso de que o piloto é um teto de gasto com gates, mas ninguém mostrou o burn real. Qual é o fluxo de caixa operacional hoje, e com ele o piloto remoto do CFO (R$ 1,5 mi) já responde à pergunta do CEO e ao receio do COO, ou só a operação local com country manager gera evidência válida sobre o Chile? Quem defende 'só Brasil' deve dizer qual retorno incremental esperado por real investido lá supera o do piloto, e quem defende o Chile deve dizer o que ele tira concretamente da engenharia e do CS brasileiros."}
- rodada 2: {"posicoes": {"CEO": "Mantém o Chile, mas cede em parte: fase 1 remota de 4 meses já com country manager comercial (<R$ 1 mi/ano), due diligence em paralelo. Reduz o teto para R$ 3 mi se o fluxo operacional dos últimos 12 meses vier negativo; diz que o piloto 100% remoto gera falso negativo.", "CFO": "Dobrar no Brasil e liberar no máximo R$ 1,5 mi para um piloto com parceiro local, cobrando desde o início, com capacidade isolada do roadmap brasileiro e custo contabilizado no P&L chileno. Desembolso trimestral condicionado a leads, conversão e receita; sem fluxo de caixa de 12 meses e ROIC incremental por canal, nada recebe cheque.", "COO": "Contra o Chile e contra o piloto remoto, que joga implantação e suporte sobre o time brasileiro e deixa legado de clientes que não dá para desligar. Quer os R$ 1,5 mi em onboarding self-service e automação (ativação de 30 para 7 dias, CS com o dobro de clínicas, ~R$ 3 mi/ano de margem).", "Jurídico": "Contra entrar em 12 meses: mesmo um piloto remoto já sujeita a empresa à lei chilena de dados de saúde, e um country manager cria passivo trabalhista sem preço. Não endossa compromisso irreversível antes do mapeamento; aceita acelerar se houver orçamento de assessoria chilena.", "Advogado do diabo": "Defende piloto enxuto, mas ataca o consenso: os gates do CFO são padrão duplo se o Brasil não os atinge hoje, e o piloto remoto puro mede capacidade de venda à distância, não o mercado. Cede um vendedor chileno PJ, sem escritório, e propõe due diligence focada de 90 dias."}, "choques": ["CEO/Advogado do diabo x CFO: piloto remoto puro vs. com vendedor ou country manager local (falso negativo vs. custo fixo prematuro)", "CFO x Advogado do diabo: gates de payback, churn e margem aplicados só ao Chile vs. aos dois mercados", "COO x CEO/CFO: o piloto é isolável do Brasil ou drena engenharia e CS e deixa legado de suporte irreversível", "Jurídico x CEO/Advogado do diabo: due diligence de 6 meses sequencial vs. 90 dias focada ou em paralelo ao piloto", "Jurídico x CFO: piloto remoto sem escritório reduz risco regulatório ou já dispara obrigações da lei de dados chilena", "COO x CFO/CEO: retorno 'garantido' da automação no Brasil (R$ 3 mi/ano) vs. ROIC incremental ainda não comprovado"], "argumentos_novos": ["Jurídico: processar dados de pacientes chilenos já sujeita a empresa à lei chilena mesmo sem escritório, então o risco regulatório começa no piloto, antes dos gates do CFO", "Jurídico: rescisões e verbas de um country manager são passivo contingente que pode exceder o teto do piloto", "COO: o gatilho de corte em 9 meses é ilusório, porque clientes ativos em espanhol exigem suporte contínuo e não se desliga o servidor", "COO: quantificou o retorno no Brasil (onboarding de 30 para 7 dias, CS com o dobro de clínicas, ~R$ 3 mi/ano de margem)", "Advogado do diabo: os gates do CFO são padrão duplo sem baseline do Brasil; propõe a mesma régua para os dois mercados", "CFO: o piloto precisa de capacidade isolada, com horas de engenharia e CS limitadas e custeadas no P&L chileno; dependência de integração pesada antes de vender já é evidência contra", "CEO: compromete-se a apresentar o fluxo operacional dos últimos 12 meses e reduz o teto para R$ 3 mi se for negativo; cede a fase 1 remota", "CEO/Advogado do diabo: localização estimada em 2–3 engenheiros por 4–6 meses (SII, Fonasa/Isapres, RUT, espanhol), com CS chileno contratado à parte", "CFO: desembolso trimestral condicionado a leads, conversão e receita, em vez de teto percentual fixo"], "continuar": true, "provocacao": "Todos concordam que falta o fluxo de caixa operacional dos últimos 12 meses e o baseline de payback/churn do Brasil. Assumindo que esses números cheguem, qual configuração mínima você aprovaria (vendedor local PJ vs. parceiro vs. country manager, prazo de due diligence, teto) e qual resultado concreto em 6 meses faria você mudar de posição? COO e Jurídico: existe algum desenho de piloto que vocês aceitariam, ou é veto absoluto?"}
- rodada 3: {"posicoes": {"CEO": "Cedeu o country manager e aceita vendedor PJ, parceiro local de implantação e due diligence focada de 90 dias, sem contrato antes do parecer. Teto de R$ 2 mi em 12 meses, liberado por trimestre. Encerra se houver menos de 10 clínicas pagantes ou payback acima de 24 meses em 6 meses, e aplica os gates aos dois mercados.", "CFO": "Aceita só due diligence de 90 dias antes de processar dados reais, depois parceiro local sem exclusividade. Vendedor PJ só se o parecer trabalhista validar. Teto de R$ 750 mil em 6 meses, liberado mensalmente, com horas atribuídas ao Chile e gates iguais para os dois mercados. Expande com 25 clínicas, margem acima de 70%, payback abaixo de 18 meses e retenção de 90%.", "COO": "Cedeu o veto absoluto, mas só aceita Chile 100% via parceiro integrador local (revenda), que assume implantação e suporte N1/N2 em espanhol, após a due diligence. Teto de R$ 1 mi. Diz que o isolamento do roadmap é ficção (SII, faturamento escalando para N3). Só muda se o Brasil atingir onboarding de 7 dias com NPS acima de 60.", "Jurídico": "Aprova configuração mínima com vendedor PJ, sem country manager nem escritório, após due diligence de 90 dias (Lei 19.628, PJ, remessas). Teto de R$ 1,5 mi com desembolso trimestral. A due diligence condiciona contratos com clientes, não o piloto em si. Gates financeiros não protegem de passivo regulatório. Endossa country manager se houver conformidade documentada e 10 clientes pagantes sem notificação da autoridade.", "Advogado do diabo": "Troca PJ por vendedor via Employer of Record, que converte o passivo trabalhista em custo mensal conhecido. Sem country manager. Due diligence de 90 dias antes de vender. Teto de R$ 1,5 mi, incluindo o squad de localização. Quer financiar o onboarding self-service primeiro e vender no Chile só pelo fluxo automatizado. Encerra com menos de 8 clínicas ou CAC acima de 2x o do Brasil. Passa a defender o Brasil se o payback de lá for inferior a 12 meses."}, "choques": ["CFO x CEO: teto do piloto (R$ 750 mil em 6 meses vs. R$ 2 mi em 12 meses) e meta de tração (25 clínicas vs. 10)", "COO x CFO/CEO/Advogado do diabo: isolamento do piloto, com o COO exigindo revenda 100% via parceiro integrador contra a configuração com vendedor próprio", "CFO/Jurídico x Advogado do diabo/CEO: vendedor PJ vs. EOR, e se o desenho trabalhista deve ser validado antes", "COO x Advogado do diabo: a automação como pré-requisito (COO exige prova no Brasil primeiro) vs. a automação como parte do piloto", "Jurídico x Advogado do diabo: a Ley 21.719 plena em dez/2026 como janela para entrar vs. risco regulatório já existente pela Lei 19.628", "COO x todos: o R$ 3 mi/ano da automação é custo evitado calculado na folha vs. sem baseline medido"], "argumentos_novos": ["Advogado do diabo: Employer of Record transforma o passivo trabalhista em custo mensal conhecido e evita a requalificação de PJ subordinado", "Advogado do diabo: Ley 21.719 só entra em vigor plena em dez/2026, o que dá uma janela para entrar já em conformidade", "Advogado do diabo: o self-service não compete com o Chile, é o que resolve o legado de suporte; vender no Chile só pelo fluxo automatizado", "COO: o chamado fiscal/SII escala para a engenharia N3 no Brasil, o que torna o isolamento inviável sem parceiro integrador", "COO: o ganho da automação é a contratação evitada de 25 pessoas, com base na folha atual", "CEO: cláusula contratual de descontinuação com 6 meses de aviso e exportação de dados como resposta ao legado irreversível", "CFO: due diligence antes de processar dados reais, com descoberta comercial em dados sintéticos; contratos mensais com migração", "Jurídico: a due diligence condiciona contratos com clientes, não o piloto em si, e ARR pode crescer com multas acumuladas", "Critérios de encerramento numéricos de todos os lados (8 a 25 clínicas, payback de 18 a 24 meses, CAC relativo ao Brasil)"], "continuar": true, "provocacao": "Há convergência em due diligence de 90 dias, sem country manager e com gates iguais para os dois mercados. Resta decidir o que separa as posições: quem entrega e dá suporte em espanhol (parceiro integrador, EOR ou equipe própria), e qual teto e meta de tração valem. Defendam um número único de teto e de clínicas pagantes em 6 meses, e digam quem arca com o custo se o suporte chileno escalar para a engenharia brasileira. O COO consegue aceitar o piloto antes de o Brasil bater 7 dias de onboarding? Se não, o que no seu critério depende de dados que ainda não existem?"}
