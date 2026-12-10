# Arquitetura — IA de Marketing para o Kapon

> **Status:** protótipo de arquitetura (papel) · **Versão:** 0.2 · **Data:** 2026-12-09
>
> Sistema de agentes de IA que **cria e opera** estratégias e campanhas de marketing para o **Kapon**
> (marketplace de serviços), com **autonomia de copiloto**: a IA propõe, um humano aprova, a IA executa.
>
> **Operação:** Prado/BA, marketplace de serviços com foco em **turismo** (passeios, transfers,
> experiências e serviços locais). Site: **www.kapon.com.br**.
> **Canais:** fase 1 = **orgânico (Instagram/TikTok)** + **Google Ads (Search)**; fase 2 = mídia paga em Meta Ads e TikTok Ads.

---

## 1. Sumário executivo

O sistema é dividido em quatro camadas:

1. **Cérebro (agentes de IA)** — pesquisa, estratégia, público, criativo, análise e otimização.
2. **Controle (orquestração durável)** — workflow com etapas, aprovações humanas, retries e auditoria.
3. **Mãos (execução)** — integrações com as APIs de anúncio, sempre em `dry-run` antes de `live`.
4. **Olhos (medição)** — ingestão de métricas, atribuição e feed de volta para o otimizador.

A decisão central de design é o **modelo de proposta**: a IA nunca gasta dinheiro nem altera campanha
ao vivo sem gerar uma *proposal* (diff + impacto esperado) que passa por uma política de aprovação.
Isso dá autonomia real (a IA opera o dia a dia) com risco controlado (humano no que importa).

Diferencial para marketplace: o motor de estratégia é **consciente de liquidez geográfica** — o Kapon
só deve escalar mídia nas praças onde há equilíbrio entre oferta (prestadores) e demanda (clientes),
evitando pagar por contatos em regiões onde o usuário não encontra serviço.

> **Métrica de conversão do MVP:** contato qualificado ou reserva iniciada em
> **www.kapon.com.br** (com evento de WhatsApp). Referências a "instalação" neste documento
> descrevem o desenho de longo prazo para o app; a fase 1 opera a web.

---

## 2. Contexto e princípios de design

### 2.1 O produto (Kapon)
- Marketplace de serviços em **Prado/BA**, com foco em **turismo**: passeios, transfers,
  experiências, gastronomia e serviços para moradores e visitantes.
- Site próprio em **www.kapon.com.br**; a conversão primária é contato qualificado/reserva.
- Métrica de saúde não é só lead: é **liquidez** — contato → match → serviço concluído,
  tempo de resposta, taxa de conclusão, recorrência.
- Marketing precisa operar **dois lados** com funis e criativos distintos: turista (demanda) e
  prestador local (oferta).
- Sazonalidade forte: **dez–fev** concentra a alta temporada; julho tem segunda onda (férias e
  baleias). O orçamento precisa respeitar esses ciclos.

### 2.2 Princípios
| Princípio | Consequência prática |
|---|---|
| **Humano no comando do dinheiro** | Aprovação obrigatória acima de limites; autoaprovação só em faixas pequenas |
| **Dry-run por padrão** | Toda escrita em plataforma de anúncio passa por simulação/validação antes |
| **Proposta como artefato** | Saída dos agentes = objetos versionados, não texto livre |
| **Idempotência e auditoria** | Nenhuma ação duplicada; toda mudança rastreável a um run/prompt |
| **Liquidez antes de alcance** | Alocação de verba guiada por dados do produto, não só por CPL |
| **Menor privilégio** | Cada agente só acessa as ferramentas e contas que precisa |
| **Falha segura** | Kill switch por tenant, por campanha e global |

### 2.3 Não-objetivos do MVP (papel)
- Autonomia total sem aprovação.
- Otimização de lances em tempo real (segundo a segundo).
- Criação de contas de anúncio / aprovação de apps nas plataformas (processo manual e demorado).
- Programa de afiliados/influencers automatizado (fase posterior).

