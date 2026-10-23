# Tema 2, resposta B

> Migrar a autenticação para passkeys agora ou esperar?

Preciso manter o texto em até 450 palavras, em português, organizado por seções, separando claramente fatos de opiniões com rótulos [Fato]/[Opinião]. Estou revisando os fatos técnicos: passkeys usam FIDO2/WebAuthn, são resistentes a phishing por serem vinculadas à origem, sincronizam via Apple/Google/Microsoft (com a recuperação sendo o ponto fraco), e o NIST SP 800-63B rev4 já aceita autenticadores sincronizados no nível AAL2.

Também considero que o PCI DSS 4.0 exige MFA e que passkeys podem atender a esse requisito — vou redigir a resposta de forma concisa e cuidadosa.

# Passkeys: migrar agora ou esperar?

**Legenda:** [F] = fato verificável · [O] = opinião/posição de um papel

## Consensos
- [F] Passkeys (FIDO2/WebAuthn) são vinculadas ao domínio e resistem a phishing e credential stuffing, ao contrário de senha + SMS/OTP.
- [F] A recuperação de conta passa a ser o elo mais fraco. Se ela cair para e-mail ou SMS, o ganho encolhe.
- [O] Todos concordam que não se deve desligar senhas de imediato. Haverá um período de convivência.

## Divergências

**1. Red team × Dono do negócio: migrar já ou depois**
- Red team [O]: o phishing de credenciais e o bypass de MFA (AiTM, fadiga de push) são vetores ativos hoje. Cada trimestre de espera mantém a superfície aberta.
- Dono [O]: a mudança afeta o funil de login. Um aumento de tickets ou abandono tem custo imediato e mensurável, enquanto o ganho de segurança é probabilístico.

**2. Blue team × Red team: passkeys sincronizadas ou vinculadas ao dispositivo**
- Blue team [O]: as sincronizadas (iCloud, Google, gerenciadores de senha) viabilizam a adoção. [F] O NIST SP 800-63B (suplemento de 2024) as aceita em AAL2.
- Red team [O]: elas transferem o risco para a conta do provedor de nuvem, que fica fora do nosso controle. Contas admin e privilegiadas exigem chave de hardware.

**3. GRC × Blue team: urgência regulatória**
- GRC [O]: [F] PCI DSS 4.0 e boas práticas pedem MFA, mas nenhuma norma exige passkeys. Migrar sem trilha de auditoria, política e DPIA cria passivo.
- Blue [O]: esperar por uma exigência formal é gestão reativa. Passkeys simplificam a evidência de MFA resistente a phishing.

**4. Dono × GRC: dependência de fornecedores**
- Dono [O]: acoplar o login a Apple, Google e Microsoft é um risco estratégico.
- GRC [O]: o padrão é aberto. O lock-in está no ecossistema do usuário, não no nosso backend.

## Riscos
- Recuperação fraca (e-mail/SMS) anulando o ganho. [F] É o vetor clássico de account takeover.
- Fallback permanente para senha, criando duas superfícies em vez de uma.
- Exclusão de usuários com dispositivos antigos ou compartilhados.
- Engenharia social no suporte durante a transição.
- Perda de acesso em massa caso o usuário perca a conta do provedor.

## Perguntas em aberto
- Qual % da base tem dispositivos compatíveis? (Requer telemetria; hoje é desconhecido.)
- Quanto custa hoje o ATO (fraude + suporte) em comparação ao custo projetado da migração?
- O IdP ou stack atual suporta attestation e políticas por tipo de autenticador?
- Qual fluxo de recuperação é aceitável sem reintroduzir phishing?

## Recomendação
**Migrar agora, em fases, e não esperar.**
1. **Imediato:** contas privilegiadas e de funcionários com chaves de hardware vinculadas ao dispositivo (atende ao red team).
2. **Clientes:** passkeys sincronizadas como opção padrão e opt-in, com senha mantida como fallback monitorado (atende ao dono).
3. **Pré-requisito bloqueante:** redesenhar a recuperação antes da fase 2 (atende a GRC e ao red team).

**Métricas de controle:** taxa de adoção, tickets de suporte, conversão do login e incidentes de ATO.

**Condição de mudança:** se o piloto mostrar queda de conversão no login acima do limite acordado com o negócio (ex.: >2%), ou se a telemetria indicar menos de ~60% de dispositivos compatíveis, a fase de clientes é congelada. Nesse caso, apenas a fase interna e privilegiada continua.
