"""Zero-dependency Mermaid -> PraisonAI Diagram importer (exact parity with web/src/importers/mermaid.js)."""
import re

MAX_GRAPH_NODES = 14
MAX_SEQ_ACTORS = 6

_FLOW_ANY_DIR_RE = re.compile(r"^(?:flowchart|graph)\s+([A-Za-z]+)\b", re.I)
_FLOW_SUPPORTED_DIRS = {"LR", "TB", "TD"}
_SEQ_RE = re.compile(r"^sequenceDiagram\b", re.I)
_OPT_OUT_RE = re.compile(r"^%%\s*(?:visual|diagram)\s*:\s*off\b", re.I)
_DIRECTIVE_RE = re.compile(r"^%%\s*(?:visual|diagram)\s*:\s*(.+)$", re.I)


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
_KNOWN_HEADER_RE = re.compile(
    r"^(?:flowchart|graph|sequenceDiagram|classDiagram|stateDiagram(?:-v2)?|erDiagram|journey|"
    r"gantt|pie|quadrantChart|requirementDiagram|gitGraph|C4Context|C4Container|C4Component|"
    r"C4Dynamic|C4Deployment|mindmap|timeline|zenuml|sankey-beta|xychart-beta|block-beta|"
    r"packet-beta|kanban|architecture-beta)\b",
    re.I,
)

_NODE_PATTERNS = [
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\[\(([\s\S]*?)\)\]$"),
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\(\(([\s\S]*?)\)\)$"),
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\(\[([\s\S]*?)\]\)$"),
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\[\[([\s\S]*?)\]\]$"),
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\{\{([\s\S]*?)\}\}$"),
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\[([\s\S]*?)\]$"),
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\(([\s\S]*?)\)$"),
    re.compile(r"^([A-Za-z0-9_.-]+)\s*\{([\s\S]*?)\}$"),
    re.compile(r"^([A-Za-z0-9_.-]+)$"),
]


def has_opt_out_comment(source):
    if not isinstance(source, str):
        return False
    return any(_OPT_OUT_RE.match(raw.strip()) for raw in source.replace("\r\n", "\n").replace("\r", "\n").split("\n"))


def is_mermaid_source(source):
    if not isinstance(source, str):
        return False
    for raw in source.replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        t = raw.strip()
        if not t or t.startswith("%%"):
            continue
        return bool(_KNOWN_HEADER_RE.match(t))
    return False


def _unquote(s):
    t = s.strip()
    if len(t) >= 2 and ((t[0] == '"' and t[-1] == '"') or (t[0] == "'" and t[-1] == "'")):
        return t[1:-1]
    return t


def _split_title_note(raw):
    clean = re.sub(r"<br\s*/?>", "\n", _unquote(raw), flags=re.I)
    clean = clean.replace("\\n", "\n")
    clean = re.sub(r"<[^>]+>", "", clean).strip()
    parts = [p.strip() for p in clean.split("\n") if p.strip()]
    if not parts:
        return "", None
    if len(parts) == 1:
        return parts[0], None
    return parts[0], " · ".join(parts[1:])


def _parse_node_token(token):
    t = re.sub(r":::[A-Za-z0-9_-]+$", "", token.strip()).strip()
    if not t or re.match(r"^[A-Za-z0-9_.-]+\s*@\{", t):
        return None
    for pat in _NODE_PATTERNS:
        m = pat.match(t)
        if not m:
            continue
        nid = m.group(1)
        if m.lastindex and m.lastindex >= 2:
            title, note = _split_title_note(m.group(2))
            return {"id": nid, "title": title or nid, "note": note, "explicit": True}
        return {"id": nid, "title": nid, "note": None, "explicit": False}
    return None


