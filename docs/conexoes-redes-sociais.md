# Conexões sociais — Instagram e TikTok

> **Projeto:** IA de Marketing do Kapon · **Atualizado:** 2026-12-10
>
> Como conectar as contas oficiais do Kapon para a IA publicar e medir conteúdo.
> O acesso é por **OAuth**: a IA recebe um token do app, nunca a senha da conta.

---

## 1. O que o conector faz

| Recurso | Instagram | TikTok |
|---|---|---|
| Conectar conta | Graph API + Página do Facebook | Login Kit v2 |
| Token de longa duração | token da Página (60 dias) | access_token + refresh_token |
| Publicar | Content Publishing (`/media` + `/media_publish`) | Content Posting API (`PULL_FROM_URL`) |
| Pré-requisito de publicação | App Review de `instagram_content_publish` | auditoria do Content Posting |
| Status hoje | código pronto, aguardando app | código pronto, aguardando app |

O código fica em `web/lib/server/social.ts`; o armazenamento cifrado em
`web/lib/server/crypto.ts`; a tela em `web/app/conexoes/page.tsx`.

### Modos (`ORGANIC_PUBLISH_MODE`)

| Modo | Comportamento |
|---|---|
| `manual` (padrão) | a IA monta o pacote; você publica no app e registra a URL |
| `simulate` | monta o pacote sem entregar nada |
| `live` | publica pela API usando a conexão OAuth |

`live` só deve ser ativado depois de: conta conectada, `assetUrl` público em cada
item, App Review/auditoria aprovados e um teste em conta de teste.

---

## 2. Antes de criar o app

Você precisa de:

1. **Instagram profissional** (`@kapon_app`) vinculado a uma **Página do Facebook**
   (`Kapon-app`). ✅ já configurado.
   - Instagram → Configurações → Conta → Mudar para conta profissional → Empresa.
   - Página do Facebook → Configurações → Contas vinculadas → Instagram.
2. **TikTok Business** (`@kapon_app`), com e-mail e telefone confirmados.
3. **Meta Business Portfolio** com você como admin.
4. **Domínio/e-mail da marca**: use `social@kapon.com.br` (não Gmail pessoal),
   porque as plataformas tratam conta de app e verificação de negócio pelo domínio.
5. **2FA ativo** nas duas contas. Guarde os códigos de recuperação no gerenciador
   de senhas — eu não armazeno senha nem código de 2FA.

> Não crie contas novas em massa nem automatize cadastro: as três plataformas
> proíbem criação automatizada e o bloqueio atinge o IP e o domínio.

---

## 3. Meta (Instagram) — passo a passo

### 3.1 Criar o app

1. Acesse <https://developers.facebook.com/apps/> com a conta admin do Business.
2. **Criar app** → tipo **Business** → nome `Kapon Marketing` → e-mail de contato.
3. No painel do app, adicione o produto **Instagram** →
   **API do Instagram com Login do Facebook**.
4. Em **Configurações → Básico**, copie **ID do app** e **Chave secreta**.
5. Preencha **URL da Política de Privacidade** e **URL dos Termos de Serviço**
   (podem ser páginas em `www.kapon.com.br`).

### 3.2 Configurar o login

1. **Login do Facebook → Configurações**.
2. Em **URIs de redirecionamento OAuth válidos**, cadastre exatamente:

   ```
   https://localhost:3000/api/connections/instagram/callback
   https://SEU_DOMINIO/api/connections/instagram/callback
   ```

   > A Meta **descarta** redirect URIs `http://` (o campo “Forçar HTTPS” é
   > obrigatório e vem bloqueado). Para desenvolver localmente, rode
   > `npm run dev:https` e use `OAUTH_BASE_URL=https://localhost:3000`.

3. Em **Configurações → Básico → Plataformas**, adicione **Site** com a URL do
   dashboard.

### 3.3 Permissões e App Review

Permissões usadas pelo conector:

- `instagram_basic`
- `instagram_content_publish`
- `instagram_manage_insights`
- `pages_show_list`
- `pages_read_engagement`
- `business_management`

