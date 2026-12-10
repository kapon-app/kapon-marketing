# Especificação — Dashboard de Propostas e Aprovação

> **Projeto:** IA de Marketing do Kapon · **Versão:** 0.2 · **Data:** 2026-12-09
>
> Especificação funcional e de interface do dashboard onde o humano **revisa, aprova, rejeita e
> acompanha** as propostas geradas pela IA. É a interface de confiança do modelo copiloto.
>
> **Operação:** Prado/BA · turismo · www.kapon.com.br · **fase 1: conteúdo orgânico
> (Instagram/TikTok) + Google Ads (Search)**.
> Os exemplos usam a conta "Kapon Turismo · Prado/BA" e dados mockados.

---

## 1. Objetivo e escopo

O dashboard é onde a autonomia da IA se torna **controlável**. Ele precisa responder, em segundos:

1. **O que a IA quer fazer?** (resumo claro, sem jargão)
2. **Quanto vai custar e qual o impacto esperado?**
3. **Quais são os riscos e o que já foi checado?**
4. **Eu confio? Aprovar / pedir ajuste / rejeitar.**

### Em escopo
- Inbox de propostas pendentes com priorização e SLA.
- Detalhe da proposta com **diff visual**, plano Google Ads, calendário orgânico, impacto
  esperado, riscos e evidências.
- Visão da conta Google Ads: campanhas, palavras-chave, termos de busca e negativas.
- Painel de **conteúdo orgânico** com calendário de Instagram/TikTok e status dos ativos.
- Ações: aprovar, pedir ajustes, rejeitar, comentar, aprovar em lote.
- Histórico e auditoria de todas as decisões.
- Configuração de políticas de aprovação e guardrails.
- Notificações in-app, e-mail e Slack.

> **Ordem de canais:** a fase 1 combina conteúdo orgânico (Instagram/TikTok) e Google Ads
> Search. A mídia paga em Meta Ads e TikTok Ads entra na fase 2, após a operação de Prado/BA
> estar estável.

### Fora de escopo (v1)
- Editor manual completo de campanhas (o dashboard é de **revisão**, não de criação à mão).
- Chat livre com a IA (fase posterior).
- Simulador de cenários "e se".

---

## 2. Papéis e permissões

| Papel | Ver propostas | Aprovar | Rejeitar | Pedir ajustes | Editar políticas | Ver auditoria |
|---|---|---|---|---|---|---|
| **Viewer** | ✓ | — | — | — | — | — |
| **Editor** | ✓ | — | — | ✓ (comentar) | — | — |
| **Aprovador** | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| **Admin** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |

Regras adicionais:
- **Segregação de funções:** quem criou/ajustou manualmente uma proposta não pode aprová-la.
- **Dupla aprovação** (regra dos dois pares) para propostas acima do limite alto (ex.: > R$ 2.000/mês).
- Aprovação **sempre registrada** com autor, data/hora, comentário e versão da proposta.

---

## 3. Arquitetura de informação

```
┌ Inbox ─────────── propostas pendentes, ordenadas por prioridade/SLA
├ Google Ads ────── conta, campanhas, palavras-chave, termos de busca e negativas
├ Campanhas ─────── visão do que está no ar (estado, gasto, métricas)
├ Relatórios ────── digest diário/semanal
├ Guardrails ────── limites, políticas de aprovação, kill switch
└ Histórico ─────── todas as decisões e execuções (auditoria)
```

Navegação primária à esquerda, com **contador de pendências** na Inbox. A Inbox é a tela inicial.

### 3.1 Priorização da Inbox
Ordenação padrão = `prioridade` desc, depois `expira_em` asc.

`prioridade` é calculada por:
```
score = f(valor_em_risco, criticidade, tempo_parado, confiança_baixa, risco)
```
- Alto gasto ou alteração de público/geo → sobe.
- Proposta perto de expirar → sobe.
- Baixa confiança ou muitos avisos → sobe.
- Ajustes triviais de otimização → descem.

---

## 4. Telas

