# Tema 1, resposta A

> Vale abrir um programa de bug bounty público para um SaaS B2B pequeno?

Preciso estruturar a síntese em português com as seções Consensos, Divergências, Riscos, Perguntas em aberto e Recomendação, separando fatos de opiniões e sem inventar posições que não foram ditas. Também percebo que algumas falas do transcript vazaram raciocínio interno (como trechos começando com "Preciso assumir..." ou comentários em inglês do Dono), então devo me basear nas posições efetivamente declaradas, sem citar esse meta-raciocínio.

Também noto contradições internas: o Dono disse "prefiro gastar" na rodada 1 mas afirma "já contratado" na rodada 4 — devo marcar isso como afirmação não verificada, não como fato estabelecido. Há divergências de estimativas de horas e custos entre os personas (Blue, Red, GRC, Dono), e o cálculo "exato" de R$37.000 do GRC parece construído sobre premissas não citadas, então vou sinalizar isso. Vou tratar a menção à multa da LGPD (até 2% do faturamento) como afirmação do GRC não verificada na sessão, já que o teto de R$50 milhões por infração não foi mencionado.

Agora vou estruturar a síntese final: sem bug bounty público por ora, implementar VDP com responsável técnico definido (não apenas suporte), revisão jurídica de safe harbor, security.txt, pentest focado multi-tenant com reteste, registro de tickets com SLA, logs por tenant, baseline de 90 dias, e decisão futura sobre convite privado condicionada a orçamento e capacidade de correção — deixando claro que isso é recomendação da síntese e não consenso nos pontos divergentes. Vou formatar com headings e bullets, extensão moderada.

# Síntese da Sessão: bug bounty público para um SaaS B2B pequeno

**Participantes:** Red team, Blue team, GRC, Dono do negócio. Quatro rodadas.

**Nota de método:** não há dados auditados na transcrição. Todos os valores em R$, US$ e horas são **estimativas ou afirmações das personas**, sem fonte verificável apresentada, salvo indicação contrária. Algumas delas foram contestadas por outras personas.

---

## 1. Consensos

Os quatro participantes concordam nos pontos abaixo.

- **Não abrir bug bounty público agora.** Todos defendem isso desde a rodada 1.
- **O gargalo de um SaaS pequeno é triar, corrigir e responder**, não descobrir falhas. O volume de relatórios ruidosos (duplicados, fora de escopo, saída de scanner) consome engenharia.
- **Isolamento entre tenants é o risco central.** Todos citam bypass multi-tenant, IDOR, RBAC, SSO e APIs como o foco de qualquer teste.
- **Pentest focado nesses fluxos** faz parte do plano de todos.
- **Algum tipo de VDP faz sentido.** Até o Dono aceita "VDP gratuito, sim". O GRC aceita um VDP "estruturado".
- **VDP não é custo zero.** O Red team recuou de "custa quase nada". Na rodada 3, todos estimaram horas de triagem e uma revisão jurídica inicial.
- **O safe harbor precisa de revisão jurídica** antes de ser publicado. O GRC levantou o ponto e o Red team aceitou.
- **NDA e background check são inviáveis para um VDP público.** Red e Blue defenderam isso, e o GRC cedeu na rodada 4.
- **O artefato para due diligence inclui tickets com data, severidade, dono, SLA e evidência de correção**, além de um relatório de pentest. Red, Blue, GRC e Dono listam variações desse núcleo na rodada 4.
- **O PDF de pentest sozinho não basta.** Red, Blue e GRC exigem reteste e trilha de correção. O Dono inclui os tickets com evidência de deploy no seu artefato.

## 2. Divergências

### 2.1 Bounty privado por convite: quando e se

