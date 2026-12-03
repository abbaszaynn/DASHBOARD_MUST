# Sentinel GB — Hate Speech Monitoring & Case Management

A full-stack, human-in-the-loop system that monitors public social media for hate speech in **Urdu, Roman Urdu and English**, and carries every flagged item through a lawful, auditable process — from detection to human review, senior-officer sanction, and referral to the department that acts.

Built for the context of the Home & Prison Department, Gilgit-Baltistan (Pakistan).

> **Advisory by design.** The model never takes action on its own. Every flagged item becomes a case that a named human must review, and the database itself refuses a case that skips review.

---

## What it does

- **Collects** posts and comments from public Facebook pages using [Apify](https://apify.com) scrapers, in the background, with a hard spending cap on every run.
- **Classifies** each item with a fine-tuned **XLM-RoBERTa** model (neutral / offensive / hate), behind a language gate that only accepts English, Urdu and Roman Urdu.
- **Enriches** flagged items through a **LangGraph** multi-agent pipeline: sarcasm check, coordinated-campaign detection, and legal-provision suggestions.
- **Routes** every flagged item into a review queue, prioritised by confidence.
- **Runs a case workflow** that mirrors the legal process:
  `Flagged → Reviewer confirms → Case report issued → Home Department sanction → Department referral → Closed`
- **Produces reports**: a printable case report for each case, a period report for any date range, both downloadable as A4 PDFs with correct Urdu Nastaliq text, plus CSV exports.

---

## Architecture

```mermaid
flowchart TB
    subgraph Browser
        UI["Next.js 15 dashboard<br/>React · TypeScript · Tailwind · shadcn/ui"]
    end
    subgraph Next["Next.js server"]
        P["Rewrite proxy<br/>/api/py/* → backend"]
    end
    subgraph API["FastAPI backend (MUST-Backend)"]
        R["REST API<br/>X-API-Key gate"]
        G["LangGraph pipeline"]
        W["Case workflow"]
        S["Scrape jobs<br/>(background)"]
    end
    DB[("SQLite")]
    AP["Apify cloud<br/>Facebook posts & comments scrapers"]

    UI -->|"same-origin fetch"| P --> R
    R --> G --> DB
    R --> W --> DB
    R --> S --> AP
    S --> G
```

- **Frontend and backend are separate.** The model needs PyTorch, so it runs in a Python (FastAPI) service; the dashboard is a Next.js app.
- **The browser only talks to its own origin.** Next.js rewrites `/api/py/*` to the backend, so there are no CORS issues, the backend's address stays private, and it can be moved by changing one environment variable. The proxy timeout is raised to 5 minutes for long scrapes and model warm-up.
- **One typed API client** (`src/lib/api.ts`) handles every request, the auth header and errors; pages never call `fetch` directly.

### The agent pipeline

```mermaid
flowchart LR
    C[classify] -->|neutral / invalid| E((END))
    C -->|confidence 0.4–0.7| SA[sarcasm]
    C -->|low tier| ES[escalation]
    C -->|medium / high tier| CL[clustering]
    SA --> CL
    SA --> ES
    SA --> E
    CL --> LM[legal mapping] --> ES --> E
```

| Agent | What it does |
|---|---|
| **classify** | Wraps the existing XLM-RoBERTa classifier, unchanged. Returns category, confidence and per-class scores. |
| **sarcasm** | Runs only for ambiguous confidence (0.4–0.7). A rule-based heuristic, clearly labelled as such — not a trained model. |
| **clustering** | Multilingual sentence embeddings (MiniLM); an item joins the nearest group at cosine similarity ≥ 0.80. A group of 3+ near-identical items is flagged as a possible coordinated campaign. |
| **legal mapping** | Suggests applicable provisions using Urdu-aware keyword matching (diacritics normalised, whole-word matching). Suggestions only — the reviewer selects. |
| **escalation** | Creates the case file and review-queue entry. Priority comes from the confidence tier (low < 0.5 ≤ medium < 0.85 ≤ high). |

### Legal mapping

Provisions covered: **PPC** s.153-A, 505(2), 295-A, 298, 298-A, 509 · **PECA 2016** s.11 (hate speech) and s.37 (content removal) · **ATA 1997** s.11-W · Constitution Articles 19 and 20 (rights weighed on every case).

Departments: GB Police, Counter Terrorism Department, NCCIA, and PTA — each case is referred only to the departments its selected provisions require.

---

## Safety and accountability

| Safeguard | How it is enforced |
|---|---|
| Human review on every case | `CHECK (requires_human_review = 1)` constraint in the database, not just application code |
| Separation of duties | The sanctioning officer cannot be the officer who reviewed the case |
| Named accountability | Every decision requires a named officer; anonymous actions are refused |
| Lawful authorisation | Sanction step reflects CrPC s.196 (Government complaint required for 153-A, 295-A, 505) |
| Tamper-evident evidence | Case reports are frozen and versioned, with a SHA-256 hash of the evidence |
| Full audit trail | Each event is written in the same database transaction as the change it records |
| Controlled cost | Every Apify run carries a hard `maxTotalChargeUsd` cap |
| Secrets | Kept in environment variables and sent in request headers, never in URLs or source |
| Input safety | Parameterised SQL throughout; language and content validation before inference |

---

## Tech stack

**Frontend:** Next.js 15 (App Router) · React 18 · TypeScript · Tailwind CSS · shadcn/ui (Radix) · Recharts · date-fns · html-to-image + jsPDF (PDF export)

**Backend** ([MUST-Backend](https://github.com/abbaszaynn/MUST-Backend)): Python · FastAPI · LangGraph · PyTorch · Hugging Face Transformers (XLM-RoBERTa) · sentence-transformers · scikit-learn (language detection) · SQLite · Docker

**Data collection:** Apify — `apify/facebook-posts-scraper` and `apify/facebook-comments-scraper`

---

## Repository layout

```
.
├── src/
│   ├── app/(dashboard)/      # Dashboard pages
│   │   ├── page.tsx          #   Command Center
│   │   ├── review-queue/     #   Reviewer: confirm or dismiss, select provisions
│   │   ├── sanctions/        #   Senior officer: approve, return or refuse
│   │   ├── referrals/        #   Departments: record FIR / action, or decline
│   │   ├── cases/[id]/       #   Full case report (print / PDF)
│   │   ├── reports/          #   Completed actions, period reports, exports
│   │   ├── apify-records/    #   Scrape runs, collected items, cost
│   │   ├── campaigns/        #   Coordinated-campaign clusters
│   │   ├── legal-framework/  #   Provisions, departments, the legal chain
│   │   └── ...
│   ├── components/           # UI components (cases/, reports/, ui/)
│   └── lib/
│       ├── api.ts            # Typed API client — every backend call
│       └── pdf-export.ts     # A4 PDF generation
├── MUST_backend/             # Backend (separate repository, see below)
├── docs/proposal/            # Proposal deck and documents
└── next.config.ts            # /api/py rewrite proxy
```

---

## Getting started

### Prerequisites
- Node.js 18+
- Python 3.11
- An Apify account and API token (only needed for live scraping)

### 1. Backend

```bash
git clone https://github.com/abbaszaynn/MUST-Backend.git MUST_backend
cd MUST_backend
python -m venv .venv
.venv/Scripts/activate        # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn fastapp1:app --host 127.0.0.1 --port 7860
```

The first start loads the classifier and embedding model and can take a minute.

### 2. Frontend

```bash
npm install
npm run dev
```

Open http://localhost:9002.

### Environment variables

**Backend** (`MUST_backend/.env`)

| Variable | Purpose |
|---|---|
| `SENTINEL_API_KEY` | Shared key required on sensitive endpoints. If unset (local development) the gate is open. |
| `APIFY_API_TOKEN` | Enables live scraping. Without it, ingestion falls back to sample data. |
| `APIFY_ACTOR_ID` | Posts scraper (default `apify/facebook-posts-scraper`) |
| `APIFY_COMMENTS_ACTOR_ID` | Comments scraper (default `apify/facebook-comments-scraper`) |
| `APIFY_START_URLS` | Comma-separated public Facebook page URLs |

**Frontend** (`.env.local`)

| Variable | Purpose |
|---|---|
| `BACKEND_API_URL` | Where the proxy forwards `/api/py/*` (default `http://127.0.0.1:7860`) |
| `NEXT_PUBLIC_SENTINEL_API_KEY` | Must match the backend's `SENTINEL_API_KEY` |

Never commit `.env` files or tokens.

---

## Main API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/analyze` | Classify a single text |
| `POST` | `/process` | Run one item through the full agent pipeline |
| `POST` | `/targets/{id}/scrape` | Start a background Apify scrape for a monitored page |
| `GET` | `/cases`, `/cases/{id}` | Case list and full case dossier |
| `POST` | `/cases/{id}/review` | Reviewer confirms (issues report) or dismisses |
| `POST` | `/cases/{id}/sanction` | Senior officer approves, returns or refuses |
| `GET` / `POST` | `/referrals`, `/referrals/{id}` | Department responses |
| `GET` | `/legal-reference` | Provisions and departments |

---

## Known limitations and roadmap

- **Authentication:** the shared API key is an access gate, not user authentication — it is visible in the browser bundle. Next: real sign-in (OIDC) with roles for reviewer, sanctioning officer and department.
- **Database:** SQLite suits a single-site pilot. Next: PostgreSQL with managed migrations.
- **Background jobs:** scrapes run on a background thread. Next: a job queue (e.g. Celery or RQ with Redis) so runs survive restarts.
- **Model validation:** the classifier has not yet been evaluated on a labelled Gilgit-Baltistan dataset; its output is advisory only.
- **Sarcasm:** currently a heuristic; to be replaced with a trained model.
- **Jurisdiction:** the applicability of PECA 2016 and ATA 1997 in Gilgit-Baltistan should be confirmed with the GB Law Department.

---

## Disclaimer

Sentinel GB is a decision-support tool. Classifications and legal suggestions are not evidence of an offence and are not legal advice; every decision is made and recorded by an authorised officer.