### 4.1 Inbox de propostas

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Kapon Marketing · Propostas                            [🔔 3]   [Luciano ▾]    │
├───────────────┬──────────────────────────────────────────────────────────────┤
│ ▸ Inbox (3)   │  Pendentes        [Canal ▾] [Tipo ▾] [Prioridade ▾] [Buscar] │
│ ▸ Google Ads  │ ┌──────────────────────────────────────────────────────────┐ │
│ ▸ Campanhas   │ │ [Google] 1 campanha · 4 grupos        R$ 120/dia   ⚠ 2 │ │
│ ▸ Relatórios  │ │ Lançar Search "Prado · Turismo"                          │ │
│ ▸ Guardrails  │ │ impacto: +140–240 leads · CPL R$8–14 · conf. 66%         │ │
│ ▸ Histórico   │ │ Strategy Agent · há 12 min      [Revisar]   [Aprovar]    │ │
│               │ └──────────────────────────────────────────────────────────┘ │
│               │ ┌──────────────────────────────────────────────────────────┐ │
│               │ │ [Google] 1 campanha                   R$ 120/dia   ✓ 0  │ │
│               │ │ Aumentar verba em 14% para a alta temporada              │ │
│               │ │ impacto: +60–110 leads · CPL R$8–12 · conf. 79%          │ │
│               │ │ Optimizer · há 1 h            [Revisar]   [Aprovar]      │ │
│               │ └──────────────────────────────────────────────────────────┘ │
│               │ ┌──────────────────────────────────────────────────────────┐ │
│               │ │ [Google] 2 anúncios                   R$ 0/dia     ⚠ 1 │ │
│               │ │ Novos RSA para "passeios em Prado"                       │ │
│               │ │ impacto: CTR 5–8% · CPL R$7–11 · conf. 58%               │ │
│               │ │ Creative Agent · há 3 h       [Revisar]   [Aprovar]      │ │
│               │ └──────────────────────────────────────────────────────────┘ │
│               │                                                              │
│               │  [Selecionar tudo]  [Aprovar selecionadas (0)]               │
└───────────────┴──────────────────────────────────────────────────────────────┘
```

**Elementos do card:**
- Badge de canal + nº de entidades + geo principal.
- Título em linguagem natural (gerado, mas curto).
- Faixa de impacto esperado + confiança.
- Indicador de checagens: `✓` sem avisos, `⚠ N` com avisos.
- Valor de gasto/dia.
- Autor (agente), tipo (Strategy/Optimizer/Creative) e tempo.
- Ações rápidas: **Revisar** (abre detalhe) e **Aprovar** (só se elegível).

**Filtros:** canal, tipo de proposta, faixa de gasto, confiança, "só elegíveis a autoaprovação",
"com avisos".

**Aprovação em lote:** permitida **somente** para itens que já seriam autoaprováveis; mostra
somatório de gasto e exige confirmação. Nunca agrupa alterações de público/geo.

---

### 4.2 Detalhe da proposta

Layout em duas colunas: conteúdo (esquerda) e painel de decisão fixo (direita).

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ ← Propostas / #P-1042              [PENDENTE]      ⏳ expira em 22h  [⋯]      │
├───────────────────────────────────────────────────────┬──────────────────────┤
│ RESUMO                                                │ IMPACTO ESPERADO     │
│ Lançar Search "Prado · Turismo" com 4 grupos          │ Leads qualificados   │
│ Strategy Agent · run_01K2PD · há 12 min               │  +140 ──●──── 240    │
│                                                       │ CPL (R$)             │
│ CHECAGENS                                             │   8 ────●───── 14    │
│ ✓ Orçamento  ✓ Política  ✓ Voz  ⚠ Busca  ⚠ Mensuração │ Confiança: 66%       │
│                                                       │                      │
│ MUDANÇAS (6)                                          │ RISCOS               │
│ ┌───────────────────────────────────────────────────┐ │ ⚠ Volume pequeno     │
│ │ + CAMPANHA  Prado · Search · Turismo              │ │ ⚠ CPC sobe em dez    │
│ │   Search · verba R$ 120/dia · geo Prado + 30 km   │ │ ⚠ Oferta Cumuruxatiba│
│ │ ┌───────────────────────────────────────────────┐ │ ├──────────────────────┤
│ │ │ + CONJUNTO  Passeios e experiências (14 kws)  │ │ │ DECISÃO              │
│ │ │ + CONJUNTO  Transfer e mobilidade (6 kws)     │ │ │ [✓ Aprovar]          │
│ │ │ + ANÚNCIO   RSA · Passeios Prado              │ │ │ [✎ Pedir ajustes]    │
│ │ └───────────────────────────────────────────────┘ │ │ [✕ Rejeitar]         │
│ └───────────────────────────────────────────────────┘ │                      │
│                                                       │ Comentário (opcional)│
│ EVIDÊNCIAS                                            │ ┌──────────────────┐ │
│ • Busca Prado: 1,9 mil/mês em turismo                 │ │                  │ │
│ • 68% das buscas são de passeios e transfer           │ │                  │ │
│ • Alta temporada (dez–fev) = 41% da demanda anual     │ └──────────────────┘ │
│                                                       │ [Aprovar proposta]   │
└───────────────────────────────────────────────────────┴──────────────────────┘
```

**Seções:**
1. **Resumo** — título, autor/run, versão, tempo.
2. **Checagens** — orçamento, política, voz de marca, público, formato. Cada uma `✓` ou `⚠`.
3. **Mudanças** — diff agrupado por entidade (detalhe em §4.3).
4. **Evidências** — sinais que embasaram a proposta (liquidez, benchmarks, histórico).
5. **Painel de decisão** — impacto, riscos, botões, comentário.
6. **Criativos** — preview por posicionamento (feed, reels, stories, search).
7. **Aba de auditoria** — quem viu, comentou, decidiu, e quando.
8. **Calendário de conteúdo** — presente apenas em propostas `organic` (§4.8): itens com
   plataforma, formato, pilar, gancho, legenda, hashtags, CTA, link com UTM, ativo, janela
   de publicação e KPI.