| Persona | Posição |
|---|---|
| **Red team** | Defende o bounty privado com 10 a 20 pesquisadores depois do VDP e do pentest. Condiciona a recompensas decentes: "sem verba para pagar um crítico decentemente, fique só no VDP e no pentest". |
| **Blue team** | Aceita convidar 5 a 10 pesquisadores, mas só depois de **medir 90 dias de baseline** real de triagem e correção. Antes disso, considera qualquer faixa de custo um "chute". |
| **GRC** | Contra pagar bounty hoje. O orçamento deve ir para pentest homologado e VDP. Se o programa evoluir para privado, **exige NDA formal**. |
| **Dono do negócio** | Contra bounty pago, privado ou público. Diz que "bounty não vende" e que é despesa variável sem retorno previsível. |

### 2.2 Custo do VDP (estimativas, não dados)

| Persona | Engenharia | Jurídico |
|---|---|---|
| Red team | 15 a 25 h/mês | 8 a 15 h, uma vez |
| Blue team | 1 a 3 h/semana | Revisão inicial |
| GRC | 4 a 6 h/mês | ~10 h (R$ 4 mil) |
| Dono | 20 a 25 h/mês (~R$ 6 mil/mês) | R$ 8 a 12 mil, uma vez |

Há uma divergência relevante sobre a conclusão:

- **Dono:** estima o bounty privado em R$ 15 a 25 mil/mês.
- **Red team:** chama essa estimativa de "sem base" e diz que ela compara o pior caso do bounty com o melhor caso do VDP. Segundo o Red team, a triagem é a mesma nos dois, e o custo fixo adicional do bounty é a plataforma, mais recompensas apenas para achados válidos.

### 2.3 Quem é dono do canal do VDP

- **Dono:** e-mail monitorado pelo suporte, com SLA de confirmação de 3 dias úteis.
- **Blue team:** o suporte pode receber, mas a triagem precisa ser de um engenheiro. Para Blue, três dias é longo diante de uma possível exposição entre tenants.
- **GRC:** chama a proposta de "risco grave". Argumenta que o suporte nível 1 não tem competência para avaliar exploits e não deveria ver detalhes de falhas críticas (menor privilégio).

### 2.4 Pré-requisitos antes de abrir canais

- **Blue team:** quer inventário mínimo de ativos, logs de autenticação, API e ações administrativas, playbooks e métricas de backlog. Diz que não propõe "burocracia de SOC 2", e sim "controles operáveis por quem está de plantão".
- **Red team:** começou com três itens (inventário, dono com SLA, ambiente isolado). Na rodada 4, **acrescentou logs de acesso por tenant** e admitiu que um ambiente isolado não pega bug de produção. Mantém que playbook completo vira "adiamento eterno" e que um playbook de uma página para IDOR basta.
- **Dono:** chama inventário e playbooks de burocracia que tira engenheiro de feature. Diz que a superfície do produto é pequena ("o produto e 2–3 subdomínios").

### 2.5 Governança e conformidade

- **GRC:** argumenta que:
  - clientes B2B médios exigem evidência contínua de gestão de vulnerabilidades em questionários como SIG Lite e CAIQ, mesmo sem SOC 2;
  - a LGPD já se aplica hoje;
  - a trilha de auditoria serve para provar boa-fé.
- **Dono:** só investe em SOC 2 se houver contrato bloqueado. Estima SOC 2 em R$ 120 a 180 mil. Pede números de incidentes e multas reais em empresas do mesmo porte.
- **GRC, em resposta:** o prejuízo principal no B2B é a multa contratual (SLA/DPA) e o churn, não a sanção da ANPD.

### 2.6 Acesso a dados durante testes e dever de notificar

- **GRC:** se um pesquisador acessar dados reais para provar um IDOR, houve acesso não autorizado por terceiro, com dever de notificar o cliente. Para o GRC, safe harbor não elimina esse dever.
- **Red team:** propõe uma regra técnica: o pesquisador testa apenas entre **dois tenants criados por ele mesmo**, sem dado de terceiro. Para o Red team, isso "muda a conversa" sobre a LGPD.
- **Blue team:** a notificação não é automática. Depende da evidência de dados acessados, da jurisdição e do contrato. Concorda que safe harbor não elimina obrigações.