---

## 3. Fluxo end-to-end

```
Briefing → Pesquisa → Estratégia → Plano de campanha → Criativos
        → Pré-checagem (marca/política) → Proposta → Aprovação humana
        → Execução (dry-run → live) → Medição → Otimização (loop diário) → Aprendizado
```

1. **Briefing** — objetivo (contatos qualificados, cadastros de prestador, primeira reserva), orçamento, prazo,
   cidades, restrições.
2. **Pesquisa** — concorrência, tendências, bibliotecas de anúncios, palavras-chave, padrões criativos.
3. **Estratégia** — posicionamento, funil, mix de canais, alocação de verba, sequência de cidades.
4. **Plano de campanha** — campanhas, conjuntos, públicos, criativos, lances, orçamento, UTMs.
5. **Criativos** — copy + imagem/vídeo, múltiplas variantes para teste.
6. **Pré-checagem** — voz de marca, claims, políticas das plataformas, tamanhos/formato.
7. **Proposta** — diff estruturado + impacto esperado + custo.
8. **Aprovação** — humana (ou automática dentro de guardrails), com trilha de auditoria.
9. **Execução** — criação/atualização via API, com idempotência e confirmação.
10. **Medição** — ingestão de métricas, atribuição, eventos do app.
11. **Otimização** — propostas diárias de realocação de verba, pausas e novos testes.
12. **Aprendizado** — resultados viram memória (Brand Brain) e calibram as próximas propostas.

---

## 4. Arquitetura de alto nível

```mermaid
flowchart LR
  subgraph Interface
    U[Time de marketing] --> FE[Dashboard Web<br/>Next.js]
  end

  subgraph Controle
    FE --> API[API<br/>FastAPI]
    API --> AUTH[Auth / RBAC / Tenants]
    API --> ORQ[Orquestrador durável<br/>Temporal]
    ORQ --> WF[Workflow de campanha<br/>+ gates de aprovação]
  end

  subgraph Cerebro
    WF --> AG[Grafo de agentes<br/>LangGraph]
    AG --> ROUTER[Model Router<br/>LLM]
    AG --> BB[(Brand Brain<br/>Postgres + pgvector)]
    AG --> TOOLS[Camada de ferramentas<br/>escopo mínimo]
  end

  subgraph Maos
    WF --> EXEC[Execution Service]
    EXEC --> ORG[Instagram/TikTok orgânico<br/>manual nesta fase]
    EXEC --> META[Meta Marketing API<br/>fase 2]
    EXEC --> TT[TikTok Business API<br/>fase 2]
    EXEC --> GADS[Google Ads API<br/>fase 1]
    EXEC --> GEN[Geracao de criativos]
  end

  subgraph Dados
    EXEC --> DB[(Postgres)]
    EXEC --> S3[(Object Storage<br/>criativos)]
    EXEC --> REDIS[(Redis<br/>filas/cache)]
    MET[Metric Ingestion] --> DB
    ORG --> MET
    META --> MET
    TT --> MET
    GADS --> MET
    KAPP[(DB do Kapon<br/>liquidez/pracas)] --> LIQ[Liquidity Signal]
    LIQ --> AG
  end

  subgraph Observabilidade
    ORQ --> OBS[OpenTelemetry]
    AG --> LLMOBS[Langfuse / traces LLM]
    OBS --> DASH[Grafana / Sentry]
    LLMOBS --> DASH
  end
```

### 4.1 Por que orquestração durável?
Campanhas são workflows longos (dias), com efeitos colaterais caros (gastar dinheiro) e pausas
humanas. Um orquestrador durável (Temporal) garante retomada após falha, retries com backoff e
histórico auditável — sem reinventar fila de jobs com estados no banco.