> **Insights.** `instagram_manage_insights` é o escopo que libera alcance,
> visitas ao perfil, cliques no site, salvos e compartilhamentos. Sem ele a Graph
> API responde `(#10) Application does not have permission for this action` e a
> página Relatórios mostra “—” nas colunas de insight. Ao adicionar o escopo, é
> preciso **reconectar** o Instagram para o token novo nascer com a permissão.
>
> **Conta nova não tem insight.** Mesmo com o escopo certo, a Meta responde
> `(#10) Not enough viewers for the media to show insights` enquanto a publicação
> não tem visualizações. Não é falha do conector: a conta `@kapon_app` começou com
> 0 seguidores e 0 posts, então alcance e interações vêm `0` até existir audiência.
> O painel mostra esse motivo no item, em vez de esconder a métrica.

> **Atenção aos escopos.** O app `Kapon Marketing` usa o produto **API do
> Instagram com Login do Facebook**. Nesse caminho os escopos são os da lista
> acima. Os escopos `instagram_business_basic` / `instagram_business_content_publish`
> pertencem ao outro produto (**API do Instagram com login unificado**, em que o
> login é feito no instagram.com). Pedir os `instagram_business_*` no diálogo do
> Facebook retorna *Invalid Scopes*, e vice-versa.

**Habilitar as permissões** (senão o diálogo recusa com *Invalid Scopes*):

1. Abra **Casos de uso → API do Instagram → Personalizar**.
2. Na tabela **Permissões e recursos**, clique em **Adicionar** na linha de cada
   permissão da lista. O status muda de *Adicionar* para **Pronto para teste**.
3. `business_management` só aparece na tabela depois de abrir a aba do caso de
   uso — confirme que está como *Pronto para teste* também.

Durante o desenvolvimento, o app fica em **modo de desenvolvimento**: só contas
com papel no app (Administrador/Desenvolvedor/Testador) conseguem autorizar.
Adicione sua conta em **Papéis do app → Testadores** e conecte por `/conexoes`.

### 3.4 O que o diálogo pede

Ao clicar em **Conectar Instagram**, a Meta encadeia quatro telas:

1. **Continuar como …** — a conta que administra a Página.
2. **Páginas** — escolha *aceitar apenas as Páginas atuais* e marque `Kapon-app`.
3. **Empresas** — o portfólio (`2253121835618287`).
4. **Contas do Instagram** — escolha *apenas as atuais* e marque `kapon_app`.

No fim aparece *“foi conectado”*; o callback troca o code por um token de longa
duração e guarda o **token da Página** (o que o Content Publishing exige).

### 3.5 Verificação feita

Conexão de 10/12/2026, conferida direto na Graph API:

| Checagem | Resultado |
|---|---|
| `GET /17841450621144077?fields=username,followers_count,media_count` | `kapon_app` · 0 seguidores · 0 posts |
| `GET /17841450621144077/content_publishing_limit` | `quota_usage: 0` (permissão de publicar ativa) |
| `GET /1497430966783379?fields=instagram_business_account` | `Kapon-app` → `kapon_app` |
| Token no state | cifrado AES-256-GCM, nada legível no JSON |

O token expira em **08/02/2027**; reconecte por `/conexoes` antes disso.

Para publicar em produção, envie o **App Review** de
`instagram_content_publish` com:

- descrição do caso de uso (publicar conteúdo do Kapon em Prado/BA);
- vídeo mostrando o fluxo no dashboard;
- conta de teste com conteúdo;
- confirmação de que o humano aprova cada publicação.

A publicação automática só funciona fora do modo de teste depois da aprovação.

### 3.6 Variáveis

```env
META_APP_ID=...
META_APP_SECRET=...
META_GRAPH_VERSION=v23.0
NEXT_PUBLIC_APP_URL=https://localhost:3000
```

O redirect URI é calculado; se quiser sobrescrever, defina
`META_OAUTH_REDIRECT_URI`.

### 3.7 Ativos já criados

| Ativo | Identificador |
|---|---|
| App Meta `Kapon Marketing` | `1551022946859915` |
| Página do Facebook `Kapon-app` | `61597272247496` |
| Conta IG `@kapon_app` (Business) | `17841450621144077` |
| Portfólio empresarial | `2253121835618287` |

A conta IG aparece em **Configurações → Perfis do Instagram** do portfólio, o que
confirma o vínculo Página ↔ Instagram que a Graph API exige.

URLs que os dois apps pedem na revisão (servidas pelo próprio dashboard):
`/privacidade` e `/termos` — publique o dashboard em um domínio HTTPS para que
elas fiquem acessíveis aos revisores.

---