### 2.7 Pentest trimestral como estratégia principal

- **Dono:** prefere pentest com preço fixo, fornecedor auditável e relatório anexável no comitê de risco do cliente. Diz que "o cliente pede fotografia, não streaming".
- **Red team:** o pentest cobre sempre "as mesmas duas semanas". Estima R$ 100 a 160 mil/ano, a partir da faixa trimestral que o próprio Dono informou, e diz que isso provavelmente supera um bounty privado inicial.
- **Blue team:** chama o pentest de "uma fotografia". Defende detecção contínua: logs e alertas de exportação massiva, chamadas API entre tenants e mudança de privilégios.

### 2.8 Valor de recompensa por bug crítico (estimativas)

| Persona | Faixa | Justificativa apresentada |
|---|---|---|
| Red team | R$ 10 a 25 mil (crítico); R$ 2 a 5 mil (alto) | Custo de um pentester (R$ 3 a 5 mil/dia) e comparação com o ACV |
| GRC | US$ 1.500 a 3.000 | "Média de relatórios de mercado" HackerOne/Bugcrowd, **sem fonte específica citada** |
| Dono | US$ 2.500 a 5.000 | "Se fosse obrigado", equivalente a um pentest focado |
| Blue team | Não define | "Não existe valor universal defensável". Primeiro, fixar teto anual e verificar a capacidade de corrigir um crítico em dias |

### 2.9 Posições retiradas ou alteradas durante a sessão

- **Red team:**
  - retirou o argumento de que recompensa baixa leva o pesquisador a "vender ou publicar" o achado (o Blue chamou de especulação);
  - retirou "VDP custa quase nada";
  - ampliou os pré-requisitos para incluir logs.
- **GRC:** cedeu sobre NDA no VDP público, mas mantém para o bounty privado.

## 3. Riscos

Os riscos abaixo foram levantados na sessão.

**Riscos operacionais**
- **Fila incontrolável.** Ruído enterra o achado crítico, como o IDOR em `/api/tenants/{id}/invoices` (Red, Blue, Dono).
- **Canal sem dono.** Um VDP publicado com e-mail "no limbo" gera evidência de negligência (GRC). O Red team contesta que o problema é a falta de SLA e dono, não a existência do canal.
- **Falta de capacidade de investigação.** Sem logs por tenant, a empresa não sabe se houve exploração antes da correção, e o risco é transferido ao cliente (Blue).
- **Custo de oportunidade.** Engenharia sai do roadmap para fazer triagem (Dono, Blue).

**Riscos de segurança**
- **Superfície desconhecida.** Staging com dados reais, subdomínios esquecidos e SSO mal configurado podem ser descobertos por terceiros antes da empresa (Red, Blue).
- **Bug entre pentests.** Mudanças em RBAC, SSO e APIs introduzem falhas logo após o teste (Blue, Red).
- **Relatório de pentest com críticos sem reteste.** O Red team o chama de "roteiro de ataque datado e assinado".

**Riscos legais e contratuais**
- **Acesso de pesquisador a dados reais.** Pode gerar notificação ao cliente e quebra de cláusulas de confidencialidade (GRC). A obrigatoriedade é contestada pelo Blue.
- **Exposição sob a LGPD.**
  - O GRC citou multa de até 2% do faturamento (arts. 46 e 52). A sessão não discutiu o teto absoluto nem a gradação.
  - O GRC citou ao menos R$ 50 mil em resposta jurídica e forense por incidente. O Red team apontou que esse número não tem fonte.
- **Safe harbor mal redigido**, conflitando com os termos de uso B2B (GRC).

**Riscos comerciais**
- **Due diligence reprovada** por falta de histórico contínuo de gestão de vulnerabilidades (GRC).
- **Churn em massa** após incidente multi-tenant (Red, GRC).