Separação de responsabilidades:
- **LangGraph**: raciocínio e colaboração entre agentes (dentro de um passo).
- **Temporal**: durabilidade, agendamento, aprovações, efeitos colaterais, idempotência (entre passos).

---

## 5. Agentes

| # | Agente | Responsabilidade | Entradas | Saídas | Ferramentas |
|---|---|---|---|---|---|
| 1 | **Orchestrator** | Decompõe o objetivo, decide próximo passo, aciona os demais | Briefing, estado do run | Plano de execução, roteamento | Grafo, memória, estado |
| 2 | **Market Intelligence** | Concorrentes, tendências, keywords, padrões de criativo | Categoria, cidade, concorrentes | Relatório de mercado estruturado | Busca web, Meta Ad Library, TikTok Creative Center, Google Ads Transparency |
| 3 | **Strategy** | Posicionamento, funil, mix de canais, verba, sequência de cidades | Briefing + mercado + liquidez | `StrategyBrief` | Liquidity Signal, histórico |
| 4 | **Audience** | Públicos, semelhantes, geos, exclusões | Estratégia, dados de 1ª parte | `AudiencePlan` | Listas CRM, Custom/Lookalike APIs |
| 5 | **Creative** | Briefs, copy, imagem/vídeo, variantes | Estratégia, Brand Brain | `CreativeSet` (assets + copy) | Geradores de imagem/vídeo, Brand Kit |
| 6 | **Media Buyer / Execution** | Traduz plano em objetos de plataforma e executa | Plano aprovado | Campanhas/conjuntos/anúncios criados | APIs de anúncio (escrita) |
| 7 | **Compliance & Brand** | Voz, claims, políticas, formatos | Proposta + Brand Brain | Veredito + ressalvas | Regras, checklists, LLM juiz |
| 8 | **Analyst / Optimizer** | Lê métricas, detecta anomalias, propõe ajustes | Métricas + liquidez | `OptimizationProposal` | Insights APIs, detector de anomalias |
| 9 | **Reporter** | Digest diário/semanal | Métricas agregadas | Relatório para humanos | Templates, gráficos |

### 5.1 Contratos de saída (structured output)

Os agentes **não** conversam em texto solto: cada um emite JSON validado por Pydantic. Exemplo de
`StrategyBrief`:

```json
{
  "objective": "contatos_qualificados",
  "horizon_days": 30,
  "monthly_budget_brl": 9000,
  "sides": ["demanda", "oferta"],
  "positioning": {
    "promise": "Passeios e servicos locais em Prado, com quem e daqui",
    "proof_points": ["prestadores verificados", "avaliacoes reais", "contato direto no WhatsApp"],
    "tone": "local, proximo, pratico"
  },
  "channel_mix": [
    { "channel": "google", "share": 1.0, "role": "intencao_busca" }
  ],
  "geo_sequencing": [
    { "city": "Prado",       "phase": 1, "reason": "praca principal e maior liquidez" },
    { "city": "Cumuruxatiba","phase": 2, "reason": "demanda sazonal de passeios" },
    { "city": "Corumbau",    "phase": 3, "reason": "oferta ainda em formacao" }
  ],
  "guardrails": { "max_cpl_brl": 14, "min_roas": 2.5, "daily_spend_cap_brl": 400 },
  "success_metrics": ["cpl", "contato_whatsapp", "match_rate"],
  "assumptions": ["take_rate 15%", "ticket medio R$ 180"]
}
```

Exemplo de `CampaignProposal` (a unidade que vai para aprovação):