9. **Publicações** — em propostas orgânicas executadas, permite colar a URL real do post;
   o registro liga o post ao item aprovado e entra na auditoria.

**Barra de decisão (comportamento):**
- **Aprovar** → confirma; se proposta exigir dupla aprovação, vira "Aprovar como 1/2".
- **Pedir ajustes** → exige comentário; devolve ao agente e reabre como `Draft`.
- **Rejeitar** → exige motivo (lista + livre); encerra a proposta.
- Se a proposta **expirou**, ações desabilitadas com aviso e botão "Regenerar".

---

### 4.3 Visualizador de diff

Diff estruturado, agrupado por entidade e colorido por operação:

| Operação | Cor | Ícone |
|---|---|---|
| Criar | verde | `+` |
| Alterar | amarelo | `~` |
| Remover | vermelho | `−` |

Regras de exibição:
- **Campo a campo**, com `antes → depois` para alterações.
- Valores monetários em BRL e variação percentual.
- Alterações **sensíveis** (público, geo, objetivo, verba) sempre expandidas e destacadas.
- Campo não exibido por padrão pode ser aberto em "ver todos os campos".
- Botão "copiar JSON" para inspeção técnica.

Exemplo de renderização:

```
~ CAMPANHA  Prado · Search · Turismo
    verba diária      R$ 105  →  R$ 120   (+14%)        ✓ dentro da política
    CPC máximo        R$ 3,80 →  R$ 4,20
+ CONJUNTO   Cumuruxatiba · passeios
    palavras-chave    — → 9 (frase)
    geo               — → Cumuruxatiba + raio de 20 km
+ ANÚNCIO    RSA · Passeios Prado · v2
    criativo          — → 12 títulos + 4 descrições
    URL final         — → kapon.com.br/prado/passeios
− PALAVRA-CHAVE  "turismo na bahia" (ampla)
    motivo            CPA R$ 96 vs. meta de R$ 18 por 7 dias
```

---

### 4.4 Preview de criativo

- Preview por posicionamento. Na fase 1 (Google Search), o preview mostra **título, descrição,
  URL e extensões** como o anúncio aparece no resultado de busca. Em propostas orgânicas, o
  calendário exibe o **gancho, legenda, hashtags e o ativo** (pronto/editar/gravar) por item.
- Estrutura preparada para Feed, Reels/Stories e In-feed TikTok na fase 2.
- Alternância entre variantes (A/B/C) e edição dos ativos RSA (títulos e descrições).
- Checklist de formato/limite de caracteres e status de política.
- Aviso de acessibilidade (contraste, texto sobre imagem, legendas em vídeo).

---

### 4.5 Histórico e auditoria

- Linha do tempo por proposta: criação → visualização → comentário → decisão → execução → resultado.
- Filtros por ator, canal, decisão, período.
- Exportação CSV para compliance.
- **Imutável**: entradas de auditoria não podem ser editadas (append-only).

---

