"""aidiagram CLI: interactive animated diagrams from Mermaid or YAML/JSON.

    aidiagram html workflow.mmd [--out FILE] [--theme dark|light|auto] [--accent amber|indigo|teal|rose]
    aidiagram convert workflow.mmd [--out FILE] [--format auto|yaml|json]
    aidiagram info
"""
import argparse
import json
import os
import pathlib
import re
import sys

from . import __version__
from .html_export import runtime_info, write_interactive_html
from .importers.mermaid import mermaid_to_diagram

_SAFE_PLAIN_STR = re.compile(r"^[A-Za-z0-9._/@ -]+$")
_YAML_KEYWORDS = {"true", "false", "null", "~", "yes", "no", "on", "off"}
_NUM_STR = re.compile(r"^-?(?:0|[1-9]\d*)(?:\.\d+)?$")


def _yaml_scalar(val) -> str:
    if val is None:
        return "null"
    if isinstance(val, bool):
        return "true" if val else "false"
    if isinstance(val, (int, float)):
        return str(val)
    s = str(val)
    if (
        s
        and s == s.strip()
        and "\n" not in s
        and _SAFE_PLAIN_STR.match(s)
        and s.lower() not in _YAML_KEYWORDS
        and not _NUM_STR.match(s)
        and not s.startswith("-")
    ):
        return s
    return json.dumps(s, ensure_ascii=False)


def _is_scalar(val) -> bool:
    return val is None or isinstance(val, (bool, int, float, str))


def _is_flat_map(val) -> bool:
    return isinstance(val, dict) and 0 < len(val) <= 6 and all(_is_scalar(v) for v in val.values())


def _dump_yaml_lines(val, indent: int = 0) -> list[str]:
    pad = " " * indent
    if isinstance(val, list):
        if not val:
            return [f"{pad}[]"]
        out: list[str] = []
        for item in val:
            if _is_scalar(item):
                out.append(f"{pad}- {_yaml_scalar(item)}")
            elif _is_flat_map(item):
                inner = ", ".join(f"{k}: {_yaml_scalar(v)}" for k, v in item.items() if v is not None)
                out.append(f"{pad}- {{ {inner} }}")
            elif isinstance(item, dict):
                entries = [(k, v) for k, v in item.items() if v is not None]
                if not entries:
                    out.append(f"{pad}- {{}}")
                    continue
                k0, v0 = entries[0]
                if _is_scalar(v0):
                    out.append(f"{pad}- {k0}: {_yaml_scalar(v0)}")
                elif isinstance(v0, list) and all(_is_scalar(x) for x in v0):
                    out.append(f"{pad}- {k0}: [{', '.join(_yaml_scalar(x) for x in v0)}]")
                else:
                    out.append(f"{pad}- {k0}:")
                    out.extend(_dump_yaml_lines(v0, indent + 4))
                for k, v in entries[1:]:
                    if _is_scalar(v):
                        out.append(f"{pad}  {k}: {_yaml_scalar(v)}")
                    elif isinstance(v, list) and all(_is_scalar(x) for x in v):
                        out.append(f"{pad}  {k}: [{', '.join(_yaml_scalar(x) for x in v)}]")
                    else:
                        out.append(f"{pad}  {k}:")
                        out.extend(_dump_yaml_lines(v, indent + 4))
            else:
                out.append(f"{pad}-")
                out.extend(_dump_yaml_lines(item, indent + 2))
        return out
    if isinstance(val, dict):
        out = []
        for k, v in val.items():
            if v is None:
                continue
            if _is_scalar(v):
                out.append(f"{pad}{k}: {_yaml_scalar(v)}")
            elif isinstance(v, list) and all(_is_scalar(x) for x in v):
                out.append(f"{pad}{k}: [{', '.join(_yaml_scalar(x) for x in v)}]")
            else:
                out.append(f"{pad}{k}:")
                out.extend(_dump_yaml_lines(v, indent + 2))
        return out
    return [f"{pad}{_yaml_scalar(val)}"]


def spec_to_yaml(spec: dict) -> str:
    """Serialize a PraisonAI Diagram spec dict into clean YAML with zero external dependencies."""
    ordered = {}
    for k in ("type", "eyebrow", "title", "direction", "label"):
        if k in spec and spec[k] is not None:
            ordered[k] = spec[k]
    for k, v in spec.items():
        if k not in ordered and v is not None:
            ordered[k] = v
    return "\n".join(_dump_yaml_lines(ordered, 0)) + "\n"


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
                fmt = "yaml"
            if fmt == "yaml":
                text = spec_to_yaml(converted)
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
