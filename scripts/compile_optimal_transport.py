#!/usr/bin/env python3
"""
One-way compiler from e:/DATA/PROJECTS/optimal-transport-notes
(LaTeX textbook + 683 exercises & solutions + Python numerical certificates)
to compact chunked JSON + PNG figures for ocw.sencium.org.
"""

from __future__ import annotations

import hashlib
import html
import json
import pathlib
import re
import subprocess
import sys
import tempfile
from typing import Any

import fitz  # PyMuPDF
from table_utils import normalize_tabular_blocks, postprocess_html_tables

SRC_ROOT = pathlib.Path(r"e:\DATA\PROJECTS\optimal-transport-notes")
CODE_ROOT = SRC_ROOT / "code"
PANDOC_EXE = pathlib.Path(r"C:\Users\ENAN\miniforge3\envs\codex\Library\bin\pandoc.exe")

OCW_ROOT = pathlib.Path(r"e:\DATA\PROJECTS\sencium\sites\ocw")
OUT_COURSE = OCW_ROOT / "public" / "courses" / "optimal-transport"
OUT_CHAPTERS = OUT_COURSE / "chapters"
OUT_FIGURES = OUT_COURSE / "figures"

VERSION = "v2.1"
RELEASES_BASE = f"https://github.com/fyapeng/senecon-ote/releases/download/{VERSION}"
VOL1_PDF = f"{RELEASES_BASE}/SenEcon-OTE-Volume-1-Mathematical-Foundations-{VERSION}.pdf"
VOL2_PDF = f"{RELEASES_BASE}/SenEcon-OTE-Volume-2-Microeconomic-Foundations-{VERSION}.pdf"
VOL3_PDF = f"{RELEASES_BASE}/SenEcon-OTE-Volume-3-Economic-Applications-{VERSION}.pdf"
TEXTBOOK_PDF_URL = "https://senecon-ote.sencium.org/downloads/BOOK_OT_complete_electronic_v2.1.pdf"
CODE_ZIP_URL = f"{RELEASES_BASE}/SenEcon-OTE-Companion-Code-{VERSION}.zip"

ENV_MAP = {
    "definition": ("定义", "definition"),
    "assumption": ("假设", "assumption"),
    "example": ("例", "example"),
    "proposition": ("命题", "proposition"),
    "theorem": ("定理", "theorem"),
    "lemma": ("引理", "lemma"),
    "corollary": ("推论", "corollary"),
    "remark": ("评注", "remark"),
}

VOLUMES_AND_PARTS = [
    {
        "id": "front",
        "volume": "导读",
        "title": "序言与全书导览",
        "chapters": ["preface"],
    },
    {
        "id": "vol-1",
        "volume": "第一卷 · 第 1–9 章",
        "title": "第一部 · 数理基础",
        "chapters": [f"ch{n:02d}" for n in range(1, 10)],
    },
    {
        "id": "vol-2",
        "volume": "第二卷 · 第 10–17 章",
        "title": "第二部 · 微观经济基础",
        "chapters": [f"ch{n:02d}" for n in range(10, 18)],
    },
    {
        "id": "vol-3",
        "volume": "第三卷 · 第 18–25 章",
        "title": "第三部 · 经济学应用",
        "chapters": [f"ch{n:02d}" for n in range(18, 26)],
    },
    {
        "id": "part-app",
        "volume": "第一卷 · 附录",
        "title": "技术附录 A–E",
        "chapters": ["app-a", "app-b", "app-c", "app-d", "app-e"],
    },
]

PART_LOOKUP: dict[str, dict[str, Any]] = {}
for p in VOLUMES_AND_PARTS:
    for cid in p["chapters"]:
        PART_LOOKUP[cid] = p


def build_doc_specs() -> list[dict[str, Any]]:
    specs: list[dict[str, Any]] = [
        {
            "id": "preface",
            "tex_path": SRC_ROOT / "frontmatter" / "preface.tex",
            "ex_path": None,
            "sol_path": None,
            "prefix": "0",
            "number_label": "序言",
            "short_label": "序言",
            "is_numbered": False,
            "is_appendix": False,
            "pdf_url": TEXTBOOK_PDF_URL,
        }
    ]
    for n in range(1, 26):
        cid = f"ch{n:02d}"
        pdf = VOL1_PDF if n <= 9 else (VOL2_PDF if n <= 17 else VOL3_PDF)
        specs.append(
            {
                "id": cid,
                "tex_path": SRC_ROOT / "chapters" / cid / f"{cid}.tex",
                "ex_path": SRC_ROOT / "chapters" / cid / f"{cid}_exercises.tex",
                "sol_path": SRC_ROOT / "chapters" / cid / f"{cid}_solutions.tex",
                "prefix": str(n),
                "number_label": f"第 {n} 章",
                "short_label": str(n),
                "is_numbered": True,
                "is_appendix": False,
                "pdf_url": pdf,
            }
        )
    for letter in ["A", "B", "C", "D", "E"]:
        specs.append(
            {
                "id": f"app-{letter.lower()}",
                "tex_path": SRC_ROOT / "appendices" / f"appendix_{letter}.tex",
                "ex_path": None,
                "sol_path": None,
                "prefix": letter,
                "number_label": f"附录 {letter}",
                "short_label": letter,
                "is_numbered": True,
                "is_appendix": True,
                "pdf_url": VOL1_PDF,
            }
        )
    return specs


def expand_inputs(text: str, base_dir: pathlib.Path) -> str:
    """Inline \\input{rel} references cleanly before comment stripping."""
    def repl(m: re.Match[str]) -> str:
        rel = m.group(1).strip()
        p = base_dir / rel
        if not p.exists() and not rel.endswith(".tex"):
            p = base_dir / f"{rel}.tex"
        if p.exists():
            return p.read_text(encoding="utf-8")
        print(f"[WARN] missing \\input target: {rel}", file=sys.stderr)
        return ""

    return re.sub(r"\\input\{([^}]+)\}", repl, text)


def strip_latex_comments(text: str) -> str:
    out_lines: list[str] = []
    for line in text.splitlines():
        i = 0
        cut = len(line)
        while i < len(line):
            ch = line[i]
            if ch == "\\":
                i += 2
                continue
            if ch == "%":
                cut = i
                break
            i += 1
        out_lines.append(line[:cut])
    return "\n".join(out_lines)


def parse_braced_arg(text: str, pos: int) -> tuple[str, int]:
    n = len(text)
    while pos < n and text[pos].isspace():
        pos += 1
    if pos >= n or text[pos] != "{":
        return "", pos
    depth = 0
    start = pos + 1
    i = pos
    while i < n:
        ch = text[i]
        if ch == "\\":
            i += 2
            continue
        if ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return text[start:i], i + 1
        i += 1
    return text[start:], n


def parse_bracket_arg(text: str, pos: int) -> tuple[str | None, int]:
    n = len(text)
    p = pos
    while p < n and text[p].isspace():
        p += 1
    if p >= n or text[p] != "[":
        return None, pos
    depth = 0
    start = p + 1
    i = p
    while i < n:
        ch = text[i]
        if ch == "\\":
            i += 2
            continue
        if ch == "[":
            depth += 1
        elif ch == "]":
            depth -= 1
            if depth == 0:
                return text[start:i], i + 1
        i += 1
    return None, pos


def clean_inline_tex_title(raw: str) -> str:
    s = re.sub(r"\\texorpdfstring\{([^}]*)\}\{([^}]*)\}", r"\2", raw)
    s = re.sub(r"\\textbf\{([^}]*)\}", r"\1", s)
    s = s.replace("\\\\", " ").replace("~", " ").strip()
    s = s.replace("\\times", "×").replace("\\le", "≤").replace("\\ge", "≥").replace("\\to", "→")
    s = re.sub(r"\$([^$]+)\$", r"\1", s)
    return re.sub(r"\s+", " ", s)


def slug_id(label: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9_-]+", "-", label).strip("-").lower()
    if not s:
        s = hashlib.sha1(label.encode("utf-8")).hexdigest()[:8]
    return s


