"""Zero-dependency Mermaid -> PraisonAI Diagram importer (full 24-type parity with web/src/importers/)."""
import math
import re

MAX_GRAPH_NODES = 36
MAX_SEQ_ACTORS = 10

_FLOW_ANY_DIR_RE = re.compile(r"^(?:flowchart|graph)\s+([A-Za-z]+)\b", re.I)
_FLOW_SUPPORTED_DIRS = {"LR", "RL", "TB", "TD", "BT"}
_SEQ_RE = re.compile(r"^sequenceDiagram\b", re.I)
_STATE_RE = re.compile(r"^stateDiagram(?:-v2)?\b", re.I)
_TIMELINE_RE = re.compile(r"^timeline\b", re.I)
_ZENUML_RE = re.compile(r"^zenuml\b", re.I)
_PIE_RE = re.compile(r"^pie\b", re.I)
_XY_RE = re.compile(r"^xychart(?:-beta)?\b", re.I)
_GANTT_RE = re.compile(r"^gantt\b", re.I)
_JOURNEY_RE = re.compile(r"^journey\b", re.I)
_QUADRANT_RE = re.compile(r"^quadrantChart\b", re.I)
_PACKET_RE = re.compile(r"^packet(?:-beta)?\b", re.I)
_RADAR_RE = re.compile(r"^radar(?:-beta)?\b", re.I)
_TREEMAP_RE = re.compile(r"^treemap(?:-beta)?\b", re.I)
_SANKEY_RE = re.compile(r"^sankey(?:-beta)?\b", re.I)
_VENN_RE = re.compile(r"^venn(?:-beta)?\b", re.I)
_CLASS_RE = re.compile(r"^classDiagram(?:-v2)?\b", re.I)
_ER_RE = re.compile(r"^erDiagram\b", re.I)
_MINDMAP_RE = re.compile(r"^mindmap\b", re.I)
_GITGRAPH_RE = re.compile(r"^gitGraph\b", re.I)
_KANBAN_RE = re.compile(r"^kanban\b", re.I)
_BLOCK_RE = re.compile(r"^block(?:-beta)?\b", re.I)
_ARCH_RE = re.compile(r"^architecture(?:-beta)?\b", re.I)
_C4_RE = re.compile(r"^C4(?:Context|Container|Component|Dynamic|Deployment)\b", re.I)
_REQ_RE = re.compile(r"^requirementDiagram\b", re.I)

_OPT_OUT_RE = re.compile(r"^%%\s*(?:visual|diagram)\s*:\s*off\b", re.I)
_DIRECTIVE_RE = re.compile(r"^%%\s*(?:visual|diagram)\s*:\s*(.+)$", re.I)
_KNOWN_HEADER_RE = re.compile(
    r"^(?:flowchart|graph|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|journey|"
    r"gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4Context|C4Container|C4Component|"
    r"C4Dynamic|C4Deployment|mindmap|timeline|zenuml|sankey(?:-beta)?|xychart(?:-beta)?|"
    r"block(?:-beta)?|packet(?:-beta)?|kanban|architecture(?:-beta)?|radar(?:-beta)?|"
    r"treemap(?:-beta)?|venn(?:-beta)?)\b",
    re.I,
)

_NODE_PATTERNS = [
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\(\(\(([\s\S]*?)\)\)\)$"), "circle"),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\[\(([\s\S]*?)\)\]$"), "cylinder"),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\(\(([\s\S]*?)\)\)$"), "circle"),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\(\[([\s\S]*?)\]\)$"), "pill"),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\[\[([\s\S]*?)\]\]$"), None),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\{\{([\s\S]*?)\}\}$"), None),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\[/([\s\S]*?)[/\\]\]$"), None),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\[\\([\s\S]*?)[/\\]\]$"), None),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*>([\s\S]*?)\]$"), None),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\[([\s\S]*?)\]$"), None),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\(([\s\S]*?)\)$"), None),
    (re.compile(r"^([A-Za-z0-9_.-]+)\s*\{([\s\S]*?)\}$"), "diamond"),
    (re.compile(r"^([A-Za-z0-9_.-]+)$"), None),
]


def parse_mermaid_directives(source):
    out = {}
    if not isinstance(source, str):
        return out
    for raw in source.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        m = _DIRECTIVE_RE.match(raw.strip())
        if not m:
            continue
        body = m.group(1).strip()
        if re.match(r"^off\b", body, re.I):
            continue
        for part in re.split(r"[\s,;]+", body):
            kv = re.match(r"^([a-z_-]+)\s*=\s*([a-z0-9_-]+)$", part.strip(), re.I)
            if not kv:
                continue
            k, v = kv.group(1).lower(), kv.group(2).lower()
            if k in ("frame", "chrome"):
                if v in ("card", "full", "true"):
                    out["frame"] = "card"
                elif v in ("minimal", "hover", "floating"):
                    out["frame"] = "minimal"
                elif v in ("none", "frameless", "false"):
                    out["frame"] = "none"
            elif k in ("attribution", "logo", "branding"):
                if v in ("true", "on", "yes"):
                    out["attribution"] = True
                elif v in ("false", "off", "no"):
                    out["attribution"] = False
    return out


def has_opt_out_comment(source):
    if not isinstance(source, str):
        return False
    return any(_OPT_OUT_RE.match(raw.strip()) for raw in source.replace("\r\n", "\n").replace("\r", "\n").split("\n"))


_NAMED_ENTITIES = {
    "amp": "&",
    "lt": "<",
    "gt": ">",
    "quot": '"',
    "apos": "'",
    "nbsp": " ",
    "ndash": "–",
    "mdash": "—",
    "rarr": "→",
    "larr": "←",
    "harr": "↔",
    "hellip": "…",
    "copy": "©",
    "reg": "®",
    "trade": "™",
    "times": "×",
    "divide": "÷",
    "plusmn": "±",
    "le": "≤",
    "ge": "≥",
    "ne": "≠",
    "deg": "°",
    "bull": "•",
    "middot": "·",
    "sect": "§",
    "para": "¶",
}

_INLINE_HTML_TAG_RE = re.compile(
    r"</?(?:b|i|u|s|em|strong|code|small|span|sub|sup|mark|kbd|font|div|p|center|h[1-6]|a|img|hr|pre|del|ins)\b[^>]*>",
    re.I,
)


def _decode_codepoint(num):
    if num <= 0 or num > 0x10FFFF:
        return ""
    if num < 0x20 and num not in (0x09, 0x0A):
        return ""
    try:
        return chr(num)
    except ValueError:
        return ""


def _decode_mermaid_entities(s):
    if not s or ("&" not in s and "#" not in s):
        return s
    s = re.sub(r"&#x([0-9a-f]+);", lambda m: _decode_codepoint(int(m.group(1), 16)) or m.group(0), s, flags=re.I)
    s = re.sub(r"&#(\d+);", lambda m: _decode_codepoint(int(m.group(1), 10)) or m.group(0), s)
    s = re.sub(r"&([a-z]+);", lambda m: _NAMED_ENTITIES.get(m.group(1).lower(), m.group(0)), s, flags=re.I)
    s = re.sub(r"#x([0-9a-f]+);", lambda m: _decode_codepoint(int(m.group(1), 16)) or m.group(0), s, flags=re.I)
    s = re.sub(r"#(\d+);", lambda m: _decode_codepoint(int(m.group(1), 10)) or m.group(0), s)
    s = re.sub(r"#([a-z]+);", lambda m: _NAMED_ENTITIES.get(m.group(1).lower(), m.group(0)), s, flags=re.I)
    return s


def _unquote_raw(s):
    t = str(s or "").strip()
    if len(t) >= 2 and ((t[0] == '"' and t[-1] == '"') or (t[0] == "'" and t[-1] == "'")):
        t = t[1:-1]
    if len(t) >= 2 and t[0] == "`" and t[-1] == "`":
        t = t[1:-1]
        t = re.sub(r"\*\*([^*]+)\*\*", r"\1", t)
        t = re.sub(r"__([^_]+)__", r"\1", t)
        t = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"\1", t)
    t = _INLINE_HTML_TAG_RE.sub("", t)
    t = re.sub(r'\\([.\\"\'()\[\]{}*_#+-])', r"\1", t)
    t = _decode_mermaid_entities(t)
    t = re.sub(r"\bfa[bsrlt]?:fa-([a-z0-9-]+)\s+(?=\S)", "", t, flags=re.I)
    t = re.sub(r"\bfa[bsrlt]?:fa-([a-z0-9-]+)\b", r"\1", t, flags=re.I)
    return t


