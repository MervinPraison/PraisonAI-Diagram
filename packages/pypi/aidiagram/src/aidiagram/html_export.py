"""Build a standalone, offline-ready interactive HTML page from any Mermaid/YAML/JSON spec.

Loads the versioned browser runtime and Apache-2.0 licence/notice from packaged
resources via ``importlib.resources`` so the installed wheel and sdist work
completely offline from any working directory, with zero checkout dependency and
zero external CDN requests. Exported HTML files carry an accessible copy of the
Apache-2.0 license and attribution notices alongside the embedded JS engine.
"""
from importlib import resources
import hashlib
import html as _html
import json
import pathlib
import re

# Order matters: core modules first, then layouts, then Web Component.
MODULE_ORDER = (
    "themes.js",
    "importers/mermaidText.js",
    "importers/mermaidCharts.js",
    "importers/mermaidStructured.js",
    "importers/mermaid.js",
    "parser.js",
    "geometry.js",
    "registry.js",
    "svgExport.js",
    "layouts/flow.js",
    "layouts/fan.js",
    "layouts/loop.js",
    "layouts/stack.js",
    "layouts/timeline.js",
    "layouts/map.js",
    "layouts/graph.js",
    "layouts/sequence.js",
    "layouts/pie.js",
    "layouts/xychart.js",
    "layouts/quadrant.js",
    "layouts/radar.js",
    "layouts/treemap.js",
    "layouts/sankey.js",
    "layouts/venn.js",
    "layouts/gantt.js",
    "layouts/class.js",
    "layouts/er.js",
    "layouts/mindmap.js",
    "layouts/gitgraph.js",
    "layouts/journey.js",
    "layouts/kanban.js",
    "layouts/packet.js",
    "layouts/block.js",
    "layouts/index.js",
    "styles.js",
    "element.js",
)

_IMPORT_RE = re.compile(r"^\s*import\s+[\s\S]*?(?:from\s+['\"][^'\"]+['\"]|['\"][^'\"]+['\"])\s*;?\s*$", re.MULTILINE)
_EXPORT_RE = re.compile(r"^\s*export\s+(?=(?:function|class|const|let|var)\b)", re.MULTILINE)
_REEXPORT_RE = re.compile(r"^\s*export\s*\{[\s\S]*?\}\s*;?\s*$", re.MULTILINE)


def _runtime_web_root():
    """Return a Traversable/Path pointing to the bundled ``runtime/web`` directory."""
    packaged = resources.files("aidiagram").joinpath("runtime", "web")
    if packaged.joinpath("src", "themes.js").is_file():
        return packaged
    # Editable source checkout fallback (packages/pypi/aidiagram/src/aidiagram -> repo/web)
    here = pathlib.Path(__file__).resolve()
    for parent in here.parents:
        candidate = parent / "web"
        if (candidate / "src" / "themes.js").is_file():
            return candidate
    raise FileNotFoundError(
        "Bundled PraisonAI Diagram browser runtime is missing (expected aidiagram/runtime/web/src/themes.js)."
    )


def _read_runtime_text(web_root, *parts):
    node = web_root
    for part in parts:
        node = node.joinpath(part)
    return node.read_text(encoding="utf-8")


def _inline_runtime():
    web_root = _runtime_web_root()
    pkg_version = "0.2.0"
    try:
        pkg_meta = json.loads(_read_runtime_text(web_root, "package.json"))
        if isinstance(pkg_meta.get("version"), str):
            pkg_version = pkg_meta["version"]
    except Exception:
        pass
    license_text = _read_runtime_text(web_root, "LICENSE")
    notice_text = _read_runtime_text(web_root, "NOTICE")

    parts = [
        f"/*! PraisonAI Diagram (aidiagram {pkg_version}) | SPDX-License-Identifier: Apache-2.0 | Copyright 2026 PraisonAI */",
        "(function(){'use strict';",
    ]
    hasher = hashlib.sha256()
    for rel in MODULE_ORDER:
        raw = _read_runtime_text(web_root, "src", *rel.split("/"))
        hasher.update(rel.encode("utf-8"))
        hasher.update(b"\0")
        hasher.update(raw.encode("utf-8"))
        src = _IMPORT_RE.sub("", raw)
        src = _REEXPORT_RE.sub("", src)
        src = _EXPORT_RE.sub("", src)
        parts.append(f"// ── {rel}\n{src}")
    parts.append("})();")
    bundle = "\n".join(parts).replace("</script>", "<\\/script>")
    return bundle, pkg_version, hasher.hexdigest(), license_text, notice_text