### 4.6 Configuração de guardrails e políticas

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Guardrails e Políticas de Aprovação                                          │
├──────────────────────────────────────────────────────────────────────────────┤
│ ORÇAMENTO                                                                    │
│  Limite diário por campanha ........ R$ [ 300 ]                              │
│  Teto diário em alta temporada ..... R$ [ 400 ]                              │
│  Limite mensal total ............... R$ [ 9000 ]                             │
│  Variação máxima de verba/dia ...... [ 15 ] %                                │
│  Aumento máx. autoaprovado/dia ..... R$ [ 50 ]                               │
│                                                                              │
│ APROVAÇÃO                                                                    │
│  Autoaprovar até .................. R$ [ 50 ]/dia  [✓]                       │
│  Dupla aprovação acima de ......... R$ [ 2000 ]/mês                          │
│  Exigir aprovação para:  [✓] público  [✓] geo  [✓] criativo  [ ] pausa       │
│                                                                              │
│ SEGURANÇA                                                                    │
│  CPC máximo por palavra-chave ..... R$ [ 5,00 ]                              │
│  Alerta de anomalia de CPA ........ [ 2 ] × meta                             │
│  Kill switch global ............... [ DESLIGADO ]                            │
│                                                                              │
│                                        [Cancelar]  [Salvar políticas]        │
└──────────────────────────────────────────────────────────────────────────────┘
```

Alterações de política **também são auditadas** e exigem papel Admin.

---

### 4.7 Tela Google Ads (fase 1)

Visão operacional da conta de anúncios, separada da Inbox (que é sobre decisões). Serve para
inspecionar o estado atual antes de aprovar uma proposta e para agir sobre termos de busca.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Google Ads  [FASE 1 · GOOGLE ADS]              [Revisar proposta de lançamento]│
│ Conta de Prado/BA para turismo. Somente Google Search nesta fase.             │
├──────────────────────────────────────────────────────────────────────────────┤
│ Kapon Turismo · Prado/BA   482-117-3096   BRL   America/Bahia   ● Ativa      │
├──────────────────────────────────────────────────────────────────────────────┤
│ Gasto 7d    Cliques     CTR      CPL       ROAS     Imp. share   Negativas   │
│ R$ 1.926    1.200       3,2%     R$ 11,50  3,6×     34%          9           │
├──────────────────────────────────────────────────────────────────────────────┤
│ ⚠ Alta temporada: procura +41% em dez–fev · 28% das impressões perdidas       │
│   por verba (ajuste +14% na Inbox, P-1039)                                    │
├──────────────────────────────────────────────────────────────────────────────┤
│ [Campanhas] [Palavras-chave] [Termos de busca] [Negativas e ativos]           │
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ Campanha                     Status   Verba/dia  Gasto 7d  CPL    ROAS   │ │
│ │ Prado · Search · Turismo     ● Ativa  R$ 120     R$ 812    R$ 10  4,2×   │ │
│ │ Prado · Search · Transfer    ● Ativa  R$ 60      R$ 388    R$ 14  3,1×   │ │
│ │ Prado · Search · Prestadores ● Ativa  R$ 40      R$ 246    R$ 22  2,4×   │ │
│ │ Cumuruxatiba · Search        ● Ativa  R$ 50      R$ 300    R$ 12  3,6×   │ │
│ │ Prado · PMax · Turismo       ○ Pausada —         R$ 180    R$ 26  1,4×   │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Abas:**
1. **Campanhas** — status, verba/dia, gasto 7d, CPL e ROAS; link para a proposta relacionada.
2. **Palavras-chave** — termo em notação de correspondência (`[exata]`, `"frase"`, ampla),
   grupo de anúncios, volume, faixa de CPC, intenção e status (ativa/nova/pausada).
3. **Termos de busca** — termos reais dos últimos 7 dias, com cliques, custo e conversões.
   Cada linha sugere **adicionar como palavra-chave** ou **negativar** (ação mockada na v1).
4. **Negativas e ativos** — lista de negativas da conta e ativos do RSA (títulos e descrições).

**Regras específicas de Google Ads:**
- Correspondência **exata** por padrão para termos de alta intenção; frase para descoberta.
- Negativar termos sem intenção de compra (tempo, aluguel, passagem aérea, emprego, "grátis").
- Pausar palavra-chave com CPA acima de `anomaly_cpa_multiplier × meta` pode ser autoaprovado
  (reduz gasto); **adicionar** palavra-chave, mudar geo ou criativo exige aprovação humana.
- Toda escrita na conta passa por **dry-run** e é registrada com `external_id` no audit log.

---

### 4.8 Tela Conteúdo (fase 1 · orgânico)

Calendário agregado de Instagram/TikTok, separado da Inbox. Mostra o que a IA propôs, o que
está pronto para publicar e o que já foi publicado. A publicação é **manual** nesta fase.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Conteúdo  [FASE 1 · ORGÂNICO]                    [Revisar propostas pendentes] │
│ Calendário de Instagram e TikTok. Publicação manual nesta fase.              │
├──────────────────────────────────────────────────────────────────────────────┤
│ Itens no calendário  Ativos prontos  Gravar ou editar  Publicados  Pendentes  │
│         10                 3               7              1           1      │
├──────────────────────────────────────────────────────────────────────────────┤
│ [Meta · Instagram/Facebook] [TikTok] [Orgânico] [P-1043] 6 itens · 1 publicado│
│ ┌──────────────────────────────────────────────────────────────────────────┐ │
│ │ IG-01  Instagram · Reels · 12/12  "Prado em 3 dias: o roteiro que..."     │ │
│ │        ativo: pronto         [Registrar]                                 │ │
│ │ IG-02  Instagram · Carrossel · 14/12  "5 passeios para fazer..."         │ │
│ │        ativo: editar         [Registrar]                                 │ │
│ │ IG-04  Instagram · Stories · 18/12  "Bastidores do passeio..."           │ │
│ │        ativo: pronto         [Ver post ↗]  publicado em 10/12 · Luciano  │ │
│ └──────────────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────────────┘
```

**Regras específicas do orgânico:**
- Aprovação e execução usam o **mesmo pipeline** do Google Ads (version-lock, expiração,
  kill switch, checagens, auditoria, idempotência).
- Modo de execução `manual`: a IA entrega o **pacote de publicação** (item, legenda,
  hashtags, link com UTM, ativo, janela, KPI) e o humano publica no app.
- O registro da publicação só é liberado com a proposta `EXECUTED`; a URL precisa ser
  `http(s)`, o item precisa existir e cada item aceita **um** registro.
- Link de rastreio por canal e por parceiro: a medição prioriza **instalações qualificadas**
  e ativação (WhatsApp, rota ou cadastro de negócio), não apenas alcance.
- Publicação automática via API (Meta Graph/Instagram e TikTok Content Posting) só depois do
  App Review da Meta e da auditoria do TikTok.

---

### 4.9 Tela Conexões (OAuth)

