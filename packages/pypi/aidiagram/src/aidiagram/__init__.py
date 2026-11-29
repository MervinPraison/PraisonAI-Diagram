"""PraisonAI Diagram (`aidiagram`) — interactive animated diagrams from Mermaid or YAML/JSON."""
from .html_export import render_interactive_html, runtime_info, write_interactive_html
from .importers.mermaid import (
    has_opt_out_comment,
    is_mermaid_source,
    mermaid_to_diagram,
    mermaid_to_visual,
)

__version__ = "0.2.1"

__all__ = [
    "__version__",
    "render_interactive_html",
    "write_interactive_html",
    "runtime_info",
    "has_opt_out_comment",
    "is_mermaid_source",
    "mermaid_to_diagram",
    "mermaid_to_visual",
]