def split_top_level_latex_rows(body: str) -> list[str]:
    rows: list[str] = []
    cur: list[str] = []
    i = 0
    n = len(body)
    env_depth = 0
    brace_depth = 0
    while i < n:
        ch = body[i]
        if body.startswith("\\begin{", i):
            env_depth += 1
            cur.append("\\begin{")
            i += 7
            continue
        if body.startswith("\\end{", i):
            if env_depth > 0:
                env_depth -= 1
            cur.append("\\end{")
            i += 5
            continue
        if ch == "\\":
            if env_depth == 0 and brace_depth == 0 and body.startswith("\\\\", i):
                rows.append("".join(cur))
                cur = []
                i += 2
                while i < n and body[i] == " ":
                    i += 1
                if i < n and body[i] == "[":
                    end_b = body.find("]", i)
                    if end_b != -1 and end_b - i < 20:
                        i = end_b + 1
                continue
            cur.append(body[i : i + 2])
            i += 2
            continue
        if ch == "{":
            brace_depth += 1
        elif ch == "}" and brace_depth > 0:
            brace_depth -= 1
        cur.append(ch)
        i += 1
    tail = "".join(cur).strip()
    if tail or not rows:
        rows.append("".join(cur))
    return rows


def find_matching_end(text: str, env_name: str, start_after_begin: int) -> tuple[int, int]:
    b_pat = f"\\begin{{{env_name}}}"
    e_pat = f"\\end{{{env_name}}}"
    depth = 1
    i = start_after_begin
    n = len(text)
    while i < n:
        nb = text.find(b_pat, i)
        ne = text.find(e_pat, i)
        if ne == -1:
            return n, n
        if nb != -1 and nb < ne:
            depth += 1
            i = nb + len(b_pat)
        else:
            depth -= 1
            if depth == 0:
                return ne, ne + len(e_pat)
            i = ne + len(e_pat)
    return n, n


def extract_bibtex_entries(bib_path: pathlib.Path) -> tuple[list[str], dict[str, str]]:
    raw = bib_path.read_text(encoding="utf-8")
    preambles: list[str] = []
    entries: dict[str, str] = {}
    i = 0
    n = len(raw)
    while i < n:
        at = raw.find("@", i)
        if at == -1:
            break
        m = re.match(r"@([A-Za-z]+)\s*([({])", raw[at:])
        if not m:
            i = at + 1
            continue
        etype = m.group(1).lower()
        open_ch = m.group(2)
        close_ch = "}" if open_ch == "{" else ")"
        start_body = at + len(m.group(0))
        depth = 1
        j = start_body
        while j < n and depth > 0:
            ch = raw[j]
            if ch == open_ch:
                depth += 1
            elif ch == close_ch:
                depth -= 1
            j += 1
        full_entry = raw[at:j]
        if etype in ("string", "preamble"):
            preambles.append(full_entry)
        elif etype != "comment":
            key_m = re.match(r"([^,\s]+)\s*,", raw[start_body:j])
            if key_m:
                entries[key_m.group(1)] = full_entry
        i = j
    return preambles, entries


def rasterize_all_figures(docs: list[dict[str, Any]]) -> dict[str, str]:
    fig_map: dict[str, str] = {}
    OUT_FIGURES.mkdir(parents=True, exist_ok=True)
    for doc in docs:
        tex = doc["tex_path"].read_text(encoding="utf-8")
        for m in re.finditer(r"\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}", tex):
            rel = m.group(1).strip()
            if rel in fig_map:
                continue
            cand = SRC_ROOT / rel
            if not cand.exists():
                cand = SRC_ROOT / "figures" / rel
            if not cand.exists():
                print(f"[WARN] missing figure: {rel}", file=sys.stderr)
                continue
            out_name = pathlib.Path(rel).with_suffix(".png").name
            dst = OUT_FIGURES / out_name
            if not dst.exists() or cand.stat().st_mtime > dst.stat().st_mtime:
                pdf_doc = fitz.open(cand)
                pix = pdf_doc[0].get_pixmap(matrix=fitz.Matrix(2.2, 2.2), alpha=False)
                pix.save(str(dst))
                pdf_doc.close()
            fig_map[rel] = f"/courses/optimal-transport/figures/{out_name}"
    return fig_map


def tex_snippet_to_html(tex_body: str) -> str:
    if "\\" not in tex_body and "$" not in tex_body:
        return html.escape(tex_body.strip())
    wrapped = "\\begin{document}\n" + tex_body + "\n\\end{document}\n"
    proc = subprocess.run(
        [str(PANDOC_EXE), "-f", "latex", "-t", "html5", "--katex", "--wrap=none"],
        input=wrapped,
        text=True,
        encoding="utf-8",
        capture_output=True,
        check=True,
    )
    out = proc.stdout.strip()
    return re.sub(r"^<p>(.*)</p>$", r"\1", out, flags=re.S)


def collect_labs_for_doc(doc_id: str) -> dict[str, Any]:
    """Collect companion Python scripts and JSON/TXT numerical certificate outputs for OT ch06..ch25."""
    py_files: list[dict[str, str]] = []
    cert_files: list[dict[str, str]] = []
    if not doc_id.startswith("ch"):
        return {"python": py_files, "certificates": cert_files}
    cdir = CODE_ROOT / doc_id
    if not cdir.exists():
        return {"python": py_files, "certificates": cert_files}

    for p in sorted(cdir.glob("*.py")):
        py_files.append(
            {
                "name": p.name,
                "path": f"code/{doc_id}/{p.name}",
                "code": p.read_text(encoding="utf-8"),
            }
        )

    MAX_CERT_CHARS = 48000
    for ext in ["*.json", "*.txt", "*.md"]:
        for p in sorted(cdir.glob(ext)):
            txt = p.read_text(encoding="utf-8", errors="replace")
            if len(txt) > MAX_CERT_CHARS:
                txt = txt[:MAX_CERT_CHARS] + "\n\n... [文件较长，已截断后续内容]"
            cert_files.append(
                {
                    "name": p.name,
                    "path": f"code/{doc_id}/{p.name}",
                    "code": txt,
                }
            )
    return {"python": py_files, "certificates": cert_files}


def parse_solutions_map(sol_path: pathlib.Path, ch_num: int) -> tuple[str, dict[str, str]]:
    """Parse chXX_solutions.tex into { '1.1': sol_tex, ... }."""
    raw = strip_latex_comments(expand_inputs(sol_path.read_text(encoding="utf-8"), SRC_ROOT))
    # Strip header \section*{习题解答}, \addcontentsline, \label
    raw = re.sub(r"\\section\*?\{[^}]*\}|\\addcontentsline\{[^}]*\}\{[^}]*\}\{[^}]*\}|\\label\{[^}]*\}", "", raw)

    sol_map: dict[str, str] = {}
    # Find all \paragraph{习题 ...} and \subsection*{...} splits
    markers: list[tuple[int, int, str | None]] = []
    for m in re.finditer(r"\\(paragraph|subsection)\*?\s*", raw):
        arg, end_pos = parse_braced_arg(raw, m.end())
        if m.group(1) == "paragraph":
            num_m = re.search(rf"习题\s*({ch_num}\.\d+)", arg)
            if num_m:
                markers.append((m.start(), end_pos, num_m.group(1)))
            else:
                markers.append((m.start(), end_pos, None))
        else:
            markers.append((m.start(), end_pos, None))

    for i, (m_start, m_end, key) in enumerate(markers):
        if key is None:
            continue
        next_start = markers[i + 1][0] if i + 1 < len(markers) else len(raw)
        sol_map[key] = raw[m_end:next_start].strip()
    return raw, sol_map


