# Integração Google Ads — dry-run e execução

Documento da camada de execução do protótipo. Explica como a aprovação de uma proposta vira
uma execução, como o adaptador Google Ads funciona e o que falta para operar de verdade.

> **Estado atual em produção:** `GOOGLE_ADS_MODE=live` apontando para a conta de teste
> `742-637-2697` (MCC `309-023-2805`). O Google **negou o Explorer Access** do projeto
> (ticket `2-1458000042606`, 10/12/2026): o projeto não atende aos critérios de acesso
> direto a contas de produção. O Test Access continua ativo, então a conta real
> `133-198-9909` fica sem chamadas de API. Campanhas criadas nascem `PAUSED` e a conta de
> teste não veicula, então o modo live não gera gasto.

---

## 1. Fluxo de uma decisão

```
UI (DecisionBar / Inbox)
  └─ POST /api/proposals/{id}/decision   { action, comment?, reason?, version }
        └─ decideProposal()  (lib/server/store.ts)
              ├─ version-lock          → 409 VERSION_MISMATCH
              ├─ pendência / SLA       → 409 / 410
              ├─ kill switch           → 423
              ├─ checagens da proposta → 422 CHECKS_FAILED
              ├─ aprovação dupla       → status APPROVING (1/2)
              └─ executeProposal()     (lib/server/execution.ts)
                    ├─ canal Google?  → diff → mutações + dry-run (simulate | validate | live)
                    ├─ canal orgânico? → calendário → pacote de publicação (manual | simulate)
                    └─ ExecutionRecord + auditoria
```

A UI recebe `{ proposal, execution }` e mostra o resultado (banner + lista de execuções).
`router.refresh()` recarrega a página, que lê o estado persistido.

---

## 2. Modos de execução

| Modo | Env | O que faz |
|---|---|---|
| `simulate` | `GOOGLE_ADS_MODE=simulate` (padrão) | Nada é enviado. Gera IDs externos fictícios e checagens locais. |
| `validate` | `GOOGLE_ADS_MODE=validate` | Chama a Google Ads API com `validateOnly: true`. Valida o payload sem publicar. |
| `live` | `GOOGLE_ADS_MODE=live` | Valida e depois publica as mutações. Exige credenciais. |

Modos `validate`/`live` exigem, no mínimo:

```dotenv
GOOGLE_ADS_CLIENT_ID=...
GOOGLE_ADS_CLIENT_SECRET=...
GOOGLE_ADS_REFRESH_TOKEN=...
GOOGLE_ADS_CUSTOMER_ID=7426372697
GOOGLE_ADS_LOGIN_CUSTOMER_ID=3090232805
# GOOGLE_ADS_API_VERSION=v26        # padrão atual
# GOOGLE_ADS_LOCATION_IDS=...       # geoTargetConstants; obrigatório para criar campanha
# GOOGLE_ADS_LANGUAGE_ID=1014       # Português
# GOOGLE_ADS_AD_GROUP_ID=...        # anúncio em campanha existente
# GOOGLE_ADS_DEVELOPER_TOKEN=...    # ver nota abaixo
```

> **Developer token foi descontinuado em 09/09/2026, mas o header ainda é exigido na v26.**
> O nível de acesso (Test, Explorer, Basic, Standard) agora pertence ao **projeto do
> Google Cloud** que possui o OAuth client. A API v26 ainda rejeita chamadas sem
> `developer-token` (`DEVELOPER_TOKEN_PARAMETER_MISSING`), porém **ignora o valor**:
> qualquer string de 22 caracteres funciona. O adaptador exige a variável para não
> falhar no meio da execução.

Copie `.env.example` para `.env.local`. Variáveis ausentes aparecem como falha na checagem
`credentials` e a execução retorna `FAILED` sem tocar na conta.

### Leitura da conta (página Campanhas)

`/campanhas` e `GET /api/campaigns` leem a conta em modo somente leitura
(`lib/server/google-ads-read.ts`), sem `mutate`:

- campanhas, status, verba e canal;
- contagem de grupos de anúncio;
- impressões, cliques, custo e conversões dos últimos 7 dias.

Sem credenciais ou com a API fora, a página mostra o erro real em vez de números fictícios.
A aba `/google-ads` continua sendo uma visão ilustrativa de planejamento.

Ao criar campanha, o adaptador:

- renomeia com sufixo (`· 2`, `· 3`…) quando já existe campanha ativa/pausada com o mesmo
  nome, normalizando sufixos antigos para não acumular;
- grava o `resourceName` real devolvido pela API em `externalIds` — é o ID usado depois para
  pausar, editar ou remover.

### Acesso do projeto no Google Cloud

