"""Shared Mermaid fidelity & offline HTML license regression tests for aidiagram."""
import html as _html
import json
import pathlib

from aidiagram import mermaid_to_diagram, render_interactive_html, runtime_info
from aidiagram.cli import main as cli_main

ROOT = pathlib.Path(__file__).resolve().parent.parent
FIXTURES = json.loads((ROOT / "web" / "test" / "mermaid-fixtures.json").read_text(encoding="utf-8"))
OFFICIAL_LICENSE = (ROOT / "LICENSE").read_text(encoding="utf-8").strip()


def test_supported_mermaid_fixtures():
    for fx in FIXTURES["supported"]:
        spec = mermaid_to_diagram(fx["source"])
        assert spec is not None, f"{fx['name']}: expected conversion"
        assert spec["type"] == fx["expectedType"]
        if fx.get("expectBidirectional"):
            assert spec["edges"][0].get("bidirectional") is True
        if fx.get("expectUndirected"):
            assert spec["edges"][0].get("undirected") is True
        if fx.get("expectNoteText"):
            notes = [m for m in spec["messages"] if m.get("kind") == "note"]
            assert len(notes) == 1
            assert notes[0]["label"] == fx["expectNoteText"]
            assert notes[0]["actors"] == fx["expectNoteActors"]


def test_fallback_mermaid_fixtures_fail_closed_and_preserve_source():
    for fx in FIXTURES["fallback"]:
        assert mermaid_to_diagram(fx["source"]) is None, f"{fx['name']}: must return None"
        out = render_interactive_html(fx["source"], title=fx["name"])
        assert "<praisonai-diagram " in out
        assert json.dumps(fx["source"]).replace("<", "\\u003c") in out


def test_offline_html_embeds_accessible_apache_2_0_license_and_notice():
    info = runtime_info()
    assert info["license"] == "Apache-2.0"
    out = render_interactive_html("flowchart LR\n  A --> B\n", title="License Check")
    assert "SPDX-License-Identifier: Apache-2.0" in out
    assert '<footer class="aidiagram-legal"' in out
    assert _html.escape(OFFICIAL_LICENSE, quote=False) in out
    assert "Copyright 2026 PraisonAI" in out


def test_frame_modes_attribution_directives_and_cli(tmp_path):
    spec = mermaid_to_diagram("%% diagram: frame=minimal, attribution=false\nflowchart LR\n  A[One] --> B[Two]\n")
    assert spec is not None
    assert spec["frame"] == "minimal"
    assert spec["attribution"] is False

    none_spec = mermaid_to_diagram("%% visual: chrome=none\nflowchart LR\n  A[One] --> B[Two]\n")
    assert none_spec is not None
    assert none_spec["frame"] == "none"

    html_out = render_interactive_html("flowchart LR\n  A --> B\n", frame="minimal", attribution=False)
    assert 'frame="minimal"' in html_out
    assert 'attribution="false"' in html_out

    mmd = tmp_path / "flow.mmd"
    out_html = tmp_path / "flow.html"
    mmd.write_text("flowchart LR\n  A[Build] --> B[Ship]\n", encoding="utf-8")
    cli_main(["html", str(mmd), "--out", str(out_html), "--frame", "none", "--no-attribution"])
    rendered = out_html.read_text(encoding="utf-8")
    assert 'frame="none"' in rendered
    assert 'attribution="false"' in rendered


def test_compound_subgraph_edge_direction_transparent_and_nested_parity():
    agent_team = """flowchart LR
    subgraph AgentTeam["AgentTeam"]
        direction TB
        A1["Agent 1"]
        A2["Agent 2"]
        A3["Agent 3"]
    end
    Input["Input"] --> AgentTeam
    AgentTeam --> Output["Output"]
    A1 --> A2
    A2 --> A3
    """
    spec = mermaid_to_diagram(agent_team)
    assert spec is not None
    assert not any(n["id"] == "AgentTeam" for n in spec["nodes"])
    assert spec["groups"][0]["id"] == "AgentTeam"
    assert spec["groups"][0]["direction"] == "TB"
    assert any(e["from"] == "Input" and e["to"] == "AgentTeam" for e in spec["edges"])

    arch = """graph LR
    Start([Start]) --> Agent1
    Agent1 --> Process[Process]
    subgraph Agent1[ ]
        Task1[Task] --- AgentIcon1[AI Agent]
        AgentIcon1 --- Tools1[Tools]
    end
    classDef transparent fill:none,stroke:none
    class Agent1 transparent
    """
    arch_spec = mermaid_to_diagram(arch)
    assert arch_spec is not None
    assert not any(n["id"] == "Agent1" for n in arch_spec["nodes"])
    assert arch_spec["groups"][0]["transparent"] is True
    assert next(n for n in arch_spec["nodes"] if n["id"] == "Start")["shape"] == "pill"

    nested = """graph TB
    subgraph Dev["Development"]
        subgraph S["Single"]
            A[Agent]
        end
        subgraph T["Team"]
            B[AgentTeam]
        end
    end
    A --> B
    """
    nested_spec = mermaid_to_diagram(nested)
    assert nested_spec is not None
    assert len(nested_spec["groups"]) == 3
    assert next(g for g in nested_spec["groups"] if g["id"] == "S")["parent"] == "Dev"

    rag_spec = mermaid_to_diagram('graph LR\n  Q[Query] -->|1\\. Embed| E[Query Vector]\n  E -->|2\\. \\"Search\\"| DB[(Vector DB)]')
    assert rag_spec["edges"][0]["label"] == "1. Embed"
    assert rag_spec["edges"][1]["label"] == '2. "Search"'