Conecta as contas oficiais usadas na publicação e na medição. O token OAuth fica cifrado no
servidor e nunca é devolvido ao navegador.

```
┌──────────────────────────────────────────────────────────────────────────────┐
│ Conexões  [OAUTH]  [MANUAL]                                                  │
│ Contas usadas pela IA para publicar e medir.                                 │
├──────────────────────────────────────────────────────────────────────────────┤
│ Modo de publicação: manual                                                   │
│ A IA entrega o pacote e você publica no app.                                 │
├───────────────────────────────────┬──────────────────────────────────────────┤
│ Instagram            [CONECTADO]  │ TikTok              [NÃO CONECTADO]      │
│ @kaponoficial                     │ TikTok Business · Content Posting API    │
│ Kapon · Prado/BA · Página Kapon   │ [Conectar TikTok]                        │
│ Token expira 08/02/2027           │                                          │
│ [Desconectar Instagram]           │                                          │
└───────────────────────────────────┴──────────────────────────────────────────┘
```

**Regras:**
- OAuth com `state` em cookie `HttpOnly` (10 min) contra CSRF.
- Instagram usa conta profissional + Página do Facebook; o token salvo é o da Página.
- TikTok usa Login Kit v2 e guarda `refresh_token`.
- `live` só habilita com conta conectada, `assetUrl` público e aprovação da plataforma.
- Desconectar apaga o token do estado; a revogação definitiva é feita na plataforma.

---

## 5. Fluxo de aprovação

```mermaid
sequenceDiagram
  actor U as Aprovador
  participant D as Dashboard
  participant API
  participant T as Orquestrador
  participant E as Executor
  participant P as Plataforma

  D->>API: GET /proposals?status=pending
  API-->>D: lista priorizada
  U->>D: abre #P-1042
  D->>API: GET /proposals/P-1042
  API-->>D: detalhe + diff + checagens + evidencias
  U->>D: Aprovar + comentario
  D->>API: POST /proposals/P-1042/approve
  API->>API: valida RBAC, politica e versao
  alt dupla aprovacao necessaria
    API-->>D: status AGUARDANDO_2A_APROVACAO
    Note over U,D: segundo aprovador decide
  else aprovacao completa
    API->>T: sinal approve
    T->>E: executa dry-run -> live
    E->>P: cria/atualiza entidades
    P-->>E: IDs externos
    E-->>T: resultado
    T->>API: atualiza status EXECUTED
    API-->>D: SSE status=EXECUTED
    D-->>U: confirmacao + link da campanha
  end
```

---

## 6. Estados e mapeamento de UI

### 6.1 Estados da proposta

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> APPROVING: 1 de 2 aprovacoes
  APPROVING --> APPROVED: 2 de 2
  PENDING --> APPROVED: aprovacao completa
  PENDING --> AUTO_APPROVED: dentro da politica
  PENDING --> CHANGES_REQUESTED: pedir ajustes
  PENDING --> REJECTED: rejeitar
  PENDING --> EXPIRED: SLA estourado
  CHANGES_REQUESTED --> PENDING: agente reenvia
  APPROVED --> EXECUTING
  AUTO_APPROVED --> EXECUTING
  EXECUTING --> EXECUTED
  EXECUTING --> EXECUTION_FAILED
  EXECUTION_FAILED --> EXECUTING: retry
  EXPIRED --> PENDING: regenerar
  EXECUTED --> [*]
  REJECTED --> [*]