1. Habilite a **Google Ads API** no projeto.
2. Habilite a API concede **Test access** (só contas de teste).
3. Para operar a conta real, aplique para **Explorer access** em
   `console.cloud.google.com/google/ads-apis/overview`. **Negado em 10/12/2026**
   (ticket `2-1458000042606`); sem esse nível, só contas de teste respondem.
4. Use o mesmo projeto ao gerar o OAuth client/refresh token.

### Gerar o refresh token

```bash
cd web
npm run google:oauth            # abre o consentimento e imprime o refresh token
npm run google:oauth -- --write # grava as 3 credenciais no .env.local
npm run google:oauth -- --check # valida o token atual e lista contas acessíveis
```

O script (`scripts/google-oauth.mjs`) não tem dependências:

- usa **PKCE** (`S256`) e `state` aleatório;
- sobe um servidor local em `http://localhost:53682/oauth2callback`;
- pede o escopo `https://www.googleapis.com/auth/adwords` com `access_type=offline` e
  `prompt=consent`, garantindo `refresh_token`;
- depois do consentimento, chama `customers:listAccessibleCustomers` (somente leitura)
  para confirmar o acesso e mostrar os CIDs disponíveis;
- com `--write`, atualiza `GOOGLE_ADS_CLIENT_ID`, `GOOGLE_ADS_CLIENT_SECRET` e
  `GOOGLE_ADS_REFRESH_TOKEN` no `.env.local` preservando o restante do arquivo.

Se o OAuth client for do tipo **Web application**, cadastre exatamente
`http://localhost:53682/oauth2callback` nos redirect URIs — ou crie um client
**Desktop app**, que aceita loopback sem cadastro.

> **Tela de consentimento em "Testing":** adicione seu e-mail em *Test users*. Nesse modo o
> Google expira o `refresh_token` em **7 dias**; para uso contínuo, publique o app
> (*In production*) ou use um projeto **Internal** no Google Workspace.

### Conta de teste (sandbox) e sonda

Com acesso **Test** já dá para validar o adaptador inteiro sem tocar na conta real:

```bash
cd web
npm run google:probe                                  # lê o manager de teste
npm run google:probe -- --create-test-client "Nome"   # cria conta de anúncio de teste
npm run google:probe -- --resource geoTargetConstants/9236128
```

Configuração usada na validação de 10/12/2026:

| Item | Valor |
|---|---|
| Projeto Cloud | `kapon-2531a` (411500510239) |
| Nível atual | **Test** |
| Manager de teste | `309-023-2805` |
| Conta de anúncio de teste | `742-637-2697` |
| Geo Prado/BA | `geoTargetConstants/9236128` |
| Idioma | `languageConstants/1014` |

O `validate` da proposta P-1042 passou com **11 mutações** em um único
`googleAds:mutate` (`DRY_RUN_PASSED`). A execução `live` criou a campanha
`Prado · Search · Turismo` (`24625745500`, `PAUSED`) com 4 grupos, 10 palavras-chave e
4 anúncios na conta de teste.

**Acesso de produção: negado.** Em 10/12/2026 o Google recusou o Explorer Access
(ticket `2-1458000042606`) por elegibilidade do projeto. Não há caminho de recurso
previsto; o projeto permanece em **Test**, que só opera contas de teste. Consequências:

- a conta real `133-198-9909` não recebe leitura nem escrita via API;
- o copiloto de campanhas fica restrito ao ambiente de teste, sem veiculação;
- o foco da fase 1 passa a ser o orgânico (Instagram/TikTok) até existir outra via
  aprovada de acesso (por exemplo, um projeto Cloud elegível ou operação manual na conta).

---

## 3. O que o adaptador mapeia hoje

`lib/server/google-ads.ts` converte a proposta em mutações REST **ordenadas**:

| Operação | Endpoints | Observação |
|---|---|---|
| Criar campanha nova | `customers/{cid}/googleAds:mutate` (lote único) | Usa `proposal.google` como fonte da verdade e IDs temporários negativos |
| Atualizar verba | `campaignBudgets:mutate` | `amountMicros` a partir da verba diária |
| Atualizar status de palavra-chave | `adGroupCriteria:mutate` | `ENABLED` / `PAUSED` |
| Criar anúncio em campanha existente | `adGroupAds:mutate` | Exige `GOOGLE_ADS_AD_GROUP_ID` |
| Demais operações | — | Retornam `unsupported` no modo real |

Ordem dentro do lote: **orçamento → campanha → geo/idioma → grupos → palavras-chave →
negativas → RSA**. A campanha e os grupos nascem `PAUSED` para revisão antes de ativar.