```json
{
  "run_id": "run_01K...",
  "summary": "1 campanha Google Search para Prado/BA",
  "changes": [
    { "op": "create", "entity": "campaign", "channel": "google",
      "payload": { "name": "Prado · Search · Turismo", "objective": "CONTACT",
                   "daily_budget_brl": 120 } },
    { "op": "create", "entity": "ad_group", "channel": "google",
      "payload": { "name": "Passeios e experiencias", "geo": ["Prado", "Cumuruxatiba"],
                   "keywords": ["passeio em prado ba", "passeio de quadriciclo prado"],
                   "match_types": ["exact", "phrase"] } }
  ],
  "expected_impact": { "leads": [140, 240], "cpl_brl": [8, 14], "confidence": 0.66 },
  "risk_notes": ["volume pequeno fora da temporada", "depende de oferta ativa em Cumuruxatiba"],
  "requires_approval": true,
  "dry_run_passed": true
}
```

### 5.2 Loop de decisão
```
OBSERVAR (métricas, liquidez, custo)
   → ORIENTAR (comparar com metas e histórico)
   → DECIDIR (propor mudança dentro de guardrails)
   → AGIR (executar após aprovação)
   → APRENDER (registrar resultado e calibrar)
```

---

## 6. Máquina de estados

### 6.1 Estado de campanha
```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Proposed: agente gera proposta
  Proposed --> Approved: aprovacao humana
  Proposed --> Rejected: rejeicao
  Rejected --> Draft: ajustar
  Approved --> Scheduled: agendar
  Approved --> Live: publicar agora
  Scheduled --> Live: na hora
  Live --> Paused: pausar
  Paused --> Live: retomar
  Live --> Ended: fim do periodo
  Draft --> Failed
  Scheduled --> Failed
  Live --> Failed
  Failed --> Draft: retry manual
```

### 6.2 Estado de proposta/aprovação
```
PENDING → (APPROVED | REJECTED | EXPIRED)
PENDING → AUTO_APPROVED   (quando dentro da politica de autoaprovacao)
APPROVED → EXECUTING → EXECUTED | EXECUTION_FAILED
```

Política de aprovação (exemplo inicial):
| Ação | Limite | Aprovação |
|---|---|---|
| Criar campanha | qualquer valor | Humana |
| Aumentar verba diária | ≤ +15% e ≤ R$100/dia | Automática |
| Aumentar verba diária | acima disso | Humana |
| Pausar anúncio com CPA > 2× meta | — | Automática (fail-safe) |
| Alterar público/geo | sempre | Humana |
| Alterar criativo | sempre | Humana |

---

## 7. Modelo de dados

```mermaid
erDiagram
  TENANT ||--o{ USER : has
  TENANT ||--o{ CONNECTION : authorizes
  TENANT ||--o{ BRAND : owns
  BRAND ||--o{ PRODUCT : promotes
  BRAND ||--o{ STRATEGY : plans
  STRATEGY ||--o{ CAMPAIGN : contains
  CAMPAIGN ||--o{ AD_SET : contains
  AD_SET ||--o{ AD : contains
  AD }o--|| CREATIVE : uses
  AD_SET }o--o{ AUDIENCE : targets
  CAMPAIGN ||--o{ PROPOSAL : requires
  PROPOSAL ||--o{ APPROVAL : gated_by
  CAMPAIGN ||--o{ METRIC_SNAPSHOT : produces
  CAMPAIGN ||--o{ RUN : executed_by
  RUN ||--o{ ARTIFACT : generates
  TENANT ||--o{ GUARDRAIL : defines
  RUN ||--o{ AUDIT_LOG : records
```