```

### 6.2 UI por estado

| Estado | Cor/badge | Ações disponíveis |
|---|---|---|
| `PENDING` | amarelo | Aprovar, Pedir ajustes, Rejeitar |
| `APPROVING` | azul | Aprovar (2/2), Rejeitar |
| `APPROVED` / `AUTO_APPROVED` | azul-escuro | — (aguardando execução) |
| `EXECUTING` | roxo | — (progresso) |
| `EXECUTED` | verde | Ver campanha |
| `EXECUTION_FAILED` | vermelho | Reprocessar, Ver erro |
| `CHANGES_REQUESTED` | laranja | — (aguardando agente) |
| `REJECTED` | cinza | Duplicar como nova proposta |
| `EXPIRED` | cinza | Regenerar |

---

## 7. Componentes de UI

| Componente | Descrição |
|---|---|
| `ProposalCard` | Card da Inbox com resumo, impacto, checagens e ações |
| `ProposalDetail` | Layout de detalhe (conteúdo + painel) |
| `DiffViewer` | Diff por entidade, campo a campo, sensível destacado |
| `ImpactPanel` | Faixa de impacto, confiança, riscos |
| `ChecklistPanel` | Checagens com `✓`/`⚠` e tooltip explicativo |
| `EvidencePanel` | Sinais de liquidez, benchmarks, histórico |
| `GooglePlanPanel` | Plano Google Ads: configuração, palavras-chave, negativas e ativos RSA |
| `GoogleAdsView` | Abas de campanhas, palavras-chave, termos de busca e negativas |
| `CreativePreview` | Preview por posicionamento com variantes |
| `DecisionBar` | Botões de decisão + comentário + dupla aprovação |
| `PolicyForm` | Configuração de guardrails e políticas |
| `AuditTimeline` | Linha do tempo append-only |
| `StatusBadge` | Badge de estado com cor consistente |
| `ToastLive` | Atualizações em tempo real (SSE) |

Sugestão de base visual: **shadcn/ui + Tailwind** (Next.js), com tokens de cor por estado e
tipografia legível para leitura de diff.

---

## 8. Contratos de API (dashboard)

### 8.1 Listar propostas
```http
GET /api/proposals?status=pending&channel=google&sort=priority&page=1
```
```json
{
  "items": [
    {
      "id": "P-1042",
      "title": "Lançar Search 'Prado · Turismo' com 4 grupos de anúncios",
      "channel": "google",
      "type": "strategy",
      "status": "PENDING",
      "daily_spend_brl": 120,
      "impact": { "metric": "leads", "low": 140, "high": 240,
                  "cpl_low": 8, "cpl_high": 14, "confidence": 0.66 },
      "warnings": 2,
      "author_agent": "strategy",
      "run_id": "run_01K2PD",
      "created_at": "2026-12-09T11:40:00Z",
      "expires_at": "2026-12-10T11:40:00Z",
      "priority_score": 92,
      "auto_approvable": false
    }
  ],
  "total": 3
}
```

### 8.2 Detalhe
```http
GET /api/proposals/P-1042
```
```json
{
  "id": "P-1039",
  "status": "PENDING",
  "version": 2,
  "summary": "Aumentar verba em 14% para a alta temporada",
  "checks": [
    { "key": "budget",   "status": "pass" },
    { "key": "policy",   "status": "pass" },
    { "key": "brand",    "status": "pass" },
    { "key": "audience", "status": "pass", "detail": "Sem alteração de público ou geo" }
  ],
  "diff": [
    { "op": "update", "entity": "campaign", "name": "Prado · Search · Turismo",
      "fields": { "daily_budget_brl": { "from": 105, "to": 120, "delta_pct": 14 } },
      "sensitive": true }
  ],
  "evidence": [
    { "label": "CPL atual", "value": "R$ 9,80" },
    { "label": "Impression share", "value": "34% · 28% perdido por verba" }
  ],
  "risks": ["CPC pode subir com o leilão de temporada"],
  "impact": { "leads": [60, 110], "cpl_brl": [8, 12], "confidence": 0.79 },
  "approval_policy": { "requires_dual": false, "auto_approvable": true },
  "audit": [{ "at": "2026-12-09T10:55:00Z", "actor": "optimizer-agent",
              "action": "created" }]
}
```

### 8.3 Decisões (implementado)
```http
POST /api/proposals/{id}/decision
{ "action": "approve", "comment": "Ok, mas monitore CPA.", "version": 1 }
```
```json
{
  "proposal": { "id": "P-1042", "status": "EXECUTED", "version": 1 },
  "execution": { "id": "exec_...", "mode": "simulate", "status": "EXECUTED" }
}
```

`action` aceita `approve`, `request-changes` e `reject`:

```http
POST /api/proposals/P-1042/decision
{ "action": "request-changes", "comment": "Reduza a verba para R$ 110." }
```
```http
POST /api/proposals/P-1042/decision
{ "action": "reject", "reason": "budget", "comment": "Fora do orçamento do mês." }
```

Regras aplicadas pelo route handler:

| Código | HTTP | Quando |
|---|---|---|
| `VERSION_MISMATCH` | 409 | `version` enviada difere da versão atual (version-lock) |
| `NOT_PENDING` / `EXPIRED` | 409 / 410 | Proposta já decidida ou fora do SLA |
| `CHECKS_FAILED` | 422 | Alguma checagem da proposta está com falha |
| `KILL_SWITCH` | 423 | Kill switch global ativo |
| `COMMENT_REQUIRED` | 400 | `request-changes` sem comentário |

A aprovação dispara o serviço de execução: checagens de dry-run → adaptador Google Ads
(`simulate` por padrão) → registro em `executions` → auditoria. Propostas com aprovação
dupla ficam em `APPROVING` após o primeiro `approve` e só executam no segundo.

### 8.4 Comentários e auditoria
A auditoria é anexada automaticamente em cada decisão/execução e exposta no próprio
detalhe da proposta (`audit`). O histórico consolidado fica em `GET /api/executions`.

### 8.5 Execuções (implementado)
```http
GET /api/executions
GET /api/executions?proposalId=P-1042
```
```json
{
  "items": [
    {
      "id": "exec_...",
      "proposalId": "P-1042",
      "proposalVersion": 1,
      "mode": "simulate",
      "status": "EXECUTED",
      "operations": [{ "kind": "campaign.create", "entity": "Prado · Search · Turismo" }],
      "checks": [{ "key": "budget", "label": "Verba", "status": "pass" }],
      "externalIds": ["customers/4821173096/campaigns/sim_8000"],
      "idempotencyKey": "P-1042:1:simulate"
    }
  ],
  "total": 1
}
```

`mode`: `simulate` (padrão, sem chamadas), `validate` (`validateOnly` real) ou `live`.
`status`: `EXECUTED`, `DRY_RUN_PASSED` ou `FAILED`.

### 8.6 Prévia do plano de execução (implementado)
```http
GET /api/proposals/P-1042/execution-plan
```
```json
{
  "mode": "simulate",
  "mutations": [
    { "phase": "budget",   "label": "Criar verba · Prado · Search · Turismo" },
    { "phase": "campaign", "label": "Criar campanha · Prado · Search · Turismo" }
  ],
  "warnings": ["CPC máximo não é enviado por esta versão."],
  "unsupported": [],
  "covered": ["Passeios e experiências", "RSA · Passeios Prado"]
}
```

A mesma prévia é renderizada na seção **Plano de execução** do detalhe da proposta. Nenhuma
chamada de rede é feita; em `simulate` as pendências viram aviso, em `validate`/`live` bloqueiam.

### 8.7 Persistência da demo
O protótipo persiste propostas/execuções em `.data/kapon-state.json` (fora do git).
`KAPON_STATE_FILE` permite outro caminho. Em produção, trocar por Postgres + outbox;
o contrato das rotas permanece o mesmo.

### 8.8 Políticas
```http
GET /api/approval-policies
PUT /api/approval-policies
{ "max_daily_campaign_brl": 300, "high_season_daily_brl": 400, "max_monthly_brl": 9000,
  "max_budget_delta_pct": 15, "auto_approve_brl": 50,
  "dual_approval_above_brl": 2000,
  "require_approval": { "audience": true, "geo": true, "creative": true, "pause": false },
  "kill_switch": false }