def _split_edge_chain(line):
    tokens = []
    i, n = 0, len(line)
    buf, quote, bracket = [], None, 0

    def match_conn(pos):
        rest = line[pos:]
        if re.match(r"^(?:o-+o|x-+x|-+o|-+x|o-+|x-+|<---+|<==+|~{3,})", rest):
            return {"unsupported": True}
        # Bidirectional pipe-labeled
        m = re.match(r"^(<-+\.+-*>|<={2,}>|<-{2,}>)\s*\|([^|]*)\|", rest)
        if m:
            return {
                "len": len(m.group(0)),
                "fallback": "." in m.group(1),
                "highlight": m.group(1).startswith("<="),
                "bidirectional": True,
                "undirected": False,
                "label": _unquote(m.group(2)),
            }
        # Bidirectional inline text
        m = re.match(r"^<--\s+([^->\n]+?)\s+-->", rest)
        if m:
            return {
                "len": len(m.group(0)),
                "fallback": False,
                "highlight": False,
                "bidirectional": True,
                "undirected": False,
                "label": _unquote(m.group(1)),
            }
        # Bidirectional plain
        m = re.match(r"^(<-+\.+-*>|<={2,}>|<-{2,}>)", rest)
        if m:
            return {
                "len": len(m.group(0)),
                "fallback": "." in m.group(1),
                "highlight": m.group(1).startswith("<="),
                "bidirectional": True,
                "undirected": False,
                "label": None,
            }
        # Directed pipe-labeled
        m = re.match(r"^(-+\.+-*>|={2,}>|-{2,}>)\s*\|([^|]*)\|", rest)
        if m:
            return {
                "len": len(m.group(0)),
                "fallback": "." in m.group(1),
                "highlight": m.group(1).startswith("="),
                "bidirectional": False,
                "undirected": False,
                "label": _unquote(m.group(2)),
            }
        # Directed inline text
        m = re.match(r"^--\s+([^->\n]+?)\s+-->", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": False, "bidirectional": False, "undirected": False, "label": _unquote(m.group(1))}
        m = re.match(r"^-\.\s+([^.\n]+?)\s+\.->", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": True, "highlight": False, "bidirectional": False, "undirected": False, "label": _unquote(m.group(1))}
        # Directed plain
        m = re.match(r"^(-+\.+-*>|={2,}>|-{2,}>)", rest)
        if m:
            return {
                "len": len(m.group(0)),
                "fallback": "." in m.group(1),
                "highlight": m.group(1).startswith("="),
                "bidirectional": False,
                "undirected": False,
                "label": None,
            }
        # Undirected pipe-labeled
        m = re.match(r"^(-+\.+-+|={3,}|-{3,})\s*\|([^|]*)\|", rest)
        if m:
            return {
                "len": len(m.group(0)),
                "fallback": "." in m.group(1),
                "highlight": m.group(1).startswith("="),
                "bidirectional": False,
                "undirected": True,
                "label": _unquote(m.group(2)),
            }
        # Undirected inline text
        m = re.match(r"^--\s+([^->\n]+?)\s+---", rest)
        if m:
            return {"len": len(m.group(0)), "fallback": False, "highlight": False, "bidirectional": False, "undirected": True, "label": _unquote(m.group(1))}
        # Undirected plain
        m = re.match(r"^(-+\.+-+|={3,}|-{3,})", rest)
        if m:
            return {
                "len": len(m.group(0)),
                "fallback": "." in m.group(1),
                "highlight": m.group(1).startswith("="),
                "bidirectional": False,
                "undirected": True,
                "label": None,
            }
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
        if ch in ('"', "'"):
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


def _parse_flowchart(lines, direction):
    upper = direction.upper()
    if upper not in _FLOW_SUPPORTED_DIRS:
        return None
    d = "TB" if upper in ("TD", "TB") else "LR"
    nodes_map = {}
    edges = []
    group_stack = []
    groups = []
    highlighted = set()

    def ensure_node(parsed):
        if not parsed:
            return None
        nid = parsed["id"]
        if nid in nodes_map:
            nd = nodes_map[nid]
            if parsed["explicit"]:
                nd["title"] = parsed["title"]
                if parsed["note"]:
                    nd["note"] = parsed["note"]
            if "group" not in nd and group_stack:
                nd["group"] = group_stack[-1]["id"]
            return nd
        nd = {"id": nid, "title": parsed["title"]}
        if parsed["note"]:
            nd["note"] = parsed["note"]
        if group_stack:
            nd["group"] = group_stack[-1]["id"]
        nodes_map[nid] = nd
        return nd

    for raw in lines:
        line = raw.strip().rstrip(";").strip()
        if not line or line.startswith("%%"):
            continue
        if re.match(r"^(?:linkStyle|click|direction|accTitle|accDescr)\b", line, re.I):
            return None
        if re.match(r"^classDef\b", line, re.I):
            continue
        sm = re.match(r"^style\s+([A-Za-z0-9_.-]+)\b", line, re.I)
        if sm:
            highlighted.add(sm.group(1))
            continue
        cm = re.match(r"^class\s+([A-Za-z0-9_,.-]+)\s+(\S+)", line, re.I)
        if cm:
            if re.search(r"hi|accent|primary|active", cm.group(2), re.I):
                for nid in cm.group(1).split(","):
                    highlighted.add(nid.strip())
            continue
        sub = re.match(r"^subgraph\s+(.+)$", line, re.I)
        if sub:
            if len(group_stack) >= 1:
                return None
            rest = sub.group(1).strip()
            idm = re.match(r"^([A-Za-z0-9_.-]+)\s*\[(.+)\]$", rest)
            if idm:
                gid, gtitle = idm.group(1), _unquote(idm.group(2))
            else:
                gid, gtitle = f"g-{len(groups) + 1}", _unquote(rest)
            grp = {"id": gid, "title": gtitle}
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
                left_nodes = [ensure_node(_parse_node_token(s)) for s in re.split(r"\s*&\s*", lv)]
                right_nodes = [ensure_node(_parse_node_token(s)) for s in re.split(r"\s*&\s*", rv)]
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
                        if ev["undirected"]:
                            ed["undirected"] = True
                        edges.append(ed)
            continue
        single = _parse_node_token(line)
        if not single:
            return None
        ensure_node(single)

    if group_stack:
        return None
    nodes = list(nodes_map.values())
    if len(nodes) < 2 or len(nodes) > MAX_GRAPH_NODES or not edges:
        return None
    for nd in nodes:
        if nd["id"] in highlighted:
            nd["highlight"] = True
    out = {
        "type": "graph",
        "label": f"Diagram with {len(nodes)} nodes and {len(edges)} connections.",
        "direction": d,
        "nodes": nodes,
        "edges": edges,
    }
    if groups:
        out["groups"] = groups
    return out


def _parse_sequence(lines):
    actors = {}
    messages = []
    numbered = False

    def ensure_actor(aid, alias=None):
        cid = aid.strip()
        if not cid or not re.match(r"^[A-Za-z0-9_.-]+$", cid):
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
        if re.match(
            r"^(?:alt|else|opt|par|and|loop|rect|box|critical|option|break|end|activate|deactivate|"
            r"create|destroy|link|links|properties|details|accTitle|accDescr)\b",
            line,
            re.I,
        ):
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
            note_text = re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>", " · ", nm.group(3).strip(), flags=re.I).replace("\\n", " · ")).strip()
            if not note_text:
                return None
            for aid in actor_ids:
                if not ensure_actor(aid):
                    return None
            messages.append({
                "kind": "note",
                "position": position,
                "actors": actor_ids,
                "from": actor_ids[0],
                "to": actor_ids[-1],
                "label": note_text,
            })
            continue
        pm = re.match(r"^(?:participant|actor)\s+([^\s]+)(?:\s+as\s+(.+))?$", line, re.I)
        if pm:
            if not ensure_actor(pm.group(1), pm.group(2)):
                return None
            continue
        mm = re.match(r"^([^\s:>-]+)\s*(-->>|--\)|-->|->>|-\)|->)\s*([^\s:+-][^\s:]*)\s*:\s*(.*)$", line)
        if mm:
            fr, arrow, to = mm.group(1).strip(), mm.group(2), mm.group(3).strip()
            lbl = re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>", " ", mm.group(4).strip(), flags=re.I)).strip()
            if not ensure_actor(fr) or not ensure_actor(to):
                return None
            msg = {"from": fr, "to": to, "label": lbl}
            if arrow.startswith("--"):
                msg["fallback"] = True
            messages.append(msg)
            continue
        return None

    actor_list = list(actors.values())
    if len(actor_list) < 2 or len(actor_list) > MAX_SEQ_ACTORS or not messages:
        return None
    actor_list[len(actor_list) // 2]["highlight"] = True
    out = {
        "type": "sequence",
        "label": f"Sequence across {', '.join(a['title'] for a in actor_list)}.",
        "actors": actor_list,
        "messages": messages,
    }
    if numbered:
        out["numbered"] = True
    return out


def mermaid_to_diagram(source):
    """Convert supported Mermaid text to a PraisonAI Diagram spec dict, or None."""
    if not isinstance(source, str) or has_opt_out_comment(source):
        return None
    all_lines = source.replace("\r\n", "\n").replace("\r", "\n").split("\n")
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
    fm = _FLOW_ANY_DIR_RE.match(header)
    if fm:
        res = _parse_flowchart(body, fm.group(1))
        return {**res, **directives} if res else None
    if _SEQ_RE.match(header):
        res = _parse_sequence(body)
        return {**res, **directives} if res else None
    return None


mermaid_to_visual = mermaid_to_diagram
