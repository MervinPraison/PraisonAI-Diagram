/**
 * Starter templates for PraisonAI Diagram Live:
 * - Primary: YAML_TEMPLATES (native PraisonAI Diagram YAML — rich descriptions, code snippets, links, 24 layouts)
 * - Compatibility tab: MERMAID_TEMPLATES (all 24 official Mermaid diagram types)
 */

export const YAML_TEMPLATES = [
  {
    id: 'yaml-flow-agent',
    mode: 'yaml',
    category: 'Editorial Layouts (YAML)',
    title: 'Interactive Pipeline (Flow)',
    format: 'YAML · flow',
    code: `type: flow
eyebrow: PraisonAI Diagram · Native YAML
label: "Build interactive, animated architecture walkthroughs from clean YAML with descriptions, copyable commands, and links."
numbered: true
steps:
  - title: Author YAML
    note: "Clean, readable spec"
    description: "Write concise YAML with rich node metadata, descriptions, copyable CLI snippets, and clickable links."
    code: "pip install aidiagram"
  - title: Compile Layout
    note: "24 built-in engines"
    description: "Zero-dependency layout compiler computes clean spacing, curved arrows, and dark/light themes."
    code: "aidiagram convert architecture.yaml"
  - title: Interactive Stage
    note: "Play, step, inspect, zoom"
    description: "Readers step through with Play/Pause or arrow keys, click any node to inspect details, and pan or zoom."
    highlight: true
  - title: Share & Export
    note: "Links, SVG, 2x PNG, HTML"
    description: "Share stateless compressed links or export self-contained animated SVG, 2x PNG, and offline HTML."
    code: "aidiagram html architecture.yaml --out diagram.html"
back: { from: 4, to: 2, label: "iterate" }`,
  },
  {
    id: 'yaml-loop',
    mode: 'yaml',
    category: 'Editorial Layouts (YAML)',
    title: 'Autonomous Agent Loop',
    format: 'YAML · loop',
    code: `type: loop
eyebrow: Agent Execution Cycle
label: "Plan, invoke vetted tools, observe structured outputs, and reflect before replying."
nodes:
  - title: Plan
    note: "Decompose goal"
    description: "Break the request into verifiable sub-steps and choose the minimal toolset."
    highlight: true
  - title: Act
    note: "Call tools"
    description: "Execute sandboxed tool calls with schema validation and timeouts."
    code: "praisonai run --tools web_search"
  - title: Observe
    note: "Inspect output"
    description: "Capture structured tool responses and token usage."
  - title: Reflect
    note: "Verify & guard"
    description: "Run guardrails and decide whether to refine or deliver the final answer."`,
  },
  {
    id: 'yaml-stack',
    mode: 'yaml',
    category: 'Editorial Layouts (YAML)',
    title: 'Concentric Architecture Stack',
    format: 'YAML · stack',
    code: `type: stack
eyebrow: Defense in Depth
label: "Four concentric layers wrap the agent runtime from prompt to audited harness."
outer_dashed: true
layers:
  - title: Harness
    detail: "tools= · guardrails= · audit="
    description: "Enforces execution policies, approvals, and structured telemetry."
  - title: Context
    detail: "memory= · knowledge= · budget="
    description: "Manages rolling history, RAG retrieval, and token budgets."
  - title: Orchestration
    detail: "AgentTeam · workflows · routing"
    description: "Coordinates sequential, parallel, and hierarchical multi-agent steps."
  - title: Prompt & Model
    detail: "instructions= · schema="
    description: "Core system instructions and structured output contracts."
    highlight: true`,
  },
  {
    id: 'yaml-fan',
    mode: 'yaml',
    category: 'Editorial Layouts (YAML)',
    title: 'Fan-Out Hub (Tools & Backends)',
    format: 'YAML · fan',
    code: `type: fan
eyebrow: Execution Backends
label: "One agent dispatches tool calls across isolated local and cloud sandboxes."
source:
  title: PraisonAI Agent
  note: "Unified tool router"
  highlight: true
targets:
  - title: Local Subprocess
    note: "Fast dev loop"
  - title: Docker Sandbox
    note: "Isolated container"
  - title: E2B / Modal
    note: "Cloud microVM"
  - title: MCP Servers
    note: "External tools"
  - title: Browser
    note: "Playwright UI"`,
  },
  {
    id: 'yaml-map',
    mode: 'yaml',
    category: 'Editorial Layouts (YAML)',
    title: '3-Column Ecosystem Map',
    format: 'YAML · map',
    code: `type: map
eyebrow: Platform Overview
label: "Connect data sources through the PraisonAI runtime to every delivery channel."
left_eyebrow: Inputs
center_eyebrow: Runtime
right_eyebrow: Delivery
left:
  - eyebrow: Context
    items:
      - title: Markdown Docs
      - title: Databases & RAG
  - eyebrow: Tools
    accent: true
    items:
      - title: MCP Servers
center:
  title: PraisonAI Core
  badge: v2
  panels:
    - title: Agent Engine
      note: "YAML + Python"
      bullets:
        - "Planning, memory & guardrails"
        - "Parallel & sequential workflows"
  chips:
    - "OpenAI"
    - "Anthropic"
    - "Gemini"
right:
  - eyebrow: Surfaces
    items:
      - title: CLI & SDK
      - title: PraisonAIUI Web
      - title: Slack / Bots`,
  },
  {
    id: 'yaml-timeline',
    mode: 'yaml',
    category: 'Editorial Layouts (YAML)',
    title: 'Run Lifecycle Timeline',
    format: 'YAML · timeline',
    code: `type: timeline
eyebrow: Request Lifecycle
label: "Ordered milestones from incoming prompt to verified output."
events:
  - title: 0 ms · Ingest
    note: "Validate prompt & session"
  - title: 45 ms · Context
    note: "Retrieve memory & RAG chunks"
  - title: 280 ms · Tools
    note: "Execute approved tool calls"
    highlight: true
  - title: 620 ms · Stream
    note: "Deliver grounded answer"`,
  },
  {
    id: 'yaml-graph',
    mode: 'yaml',
    category: 'Systems & Graphs (YAML)',
    title: 'Compound Subgraph Architecture',
    format: 'YAML · graph',
    code: `type: graph
eyebrow: Multi-Agent Workflow
direction: LR
label: "Input flows through a vertical AgentTeam subgraph and loops back on validation failure."
groups:
  - id: team
    title: AgentTeam
    direction: TB
nodes:
  - id: input
    title: User Request
    shape: pill
  - id: researcher
    title: Researcher
    note: "Gathers facts"
    group: team
  - id: writer
    title: Writer
    note: "Drafts response"
    group: team
    highlight: true
  - id: reviewer
    title: Reviewer
    note: "Checks citations"
    group: team
  - id: output
    title: Verified Output
    shape: pill
edges:
  - { from: input, to: team, label: "dispatch" }
  - { from: researcher, to: writer }
  - { from: writer, to: reviewer }
  - { from: team, to: output, label: "approved" }`,
  },
  {
    id: 'yaml-sequence',
    mode: 'yaml',
    category: 'Systems & Graphs (YAML)',
    title: 'API Protocol Sequence',
    format: 'YAML · sequence',
    code: `type: sequence
eyebrow: WebSocket Handshake
label: "Authenticated browser session establishes a streaming agent run."
numbered: true
actors:
  - { id: browser, title: Browser }
  - { id: gateway, title: API Gateway, highlight: true }
  - { id: agent, title: Agent Runtime }
messages:
  - { from: browser, to: gateway, label: "POST /api/ws-ticket" }
  - { from: gateway, to: browser, label: "200 single-use ticket", fallback: true }
  - { from: browser, to: gateway, label: "WS connect + ticket" }
  - { from: gateway, to: agent, label: "Start streaming run" }
  - { from: agent, to: browser, label: "Token & tool events", fallback: true }`,
  },
  {
    id: 'yaml-er',
    mode: 'yaml',
    category: 'Systems & Graphs (YAML)',
    title: 'Database Schema (ER)',
    format: 'YAML · er',
    code: `type: er
eyebrow: Order Schema
label: "Relational schema with primary/foreign keys and cardinality."
entities:
  - id: CUSTOMER
    title: CUSTOMER
    fields:
      - { name: id, type: uuid, key: PK }
      - { name: email, type: string, key: UK }
  - id: ORDER
    title: ORDER
    fields:
      - { name: id, type: uuid, key: PK }
      - { name: customer_id, type: uuid, key: FK }
      - { name: total_cents, type: int }
  - id: LINE_ITEM
    title: LINE_ITEM
    fields:
      - { name: id, type: uuid, key: PK }
      - { name: order_id, type: uuid, key: FK }
relations:
  - { from: CUSTOMER, to: ORDER, cardinality: "1:N", label: places }
  - { from: ORDER, to: LINE_ITEM, cardinality: "1:N", label: contains }`,
  },
  {
    id: 'yaml-pie',
    mode: 'yaml',
    category: 'Charts & Data (YAML)',
    title: 'Token Budget Pie Chart',
    format: 'YAML · pie',
    code: `type: pie
title: Token Budget (128K Context)
label: "Distribution of tokens across system, tools, memory, and history."
showData: true
slices:
  - { title: Chat History, value: 84000 }
  - { title: Tool Outputs, value: 20000 }
  - { title: Output Reserve, value: 16000 }
  - { title: Memory / RAG, value: 4000 }
  - { title: System & Schemas, value: 4000 }`,
  },
  {
    id: 'yaml-xychart',
    mode: 'yaml',
    category: 'Charts & Data (YAML)',
    title: 'Bar & Line Metrics Chart',
    format: 'YAML · xychart',
    code: `type: xychart
title: Monthly Active Diagrams
label: "Growth across interactive diagrams rendered per month."
xCategories: [Jan, Feb, Mar, Apr, May, Jun]
yLabel: Diagrams
yRange: [0, 12000]
series:
  - kind: bar
    title: Rendered
    values: [3200, 4800, 6100, 7900, 9400, 11200]
  - kind: line
    title: Target
    values: [3000, 4600, 6000, 7800, 9600, 11500]`,
  },
  {
    id: 'yaml-quadrant',
    mode: 'yaml',
    category: 'Charts & Data (YAML)',
    title: 'Priority Quadrant',
    format: 'YAML · quadrant',
    code: `type: quadrant
title: Impact vs Effort
label: "Prioritization matrix for roadmap features."
xLeft: Low Effort
xRight: High Effort
yBottom: Low Impact
yTop: High Impact
quadrants: [Strategic Bets, Quick Wins, Low Priority, Defer]
points:
  - { title: Live YAML Playground, x: 0.28, y: 0.88 }
  - { title: Mermaid Importer, x: 0.42, y: 0.80 }
  - { title: Offline HTML Export, x: 0.22, y: 0.72 }
  - { title: Legacy Shim, x: 0.78, y: 0.25 }`,
  },
  {
    id: 'yaml-sankey',
    mode: 'yaml',
    category: 'Charts & Data (YAML)',
    title: 'Traffic Sankey Flow',
    format: 'YAML · sankey',
    code: `type: sankey
label: "Flow from authoring formats through the compiler to outputs."
links:
  - { from: Native YAML, to: Compiler, value: 65 }
  - { from: Mermaid Import, to: Compiler, value: 35 }
  - { from: Compiler, to: Interactive Web, value: 55 }
  - { from: Compiler, to: Animated SVG, value: 30 }
  - { from: Compiler, to: Offline HTML, value: 15 }`,
  },
  {
    id: 'yaml-kanban',
    mode: 'yaml',
    category: 'Planning & Engineering (YAML)',
    title: 'Release Kanban Board',
    format: 'YAML · kanban',
    code: `type: kanban
label: "Product sprint board."
columns:
  - title: Planned
    tasks:
      - { title: Custom theme presets, assigned: Team, priority: Medium }
  - title: In Progress
    tasks:
      - { title: YAML-first Live Playground, assigned: Mervin, priority: High }
  - title: Shipped
    tasks:
      - { title: 24 built-in layouts }
      - { title: Zero-server #z= share links }`,
  },
  {
    id: 'yaml-mindmap',
    mode: 'yaml',
    category: 'Planning & Engineering (YAML)',
    title: 'Product Mindmap',
    format: 'YAML · mindmap',
    code: `type: mindmap
label: "PraisonAI Diagram capabilities overview."
root:
  title: PraisonAI Diagram
  children:
    - title: YAML First
      children:
        - { title: Rich inspector metadata }
        - { title: 24 native layouts }
    - title: Mermaid Support
      children:
        - { title: All 24 diagram types }
        - { title: 1-click Convert to YAML }
    - title: Zero Server
      children:
        - { title: Strict CSP sandbox }
        - { title: Offline SVG / PNG / HTML }`,
  },
]