## 4. Perguntas em aberto

1. **Qual o custo real do VDP e do bounty privado?** Nenhuma persona trouxe dado medido. O Blue propõe medir horas reais no sistema de tickets durante 90 dias.
2. **Os valores do Dono são reais?** Na rodada 4, o Dono afirma ter pentest "já contratado" a R$ 30 mil/trimestre e custo de engenheiro de R$ 150/h. Na rodada 1, o pentest trimestral aparecia como preferência, não como contrato existente. É preciso confirmar se o contrato existe.
3. **Algum cliente ou prospect exige hoje SOC 2, ISO, SIG Lite ou CAIQ?** Algum contrato foi perdido ou travado por isso? O Dono pediu esse número e o GRC não respondeu com dados.
4. **A empresa consegue corrigir um crítico em dias?** Consegue consultar logs por tenant e revogar sessões? A resposta condiciona qualquer ampliação de descoberta (Blue).
5. **Qual teto anual de orçamento existe para recompensas**, se o bounty privado for adotado?
6. **A regra de "testar só entre tenants próprios" elimina o dever de notificação?** Ou ainda há risco residual, por exemplo se o pesquisador cruzar para um tenant real ao explorar um IDOR? Precisa de parecer jurídico.
7. **Um bounty privado exige NDA formal?** O GRC diz que sim. Red e Blue dizem que isso inviabiliza o programa.
8. **Quem é o dono técnico do canal?** Qual o SLA de reconhecimento? As propostas vão de 3 dias úteis (Dono) a "mais curto que isso" (Blue), sem número fechado.
9. **Existe hoje inventário de domínios, APIs e ambientes?** Há dados reais em staging?

## 5. Recomendação

Esta é a proposta de síntese da mesa. Ela combina pontos de consenso com decisões que ainda dependem das perguntas em aberto.

**Decisão já sustentada pelo consenso**
- Não abrir bug bounty público.

**Próximos 90 dias**
1. **Publicar um VDP com `security.txt`**, depois de revisão jurídica do safe harbor contra os termos de uso. As regras devem incluir:
   - não exfiltrar nem acessar dados de terceiros;
   - testar apenas com contas e tenants próprios;
   - rate limit.
2. **Definir o dono técnico do canal.** O suporte pode receber o e-mail, mas um engenheiro faz a triagem. Fixar SLAs por severidade. O GRC sugeriu, como exemplo, 7 dias para crítico e 30 para alto.
3. **Contratar um pentest focado** em isolamento multi-tenant, RBAC, SSO/SAML e APIs, **com reteste incluído**.
4. **Ativar os controles mínimos de investigação:**
   - logs por tenant de autenticação, API e ações administrativas;
   - inventário mínimo de domínios, APIs e ambientes;
   - playbook curto para IDOR confirmado.
5. **Montar o registro de vulnerabilidades** no sistema de tickets: data, severidade, dono, SLA, evidência de correção e exceções de risco aprovadas.
6. **Medir horas reais** de triagem, correção e comunicação para criar um baseline.

**Ponto de decisão ao fim dos 90 dias**

Convidar de 5 a 20 pesquisadores para um bounty privado apenas se as quatro condições abaixo forem atendidas:
- houver orçamento para pagar críticos em faixa competitiva;
- a correção de críticos ocorrer em dias;
- houver parecer jurídico sobre testes entre tenants próprios e sobre NDA;
- o baseline medido justificar o custo.

Se não houver verba para recompensas, a recomendação é **manter VDP e pentest**. Esse é o ponto de convergência entre Red team e Dono.

**Divergências que a recomendação não resolve**
- **Inventário e logs como pré-requisito:** Blue e Red apoiam, o Dono considera custo sem receita.
- **NDA no bounty privado:** o GRC exige, Red e Blue rejeitam.
- **SOC 2:** depende da resposta à pergunta 3 sobre exigência real de clientes.
