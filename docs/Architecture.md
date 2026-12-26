# Design and implementation

## Requirements

Students need to compare architectures without renting servers or generating live traffic. A run must be repeatable, editable and inspectable. The application must reject invalid routes, preserve request counts, separate account data and guest storage and let the user export results. A diagram can contain up to 64 components and 256 directed links. The engine supports up to 5,000 requests per second for up to 60 seconds.

## Data flow

```mermaid
flowchart LR
 U[Student] --> E[Canvas and inspector]
 E --> C[Config]
 C <--> L[(Browser storage)]
 C --> V{Valid graph?}
 V -->|No| E
 V -->|Yes| S[Discrete event engine]
 S --> F[One frame per second]
 F --> P[Playback and charts]
 F --> G[Challenge checks]
 F --> R[Report and JSON export]
 R --> U
```

## Sequence of a run

```mermaid
sequenceDiagram
 actor User
 User->>App: Run simulation
 App->>Engine: Validate graph and parameter ranges
 alt Invalid design
 Engine-->>App: First problem found
 App-->>User: Show correction
 else Valid design
 App->>Engine: simulate(config)
 loop Each simulated second
 Engine->>Engine: Apply outages, route arrivals, advance completions
 Engine->>Engine: Account for queues, service and losses
 end
 Engine-->>App: Frames and cumulative counters
 App-->>User: Replay, compare, inspect or export
 end
```

## Data relationships

```mermaid
erDiagram
 WORKSPACE ||--o{ DESIGN : stores
 DESIGN ||--o{ BLOCK : contains
 DESIGN ||--o{ EDGE : contains
 BLOCK ||--o{ EDGE : origin
 BLOCK ||--o{ EDGE : destination
 DESIGN ||--o{ RUN : produces
 RUN ||--|{ FRAME : records
```

A workspace collection has a current name and a map of designs. A design contains nodes, edges and traffic settings. A node has a unique ID, type, name, capacity and position, plus optional outage, queue buffer or routing policy. Each edge is a pair of IDs. The exported run contains a design under c and per-second measurements under frames. Guest designs keep the rushlab.v2 key for compatibility. Named profiles use separate rushlab.v3 keys. Profile-specific local storage holds the 12 latest manual run configurations with summary counts, 10 interview results and per-project price overrides. A restored run is simulated again. Undo and redo are temporary. These local keys apply only to guest use. A shared link carries one validated configuration in its URL fragment. The app asks the recipient to save a fresh workspace.

## Account boundaries

The guest app stores workspaces in browser storage. The Node account API runs on the same origin as the app in local and full-server deployments. The account table stores a unique email, username, random salt and PBKDF2 password hash; it does not store the readable password. A successful login creates a random session token. The browser receives it in a Secure, HTTP-only, SameSite=Strict cookie, while the database stores only a SHA-256 digest of the token. The account ID owns the workspace row.

Workspace updates require same-origin JSON requests, the workspace header and the last synced revision. The server checks the revision in the update query. A stale tab receives a conflict instead of replacing newer changes. The client groups rapid edits into one save. Each workspace request is limited to 1 MB.

The Pages build is static and guest-only. The Node server serves the production build and account API together. Live account storage requires persistent server storage; local SQLite files are ignored by Git.
## Source map

| File | Responsibility |
| --- | --- |
| src/main.tsx | Coordinates editing, playback, history and dialogs |
| src/Canvas.tsx and art.tsx | SVG diagram, input handling and component drawings |
| src/Settings.tsx | Traffic, capacity, routing and outage settings |
| src/engine.ts | Validation, routing, FIFO queues and event scheduling |
| src/model.ts | Predefined workloads and diagnosis |
| src/Results.tsx | Charts, run comparison and print tables |
| src/Projects.tsx | Local projects, import validation and export |
| src/Learn.tsx and labs.ts | Experiments, challenges and scoring |
| src/Shell.tsx | Home, section navigation, templates and local profiles |
| src/RushBot.tsx, guidance.ts and useLauncher.ts | Local help, diagram context, what-if comparisons and launcher movement |
| src/Access.tsx and storage.ts | Sign-in, guest entry, account sync and conflict feedback |
| server/worker.mjs and drizzle/ | Account storage, access checks and database schema |
| src/Planner.tsx and planning.ts | Generator, workload forecasts, sizing trials and cost estimates |
| src/Academy.tsx | Component explorer, quiz, timer, interview assessment |
| src/Share.tsx | Run history, link review, diagrams and exports |

## Computational cost

Every nonterminal request advances to a later tier, so the maximum path length is bounded. The next completion is found by scanning stations. With N arrivals, V stations and H service visits per arrival, event selection costs O(NHV). A FIFO buffer uses a moving head and occasional compaction. Percentile calculation scans a latency histogram with 0.1 ms buckets at each sample. The histogram has 600,001 counters at the maximum duration. A priority queue of completion events and a Web Worker could improve responsiveness for larger graphs.
