# Projeto — IA de Marketing do Kapon

Sistema de agentes de IA que **cria e opera** estratégias e campanhas de marketing para o
**Kapon** ([www.kapon.com.br](https://www.kapon.com.br)), marketplace de serviços de **Prado/BA**
com foco em **turismo**. A operação é em modo **copiloto**: a IA propõe, o humano aprova, a IA
executa.

**Praça:** Prado · BA (Costa do Descobrimento, extremo sul da Bahia)
**Fase 1:** conteúdo orgânico (Instagram/TikTok) + Google Ads (Search). Mídia paga em
Meta/TikTok entra na fase 2.

## Documentação

- [Arquitetura da IA de marketing](docs/arquitetura-ia-marketing-kapon.md) — contexto, fluxo,
  agentes, modelo de dados, integrações, guardrails, stack e roadmap.
- [Dashboard de propostas e aprovação](docs/dashboard-propostas-aprovacao.md) — telas, wireframes,
  fluxo de aprovação, estados, APIs, regras de negócio e critérios de aceite.
- [Integração Google Ads (dry-run e execução)](docs/integracao-google-ads.md) — modos,
  variáveis de ambiente, mapeamento de operações, guardrails e como ligar credenciais.

## Protótipo do dashboard

Aplicação em [`web/`](web/) com Next.js 16, TypeScript e Tailwind v4. Usa **dados mockados** para
validar a experiência de revisão e aprovação antes de conectar as APIs reais.

Telas prontas:

- **Inbox** de propostas com filtros, ordenação, busca e aprovação em lote.
- **Detalhe da proposta** com checagens, plano Google Ads (palavras-chave, correspondência, CPC,
  negativas e ativos RSA), calendário orgânico (gancho, legenda, hashtags, CTA, link, ativo, KPI),
  diff, criativos, evidências, riscos, auditoria e execuções.
- **Conteúdo orgânico** com o calendário editorial de Instagram e TikTok e o status dos ativos.
- **Google Ads** com visão de conta, campanhas, palavras-chave, termos de busca e negativas.
- **Campanhas**, **Relatórios**, **Guardrails** e **Histórico**.

O fluxo de decisão já é funcional no servidor: aprovar/reenviar/rejeitar passa por
version-lock, política de aprovação e checagens de dry-run; a aprovação registra a execução
e a auditoria. No Google Ads o padrão é simulação/dry-run; no orgânico o padrão é **manual**
(a IA entrega o pacote pronto e o humano publica). Propostas e execuções ficam em
`.data/kapon-state.json`.

### Como rodar

```bash
cd web
npm install
cp .env.example .env.local   # opcional; sem credenciais roda em simulação
npm run dev
```

Abra `http://localhost:3000`.

Para conectar as contas sociais (OAuth), a Meta exige HTTPS no redirect: rode
`npm run dev:https` e abra `https://localhost:3000`. O certificado local fica em
`web/certificates/` (fora do git) e precisa estar confiável no Windows/Chrome.

```bash
npm run lint
npm run build
```

### Credenciais do Google Ads (opcional)

Sem credenciais a demo roda em `simulate`. Para validar de verdade (`validate`):

1. Habilite a **Google Ads API** no projeto do Google Cloud e aplique para **Explorer**
   em `console.cloud.google.com/google/ads-apis/overview`.
2. Crie um OAuth client do tipo **App para computador**.
3. Gere o `refresh_token` localmente:

```bash
npm run google:oauth -- --write   # grava CLIENT_ID, CLIENT_SECRET e REFRESH_TOKEN no .env.local
npm run google:oauth -- --check   # valida o token e lista as contas acessíveis
npm run google:probe              # consulta a conta de teste e mostra manager/teste/verba
```

O script usa PKCE, recebe o retorno em `http://localhost:53682/oauth2callback` e não
envia nada para o Google Ads além de `customers:listAccessibleCustomers` (somente leitura).
O **developer token** foi descontinuado em 09/09/2026, mas a API v26 ainda exige o header:
use qualquer string de 22 caracteres em `GOOGLE_ADS_DEVELOPER_TOKEN` (o valor é ignorado).

### Conteúdo orgânico (Instagram/TikTok)

O adaptador orgânico não compra mídia: ele monta o **pacote de publicação** de cada item do
calendário (gancho, legenda, hashtags, CTA, link com UTM e ativo). O modo padrão é `manual`:

```bash
ORGANIC_PUBLISH_MODE=manual   # padrão: entrega o pacote, nada é publicado
ORGANIC_PUBLISH_MODE=simulate # monta o pacote sem entregar
ORGANIC_PUBLISH_MODE=live     # publica via API (exige conta conectada + aprovação)
```

A publicação via API (Meta Graph/Instagram e TikTok Content Posting) depende de App Review
da Meta e auditoria do TikTok. Enquanto isso, o fluxo completo — proposta, aprovação,
execução e auditoria — funciona em modo manual. O painel **Conteúdo** mostra o calendário
agregado e o status dos ativos (`pronto`, `editar`, `gravar`). Depois de publicar, registre
a URL real do post: o link fica ligado ao item aprovado, entra na auditoria e alimenta o
contador de publicações.

### Conexões sociais (OAuth)

A tela **Conexões** (`/conexoes`) conecta as contas oficiais por OAuth e guarda o token
cifrado no servidor (AES-256-GCM). Nada de senha da conta no código.

```env
OAUTH_BASE_URL=https://localhost:3000   # a Meta recusa redirect http://
META_APP_ID=...          # app Business em developers.facebook.com
META_APP_SECRET=...
TIKTOK_CLIENT_KEY=...    # app em developers.tiktok.com
TIKTOK_CLIENT_SECRET=...
```

Redirect URIs a cadastrar nos apps:

```
https://localhost:3000/api/connections/instagram/callback
https://localhost:3000/api/connections/tiktok/callback
```

O dashboard serve as páginas exigidas pelos apps na revisão: `/termos` e
`/privacidade` (fora do shell, em HTML limpo para o revisor abrir direto).

Estado atual: **Instagram `@kapon_app` conectado** (Página `Kapon-app`, token válido
até 08/02/2027). O TikTok segue pendente de verificação de domínio.

**Ativo final do item.** A publicação por API não envia bytes: a plataforma baixa a
mídia de uma URL pública. Cada item do calendário tem **anexar mídia final**
(JPG/PNG/MP4/MOV até 50 MB); o arquivo fica em `.data/assets` e é servido em
`/assets/<id>.<ext>`. Defina a base pública para que Instagram/TikTok consigam baixar:

```env
PUBLIC_ASSET_BASE_URL=https://painel.kapon.com.br
```

O passo a passo completo (criação do app, permissões, App Review e auditoria) está em
[`docs/conexoes-redes-sociais.md`](docs/conexoes-redes-sociais.md). Sem as credenciais, a
tela mostra o que falta e o start do OAuth responde `NOT_CONFIGURED`.

### Deploy (painel público)

O painel precisa de HTTPS público para as plataformas baixarem os ativos e para o OAuth do
TikTok. Na Vercel não há disco persistente: com `BLOB_READ_WRITE_TOKEN` o estado e os ativos
vão para o Vercel Blob; sem ele, tudo fica em `.data/`.

Guia completo, variáveis e ordem dos passos: [`docs/deploy-vercel.md`](docs/deploy-vercel.md).

## Status

Protótipo navegável do dashboard (dados mockados) com fluxo de aprovação e execução ponta a
ponta. O adaptador Google Ads monta o plano de criação completo
(orçamento → campanha → geo/idioma → grupos → palavras-chave → negativas → RSA) em um
único `googleAds:mutate` e suporta `simulate` (padrão), `validate` (`validateOnly`) e
`live`. O `validate` já passa na conta de anúncio de teste `742-637-2697` (sob o manager
de teste `309-023-2805`): 11 mutações validadas pela API real. Para operar a conta de
produção falta o acesso **Explorer** no projeto Google Cloud. O canal orgânico já executa
em modo manual, com calendário, pacotes e checagens de ativo; o Instagram `@kapon_app` está
conectado por OAuth (Página `Kapon-app`) e o TikTok está pronto no código, aguardando a
verificação de domínio no portal. Ainda faltam extensões de
anúncio, lances (CPC máximo), sincronização de IDs existentes, aprovação de publicação nas
plataformas e a orquestração durável (Temporal). Sem credenciais, nada é enviado ao Google.