export const MERMAID_TEMPLATES = [
  {
    id: 'smart-strategy',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'Smart Strategy Flow',
    format: 'Mermaid · Flowchart TD',
    code: `flowchart TD
    START[Over Budget?] --> S1

    subgraph S1["Step 1: Summarize Tools"]
        ST[LLM summarizes tool outputs]
    end

    S1 --> C1{Under budget?}
    C1 -->|Yes| DONE[Done]
    C1 -->|No| S2

    subgraph S2["Step 2: Truncate Tools"]
        TT[Truncate remaining outputs]
    end

    S2 --> C2{Under budget?}
    C2 -->|Yes| DONE
    C2 -->|No| S3

    subgraph S3["Step 3: Sliding Window"]
        SW[Keep recent messages]
    end

    S3 --> C3{Under budget?}
    C3 -->|Yes| DONE
    C3 -->|No| S4

    subgraph S4["Step 4: Summarize History"]
        SH[LLM summarizes conversation]
    end

    S4 --> DONE`,
  },
  {
    id: 'flowchart-agent',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'Multi-Agent Team',
    format: 'Mermaid · Flowchart LR',
    code: `graph LR
    Input[Input] --> AgentTeam
    subgraph AgentTeam["AgentTeam"]
        direction TB
        A1[Agent 1] --> A2[Agent 2]
        A2 --> A3[Agent 3]
    end
    AgentTeam --> Output[Output]`,
  },
  {
    id: 'flowchart-rag',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'RAG Pipeline',
    format: 'Mermaid · Flowchart TB',
    code: `graph TB
    subgraph RAG["RAG Pipeline"]
        Q[Query] -->|1. Embed| QV[Query Vector]
        QV -->|2. Search| VDB[(Vector DB)]
        VDB -->|3. Retrieve| CH[Relevant Chunks]
        CH -->|4. Augment| LLM[LLM]
        LLM -->|5. Generate| ANS[Answer + Citations]
    end`,
  },
  {
    id: 'flowchart-botos',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'Paired Request / Reply Loop',
    format: 'Mermaid · Flowchart TB',
    code: `graph TB
    subgraph "BotOS"
        U[User] -->|sends message| M[Messaging App]
        M -->|delivers to| B[Your Bot]
        B -->|asks| A[AI Agent]
        A -->|replies| B
        B -->|sends reply| M
        M -->|shows reply| U
    end`,
  },
  {
    id: 'state-v2',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'State Diagram (Composite + Choice)',
    format: 'Mermaid · stateDiagram-v2',
    code: `stateDiagram-v2
    state if_valid <<choice>>
    [*] --> Draft
    state Draft {
        [*] --> Editing
        Editing --> Reviewed : submit
    }
    Draft --> if_valid
    if_valid --> Published : valid
    if_valid --> Archived : rejected
    Published --> [*]`,
  },
  {
    id: 'architecture',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'Architecture Diagram',
    format: 'Mermaid · architecture-beta',
    code: `architecture-beta
    group api(cloud)[API Layer]
    service client(internet)[Browser]
    service gateway(server)[Gateway] in api
    service db(database)[Postgres] in api
    service cache(disk)[Redis] in api
    client:R --> L:gateway
    gateway:R --> L:db
    gateway:B --> T:cache`,
  },
  {
    id: 'c4-context',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'C4 System Context',
    format: 'Mermaid · C4Context',
    code: `C4Context
    title Agent Platform Context
    Person(dev, "Developer", "Builds and monitors AI workflows")
    System(platform, "PraisonAI Platform", "Orchestrates agents, tools, and memory")
    System_Ext(llm, "Model Provider", "Inference API")
    Rel(dev, platform, "Configures & runs")
    Rel(platform, llm, "Sends prompts")`,
  },
  {
    id: 'requirement',
    mode: 'mermaid',
    category: 'Mermaid · Flow & State',
    title: 'Requirement Diagram',
    format: 'Mermaid · requirementDiagram',
    code: `requirementDiagram
    requirement zero_xss {
        id: SEC-1
        text: Render untrusted diagrams without XSS
        risk: high
        verifymethod: test
    }
    element csp_engine {
        type: runtime
    }
    element csp_engine - satisfies -> zero_xss`,
  },
  {
    id: 'sequence',
    mode: 'mermaid',
    category: 'Mermaid · Sequence',
    title: 'Sequence with Frames & Notes',
    format: 'Mermaid · sequenceDiagram',
    code: `sequenceDiagram
    autonumber
    participant U as User
    participant A as Agent
    participant T as Tool
    U->>A: Ask complex question
    Note over A: Plan tool calls
    alt Needs live data
        A->>T: Execute search
        T-->>A: Structured results
    else Answered from memory
        A->>A: Synthesize context
    end
    A-->>U: Grounded response`,
  },
  {
    id: 'zenuml',
    mode: 'mermaid',
    category: 'Mermaid · Sequence',
    title: 'ZenUML Sequence',
    format: 'Mermaid · zenuml',
    code: `zenuml
    title Order Checkout
    @Actor Client
    @Boundary API
    Client -> API {
        order = Database.save();
        API --> Client: 201 Created;
    }`,
  },
  {
    id: 'pie',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'Pie Chart',
    format: 'Mermaid · pie',
    code: `pie showData
    title Token Budget (128K Context)
    "History" : 84000
    "Tool Outputs" : 20000
    "Output Reserve" : 16000
    "Memory / RAG" : 4000
    "System & Tools" : 4000`,
  },
  {
    id: 'xychart',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'XY Bar & Line Chart',
    format: 'Mermaid · xychart-beta',
    code: `xychart-beta
    title "Monthly Active Diagrams"
    x-axis [Jan, Feb, Mar, Apr, May, Jun]
    y-axis "Count" 0 --> 12000
    bar [3200, 4800, 6100, 7900, 9400, 11200]
    line [3000, 4600, 6000, 7800, 9600, 11500]`,
  },
  {
    id: 'gantt',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'Gantt Schedule',
    format: 'Mermaid · gantt',
    code: `gantt
    title Release Roadmap
    dateFormat YYYY-MM-DD
    section Core Engine
      Parser Parity      :done, a1, 2026-11-01, 10d
      Compound Layout    :active, a2, after a1, 8d
    section Launch
      Security Audit     :a3, after a2, 4d
      Public Release     :milestone, m1, after a3, 0d`,
  },
  {
    id: 'quadrant',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'Quadrant Chart',
    format: 'Mermaid · quadrantChart',
    code: `quadrantChart
    title Impact vs Effort
    x-axis Low Effort --> High Effort
    y-axis Low Impact --> High Impact
    quadrant-1 Strategic Bets
    quadrant-2 Quick Wins
    quadrant-3 Low Priority
    quadrant-4 Defer
    Live Playground: [0.32, 0.86]
    Skip-Edge Lanes: [0.40, 0.78]
    Zero-CDN Export: [0.22, 0.74]
    Legacy Plugin: [0.80, 0.28]`,
  },
  {
    id: 'radar',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'Radar Chart',
    format: 'Mermaid · radar-beta',
    code: `radar-beta
    title Engine Comparison
    axis s["Speed"], c["Clarity"], o["Offline"], x["Security"], z["Small Size"]
    curve a["PraisonAI Diagram"]{96, 94, 100, 98, 97}
    curve b["Classic Static"]{65, 72, 45, 70, 35}
    max 100
    min 0`,
  },
  {
    id: 'treemap',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'Treemap',
    format: 'Mermaid · treemap-beta',
    code: `treemap-beta
"Bundle Breakdown"
    "Layouts"
        "Graph Engine": 46
        "Charts & Data": 38
        "Engineering": 32
    "Importers"
        "Mermaid Parsers": 79
        "YAML Parser": 11`,
  },
  {
    id: 'sankey',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'Sankey Flow',
    format: 'Mermaid · sankey-beta',
    code: `sankey-beta
YAML Source,Compiler,65
Mermaid Source,Compiler,35
Compiler,Interactive Web,55
Compiler,Animated SVG,30
Compiler,Offline HTML,15`,
  },
  {
    id: 'venn',
    mode: 'mermaid',
    category: 'Mermaid · Charts & Data',
    title: 'Venn Diagram',
    format: 'Mermaid · venn-beta',
    code: `venn-beta
    title Open Diagram Ecosystem
    set A["YAML Specs"]: 50
    set B["Mermaid Syntax"]: 50
    union A,B["PraisonAI Diagram"]: 24`,
  },
  {
    id: 'er',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'ER Diagram',
    format: 'Mermaid · erDiagram',
    code: `erDiagram
    CUSTOMER {
        string id PK
        string name
        string email
    }
    ORDER {
        int order_id PK
        string customer_id FK
        string status
    }
    LINE-ITEM {
        int item_id PK
        int quantity
    }
    CUSTOMER ||--o{ ORDER : places
    ORDER ||--|{ LINE-ITEM : contains`,
  },
  {
    id: 'class',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'Class Diagram',
    format: 'Mermaid · classDiagram',
    code: `classDiagram
    class Agent {
        +String name
        +String model
        +start(prompt)
    }
    class AgentTeam {
        +List~Agent~ agents
        +run()
    }
    AgentTeam o-- Agent : orchestrates`,
  },
  {
    id: 'mindmap',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'Mindmap',
    format: 'Mermaid · mindmap',
    code: `mindmap
  root((PraisonAI))
    YAML First
      24 Layouts
      Rich Inspector
    Mermaid Support
      All 24 Types
      Convert to YAML`,
  },
  {
    id: 'timeline',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'Timeline',
    format: 'Mermaid · timeline',
    code: `timeline
    title Agent Run Lifecycle
    Step 1 : Receive prompt : Load context
    Step 2 : Select tools : Check policy
    Step 3 : Execute & verify
    Step 4 : Stream final answer`,
  },
  {
    id: 'gitgraph',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'Git Graph',
    format: 'Mermaid · gitGraph',
    code: `gitGraph
    commit id: "init"
    branch feat-playground
    checkout feat-playground
    commit id: "yaml-first"
    commit id: "mermaid-tab"
    checkout main
    merge feat-playground tag: "v0.2.5"`,
  },
  {
    id: 'journey',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'User Journey',
    format: 'Mermaid · journey',
    code: `journey
    title Diagram Authoring Flow
    section Author
      Write YAML or Mermaid: 5: Author
      Preview Live: 5: Author
    section Share
      Copy #z= Link: 5: Author
      Export Animated SVG: 5: Author, Reader`,
  },
  {
    id: 'kanban',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'Kanban Board',
    format: 'Mermaid · kanban',
    code: `kanban
  Todo
    t1[Custom theme presets]@{ assigned: "Team", priority: "Medium" }
  In Progress
    t2[YAML-first live playground]@{ assigned: "Mervin", priority: "High" }
  Done
    t3[All 24 Mermaid types]
    t4[Zero-server #z= links]`,
  },
  {
    id: 'packet',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'Network Packet',
    format: 'Mermaid · packet-beta',
    code: `packet-beta
title UDP Header
0-15: "Source Port"
16-31: "Destination Port"
32-47: "Length"
48-63: "Checksum"
64-95: "Payload Data"`,
  },
  {
    id: 'block',
    mode: 'mermaid',
    category: 'Mermaid · Engineering & Workflows',
    title: 'Block Diagram',
    format: 'Mermaid · block-beta',
    code: `block-beta
    columns 3
    a["YAML / Mermaid"] b["Compiler"] c["Interactive SVG"]
    a --> b
    b --> c`,
  },
]

export const PLAYGROUND_TEMPLATES = [...YAML_TEMPLATES, ...MERMAID_TEMPLATES]
