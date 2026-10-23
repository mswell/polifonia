# Tema 2, resposta A

> Migrar a autenticação para passkeys agora ou esperar?

The user wants a structured Portuguese-language analysis covering multiple angles on passkeys: the FIDO2/WebAuthn standard, synced versus device-bound credentials, phishing resistance, account recovery as a vulnerability, how fallback methods can undermine the stronger factor, plus adoption, UX, support costs, and NIST 800-63B compliance considerations.

Then there's the ecosystem complexity — Apple/Google/Microsoft syncing, the still-maturing credential exchange protocols for portability, hybrid cross-device flows, attestation limitations, and enterprise device-bound deployments. I also need to flag real risks like cloud account takeover, downgrade attacks forcing weaker fallbacks, and infostealer cookie theft that bypasses passkeys entirely, along with shared-device and accessibility concerns.

I'm landing on a phased recommendation rather than all-or-nothing: opt-in for customers, mandatory hardware-bound keys for privileged staff, hardened recovery flows, and measurable criteria before deprecating passwords — with open questions tailored to B2C versus B2B context and a roadmap with KPIs.

# Passkeys: migrar agora ou esperar?

Esta análise junta as visões de quatro papéis: **Red Team** (ataque), **Blue Team** (defesa e operação), **GRC** (governança, risco e conformidade) e **Dono do Negócio** (receita, experiência e custo).

---

## 1. Consensos

1. **Passkeys resistem a phishing de verdade.** A credencial fica vinculada ao domínio (origin binding) e não há segredo compartilhado para vazar. Isso neutraliza phishing clássico, proxies AiTM (Evilginx e similares), credential stuffing e password spraying. Nenhum outro fator de uso massivo oferece isso. SMS, TOTP e push não oferecem.

2. **O problema não é a passkey, é tudo em volta dela.** Os quatro papéis concordam que o risco migra para:
   - recuperação de conta,
   - métodos de fallback (senha, SMS, e-mail),
   - cadastro inicial (enrollment),
   - sessão pós-autenticação (cookies e tokens).

3. **"Big bang" é inviável.** Ninguém defende desligar senhas de uma vez. A migração será gradual, e haverá um período de convivência com métodos legados.

4. **Contas privilegiadas devem ir primeiro.** Admins, acesso a produção, financeiro e suporte com poder de reset de conta são o alvo de maior retorno.

5. **O ecossistema já está maduro o suficiente para começar.** Há suporte nativo em Apple, Google e Microsoft, nos principais navegadores e nos IdPs (Entra ID, Okta, Ping, Keycloak etc.). A referência NIST SP 800-63B (rev. 4) já reconhece passkeys sincronizadas como autenticadores válidos para AAL2.

---

## 2. Divergências

| Tema | Red Team | Blue Team | GRC | Dono do Negócio |
|---|---|---|---|---|
| **Urgência** | "Agora. Phishing e AiTM são o vetor nº 1 de takeover." | "Agora para internos. Para clientes, precisamos de telemetria antes." | "Depende do apetite a risco e de exigências regulatórias do setor." | "Só se não derrubar a conversão nem explodir o suporte." |
| **Synced vs. device-bound** | Synced amplia a superfície: comprometer a conta iCloud/Google expõe as passkeys. | Device-bound (chave FIDO2, TPM) para privilegiados. Synced para o resto. | Synced não permite attestation confiável, o que pesa em auditoria de alto nível (AAL3). | Synced é o que viabiliza adoção. Chave física não escala para cliente final. |
| **Fallback** | "Se a senha continua aceita, o atacante faz downgrade. O ganho é parcial." | "Precisamos do fallback no início, com monitoramento e step-up." | "Exige documentar o risco residual do fallback e o prazo para removê-lo." | "Remover o fallback cedo gera bloqueio de clientes e churn." |
| **Lock-in de plataforma** | Pouco relevante para o ataque. | A portabilidade entre ecossistemas ainda amadurece (padrões CXP/CXF da FIDO). | Concentração em poucos provedores é risco de terceiros. | Preocupa quem tem base dividida entre iOS, Android e Windows. |
| **Momento** | Esperar é aceitar mais tempo de exposição a phishing. | Esperar só faz sentido se o IdP atual não suportar bem passkeys. | Esperar a próxima revisão de política ou auditoria pode ser mais eficiente. | Esperar concorrentes validarem a UX reduz risco de produto. |