```

### 8.9 Tempo real
```http
GET /api/proposals/stream   (SSE)
event: proposal_updated
data: { "id": "P-1042", "status": "EXECUTED" }
```

### 8.10 Publicações orgânicas (implementado)
```http
GET /api/proposals/P-1043/publications
```
```json
{
  "items": [
    {
      "id": "pub_mxhe0abc_1k2j3d",
      "proposalId": "P-1043",
      "proposalVersion": 1,
      "itemId": "IG-04",
      "platform": "instagram",
      "postUrl": "https://www.instagram.com/p/C_TESTE_KAPON/",
      "publishedAt": "2026-12-10T10:04:00.000Z",
      "recordedAt": "2026-12-10T10:04:00.000Z",
      "actor": "Luciano",
      "note": "Parceiro: Passeio do Capão"
    }
  ]
}
```

```http
POST /api/proposals/P-1043/publications
{ "itemId": "IG-04", "postUrl": "https://www.instagram.com/p/...", "note": "opcional" }
```

| Erro | HTTP | Quando |
|---|---|---|
| `NOT_FOUND` | 404 | Proposta inexistente. |
| `NOT_ORGANIC` | 400 | Proposta não é de conteúdo orgânico. |
| `NOT_EXECUTED` | 409 | Proposta ainda não foi executada. |
| `ITEM_NOT_FOUND` | 404 | Item fora do calendário da proposta. |
| `INVALID_URL` | 400 | URL fora do padrão `http(s)://`. |
| `ALREADY_PUBLISHED` | 409 | Item já tem publicação registrada. |

O registro também grava a ação **Publicação registrada** na auditoria da proposta.

---

## 9. Notificações e SLA

| Evento | Canais | SLA / escalonamento |
|---|---|---|
| Nova proposta | in-app, e-mail, Slack | — |
| Proposta crítica (alto gasto/geo) | + Slack direto ao aprovador | 4h |
| Proposta perto de expirar | in-app, e-mail | 2h antes |
| Proposta expirada | in-app, e-mail | — |
| Execução falhou | in-app, e-mail | imediato |
| Anomalia de gasto | todos + kill switch opcional | imediato |

- Expiração padrão: **24h** (configurável). Após expirar, a proposta pode ser regenerada.
- Preferências de notificação por usuário.

---

## 10. Regras de negócio

1. **Elegibilidade a autoaprovação:** dentro de `auto_approve_brl`, sem alteração de público/geo/criativo,
   todas as checagens `pass`.
2. **Dupla aprovação:** acima de `dual_approval_above_brl`; o segundo aprovador não pode ser o primeiro.
3. **Versão:** se a proposta ou a campanha mudar enquanto estiver aberta, a decisão é **bloqueada** e
   o usuário vê "proposta desatualizada — recarregar" (evita aprovar diff obsoleto).
4. **Concorrência:** duas decisões simultâneas → *optimistic lock* por `version`; a segunda recebe `409`.
5. **Idempotência:** repetir `approve` não executa duas vezes (chave por proposta+versão).
6. **Expirada:** não pode ser aprovada; precisa regenerar.
7. **Google Ads:** toda proposta com escrita na conta inclui `dry_run_passed` e os IDs externos só
   são gravados após execução bem-sucedida. Falha no dry-run impede a aprovação.