> **Por que um lote único:** os IDs temporários negativos (`campaignBudgets/-1`,
> `campaigns/-2`, `adGroups/-10`…) só são resolvidos **dentro da mesma chamada**. Enviar
> cada entidade em um request separado falha com `RESOURCE_NOT_FOUND` — inclusive no
> `validateOnly`, porque nada é persistido entre chamadas.

Particularidades da v26 já tratadas no mapeamento:

- `geoTargetTypeSetting.positiveGeoTargetType`: `PRESENCE` (o antigo
  `LOCATION_OF_PRESENCE` é inválido);
- `containsEuPoliticalAdvertising`:
  `DOES_NOT_CONTAIN_EU_POLITICAL_ADVERTISING` (campo obrigatório);
- lance **Maximizar cliques** via `targetSpend.cpcBidCeilingMicros`; `manualCpc` com
  `enhancedCpcEnabled` não é aceito para campanhas novas.

Limitações deliberadas desta etapa:

- A criação exige `GOOGLE_ADS_LOCATION_IDS` (geoTargetConstants) e usa
  `GOOGLE_ADS_LANGUAGE_ID` (padrão `1014`, Português).
- CPC máximo ainda vira aviso de mapeamento, não é enviado (o lance é definido por
  grupo/palavra-chave a partir do CPC estimado alto).
- Extensões (sitelinks, frases de destaque, snippets) ainda não são enviadas.
- Os IDs externos de orçamento/critério são fixos de demonstração. Em produção, devem vir da
  sincronização da conta e ser persistidos no banco.

### Prévia do plano

O aprovador vê o plano concreto antes de decidir:

- UI: seção **Plano de execução** no detalhe da proposta.
- API: `GET /api/proposals/{id}/execution-plan` (sem chamadas de rede, sem segredos).


---

## 4. Checagens de dry-run

Antes de qualquer mutação, `runDryRunChecks()` avalia:

- **Modo** — aviso quando não é `simulate`.
- **Status** — proposta precisa estar liberada (`PENDING`, `APPROVING`, `APPROVED`, `AUTO_APPROVED`).
- **Checagens da proposta** — qualquer `fail` bloqueia a execução.
- **Prazo** — proposta expirada bloqueia.
- **Kill switch** — ativo bloqueia.
- **Verba** — teto diário da campanha e teto de alta temporada (dez–fev) + variação máxima.
- **CPC** — teto de CPC máximo.
- **Mapeamento** — sempre calculado: em `simulate` vira aviso; em `validate`/`live` bloqueia se
  houver operação sem mapeamento.
- **Credenciais** — somente em `validate`/`live`.

Uma falha gera `ExecutionRecord.status = FAILED` com o motivo e mantém a proposta em
`EXECUTION_FAILED`, sem escrita na conta.

---

## 5. Idempotência

Cada execução carrega `idempotencyKey = "{proposalId}:{version}:{mode}"`. Antes de executar, o
store procura uma execução existente com a mesma chave e status diferente de `FAILED`; se
existir, reaproveita o resultado e registra “Execução idempotente reaproveitada” na auditoria.
Isso evita efeitos duplicados em duplo submit/retry. Para produção, o próximo passo é um outbox
com chave única por mutação.

---

## 6. Persistência

- Propostas e execuções: `.data/kapon-state.json` (ignorado pelo git).
- Caminho alternativo: `KAPON_STATE_FILE`.
- O arquivo é lido a cada request para que página e route handler vejam o mesmo estado no dev
  server (módulos separados). Em produção, migrar para Postgres + outbox e manter o mesmo
  contrato de API.

Para resetar a demo: apague `.data/kapon-state.json`; o seed de `lib/mock-data.ts` é recriado.

---

## 7. Próximos passos para produção

1. **Sincronização da conta** — importar campanhas, orçamentos, grupos, critérios e anúncios
   com seus IDs externos; persistir o mapa `entidade → resourceName`.
2. **Mapeador completo** — extensões de anúncio, critérios negativos por grupo, lances
   (CPC máximo) e rollback/compensação em caso de falha parcial.
3. **OAuth + acesso do projeto** — fluxo de consentimento, armazenamento criptografado do
   refresh token, rotação e verificação do nível de acesso do projeto Google Cloud
   (Test/Explorer/Basic) antes de executar em produção.
4. **Worker durável** — Temporal para aprovação → dry-run → apply, com retry e reconciliação.
5. **Idempotência real** — outbox com chave única por mutação (hoje a dedupe é por
   proposta/versão/modo).
6. **Observabilidade** — log estruturado, métricas de execução e alertas de falha/anomalia.
7. **Segurança** — RBAC de aprovadores, segregação de funções na dupla aprovação e trilha
   de auditoria imutável.