### 7.1 Entidades principais
| Entidade | Campos-chave |
|---|---|
| `Tenant` | id, nome, plano, status |
| `User` | id, tenant, papel (admin/editor/viewer), e-mail |
| `Connection` | tenant, canal, tokens **criptografados**, scopes, status, expiração |
| `Brand` | nome, voz, personas, provas, ofertas, restrições |
| `Product` | app, plataformas, preço, proposta de valor |
| `Strategy` | objetivo, orçamento, mix, geo, métricas de sucesso, versão |
| `Campaign` / `AdSet` / `Ad` | espelho local + `external_id`, estado, orçamento |
| `Audience` | tipo (custom/lookalike/interesse), definição, origem |
| `Creative` | formato, copy, assets (S3), status de compliance |
| `Proposal` | diff estruturado, impacto esperado, risco, status |
| `Approval` | aprovador, decisão, comentário, timestamp |
| `Guardrail` | tipo, escopo, limite, ação |
| `MetricSnapshot` | canal, entidade, data, gasto, impressões, cliques, leads, CPL, ROAS |
| `LiquiditySignal` | cidade, oferta, demanda, match_rate, tempo de match |
| `Run` | tipo, input, estado, custo LLM, duração |
| `Artifact` | saída de um agente (JSON/asset), versão, prompt |
| `AuditLog` | ator, ação, antes/depois, run_id, timestamp |

> **Brand Brain** = `Brand` + `Product` + histórico de `Artifact`/métricas, indexado em pgvector para RAG.

---

## 8. Integrações com plataformas

| Canal | Auth | Objetos principais | Observações críticas |
|---|---|---|---|
| **Meta Marketing API** | OAuth (Facebook Login for Business) / System User token | Campaigns, Ad Sets, Ads, Ad Images/Videos, Custom/Lookalike Audiences, Insights | Exige app review + verificação de negócio; rate limits por conta/app; categorias especiais de anúncio; revisão de criativo antes de veicular |
| **TikTok Business API** | OAuth por anunciante (Business Center) | Campaigns, Ad Groups, Ads, Creative, Reporting | Autorização por advertiser_id; limites de taxa; validação de criativo por formato |
| **Google Ads API** | OAuth + `login-customer-id` (MCC). Developer token foi descontinuado em 09/09/2026 | Campaign, AdGroup, AdGroupAd, AssetGroup (PMax), KeywordPlanIdea, Conversion upload | Acesso é por projeto Google Cloud (Test → Explorer → Basic → Standard); GAQL para leitura; Performance Max exige asset groups |

### 8.1 Contrato interno de execução
Toda escrita passa por um **adaptador de canal** com a mesma interface:
```ts
interface ChannelAdapter {
  validate(plan): ValidationResult        // regras locais + constraints da plataforma
  dryRun(plan): DryRunResult              // simulação sem efeito
  apply(plan, idempotencyKey): ApplyResult
  readMetrics(query): MetricRow[]
  pause(entityId): void
}
```
Isso permite adicionar canais sem reescrever o motor e testar com um **adapter fake**.

### 8.2 Segurança de execução
- **Idempotency key** por operação (run_id + hash do payload) para evitar campanha duplicada.
- **Outbox pattern**: grava a intenção no banco antes de chamar a API; reconcilia depois.
- **Reconciliação**: job que compara estado local × plataforma e corrige divergências.
- **Rate limiting** por conta e canal, com fila e backoff.
- **Kill switch** global / por tenant / por campanha.

---

## 9. Medição e atribuição

### 9.1 Funil e métricas
```
Impressão → Clique → Contato (WhatsApp) → Match → Reserva → Serviço concluído → Recorrência
```
| Métrica | Uso |
|---|---|
| CPL / CAC | Eficiência de aquisição |
| Contato qualificado | Qualidade do lead (não só volume) |
| Match rate por praia/bairro | Saúde de liquidez |
| ROAS / payback | Retorno e sustentabilidade |
| LTV/CAC | Regra de escala |
| Incrementalidade | Efeito real vs. correlação |

### 9.2 Atribuição
- **Google Ads + GA4** para cliques, conversões e receita atribuída no site.
- **Evento de WhatsApp** (clique no botão) como conversão primária da fase 1.
- **UTMs padronizados** por canal/campanha/criativo.
- **Geo-experimentos** e *holdout* para estimar incrementalidade em mercados de marketplace.
- Para o app (fase futura): deep links + MMP; hoje a operação é web.

> O otimizador deve priorizar **contatos que viram match**, não leads brutos — senão o
> sistema otimiza vaidade e destrói a liquidez.