**Síntese das divergências:**
- O conflito central é **segurança máxima (remover fallback, exigir device-bound)** contra **adoção e experiência (synced, fallback mantido)**.
- O conflito secundário é **começar já** contra **esperar maturidade** de portabilidade e attestation.

---

## 3. Riscos

### 3.1 Riscos de migrar agora

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | **Ataque de downgrade:** o atacante ignora a passkey e usa senha ou SMS ainda ativos | Alta | Alto | Desativar a senha por conta após o cadastro da passkey (opt-in), step-up em fallback, alertas |
| R2 | **Recuperação de conta fraca** vira o novo ponto de entrada (engenharia social no suporte, e-mail comprometido) | Alta | Crítico | Recuperação com verificação forte, período de espera (cooldown), notificação em todos os canais, revisão humana para contas sensíveis |
| R3 | **Comprometimento da conta de nuvem** do usuário (Apple ID, Google), expondo passkeys sincronizadas | Média | Alto | Device-bound para privilegiados, sinais de risco no login, orientação ao usuário |
| R4 | **Roubo de sessão pós-login** por infostealer ou cookie hijacking. A passkey não protege isso | Alta | Alto | Sessões curtas, vinculação de token a dispositivo (DBSC/DPoP quando disponível), reautenticação em ações críticas |
| R5 | **Cadastro sequestrado:** o atacante já logado com senha registra a própria passkey | Média | Alto | Exigir step-up para cadastrar passkey, notificar o usuário, listar e permitir revogar passkeys |
| R6 | **Falhas de UX** em dispositivos antigos, uso compartilhado ou fluxo cross-device (QR/Bluetooth) | Média | Médio | Fallback controlado, testes por segmento, comunicação clara |
| R7 | **Aumento de chamados** de suporte na transição | Alta | Médio | Treinar o suporte, FAQ, rollout gradual |
| R8 | **Acessibilidade e inclusão** (usuários sem smartphone moderno ou sem biometria) | Média | Médio | Manter alternativa segura (PIN do dispositivo, chave física) |

### 3.2 Riscos de esperar

| # | Risco | Prob. | Impacto |
|---|---|---|---|
| E1 | Continuidade de **account takeover por phishing e AiTM**, que contorna MFA por SMS, TOTP e push | Alta | Crítico |
| E2 | **Fadiga de MFA push** em contas internas | Média | Alto |
| E3 | **Defasagem competitiva e regulatória**: exigências crescentes de MFA resistente a phishing (ex.: PCI DSS 4.0, CISA, setor financeiro) | Média | Médio/Alto |
| E4 | **Custo contínuo** de reset de senha, SMS e fraude | Alta | Médio |
| E5 | **Dívida técnica**: a migração fica mais cara quanto mais tarde começar | Média | Médio |

**Leitura do Red Team:** o risco E1 sozinho supera a maioria dos riscos de migrar, *desde que* R1, R2 e R5 sejam tratados. Sem isso, a passkey vira só "mais um método", e o atacante continua entrando pela porta antiga.

---

## 4. Perguntas em aberto

**Contexto do negócio**
1. O público é B2C, B2B, workforce (funcionários) ou uma combinação? A estratégia muda bastante entre eles.
2. Qual a distribuição de plataformas e dispositivos da base (iOS, Android, Windows, navegadores antigos)?
3. Quanto custam hoje o account takeover, a fraude e o suporte de reset de senha?

**Técnica**

4. O IdP ou o stack de autenticação atual suporta WebAuthn de forma nativa e madura, incluindo conditional UI/autofill, múltiplas passkeys por conta e revogação?
5. Temos telemetria para medir sucesso de login, abandono e uso de fallback por método?
6. Como as sessões são protegidas depois da autenticação? Há vinculação a dispositivo?
7. Há usuários em contextos especiais, como quiosques, dispositivos compartilhados, call center ou ambientes sem Bluetooth?