## 4. TikTok — passo a passo

### 4.1 Criar o app

1. Acesse <https://developers.tiktok.com/apps/> e faça login com a conta de
   desenvolvedor (a conta `@kapon_app` publica; o app é criado por um e-mail).
2. **Create app** → nome `Kapon Marketing` → categoria e descrição.
3. Adicione os produtos:
   - **Login Kit** (Web);
   - **Content Posting API**.
4. Copie **Client Key** e **Client Secret**.

### 4.2 Verificar o domínio (obrigatório)

A TikTok **não aceita** `http://` nem `localhost`: todo campo com URL
(Termos, Privacidade, site e redirect) precisa estar em um domínio verificado.

1. Abra **URL properties** no topo do app e escolha **Domain**.
2. Informe `kapon.com.br` e copie o valor gerado.
3. No provedor de DNS, crie um registro **TXT** em `@` (ou `kapon.com.br`) com:

   ```
   tiktok-developers-site-verification=JyFp4VQ85T9b9EYGZroi7ygEnakPgQxa
   ```

   (o valor é único do app — confirme no portal antes de publicar)
4. Volte ao portal e clique em **Verify**. A propagação pode levar horas.
5. Verificado o domínio, todos os subdomínios também contam — dá para usar
   `https://painel.kapon.com.br` para o dashboard.

### 4.3 Configurar o OAuth

Em **Login Kit → Web**, cadastre o redirect URI exatamente:

```
https://SEU_DOMINIO/api/connections/tiktok/callback
```

O redirect **precisa estar publicado** nesse domínio: o OAuth do TikTok não
retorna para `localhost`. Para conectar localmente, use um túnel com subdomínio
do domínio verificado (ex.: `https://painel.kapon.com.br`) e defina
`TIKTOK_OAUTH_REDIRECT_URI`.

Escopos concedidos: `user.info.basic`, `video.upload`, `video.publish`
(o `video.publish` aparece ao ligar **Direct Post** no Content Posting API).

> O formulário do app só salva quando não há erros: além das URLs verificadas,
> **App review** exige uma explicação do uso e um **vídeo demo (.mp4)** do fluxo
> aprovado no dashboard.

### 4.4 Publicação e auditoria

- O adaptador usa **PULL_FROM_URL**: o TikTok baixa o vídeo de uma URL pública.
  O domínio precisa estar **verificado** no app (DNS ou arquivo).
- Antes da auditoria, o app opera em **sandbox**: só contas de teste publicam e
  o vídeo fica privado (`SELF_ONLY`).
- Envie a auditoria do **Content Posting API** descrevendo o caso de uso e o
  fluxo de aprovação humana.
- Depois da auditoria, ajuste `TIKTOK_PRIVACY_LEVEL` para o nível desejado
  (`PUBLIC_TO_EVERYONE` para campanha pública).

### 4.5 Variáveis

```env
TIKTOK_CLIENT_KEY=...
TIKTOK_CLIENT_SECRET=...
TIKTOK_OAUTH_REDIRECT_URI=https://SEU_DOMINIO/api/connections/tiktok/callback
TIKTOK_PRIVACY_LEVEL=SELF_ONLY
```

---

## 5. Conectar pela interface

1. Preencha o `.env.local` e reinicie `npm run dev:https`.
2. Abra <https://localhost:3000/conexoes>.
3. Clique em **Conectar Instagram** ou **Conectar TikTok**.
4. Autorize na janela oficial da plataforma.
5. Voltando ao dashboard, o cartão mostra `@handle`, Página vinculada, escopos e
   data de expiração do token.

Para desconectar, use **Desconectar** no cartão. O token é apagado do estado.
Revogue também o acesso no site da plataforma (Configurações → Apps e sites).

---

### 5.1 Ativo final de cada item (`assetUrl`)

A publicação por API não envia bytes: o Instagram e o TikTok **baixam** a mídia
de uma URL pública. Por isso cada item do calendário tem um `assetUrl`.

No dashboard (proposta ou `/conteudo`), cada item agora tem **anexar mídia final**:

1. Aceita **JPG, PNG, MP4 ou MOV**, até **50 MB**.
2. O arquivo é gravado em `.data/assets/<id>.<ext>` (fora do git) e servido em
   `<PUBLIC_ASSET_BASE_URL>/assets/<id>.<ext>` com cache imutável.
