"""Stage the versioned browser runtime and Apache-2.0 licence/notice into both wheel and sdist."""
from pathlib import Path

from hatchling.builders.hooks.plugin.interface import BuildHookInterface

RUNTIME_FILES = (
    "package.json",
    "LICENSE",
    "NOTICE",
    "src/themes.js",
    "src/importers/mermaidText.js",
    "src/importers/mermaidCharts.js",
    "src/importers/mermaidStructured.js",
    "src/importers/mermaid.js",
    "src/parser.js",
    "src/geometry.js",
    "src/registry.js",
    "src/svgExport.js",
    "src/layouts/flow.js",
    "src/layouts/fan.js",
    "src/layouts/loop.js",
    "src/layouts/stack.js",
    "src/layouts/timeline.js",
    "src/layouts/map.js",
    "src/layouts/graph.js",
    "src/layouts/sequence.js",
    "src/layouts/pie.js",
    "src/layouts/xychart.js",
    "src/layouts/quadrant.js",
    "src/layouts/radar.js",
    "src/layouts/treemap.js",
    "src/layouts/sankey.js",
    "src/layouts/venn.js",
    "src/layouts/gantt.js",
    "src/layouts/class.js",
    "src/layouts/er.js",
    "src/layouts/mindmap.js",
    "src/layouts/gitgraph.js",
    "src/layouts/journey.js",
    "src/layouts/kanban.js",
    "src/layouts/packet.js",
    "src/layouts/block.js",
    "src/layouts/index.js",
    "src/styles.js",
    "src/element.js",
    "src/integrations/remark.js",
    "src/index.js",
)


class RuntimeHook(BuildHookInterface):
    def initialize(self, version, build_data):
        project = Path(self.root)
        staged = project / "src" / "aidiagram" / "runtime" / "web"
        if (staged / "src" / "themes.js").is_file():
            return  # Rebuilding a wheel from the self-contained sdist

        repo_root = project.parents[2]
        web_root = repo_root / "web"
        if not (web_root / "src" / "themes.js").is_file():
            raise RuntimeError(
                "Build aidiagram from the praisonai-diagram checkout or from its self-contained source distribution."
            )
        for legal_name in ("LICENSE", "NOTICE"):
            web_legal = web_root / legal_name
            pkg_legal = project / legal_name
            if not web_legal.is_file() or not pkg_legal.is_file():
                raise RuntimeError(f"Missing required legal file: {legal_name}")
            if pkg_legal.read_bytes() != web_legal.read_bytes():
                raise RuntimeError(f"Refresh packages/pypi/aidiagram/{legal_name} from web/{legal_name}.")

        prefix = "src/aidiagram/runtime/web" if self.target_name == "sdist" else "aidiagram/runtime/web"
        for rel in RUNTIME_FILES:
            src_path = web_root / rel
            if not src_path.is_file():
                raise RuntimeError(f"Missing browser runtime asset: {src_path}")
            build_data["force_include"][str(src_path)] = f"{prefix}/{rel}"
