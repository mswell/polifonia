# Tema 2, resposta B

> Migrar a autenticação para passkeys agora ou esperar?

I'm planning to structure the session synthesis in Portuguese with sections on consensus, divergences, risks, open questions, and recommendation, being careful to separate fact from opinion and not invent positions. I'm also noting that Dono repeated itself verbatim in round 3 without engaging the critiques, then mislabeled round 4 as "round 3" with a reference to a call/video.

I'm comparing the different admin team numbers cited — 10 for Dono versus Red's 50-100, Blue's 30, and GRC's 50 — and checking factual claims like WebAuthn support, the MGM breach cost figures (which are inconsistently stated as ~$100M versus "centenas de milhões"), and the LGPD fine cap, which I think should be flagged as something to verify rather than stated outright.

I'm also noticing cost estimates are unvalidated (GRC's under R$30 mil for 50 users versus Dono's R$4-6 mil for 10), and there's inconsistency in which ISO 27001 version's clause numbers are being cited for asset classification and inventory — worth a light flag. The round 4 consensus seems to be converging on starting a pilot with privileged accounts and issuing two physical FIDO2 keys per person, with no synced passkeys.

For the privileged group: no SMS/email recovery, password/SMS disabled after key registration testing, break-glass credentials segregated under custody with alerts, and video isn't accepted as valid. The optional passkey rollout for the broader user base is framed as a conversion experiment rather than a fraud-economics play, which Dono accepted; risk acceptance will be signed by Dono with a 90-day review, and recovery/helpdesk remains the critical attack vector to address.

I'm now noting the disagreements: scope size varies widely (Dono says 10, Blue says 30, GRC says 50, Red says 50-100 including helpdesk agents), and the two-key-loss recovery process differs significantly across proposals -- ranging from Red's dual-approval-plus-24h-wait-plus-multichannel-alert, to Blue's manager/IAM validation with revocation and new key issuance, to GRC's in-person verification with HR/Security, to Dono's dual senior approval with a 24-48h wait and manager confirmation but no in-person requirement.

Pre-launch requirements also diverge: GRC wants a closed scope agreement, formal procedures and auditable evidence; Blue wants a minimum viable setup with logs and revocation testing; Red insists recovery must be ready day one; Dono wants a two-week risk assessment with proportional governance and no delays. Attestation, telemetry, and success criteria show similar splits -- GRC requires active attestation while Red relies on an AAGUID allowlist, Blue treats alerts as just one detection layer rather than the sole barrier, and success metrics range from Dono's 50% reduction in resets with zero account takeovers to Red's zero-bypass requirement in red-team testing.

I'm also noting disagreement on stop conditions: Dono halts the rollout after a single takeover via recovery or support costs exceeding 50% of the monthly reset budget, wanting to revert to the current model, while Blue stops by falling back to passwords to restore service and GRC stops via forced downgrade. There's tension between Dono's tolerance for more than two critical lockouts versus Red's four-hour admin lockout threshold, and I flag Dono's reset-rate metric across just ten admins as statistically weak -- that's my own analytical judgment, not a stated position. Dono also wants to move quickly with broader customer rollout afterward.

I'm cataloging the remaining disagreements: GRC won't scale to mass rollout without governance in place, Red wants customer-facing minimums like a 24-72 hour wait with notice and limited actions during that window, and Blue proposes contingency plans organized by cohort. Only Red has proposed adversarial testing, and cost estimates vary wildly between GRC's FAIR-based cap under R$30 thousand and Dono's much lower R$4-6 thousand figure, with nobody holding real numbers.

I'm listing the risk surface — break-glass processes becoming new attack targets, helpdesk social engineering, lockout-driven availability failures, permanent exceptions, cookie/session theft requiring short TTLs and reauthentication, malicious passkey registration, synced passkeys inheriting cloud account risk, deepfakes, regulatory exposure under LGPD and SOC2, unrepresentative pilot scale, and the reality that mass rollout still leaves password-based users exposed — alongside the open questions around real numbers, scope size, and whether to include helpdesk agents.