def _unquote(s):
    t = _unquote_raw(s)
    t = re.sub(r"<br\s*/?>", " ", t, flags=re.I)
    t = t.replace("\\n", " ")
    return re.sub(r"\s{2,}", " ", t).strip()


def _strip_mermaid_preamble(source):
    all_lines = source.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    i = 0
    title = ""
    while i < len(all_lines) and not all_lines[i].strip():
        i += 1
    if i < len(all_lines) and all_lines[i].strip() == "---":
        end = -1
        for j in range(i + 1, len(all_lines)):
            if all_lines[j].strip() == "---":
                end = j
                break
        if end > i:
            for j in range(i + 1, end):
                tm = re.match(r"^title\s*:\s*(.+)$", all_lines[j].strip(), re.I)
                if tm:
                    title = _unquote(tm.group(1))
            i = end + 1
    rest = []
    in_directive = False
    for line in all_lines[i:]:
        t = line.strip()
        if in_directive:
            if "}%%" in t:
                in_directive = False
            continue
        if t.startswith("%%{"):
            if "}%%" not in t:
                in_directive = True
            continue
        rest.append(line)
    return rest, title


def is_mermaid_source(source):
    if not isinstance(source, str):
        return False
    lines, _ = _strip_mermaid_preamble(source)
    for raw in lines:
        t = raw.strip()
        if not t or t.startswith("%%"):
            continue
        return bool(_KNOWN_HEADER_RE.match(t))
    return False


def _split_title_note(raw):
    clean = re.sub(r"<br\s*/?>", "\n", _unquote_raw(raw), flags=re.I)
    clean = clean.replace("\\n", "\n").strip()
    parts = [p.strip() for p in clean.split("\n") if p.strip()]
    if not parts:
        return "", None
    if len(parts) == 1:
        return parts[0], None
    return parts[0], " · ".join(parts[1:])


def _parse_node_token(token):
    t = re.sub(r":::[A-Za-z0-9_-]+$", "", token.strip()).strip()
    if not t:
        return None
    v11 = re.match(r"^([A-Za-z0-9_.-]+)\s*@\{([\s\S]*)\}$", t)
    if v11:
        nid = v11.group(1)
        body = v11.group(2)
        lm = re.search(r'label\s*:\s*(?:"([^"]*)"|\'([^\']*)\'|([^,}\n]+))', body, re.I)
        raw_lbl = (lm.group(1) or lm.group(2) or lm.group(3) or "").strip() if lm else nid
        sm = re.search(r'shape\s*:\s*(?:"([^"]*)"|\'([^\']*)\'|([^,}\n]+))', body, re.I)
        raw_shp = (sm.group(1) or sm.group(2) or sm.group(3) or "").strip().lower() if sm else ""
        v11_shape = (
            "cylinder" if re.match(r"^(?:cyl|cylinder|db|database|lin-cyl|h-cyl)$", raw_shp)
            else "diamond" if re.match(r"^(?:diam|diamond|decision|question)$", raw_shp)
            else "pill" if re.match(r"^(?:stadium|pill|terminal|start|stop)$", raw_shp)
            else "circle" if re.match(r"^(?:circ|circle|dbl-circ|sm-circ|f-circ|fr-circ)$", raw_shp)
            else None
        )
        title, note = _split_title_note(raw_lbl)
        out = {"id": nid, "title": title or nid, "note": note, "explicit": True}
        if v11_shape:
            out["shape"] = v11_shape
        return out
    for pat, shape in _NODE_PATTERNS:
        m = pat.match(t)
        if not m:
            continue
        nid = m.group(1)
        if m.lastindex and m.lastindex >= 2:
            title, note = _split_title_note(m.group(2))
            out = {"id": nid, "title": title or nid, "note": note, "explicit": True}
            if shape:
                out["shape"] = shape
            return out
        return {"id": nid, "title": nid, "note": None, "explicit": False}
    return None


def _split_top_level_amp(text):
    parts, buf, quote, bracket = [], [], None, 0
    for i, ch in enumerate(text):
        if quote:
            buf.append(ch)
            if ch == quote and (i == 0 or text[i - 1] != "\\"):
                quote = None
            continue
        if ch == '"' or (ch == "'" and bracket == 0):
            quote = ch
            buf.append(ch)
            continue
        if ch in "[({":
            bracket += 1
            buf.append(ch)
            continue
        if ch in "])}":
            bracket = max(0, bracket - 1)
            buf.append(ch)
            continue
        if bracket == 0 and ch == "&":
            t = "".join(buf).strip()
            if t:
                parts.append(t)
            buf = []
            continue
        buf.append(ch)
    tail = "".join(buf).strip()
    if tail:
        parts.append(tail)
    return parts


