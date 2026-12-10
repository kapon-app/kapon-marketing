# Deploy na Vercel — painel.kapon.com.br

O dashboard precisa de um domínio HTTPS público por três motivos:

1. **Ativos**: Instagram e TikTok baixam a imagem/vídeo de uma URL pública.
2. **OAuth do TikTok**: recusa `http://` e `localhost`.
3. **Revisão dos apps**: os revisores abrem `/termos` e `/privacidade`.

Este guia leva o projeto de `https://localhost:3000` para
`https://painel.kapon.com.br` sem perder a operação local.

---

## 1. Antes de começar

- Código do dashboard (`web/`) em um repositório no GitHub.
- Conta na Vercel ligada a esse GitHub.
- Acesso ao DNS de `kapon.com.br`.

> A Vercel **não tem disco persistente**. Por isso o estado e os ativos saem do
> `.data/` e vão para o **Vercel Blob** — o código já suporta os dois modos:
> `BLOB_READ_WRITE_TOKEN` presente = Blob; ausente = arquivo local.

---

## 2. Importar o projeto

1. <https://vercel.com/new> → escolha o repositório.
2. **Root Directory**: `web` (o app Next.js fica nessa pasta).
3. Framework: **Next.js** (detectado). Build: `npm run build`.
4. Ainda **não** clique em Deploy se for configurar as variáveis antes — a
   primeira build pode acontecer sem elas, mas a publicação automática e o
   estado em Blob só funcionam depois.

---

## 3. Criar o Blob store

1. No projeto da Vercel: **Storage → Create → Blob**.
2. Nome: `kapon-marketing` · acesso **Public** (os ativos precisam ser públicos).
3. **Connect to project** → a Vercel injeta `BLOB_READ_WRITE_TOKEN`
   automaticamente em Production/Preview/Development.

Sem esse token o app cai no driver de arquivo local e, em serverless, o estado
não persiste entre requisições.

---

## 4. Variáveis de ambiente

**Settings → Environment Variables** (Production + Preview):

```env
# Domínio do painel
OAUTH_BASE_URL=https://painel.kapon.com.br
NEXT_PUBLIC_APP_URL=https://painel.kapon.com.br
PUBLIC_ASSET_BASE_URL=https://painel.kapon.com.br

# Chave dos tokens (32 bytes em base64) — gere uma vez e guarde no cofre
TOKEN_ENCRYPTION_KEY=<saida do comando abaixo>

# Meta
META_APP_ID=1551022946859915
META_APP_SECRET=<segredo do app>
META_GRAPH_VERSION=v23.0

# Publicação orgânica
ORGANIC_PUBLISH_MODE=manual

# TikTok (quando o app estiver salvo e o domínio verificado)
TIKTOK_CLIENT_KEY=awhns85jstnf5f2r
TIKTOK_CLIENT_SECRET=<segredo>
TIKTOK_PRIVACY_LEVEL=SELF_ONLY
```

Gerar a chave (rode uma vez e guarde o resultado):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

> `BLOB_READ_WRITE_TOKEN` é criada pela própria integração — não digite à mão.
> Trocar a `TOKEN_ENCRYPTION_KEY` depois invalida os tokens já gravados: é
> preciso reconectar o Instagram.

---

## 5. Domínio

1. **Settings → Domains → Add** → `painel.kapon.com.br`.
2. No DNS de `kapon.com.br`, crie o registro que a Vercel mostrar (normalmente
   `CNAME painel → cname.vercel-dns.com`).
3. Aguarde o certificado (minutos). A Vercel emite o TLS automaticamente.

---

## 6. Meta (Instagram)

1. <https://developers.facebook.com/apps/1551022946859915/settings/basic/>
   → **URIs de redirecionamento OAuth válidos**, adicione:

   ```
   https://painel.kapon.com.br/api/connections/instagram/callback
   ```

   (mantenha o `https://localhost:3000/...` para continuar desenvolvendo)

2. **URL da Política de Privacidade**: `https://painel.kapon.com.br/privacidade`
3. **URL dos Termos de Serviço**: `https://painel.kapon.com.br/termos`
4. Em **Configurações → Básico → Plataformas → Site**, inclua o domínio.

Depois do deploy, reconecte a conta (o token local não é copiado para a Vercel):

1. Abra `https://painel.kapon.com.br/conexoes`.
2. **Conectar Instagram** → as mesmas 4 telas do login local.
3. Confira o cartão: `@kapon_app`, Página `Kapon-app`, expiração e escopos.

---

## 7. Conferir o armazenamento

Na tela **Conexões**, a seção **Armazenamento e infraestrutura** deve mostrar:

| Campo | Esperado em produção |
|---|---|
| Estado da operação | `Vercel Blob · state/kapon-state.json` |
| Chave dos tokens | `TOKEN_ENCRYPTION_KEY (variável)` |
| Ativos | `https://painel.kapon.com.br` · **público** |

Se aparecer "Arquivo local" ou "só local", falta variável de ambiente.

---

## 8. Primeiro ativo público

1. Abra a proposta `P-1043` → **anexar mídia final** em um item.
2. A URL mostrada deve ser
   `https://<store>.public.blob.vercel-storage.com/assets/<id>.jpg`.
3. Abra a URL em uma aba anônima: se carregar, Instagram e TikTok também
   conseguem baixar.

---

## 9. Ligar o modo live

Com conta conectada e ativo público validado:

```env
ORGANIC_PUBLISH_MODE=live
```

Redeploy (a Vercel reinicia sozinha ao salvar a variável) e execute **um** item
de uma proposta aprovada. O resultado aparece no Histórico com o id da execução
e o id do container da Meta.

Se algo falhar, o erro vem por item (`ASSET_URL_MISSING`, `NO_CONNECTION`,
`META_API_ERROR`) e nada é publicado parcialmente.

---

## 10. Dados e backup

- Estado: um JSON em `state/kapon-state.json` no Blob, sobrescrito a cada
  escrita. **Sem transação**: duas escritas simultâneas podem se sobrepor — com
  um único aprovador isso não acontece na prática.
- Backup: baixe o JSON em **Storage → Blob** ou chame
  `GET /api/proposals` e arquive a resposta.
- Tokens: cifrados com `TOKEN_ENCRYPTION_KEY`; o Blob guarda apenas o ciphertext.
- Quando a operação crescer, troque o JSON por Postgres (`lib/server/store.ts`
  concentra a leitura/escrita — é o único ponto a mudar).