Now I'm working through recovery logistics for losing both keys overnight, who owns break-glass custody and off-hours dual approval, whether red-team testing is actually included, attestation policy, and the plan for mass/client rollout after 90 days with Blue's 15-minute revocation SLA — plus the unresolved question of who owns the recovery process, since Dono keeps repeating position without naming an owner. My recommendation leans toward framing this as a composite synthesis: start a pilot now with 30-50 users, decide on helpdesk agent scope, require two keys with no synced options and no SMS fallback once the second key is validated, split custody for offline break-glass, in-person recovery with dual approval and logging plus notification, and reconcile Red's 24-hour wait against Blue's concerns by applying the wait only to new credential registration while break-glass handles true emergencies — all gated by minimum prerequisites (POP, named owner, logging, revocation testing, signed risk acceptance) completable within two weeks, with unified success/stop criteria and red-team testing running in parallel.

I'm also factoring in Blue's 10-day data collection window before the pilot and deferring the mass-rollout decision to day 90 to keep scope tight. For the final write-up I'm planning a substantial but focused document, using tables to lay out the pilot design divergences, and clearly labeling statements as [Fato] or [Opinião] with a convention note at the top before diving into the full response.

# Síntese da Sessão: Migrar a autenticação para passkeys agora ou esperar?

**Convenção:** **[Fato]** indica um registro do que foi dito ou proposto na sessão, ou uma afirmação técnica não contestada. **[Opinião]** indica a posição ou avaliação de uma persona. **[Não verificado]** indica um número ou afirmação citada sem fonte ou dado da empresa. A seção *Recomendação* é avaliação desta síntese, não de uma persona.

**Evolução das posições.** Na rodada 1, Red e Blue defendiam migrar agora, o GRC defendia esperar e o Dono aceitava migrar se o custo fosse baixo. Na rodada 4, as quatro personas aceitaram iniciar já um piloto de 90 dias restrito a contas privilegiadas. A divergência passou a ser de desenho, não de decisão.

---

## 1. Consensos

Na rodada 4, todas as personas concordaram com os pontos abaixo, salvo indicação em contrário.

- **Piloto agora, restrito a contas privilegiadas** (admins/TI e financeiro). O GRC deixou de exigir "esperar" e aceitou destravar o piloto com condições. **[Fato]**
- **Duas chaves FIDO2 físicas por pessoa**, uma principal e uma reserva. **[Fato]**
- **Senha e SMS desativados no grupo do piloto.** O Blue condiciona a desativação ao registro e teste da segunda chave. **[Fato]**
- **Sem recuperação por SMS ou e-mail** no grupo do piloto. **[Fato]**
- **Sem passkey sincronizada em nuvem pessoal no grupo privilegiado.** Red, Blue e GRC disseram isso explicitamente. O Dono não comentou, mas propôs apenas chaves físicas. **[Fato]**
- **Conta break-glass segregada**, sob custódia e com alerta a cada uso. **[Fato]**
- **Vídeo não vale como mecanismo de recuperação.** O Red retirou a proposta após as críticas de Blue e GRC sobre deepfake e pressão sobre o atendente. **[Fato]**
- **O recovery e o helpdesk são o vetor principal de risco**, hoje e depois da migração. **[Opinião compartilhada]**
- **Passkey opcional para a base não conta como redução de fraude** enquanto senha e SMS continuarem como rota equivalente. Red e Blue fizeram a crítica, e o Dono a aceitou na rodada 4, reclassificando a passkey opcional como experimento de conversão. **[Fato]**
- **O aceite de risco residual é assinado pelo Dono do negócio**, com revisão em 90 dias. O GRC propôs, o Red apoiou e o Dono aceitou. **[Fato]**
- **A revogação no IdP invalida a passkey**, mesmo que a chave continue na nuvem pessoal do funcionário, porque ela é vinculada ao relying party. O Red afirmou e o GRC aceitou a correção. **[Fato técnico não contestado]**
- **Não existem números reais da empresa.** Ninguém apresentou custo de reset, volume de ATO ou custo de migração com base em dados internos. **[Fato]**

