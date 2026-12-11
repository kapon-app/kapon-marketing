# Gerador de propostas de conteúdo

O copiloto precisa propor, não só executar. Até aqui as propostas orgânicas vinham
semeadas em `lib/mock-data.ts`; este gerador cria um novo ciclo a partir da UI ou da API.

## O que gera

Uma proposta `organic` completa, no mesmo formato das demais:

- 4 a 10 peças de Instagram (reels, carrossel, stories e feed);
- gancho, legenda, hashtags, CTA, link com UTM do ciclo, ativo necessário e KPI;
- data de publicação calculada a partir da próxima segunda-feira;
- checagens (marca, política, formato, prova local, mensuração, cadência);
- diff por semana, evidências, riscos e impacto estimado.

A proposta entra como `PENDING`, com expiração de 48h. Aprovar/executar segue o fluxo
normal — inclusive o modo `live` do orgânico.

## Como escolhe o conteúdo

`lib/server/content-generator.ts` mantém um banco determinístico de 16 ângulos
editoriais. A seleção:

1. respeita o formato do slot (seg/ter/qua/qui/sáb);
2. prioriza o pilar do foco escolhido (`descoberta`, `conversao`, `prova`);
3. evita repetir pilar em sequência;
4. compara os ganchos já usados por similaridade de palavras, não por texto exato,
   para não reciclar o mesmo conceito no ciclo seguinte.

Sem LLM configurado, o texto é determinístico de propósito. A função
`generateContentProposal()` isola a redação: trocar o banco por uma chamada de modelo
não muda o formato da proposta nem o fluxo de aprovação.

## API

```http
POST /api/proposals
Content-Type: application/json

{ "items": 6, "focus": "equilibrado" }
```

- `items`: inteiro de 4 a 10 (padrão 6).
- `focus`: `equilibrado` | `descoberta` | `conversao` | `prova`.

Resposta `201` com `{ proposal }`. Erros: `400 INVALID_ITEMS`, `400 INVALID_FOCUS`,
`400 INVALID_JSON`.

O ID é sequencial (`P-1045`, `P-1046`…) e a UTM usa o ID em minúsculas.

## UI

Em **Propostas**, o painel “Gerar novo ciclo” escolhe foco e quantidade. Ao gerar, o
app abre a proposta para revisão. Nada é publicado sem aprovação.

## Arte da peça

Cada item de imagem (feed, carrossel, stories) ganha um botão **gerar arte** no
calendário. Ele renderiza um card 1080x1350 (feed/carrossel) ou 1080x1920
(stories) com marca, pilar, gancho e CTA — sem foto de banco nem paisagem
inventada —, grava no armazenamento de ativos e preenche o `assetUrl` do item.

```http
GET  /api/proposals/{id}/items/{itemId}/art   # prévia PNG, não salva
POST /api/proposals/{id}/items/{itemId}/art   # gera, salva e anexa ao item
```

O render usa `next/og` (`ImageResponse`), então não há dependência nova. Reels e
vídeos do TikTok continuam exigindo vídeo real: a arte cobre formatos de imagem.

Trocar a arte é trocar o `assetUrl` (botão **nova arte**); remover o ativo apaga o
arquivo do Blob. A publicação em si continua seguindo o fluxo de aprovação.

## Distribuição

Publicar é metade do trabalho. Cada item publicado ganha, no calendário, um kit
com **ver post**, **WhatsApp** (legenda + link prontos) e **copiar legenda**.

A publicação via API agora é registrada sozinha: a execução devolve item e URL, e
o store grava um `ContentPublication`, então o link aparece no calendário, na
auditoria e no relatório. Publicações manuais continuam pelo botão de registro.

O que ainda é manual, porque a API não permite:

- colocar o link na bio do perfil (hoje aponta para `kapon.com.br`);
- story com sticker de link;
- compartilhar em status e grupos de WhatsApp.

## Limites conhecidos

- O banco é finito: depois de vários ciclos, alguns ângulos voltam (com gancho novo ou
  não). Um provedor de LLM resolve variação em escala.
- Não há agendamento automático: `publishAt` é texto de calendário, não um job.
- A geração não cria mídia; cada peça ainda precisa de `assetUrl` para publicar via API.
