"""Shared Mermaid fidelity & offline HTML license regression tests for aidiagram."""
import html as _html
import json
import pathlib

from aidiagram import mermaid_to_diagram, render_interactive_html, runtime_info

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