---

## 2. Divergências

### 2.1 Desenho do piloto (posições da rodada 4)

| Item | Red | Blue | GRC | Dono |
|---|---|---|---|---|
| **Tamanho** | 50–100 contas | 30 | 50 | 10 (5 TI + 5 financeiro) |
| **Quem entra** | Admins de IdP/nuvem, financeiro com poder de pagamento e **atendentes do helpdesk** | IAM, infraestrutura, financeiro e parte do plantão | TI/admins e financeiro | TI e financeiro |
| **Attestation** | Allowlist de AAGUID, só no grupo privilegiado | Não como única barreira; prefere chaves corporativas gerenciadas | "Attestation ativa" obrigatória e chaves registradas no inventário de ativos | Não mencionou |
| **Recovery (perda das duas chaves)** | Segunda chave ou presencial, aprovação dupla, espera de 24h e aviso multicanal | Chamado, validação por gestor + IAM, revogação e nova chave | Presencial com RH/Segurança e aprovação dupla registrada (CISO + gestor) | Aprovação dupla por dois seniores, espera de 24–48h e confirmação do gestor; **sem etapa presencial** |
| **Testes adversariais** | Ataque próprio nos dias 30 e 75 (helpdesk, AiTM, cookie roubado seguido de cadastro de chave) | Não propôs | Não propôs | Não propôs |

### 2.2 Critérios de sucesso

- **Red:** zero bypass nos testes, queda nos resets e recovery legítimo resolvido em até 4h.
- **Blue:** 100% dos usuários com duas chaves, senha e SMS removidos, revogação em até 15 min, zero recovery não autorizado e nenhum incidente crítico de indisponibilidade.
- **GRC:** 100% dos fluxos de recovery e revogação com trilha de auditoria completa e zero exceções informais.
- **Dono:** zero takeover, redução de pelo menos 50% nos resets e nenhuma falha que pare a operação de TI ou financeiro.

### 2.3 Critérios de parada (o ponto mais sensível)

- **Red:** qualquer credencial registrada sem autorização, uso de break-glass sem ticket ou admin bloqueado por mais de 4h.
- **Blue:** qualquer bypass por suporte, falha de revogação ou **retorno à senha** para restaurar serviço.
- **GRC:** qualquer **downgrade forçado**, falha de retenção de logs do IdP ou indisponibilidade por falha no break-glass.
- **Dono:** um takeover via recovery, mais de dois bloqueios críticos ou custo de suporte acima de 50% do custo mensal de resets. Nesse caso, "volto ao modelo atual".

**[Fato]** Há conflito direto. Para Blue e GRC, voltar à senha é motivo de parada. Para o Dono, voltar à senha é a consequência da parada. Além disso, o gatilho do Dono é o próprio takeover, enquanto os demais param em sinais anteriores, como bypass ou credencial não autorizada.

### 2.4 Pré-requisitos antes do dia 1

- **GRC:** termo de escopo fechado, procedimento operacional formalizado e evidência auditável. Argumenta que, sem procedimento escrito, o atendente improvisa sob pressão. **[Opinião]**
- **Blue:** apenas o mínimo operável: procedimento, dono do recovery, logs e teste de revogação. O restante é atualizado com os dados do piloto. **[Opinião]**
- **Red:** o recovery precisa estar pronto no dia 1, porque ele é o controle, não um documento. **[Opinião]**
- **Dono:** risk assessment em duas semanas e governança "proporcional", sem adiar o piloto. **[Opinião]** O GRC interpreta "governança em paralelo" como lançar sem controle. O Dono rejeita essa leitura.

### 2.5 Outras divergências