3. O item recebe o `assetUrl` e a ação entra na auditoria da proposta.
   **trocar** substitui o arquivo; **remover** apaga o item e o arquivo.

A URL mostrada precisa ser pública para a publicação automática:

```env
PUBLIC_ASSET_BASE_URL=https://painel.kapon.com.br
```

Sem essa variável o painel usa `NEXT_PUBLIC_APP_URL`. Em `localhost` o upload
funciona (e a UI avisa), mas Instagram/TikTok não conseguem baixar — o modo
`live` continua bloqueado para aquele item.

---

## 6. Segurança

- Tokens são cifrados com **AES-256-GCM** (`TOKEN_ENCRYPTION_KEY`, 32 bytes).
  Sem a variável, a demo gera `.data/.token-key`, que fica fora do git.
- A API `/api/connections` devolve apenas `handle`, escopos e datas — nunca o token.
- O fluxo OAuth valida `state` contra cookie `HttpOnly`, com validade de 10 min.
- Em produção, troque o arquivo de estado por Postgres + KMS/secret manager.
- 2FA e senha continuam sendo seus; o app só recebe o token OAuth.

---

## 7. Checklist de lançamento da conta

Antes de publicar a primeira campanha orgânica:

- [x] `@kapon_app` conectado por OAuth (token válido até 08/02/2027).
- [ ] Foto de perfil, nome de exibição e bio de Prado/BA no @kapon_app.
- [ ] Link da bio com UTM (`utm_source=instagram&utm_medium=organic`).
- [ ] Destaques: Passeios · Transfer · Prestadores · Como funciona.
- [ ] 9 primeiros posts do calendário P-1043 com ativo pronto.
- [x] Página do Facebook (`Kapon-app`) vinculada ao Instagram.
- [ ] Página com capa, bio e endereço preenchidos.
- [ ] Painel publicado em HTTPS (libera `assetUrl` público e o TikTok).
- [ ] TikTok com bio, foto e primeiro vídeo da série “Prado em 60s”.
- [ ] Google Analytics/UTM conferindo cliques de instalação.
- [ ] Pelo menos 7 dias de aquecimento antes de impulsionar (fase 2).

---

## 8. Erros comuns

| Código | Causa | Correção |
|---|---|---|
| `NOT_CONFIGURED` | falta app ID/secret | preencher `.env.local` e reiniciar |
| `NO_IG_BUSINESS_ACCOUNT` | IG não vinculado a Página | vincular conta profissional à Página |
| `state_mismatch` | cookie expirou ou outra aba | recomeçar a conexão |
| `META_API_ERROR` | permissão/URL divergente | conferir redirect URI e escopos |
| `TIKTOK_AUTH_ERROR` | code expirado ou redirect divergente | refazer o login |
| `ASSET_URL_MISSING` | item sem `assetUrl` | anexar a mídia final no item |
| `UNSUPPORTED_FORMAT` | TikTok recebeu imagem | usar vídeo no TikTok |
| `FILE_TOO_LARGE` | ativo acima de 50 MB | comprimir/reexportar o arquivo |
| `UNSUPPORTED_MEDIA_TYPE` | arquivo fora de JPG/PNG/MP4/MOV | converter para um dos formatos |

**“Invalid Scopes” no diálogo da Meta.** Duas causas: (1) a permissão não está
como *Pronto para teste* na tabela de **Casos de uso → Personalizar**; (2) o
código pede os escopos do produto errado (`instagram_business_*` em vez de
`instagram_basic`/`instagram_content_publish`). A lista devolvida pela Meta mostra
exatamente quais foram recusados.

---

## 9. O que ainda depende de aprovação

| Item | Dependência | Impacto |
|---|---|---|
| Publicar no Instagram | conta admin/testadora do app **ou** App Review | já funciona para `@kapon_app`; review só para terceiros |
| Publicar no TikTok | auditoria Content Posting + domínio verificado | bloqueia `live` |
| URL pública do ativo | painel publicado em HTTPS | sem isso a API não baixa a mídia |
| Métricas de alcance | `instagram_manage_insights` + reconectar | Relatórios lê a Graph API; sem o escopo, a coluna fica “—” |
| Impulsionar posts | Meta Ads/TikTok Ads | fase 2 |

Enquanto as aprovações não saem, o modo `manual` mantém a operação completa:
calendário → aprovação → pacote → publicação humana → registro da URL.