---

## 10. LLM Ops

### 10.1 Roteamento de modelos
| Tarefa | Classe de modelo |
|---|---|
| Estratégia, análise, planejamento | Modelo de raciocínio forte (alto custo) |
| Copy em volume, variações | Modelo médio/rápido |
| Classificação, extração, checagens | Modelo pequeno/barato |
| Geração de imagem/vídeo | Modelos especializados |

### 10.2 Boas práticas
- **Structured outputs** obrigatórios (JSON Schema / Pydantic).
- **RAG** sobre Brand Brain para consistência de voz e fatos.
- **Prompt versionado** e vinculado a cada `Artifact` (reprodutibilidade).
- **Evals**: conjunto dourado (briefings → estratégias esperadas), LLM-as-judge + revisão humana,
  regressão antes de trocar prompt/modelo.
- **Custo**: cache de contexto, orçamento por run, alerta de anomalia de tokens.
- **Feedback**: aprovações/rejeições humanas viram sinal de treino/ajuste de prompt.
- **Guardrails de conteúdo**: checagem de claims, políticas e tom antes da proposta.

---

## 11. Segurança, privacidade e compliance

| Tema | Medida |
|---|---|
| Tokens de anúncio | Criptografia em repouso (KMS/envelope), nunca em logs |
| PII | Minimização, mascaramento em traces, retenção definida |
| LGPD | Base legal por finalidade, consentimento para públicos de 1ª parte, DSAR |
| RBAC | Admin/editor/viewer; aprovação restrita a papéis autorizados |
| Auditoria | Log imutável de toda ação e aprovação |
| Políticas de anúncio | Pré-checagem + categorias especiais + revisão de criativo |
| Segredos | Vault/Secrets Manager; rotação de tokens |
| Isolamento | Dados e credenciais isolados por tenant |

---

## 12. Stack recomendada

| Camada | Escolha | Motivo |
|---|---|---|
| Frontend | **Next.js + TypeScript** | Dashboard, revisão de propostas, diff |
| Backend/API | **Python + FastAPI** | Ecossistema de IA, Pydantic, rápido |
| Orquestração | **Temporal** | Workflows duráveis, aprovações, retries |
| Agentes | **LangGraph** | Grafo explícito, estado, ferramentas |
| LLM | Router multi-provedor | Custo/qualidade por tarefa |
| Banco | **Postgres + pgvector** | Transacional + RAG no mesmo lugar |
| Fila/cache | **Redis** | Rate limit, cache, jobs curtos |
| Assets | **S3** | Criativos, relatórios |
| Analytics | **BigQuery/ClickHouse** (fase 2) | Volume de métricas |
| Observabilidade | **OpenTelemetry + Sentry + Grafana** | Métricas, traces, erros |
| LLM observability | **Langfuse** (ou similar) | Traces de prompt, custo, evals |
| Auth | Clerk/Auth.js + RBAC | Login e papéis |
| Deploy | Docker + Kubernetes/ECS | Escala e isolamento |

> Alternativa mais enxuta para começar: FastAPI + LangGraph + Postgres + Redis + Celery (trocar
> Temporal por Celery/Arq no MVP). Migrar para Temporal quando os workflows com aprovação
> começarem a ficar complexos.

---

## 13. Roadmap por fases

| Fase | Entrega | Resultado |
|---|---|---|
| **0 — Fundação** | Conexões OAuth, modelo de dados, Brand Brain, dashboard de leitura | Base pronta, dados fluindo |
| **1 — Estratégia** | Agentes de pesquisa + estratégia + relatório (sem escrita em plataforma) | IA entrega plano e copy |
| **2 — Execução Google + orgânico** | Proposta → aprovação → execução Google Search em dry-run → live; calendário orgânico com pacote manual e medição | Primeiro canal pago e orgânico operando com humano no loop |
| **3 — Mídia paga multi-canal** | Meta Ads + TikTok Ads; otimizador diário | Mix de canais e otimização contínua |
| **4 — Otimização avançada** | Experimentos, incrementalidade, realocação automática com guardrails | Eficiência e escala |
| **5 — Autonomia controlada** | Autoaprovação em faixas, mais canais, playbooks por cidade | Operação quase autônoma |