- **Telemetria.** O Dono considerou a telemetria "excessiva" na rodada 2. O Blue responde que se trata apenas de eventos nativos do IdP e poucas regras correlacionadas. O Red prefere bloqueio a alerta. O Blue concorda que alertas não substituem bloqueio e servem para detectar falha de processo. **[Opinião]**
- **Espera e aprovação dupla.** O Blue alerta que, sem plantão, esses controles podem bloquear uma mudança urgente e virar incidente de disponibilidade. O Red e o Dono mantêm a espera. **[Opinião]**
- **Base de clientes e usuários gerais.** O Red quer, no mínimo, espera de 24–72h antes de registrar nova passkey após recovery, aviso em todos os canais e limite de ações sensíveis. O GRC rejeita a massa sem governança. O Blue propõe remoção da contingência por coortes. O Dono quer velocidade sem travar vendas. **[Opinião]**

**Registro de processo.** **[Fato]** A intervenção do Dono na rodada 3 repetiu literalmente o texto da rodada 2 e não respondeu às críticas daquela rodada. As respostas vieram na rodada 4, que o próprio texto rotula como "rodada 3".

---

## 3. Riscos

Riscos levantados na sessão:

- **Downgrade e fallback.** Se senha ou SMS continuarem como rota equivalente, o atacante escolhe essa rota e a passkey vira enfeite. (Red; Blue concorda)
- **Engenharia social no helpdesk.** O atacante se passa por um executivo e pede reset. O Red cita o caso Scattered Spider/MGM. (Red; Blue e GRC concordam)
- **Break-glass como novo alvo.** Se for uma senha comum, será atacada. Por isso, a proposta é que seja offline, em cofre, sem SMS e com alerta a cada uso. (Red)
- **Registro de passkey maliciosa** após roubo de sessão por infostealer. (Red)
- **Roubo de sessão pós-login.** A passkey não protege o cookie. Mitigação proposta: tempo de vida curto da sessão e reautenticação para ações sensíveis. (Red)
- **Passkey sincronizada** herda a segurança da conta Apple, Google ou do gerenciador de senhas, sem visibilidade nem trilha de auditoria. (Red e GRC)
- **Indisponibilidade e lockout.** Desligar a senha sem reserva, revogação e recovery validados troca o risco de takeover pelo de bloqueio operacional. (Blue)
- **Exceções "temporárias" que viram permanentes** sem aceite de risco assinado. (GRC)
- **Risco de privacidade** em validação por imagem ou biometria sem avaliação de impacto à privacidade. (GRC)
- **Regulatório e contratual:** sanção da ANPD, ressalvas em SOC 2 ou ISO 27001 e perda de clientes B2B. (GRC)
- **Implementação "leve" que corta o recovery** anula a economia prometida. (Red e Blue)

**Afirmações a verificar:**

- **Custo do incidente MGM.** O Red usou valores inconsistentes ("~100 milhões de dólares" em uma passagem, "centenas de milhões" em outra). Confirmar a fonte antes de usar o número em material decisório. **[Não verificado]**
- **Multa de "até 2% do faturamento" pela LGPD.** O GRC omitiu que a lei também limita a multa a R$ 50 milhões por infração (art. 52). **[Não verificado]**
- **Controles da ISO 27001.** O GRC citou A.5.17 e A.8.1 para inventário e BYOD. Convém confirmar a versão da norma, porque a numeração mudou entre a edição de 2013 e a de 2022. **[Não verificado]**
- **Custos do piloto.** O GRC estimou menos de R$ 30 mil para cerca de 50 usuários. O Dono estimou R$ 4–6 mil para 10 admins. Ambas são estimativas sem base documentada. **[Não verificado]**

**Riscos não levantados pelas personas (avaliação desta síntese):** **[Opinião]**

- Um piloto de 10 contas gera pouca evidência estatística. Uma meta de "redução de pelo menos 50% nos resets" em 10 pessoas é pouco informativa.
- Se o piloto não incluir os atendentes do helpdesk, o vetor mais citado na sessão não é testado.