def parse_exercises_list(ex_path: pathlib.Path, ch_num: int) -> tuple[str, list[dict[str, str]]]:
    """Parse chXX_exercises.tex into (intro_tex, [{ num, title, label, bodyTex }, ...])."""
    raw = strip_latex_comments(expand_inputs(ex_path.read_text(encoding="utf-8"), SRC_ROOT))
    raw = re.sub(r"\\section\*?\{[^}]*\}|\\addcontentsline\{[^}]*\}\{[^}]*\}\{[^}]*\}", "", raw)
    # Strip outer \begingroup ... \endgroup wrappers and balanced \renewcommand{...}{...}
    raw = raw.replace("\\begingroup", "").replace("\\endgroup", "")
    while "\\renewcommand" in raw:
        idx_r = raw.find("\\renewcommand")
        _, p2 = parse_braced_arg(raw, idx_r + len("\\renewcommand"))
        _, p3 = parse_braced_arg(raw, p2)
        raw = raw[:idx_r] + raw[p3:]

    # Locate outermost \begin{enumerate} ... \end{enumerate}
    enum_m = re.search(r"\\begin\{enumerate\}", raw)
    if not enum_m:
        return raw.strip(), []

    intro = raw[: enum_m.start()].strip()
    intro = re.sub(r"\\label\{[^}]*\}", "", intro).strip()
    end_body, _ = find_matching_end(raw, "enumerate", enum_m.end())
    enum_body = raw[enum_m.end() : end_body]

    # Split top-level \item only (depth == 0)
    items_raw: list[str] = []
    cur: list[str] = []
    i = 0
    n = len(enum_body)
    depth = 0
    seen_first = False
    while i < n:
        if enum_body.startswith("\\begin{enumerate}", i) or enum_body.startswith("\\begin{itemize}", i):
            depth += 1
            cur.append(enum_body[i])
            i += 1
            continue
        if enum_body.startswith("\\end{enumerate}", i) or enum_body.startswith("\\end{itemize}", i):
            if depth > 0:
                depth -= 1
            cur.append(enum_body[i])
            i += 1
            continue
        if depth == 0 and re.match(r"\\item(?![a-zA-Z])", enum_body[i:]):
            if seen_first:
                items_raw.append("".join(cur).strip())
            cur = []
            seen_first = True
            i += len("\\item")
            continue
        if seen_first:
            cur.append(enum_body[i])
        i += 1
    if seen_first and cur:
        items_raw.append("".join(cur).strip())

    parsed: list[dict[str, str]] = []
    for idx, it in enumerate(items_raw, 1):
        ex_num = f"{ch_num}.{idx}"
        lbl_m = re.search(r"\\label\{([^}]+)\}", it)
        lbl = lbl_m.group(1) if lbl_m else ""
        it_clean = re.sub(r"\\label\{[^}]+\}", "", it).strip()

        title = ""
        lead_m = re.match(r"^\\textbf\s*", it_clean)
        if lead_m:
            targ, after_lead = parse_braced_arg(it_clean, lead_m.end())
            title = clean_inline_tex_title(targ).rstrip("。.")
            it_clean = it_clean[after_lead:].lstrip()

        parsed.append({"num": ex_num, "title": title, "label": lbl, "bodyTex": it_clean})
    return intro, parsed


def rewrite_tables_and_figures(
    txt: str,
    cid: str,
    uid: str,
    prefix: str,
    full_chap_title: str,
    fig_map: dict[str, str],
    ref_registry: dict[str, dict[str, Any]],
    figure_payloads: dict[str, dict[str, Any]],
    table_payloads: dict[str, dict[str, Any]],
    counters: dict[str, int],
) -> str:
    # Figures
    def repl_fig(m: re.Match[str]) -> str:
        inner = m.group(1)
        counters["fig"] += 1
        fnum = f"{prefix}.{counters['fig']}"
        fbadge = f"图 {fnum}"
        anchor = f"fig-{cid}-{counters['fig']}"
        lbl_m = re.search(r"\\label\{([^}]+)\}", inner)
        cap = ""
        cap_m = re.search(r"\\caption\s*", inner)
        if cap_m:
            cap, _ = parse_braced_arg(inner, cap_m.end())
        img_m = re.search(r"\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}", inner)
        if lbl_m:
            lbl = lbl_m.group(1)
            ref_registry[lbl] = {
                "label": lbl,
                "kind": "figure",
                "number": fnum,
                "badge": fbadge,
                "title": clean_inline_tex_title(cap),
                "chapterId": cid,
                "chapterTitle": full_chap_title,
                "unitId": uid,
                "anchorId": anchor,
                "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                "previewTeX": cap,
            }
        key = f"{cid}_{uid}_fig_{counters['fig']}"
        figure_payloads[key] = {
            "anchorId": anchor,
            "badge": fbadge,
            "captionTeX": cap,
            "imgSrc": fig_map.get(img_m.group(1).strip(), "") if img_m else "",
        }
        return f"\n\n@@OCW_FIG:{key}@@\n\n"

    txt = re.sub(r"\\begin\{figure\}(?:\[[^\]]*\])?(.*?)\\end\{figure\}", repl_fig, txt, flags=re.S)

    # Normal tables
    def clean_tab_spec(spec: str) -> str:
        cs = re.sub(r">\{[^}]*\}", "", spec)
        cs = re.sub(r"@\{[^}]*\}", "", cs)
        cs = re.sub(r"[pmb]\{[^}]*\}", "l", cs)
        cs = cs.replace("X", "l")
        return cs or "llll"

    def repl_tab(m: re.Match[str]) -> str:
        inner = m.group(1)
        counters["tab"] += 1
        tnum = f"{prefix}.{counters['tab']}"
        tbadge = f"表 {tnum}"
        anchor = f"tab-{cid}-{counters['tab']}"
        lbl_m = re.search(r"\\label\{([^}]+)\}", inner)
        cap = ""
        cap_m = re.search(r"\\caption\s*", inner)
        if cap_m:
            cap, _ = parse_braced_arg(inner, cap_m.end())
        if lbl_m:
            lbl = lbl_m.group(1)
            ref_registry[lbl] = {
                "label": lbl,
                "kind": "table",
                "number": tnum,
                "badge": tbadge,
                "title": clean_inline_tex_title(cap),
                "chapterId": cid,
                "chapterTitle": full_chap_title,
                "unitId": uid,
                "anchorId": anchor,
                "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                "previewTeX": cap,
            }
        tab_body = re.sub(r"\\label\{[^}]+\}", "", inner)
        cm2 = re.search(r"\\caption\s*", tab_body)
        if cm2:
            _, cend = parse_braced_arg(tab_body, cm2.end())
            tab_body = tab_body[: cm2.start()] + tab_body[cend:]
        # Clean column specs inside \begin{tabular}{spec}
        def fix_tabular(tm: re.Match[str]) -> str:
            spec, p2 = parse_braced_arg(tab_body, tm.end())
            return f"\\begin{{tabular}}{{{clean_tab_spec(spec)}}}"
        while True:
            tm = re.search(r"\\begin\{tabular\}\s*\{", tab_body)
            if not tm:
                break
            spec, p2 = parse_braced_arg(tab_body, tm.start() + len("\\begin{tabular}"))
            if spec == clean_tab_spec(spec):
                break
            tab_body = tab_body[: tm.start()] + f"\\begin{{tabular}}{{{clean_tab_spec(spec)}}}" + tab_body[p2:]
        tab_body = re.sub(r"\\(?:centering|small|footnotesize|scriptsize|renewcommand\{\\arraystretch\}\{[^}]*\})", "", tab_body)
        key = f"{cid}_{uid}_tab_{counters['tab']}"
        table_payloads[key] = {"anchorId": anchor, "badge": tbadge, "captionTeX": cap}
        return f"\n\n@@OCW_TAB_START:{key}@@\n\n{tab_body}\n\n@@OCW_TAB_END:{key}@@\n\n"

    txt = re.sub(r"\\begin\{table\}(?:\[[^\]]*\])?(.*?)\\end\{table\}", repl_tab, txt, flags=re.S)

    # Longtables
    while "\\begin{longtable}" in txt:
        idx = txt.find("\\begin{longtable}")
        end_body, after_end = find_matching_end(txt, "longtable", idx + len("\\begin{longtable}"))
        raw_lt = txt[idx + len("\\begin{longtable}") : end_body]
        # Strip optional [c]/[l] alignment before {colspec}
        raw_lt_pos = 0
        opt_align, raw_lt_pos = parse_bracket_arg(raw_lt, 0)
        spec, body_start = parse_braced_arg(raw_lt, raw_lt_pos)
        inner = raw_lt[body_start:]

        lbl_m = re.search(r"\\label\{([^}]+)\}", inner)
        cap = ""
        cap_m = re.search(r"\\caption\s*", inner)
        if cap_m:
            cap, _ = parse_braced_arg(inner, cap_m.end())

        if cap:
            counters["tab"] += 1
            tnum = f"{prefix}.{counters['tab']}"
            tbadge = f"表 {tnum}"
            anchor = f"tab-{cid}-{counters['tab']}"
            if lbl_m:
                lbl = lbl_m.group(1)
                ref_registry[lbl] = {
                    "label": lbl,
                    "kind": "table",
                    "number": tnum,
                    "badge": tbadge,
                    "title": clean_inline_tex_title(cap),
                    "chapterId": cid,
                    "chapterTitle": full_chap_title,
                    "unitId": uid,
                    "anchorId": anchor,
                    "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                    "previewTeX": cap,
                }
        else:
            tbadge = "附表"
            anchor = f"tab-{cid}-inline-{len(table_payloads)+1}"

        # Clean repeated headers in longtable: keep first head, drop \endfirsthead..\endhead and \endfoot..\endlastfoot
        lt_clean = re.sub(r"\\label\{[^}]+\}", "", inner)
        while "\\caption" in lt_clean:
            cm = re.search(r"\\caption\s*", lt_clean)
            _, cend = parse_braced_arg(lt_clean, cm.end())
            # Also drop trailing \\ right after caption
            rest = lt_clean[cend:]
            rest = re.sub(r"^\s*\\\\", "", rest)
            lt_clean = lt_clean[: cm.start()] + rest
        lt_clean = re.sub(r"\\endfirsthead.*?\\endhead", "", lt_clean, flags=re.S)
        lt_clean = lt_clean.replace("\\endfirsthead", "").replace("\\endhead", "")
        lt_clean = re.sub(r"\\endfoot.*?\\endlastfoot", "", lt_clean, flags=re.S)
        lt_clean = lt_clean.replace("\\endfoot", "").replace("\\endlastfoot", "")

        cs = clean_tab_spec(spec)
        tabular_tex = f"\\begin{{tabular}}{{{cs}}}\n{lt_clean.strip()}\n\\end{{tabular}}"
        key = f"{cid}_{uid}_lt_{len(table_payloads)+1}"
        table_payloads[key] = {"anchorId": anchor, "badge": tbadge, "captionTeX": cap}
        replacement = f"\n\n@@OCW_TAB_START:{key}@@\n\n{tabular_tex}\n\n@@OCW_TAB_END:{key}@@\n\n"
        txt = txt[:idx] + replacement + txt[after_end:]

    txt = normalize_tabular_blocks(txt, cid, uid, wrap_bare=True)
    return txt


