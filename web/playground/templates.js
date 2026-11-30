/**
 * Starter templates covering all 24 official Mermaid diagram types + native YAML layouts.
 */

export const PLAYGROUND_TEMPLATES = [
  {
    id: 'smart-strategy',
    category: 'Flow & State',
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
    category: 'Flow & State',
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
    category: 'Flow & State',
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
    category: 'Flow & State',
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
    category: 'Flow & State',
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
    category: 'Flow & State',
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
    category: 'Flow & State',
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
    category: 'Flow & State',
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
    category: 'Sequence',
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
    category: 'Sequence',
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
    category: 'Charts & Data',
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
    category: 'Charts & Data',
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
    category: 'Charts & Data',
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
    category: 'Charts & Data',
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
    category: 'Charts & Data',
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
    category: 'Charts & Data',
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
    category: 'Charts & Data',
    title: 'Sankey Flow',
    format: 'Mermaid · sankey-beta',
    code: `sankey-beta
Mermaid Source,Parser,100
Parser,Graph Layout,62
Parser,Sequence Layout,24
Parser,Charts & Other,14
Graph Layout,Interactive SVG,62
Sequence Layout,Interactive SVG,24
Charts & Other,Interactive SVG,14`,
  },
  {
    id: 'venn',
    category: 'Charts & Data',
    title: 'Venn Diagram',
    format: 'Mermaid · venn-beta',
    code: `venn-beta
    title Open Diagram Ecosystem
    set A["Mermaid Syntax"]: 50
    set B["Interactive Walkthroughs"]: 50
    union A,B["PraisonAI Diagram"]: 24`,
  },
  {
    id: 'er',
    category: 'Engineering & Workflows',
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
    category: 'Engineering & Workflows',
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
    category: 'Engineering & Workflows',
    title: 'Mindmap',
    format: 'Mermaid · mindmap',
    code: `mindmap
  root((PraisonAI))
    Agents
      Tools
      Memory
      Guardrails
    Diagrams
      24 Mermaid Types
      Offline SVG
      Zero CDN`,
  },
  {
    id: 'timeline',
    category: 'Engineering & Workflows',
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
    category: 'Engineering & Workflows',
    title: 'Git Graph',
    format: 'Mermaid · gitGraph',
    code: `gitGraph
    commit id: "init"
    branch feat-playground
    checkout feat-playground
    commit id: "csp-hardening"
    commit id: "share-links"
    checkout main
    merge feat-playground tag: "v0.2.5"`,
  },
  {
    id: 'journey',
    category: 'Engineering & Workflows',
    title: 'User Journey',
    format: 'Mermaid · journey',
    code: `journey
    title Diagram Authoring Flow
    section Draft
      Paste Mermaid: 5: Author
      Live Preview: 5: Author
    section Share
      Copy #z= Link: 5: Author
      Export Animated SVG: 5: Author, Reader`,
  },
  {
    id: 'kanban',
    category: 'Engineering & Workflows',
    title: 'Kanban Board',
    format: 'Mermaid · kanban',
    code: `kanban
  Todo
    t1[Add custom themes]@{ assigned: "Team", priority: "Medium" }
  In Progress
    t2[Hardened live playground]@{ assigned: "Mervin", priority: "High" }
  Done
    t3[All 24 Mermaid types]
    t4[Skip-edge outer lanes]`,
  },
  {
    id: 'packet',
    category: 'Engineering & Workflows',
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
    category: 'Engineering & Workflows',
    title: 'Block Diagram',
    format: 'Mermaid · block-beta',
    code: `block-beta
    columns 3
    a["Editor"] b["Compiler"] c["SVG Stage"]
    a --> b
    b --> c`,
  },
  {
    id: 'yaml-stack',
    category: 'Native YAML',
    title: 'Concentric Stack (YAML)',
    format: 'YAML · stack',
    code: `type: stack
eyebrow: Security Layers
label: Four concentric defense layers isolate the live playground.
outer_dashed: true
layers:
  - title: Nginx Static Edge
    detail: "GET/HEAD only · zero PHP · HSTS · COOP/CORP"
  - title: Strict CSP
    detail: "script-src 'self' · connect-src 'none' · frame-ancestors 'none'"
  - title: Bounded Input & Share
    detail: "32 KB cap · streaming deflate-raw zip-bomb guard"
  - title: Zero-Sink DOM + SVG Sanitizer
    detail: "Safe DOM APIs · safeHref · XML-escaped SVG"`,
  },
  {
    id: 'yaml-loop',
    category: 'Native YAML',
    title: 'Autonomous Loop (YAML)',
    format: 'YAML · loop',
    code: `type: loop
eyebrow: Agent Loop
label: Plan, execute tools, observe outputs, and verify before answering.
nodes:
  - title: Plan
    note: Break down goal
    highlight: true
  - title: Act
    note: Call vetted tools
  - title: Observe
    note: Parse results
  - title: Verify
    note: Check guardrails`,
  },
]
