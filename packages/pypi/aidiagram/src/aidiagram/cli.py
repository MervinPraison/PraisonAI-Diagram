"""aidiagram CLI: interactive animated diagrams from Mermaid or YAML/JSON.

    aidiagram html workflow.mmd [--out FILE] [--theme dark|light|auto] [--accent amber|indigo|teal|rose]
    aidiagram convert workflow.mmd [--out FILE] [--format auto|yaml|json]
    aidiagram info
"""
import argparse
import json
import os
import pathlib
import sys

from . import __version__
from .html_export import runtime_info, write_interactive_html
from .importers.mermaid import mermaid_to_diagram


def main(argv=None):
    ap = argparse.ArgumentParser(
        prog="aidiagram",
        description=__doc__,
        formatter_class=argparse.RawDescriptionHelpFormatter,
    )
    ap.add_argument("--version", action="version", version=f"aidiagram {__version__}")
    sub = ap.add_subparsers(dest="cmd", required=True)

    h = sub.add_parser("html", help="spec (Mermaid .mmd / YAML / JSON) -> self-contained offline HTML page")
    h.add_argument("spec", help="Path to a Mermaid (.mmd/.mermaid), YAML, or JSON diagram file")
    h.add_argument("--out", help="Output HTML path (default: <spec>.html)")
    h.add_argument("--theme", default="dark", choices=["light", "dark", "auto"])
    h.add_argument("--accent", default="amber", choices=["amber", "indigo", "teal", "rose"])
    h.add_argument("--frame", default="card", choices=["card", "minimal", "none"], help="Outer frame chrome: card (default), minimal (hover toolbar), or none (frameless)")
    h.add_argument("--no-attribution", action="store_true", help="Hide the subtle PraisonAI Diagram link")

    cv = sub.add_parser("convert", help="Convert a supported Mermaid file into a structured diagram spec")
    cv.add_argument("source", help="Path to a Mermaid (.mmd/.mermaid) file")
    cv.add_argument("--out", help="Optional output path (prints to stdout if omitted)")
    cv.add_argument("--format", default="auto", choices=["auto", "yaml", "json"])

    sub.add_parser("info", help="Print aidiagram version and bundled browser runtime digest")

    args = ap.parse_args(argv)
    try:
        if args.cmd == "html":
            out = write_interactive_html(
                args.spec,
                args.out,
                theme=args.theme,
                accent=args.accent,
                frame=args.frame,
                attribution=False if args.no_attribution else None,
            )
            print(out)
        elif args.cmd == "convert":
            raw = pathlib.Path(args.source).expanduser().read_text(encoding="utf-8")
            converted = mermaid_to_diagram(raw)
            if converted is None:
                sys.exit(f"aidiagram convert: {args.source}: unsupported or opted-out Mermaid diagram")
            fmt = args.format
            if fmt == "auto":
                try:
                    import yaml  # noqa: F401
                    fmt = "yaml"
                except ImportError:
                    fmt = "json"
            if fmt == "yaml":
                import yaml
                text = yaml.safe_dump(converted, sort_keys=False, allow_unicode=True)
            else:
                text = json.dumps(converted, indent=2, ensure_ascii=False) + "\n"
            if args.out:
                out_p = pathlib.Path(args.out).expanduser()
                out_p.parent.mkdir(parents=True, exist_ok=True)
                out_p.write_text(text, encoding="utf-8")
                print(out_p)
            else:
                print(text, end="")
        elif args.cmd == "info":
            info = runtime_info()
            print(json.dumps({"package": "aidiagram", "version": __version__, "runtime": info}, indent=2))
    except Exception as exc:
        if os.environ.get("AIDIAGRAM_DEBUG"):
            raise
        sys.exit(f"aidiagram {args.cmd}: {exc}")


if __name__ == "__main__":
    main()
