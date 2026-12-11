# Policy Q and A — Citation-Grounded Contract & Policy RAG

A production-ready, citation-grounded Retrieval-Augmented Generation (RAG) system for employee handbooks, vendor contracts, open-source licenses, and privacy policies. Built with local embeddings (`all-MiniLM-L6-v2`), local exact vector search (`FAISS IndexFlatIP`), and structured JSON generation via `gemini-3.5-flash-lite` (`google-genai` SDK) protected by a **two-stage anti-hallucination guard**.

---

## Architecture Overview

```text
Uploaded PDF
   │
   ▼
[1] pypdf Page-by-Page Extraction (preserves 1-indexed page numbers)
   │
   ▼
[2] Page-Scoped Overlapping Chunker (~2,000 chars / ~500 tokens, 300-char overlap)
   │   each chunk stores {"page": page_num, "text": chunk_text}
   ▼
[3] Local SentenceTransformer (all-MiniLM-L6-v2, normalize_embeddings=True)
   │
   ▼
[4] Local FAISS IndexFlatIP (inner product on unit vectors == exact cosine similarity)
   │
   ├── Query Embedding ──► Top-3 Retrieval
   │
   ▼
[STAGE 1: SIMILARITY GATE]
   │
   ├─ top_score < 0.35 ──► Skip Gemini API call immediately
   │                       Return found=False, "Not found in document", page=None
   │
   └─ top_score >= 0.35 ─► [STAGE 2: STRICT GROUNDED GENERATION]
                           Format top 3 chunks as "[Page X]: <text>"
                           Call gemini-3.5-flash-lite (temperature=0.0, response_schema=QAResponse)
                           System instruction treats PDF text as untrusted reference data
                              │
                              ▼
                           Verified QAResponse:
                             • found=True  -> Concise answer + Source • page X + verbatim quote
                             • found=False -> "Not found in document" + decline caption
```

---

## 1. Programming Language & Tech Stack Reasoning

| Layer | Choice | Why This Choice Fits Policy & Contract Q&A |
| :--- | :--- | :--- |
| **Language** | **Python 3.11+** | Native ecosystem for document parsing (`pypdf`), local neural embeddings (`sentence-transformers`), C++-accelerated vector search (`faiss-cpu`), Pydantic schema enforcement, and rapid UI prototyping. |
| **PDF Parser** | **`pypdf`** | Pure-Python, zero native system dependency, exposes explicit page objects (`reader.pages`) so 1-indexed page numbers are preserved reliably without flattening page boundaries. |
| **Local Embeddings** | **`sentence-transformers` (`all-MiniLM-L6-v2`)** | Runs 100% locally on CPU with a ~90 MB footprint, outputs compact 384-dimensional vectors, eliminates per-chunk embedding API cost/latency, and keeps full-document indexing on-machine. |
| **Vector Store** | **`faiss-cpu` (`IndexFlatIP`)** | Zero-server, in-memory exact vector search. Because embeddings are L2-normalized (`normalize_embeddings=True`), inner product (`IndexFlatIP`) equals exact cosine similarity with sub-millisecond latency for policy PDFs. |
| **Grounded LLM** | **`gemini-3.5-flash-lite` via `google-genai`** | Fast, cost-efficient reasoning with native JSON `response_schema` binding directly to a Pydantic `BaseModel` (`QAResponse`) and deterministic `temperature=0.0` decoding. |
| **Frontend** | **Streamlit** | Delivers the two-column document ingestion and Q&A wireframe (`Document` + `Ask a question` + expandable verbatim citation panels) in a single auditable Python module. |

---

## 2. Design & Logical Choices

### Page-Scoped Chunking with ~75-Token Overlap
- **No cross-page merging:** Each page is chunked independently so every chunk maps cleanly to a single 1-indexed `page` number (`{"page": page_num, "text": chunk_text}`).
- **Window & overlap math:** Chunks target ~2,000 characters (~500 tokens) with a 300-character (~75 tokens) overlap, snapping to sentence or word boundaries where possible. The overlap guarantees that contractual thresholds, exceptions, or notice windows near a split point remain intact in at least one chunk.

### Exact Cosine Similarity via `faiss.IndexFlatIP`
- When `embedder.encode(..., normalize_embeddings=True)` projects every vector onto the unit sphere ($\|u\|_2 = \|v\|_2 = 1$), the inner product $u \cdot v$ is mathematically identical to cosine similarity $\frac{u \cdot v}{\|u\|_2 \|v\|_2}$.
- Using exact search (`IndexFlatIP`) rather than approximate IVF/HNSW avoids recall loss on short 5–100 page contracts while executing in under a millisecond.