**Risco e conformidade**

8. Algum regulador, contrato ou auditoria exige AAL3 ou attestation de hardware para algum grupo?
9. Qual o apetite a risco aceito para o fallback, e por quanto tempo?
10. Como fica o risco de terceiros com dependência de Apple, Google e Microsoft para sincronização?

**Operação**

11. Qual é o processo de recuperação de conta hoje, e ele resistiria a um atacante determinado?
12. O suporte está preparado para validar identidade sem virar vetor de engenharia social?

---

## 5. Recomendação

### Começar agora, de forma faseada, com a recuperação de conta endurecida antes de escalar

Esperar não reduz o risco principal (phishing e AiTM). Apenas o prolonga. Migrar sem tratar fallback e recuperação, por outro lado, gera falsa sensação de segurança. A recomendação é **migrar agora, por fases, com critérios objetivos de avanço**.

### Roadmap sugerido

**Fase 0: Preparação (0 a 2 meses)**
- Fazer um assessment do IdP e do suporte a WebAuthn.
- **Endurecer a recuperação de conta** antes de tudo (cooldown, notificações, verificação forte, roteiro anti-engenharia social para o suporte).
- Instrumentar métricas de autenticação por método.
- Definir política: quem usa synced, quem usa device-bound e qual o prazo de convivência com legado.

**Fase 1: Workforce privilegiado (1 a 4 meses)**
- Passkeys **device-bound obrigatórias** (chaves FIDO2 ou TPM) para admins, DevOps, financeiro e suporte com poder de reset.
- Bloquear senha e MFA fraco para esses perfis após o cadastro.
- Ter um processo de break-glass documentado e auditado.

**Fase 2: Workforce geral (3 a 8 meses)**
- Passkeys (synced aceitas) como método padrão.
- Remover push sem number matching e SMS.
- Políticas de acesso condicional e dispositivo gerenciado.

**Fase 3: Clientes, em opt-in incentivado (4 a 12 meses)**
- Oferecer passkey no login e após o login bem-sucedido (conditional UI / autofill).
- Exigir step-up para cadastrar passkey e notificar o usuário.
- Dar ao usuário a opção de "desativar senha da minha conta".
- Fazer testes A/B de conversão e abandono por segmento.

**Fase 4: Redução do legado (12 meses ou mais)**
- Tornar a passkey o padrão para novas contas.
- Restringir progressivamente os fallbacks (senha apenas com step-up e sinais de risco).
- Fazer um plano de descontinuação de SMS como fator.

### Controles transversais obrigatórios
- Proteção de sessão: tokens de vida curta, reautenticação em ações sensíveis, vinculação de sessão a dispositivo quando viável.
- Detecção de downgrade: alertar quando uma conta com passkey autentica por fallback.
- Gestão pelo usuário: listar, nomear e revogar passkeys.
- Red Team contínuo testando recuperação, fallback e cadastro, e não apenas a passkey em si.

### Critérios para avançar de fase (KPIs)
- Taxa de sucesso de login com passkey **≥ a do método atual**.
- Chamados de suporte relacionados a autenticação **estáveis ou em queda** após o pico inicial.
- **Queda mensurável** de account takeover e fraude nos grupos migrados.
- Uso de fallback por contas com passkey **abaixo do limite definido** (ex.: menos de 5%) e em queda.

### Quando faria sentido esperar
Esperar só se justifica se **todas** estas condições forem verdadeiras:
- o IdP atual não suporta passkeys e a troca de IdP já está planejada no curto prazo;
- não há histórico relevante de phishing ou account takeover;
- não há pressão regulatória.

Mesmo nesse caso, a Fase 0 (endurecer recuperação e instrumentar métricas) e a Fase 1 (privilegiados com chaves FIDO2) devem começar já. Elas trazem ganho imediato e independem da plataforma final.

---

**Resumo em uma frase:** passkeys já valem a pena, mas o ganho real só aparece quando recuperação de conta, fallback e sessão são tratados com o mesmo rigor. Comece pelos privilegiados, meça tudo e escale com base em dados.