8. **Correspondência e negativas:** adicionar palavra-chave ou negativa é auditado; negativar um
   termo de busca pode ser sugerido pelo otimizador, mas a escrita exige aprovação ou política
   explícita de autoaprovação para redução de gasto.
9. **Alta temporada:** o teto diário de alta temporada (`high_season_daily_brl`) prevalece sobre o
   limite padrão por campanha entre dezembro e fevereiro.
7. **Falha de execução:** status `EXECUTION_FAILED`, com erro legível e opção de reprocessar; nunca
   deixa estado "meio aplicado" (outbox + reconciliação).
8. **Rollback:** toda execução guarda o estado anterior; admin pode propor reversão (nova proposta).

---

## 11. Edge cases e tratamento

| Caso | Comportamento |
|---|---|
| Proposta expirada aberta | Banner + ações desabilitadas + "Regenerar" |
| Proposta desatualizada (versão mudou) | Bloqueia decisão, pede recarregar |
| Aprovador perde permissão durante revisão | Ação rejeitada com `403` |
| Dupla aprovação, primeiro aprovador muda de ideia | Pode retirar aprovação antes da segunda |
| Execução falha parte das entidades | Outbox reconcilia; status claro; retry idempotente |
| Campanha foi alterada manualmente na plataforma | Reconciliação detecta divergência e alerta |
| Gasto dispara durante a aprovação | Kill switch / alerta de anomalia prevalece |
| Proposta sem impacto estimado | Mostra "sem estimativa" e eleva prioridade de revisão |

---

## 12. Segurança e auditoria

- RBAC por rota e por ação; verificação também **no backend** (nunca só na UI).
- Trilha **append-only** de visualização, comentário, decisão e execução.
- Comentários e decisões com autor, IP, user-agent e timestamp.
- Sessões com expiração; ações sensíveis podem exigir **reautenticação** (step-up).
- Dados exibidos respeitam o tenant; nenhuma consulta entre tenants.

---

## 13. Acessibilidade e UX

- Contraste AA, foco visível, navegação por teclado em toda a barra de decisão.
- Diff não depende **só de cor**: usa ícones `+ ~ −` e rótulos.
- Textos com `lang="pt-BR"`, números e moeda formatados localmente.
- Estados de carregamento, vazio e erro explícitos.
- Confirmação em ações destrutivas (rejeitar, kill switch).

---

## 14. Telemetria do dashboard

| Evento | Uso |
|---|---|
| `proposal_viewed` | medir tempo de revisão |
| `proposal_approved` / `rejected` / `changes_requested` | taxa de aceitação da IA |
| `approval_time_seconds` | eficiência do fluxo |
| `diff_expanded` | quais campos geram dúvida |
| `policy_updated` | governança |
| `bulk_approved` | adoção |

Métricas-chave: **taxa de aprovação sem edição ≥ 70%**, **tempo médio de decisão**, **0 execuções
fora de guardrail**.

---

## 15. Critérios de aceite (Definition of Done)

- [ ] Inbox lista, filtra e prioriza propostas pendentes.
- [ ] Detalhe mostra resumo, checagens, diff, evidências, impacto, riscos e criativos.
- [ ] Aprovar / pedir ajustes / rejeitar funcionam com comentário e auditoria.
- [ ] Proposta orgânica mostra o calendário de conteúdo e gera pacotes de publicação em modo manual.
- [ ] Publicação orgânica registrada com URL real, item válido e link na auditoria.
- [ ] Dupla aprovação e autoaprovação respeitam a política configurada.
- [ ] Proposta desatualizada/expirada é bloqueada corretamente.
- [ ] Atualizações de status chegam em tempo real (SSE).
- [ ] Configuração de guardrails persiste e é auditada.
- [ ] Permissões aplicadas no backend por papel.
- [ ] Notificações disparam nos eventos definidos.
- [ ] Acessibilidade AA e navegação por teclado na barra de decisão.
- [ ] Testes: unitários de política, integração de decisão→execução (com adapter fake),
      E2E do fluxo aprovar → executado.

---

## 16. Roadmap do dashboard

| Etapa | Entrega |
|---|---|
| **D1** | Inbox + detalhe somente leitura (com mock de propostas) |
| **D2** | Diff viewer + painel de impacto/riscos |
| **D3** | Decisões (aprovar/rejeitar/ajustes) + auditoria |
| **D4** | Configuração de políticas + dupla aprovação |
| **D5** | Tempo real + notificações (e-mail/Slack) |
| **D6** | Aprovação em lote + preview de criativo por posicionamento |

---

## 17. Stack sugerida para o dashboard

| Item | Escolha |
|---|---|
| Framework | Next.js (App Router) + TypeScript |
| UI | shadcn/ui + Tailwind |
| Estado/servidor | TanStack Query (cache, mutações otimistas) |
| Tempo real | SSE (simples) ou WebSocket |
| Gráficos | Recharts |
| Formulários | React Hook Form + Zod |
| Testes | Vitest + Playwright (E2E) |
| Auth | Clerk/Auth.js com RBAC |