def test_mermaid_official_syntax_and_entity_parity():
    # 1. ER crow's-foot cardinality
    er_spec = mermaid_to_diagram("erDiagram\n  CUSTOMER ||--o{ ORDER : places\n  ORDER ||--|{ LINE-ITEM : contains")
    assert er_spec is not None and er_spec["type"] == "er"
    assert len(er_spec["entities"]) == 3
    assert len(er_spec["relations"]) == 2

    # 2. HTML entities, Mermaid #-entities, inline HTML tags, and <br/> on edge labels
    ent_spec = mermaid_to_diagram(
        'flowchart LR\n  A["Read &lt;file&gt;<br/><b>Fast</b>"] -->|"Yes<br/>&quot;OK&quot; &#40;v2&#41;"| B["Quote:#quot; Heart:#9829; #40;ok#41;"]'
    )
    assert ent_spec["nodes"][0]["title"] == "Read <file>"
    assert ent_spec["nodes"][0]["note"] == "Fast"
    assert ent_spec["edges"][0]["label"] == 'Yes "OK" (v2)'
    assert ent_spec["nodes"][1]["title"] == 'Quote:" Heart:♥ (ok)'

    # 3. Markdown strings & FontAwesome icons
    md_spec = mermaid_to_diagram('flowchart LR\n  A["`The **cat** in the hat`"] --> B["fab:fa-twitter for peace"] --> C(fa:fa-spinner)')
    assert md_spec["nodes"][0]["title"] == "The cat in the hat"
    assert md_spec["nodes"][1]["title"] == "for peace"
    assert md_spec["nodes"][2]["title"] == "spinner"

    # 4. YAML frontmatter + multi-line %%{init:...}%%
    fm_spec = mermaid_to_diagram('---\ntitle: Order Pipeline\n---\n%%{init:\n  {"theme":"base"}\n}%%\nflowchart LR\n  A[Start] --> B[End]')
    assert fm_spec is not None and fm_spec["eyebrow"] == "Order Pipeline"

    # 5. architecture-beta spaced ports
    arch_spec = mermaid_to_diagram("architecture-beta\n  service db(database)[Database]\n  service api(server)[API]\n  db: L -- R : api")
    assert arch_spec is not None and len(arch_spec["edges"]) == 1

    # 6. requirementDiagram prefixed relation
    req_spec = mermaid_to_diagram("requirementDiagram\n  requirement r1 {\n    id: 1\n  }\n  element comp {\n    type: mod\n  }\n  element comp - satisfies -> r1")
    assert req_spec is not None and len(req_spec["edges"]) == 1

    # 7. venn-beta v11 set + intersection syntax
    venn_spec = mermaid_to_diagram('venn-beta\n  title Overlap\n  set A "Set A" [100, 100, 80]\n  set B "Set B" [160, 100, 80]\n  intersection A B "A & B" [50]')
    assert venn_spec is not None and len(venn_spec["sets"]) == 2 and len(venn_spec["overlaps"]) == 1
    assert venn_spec["sets"][0]["title"] == "Set A"
    assert venn_spec["overlaps"][0]["label"] == "A & B"

    # 8. stateDiagram-v2 composite state + <<choice>>
    st_spec = mermaid_to_diagram("stateDiagram-v2\n  state if_ok <<choice>>\n  [*] --> First\n  state First {\n    [*] --> Inner\n  }\n  First --> if_ok\n  if_ok --> Done : yes")
    assert not any(n["id"] == "First" for n in st_spec["nodes"])
    assert next(n for n in st_spec["nodes"] if n["id"] == "if_ok")["shape"] == "diamond"

    # 9. ZenUML block call + dashed return
    zen_spec = mermaid_to_diagram("zenuml\n  Client -> Server {\n    data = Database.query();\n    Server --> Client: return data;\n  }")
    assert zen_spec is not None and len(zen_spec["actors"]) == 3 and len(zen_spec["messages"]) == 3


def test_cli_convert_zero_dependency_yaml(tmp_path):
    mmd = tmp_path / "pipeline.mmd"
    out_yaml = tmp_path / "pipeline.yaml"
    mmd.write_text("flowchart LR\n  A[Author YAML] --> B[Interactive Stage]\n", encoding="utf-8")
    cli_main(["convert", str(mmd), "--out", str(out_yaml)])
    yaml_text = out_yaml.read_text(encoding="utf-8")
    assert yaml_text.startswith("type: graph\n")
    assert "Author YAML" in yaml_text
    assert "Interactive Stage" in yaml_text