---

## 14. Métricas de sucesso do próprio sistema

| Dimensão | Métrica-alvo (exemplo) |
|---|---|
| Qualidade da proposta | ≥ 70% das propostas aprovadas sem edição |
| Eficiência | CPA ≤ meta em ≥ 80% das campanhas ativas |
| Velocidade | Briefing → campanha no ar em < 1 dia |
| Confiança | 0 incidentes de gasto fora de guardrail |
| Impacto | Melhoria de CAC/ativação vs. baseline manual |
| Engajamento | Uso semanal do dashboard pelo time |

---

## 15. Riscos e mitigação

| Risco | Impacto | Mitigação |
|---|---|---|
| APIs negadas/limitadas (app review, acesso do projeto Google Cloud) | Bloqueia execução | Iniciar processos de aprovação cedo; adapter fake e dry-run para desenvolver |
| Criativo reprovado por política | Perda de tempo/verba | Pré-checagem e múltiplas variantes |
| Otimização em métrica errada | Destrói liquidez | Otimizar contato que vira match, não lead bruto |
| Gasto descontrolado | Prejuízo | Guardrails, anomaly detection, kill switch |
| Alucinação de estratégia | Decisões ruins | RAG + evals + aprovação humana + histórico |
| Dependência de um canal | Fragilidade | Fase 1 no Google; Meta e TikTok entram na fase 2 |
| Atribuição imprecisa (iOS) | Métricas distorcidas | MMP + modelagem + geo-experimentos |
| Vazamento de tokens/PII | Jurídico/reputacional | Criptografia, mínimo privilégio, auditoria |

---

## 16. Decisões de arquitetura (ADRs)

- **ADR-001 — Proposta como artefato.** Toda ação da IA gera um objeto versionado com diff e impacto.
- **ADR-002 — Dry-run obrigatório.** Nenhuma escrita em produção sem validação prévia.
- **ADR-003 — Orquestração durável.** Temporal para workflows; LangGraph para raciocínio.
- **ADR-004 — Structured outputs.** Pydantic/JSON Schema em todas as saídas de agente.
- **ADR-005 — Brand Brain em pgvector.** RAG simples e co-localizado com o transacional.
- **ADR-006 — Liquidez como sinal de mídia.** Geo-alocação guiada por dados do produto.
- **ADR-007 — Autoaprovação só em faixas pequenas.** Fail-safe: pausar antes de escalar.
- **ADR-008 — Adapter por canal.** Interface única, implementações isoladas e testáveis.

---

## 17. Próximos passos sugeridos

1. **Validar escopo** das fases 1–2 (objetivo principal: contato qualificado, cadastro de prestador ou reserva?).
2. **Iniciar aprovações de API** — no Google Ads, o caminho crítico da fase 1 é habilitar a API e obter acesso **Explorer** no projeto Google Cloud (o developer token não é mais emitido, embora a v26 ainda exija um header placeholder). A publicação automática de conteúdo (App Review da Meta e auditoria do TikTok Content Posting) fica para a fase 2; até lá o orgânico roda em modo manual.
3. **Definir Brand Brain v0** (voz, personas, provas, ofertas) e o conjunto dourado de evals, com foco no turismo de Prado.
4. **Modelar liquidez por praia/bairro** a partir da base do Kapon (oferta, demanda, match rate).
5. **Especificar o dashboard de propostas** (diff, impacto esperado, aprovar/rejeitar).
6. Só então partir para implementação do MVP (Fase 0–2), começando por Google Search.