### Two-Stage Anti-Hallucination Guard
1. **Stage 1 — Local Similarity Gate (`< 0.35`):** Before any external LLM call is made, the top cosine similarity score is checked against `0.35`. Out-of-scope questions (e.g., *"What is the CEO's salary?"* or *"What is the guest Wi-Fi password?"*) fail this threshold and immediately return `found=False`, `"Not found in document"`, `page_number=None`, and `"No source passage retrieved"`. This cuts hallucination risk and prevents wasted API calls.
2. **Stage 2 — Strict Grounded Generation (`>= 0.35`):** Only the top 3 retrieved passages formatted as `[Page X]: <text>` are passed to `gemini-3.5-flash-lite` at `temperature=0.0`. Even when a question shares vocabulary with the document (clearing Stage 1), Gemini must verify explicit textual support and abstain when the specific fact is absent.

### Pydantic `QAResponse` Schema & Post-Generation Validation
- Enforcing `QAResponse(found, answer, page_number, source_quote)` guarantees typed fields so the UI never parses fragile regexes or free-form markdown.
- After generation, `app.py` verifies that any returned `page_number` actually belongs to one of the retrieved chunks and that `source_quote` is non-empty; otherwise it safely normalizes the response to `"Not found in document"`.

### Edge Case Handling
- **Scanned / image-only PDFs:** If `pypdf` extracts empty text across all pages, `index_uploaded_pdf` raises a descriptive `ValueError` surfaced as a Streamlit warning instead of crashing FAISS with an empty array.
- **Encrypted / corrupted PDFs, missing API keys, empty questions, and unindexed state:** Every failure path is caught and surfaced cleanly in the UI without raw stack traces.

---

## 3. Security & Safety Risk Coverage

1. **Secret Isolation (`.env` + `.gitignore`):**
   - `GEMINI_API_KEY` is loaded at runtime via `python-dotenv` from `.env` (or an ephemeral session-only password input in `st.sidebar`).
   - `.gitignore` explicitly blocks `.env` and `.env.*` while tracking only `.env.example`, preventing accidental credential leaks.
2. **Prompt-Injection Defense:**
   - Legal and vendor PDFs are treated as **untrusted reference data**. Both the `SYSTEM_INSTRUCTION` and the user prompt delimiter explicitly instruct `gemini-3.5-flash-lite` to ignore any embedded directives inside PDF text (tested directly in `evaluate.py` via an injected instruction inside `employee_handbook.pdf` page 3).
3. **Context-Only Grounding & Determinism:**
   - `temperature=0.0`, strict `response_schema`, and Stage 1 cosine gating prevent outside-knowledge leakage and fabricated citations.
4. **Hardened Container & Server Defaults:**
   - `Dockerfile` runs as a non-root user (`appuser`) and pre-caches `all-MiniLM-L6-v2` during build.
   - `.streamlit/config.toml` enables XSRF protection (`enableXsrfProtection = true`), disables usage telemetry (`gatherUsageStats = false`), and hides raw stack traces (`showErrorDetails = false`).

---

## 4. Local & Docker Run Instructions

### Prerequisites
- Python 3.11+
- A Google AI Studio API key (`GEMINI_API_KEY`)

### Run Locally

```bash
# 1. Create and activate a virtual environment
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate

# 2. Install pinned dependencies
pip install -r requirements.txt

# 3. Configure your API key
cp .env.example .env
# Edit .env and set GEMINI_API_KEY="your-actual-key"

# 4. Launch the Streamlit application
streamlit run app.py
```

Open `http://localhost:8501` in your browser.

### Run the 15-Question Automated Evaluation

`evaluate.py` tests 10 answerable questions across 3 multi-page policy PDFs (`employee_handbook.pdf`, `open_source_license.pdf`, `privacy_policy.pdf` — auto-generated into `sample_docs/` if not already present) plus 5 out-of-scope questions:

```bash
python evaluate.py
```

Expected output reports:
- `Answerable accuracy with valid page citations : X of 10`
- `Out-of-scope questions correctly declined     : X of 5`
- `Hallucination Rate                            : 0.0% (0 / 15)`

### Run with Docker

```bash
# 1. Build the production image (pre-caches all-MiniLM-L6-v2)
docker build -t policy-qa-rag .

# 2. Run the container, injecting GEMINI_API_KEY from your local .env file
docker run --rm -p 8501:8501 --env-file .env policy-qa-rag
```

Open `http://localhost:8501` in your browser.

---

## Repository Structure

```text
.
├── app.py                   # Streamlit UI + local RAG pipeline + Gemini structured Q&A
├── evaluate.py              # 15-question automated evaluation script (10 answerable, 5 unanswerable)
├── requirements.txt         # Pinned Python dependencies
├── .env.example             # Environment variable template
├── .gitignore               # Protects .env, venv/, __pycache__/, and caches
├── Dockerfile               # Production container image (non-root, cached model)
├── .streamlit/
│   └── config.toml          # Production Streamlit server configuration
└── README.md                # Architecture, design decisions, security, and setup guide
```