---

## 4. Perguntas em aberto

1. **Números reais.** Quantos resets ocorrem por mês e a que custo por ticket? Quantos ATOs confirmados e com que perda média? Qual o custo por usuário da migração? O Blue propôs levantar esses dados em 10 dias. Ninguém foi designado para isso. **[Fato]**
2. **Tamanho e composição do piloto.** O piloto terá 10, 30, 50 ou 100 contas? Os atendentes do helpdesk entram (proposta apenas do Red)?
3. **Recovery quando a pessoa perde as duas chaves.** A etapa presencial é obrigatória? Quem aprova, e quem aprova fora do horário comercial?
4. **Break-glass.** Quem tem a custódia (o Dono sugeriu o CISO; o GRC, custódia dividida)? Como é testado e como cada uso é revisado?
5. **Dono do processo de recovery.** O Blue e o GRC exigem que exista, mas nenhum nome ou área foi definido.
6. **O que acontece se o piloto parar.** Voltar à senha, como quer o Dono, contradiz os critérios de parada de Blue e GRC. É preciso definir o plano de rollback sem que ele vire um downgrade permanente.
7. **Attestation.** A política será allowlist de AAGUID, attestation obrigatória ou nenhuma das duas?
8. **Testes adversariais.** Os testes do Red nos dias 30 e 75 entram no escopo oficial?
9. **Prazo de revogação.** O alvo de 15 minutos (proposta do Blue) é aceito pelos demais?
10. **Depois do dia 90.** Qual o critério para levar a migração a usuários gerais e clientes, e com quais controles mínimos de recovery?

---

## 5. Recomendação

*Esta seção é a avaliação desta síntese, construída sobre os pontos de convergência da sessão. Não é posição de nenhuma persona.*

**Iniciar o piloto agora, em vez de esperar.** O debate sobre "agora ou esperar" se esgotou: todas as personas aceitam um piloto imediato e restrito. O que falta decidir são cinco pontos de desenho, que podem ser fechados em até duas semanas. Esse é o prazo que o próprio Dono aceitou para o risk assessment.

1. **Escopo de 30 a 50 contas**, incluindo admins de IdP e nuvem, financeiro com poder de pagamento e uma amostra de atendentes do helpdesk. Dez contas geram evidência fraca, e o helpdesk é o vetor central da discussão.
2. **Credenciais:** duas chaves FIDO2 corporativas inventariadas e restrição de modelo (AAGUID) no grupo. Sem passkey sincronizada. Senha e SMS desligados logo após o registro e teste da segunda chave, combinando a proposta do Red com a ressalva do Blue.
3. **Recovery da perda das duas chaves:** etapa presencial, aprovação dupla registrada no sistema e espera com aviso antes de ativar a nova chave. Emergências fora do horário passam pelo break-glass, que fica offline, sob custódia dividida e gera revisão obrigatória a cada uso. Isso responde à preocupação do Blue com disponibilidade sem abrir um caminho remoto.
4. **Mínimo antes do dia 1:** procedimento operacional escrito, dono do recovery nomeado, logs do IdP habilitados, teste de revogação executado e aceite de risco assinado pelo Dono, com revisão no dia 90. Essa é a interseção das exigências de GRC e Blue.
5. **Critério de parada único:** qualquer bypass de recovery, credencial registrada sem autorização, uso de break-glass sem ticket ou falha de revogação. **Rollback não reativa a senha por padrão.** Qualquer reativação exige um novo aceite de risco.
6. **Critério de sucesso:** zero bypass nos testes adversariais dos dias 30 e 75, revogação dentro do prazo acordado, recovery legítimo em até 4h, trilha de auditoria completa e nenhum incidente crítico de indisponibilidade.
7. **Em paralelo:** levantar em 10 dias os números de reset, ATO e custo, com um responsável nomeado. Esses dados alimentam a decisão do dia 90 sobre usuários gerais e clientes, que deve ser tratada como uma decisão separada.
