# Pesquisa: domínios disponíveis para Polifonia (issue #2)

Consultado em **2026-10-22**. Fontes primárias: RDAP/whois dos registros (Verisign, Google Registry, PIR, NIC.ai, NIC.io, .CO, .SO, Registro.br) e a API pública de preços da Porkbun. Nada foi registrado, comprado ou enviado por formulário.

> Disponibilidade muda a qualquer momento. Confirme no carrinho do registrar antes de pagar, porque um domínio livre pode ter **preço premium** e o whois/RDAP não mostra isso (ver "Não verificado").

## Top 3 recomendados

| # | Domínio | Registro | Renovação | Por quê |
|---|---------|----------|-----------|---------|
| 1 | **polifonia.ai** | US$ 82,70/ano, **mínimo de 2 anos** (≈ US$ 165,40 na entrada) | US$ 82,70/ano (renovações também em blocos de 2 anos) | Nome exato e o TLD casa com o produto (personas de IA). É o mais caro, mas fica bem num SaaS B2B. |
| 2 | **polifonia.app** | US$ 8,75 no 1º ano | US$ 14,93/ano | Nome exato e barato. O .app exige HTTPS (HSTS preload em todo o TLD), o que não pesa para um SaaS. |
| 3 | **usepolifonia.com** (ou getpolifonia.com) | US$ 11,08/ano | US$ 11,08/ano | Garante um .com enquanto o polifonia.com estiver nas mãos de outra pessoa. É o formato que muitos SaaS adotam (`use…`/`get…`). |

**Para o Brasil:** o `polifonia.com.br` está ocupado. Registre **polifonia.ia.br** ou **polifonia.app.br** no Registro.br (R$ 40/ano, mesmo valor na renovação) para ter presença .br e proteger a marca.

**Combo sugerido:** polifonia.ai como principal, polifonia.app e polifonia.ia.br como defesa e redirect. Custo ≈ US$ 165 + US$ 9 + R$ 40 no ano 1. Depois, ≈ US$ 98/ano + R$ 40/ano.

## Status de cada domínio

### Livres (registro não encontrado no registro)

| Domínio | Evidência | Preço Porkbun reg / renov (US$) |
|---|---|---|
| polifonia.ai | `whois polifonia.ai` (whois.nic.ai) → "Domain not found." | 82,70 / 82,70 (mín. 2 anos) |
| polifonia.app | RDAP Google Registry `pubapi.registry.google/rdap/domain/polifonia.app` → 404 | 8,75 / 14,93 |
| polifonia.dev | RDAP Google Registry → 404 | 8,75 / 12,87 |
| polifonia.io | `whois polifonia.io` (NIC.io) → "Domain not found." | 28,12 / 51,80 |
| polifonia.co | `whois polifonia.co` → "DOMAIN NOT FOUND" | 15,76 / 31,20 |
| polifonia.so | `whois polifonia.so` → "No Object Found" | não está na lista da Porkbun (preço não verificado) |
| polifonia.chat | rdap.org → 404 (não reconfirmado no registro) | 5,66 / 40,68 |
| usepolifonia.com | RDAP Verisign `rdap.verisign.com/com/v1/domain/usepolifonia.com` → 404 | 11,08 / 11,08 |
| getpolifonia.com | RDAP Verisign → 404 | 11,08 / 11,08 |
| trypolifonia.com | RDAP Verisign → 404 | 11,08 / 11,08 |
| polifoniahq.com | RDAP Verisign → 404 | 11,08 / 11,08 |
| polifonia.ia.br | API Registro.br `registro.br/v2/ajax/avail/raw/polifonia.ia.br` → `status:0` (livre) | R$ 40 / R$ 40 |
| polifonia.app.br | Registro.br → `status:0`; `whois` → "No match" | R$ 40 / R$ 40 |
| polifonia.tec.br, polifonia.net.br, usepolifonia.com.br | `whois` (whois.registro.br) → "No match" | R$ 40 / R$ 40 |

Fontes de preço:
- Porkbun, API pública de preços `https://api.porkbun.com/api/json/v3/pricing/get`, consultada em 2026-10-22: com 11,08/11,08; ai 82,70/82,70; app 8,75/14,93; io 28,12/51,80; co 15,76/31,20; dev 8,75/12,87; chat 5,66/40,68.
- .ai com mínimo de 2 anos no registro e na renovação, regra do registry operado pela Identity Digital: [NameSilo](https://www.namesilo.com/blog/en/domain-name-search/ai-domain-registry-rules-pricing-and-renewals) e [ResellerClub KB](https://www.resellerclub.com/help/article/AI-Domain-Name-Rules-and-Requirements). São fontes secundárias e não li a política do registry diretamente.
- .br a R$ 40/ano, por até 10 anos, citando o NIC.br: [Teletime, 14/10/2026](https://teletime.com.br/14/10/2026/br-6-milhoes/). Não consegui carregar a página oficial `registro.br/dominio/precos/`, que é renderizada em JS.
- A Cloudflare Registrar cobra a preço de custo, sem markup ([cloudflare.com/products/registrar](https://www.cloudflare.com/products/registrar/)), e aceita .com/.ai/.app/.dev. Deve sair igual ou um pouco abaixo da Porkbun. **Não verifiquei os valores exatos**, porque a página não lista preços.

### Ocupados

| Domínio | Dono / uso | À venda? |
|---|---|---|
| **polifonia.com** | Registrado em 1998-08-13 e expira em 2027-08-12. Registrar Spaceship, Inc., status `client transfer prohibited`, NS `*.abovedomains.com` (RDAP rdap.org/Verisign). | **Talvez.** A página estacionada diz "This domain may be for sale" e leva ao [Above.com Marketplace](https://www.above.com/marketplace/polifonia.com), que só oferece "Make an Offer" em USD. **Não há preço listado** (nem Buy Now nem oferta mínima). Uma palavra de dicionário em .com registrada desde 1998 costuma passar dos 4 dígitos em US$, mas isso é **estimativa não verificada**. Se quiser, faça uma oferta inicial baixa por um intermediário (escrow). |
| polifonia.com.br | Pessoa física (Daniel Pessoa Gurgel), registrado em 2012-06-12 e expira em 2027-06-12. NS mediatemple.net, status `published` (whois.registro.br e API Registro.br `status:2`). | Não encontrei sinal de venda. Daria para tentar contato direto. |
| polifonia.net | Registrado em 2025-06-19 via Namecheap, expira em 2027-06-19. A página de estacionamento remete a um marketplace. | Possivelmente, mas sem preço (não verificado). |
| polifonia.org | Registrado em 2025-11-18 via PDR, **expira em 2026-11-18**. | Desconhecido. Vale acompanhar se cai depois da expiração. |
| polifonia.eu | Ativo (NS leaseweb). | Não investigado. |

## Não verificado / riscos

- **Preço premium:** o RDAP/whois não informa se um nome livre é premium. Antes de pagar, confirme no carrinho que polifonia.ai e polifonia.app saem pelo preço padrão.
- **Marca:** "Polifonia" é palavra comum (polifonia, polyphony) e já existem projetos com esse nome, como o polifonia.eu. Esta pesquisa não cobre busca no INPI. Faça uma checagem de marca na classe 42 (software/SaaS) antes de investir.
- O .com.br exige CPF/CNPJ do titular.