def _split_edge_chain(line):
    tokens = []
    i, n = 0, len(line)
    buf, quote, bracket = [], None, 0

    def match_conn(pos):
        rest = line[pos:]
        if re.match(r"^(?:o-+o|x-+x|-+o|-+x|o-+|x-+)", rest):
            return {"unsupported": True}
        m = re.match(r"^~{3,}", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": False, "bidirectional": False, "reverse": False, "undirected": True, "invisible": True, "label": None}
        m = re.match(r"^(<-+\.+-*>|<={2,}>|<-{2,}>)\s*\|([^|]*)\|", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("<="), "bidirectional": True, "reverse": False, "undirected": False, "label": _unquote(m.group(2))}
        m = re.match(r"^<--\s+([^->\n]+?)\s+-->", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": False, "bidirectional": True, "reverse": False, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^<==\s+([^=>\n]+?)\s+==>", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": True, "bidirectional": True, "reverse": False, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^<-\.(?!-)\s*([^\n]+?)\s*\.->", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": True, "highlight": False, "bidirectional": True, "reverse": False, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^(<-+\.+-*>|<={2,}>|<-{2,}>)", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("<="), "bidirectional": True, "reverse": False, "undirected": False, "label": None}
        m = re.match(r"^(<-+\.+-+|<={2,}|<-{2,})\s*\|([^|]*)\|", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("<="), "bidirectional": False, "reverse": True, "undirected": False, "label": _unquote(m.group(2))}
        m = re.match(r"^<--\s+([^->\n]+?)\s+--(?![->])", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": False, "bidirectional": False, "reverse": True, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^<==\s+([^=>\n]+?)\s+==(?!=|>)", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": True, "bidirectional": False, "reverse": True, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^<-\.(?!-)\s*([^\n]+?)\s*\.-(?![->])", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": True, "highlight": False, "bidirectional": False, "reverse": True, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^(<-+\.+-+|<={2,}|<-{2,})", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("<="), "bidirectional": False, "reverse": True, "undirected": False, "label": None}
        m = re.match(r"^(--|==|-\.)\s*\|([^|]*)\|\s*(-->|==>|\.->)", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1) or "." in m.group(3), "highlight": m.group(1).startswith("="), "bidirectional": False, "undirected": False, "label": _unquote(m.group(2))}
        m = re.match(r"^(-+\.+-*>|={2,}>|-{2,}>)\s*\|([^|]*)\|", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("="), "bidirectional": False, "undirected": False, "label": _unquote(m.group(2))}
        m = re.match(r"^--\s+([^->\n]+?)\s+-->", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": False, "bidirectional": False, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^==\s+([^=>\n]+?)\s+==>", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": True, "bidirectional": False, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^-\.(?!-)\s*([^\n]+?)\s*\.->", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": True, "highlight": False, "bidirectional": False, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^(-+\.+-*>|={2,}>|-{2,}>)", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("="), "bidirectional": False, "undirected": False, "label": None}
        m = re.match(r"^(-+\.+-+|={3,}|-{3,})\s*\|([^|]*)\|", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("="), "bidirectional": False, "undirected": True, "label": _unquote(m.group(2))}
        m = re.match(r"^--\s+([^->\n]+?)\s+---", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": False, "bidirectional": False, "undirected": True, "label": _unquote(m.group(1))}
        m = re.match(r"^==\s+([^=>\n]+?)\s+===", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": True, "bidirectional": False, "undirected": True, "label": _unquote(m.group(1))}
        m = re.match(r"^-\.(?!-)\s*([^\n]+?)\s*\.-", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": True, "highlight": False, "bidirectional": False, "undirected": True, "label": _unquote(m.group(1))}
        m = re.match(r"^(-+\.+-+|={3,}|-{3,})", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": "." in m.group(1), "highlight": m.group(1).startswith("="), "bidirectional": False, "undirected": True, "label": None}
        return None

    while i < n:
        ch = line[i]
        if quote:
            buf.append(ch)
            if ch == "\\" and quote == '"' and i + 1 < n:
                i += 1
                buf.append(line[i])
            elif ch == quote:
                quote = None
            i += 1
            continue
        if ch == '"' or (ch == "'" and bracket == 0):
            quote = ch
            buf.append(ch)
            i += 1
            continue
        if ch in "[({":
            bracket += 1
            buf.append(ch)
            i += 1
            continue
        if ch in "])}":
            bracket = max(0, bracket - 1)
            buf.append(ch)
            i += 1
            continue
        if bracket == 0 and ch in "-=<ox~":
            conn = match_conn(i)
            if conn and conn.get("unsupported"):
                return None
            text = "".join(buf).strip()
            if conn and text:
                tokens.append(("node", text))
                tokens.append(("edge", conn))
                buf = []
                i += conn["len"]
                continue
        buf.append(ch)
        i += 1
    if quote or bracket != 0:
        return None
    tail = "".join(buf).strip()
    if tail:
        tokens.append(("node", tail))
    return tokens


def _normalize_flow_statements(lines):
    joined, pending, quote, bracket = [], "", None, 0

    def scan(s):
        nonlocal quote, bracket
        i, n = 0, len(s)
        while i < n:
            ch = s[i]
            if quote:
                if ch == "\\" and quote == '"' and i + 1 < n:
                    i += 2
                    continue
                if ch == quote:
                    quote = None
            elif ch == '"':
                quote = '"'
            elif ch in "[({":
                bracket += 1
            elif ch in "])}":
                bracket = max(0, bracket - 1)
            i += 1

    for raw in lines:
        t = raw.strip()
        if not pending:
            if not t or t.startswith("%%"):
                continue
            pending = t
            scan(t)
        else:
            pending += "<br/>" + t
            scan(t)
        if not quote and bracket == 0:
            joined.append(pending)
            pending = ""
    if pending:
        joined.append(pending)

    out = []
    for stmt in joined:
        buf, q, b, in_pipe = [], None, 0, False
        i, n = 0, len(stmt)
        while i < n:
            ch = stmt[i]
            if q:
                buf.append(ch)
                if ch == "\\" and q == '"' and i + 1 < n:
                    i += 1
                    buf.append(stmt[i])
                elif ch == q:
                    q = None
                i += 1
                continue
            if ch == '"':
                q = '"'
                buf.append(ch)
            elif ch == "|" and b == 0:
                in_pipe = not in_pipe
                buf.append(ch)
            elif ch in "[({":
                b += 1
                buf.append(ch)
            elif ch in "])}":
                b = max(0, b - 1)
                buf.append(ch)
            elif ch == ";" and b == 0 and not in_pipe:
                cur = "".join(buf)
                if re.search(r"(?:&|#)(?:#?\d+|#?x[0-9a-f]+|[a-z]+)$", cur, re.I):
                    buf.append(ch)
                else:
                    if cur.strip():
                        out.append(cur.strip())
                    buf = []
            else:
                buf.append(ch)
            i += 1
        tail = "".join(buf).strip()
        if tail:
            out.append(tail)
    return out


def _parse_flowchart(lines, direction):
    upper = direction.upper()
    if upper not in _FLOW_SUPPORTED_DIRS:
        return None
    d = "TB" if upper in ("TD", "TB") else upper
    nodes_map = {}
    edges = []
    group_stack = []
    groups = []
    all_subgraphs = []
    highlighted = set()
    styled_ids = set()
    transparent_classes = set()
    transparent_ids = set()
    class_assignments = []
    node_hrefs = {}
    explicit_node_ids = set()

    def is_transparent_style(css):
        return bool(re.search(r"fill\s*:\s*none\b", css, re.I) and re.search(r"(?:stroke\s*:\s*none\b|stroke-width\s*:\s*0(?:px)?\b)", css, re.I))

    def ensure_node(parsed):
        if not parsed:
            return None
        nid = parsed["id"]
        if parsed["explicit"]:
            explicit_node_ids.add(nid)
        if nid in nodes_map:
            nd = nodes_map[nid]
            if parsed["explicit"]:
                nd["title"] = parsed["title"]
                if parsed["note"]:
                    nd["note"] = parsed["note"]
                if parsed.get("shape"):
                    nd["shape"] = parsed["shape"]
            if "group" not in nd and group_stack:
                nd["group"] = group_stack[-1]["id"]
            return nd
        nd = {"id": nid, "title": parsed["title"]}
        if parsed["note"]:
            nd["note"] = parsed["note"]
        if parsed.get("shape"):
            nd["shape"] = parsed["shape"]
        if group_stack:
            nd["group"] = group_stack[-1]["id"]
        nodes_map[nid] = nd
        return nd

    for raw in _normalize_flow_statements(lines):
        line = raw.strip().rstrip(";").strip()
        if not line or line.startswith("%%"):
            continue
        if re.match(r"^(?:linkStyle|accTitle|accDescr)\b", line, re.I):
            continue
        cdm = re.match(r"^classDef\s+([A-Za-z0-9_-]+)\s+(.+)$", line, re.I)
        if cdm:
            if is_transparent_style(cdm.group(2)):
                transparent_classes.add(cdm.group(1))
            continue
        if re.match(r"^classDef\b", line, re.I):
            continue
        dir_m = re.match(r"^direction\s+(LR|RL|TB|TD|BT)\b", line, re.I)
        if dir_m:
            sub_dir = "TB" if dir_m.group(1).upper() == "TD" else dir_m.group(1).upper()
            if group_stack:
                group_stack[-1]["direction"] = sub_dir
            continue
        click_m = re.match(r'^click\s+([A-Za-z0-9_.-]+)\s+(?:href\s+)?"([^"]+)"', line, re.I)
        if click_m:
            node_hrefs[click_m.group(1)] = click_m.group(2)
            continue
        if re.match(r"^click\b", line, re.I):
            continue
        sm = re.match(r"^style\s+([A-Za-z0-9_.-]+)\s+(.+)$", line, re.I)
        if sm:
            if is_transparent_style(sm.group(2)):
                transparent_ids.add(sm.group(1))
            else:
                styled_ids.add(sm.group(1))
            continue
        if re.match(r"^style\b", line, re.I):
            continue
        cm = re.match(r"^class\s+([A-Za-z0-9_,.-]+)\s+(\S+)", line, re.I)
        if cm:
            class_assignments.append(([nid.strip() for nid in cm.group(1).split(",") if nid.strip()], cm.group(2)))
            continue
        sub = re.match(r"^subgraph\s+(.+)$", line, re.I)
        if sub:
            rest = sub.group(1).strip()
            idm = re.match(r"^([A-Za-z0-9_.-]+)\s*\[([\s\S]*)\]$", rest)
            if idm:
                gid, gtitle = idm.group(1), _unquote(idm.group(2)).strip()
            elif re.match(r"^[A-Za-z0-9_.-]+$", rest):
                gid, gtitle = rest, rest
            else:
                gid, gtitle = f"g-{len(all_subgraphs) + 1}", _unquote(rest).strip()
            grp = {"id": gid, "title": gtitle}
            if group_stack:
                grp["parent"] = group_stack[-1]["id"]
            all_subgraphs.append(grp)
            groups.append(grp)
            group_stack.append(grp)
            continue
        if re.match(r"^end$", line, re.I):
            if not group_stack:
                return None
            group_stack.pop()
            continue

        chain = _split_edge_chain(line)
        if chain is None:
            return None
        if len(chain) >= 2 and len(chain) % 2 == 0:
            return None
        if len(chain) >= 3:
            for i in range(0, len(chain) - 2, 2):
                lk, lv = chain[i]
                ek, ev = chain[i + 1]
                rk, rv = chain[i + 2]
                if lk != "node" or ek != "edge" or rk != "node":
                    return None
                left_nodes = [ensure_node(_parse_node_token(s)) for s in _split_top_level_amp(lv)]
                right_nodes = [ensure_node(_parse_node_token(s)) for s in _split_top_level_amp(rv)]
                if any(x is None for x in left_nodes) or any(x is None for x in right_nodes):
                    return None
                for a in left_nodes:
                    for b in right_nodes:
                        ed = {"from": a["id"], "to": b["id"]}
                        if ev["label"]:
                            ed["label"] = ev["label"]
                        if ev["fallback"]:
                            ed["fallback"] = True
                        if ev["highlight"]:
                            ed["highlight"] = True
                        if ev["bidirectional"]:
                            ed["bidirectional"] = True
                        if ev.get("reverse"):
                            ed["reverse"] = True
                        if ev["undirected"]:
                            ed["undirected"] = True
                        if ev.get("invisible"):
                            ed["invisible"] = True
                        edges.append(ed)
            continue
        single = _parse_node_token(line)
        if not single:
            return None
        ensure_node(single)

    if group_stack:
        return None
    for id_list, cls in class_assignments:
        if cls in transparent_classes or cls.lower() == "transparent":
            transparent_ids.update(id_list)
        elif re.search(r"hi|accent|primary|active", cls, re.I):
            highlighted.update(id_list)

    group_by_id = {g["id"]: g for g in groups}

    def has_descendant_node(gid):
        for nd in nodes_map.values():
            if nd["id"] == gid:
                continue
            cur = nd.get("group")
            seen = set()
            while cur and cur not in seen:
                if cur == gid:
                    return True
                seen.add(cur)
                cur = group_by_id.get(cur, {}).get("parent")
        return False

    for grp in groups:
        if grp["id"] in transparent_ids:
            grp["transparent"] = True
        dup = nodes_map.get(grp["id"])
        if dup and has_descendant_node(grp["id"]) and (grp["id"] not in explicit_node_ids or dup["title"] == grp["title"] or not grp["title"]):
            if not grp["title"] and dup["title"]:
                grp["title"] = dup["title"]
            del nodes_map[grp["id"]]

    active_groups = [g for g in groups if has_descendant_node(g["id"])]
    nodes = list(nodes_map.values())
    if len(nodes) == 1 and not edges and len(all_subgraphs) >= 2:
        layers = [{"id": g["id"], "title": g["title"]} for g in all_subgraphs] + [{**nodes[0], "highlight": True}]
        return {"type": "stack", "label": f"Layered stack ({len(layers)} layers).", "layers": layers}
    if len(nodes) < 2 or len(nodes) > MAX_GRAPH_NODES or (not edges and not active_groups):
        return None
    node_style_count = sum(1 for nd in nodes if nd["id"] in styled_ids)
    apply_selective_styles = 0 < node_style_count < len(nodes)
    for nd in nodes:
        if nd["id"] in highlighted or (apply_selective_styles and nd["id"] in styled_ids):
            nd["highlight"] = True
        if nd["id"] in node_hrefs:
            nd["href"] = node_hrefs[nd["id"]]
    out = {
        "type": "graph",
        "label": f"Diagram with {len(nodes)} nodes and {len(edges)} connections.",
        "direction": d,
        "nodes": nodes,
        "edges": edges,
    }
    if active_groups:
        out["groups"] = active_groups
    return out


def _parse_sequence(lines):
    actors = {}
    messages = []
    frames = []
    frame_stack = []
    box_depth = 0
    numbered = False
    seq_title = ""
    arrow_re = re.compile(r"<<-->>|<<->>|<<--|<<-|-->>|--\)|--x|-->|->>|-\)|-x|->")

    def ensure_actor(aid, alias=None):
        cid = aid.strip()
        if not cid or re.search(r"[:;<>]", cid):
            return None
        if cid in actors:
            if alias:
                title, note = _split_title_note(alias)
                actors[cid]["title"] = title or cid
                if note:
                    actors[cid]["note"] = note
            return actors[cid]
        title, note = _split_title_note(alias or cid)
        a = {"id": cid, "title": title or cid}
        if note:
            a["note"] = note
        actors[cid] = a
        return a

    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        if re.match(r"^autonumber$", line, re.I):
            numbered = True
            continue
        has_arrow = bool(arrow_re.search(line))
        if not has_arrow:
            tm = re.match(r"^title\s*:\s*(.+)$|^title\s+(.+)$", line, re.I)
            if tm:
                seq_title = _unquote(tm.group(1) or tm.group(2))
                continue
            if re.match(r"^(?:activate|deactivate|accTitle|accDescr|link|links|properties|details|destroy|classDef|class|style)\b", line, re.I):
                continue
            if re.match(r"^box(?:\s+|$)", line, re.I):
                box_depth += 1
                continue
            fm = re.match(r"^(alt|opt|loop|par|critical|break|rect)(?:\s+(.*))?$", line, re.I)
            if fm:
                frame_stack.append({
                    "kind": fm.group(1).lower(),
                    "label": _unquote((fm.group(2) or "").strip()),
                    "start": len(messages),
                    "dividers": [],
                })
                continue
            dm = re.match(r"^(else|and|option)(?:\s+(.*))?$", line, re.I)
            if dm:
                if frame_stack:
                    frame_stack[-1]["dividers"].append({"index": len(messages), "label": _unquote((dm.group(2) or "").strip())})
                continue
            if re.match(r"^end$", line, re.I):
                if frame_stack:
                    fr = frame_stack.pop()
                    if len(messages) > fr["start"]:
                        fr["end"] = len(messages) - 1
                        frames.append(fr)
                    continue
                if box_depth > 0:
                    box_depth -= 1
                    continue
                return None
        nm = re.match(r"^Note\s+(over|left\s+of|right\s+of)\s+([^:]+)\s*:\s*(.+)$", line, re.I)
        if nm:
            pos_raw = nm.group(1).lower()
            position = "left" if pos_raw.startswith("left") else ("right" if pos_raw.startswith("right") else "over")
            actor_ids = [s.strip() for s in nm.group(2).split(",") if s.strip()]
            if len(actor_ids) < 1 or len(actor_ids) > 2:
                return None
            if position != "over" and len(actor_ids) != 1:
                return None
            note_text = _unquote(re.sub(r"<br\s*/?>", " · ", nm.group(3).strip(), flags=re.I).replace("\\n", " · "))
            if not note_text:
                return None
            for aid in actor_ids:
                if not ensure_actor(aid):
                    return None
            messages.append({"kind": "note", "position": position, "actors": actor_ids, "from": actor_ids[0], "to": actor_ids[-1], "label": note_text})
            continue
        pm = re.match(r"^(?:create\s+)?(?:participant|actor|boundary|control|entity|database|collections|queue)\s+(.+?)(?:\s+as\s+(.+))?$", line, re.I)
        if pm:
            if not ensure_actor(pm.group(1), pm.group(2)):
                return None
            continue
        mm = re.match(r"^([^:>-]+?)\s*(<<-->>|<<->>|<<--|<<-|-->>|--\)|--x|-->|->>|-\)|-x|->)([+-]?)\s*([^:+-][^:]*?)\s*:\s*(.*)$", line)
        if mm:
            fr, arrow, to = mm.group(1).strip(), mm.group(2), mm.group(4).strip()
            lbl = _unquote(mm.group(5))
            if not ensure_actor(fr) or not ensure_actor(to):
                return None
            msg = {"from": fr, "to": to, "label": lbl}
            if arrow.startswith("--") or arrow.startswith("<<--") or arrow.endswith("x"):
                msg["fallback"] = True
            if arrow in ("<<->>", "<<-->>"):
                msg["bidirectional"] = True
            elif arrow in ("<<-", "<<--"):
                msg["reverse"] = True
            messages.append(msg)
            continue
        return None

    if frame_stack or box_depth > 0:
        return None
    actor_list = list(actors.values())
    if len(actor_list) < 2 or len(actor_list) > MAX_SEQ_ACTORS or not messages:
        return None
    actor_list[len(actor_list) // 2]["highlight"] = True
    out = {
        "type": "sequence",
        "label": seq_title or f"Sequence across {', '.join(a['title'] for a in actor_list)}.",
        "actors": actor_list,
        "messages": messages,
    }
    if seq_title:
        out["eyebrow"] = seq_title
    if numbered:
        out["numbered"] = True
    if frames:
        out["frames"] = frames
    return out


def _parse_state_diagram(lines):
    nodes = {}
    edges = []
    group_stack = []
    groups = []
    start_seen, end_seen = 0, 0
    direction = "TB"

    def ensure_state(sid, title=None):
        cid = sid.strip()
        if cid == "[*]":
            return None
        if cid in nodes:
            if title:
                nodes[cid]["title"] = title
            return nodes[cid]
        nd = {"id": cid, "title": title or cid}
        if group_stack:
            nd["group"] = group_stack[-1]["id"]
        nodes[cid] = nd
        return nd

    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        dm = re.match(r"^direction\s+(LR|RL|TB|TD|BT)$", line, re.I)
        if dm:
            u = dm.group(1).upper()
            direction = "TB" if u == "TD" else u
            continue
        if re.match(r"^(?:note|end\s+note|classDef|class|style|accTitle|accDescr)\b", line, re.I):
            continue
        if line == "}":
            if group_stack:
                group_stack.pop()
            continue
        chm = re.match(r"^state\s+([A-Za-z0-9_.-]+)\s+<<(choice|fork|join)>>$", line, re.I)
        if chm:
            st = ensure_state(chm.group(1))
            if st and chm.group(2).lower() == "choice":
                st["shape"] = "diamond"
            continue
        sm = re.match(r'^state\s+(?:"([^"]+)"\s+as\s+)?([A-Za-z0-9_.-]+)\s*\{$', line, re.I)
        if sm:
            grp = {"id": sm.group(2), "title": _unquote(sm.group(1) or sm.group(2))}
            if not group_stack:
                groups.append(grp)
            group_stack.append(grp)
            continue
        sd = re.match(r'^state\s+"([^"]+)"\s+as\s+([A-Za-z0-9_.-]+)', line, re.I)
        if sd:
            ensure_state(sd.group(2), _unquote(sd.group(1)))
            continue
        tr = re.match(r"^(\[\*\]|[A-Za-z0-9_.-]+)\s*-->\s*(\[\*\]|[A-Za-z0-9_.-]+)(?:\s*:\s*(.+))?$", line)
        if tr:
            fr, to = tr.group(1), tr.group(2)
            lbl = _unquote(tr.group(3)) if tr.group(3) else None
            if fr == "[*]":
                start_seen += 1
                fr = "__start__"
                nodes.setdefault("__start__", {"id": "__start__", "title": "Start", "highlight": True})
            else:
                ensure_state(fr)
            if to == "[*]":
                end_seen += 1
                to = "__end__"
                nodes.setdefault("__end__", {"id": "__end__", "title": "End"})
            else:
                ensure_state(to)
            ed = {"from": fr, "to": to}
            if lbl:
                ed["label"] = lbl
            edges.append(ed)
            continue
        desc = re.match(r"^([A-Za-z0-9_.-]+)\s*:\s*(.+)$", line)
        if desc:
            nd = ensure_state(desc.group(1))
            dtxt = _unquote(desc.group(2))
            if nd and dtxt:
                nd["note"] = f"{nd['note']} · {dtxt}" if nd.get("note") else dtxt
            continue

    for grp in groups:
        has_child = any(nd["id"] != grp["id"] and nd.get("group") == grp["id"] for nd in nodes.values())
        if has_child and grp["id"] in nodes:
            nodes.pop(grp["id"], None)
    node_list = list(nodes.values())
    if len(node_list) < 2 or len(node_list) > MAX_GRAPH_NODES or not edges:
        return None
    out = {"type": "graph", "label": f"State diagram ({len(node_list)} states)", "direction": direction, "nodes": node_list, "edges": edges}
    if groups:
        out["groups"] = groups
    return out


def _parse_timeline(lines):
    title = ""
    current_section = ""
    steps = []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        sm = re.match(r"^section\s+(.+)$", line, re.I)
        if sm:
            current_section = _unquote(sm.group(1))
            continue
        if ":" in line:
            parts = [p.strip() for p in line.split(":")]
            period = parts[0]
            events = [p for p in parts[1:] if p]
            if not period and steps:
                steps[-1]["note"] = f"{steps[-1]['note']} · {' · '.join(events)}" if steps[-1].get("note") else " · ".join(events)
            elif period:
                steps.append({"id": f"t-{len(steps) + 1}", "time": period, "title": events[0] if events else period, "note": " · ".join(events[1:]) or current_section or None})
    if not steps:
        return None
    return {"type": "timeline", "label": title or "Timeline", "steps": steps}


def _parse_zenuml(lines):
    actors = {}
    messages = []

    def ensure_actor(aid):
        cid = re.sub(r"[^A-Za-z0-9_.-]", "", aid)
        if not cid:
            return None
        actors.setdefault(cid, {"id": cid, "title": cid})
        return actors[cid]

    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("//") or line.startswith("%%") or line in ("{", "}"):
            continue
        am = re.match(r"^(?:@\w+\s+)?([A-Za-z0-9_.-]+)$", line)
        if am and not line.startswith("return"):
            ensure_actor(am.group(1))
            continue
        abm = re.match(r"^([A-Za-z0-9_.-]+)\s*->\s*([A-Za-z0-9_.-]+)\s*(?::\s*([^{]+?)\s*)?\{$", line)
        if abm:
            ensure_actor(abm.group(1))
            ensure_actor(abm.group(2))
            messages.append({"from": abm.group(1), "to": abm.group(2), "label": _unquote(abm.group(3) or "call")})
            continue
        cm = re.match(r"^([A-Za-z0-9_.-]+)\s*(->|-->)\s*([A-Za-z0-9_.-]+)\s*(?:\.|:)\s*(.+)$", line)
        if cm:
            ensure_actor(cm.group(1))
            ensure_actor(cm.group(3))
            msg = {"from": cm.group(1), "to": cm.group(3), "label": _unquote(re.sub(r"[;\s]*\{?$", "", cm.group(4)))}
            if cm.group(2) == "-->":
                msg["fallback"] = True
            messages.append(msg)
            continue
        dm = re.match(r"^(?:([A-Za-z0-9_.-]+)\s*=\s*)?([A-Za-z0-9_.-]+)\.([A-Za-z0-9_.-]+\([^)]*\))", line)
        if dm:
            caller = list(actors.keys())[0] if actors else "Client"
            ensure_actor(caller)
            ensure_actor(dm.group(2))
            messages.append({"from": caller, "to": dm.group(2), "label": dm.group(3)})
            continue
        rm = re.match(r"^return\s+(.+)$", line, re.I)
        if rm and messages:
            last = messages[-1]
            messages.append({"from": last["to"], "to": last["from"], "label": rm.group(1).strip(), "fallback": True})

    actor_list = list(actors.values())
    if len(actor_list) < 2 or not messages:
        return None
    return {"type": "sequence", "label": "ZenUML Sequence", "actors": actor_list, "messages": messages}


def _parse_pie(lines, header):
    title = ""
    show_data = bool(re.search(r"\bshowData\b", header, re.I))
    hm = re.search(r"\btitle\s+(.+)$", header, re.I)
    if hm:
        title = _unquote(hm.group(1))
    slices = []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        sm = re.match(r'^"([^"]+)"\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*$', line)
        if sm:
            val = float(sm.group(2))
            if val > 0:
                slices.append({"title": _unquote(sm.group(1)), "value": val})
    if not slices:
        return None
    return {"type": "pie", "label": title or "Pie Chart", "title": title, "showData": show_data, "slices": slices}


def _parse_xychart(lines, header):
    title = ""
    horizontal = bool(re.search(r"\bhorizontal\b", header, re.I))
    x_label, y_label = "", ""
    x_categories, y_range, series = [], None, []

    def split_list(raw):
        return [_unquote(p) for p in re.findall(r'"[^"]*"|\'[^\']*\'|[^,\s]+', raw) if _unquote(p)]

    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        xm = re.match(r'^x-axis\s+(?:"([^"]+)"\s+)?\[([^\]]+)\]$', line, re.I)
        if xm:
            if xm.group(1):
                x_label = xm.group(1)
            x_categories = split_list(xm.group(2))
            continue
        xr = re.match(r'^x-axis\s+(?:"([^"]+)"\s+)?(-?[0-9.]+)\s*-->\s*(-?[0-9.]+)$', line, re.I)
        if xr:
            if xr.group(1):
                x_label = xr.group(1)
            continue
        ym = re.match(r'^y-axis\s+(?:"([^"]+)"\s*)?(?:(-?[0-9.]+)\s*-->\s*(-?[0-9.]+))?$', line, re.I)
        if ym:
            if ym.group(1):
                y_label = ym.group(1)
            if ym.group(2) is not None and ym.group(3) is not None:
                y_range = [float(ym.group(2)), float(ym.group(3))]
            continue
        sm = re.match(r'^(bar|line)\s+(?:"([^"]+)"\s+)?\[([^\]]+)\]$', line, re.I)
        if sm:
            vals = [float(v) for v in split_list(sm.group(3))]
            if vals:
                series.append({"kind": sm.group(1).lower(), "title": sm.group(2) or sm.group(1).lower(), "values": vals})
    if not series:
        return None
    if not x_categories:
        x_categories = [str(i + 1) for i in range(len(series[0]["values"]))]
    return {"type": "xychart", "label": title or "XY Chart", "title": title, "horizontal": horizontal, "xLabel": x_label, "yLabel": y_label, "xCategories": x_categories, "yRange": y_range, "series": series}


def _parse_gantt(lines):
    title, section = "", "Schedule"
    tasks = []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        sm = re.match(r"^section\s+(.+)$", line, re.I)
        if sm:
            section = _unquote(sm.group(1))
            continue
        if re.match(r"^(?:dateFormat|axisFormat|excludes|includes|todayMarker|tickInterval|weekday)\b", line, re.I):
            continue
        if ":" in line:
            name, rest = line.split(":", 1)
            if name.strip():
                tasks.append({"id": f"task-{len(tasks) + 1}", "title": name.strip(), "section": section, "start": len(tasks), "duration": 2, "raw": rest.strip()})
    if not tasks:
        return None
    return {"type": "gantt", "label": title or "Gantt Chart", "title": title, "tasks": tasks}


def _parse_journey(lines):
    title, section = "", "Journey"
    steps = []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        sm = re.match(r"^section\s+(.+)$", line, re.I)
        if sm:
            section = _unquote(sm.group(1))
            continue
        jm = re.match(r"^([^:]+):\s*([1-5])(?:\s*:\s*(.*))?$", line)
        if jm:
            actors = [a.strip() for a in (jm.group(3) or "").split(",") if a.strip()]
            steps.append({"title": jm.group(1).strip(), "score": int(jm.group(2)), "section": section, "actors": actors})
    if not steps:
        return None
    return {"type": "journey", "label": title or "User Journey", "title": title, "steps": steps}


def _parse_quadrant(lines):
    title = ""
    x_axis, y_axis = ["Low", "High"], ["Low", "High"]
    quadrants = ["Q1", "Q2", "Q3", "Q4"]
    points = []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        xm = re.match(r"^x-axis\s+(.+?)\s*-->\s*(.+)$", line, re.I)
        if xm:
            x_axis = [xm.group(1).strip(), xm.group(2).strip()]
            continue
        ym = re.match(r"^y-axis\s+(.+?)\s*-->\s*(.+)$", line, re.I)
        if ym:
            y_axis = [ym.group(1).strip(), ym.group(2).strip()]
            continue
        qm = re.match(r"^quadrant-([1-4])\s+(.+)$", line, re.I)
        if qm:
            quadrants[int(qm.group(1)) - 1] = qm.group(2).strip()
            continue
        pm = re.match(r"^([^:]+):\s*\[\s*([0-9.]+)\s*,\s*([0-9.]+)\s*\]", line)
        if pm:
            points.append({"title": _unquote(pm.group(1)), "x": float(pm.group(2)), "y": float(pm.group(3))})
    if not points:
        return None
    return {"type": "quadrant", "label": title or "Quadrant Chart", "title": title, "xAxis": x_axis, "yAxis": y_axis, "quadrants": quadrants, "points": points}


def _parse_packet(lines):
    title = ""
    fields = []
    cursor = 0
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        rm = re.match(r"^(\d+)\s*-\s*(\d+)\s*:\s*(.+)$", line)
        if rm:
            s, e = int(rm.group(1)), int(rm.group(2))
            fields.append({"start": s, "end": e, "title": _unquote(rm.group(3))})
            cursor = e + 1
            continue
        pm = re.match(r"^\+(\d+)\s*:\s*(.+)$", line)
        if pm:
            ln = int(pm.group(1))
            fields.append({"start": cursor, "end": cursor + ln - 1, "title": _unquote(pm.group(2))})
            cursor += ln
            continue
        sm = re.match(r"^(\d+)\s*:\s*(.+)$", line)
        if sm:
            b = int(sm.group(1))
            fields.append({"start": b, "end": b, "title": _unquote(sm.group(2))})
            cursor = b + 1
    if not fields:
        return None
    return {"type": "packet", "label": title or "Packet Diagram", "title": title, "fields": fields}


def _parse_radar(lines):
    title = ""
    axes, curves = [], []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        am = re.match(r"^axis\s+(.+)$", line, re.I)
        if am:
            for part in am.group(1).split(","):
                pm = re.match(r'^([A-Za-z0-9_.-]+)(?:\["([^"]+)"\]|\[([^\]]+)\])?$', part.strip())
                if pm:
                    axes.append({"id": pm.group(1), "label": pm.group(2) or pm.group(3) or pm.group(1)})
            continue
        cm = re.match(r'^curve\s+([A-Za-z0-9_.-]+)(?:\["([^"]+)"\]|\[([^\]]+)\])?\s*\{([^}]+)\}', line, re.I)
        if cm:
            inner = cm.group(4).strip()
            if ":" in inner:
                kv_map = {}
                for p in inner.split(","):
                    kv = re.match(r"^([A-Za-z0-9_.-]+)\s*:\s*(-?[0-9]+(?:\.[0-9]+)?)$", p.strip())
                    if kv:
                        kv_map[kv.group(1)] = float(kv.group(2))
                vals = [kv_map.get(ax["id"], 0.0) for ax in axes] if kv_map else []
            else:
                vals = [float(x.strip()) for x in inner.split(",") if re.match(r"^-?[0-9.]+$", x.strip())]
            if vals:
                curves.append({"id": cm.group(1), "title": cm.group(2) or cm.group(3) or cm.group(1), "values": vals})
    if len(axes) < 3 or not curves:
        return None
    return {"type": "radar", "label": title or "Radar Chart", "title": title, "axes": axes, "curves": curves}


def _parse_treemap(lines):
    items = []
    for raw in lines:
        if not raw.strip() or raw.strip().startswith("%%"):
            continue
        lm = re.match(r'^"([^"]+)"\s*:\s*([0-9]+(?:\.[0-9]+)?)\s*$', raw.strip())
        if lm:
            items.append({"title": _unquote(lm.group(1)), "value": float(lm.group(2))})
    if not items:
        return None
    return {"type": "treemap", "label": "Treemap", "items": items}


def _parse_sankey(lines):
    links = []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        parts = [p.strip() for p in line.split(",")]
        if len(parts) >= 3:
            try:
                val = float(parts[2])
            except ValueError:
                continue
            if val > 0:
                links.append({"from": _unquote(parts[0]), "to": _unquote(parts[1]), "value": val})
    if not links:
        return None
    return {"type": "sankey", "label": "Sankey Diagram", "links": links}


def _parse_venn(lines):
    title, sets, overlaps = "", [], []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        sm = re.match(
            r'^set\s+([A-Za-z0-9_.-]+)(?:\s*\["([^"]+)"\]|\s*\[([^\]]+)\]|\s+"([^"]+)"(?:\s*\[([^\]]+)\])?)?(?:\s*:\s*([0-9.]+))?',
            line,
            re.I,
        )
        if sm:
            title_val = sm.group(2) or sm.group(4) or sm.group(3) or sm.group(1)
            size_val = float(sm.group(6)) if sm.group(6) else 10.0
            if not sm.group(6) and sm.group(5):
                nums = [float(n.strip()) for n in sm.group(5).split(",") if re.match(r"^[0-9.]+$", n.strip())]
                if nums:
                    size_val = nums[-1]
            sets.append({"id": sm.group(1), "title": _unquote(title_val), "size": size_val})
            continue
        um = re.match(
            r'^(?:union|intersection)\s+([A-Za-z0-9_,.\s-]+?)(?:\s*\["([^"]+)"\]|\s*\[([^\]]+)\]|\s+"([^"]+)"(?:\s*\[([^\]]+)\])?)?(?:\s*:\s*([0-9.]+))?$',
            line,
            re.I,
        )
        if um:
            ids = [s.strip() for s in re.split(r"[\s,]+", um.group(1)) if s.strip()]
            title_val = um.group(2) or um.group(4) or um.group(3) or ""
            size_val = float(um.group(6)) if um.group(6) else 3.0
            if not um.group(6) and um.group(5):
                nums = [float(n.strip()) for n in um.group(5).split(",") if re.match(r"^[0-9.]+$", n.strip())]
                if nums:
                    size_val = nums[-1]
            if len(ids) >= 2:
                overlaps.append({"sets": ids, "label": _unquote(title_val), "size": size_val})
    if len(sets) < 2:
        return None
    return {"type": "venn", "label": title or "Venn Diagram", "title": title, "sets": sets, "overlaps": overlaps}


def _parse_class_diagram(lines):
    classes = {}
    relations = []
    cur = None

    def ensure_cls(cid, label=None):
        classes.setdefault(cid, {"id": cid, "title": label or cid, "stereotype": "", "members": []})
        return classes[cid]

    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%") or re.match(r"^(?:direction|namespace|note|accTitle|accDescr)\b", line, re.I):
            continue
        if line == "}":
            cur = None
            continue
        if cur:
            st = re.match(r"^<<([^>]+)>>$", line)
            if st:
                cur["stereotype"] = st.group(1).strip()
            else:
                cur["members"].append(line)
            continue
        cm = re.match(r'^class\s+([A-Za-z0-9_~.-]+)(?:\s*\["([^"]+)"\])?\s*(\{)?$', line)
        if cm:
            c = ensure_cls(cm.group(1), cm.group(2))
            if cm.group(3):
                cur = c
            continue
        rm = re.match(r'^([A-Za-z0-9_~.-]+)\s*(?:"[^"]*"\s*)?(<\|--|--\|>|<\|\.\.|\.\.\|>|\*--|--\*|o--|--o|<--|-->|--|\.\.>|\.\.)\s*(?:"[^"]*"\s*)?([A-Za-z0-9_~.-]+)(?:\s*:\s*(.+))?$', line)
        if rm:
            ensure_cls(rm.group(1))
            ensure_cls(rm.group(3))
            relations.append({"from": rm.group(1), "to": rm.group(3), "kind": rm.group(2), "label": (rm.group(4) or "").strip()})
            continue
        mm = re.match(r"^([A-Za-z0-9_~.-]+)\s*:\s*(.+)$", line)
        if mm:
            ensure_cls(mm.group(1))["members"].append(mm.group(2).strip())

    cls_list = list(classes.values())
    if not cls_list:
        return None
    return {"type": "class", "label": f"Class diagram ({len(cls_list)} classes)", "classes": cls_list, "relations": relations}


def _parse_er_diagram(lines):
    entities = {}
    relations = []
    cur = None

    def ensure_ent(eid):
        entities.setdefault(eid, {"id": eid, "title": eid, "attributes": []})
        return entities[eid]

    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%") or re.match(r"^(?:direction|accTitle|accDescr)\b", line, re.I):
            continue
        if line == "}":
            cur = None
            continue
        if cur:
            cur["attributes"].append(line)
            continue
        em = re.match(r'^(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*\{$', line)
        if em:
            cur = ensure_ent(em.group(1) or em.group(2))
            continue
        rm = re.match(r'^(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s+([|o}{]{2})(--|\.\.)([|o}{]{2})\s+(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*:\s*(.+)$', line)
        if rm:
            left, right = rm.group(1) or rm.group(2), rm.group(6) or rm.group(7)
            ensure_ent(left)
            ensure_ent(right)
            relations.append({"from": left, "to": right, "label": _unquote(rm.group(8))})
            continue
        wm = re.match(r'^(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s+(1|one|only one|zero or one|one or more|zero or more|many|1\+|0\+|0\.\.1|1\.\.1)\s+(?:to|optionally to)\s+(1|one|only one|zero or one|one or more|zero or more|many|1\+|0\+|0\.\.1|1\.\.1)\s+(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*:\s*(.+)$', line, re.I)
        if wm:
            left, right = wm.group(1) or wm.group(2), wm.group(5) or wm.group(6)
            ensure_ent(left)
            ensure_ent(right)
            relations.append({"from": left, "to": right, "label": _unquote(wm.group(7))})

    ent_list = list(entities.values())
    if not ent_list:
        return None
    return {"type": "er", "label": f"ER diagram ({len(ent_list)} entities)", "entities": ent_list, "relations": relations}


def _parse_mindmap(lines):
    stack = []
    root = None
    for raw in lines:
        if not raw.strip() or raw.strip().startswith("%%"):
            continue
        indent = len(raw) - len(raw.lstrip(" \t"))
        text = raw.strip()
        m = re.match(
            r"^[A-Za-z0-9_.-]*(?:\(\(\(([\s\S]*?)\)\)\)|\(\(([\s\S]*?)\)\)|\)\)([\s\S]*?)\(\(|\)([\s\S]*?)\(|\(\[([\s\S]*?)\]\)|\{\{([\s\S]*?)\}\}|\[([\s\S]*?)\]|\(([\s\S]*?)\))$",
            text,
        )
        inner = next((g for g in m.groups() if g is not None), None) if m else None
        title = _unquote(inner if inner is not None else text)
        if not title or re.match(r"^::icon\(", title):
            continue
        node = {"title": title, "children": []}
        if not root:
            root = node
            stack = [(indent, node)]
            continue
        while len(stack) > 1 and stack[-1][0] >= indent:
            stack.pop()
        stack[-1][1]["children"].append(node)
        stack.append((indent, node))
    if not root:
        return None
    return {"type": "mindmap", "label": f"Mindmap: {root['title']}", "root": root}


def _parse_gitgraph(lines):
    commits = []
    branches = ["main"]
    cur_branch = "main"
    seq = 0
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        bm = re.match(r"^branch\s+(\S+)", line, re.I)
        if bm:
            name = _unquote(bm.group(1))
            if name not in branches:
                branches.append(name)
            cur_branch = name
            continue
        cm = re.match(r"^(?:checkout|switch)\s+(\S+)", line, re.I)
        if cm:
            cur_branch = _unquote(cm.group(1))
            continue
        mm = re.match(r"^merge\s+(\S+)", line, re.I)
        if mm:
            seq += 1
            commits.append({"id": f"merge-{seq}", "branch": cur_branch, "fromBranch": _unquote(mm.group(1)), "type": "MERGE"})
            continue
        if re.match(r"^commit\b", line, re.I):
            seq += 1
            idm = re.search(r'id:\s*"([^"]+)"', line, re.I)
            commits.append({"id": idm.group(1) if idm else f"c{seq}", "branch": cur_branch, "type": "NORMAL"})
    if not commits:
        return None
    return {"type": "gitgraph", "label": f"Git graph ({len(commits)} commits)", "branches": branches, "commits": commits}


def _parse_kanban(lines):
    columns = []
    cur = None
    for raw in lines:
        if not raw.strip() or raw.strip().startswith("%%"):
            continue
        indent = len(raw) - len(raw.lstrip(" \t"))
        text = re.sub(r"@\{[^}]*\}", "", raw.strip()).strip()
        m = re.match(r"^([A-Za-z0-9_.-]+)\s*\[([^\]]+)\]$", text)
        title = _unquote(m.group(2) if m else text)
        if not title:
            continue
        if indent <= 2 and (not cur or indent <= cur["_indent"]):
            cur = {"id": m.group(1) if m else f"col-{len(columns) + 1}", "title": title, "cards": [], "_indent": indent}
            columns.append(cur)
        elif cur:
            cur["cards"].append({"title": title})
    if not columns:
        return None
    return {"type": "kanban", "label": f"Kanban ({len(columns)} columns)", "columns": [{k: v for k, v in c.items() if k != "_indent"} for c in columns]}


def _parse_block(lines):
    columns = 3
    blocks, edges = [], []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%") or line in ("block", "end") or line.startswith("style "):
            continue
        cm = re.match(r"^columns\s+(\d+)$", line, re.I)
        if cm:
            columns = max(1, min(8, int(cm.group(1))))
            continue
        em = re.match(r"^([A-Za-z0-9_.-]+)\s*-->\s*([A-Za-z0-9_.-]+)$", line)
        if em:
            edges.append({"from": em.group(1), "to": em.group(2)})
            continue
        for tm in re.finditer(r'(space)(?::(\d+))?|([A-Za-z0-9_.-]+)(?:\["([^"]+)"\]|\[([^\]]+)\]|\("([^"]+)"\)|\(([^)]+)\))?(?::(\d+))?', line):
            if tm.group(1) == "space":
                blocks.append({"id": f"space-{len(blocks)}", "space": True, "span": int(tm.group(2) or 1)})
            elif tm.group(3):
                blocks.append({"id": tm.group(3), "title": _unquote(tm.group(4) or tm.group(5) or tm.group(6) or tm.group(7) or tm.group(3)), "span": int(tm.group(8) or 1)})
    if not blocks:
        return None
    return {"type": "block", "label": "Block Diagram", "columns": columns, "blocks": blocks, "edges": edges}


def _parse_architecture(lines):
    nodes, edges, groups = {}, [], []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        gm = re.match(r"^group\s+([A-Za-z0-9_.-]+)(?:\([^)]*\))?(?:\[([^\]]+)\])?", line, re.I)
        if gm:
            groups.append({"id": gm.group(1), "title": _unquote(gm.group(2) or gm.group(1))})
            continue
        sm = re.match(r"^service\s+([A-Za-z0-9_.-]+)(?:\(([^)]*)\))?(?:\[([^\]]+)\])?(?:\s+in\s+([A-Za-z0-9_.-]+))?", line, re.I)
        if sm:
            nd = {"id": sm.group(1), "title": _unquote(sm.group(3) or sm.group(1))}
            if sm.group(2):
                nd["note"] = sm.group(2).strip()
            if sm.group(4):
                nd["group"] = sm.group(4)
            nodes[nd["id"]] = nd
            continue
        em = re.match(r"^([A-Za-z0-9_.-]+)(?:\s*:\s*[LRTB])?\s*(<--|<-->|-->|--)\s*(?:[LRTB]\s*:\s*)?([A-Za-z0-9_.-]+)$", line, re.I)
        if em:
            nodes.setdefault(em.group(1), {"id": em.group(1), "title": em.group(1)})
            nodes.setdefault(em.group(3), {"id": em.group(3), "title": em.group(3)})
            op = em.group(2)
            fr, to = (em.group(3), em.group(1)) if op == "<--" else (em.group(1), em.group(3))
            ed = {"from": fr, "to": to}
            if op == "<-->":
                ed["bidirectional"] = True
            elif op == "--":
                ed["undirected"] = True
            edges.append(ed)
    node_list = list(nodes.values())
    if len(node_list) < 2:
        return None
    out = {"type": "graph", "label": "Architecture Diagram", "direction": "LR", "nodes": node_list, "edges": edges}
    if groups:
        out["groups"] = groups
    return out


def _parse_c4(lines):
    title, nodes, edges, groups, group_stack = "", {}, [], [], []
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        tm = re.match(r"^title\s+(.+)$", line, re.I)
        if tm:
            title = _unquote(tm.group(1))
            continue
        if line == "}":
            if group_stack:
                group_stack.pop()
            continue
        bm = re.match(r"^(?:Boundary|System_Boundary|Enterprise_Boundary|Container_Boundary|Node|Deployment_Node)\s*\(([^)]+)\)\s*\{?", line, re.I)
        if bm:
            args = [_unquote(a) for a in bm.group(1).split(",")]
            grp = {"id": args[0], "title": args[1] if len(args) > 1 else args[0]}
            if not group_stack:
                groups.append(grp)
            group_stack.append(grp)
            continue
        rm = re.match(r"^Rel(?:_[A-Za-z]+)?\s*\(([^)]+)\)", line, re.I)
        if rm:
            args = [_unquote(a) for a in rm.group(1).split(",")]
            if len(args) >= 2:
                nodes.setdefault(args[0], {"id": args[0], "title": args[0]})
                nodes.setdefault(args[1], {"id": args[1], "title": args[1]})
                edges.append({"from": args[0], "to": args[1], "label": args[2] if len(args) > 2 else ""})
            continue
        nm = re.match(r"^(?:Person|Person_Ext|System|System_Ext|SystemDb|SystemDb_Ext|SystemQueue|Container|ContainerDb|ContainerQueue|Component|ComponentDb)\s*\(([^)]+)\)", line, re.I)
        if nm:
            args = [_unquote(a) for a in nm.group(1).split(",")]
            if args:
                nd = {"id": args[0], "title": args[1] if len(args) > 1 else args[0]}
                if len(args) > 2:
                    nd["note"] = args[2]
                if group_stack:
                    nd["group"] = group_stack[-1]["id"]
                nodes[args[0]] = nd
    node_list = list(nodes.values())
    if len(node_list) < 2:
        return None
    out = {"type": "graph", "label": title or "C4 Diagram", "direction": "TB", "nodes": node_list, "edges": edges}
    if groups:
        out["groups"] = groups
    return out


def _parse_requirement(lines):
    nodes, edges, cur = {}, [], None
    for raw in lines:
        line = raw.strip()
        if not line or line.startswith("%%"):
            continue
        if line == "}":
            cur = None
            continue
        if cur:
            continue
        bm = re.match(r'^(?:functionalRequirement|interfaceRequirement|performanceRequirement|physicalRequirement|designConstraint|requirement|element)\s+(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*\{$', line, re.I)
        if bm:
            name = bm.group(1) or bm.group(2)
            cur = {"id": name, "title": name}
            nodes[cur["id"]] = cur
            continue
        rm = re.match(
            r'^(?:(?:functionalRequirement|interfaceRequirement|performanceRequirement|physicalRequirement|designConstraint|requirement|element)\s+)?(?:"([^"]+)"|([A-Za-z0-9_.-]+))\s*-\s*([A-Za-z]+)\s*->\s*(?:(?:functionalRequirement|interfaceRequirement|performanceRequirement|physicalRequirement|designConstraint|requirement|element)\s+)?(?:"([^"]+)"|([A-Za-z0-9_.-]+))$',
            line,
            re.I,
        )
        if rm:
            fr, to = rm.group(1) or rm.group(2), rm.group(4) or rm.group(5)
            nodes.setdefault(fr, {"id": fr, "title": fr})
            nodes.setdefault(to, {"id": to, "title": to})
            edges.append({"from": fr, "to": to, "label": rm.group(3)})
    node_list = list(nodes.values())
    if len(node_list) < 2:
        return None
    return {"type": "graph", "label": "Requirement Diagram", "direction": "TB", "nodes": node_list, "edges": edges}


def mermaid_to_diagram(source):
    """Convert supported Mermaid text to a PraisonAI Diagram spec dict, or None."""
    if not isinstance(source, str) or has_opt_out_comment(source):
        return None
    all_lines, fm_title = _strip_mermaid_preamble(source)
    start, header = -1, ""
    for i, raw in enumerate(all_lines):
        t = raw.strip()
        if not t or t.startswith("%%"):
            continue
        start, header = i, t
        break
    if start < 0:
        return None
    body = all_lines[start + 1:]
    directives = parse_mermaid_directives(source)

    def wrap(res):
        if not res:
            return None
        extra = {"eyebrow": fm_title} if fm_title and not res.get("eyebrow") and not res.get("title") else {}
        return {**res, **extra, **directives}

    fm = _FLOW_ANY_DIR_RE.match(header)
    if fm:
        return wrap(_parse_flowchart(body, fm.group(1)))
    if _SEQ_RE.match(header):
        return wrap(_parse_sequence(body))
    if _STATE_RE.match(header):
        return wrap(_parse_state_diagram(body))
    if _TIMELINE_RE.match(header):
        return wrap(_parse_timeline(body))
    if _ZENUML_RE.match(header):
        return wrap(_parse_zenuml(body))
    if _PIE_RE.match(header):
        return wrap(_parse_pie(body, header))
    if _XY_RE.match(header):
        return wrap(_parse_xychart(body, header))
    if _GANTT_RE.match(header):
        return wrap(_parse_gantt(body))
    if _JOURNEY_RE.match(header):
        return wrap(_parse_journey(body))
    if _QUADRANT_RE.match(header):
        return wrap(_parse_quadrant(body))
    if _PACKET_RE.match(header):
        return wrap(_parse_packet(body))
    if _RADAR_RE.match(header):
        return wrap(_parse_radar(body))
    if _TREEMAP_RE.match(header):
        return wrap(_parse_treemap(body))
    if _SANKEY_RE.match(header):
        return wrap(_parse_sankey(body))
    if _VENN_RE.match(header):
        return wrap(_parse_venn(body))
    if _CLASS_RE.match(header):
        return wrap(_parse_class_diagram(body))
    if _ER_RE.match(header):
        return wrap(_parse_er_diagram(body))
    if _MINDMAP_RE.match(header):
        return wrap(_parse_mindmap(body))
    if _GITGRAPH_RE.match(header):
        return wrap(_parse_gitgraph(body))
    if _KANBAN_RE.match(header):
        return wrap(_parse_kanban(body))
    if _BLOCK_RE.match(header):
        return wrap(_parse_block(body))
    if _ARCH_RE.match(header):
        return wrap(_parse_architecture(body))
    if _C4_RE.match(header):
        return wrap(_parse_c4(body))
    if _REQ_RE.match(header):
        return wrap(_parse_requirement(body))
    return None


mermaid_to_visual = mermaid_to_diagram