def preprocess_doc(
    doc: dict[str, Any],
    fig_map: dict[str, str],
    ref_registry: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    cid = doc["id"]
    prefix = doc["prefix"]
    is_numbered = doc["is_numbered"]
    is_appendix = doc["is_appendix"]

    raw_tex = strip_latex_comments(expand_inputs(doc["tex_path"].read_text(encoding="utf-8"), SRC_ROOT))

    chap_m = re.search(r"\\chapter(\*?)\s*", raw_tex)
    chap_title = doc["number_label"]
    chap_label = None
    body_start = 0
    if chap_m:
        opt_ctitle, after_opt = parse_bracket_arg(raw_tex, chap_m.end())
        raw_ctitle, pos_after = parse_braced_arg(raw_tex, after_opt)
        chap_title = clean_inline_tex_title(opt_ctitle if opt_ctitle else raw_ctitle)
        body_start = pos_after
        tail = raw_tex[pos_after : pos_after + 300]
        lbl_m = re.search(r"\\label\{([^}]+)\}", tail)
        if lbl_m:
            chap_label = lbl_m.group(1)

    part_info = PART_LOOKUP[cid]
    full_chap_title = chap_title if cid == "preface" else f"{doc['number_label']}  {chap_title}"

    if chap_label:
        ref_registry[chap_label] = {
            "label": chap_label,
            "kind": "appendix" if is_appendix else "chapter",
            "number": prefix,
            "badge": doc["number_label"],
            "title": chap_title,
            "chapterId": cid,
            "chapterTitle": full_chap_title,
            "unitId": "overview",
            "anchorId": "",
            "href": f"/courses/optimal-transport/{cid}",
            "previewTeX": chap_title,
        }

    body = raw_tex[body_start:]
    body = re.sub(r"\\addcontentsline\{toc\}\{chapter\}\{[^}]*\}", "", body)
    if chap_label:
        body = re.sub(r"\\label\{" + re.escape(chap_label) + r"\}", "", body, count=1)
    body = body.replace("\\begin{psmallmatrix}", "\\bigl(\\begin{smallmatrix}")
    body = body.replace("\\end{psmallmatrix}", "\\end{smallmatrix}\\bigr)")

    # Split narrative sections
    unit_boundaries: list[tuple[int, int, str, str]] = []
    num_sec = 0
    star_sec = 0
    for sm in re.finditer(r"\\section(\*?)\s*", body):
        is_star = sm.group(1) == "*"
        raw_st, end_pos = parse_braced_arg(body, sm.end())
        clean_st = clean_inline_tex_title(raw_st)
        if not is_star:
            num_sec += 1
            uid = f"sec-{num_sec:02d}"
        else:
            star_sec += 1
            uid = f"sec-s{star_sec:02d}"
        unit_boundaries.append((sm.start(), end_pos, uid, clean_st))

    raw_slices: list[dict[str, Any]] = []
    first_cut = unit_boundaries[0][0] if unit_boundaries else len(body)
    raw_slices.append(
        {
            "id": "overview",
            "number": "",
            "title": "导览" if cid != "preface" else "总述",
            "isAdvanced": False,
            "kind": "overview",
            "tex": body[:first_cut],
        }
    )
    num_sec = 0
    for idx, (_s_start, s_end, uid, stitle) in enumerate(unit_boundaries):
        next_start = unit_boundaries[idx + 1][0] if idx + 1 < len(unit_boundaries) else len(body)
        num_str = ""
        if not uid.startswith("sec-s") and is_numbered:
            num_sec += 1
            num_str = f"{prefix}.{num_sec}"
        raw_slices.append(
            {
                "id": uid,
                "number": num_str,
                "title": stitle,
                "isAdvanced": False,
                "kind": "section",
                "tex": body[s_end:next_start],
            }
        )

    counters = {"env": 0, "eq": 0, "tab": 0, "fig": 0}
    env_payloads: dict[str, dict[str, Any]] = {}
    table_payloads: dict[str, dict[str, Any]] = {}
    figure_payloads: dict[str, dict[str, Any]] = {}
    exercise_payloads: dict[str, dict[str, Any]] = {}
    rewritten_chunks: list[str] = []

    env_names_re = "|".join(ENV_MAP.keys())

    def rewrite_unit_tex(unit_tex: str, sl: dict[str, Any], allow_subs: bool = True) -> str:
        uid = sl["id"]
        sub_num = 0
        subsections: list[dict[str, str]] = []

        if uid != "overview":
            head_lbl = re.match(r"^\s*\\label\{([^}]+)\}", unit_tex)
            if head_lbl:
                lbl = head_lbl.group(1)
                unit_tex = unit_tex[head_lbl.end() :]
                badge_txt = f"第 {sl['number']} 节" if sl["number"] else sl["title"]
                ref_registry[lbl] = {
                    "label": lbl,
                    "kind": "section",
                    "number": sl["number"] or sl["title"],
                    "badge": badge_txt,
                    "title": sl["title"],
                    "chapterId": cid,
                    "chapterTitle": full_chap_title,
                    "unitId": uid,
                    "anchorId": "",
                    "href": f"/courses/optimal-transport/{cid}/{uid}",
                    "previewTeX": f"{badge_txt}　{sl['title']}",
                }

        if allow_subs:
            out = []
            pos = 0
            while True:
                m = re.search(r"\\subsection(\*?)\s*", unit_tex[pos:])
                if not m:
                    out.append(unit_tex[pos:])
                    break
                out.append(unit_tex[pos : pos + m.start()])
                is_star = m.group(1) == "*"
                raw_t, after_t = parse_braced_arg(unit_tex, pos + m.end())
                clean_t = clean_inline_tex_title(raw_t)
                sub_lbl = None
                lm = re.match(r"^\s*\\label\{([^}]+)\}", unit_tex[after_t:])
                if lm:
                    sub_lbl = lm.group(1)
                    after_t += lm.end()
                if not is_star and sl["number"]:
                    sub_num += 1
                    snum = f"{sl['number']}.{sub_num}"
                    anchor = slug_id(f"{uid}-{snum}")
                else:
                    snum = ""
                    anchor = slug_id(f"{uid}-sub-{len(subsections)+1}")
                subsections.append({"id": anchor, "number": snum, "title": clean_t})
                if sub_lbl:
                    badge_txt = f"第 {snum} 节" if snum else clean_t
                    ref_registry[sub_lbl] = {
                        "label": sub_lbl,
                        "kind": "subsection",
                        "number": snum or clean_t,
                        "badge": badge_txt,
                        "title": clean_t,
                        "chapterId": cid,
                        "chapterTitle": full_chap_title,
                        "unitId": uid,
                        "anchorId": anchor,
                        "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                        "previewTeX": f"{badge_txt}　{clean_t}",
                    }
                disp = f"{snum}　{clean_t}" if snum else clean_t
                out.append(f"\n\n@@OCW_SUBSEC:{anchor}:{disp}@@\n\n")
                pos = after_t
            unit_tex = "".join(out)

        sl["subsections"] = subsections

        unit_tex = rewrite_tables_and_figures(
            unit_tex, cid, uid, prefix, full_chap_title, fig_map, ref_registry, figure_payloads, table_payloads, counters
        )

        # Rewrite equations
        eq_pat = re.compile(r"\\begin\{(equation\*?|align\*?|gather|multline)\}")
        out_eq = []
        pos = 0
        while True:
            m = eq_pat.search(unit_tex, pos)
            if not m:
                out_eq.append(unit_tex[pos:])
                break
            out_eq.append(unit_tex[pos : m.start()])
            env = m.group(1)
            end_body, after_end = find_matching_end(unit_tex, env, m.end())
            ebody = unit_tex[m.end() : end_body]
            if env in ("equation*", "align*"):
                ebody_clean = re.sub(r"\\label\{[^}]+\}", "", ebody)
                if env == "equation*":
                    out_eq.append(f"\n\n\\[\n{ebody_clean.strip()}\n\\]\n\n")
                else:
                    out_eq.append(f"\n\n\\[\n\\begin{{aligned}}\n{ebody_clean.strip()}\n\\end{{aligned}}\n\\]\n\n")
                pos = after_end
                continue
            if env in ("equation", "multline"):
                lbls = re.findall(r"\\label\{([^}]+)\}", ebody)
                ebody_clean = re.sub(r"\\label\{[^}]+\}", "", ebody).strip()
                has_notag = ("\\nonumber" in ebody_clean) or ("\\notag" in ebody_clean)
                ebody_clean = ebody_clean.replace("\\nonumber", "").replace("\\notag", "").strip()
                custom_tag_m = re.search(r"\\tag\*?\s*", ebody_clean)
                anchors = []
                if custom_tag_m:
                    raw_tag, _ = parse_braced_arg(ebody_clean, custom_tag_m.end())
                    clean_tag = re.sub(r"[\${}_]", "", raw_tag).strip()
                    anchor = f"eq-{cid}-tag-{slug_id(clean_tag)}"
                    anchors.append(anchor)
                    display_src = ebody_clean
                    for lbl in lbls:
                        ref_registry[lbl] = {
                            "label": lbl,
                            "kind": "equation",
                            "number": f"({clean_tag})",
                            "raw_num": clean_tag,
                            "badge": f"式 ({clean_tag})",
                            "title": "",
                            "chapterId": cid,
                            "chapterTitle": full_chap_title,
                            "unitId": uid,
                            "anchorId": anchor,
                            "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                            "previewMath": display_src,
                        }
                elif not has_notag:
                    counters["eq"] += 1
                    tag = f"{prefix}.{counters['eq']}"
                    anchor = f"eq-{cid}-{counters['eq']}"
                    anchors.append(anchor)
                    display_src = f"\\begin{{gathered}} {ebody_clean} \\end{{gathered}} \\tag{{{tag}}}" if env == "multline" else f"{ebody_clean} \\tag{{{tag}}}"
                    for lbl in lbls:
                        ref_registry[lbl] = {
                            "label": lbl,
                            "kind": "equation",
                            "number": f"({tag})",
                            "raw_num": tag,
                            "badge": f"式 ({tag})",
                            "title": "",
                            "chapterId": cid,
                            "chapterTitle": full_chap_title,
                            "unitId": uid,
                            "anchorId": anchor,
                            "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                            "previewMath": display_src,
                        }
                else:
                    display_src = f"\\begin{{gathered}} {ebody_clean} \\end{{gathered}}" if env == "multline" else ebody_clean
                anchor_str = f"@@OCW_EQ_ANCHOR:{','.join(anchors)}@@" if anchors else ""
                out_eq.append(f"\n\n{anchor_str}\n\n\\[\n{display_src}\n\\]\n\n")
                pos = after_end
                continue

            rows = split_top_level_latex_rows(ebody)
            new_rows = []
            row_anchors = []
            for r in rows:
                rlbls = re.findall(r"\\label\{([^}]+)\}", r)
                r_clean = re.sub(r"\\label\{[^}]+\}", "", r).strip()
                if not r_clean:
                    continue
                has_notag = ("\\nonumber" in r_clean) or ("\\notag" in r_clean)
                r_no_nt = r_clean.replace("\\nonumber", "").replace("\\notag", "").strip()
                if not has_notag:
                    counters["eq"] += 1
                    tag = f"{prefix}.{counters['eq']}"
                    anchor = f"eq-{cid}-{counters['eq']}"
                    row_anchors.append(anchor)
                    new_rows.append(f"{r_no_nt} \\tag{{{tag}}}")
                    preview_row = r_no_nt.replace("&", " ") + f" \\tag{{{tag}}}"
                    for lbl in rlbls:
                        ref_registry[lbl] = {
                            "label": lbl,
                            "kind": "equation",
                            "number": f"({tag})",
                            "raw_num": tag,
                            "badge": f"式 ({tag})",
                            "title": "",
                            "chapterId": cid,
                            "chapterTitle": full_chap_title,
                            "unitId": uid,
                            "anchorId": anchor,
                            "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                            "previewMath": preview_row,
                        }
                else:
                    new_rows.append(f"{r_no_nt} \\notag")
            anchor_str = f"@@OCW_EQ_ANCHOR:{','.join(row_anchors)}@@" if row_anchors else ""
            out_eq.append(f"\n\n{anchor_str}\n\n\\[\n\\begin{{{env}}}\n" + " \\\\\n".join(new_rows) + f"\n\\end{{{env}}}\n\\]\n\n")
            pos = after_end
        unit_tex = "".join(out_eq)

        # Wrap theorem-like envs and proofs
        pat = re.compile(rf"\\begin\{{({env_names_re}|proof)\}}")
        out_env = []
        pos = 0
        while True:
            m = pat.search(unit_tex, pos)
            if not m:
                out_env.append(unit_tex[pos:])
                break
            out_env.append(unit_tex[pos : m.start()])
            ename = m.group(1)
            opt_title, after_opt = parse_bracket_arg(unit_tex, m.end())
            end_body, after_end = find_matching_end(unit_tex, ename, after_opt)
            ebody = unit_tex[after_opt:end_body]
            if ename == "proof":
                pt = clean_inline_tex_title(opt_title) if opt_title else "证明"
                key = f"{cid}_{uid}_proof_{len(env_payloads)}"
                env_payloads[key] = {"title": pt}
                out_env.append(f"\n\n@@OCW_PROOF_START:{key}@@\n\n{ebody.strip()}\n\n@@OCW_PROOF_END:{key}@@\n\n")
            else:
                counters["env"] += 1
                label_zh, css_kind = ENV_MAP[ename]
                num = f"{prefix}.{counters['env']}"
                badge = f"{label_zh} {num}"
                title_clean = clean_inline_tex_title(opt_title) if opt_title else ""
                anchor = f"env-{cid}-{counters['env']}"
                lbls = re.findall(r"\\label\{([^}]+)\}", ebody)
                ebody_clean = re.sub(r"\\label\{[^}]+\}", "", ebody).strip()
                key = f"{cid}_{uid}_env_{counters['env']}"
                env_payloads[key] = {"kind": css_kind, "badge": badge, "title": title_clean, "anchorId": anchor}
                for lbl in lbls:
                    ref_registry[lbl] = {
                        "label": lbl,
                        "kind": "env",
                        "number": num,
                        "badge": badge,
                        "title": title_clean,
                        "chapterId": cid,
                        "chapterTitle": full_chap_title,
                        "unitId": uid,
                        "anchorId": anchor,
                        "href": f"/courses/optimal-transport/{cid}/{uid}#{anchor}",
                        "previewTeX": ebody_clean[:500] + ("…" if len(ebody_clean) > 500 else ""),
                    }
                out_env.append(f"\n\n@@OCW_ENV_START:{key}@@\n\n{ebody_clean}\n\n@@OCW_ENV_END:{key}@@\n\n")
            pos = after_end
        unit_tex = "".join(out_env)
        unit_tex = re.sub(r"\\label\{([^}]+)\}", "", unit_tex)
        return unit_tex

    for sl in raw_slices:
        rewritten_chunks.append(f"\n\n@@OCW_UNIT:{sl['id']}@@\n\n" + rewrite_unit_tex(sl["tex"], sl, allow_subs=True))

    # Exercises & paired solutions unit (ch01..ch25)
    if doc["ex_path"] and doc["ex_path"].exists():
        ch_n = int(prefix)
        ex_intro, ex_items = parse_exercises_list(doc["ex_path"], ch_n)
        _, sol_map = parse_solutions_map(doc["sol_path"], ch_n) if doc["sol_path"] else ("", {})

        ex_unit_slice = {
            "id": "exercises",
            "number": "",
            "title": "习题与解答",
            "isAdvanced": False,
            "kind": "section",
            "subsections": [],
        }
        raw_slices.append(ex_unit_slice)

        ex_tex_parts: list[str] = [f"\n\n@@OCW_UNIT:exercises@@\n\n"]
        if ex_intro:
            ex_tex_parts.append(ex_intro + "\n\n")

        for item_idx, ex in enumerate(ex_items, 1):
            ex_num = ex["num"]
            anchor = f"exr-{cid}-{item_idx}"
            badge = f"习题 {ex_num}"
            if ex["label"]:
                ref_registry[ex["label"]] = {
                    "label": ex["label"],
                    "kind": "exercise",
                    "number": ex_num,
                    "badge": badge,
                    "title": ex["title"],
                    "chapterId": cid,
                    "chapterTitle": full_chap_title,
                    "unitId": "exercises",
                    "anchorId": anchor,
                    "href": f"/courses/optimal-transport/{cid}/exercises#{anchor}",
                    "previewTeX": ex["title"] or ex["bodyTex"][:350],
                }
            ex_unit_slice["subsections"].append(
                {"id": anchor, "number": ex_num, "title": ex["title"] or badge}
            )
            key = f"{cid}_exr_{item_idx}"
            sol_tex = sol_map.get(ex_num, "")
            exercise_payloads[key] = {
                "anchorId": anchor,
                "badge": badge,
                "title": ex["title"],
                "solLabel": f"参考解答 {ex_num}",
                "hasSol": bool(sol_tex),
            }
            ex_tex_parts.append(f"\n\n@@OCW_EXR_HEAD:{key}@@\n\n{ex['bodyTex']}\n\n")
            if sol_tex:
                ex_tex_parts.append(f"@@OCW_EXR_SOL:{key}@@\n\n{sol_tex}\n\n")
            ex_tex_parts.append(f"@@OCW_EXR_END:{key}@@\n\n")

        rewritten_chunks.append("".join(ex_tex_parts))

    # Labs unit (ch06..ch25)
    labs = collect_labs_for_doc(cid)
    if labs["python"] or labs["certificates"]:
        raw_slices.append(
            {
                "id": "code",
                "number": "",
                "title": "数值证书",
                "isAdvanced": False,
                "kind": "code",
                "subsections": [],
            }
        )
        rewritten_chunks.append(
            "\n\n@@OCW_UNIT:code@@\n\n本章提供用于验证命题、算法残差与均衡条件的配套 Python 求解器及数值证书输出记录。切换下方标签页可对比源码与完整运行结果。\n\n"
        )

    return {
        "doc": doc,
        "part": part_info,
        "title": chap_title,
        "full_title": full_chap_title,
        "slices": raw_slices,
        "joined_tex": "\n".join(rewritten_chunks),
        "env_payloads": env_payloads,
        "table_payloads": table_payloads,
        "figure_payloads": figure_payloads,
        "exercise_payloads": exercise_payloads,
        "labs": labs,
    }


def protect_refs_for_pandoc(tex: str) -> str:
    tex = tex.replace("\\begin{psmallmatrix}", "\\bigl(\\begin{smallmatrix}")
    tex = tex.replace("\\end{psmallmatrix}", "\\end{smallmatrix}\\bigr)")
    tex = re.sub(r"\\eqref\{([^}]+)\}", r"@@OCW_REF:eqref:\1@@", tex)
    tex = re.sub(r"\\ref\{([^}]+)\}", r"@@OCW_REF:ref:\1@@", tex)
    return tex


def postprocess_pandoc_html(
    pandoc_html: str,
    prep: dict[str, Any],
    ref_registry: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    cid = prep["doc"]["id"]
    h = pandoc_html

    h = re.sub(
        r"(?:<p>)?@@OCW_SUBSEC:([^:@]+):(.*?)@@(?:</p>)?",
        lambda m: (
            f'<h3 id="{html.escape(m.group(1))}" class="ocw-subsection">'
            f'<span>{m.group(2)}</span>'
            f'<a href="#{html.escape(m.group(1))}" class="ocw-anchor-link" aria-label="复制本节锚点">#</a>'
            f'</h3>'
        ),
        h,
        flags=re.S,
    )

    for key, fmeta in prep["figure_payloads"].items():
        cap_html = tex_snippet_to_html(fmeta["captionTeX"]) if fmeta["captionTeX"] else ""
        inner_vis = f'<img src="{html.escape(fmeta["imgSrc"])}" alt="{html.escape(fmeta["badge"])}" loading="lazy" class="ocw-figure-img" />'
        fig_html = (
            f'<figure id="{html.escape(fmeta["anchorId"])}" class="ocw-figure">'
            f'<div class="ocw-figure-frame">{inner_vis}</div>'
            f'<figcaption class="ocw-figure-caption"><span class="ocw-fig-badge">{html.escape(fmeta["badge"])}</span>'
            f'{cap_html}</figcaption></figure>'
        )
        h = re.sub(rf"(?:<p>)?@@OCW_FIG:{re.escape(key)}@@(?:</p>)?", lambda _m, out=fig_html: out, h)

    for key, tmeta in prep["table_payloads"].items():
        cap_html = tex_snippet_to_html(tmeta["captionTeX"]) if tmeta["captionTeX"] else ""
        t_start = rf"(?:<p>)?@@OCW_TAB_START:{re.escape(key)}@@(?:</p>)?"
        t_end = rf"(?:<p>)?@@OCW_TAB_END:{re.escape(key)}@@(?:</p>)?"
        h = re.sub(
            t_start,
            lambda _m, tm=tmeta, ch=cap_html: (
                f'<figure id="{html.escape(tm["anchorId"])}" class="ocw-table-figure">'
                + (
                    f'<figcaption class="ocw-table-caption"><span class="ocw-fig-badge">{html.escape(tm["badge"])}</span>{ch}</figcaption>'
                    if ch
                    else ""
                )
                + f'<div tabindex="0" role="region" aria-label="{html.escape(tm["badge"])}" class="ocw-table-wrap">'
            ),
            h,
        )
        h = re.sub(t_end, "</div></figure>", h)

    h = postprocess_html_tables(h)

    for key, emeta in prep["env_payloads"].items():
        if "kind" in emeta:
            s_pat = rf"(?:<p>)?@@OCW_ENV_START:{re.escape(key)}@@(?:</p>)?"
            e_pat = rf"(?:<p>)?@@OCW_ENV_END:{re.escape(key)}@@(?:</p>)?"
            title_span = f'<span class="ocw-env-title">{html.escape(emeta["title"])}</span>' if emeta["title"] else ""
            head_html = (
                f'<aside id="{html.escape(emeta["anchorId"])}" class="ocw-env ocw-env--{html.escape(emeta["kind"])}">'
                f'<div class="ocw-env-head">'
                f'<span class="ocw-env-badge">{html.escape(emeta["badge"])}</span>'
                f'{title_span}'
                f'<a href="#{html.escape(emeta["anchorId"])}" class="ocw-anchor-link" aria-label="锚点链接">#</a>'
                f'</div><div class="ocw-env-body">'
            )
            h = re.sub(s_pat, lambda _m, hh=head_html: hh, h)
            h = re.sub(e_pat, "</div></aside>", h)
        else:
            s_pat = rf"(?:<p>)?@@OCW_PROOF_START:{re.escape(key)}@@(?:</p>)?"
            e_pat = rf"(?:<p>)?@@OCW_PROOF_END:{re.escape(key)}@@(?:</p>)?"
            pt = emeta.get("title") or "证明"
            head_html = (
                f'<details class="ocw-proof">'
                f'<summary class="ocw-proof-summary"><span class="ocw-proof-label">{html.escape(pt)}</span>'
                f'<span class="ocw-proof-hint">展开推导</span></summary>'
                f'<div class="ocw-proof-body">'
            )
            h = re.sub(s_pat, lambda _m, hh=head_html: hh, h)
            h = re.sub(e_pat, '<span class="ocw-qed" aria-hidden="true">■</span></div></details>', h)

    # Exercises & paired collapsible solutions
    for key, xmeta in prep["exercise_payloads"].items():
        title_span = f'<span class="ocw-env-title">{html.escape(xmeta["title"])}</span>' if xmeta["title"] else ""
        head_html = (
            f'<section id="{html.escape(xmeta["anchorId"])}" class="ocw-env ocw-env--example ocw-exercise">'
            f'<div class="ocw-env-head">'
            f'<span class="ocw-env-badge">{html.escape(xmeta["badge"])}</span>'
            f'{title_span}'
            f'<a href="#{html.escape(xmeta["anchorId"])}" class="ocw-anchor-link" aria-label="锚点链接">#</a>'
            f'</div><div class="ocw-env-body">'
        )
        sol_html = (
            f'</div><details class="ocw-proof ocw-solution">'
            f'<summary class="ocw-proof-summary"><span class="ocw-proof-label">{html.escape(xmeta["solLabel"])}</span>'
            f'<span class="ocw-proof-hint">展开解答</span></summary>'
            f'<div class="ocw-proof-body">'
        )
        end_html = "</div></details></section>" if xmeta["hasSol"] else "</div></section>"
        h = re.sub(rf"(?:<p>)?@@OCW_EXR_HEAD:{re.escape(key)}@@(?:</p>)?", lambda _m, hh=head_html: hh, h)
        if xmeta["hasSol"]:
            h = re.sub(rf"(?:<p>)?@@OCW_EXR_SOL:{re.escape(key)}@@(?:</p>)?", lambda _m, sh=sol_html: sh, h)
        h = re.sub(rf"(?:<p>)?@@OCW_EXR_END:{re.escape(key)}@@(?:</p>)?", lambda _m, eh=end_html: eh, h)

    def repl_eq_anchor(m: re.Match[str]) -> str:
        raw_ids = m.group(1) or m.group(2) or ""
        ids = [x.strip() for x in raw_ids.split(",") if x.strip()]
        return "".join(f'<span id="{html.escape(i)}" class="ocw-eq-anchor"></span>' for i in ids)

    h = re.sub(r"<p>\s*@@OCW_EQ_ANCHOR:([^@]+)@@\s*</p>|@@OCW_EQ_ANCHOR:([^@]+)@@", repl_eq_anchor, h)

    refs_match = re.search(r'<div id="refs" class="references[^"]*"[^>]*>.*</div>\s*$', h, flags=re.S)
    refs_html = ""
    if refs_match:
        refs_html = refs_match.group(0)
        h = h[: refs_match.start()]

    def repl_ref(m: re.Match[str]) -> str:
        mode, lbl = m.group(1), m.group(2)
        info = ref_registry.get(lbl)
        if not info:
            return html.escape(lbl)
        disp = info["number"] if mode == "eqref" else info.get("raw_num", info["number"])
        return (
            f'<a href="{html.escape(info["href"])}" class="ocw-ref" '
            f'data-ref="{html.escape(lbl)}">{html.escape(disp)}</a>'
        )

    h = re.sub(r"@@OCW_REF:(ref|eqref):([^@]+)@@", repl_ref, h)

    unit_parts = re.split(r"(?:<p>)?@@OCW_UNIT:([^@]+)@@(?:</p>)?", h)
    html_by_uid: dict[str, str] = {}
    for idx in range(1, len(unit_parts), 2):
        uid = unit_parts[idx].strip()
        uhtml = unit_parts[idx + 1].strip() if idx + 1 < len(unit_parts) else ""
        html_by_uid[uid] = uhtml

    final_units: list[dict[str, Any]] = []
    for sl in prep["slices"]:
        uid = sl["id"]
        final_units.append(
            {
                "id": uid,
                "number": sl["number"],
                "title": sl["title"],
                "isAdvanced": sl["isAdvanced"],
                "kind": sl["kind"],
                "subsections": sl.get("subsections", []),
                "html": html_by_uid.get(uid, ""),
            }
        )

    if refs_html and final_units:
        final_units.append(
            {
                "id": "references",
                "number": "",
                "title": "参考文献",
                "isAdvanced": False,
                "kind": "summary",
                "subsections": [],
                "html": f'<section class="ocw-bibliography">{refs_html}</section>',
            }
        )

    return {
        "id": cid,
        "partId": prep["part"]["id"],
        "partTitle": prep["part"]["title"],
        "volume": prep["part"]["volume"],
        "numberLabel": prep["doc"]["number_label"],
        "shortLabel": prep["doc"]["short_label"],
        "title": prep["title"],
        "fullTitle": prep["full_title"],
        "pdfUrl": prep["doc"]["pdf_url"],
        "objectives": [],
        "prerequisitesHtml": "",
        "readingGuideHtml": "",
        "units": final_units,
        "labs": prep["labs"],
    }


def main() -> int:
    if not PANDOC_EXE.exists():
        print(f"Pandoc not found at {PANDOC_EXE}", file=sys.stderr)
        return 1

    OUT_COURSE.mkdir(parents=True, exist_ok=True)
    OUT_CHAPTERS.mkdir(parents=True, exist_ok=True)

    docs = build_doc_specs()
    print(f"Rasterizing figures across {len(docs)} documents...")
    fig_map = rasterize_all_figures(docs)
    print(f"Rasterized/verified {len(fig_map)} figures.")

    bib_preambles, bib_entries = extract_bibtex_entries(SRC_ROOT / "book_ot.bib")

    ref_registry: dict[str, dict[str, Any]] = {}
    prepared: list[dict[str, Any]] = []

    print("Pass 1: Parsing 25 OT chapters (with 683 exercises & solutions) + 5 appendices...")
    for d in docs:
        prep = preprocess_doc(d, fig_map, ref_registry)
        prepared.append(prep)
    print(f"Registered {len(ref_registry)} cross-reference labels.")

    manifest_chapters: list[dict[str, Any]] = []
    search_index: list[dict[str, Any]] = []

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = pathlib.Path(tmpdir)
        for prep in prepared:
            cid = prep["doc"]["id"]
            tex_body = protect_refs_for_pandoc(prep["joined_tex"])

            cited_keys = set()
            for cm in re.finditer(r"\\(?:textcite|parencite|cite)(?:\[[^\]]*\])?\{([^}]+)\}", tex_body):
                for k in cm.group(1).split(","):
                    if k.strip():
                        cited_keys.add(k.strip())

            chapter_bib = tmp_path / f"{cid}.bib"
            bib_chunks = list(bib_preambles)
            for k in sorted(cited_keys):
                if k in bib_entries:
                    bib_chunks.append(bib_entries[k])
            chapter_bib.write_text("\n\n".join(bib_chunks), encoding="utf-8")

            doc_header = "\\documentclass{article}\n\\begin{document}\n" + tex_body + "\n\\end{document}\n"
            tex_file = tmp_path / f"{cid}.tex"
            tex_file.write_text(doc_header, encoding="utf-8")

            cmd = [str(PANDOC_EXE), str(tex_file), "-f", "latex", "-t", "html5", "--katex", "--wrap=none"]
            if cited_keys:
                cmd.extend(["--citeproc", "--bibliography", str(chapter_bib)])

            proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
            if proc.returncode != 0:
                print(f"[ERROR] pandoc failed on {cid}: {proc.stderr}", file=sys.stderr)
                return 1

            chapter_json = postprocess_pandoc_html(proc.stdout, prep, ref_registry)
            out_file = OUT_CHAPTERS / f"{cid}.json"
            out_file.write_text(json.dumps(chapter_json, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

            manifest_chapters.append(
                {
                    "id": cid,
                    "partId": chapter_json["partId"],
                    "partTitle": chapter_json["partTitle"],
                    "volume": chapter_json["volume"],
                    "numberLabel": chapter_json["numberLabel"],
                    "shortLabel": chapter_json["shortLabel"],
                    "title": chapter_json["title"],
                    "fullTitle": chapter_json["fullTitle"],
                    "pdfUrl": chapter_json["pdfUrl"],
                    "hasLabs": bool(chapter_json["labs"]["python"] or chapter_json["labs"]["certificates"]),
                    "units": [
                        {
                            "id": u["id"],
                            "number": u["number"],
                            "title": u["title"],
                            "isAdvanced": u["isAdvanced"],
                            "kind": u["kind"],
                        }
                        for u in chapter_json["units"]
                    ],
                }
            )

            search_index.append(
                {
                    "kind": "chapter",
                    "badge": chapter_json["numberLabel"],
                    "title": chapter_json["title"],
                    "chapterId": cid,
                    "href": f"/courses/optimal-transport/{cid}",
                }
            )
            for u in chapter_json["units"]:
                if u["id"] not in ("overview", "references"):
                    search_index.append(
                        {
                            "kind": "section",
                            "badge": u["number"] or chapter_json["numberLabel"],
                            "title": u["title"],
                            "chapterTitle": chapter_json["fullTitle"],
                            "href": f"/courses/optimal-transport/{cid}/{u['id']}",
                        }
                    )
            print(
                f"  compiled {cid}: {len(chapter_json['units'])} units, "
                f"{len(prep['exercise_payloads'])} exercises, "
                f"{len(chapter_json['labs']['python'])} py, {len(chapter_json['labs']['certificates'])} certs"
            )

    for lbl, rinfo in ref_registry.items():
        if rinfo["kind"] == "env" and rinfo["title"]:
            search_index.append(
                {
                    "kind": "theorem",
                    "badge": rinfo["badge"],
                    "title": rinfo["title"],
                    "chapterTitle": rinfo["chapterTitle"],
                    "href": rinfo["href"],
                }
            )

    # Build lightweight refs.json (keep raw math spans compact for client on-hover KaTeX rendering)
    refs_out: dict[str, Any] = {}
    for lbl, rinfo in ref_registry.items():
        entry = {
            "label": rinfo["label"],
            "kind": rinfo["kind"],
            "number": rinfo["number"],
            "badge": rinfo["badge"],
            "title": rinfo.get("title", ""),
            "chapterTitle": rinfo["chapterTitle"],
            "href": rinfo["href"],
        }
        if "raw_num" in rinfo:
            entry["raw_num"] = rinfo["raw_num"]
        if "previewMath" in rinfo:
            pm = rinfo["previewMath"]
            pm = re.sub(r"\\eqref\{([^}]+)\}", lambda m: ref_registry.get(m.group(1), {}).get("number", m.group(1)), pm)
            pm = re.sub(r"\\ref\{([^}]+)\}", lambda m: ref_registry.get(m.group(1), {}).get("raw_num", ref_registry.get(m.group(1), {}).get("number", m.group(1))), pm)
            entry["previewHtml"] = f'<div class="ocw-preview-math"><span class="math display">\\[{pm}\\]</span></div>'
        elif "previewTeX" in rinfo:
            pt = rinfo["previewTeX"]
            pt = re.sub(r"\\eqref\{([^}]+)\}", lambda m: ref_registry.get(m.group(1), {}).get("number", m.group(1)), pt)
            pt = re.sub(r"\\ref\{([^}]+)\}", lambda m: ref_registry.get(m.group(1), {}).get("raw_num", ref_registry.get(m.group(1), {}).get("number", m.group(1))), pt)
            if rinfo["kind"] in ("env", "figure", "table", "exercise"):
                try:
                    entry["previewHtml"] = tex_snippet_to_html(pt)
                except Exception:
                    entry["previewHtml"] = html.escape(pt)
            else:
                entry["previewHtml"] = html.escape(pt)
        else:
            entry["previewHtml"] = html.escape(entry.get("title", ""))
        refs_out[lbl] = entry

    manifest = {
        "courseId": "optimal-transport",
        "title": "最优运输理论",
        "subtitle": "Optimal Transport Theory",
        "version": VERSION,
        "codeVersion": VERSION,
        "textbookPdfUrl": TEXTBOOK_PDF_URL,
        "codeZipUrl": CODE_ZIP_URL,
        "parts": VOLUMES_AND_PARTS,
        "chapters": manifest_chapters,
        "pathways": [
            {
                "id": "all",
                "label": "三卷通览",
                "summary": "涵盖数理基础、微观经济基础、经济学应用全书 25 章与 5 篇技术附录。",
                "chapters": [c["id"] for c in manifest_chapters],
            },
            {
                "id": "math-comp",
                "label": "数理与计算核心",
                "summary": "线性规划、Kantorovich 对偶、Brenier 理论、Wasserstein 空间、梯度流与 Sinkhorn 正则化计算。",
                "chapters": ["preface", "ch01", "ch02", "ch03", "ch04", "ch05", "ch06", "ch07", "ch08", "ch09", "app-a", "app-b", "app-c"],
            },
            {
                "id": "micro-econ",
                "label": "微观配置、匹配与机制设计",
                "summary": "以上册前三章为基础，聚焦资源配置对偶、显示偏好、双边匹配、享乐空间、团队与多维筛选。",
                "chapters": ["ch01", "ch02", "ch03", "ch04", "ch10", "ch11", "ch12", "ch13", "ch14", "ch15", "ch16", "ch17"],
            },
            {
                "id": "empirical-ot",
                "label": "统计、结构估计与因果",
                "summary": "结合计算收敛与受约束耦合，研究向量分位数、逆最优运输估计及部分识别与因果融合界。",
                "chapters": ["ch01", "ch02", "ch03", "ch07", "ch09", "ch11", "ch12", "ch18", "ch19", "ch20", "app-d"],
            },
            {
                "id": "macro-finance",
                "label": "分布宏观、空间与稳健金融",
                "summary": "包含分布动态与 HJB-FP、企业网络、空间贸易迁移、鞅最优运输及适应性分布稳健决策。",
                "chapters": ["ch05", "ch06", "ch08", "ch09", "ch10", "ch21", "ch22", "ch23", "ch24", "ch25", "app-e"],
            },
        ],
    }

    (OUT_COURSE / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT_COURSE / "search-index.json").write_text(json.dumps(search_index, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT_COURSE / "refs.json").write_text(json.dumps(refs_out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("Optimal Transport Pass 1+2 complete.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
