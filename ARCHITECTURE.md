# Prototype Design and Architecture Overview

## 1. Application Overview

This prototype is an application for reflecting on casual interviews. It specifically leverages Large Language Models (LLMs) for automated feedback classification and provides a "brainstorming" feature to help users deepen their thoughts.

## 2. Key Components and Roles

The application consists of the following main components:

### 2.1. Frontend

- **Role:** Provides the user interface, accepts user input (interviews, conversation, feedback fields), and communicates with the Backend API.
- **Technology Stack:** Next.js (React), TypeScript, Material-UI (MUI)

### 2.2. Backend

- **Role:** Receives requests from the frontend, handles database operations, and relays requests to the LLM Service. It contains the core business logic.
- **Technology Stack:** Node.js (tRPC/Express.js), PostgreSQL (Database)

### 2.3. LLM Service (Python/FastAPI)

- **Technology:** Python, FastAPI
- **Role:** Provides an API for LLM-related functionalities, such as chat and feedback classification. It acts as an intermediary between the `backend` and the actual LLM server.
- **Communication:** Communicates with `llama-server` for LLM inference. Sends OpenTelemetry traces and logs to `otel-collector`.

### 2.4. Llama Server (Python/llama.cpp)

- **Technology:** llama.cpp server (local LLM inference)
- **Role:** Hosts and serves the large language model (LLM) for inference requests.
- **Communication:** Exposes a REST API for the `llm-service`.

### 2.5. Database (PostgreSQL)

- **Technology:** PostgreSQL
- **Role:** Stores interviews (`Interview`) and their conversations (`Message`).
- **Communication:** Accessed by the `backend` service.

### 2.6. Observability (OpenTelemetry Collector, Phoenix)

- **Technology:** OpenTelemetry Collector, Phoenix (optional: Compose profile `observability`, off by default)
- **Role:** Collects and processes telemetry data (traces, metrics, logs) from various services. Phoenix provides a UI for visualizing and analyzing LLM-specific traces and logs.
- **Communication:**
  - `llm-service` (and potentially other services in the future) sends OTLP (OpenTelemetry Protocol) data to `otel-collector`.
  - `otel-collector` processes and exports data to `phoenix`.

## 3. Data Flow Example

- **Frontend ↔ Backend:** Communication via tRPC over HTTP.
- **Backend ↔ Database:** The Backend accesses the database via an ORM (Prisma).
- **Backend ↔ LLM Service:** The Backend calls the LLM Service API endpoints via HTTP requests.
- **LLM Service ↔ Llama Server:** The LLM Service calls the Llama Server API endpoints via HTTP requests (`httpx`) to perform LLM inference.
- **LLM Service ↔ OpenTelemetry Collector:** The LLM Service is instrumented with OpenTelemetry SDK and sends trace data in OTLP (OpenTelemetry Protocol) format to the OpenTelemetry Collector.
- **OpenTelemetry Collector ↔ Phoenix:** The OpenTelemetry Collector processes the received trace data and exports it to Phoenix's OTLP endpoint in a format understandable by Phoenix.

## 4. LLM Feature Details

The LLM Service provides the following two main functionalities:

### 4.1. Automated Feedback Classification

- **Purpose:** Automatically classifies user-entered feedback text into predefined categories (e.g., impressions, strengths, concerns, motivation, next steps, others) and returns it in a structured JSON format.
- **API Endpoint:** `POST /classify-feedback`
- **LLM Model:** `Qwen3.5-4B-Q4_K_M.gguf` (GGUF format), served by llama.cpp. `call_llm` uses the chat completions API with thinking disabled.
- **Internal Process:** Calls the LLM server via the `call_llm` function in `services/llm_service.py` and uses prompts loaded from `prompts/classify_feedback.py`.

### 4.2. Brainstorming Feature (Chat)

An interactive assistant feature to help users deepen their thoughts.

#### 4.2.1. Brainstorming Mode (Short Conversation)

- **Purpose:** Responds to short user statements with probing questions to encourage deeper thinking. It supports quick, interactive conversations to help users organize their thoughts.
- **API Endpoint:** `POST /chat`
- **Internal Process:** Calls the LLM server via the `call_llm` function in `services/llm_service.py` and uses system prompts loaded from `prompts/chat.py`.

#### 4.2.2. Analysis Mode (Conversation from Long Text Analysis)

- **Purpose:** The LLM restructures long text and asks questions about it.
- **Internal Process:** The backend's `sendMessage` procedure (mode `analyze`) calls two LLM Service endpoints in order and combines the replies:
  1.  `POST /chat/rephrase`: one model call in `routers/rephrase_router.py`.
  2.  `POST /chat/deep_dive_questions`: questions about the rephrased text.

### 4.3. Conversation storage

The backend saves the user's message before calling the LLM and the reply after it. Only the newest 3000 characters of a conversation are sent to the model; everything is kept in the database. Classification uses what the user said and fills only empty fields.

### 4.4. Protection of interview text

- The backend encrypts the company name, notes, feedback fields and messages with AES-256-GCM before saving and decrypts them after reading (`crypto.ts`, used from `router.ts`). The date and the two choices stay plain. Everything else receives plain text, all on the same machine
- The key is read from the file named by `ENCRYPTION_KEY_FILE` (a Compose secret). The backend does not start without it, or when it cannot open the stored values (`check-key.ts`)
- Values written before encryption are still read as plain text until `encrypt-existing.ts` has converted them
- The LLM Service logs step timings and error types, not text. OpenTelemetry traces do contain the text; monitoring is off by default

## 5. Development Environment Overview

- **Docker Compose:** Manages the containerization and orchestration of Backend, Llama Server, LLM Service, OpenTelemetry Collector, Phoenix, and Database.
- **Local Development:** The Frontend is run directly in the local environment.