def runtime_info():
    """Return ``{'version': ..., 'sha256': ..., 'license': 'Apache-2.0'}`` for the bundled browser runtime."""
    _, version, digest, _, _ = _inline_runtime()
    return {"version": version, "sha256": digest, "license": "Apache-2.0"}


def render_interactive_html(spec_text, title="PraisonAI Diagram", theme="dark", accent="amber", frame="card", attribution=None):
    """Return a self-contained offline HTML string rendering ``spec_text`` inside <praisonai-diagram>.

    Includes an accessible collapsible copy of the Apache-2.0 LICENSE and NOTICE
    so standalone exported files remain compliant when shared on their own.
    """
    runtime, rt_version, rt_sha256, license_text, notice_text = _inline_runtime()
    safe_spec = json.dumps(spec_text).replace("<", "\\u003c")
    safe_title = _html.escape(title, quote=True)
    safe_notice = _html.escape(notice_text.strip(), quote=False)
    safe_license = _html.escape(license_text.strip(), quote=False)
    frame_val = frame if frame in ("card", "minimal", "none") else "card"
    attr_parts = [f'id="d"', f'theme="{_html.escape(theme, quote=True)}"', f'accent="{_html.escape(accent, quote=True)}"']
    if frame_val != "card":
        attr_parts.append(f'frame="{frame_val}"')
    if attribution is not None:
        attr_parts.append(f'attribution="{"true" if attribution else "false"}"')
    tag_attrs = " ".join(attr_parts)
    bg = "#0b0f14" if theme == "dark" else "#f8fafc"
    fg = "#e6edf3" if theme == "dark" else "#18181b"
    muted = "#9198a1" if theme == "dark" else "#52525b"
    border = "#262c36" if theme == "dark" else "#e4e4e7"
    card = "#11161d" if theme == "dark" else "#ffffff"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="generator" content="aidiagram {rt_version} (runtime sha256:{rt_sha256[:12]}, Apache-2.0)" />
<title>{safe_title}</title>
<style>
  body {{ margin: 0; padding: 24px; background: {bg}; color: {fg}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif; }}
  main, footer.aidiagram-legal {{ max-width: 960px; margin: 0 auto; }}
  footer.aidiagram-legal {{ margin-top: 16px; font-size: 12px; color: {muted}; }}
  footer.aidiagram-legal details {{ border: 1px solid {border}; border-radius: 8px; padding: 8px 12px; background: {card}; }}
  footer.aidiagram-legal summary {{ cursor: pointer; font-weight: 500; }}
  footer.aidiagram-legal pre {{ margin: 10px 0 0; padding: 10px; border-top: 1px solid {border}; overflow-x: auto; white-space: pre-wrap; font: 11px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: {fg}; }}
</style>
</head>
<body>
<!-- aidiagram runtime version={rt_version} sha256={rt_sha256} license=Apache-2.0 -->
<main>
  <praisonai-diagram {tag_attrs}></praisonai-diagram>
</main>
<footer class="aidiagram-legal" aria-label="Embedded engine license and notices">
  <details>
    <summary>Embedded PraisonAI Diagram engine (aidiagram {rt_version}) — Apache License 2.0 &amp; Notices</summary>
    <pre aria-label="Attribution notices">{safe_notice}</pre>
    <pre aria-label="Apache License 2.0 full text">{safe_license}</pre>
  </details>
</footer>
<script>{runtime}</script>
<script>document.getElementById('d').spec = {safe_spec};</script>
</body>
</html>
"""


def write_interactive_html(spec_path, out_path=None, theme="dark", accent="amber", frame="card", attribution=None):
    p = pathlib.Path(spec_path).expanduser()
    text = p.read_text(encoding="utf-8")
    target = pathlib.Path(out_path).expanduser() if out_path else p.with_suffix(".html")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(
        render_interactive_html(text, title=p.stem, theme=theme, accent=accent, frame=frame, attribution=attribution),
        encoding="utf-8",
    )
    return target
