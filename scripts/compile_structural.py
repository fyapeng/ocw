#!/usr/bin/env python3
"""
One-way compiler from structural-estimation-v302 (LaTeX + Python + Julia)
to chunked static JSON + PNG figures for ocw.sencium.org.
"""

from __future__ import annotations

import hashlib
import html
import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
from dataclasses import dataclass, field
from typing import Any

import fitz  # PyMuPDF

SRC_ROOT = pathlib.Path(r"e:\DATA\PROJECTS\structural-estimation-v302\v3")
BOOK_ROOT = SRC_ROOT / "book"
PY_LABS_ROOT = SRC_ROOT / "labs" / "python" / "se3"
JL_SRC_ROOT = SRC_ROOT / "labs" / "julia" / "src"
JL_SCRIPTS_ROOT = SRC_ROOT / "labs" / "julia" / "scripts"
PANDOC_EXE = pathlib.Path(r"C:\Users\ENAN\miniforge3\envs\codex\Library\bin\pandoc.exe")

OCW_ROOT = pathlib.Path(r"e:\DATA\PROJECTS\sencium\sites\ocw")
OUT_COURSE = OCW_ROOT / "public" / "courses" / "structural-estimation"
OUT_CHAPTERS = OUT_COURSE / "chapters"
OUT_FIGURES = OUT_COURSE / "figures"

RELEASE_VER = "v3.0.2"
CODE_VER = "v3.0.1"
RELEASE_BASE = f"https://github.com/fyapeng/senecon-see/releases/download/{RELEASE_VER}"
CODE_ZIP_URL = f"{RELEASE_BASE}/StructuralEstimation_Code_{CODE_VER}.zip"
TEXTBOOK_PDF_URL = f"{RELEASE_BASE}/StructuralEstimation_Textbook.pdf"

ENV_MAP = {
    "definition": ("定义", "definition"),
    "assumption": ("假设", "assumption"),
    "example": ("例", "example"),
    "counterexample": ("反例", "counterexample"),
    "proposition": ("命题", "proposition"),
    "theorem": ("定理", "theorem"),
    "lemma": ("引理", "lemma"),
    "corollary": ("推论", "corollary"),
    "remark": ("说明", "remark"),
}

VOLUMES_AND_PARTS = [
    {
        "id": "front",
        "volume": "导读",
        "title": "前言",
        "chapters": ["preface"],
    },
    {
        "id": "part-1",
        "volume": "上册 · 方法基础",
        "title": "第一部分 · 概念框架",
        "chapters": ["ch01", "ch02", "ch03", "ch04", "ch05", "ch06"],
    },
    {
        "id": "part-2",
        "volume": "上册 · 方法基础",
        "title": "第二部分 · 选择理论",
        "chapters": ["ch07", "ch08", "ch09", "ch10", "ch11"],
    },
    {
        "id": "part-3",
        "volume": "下册 · 领域专题",
        "title": "第三部分 · 产业组织",
        "chapters": ["ch12", "ch13", "ch14", "ch15", "ch16"],
    },
    {
        "id": "part-4",
        "volume": "下册 · 领域专题",
        "title": "第四部分 · 劳动与公共经济",
        "chapters": ["ch17", "ch18", "ch19", "ch20", "ch21", "ch22", "ch23", "ch24"],
    },
    {
        "id": "part-5",
        "volume": "下册 · 领域专题",
        "title": "第五部分 · 宏观与贸易",
        "chapters": ["ch25", "ch26", "ch27"],
    },
    {
        "id": "part-app",
        "volume": "附录",
        "title": "附录 · 数学、编程、复现与路线",
        "chapters": ["app-a", "app-b", "app-c", "app-d"],
    },
]

PART_LOOKUP = {}
for p in VOLUMES_AND_PARTS:
    for cid in p["chapters"]:
        PART_LOOKUP[cid] = p


def build_doc_specs() -> list[dict[str, Any]]:
    specs: list[dict[str, Any]] = [
        {
            "id": "preface",
            "tex_path": BOOK_ROOT / "frontmatter" / "preface.tex",
            "prefix": "0",
            "number_label": "前言",
            "short_label": "前言",
            "is_numbered": False,
            "is_appendix": False,
            "pdf_url": TEXTBOOK_PDF_URL,
        }
    ]
    for n in range(1, 28):
        cid = f"ch{n:02d}"
        specs.append(
            {
                "id": cid,
                "tex_path": BOOK_ROOT / "chapters" / f"{cid}.tex",
                "prefix": str(n),
                "number_label": f"第 {n} 章",
                "short_label": f"{n}",
                "is_numbered": True,
                "is_appendix": False,
                "pdf_url": f"{RELEASE_BASE}/StructuralEstimation_{cid}.pdf",
            }
        )
    app_files = [
        ("app-a", "A", "math.tex"),
        ("app-b", "B", "programming.tex"),
        ("app-c", "C", "replication.tex"),
        ("app-d", "D", "field-routes.tex"),
    ]
    for aid, letter, fname in app_files:
        specs.append(
            {
                "id": aid,
                "tex_path": BOOK_ROOT / "appendices" / fname,
                "prefix": letter,
                "number_label": f"附录 {letter}",
                "short_label": letter,
                "is_numbered": True,
                "is_appendix": True,
                "pdf_url": f"{RELEASE_BASE}/StructuralEstimation_appendix{letter}.pdf",
            }
        )
    return specs


def strip_latex_comments(text: str) -> str:
    """Strip unescaped % comments while preserving lstlisting blocks verbatim."""
    out_lines: list[str] = []
    in_listing = False
    for line in text.splitlines():
        if re.search(r"\\begin\{lstlisting\}", line):
            in_listing = True
            out_lines.append(line)
            continue
        if in_listing:
            out_lines.append(line)
            if re.search(r"\\end\{lstlisting\}", line):
                in_listing = False
            continue
        # Remove unescaped % comment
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
    """Read {...} starting at or after whitespace from pos, supporting balanced nested braces."""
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
    """Read optional [...] starting at or after whitespace from pos."""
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


def clean_inline_tex_title(raw: str) -> tuple[str, bool]:
    """Strip \\Adv marker and simple formatting for UI navigation titles."""
    is_adv = ("\\Adv" in raw) or ("★" in raw)
    s = raw.replace("\\Adv", "").replace("★", "")
    s = re.sub(r"\\texorpdfstring\{([^}]*)\}\{([^}]*)\}", r"\2", s)
    s = re.sub(r"\\term\{([^}]*)\}", r"\1", s)
    s = re.sub(r"\\textbf\{([^}]*)\}", r"\1", s)
    s = s.replace("~", " ").strip()
    return re.sub(r"\s+", " ", s), is_adv


def slug_id(label: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9_-]+", "-", label).strip("-").lower()
    if not s:
        s = hashlib.sha1(label.encode("utf-8")).hexdigest()[:8]
    return s


def split_top_level_latex_rows(body: str) -> list[str]:
    """Split align/gather rows on top-level \\\\ (not inside nested begin..end like cases/aligned/matrix)."""
    rows: list[str] = []
    cur: list[str] = []
    i = 0
    n = len(body)
    env_depth = 0
    while i < n:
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
        if env_depth == 0 and body.startswith("\\\\", i):
            # Also skip optional [length] after \\
            cur_str = "".join(cur)
            rows.append(cur_str)
            cur = []
            i += 2
            # check optional [dimension]
            while i < n and body[i] == " ":
                i += 1
            if i < n and body[i] == "[":
                end_b = body.find("]", i)
                if end_b != -1 and end_b - i < 20:
                    i = end_b + 1
            continue
        cur.append(body[i])
        i += 1
    tail = "".join(cur).strip()
    if tail or not rows:
        rows.append("".join(cur))
    return rows


def find_matching_end(text: str, env_name: str, start_after_begin: int) -> tuple[int, int]:
    """Return (body_end_idx, after_end_idx) handling nested \\begin{env_name}..\\end{env_name}."""
    b_pat = f"\\begin{{{env_name}}}"
    e_pat = f"\\end{{{env_name}}}"
    depth = 1
    i = start_after_begin
    n = len(text)
    while i < n:
        if text.startswith("\\begin{lstlisting}", i):
            close = text.find("\\end{lstlisting}", i)
            if close != -1:
                i = close + len("\\end{lstlisting}")
                continue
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
    """Parse references.bib into preamble lines and {key: raw_entry}."""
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
    """Rasterize every referenced figure PDF -> 2.2x PNG under public/courses/.../figures."""
    fig_map: dict[str, str] = {}
    OUT_FIGURES.mkdir(parents=True, exist_ok=True)
    for doc in docs:
        tex = doc["tex_path"].read_text(encoding="utf-8")
        for m in re.finditer(r"\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}", tex):
            rel = m.group(1).strip()
            if rel in fig_map:
                continue
            src = BOOK_ROOT / rel
            if not src.exists():
                print(f"[WARN] missing figure: {src}", file=sys.stderr)
                continue
            rel_no_fig = rel[len("figures/"):] if rel.startswith("figures/") else rel
            if src.suffix.lower() == ".pdf":
                out_rel = pathlib.Path(rel_no_fig).with_suffix(".png")
                dst = OUT_FIGURES / out_rel
                dst.parent.mkdir(parents=True, exist_ok=True)
                if not dst.exists() or src.stat().st_mtime > dst.stat().st_mtime:
                    pdf_doc = fitz.open(src)
                    page = pdf_doc[0]
                    pix = page.get_pixmap(matrix=fitz.Matrix(2.2, 2.2), alpha=False)
                    pix.save(str(dst))
                    pdf_doc.close()
                fig_map[rel] = f"/courses/structural-estimation/figures/{out_rel.as_posix()}"
            else:
                dst = OUT_FIGURES / rel_no_fig
                dst.parent.mkdir(parents=True, exist_ok=True)
                dst.write_bytes(src.read_bytes())
                fig_map[rel] = f"/courses/structural-estimation/figures/{pathlib.Path(rel_no_fig).as_posix()}"
    return fig_map


def ch02_route_svg() -> str:
    """Publication SVG faithfully reproducing Figure 2.1 (fig:id-structure-route) from ch02.tex."""
    return """<div class="ocw-tikz-wrap" role="img" aria-label="结构研究的基本路线流程图">
<svg viewBox="0 0 760 360" xmlns="http://www.w3.org/2000/svg" class="w-full max-w-[660px] mx-auto block h-auto">
  <defs>
    <marker id="ocw-arr-teal" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#1E615F"/>
    </marker>
    <marker id="ocw-arr-gold" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">
      <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill="#9A7440"/>
    </marker>
  </defs>
  <!-- Feedback dashed arrow -->
  <path d="M 132 292 L 52 292 L 52 52 L 260 52" fill="none" stroke="#9A7440" stroke-width="1.8" stroke-dasharray="6 4" marker-end="url(#ocw-arr-gold)"/>
  <text x="58" y="34" fill="#5C6468" font-size="12.5" font-family="system-ui, sans-serif">识别与估计：由数据推回 <tspan font-style="italic" font-family="Georgia, serif">s</tspan></text>

  <!-- Main forward arrows -->
  <path d="M 332 82 L 222 146" fill="none" stroke="#1E615F" stroke-width="1.8" marker-end="url(#ocw-arr-teal)"/>
  <text x="208" y="114" fill="#5C6468" font-size="12.5" font-family="system-ui, sans-serif">求解与观测</text>

  <path d="M 448 82 L 558 146" fill="none" stroke="#1E615F" stroke-width="1.8" marker-end="url(#ocw-arr-teal)"/>
  <text x="514" y="114" fill="#5C6468" font-size="12.5" font-family="system-ui, sans-serif">重新求解</text>

  <path d="M 205 212 L 205 262" fill="none" stroke="#1E615F" stroke-width="1.8" marker-end="url(#ocw-arr-teal)"/>
  <text x="166" y="242" fill="#5C6468" font-size="12.5" font-family="system-ui, sans-serif">抽样</text>

  <path d="M 575 212 L 575 262" fill="none" stroke="#1E615F" stroke-width="1.8" marker-end="url(#ocw-arr-teal)"/>
  <text x="586" y="242" fill="#5C6468" font-size="12.5" font-family="system-ui, sans-serif">汇总</text>

  <!-- Node s -->
  <rect x="268" y="22" width="244" height="58" rx="5" fill="#F3F6F5" stroke="#143749" stroke-width="1.4"/>
  <text x="390" y="46" text-anchor="middle" fill="#143749" font-size="14.5" font-weight="600" font-family="system-ui, sans-serif">结构 <tspan font-style="italic" font-family="Georgia, serif">s</tspan></text>
  <text x="390" y="67" text-anchor="middle" fill="#465257" font-size="12.5" font-family="system-ui, sans-serif">偏好、技术、信息、均衡选择</text>

  <!-- Node p0 -->
  <rect x="108" y="152" width="194" height="58" rx="5" fill="#F3F6F5" stroke="#143749" stroke-width="1.4"/>
  <text x="205" y="176" text-anchor="middle" fill="#143749" font-size="13.5" font-family="system-ui, sans-serif">基准环境 <tspan font-style="italic" font-family="Georgia, serif">e</tspan><tspan baseline-shift="sub" font-size="10">0</tspan> 下的</text>
  <text x="205" y="197" text-anchor="middle" fill="#143749" font-size="13.5" font-family="system-ui, sans-serif">观测分布 <tspan font-style="italic" font-family="Georgia, serif">P</tspan><tspan baseline-shift="sub" font-size="10">s,e₀</tspan></text>

  <!-- Node p1 -->
  <rect x="478" y="152" width="194" height="58" rx="5" fill="#F3F6F5" stroke="#143749" stroke-width="1.4"/>
  <text x="575" y="176" text-anchor="middle" fill="#143749" font-size="13.5" font-family="system-ui, sans-serif">政策环境 <tspan font-style="italic" font-family="Georgia, serif">e</tspan><tspan baseline-shift="super" font-size="10">★</tspan> 下的</text>
  <text x="575" y="197" text-anchor="middle" fill="#143749" font-size="13.5" font-family="system-ui, sans-serif">分布 <tspan font-style="italic" font-family="Georgia, serif">P</tspan><tspan baseline-shift="sub" font-size="10">s,e★</tspan></text>

  <!-- Node d -->
  <rect x="136" y="268" width="138" height="46" rx="5" fill="#F3F6F5" stroke="#143749" stroke-width="1.4"/>
  <text x="205" y="296" text-anchor="middle" fill="#143749" font-size="14" font-weight="600" font-family="system-ui, sans-serif">数据</text>

  <!-- Node t -->
  <rect x="498" y="268" width="154" height="46" rx="5" fill="#F3F6F5" stroke="#143749" stroke-width="1.4"/>
  <text x="575" y="296" text-anchor="middle" fill="#143749" font-size="14" font-weight="600" font-family="system-ui, sans-serif">政策量 <tspan font-style="italic" font-family="Georgia, serif">τ</tspan>(<tspan font-style="italic" font-family="Georgia, serif">s</tspan>)</text>
</svg>
</div>"""


def tex_snippet_to_html(tex_body: str, shared_macros: str) -> str:
    """Convert short title/caption LaTeX snippet using lightweight rules when trivial, or Pandoc."""
    if "\\" not in tex_body and "$" not in tex_body:
        return html.escape(tex_body.strip())
    # Strip any \label or \cite inside short caption preview if simple, or let pandoc run
    wrapped = shared_macros + "\n\\begin{document}\n" + tex_body + "\n\\end{document}\n"
    proc = subprocess.run(
        [str(PANDOC_EXE), "-f", "latex", "-t", "html5", "--katex", "--wrap=none"],
        input=wrapped,
        text=True,
        encoding="utf-8",
        capture_output=True,
        check=True,
    )
    out = proc.stdout.strip()
    out = re.sub(r"^<p>(.*)</p>$", r"\1", out, flags=re.S)
    return out


def collect_labs_for_doc(doc_id: str) -> dict[str, list[dict[str, str]]]:
    """Bundle companion Python and Julia source files for each chapter/appendix."""
    py_files: list[dict[str, str]] = []
    jl_files: list[dict[str, str]] = []

    if doc_id.startswith("ch"):
        py_dir = PY_LABS_ROOT / doc_id
        if py_dir.exists():
            for p in sorted(py_dir.glob("*.py")):
                if p.name == "__init__.py" and p.stat().st_size < 100:
                    continue
                py_files.append(
                    {
                        "name": p.name,
                        "path": f"v3/labs/python/se3/{doc_id}/{p.name}",
                        "code": p.read_text(encoding="utf-8"),
                    }
                )
        for p in sorted(JL_SRC_ROOT.glob(f"{doc_id}*.jl")):
            jl_files.append(
                {
                    "name": f"src/{p.name}",
                    "path": f"v3/labs/julia/src/{p.name}",
                    "code": p.read_text(encoding="utf-8"),
                }
            )
        for p in sorted(JL_SCRIPTS_ROOT.glob(f"{doc_id}*.jl")):
            jl_files.append(
                {
                    "name": f"scripts/{p.name}",
                    "path": f"v3/labs/julia/scripts/{p.name}",
                    "code": p.read_text(encoding="utf-8"),
                }
            )
    elif doc_id.startswith("app-"):
        if doc_id == "app-a":
            py_dir = PY_LABS_ROOT / "appendix"
            if py_dir.exists():
                for p in sorted(py_dir.glob("*.py")):
                    if p.name == "__init__.py" and p.stat().st_size < 100:
                        continue
                    py_files.append(
                        {
                            "name": p.name,
                            "path": f"v3/labs/python/se3/appendix/{p.name}",
                            "code": p.read_text(encoding="utf-8"),
                        }
                    )
            for p in [JL_SRC_ROOT / "appendix.jl", JL_SCRIPTS_ROOT / "appendix_demo.jl"]:
                if p.exists():
                    rel = p.relative_to(SRC_ROOT).as_posix()
                    jl_files.append({"name": p.name, "path": f"v3/{rel}", "code": p.read_text(encoding="utf-8")})

    return {"python": py_files, "julia": jl_files}


def preprocess_doc(
    doc: dict[str, Any],
    raw_tex: str,
    fig_map: dict[str, str],
    ref_registry: dict[str, dict[str, Any]],
) -> dict[str, Any]:
    """
    First-pass structural extraction + Pandoc-safe LaTeX rewriting.
    Populates `ref_registry` and returns prepared Pandoc source + metadata.
    """
    cid = doc["id"]
    prefix = doc["prefix"]
    is_numbered = doc["is_numbered"]
    is_appendix = doc["is_appendix"]

    # Extract local macro definitions in this file (so we also prepend them cleanly)
    local_defs: list[str] = []
    text_no_comments = strip_latex_comments(raw_tex)

    # Extract \chapter or \chapter*
    chap_m = re.search(r"\\chapter(\*?)\s*", text_no_comments)
    chap_title = doc["number_label"]
    chap_label = None
    body_start = 0
    if chap_m:
        raw_ctitle, pos_after_title = parse_braced_arg(text_no_comments, chap_m.end())
        chap_title, _ = clean_inline_tex_title(raw_ctitle)
        body_start = pos_after_title
        # scan forward for \label / \phantomsection / \addcontentsline / \markboth / \begin{refsection}
        tail_scan = text_no_comments[pos_after_title : pos_after_title + 400]
        lbl_m = re.search(r"\\label\{([^}]+)\}", tail_scan)
        if lbl_m:
            chap_label = lbl_m.group(1)

    part_info = PART_LOOKUP[cid]
    full_chap_title = (
        chap_title
        if cid == "preface"
        else f"{doc['number_label']}  {chap_title}"
    )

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
            "href": f"/courses/structural-estimation/{cid}",
            "previewTeX": chap_title,
        }

    # Grab any lines before \chapter that define macros, or anywhere in body
    body = text_no_comments[body_start:]
    for dm in re.finditer(
        r"^(\\(?:new|provide|renew)command\*?\{[^}]+\}(?:\[\d+\])?\{.*\})$",
        text_no_comments,
        re.M,
    ):
        local_defs.append(dm.group(1))
    # Strip those definitions from body if inside body, and strip refsection wrappers
    body = re.sub(r"\\(?:phantomsection|addcontentsline\{toc\}\{chapter\}\{[^}]*\}|markboth\{[^}]*\}\{[^}]*\})", "", body)
    body = body.replace("\\begin{refsection}", "").replace("\\end{refsection}", "")
    body = re.sub(r"\\label\{" + re.escape(chap_label) + r"\}", "", body, count=1) if chap_label else body
    body = re.sub(r"\\printbibliography(?:\[[^\]]*\])?", "\n\n@@OCW_BIB_HERE@@\n\n", body)

    # Remove chapter-local macro defs from body text (will be hoisted in header)
    for d in local_defs:
        body = body.replace(d, "")

    # Rewrite \begin{psmallmatrix} -> \bigl(\begin{smallmatrix}
    body = body.replace("\\begin{psmallmatrix}", "\\bigl(\\begin{smallmatrix}")
    body = body.replace("\\end{psmallmatrix}", "\\end{smallmatrix}\\bigr)")

    # Parse sections & split units while tracking counters cleanly
    units: list[dict[str, Any]] = []
    sec_num = 0
    sub_num = 0
    env_num = 0
    eq_num = 0
    tab_num = 0
    fig_num = 0
    cur_unit_id = "overview"

    # Find top-level \section / \section* outside lstlisting
    unit_boundaries: list[tuple[int, int, str, str, bool]] = []
    in_lst_ranges = [(m.start(), m.end()) for m in re.finditer(r"\\begin\{lstlisting\}.*?\\end\{lstlisting\}", body, re.S)]

    def in_listing(idx: int) -> bool:
        return any(a <= idx < b for a, b in in_lst_ranges)

    star_sec_counter = 0
    numbered_sec_counter = 0
    for sm in re.finditer(r"\\section(\*?)\s*", body):
        if in_listing(sm.start()):
            continue
        is_star = sm.group(1) == "*"
        raw_stitle, end_pos = parse_braced_arg(body, sm.end())
        clean_stitle, is_adv = clean_inline_tex_title(raw_stitle)
        if not is_star:
            numbered_sec_counter += 1
            uid = f"sec-{numbered_sec_counter:02d}"
            sec_label_num = f"{prefix}.{numbered_sec_counter}" if is_numbered else ""
        else:
            if clean_stitle == "程序演示":
                uid = "code"
            elif clean_stitle == "本章小结":
                uid = "summary"
            else:
                star_sec_counter += 1
                uid = f"sec-s{star_sec_counter:02d}"
            sec_label_num = ""
        unit_boundaries.append((sm.start(), end_pos, uid, clean_stitle, is_adv))

    # Build raw unit slices
    raw_slices: list[dict[str, Any]] = []
    first_cut = unit_boundaries[0][0] if unit_boundaries else len(body)
    raw_slices.append(
        {
            "id": "overview",
            "number": "",
            "title": "导览" if cid != "preface" else "导言",
            "raw_title": "导览" if cid != "preface" else "导言",
            "isAdvanced": False,
            "kind": "overview",
            "tex": body[:first_cut],
        }
    )
    numbered_sec_counter = 0
    for idx, (s_start, s_end, uid, stitle, is_adv) in enumerate(unit_boundaries):
        next_start = unit_boundaries[idx + 1][0] if idx + 1 < len(unit_boundaries) else len(body)
        is_num_sec = uid.startswith("sec-") and not uid.startswith("sec-s")
        num_str = ""
        if is_num_sec and is_numbered:
            numbered_sec_counter += 1
            num_str = f"{prefix}.{numbered_sec_counter}"
        raw_slices.append(
            {
                "id": uid,
                "number": num_str,
                "title": stitle,
                "raw_title": stitle,
                "isAdvanced": is_adv,
                "kind": "code" if uid == "code" else ("summary" if uid == "summary" else "section"),
                "tex": body[s_end:next_start],
            }
        )

    # Within each unit slice, perform counter allocation, label registration, and environment rewriting
    rewritten_chunks: list[str] = []
    raw_html_blocks: dict[str, str] = {}
    env_payloads: dict[str, dict[str, Any]] = {}
    table_payloads: dict[str, dict[str, Any]] = {}
    figure_payloads: dict[str, dict[str, Any]] = {}
    eq_preview_map: dict[str, str] = {}

    for sl in raw_slices:
        uid = sl["id"]
        sub_num = 0
        unit_tex = sl["tex"]
        subsections: list[dict[str, str]] = []

        # Register section label if any immediately follows \section{...}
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
                    "href": f"/courses/structural-estimation/{cid}/{uid}",
                    "previewTeX": f"{badge_txt}　{sl['title']}",
                }

        # Rewrite \subsection / \subsection* inside unit_tex
        def rewrite_subsections(txt: str) -> str:
            nonlocal sub_num
            out = []
            pos = 0
            while True:
                m = re.search(r"\\subsection(\*?)\s*", txt[pos:])
                if not m:
                    out.append(txt[pos:])
                    break
                abs_start = pos + m.start()
                out.append(txt[pos:abs_start])
                is_star = m.group(1) == "*"
                raw_t, after_t = parse_braced_arg(txt, pos + m.end())
                clean_t, sub_adv = clean_inline_tex_title(raw_t)
                # check label right after subsection
                sub_lbl = None
                lm = re.match(r"^\s*\\label\{([^}]+)\}", txt[after_t:])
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
                subsections.append(
                    {
                        "id": anchor,
                        "number": snum,
                        "title": clean_t + (" ★" if sub_adv else ""),
                    }
                )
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
                        "href": f"/courses/structural-estimation/{cid}/{uid}#{anchor}",
                        "previewTeX": f"{badge_txt}　{clean_t}",
                    }
                disp = f"{snum}　{clean_t}" if snum else clean_t
                if sub_adv:
                    disp += " ★"
                out.append(f"\n\n@@OCW_SUBSEC:{anchor}:{disp}@@\n\n")
                pos = after_t
            return "".join(out)

        unit_tex = rewrite_subsections(unit_tex)

        # Rewrite tikzpicture (ch02)
        if "\\begin{tikzpicture}" in unit_tex:
            def repl_tikz(m: re.Match[str]) -> str:
                key = f"{cid}_route"
                raw_html_blocks[key] = ch02_route_svg()
                return f"\n\n@@OCW_RAW:{key}@@\n\n"
            unit_tex = re.sub(r"\\begin\{tikzpicture\}.*?\\end\{tikzpicture\}", repl_tikz, unit_tex, flags=re.S)

        # Protect lstlisting verbatim BEFORE theorem/equation regexes
        lst_store: dict[str, str] = {}
        def hide_lst(m: re.Match[str]) -> str:
            token = f"@@OCW_LST:{cid}:{uid}:{len(lst_store)}@@"
            lang_m = re.search(r"language=([A-Za-z0-9_]+)", m.group(0))
            lang = lang_m.group(1) if lang_m else "text"
            # extract inside body after first \begin{lstlisting}[...]
            first_nl = m.group(0).find("\n")
            end_idx = m.group(0).rfind("\\end{lstlisting}")
            code = m.group(0)[first_nl + 1 : end_idx].strip("\r\n") if first_nl != -1 else ""
            lst_store[token] = f'<div class="ocw-codeblock"><div class="ocw-codeblock-head"><span>{html.escape(lang)}</span></div><pre><code class="language-{html.escape(lang.lower())}">{html.escape(code)}</code></pre></div>'
            return f"\n\n{token}\n\n"

        unit_tex = re.sub(r"\\begin\{lstlisting\}(?:\[[^\]]*\])?.*?\\end\{lstlisting\}", hide_lst, unit_tex, flags=re.S)

        # Handle Figures & Tables cleanly (tracking counters and registering labels)
        def rewrite_figures_and_tables(txt: str) -> str:
            nonlocal fig_num, tab_num
            # Figures
            def repl_fig(m: re.Match[str]) -> str:
                nonlocal fig_num
                inner = m.group(1)
                fig_num += 1
                fnum = f"{prefix}.{fig_num}"
                fbadge = f"图 {fnum}"
                anchor = f"fig-{cid}-{fig_num}"
                lbl_m = re.search(r"\\label\{([^}]+)\}", inner)
                cap = ""
                cap_m = re.search(r"\\caption\s*", inner)
                if cap_m:
                    cap, _ = parse_braced_arg(inner, cap_m.end())
                img_m = re.search(r"\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}", inner)
                raw_m = re.search(r"@@OCW_RAW:([A-Za-z0-9_]+)@@", inner)
                if lbl_m:
                    lbl = lbl_m.group(1)
                    ref_registry[lbl] = {
                        "label": lbl,
                        "kind": "figure",
                        "number": fnum,
                        "badge": fbadge,
                        "title": clean_inline_tex_title(cap)[0],
                        "chapterId": cid,
                        "chapterTitle": full_chap_title,
                        "unitId": uid,
                        "anchorId": anchor,
                        "href": f"/courses/structural-estimation/{cid}/{uid}#{anchor}",
                        "previewTeX": cap,
                    }
                key = f"{cid}_{uid}_fig_{fig_num}"
                figure_payloads[key] = {
                    "anchorId": anchor,
                    "badge": fbadge,
                    "captionTeX": cap,
                    "imgSrc": fig_map.get(img_m.group(1).strip(), "") if img_m else "",
                    "rawKey": raw_m.group(1) if raw_m else "",
                }
                return f"\n\n@@OCW_FIG:{key}@@\n\n"

            txt = re.sub(r"\\begin\{figure\}(?:\[[^\]]*\])?(.*?)\\end\{figure\}", repl_fig, txt, flags=re.S)

            # Tables
            def repl_tab(m: re.Match[str]) -> str:
                nonlocal tab_num
                inner = m.group(1)
                tab_num += 1
                tnum = f"{prefix}.{tab_num}"
                tbadge = f"表 {tnum}"
                anchor = f"tab-{cid}-{tab_num}"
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
                        "title": clean_inline_tex_title(cap)[0],
                        "chapterId": cid,
                        "chapterTitle": full_chap_title,
                        "unitId": uid,
                        "anchorId": anchor,
                        "href": f"/courses/structural-estimation/{cid}/{uid}#{anchor}",
                        "previewTeX": cap,
                    }
                # Normalize tabularx / \tabhead / \centering / caption inside tabular payload
                tab_body = inner
                if lbl_m:
                    tab_body = re.sub(r"\\label\{[^}]+\}", "", tab_body)
                if cap_m:
                    # remove \caption{...} cleanly
                    cstart = cap_m.start()
                    _, cend = parse_braced_arg(tab_body, re.search(r"\\caption\s*", tab_body).end())
                    tab_body = tab_body[:cstart] + tab_body[cend:]
                # Convert tabularx{\textwidth}{spec} -> tabular{clean_spec}
                def normalize_tabularx(tm: re.Match[str]) -> str:
                    pos = tm.end()
                    _, pos2 = parse_braced_arg(tab_body, pos)  # {\textwidth}
                    spec, pos3 = parse_braced_arg(tab_body, pos2)  # {colspec}
                    # simplify >{...} and X and p{...}
                    clean_spec = re.sub(r">\{[^}]*\}", "", spec)
                    clean_spec = re.sub(r"p\{[^}]*\}", "l", clean_spec)
                    clean_spec = clean_spec.replace("X", "l")
                    return f"\\begin{{tabular}}{{{clean_spec}}}"
                # Do manually for tabularx
                while "\\begin{tabularx}" in tab_body:
                    idx_tx = tab_body.find("\\begin{tabularx}")
                    _, p2 = parse_braced_arg(tab_body, idx_tx + len("\\begin{tabularx}"))
                    spec, p3 = parse_braced_arg(tab_body, p2)
                    cs = re.sub(r">\{[^}]*\}", "", spec)
                    cs = re.sub(r"p\{[^}]*\}", "l", cs).replace("X", "l")
                    tab_body = tab_body[:idx_tx] + f"\\begin{{tabular}}{{{cs}}}" + tab_body[p3:]
                tab_body = tab_body.replace("\\end{tabularx}", "\\end{tabular}")
                # Convert \tabhead{a \\ b} -> \textbf{a b}
                while "\\tabhead" in tab_body:
                    idx_th = tab_body.find("\\tabhead")
                    arg, p_end = parse_braced_arg(tab_body, idx_th + len("\\tabhead"))
                    cleaned = re.sub(r"\s*\\\\\s*", " ", arg)
                    tab_body = tab_body[:idx_th] + cleaned + tab_body[p_end:]
                tab_body = tab_body.replace("\\centering", "").replace("\\small", "").replace("\\footnotesize", "")

                key = f"{cid}_{uid}_tab_{tab_num}"
                table_payloads[key] = {
                    "anchorId": anchor,
                    "badge": tbadge,
                    "captionTeX": cap,
                }
                return f"\n\n@@OCW_TAB_START:{key}@@\n\n{tab_body}\n\n@@OCW_TAB_END:{key}@@\n\n"

            txt = re.sub(r"\\begin\{table\}(?:\[[^\]]*\])?(.*?)\\end\{table\}", repl_tab, txt, flags=re.S)
            return txt

        unit_tex = rewrite_figures_and_tables(unit_tex)

        # Handle equations FIRST? Wait: equations can appear INSIDE theorem environments or outside!
        # Let's rewrite equations across the entire unit slice first, BEFORE wrapping theorems,
        # so an equation inside a proposition gets numbered strictly in appearance order AND its preview TeX is captured cleanly!
        def rewrite_equations(txt: str) -> str:
            nonlocal eq_num
            eq_pat = re.compile(r"\\begin\{(equation\*?|align\*?|gather|multline)\}")
            out = []
            pos = 0
            while True:
                m = eq_pat.search(txt, pos)
                if not m:
                    out.append(txt[pos:])
                    break
                out.append(txt[pos : m.start()])
                env = m.group(1)
                end_body, after_end = find_matching_end(txt, env, m.end())
                ebody = txt[m.end() : end_body]

                if env in ("equation*", "align*"):
                    # Keep unnumbered, strip any accidental \label
                    ebody_clean = re.sub(r"\\label\{[^}]+\}", "", ebody)
                    if env == "equation*":
                        out.append(f"\n\\[\n{ebody_clean.strip()}\n\\]\n")
                    else:
                        out.append(f"\n\\[\n\\begin{{aligned}}\n{ebody_clean.strip()}\n\\end{{aligned}}\n\\]\n")
                    pos = after_end
                    continue

                if env in ("equation", "multline"):
                    lbls = re.findall(r"\\label\{([^}]+)\}", ebody)
                    ebody_clean = re.sub(r"\\label\{[^}]+\}", "", ebody).strip()
                    has_notag = ("\\nonumber" in ebody_clean) or ("\\notag" in ebody_clean)
                    ebody_clean = ebody_clean.replace("\\nonumber", "").replace("\\notag", "").strip()
                    anchors: list[str] = []
                    if not has_notag:
                        eq_num += 1
                        tag = f"{prefix}.{eq_num}"
                        anchor = f"eq-{cid}-{eq_num}"
                        anchors.append(anchor)
                        if env == "multline":
                            preview_src = f"\\begin{{gathered}} {ebody_clean} \\end{{gathered}} \\tag{{{tag}}}"
                            display_src = preview_src
                        else:
                            preview_src = f"{ebody_clean} \\tag{{{tag}}}"
                            display_src = preview_src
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
                                "href": f"/courses/structural-estimation/{cid}/{uid}#{anchor}",
                                "previewMath": preview_src,
                            }
                    else:
                        display_src = f"\\begin{{gathered}} {ebody_clean} \\end{{gathered}}" if env == "multline" else ebody_clean
                    anchor_str = f"@@OCW_EQ_ANCHOR:{','.join(anchors)}@@" if anchors else ""
                    out.append(f"\n\n{anchor_str}\n\n\\[\n{display_src}\n\\]\n\n")
                    pos = after_end
                    continue

                # align / gather: per-row numbering & tags
                rows = split_top_level_latex_rows(ebody)
                new_rows: list[str] = []
                row_anchors: list[str] = []
                for r in rows:
                    rlbls = re.findall(r"\\label\{([^}]+)\}", r)
                    r_clean = re.sub(r"\\label\{[^}]+\}", "", r).strip()
                    # skip empty trailing row after \\
                    if not r_clean:
                        continue
                    has_notag = ("\\nonumber" in r_clean) or ("\\notag" in r_clean)
                    r_clean_no_nt = r_clean.replace("\\nonumber", "").replace("\\notag", "").strip()
                    if not has_notag:
                        eq_num += 1
                        tag = f"{prefix}.{eq_num}"
                        anchor = f"eq-{cid}-{eq_num}"
                        row_anchors.append(anchor)
                        new_rows.append(f"{r_clean_no_nt} \\tag{{{tag}}}")
                        # Preview single row cleanly (strip alignment & or convert to single line)
                        preview_row = r_clean_no_nt.replace("&", " ")
                        preview_row = f"{preview_row} \\tag{{{tag}}}"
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
                                "href": f"/courses/structural-estimation/{cid}/{uid}#{anchor}",
                                "previewMath": preview_row,
                            }
                    else:
                        new_rows.append(f"{r_clean_no_nt} \\notag")
                anchor_str = f"@@OCW_EQ_ANCHOR:{','.join(row_anchors)}@@" if row_anchors else ""
                joined_rows = " \\\\\n".join(new_rows)
                out.append(f"\n\n{anchor_str}\n\n\\[\n\\begin{{{env}}}\n{joined_rows}\n\\end{{{env}}}\n\\]\n\n")
                pos = after_end
            return "".join(out)

        unit_tex = rewrite_equations(unit_tex)

        # Wrap theorem-like environments & proofs
        env_names_re = "|".join(ENV_MAP.keys())
        def rewrite_theorems_and_proofs(txt: str) -> str:
            nonlocal env_num
            pat = re.compile(rf"\\begin\{{({env_names_re}|proof)\}}")
            out = []
            pos = 0
            while True:
                m = pat.search(txt, pos)
                if not m:
                    out.append(txt[pos:])
                    break
                out.append(txt[pos : m.start()])
                ename = m.group(1)
                opt_title, after_opt = parse_bracket_arg(txt, m.end())
                end_body, after_end = find_matching_end(txt, ename, after_opt)
                ebody = txt[after_opt:end_body]
                if ename == "proof":
                    pt = clean_inline_tex_title(opt_title)[0] if opt_title else "证明"
                    key = f"{cid}_{uid}_proof_{len(env_payloads)}"
                    env_payloads[key] = {"title": pt}
                    out.append(f"\n\n@@OCW_PROOF_START:{key}@@\n\n{ebody.strip()}\n\n@@OCW_PROOF_END:{key}@@\n\n")
                else:
                    env_num += 1
                    label_zh, css_kind = ENV_MAP[ename]
                    num = f"{prefix}.{env_num}"
                    badge = f"{label_zh} {num}"
                    title_clean = clean_inline_tex_title(opt_title)[0] if opt_title else ""
                    anchor = f"env-{cid}-{env_num}"
                    # Look for \label{...} at start or inside env (note equation labels were already stripped above!)
                    lbls = re.findall(r"\\label\{([^}]+)\}", ebody)
                    ebody_clean = re.sub(r"\\label\{[^}]+\}", "", ebody).strip()
                    key = f"{cid}_{uid}_env_{env_num}"
                    env_payloads[key] = {
                        "kind": css_kind,
                        "badge": badge,
                        "title": title_clean,
                        "anchorId": anchor,
                    }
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
                            "href": f"/courses/structural-estimation/{cid}/{uid}#{anchor}",
                            "previewTeX": ebody_clean[:600] + ("…" if len(ebody_clean) > 600 else ""),
                        }
                    out.append(f"\n\n@@OCW_ENV_START:{key}@@\n\n{ebody_clean}\n\n@@OCW_ENV_END:{key}@@\n\n")
                pos = after_end
            return "".join(out)

        unit_tex = rewrite_theorems_and_proofs(unit_tex)

        # Strip \label{...} leftovers if any (e.g. inside overview?)
        unit_tex = re.sub(r"\\label\{([^}]+)\}", "", unit_tex)

        # Restore lstlisting placeholder token (kept wrapped so Pandoc won't alter HTML)
        rewritten_chunks.append(f"\n\n@@OCW_UNIT:{uid}@@\n\n" + unit_tex)
        sl["subsections"] = subsections
        sl["lst_store"] = lst_store

    return {
        "doc": doc,
        "part": part_info,
        "title": chap_title,
        "full_title": full_chap_title,
        "local_defs": local_defs,
        "slices": raw_slices,
        "joined_tex": "\n".join(rewritten_chunks),
        "raw_html_blocks": raw_html_blocks,
        "env_payloads": env_payloads,
        "table_payloads": table_payloads,
        "figure_payloads": figure_payloads,
    }


def protect_refs_for_pandoc(tex: str) -> str:
    """Replace \\ref{...} and \\eqref{...} with protected tokens before running Pandoc."""
    tex = re.sub(r"\\eqref\{([^}]+)\}", r"@@OCW_REF:eqref:\1@@", tex)
    tex = re.sub(r"\\ref\{([^}]+)\}", r"@@OCW_REF:ref:\1@@", tex)
    # Also replace \term{...} -> \textbf{...}, \Adv -> ''
    tex = tex.replace("\\Adv", "")
    # Rewrite \term{...} safely with brace parser
    while "\\term{" in tex:
        idx = tex.find("\\term{")
        arg, end = parse_braced_arg(tex, idx + len("\\term"))
        tex = tex[:idx] + f"\\textbf{{{arg}}}" + tex[end:]
    return tex


def postprocess_pandoc_html(
    pandoc_html: str,
    prep: dict[str, Any],
    ref_registry: dict[str, dict[str, Any]],
    shared_macros: str,
) -> dict[str, Any]:
    """Split Pandoc HTML back into units and hydrate theorem/proof/figure/table/code/ref nodes."""
    cid = prep["doc"]["id"]
    h = pandoc_html

    # Pandoc might wrap our @@OCW_...@@ tokens in <p>...</p>
    def unwrap_sentinel(pattern: str, repl_fn: Any, src: str) -> str:
        return re.sub(pattern, repl_fn, src)

    # 1. Replace @@OCW_SUBSEC:anchor:title@@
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

    # 2. Replace @@OCW_RAW:key@@
    for key, svg_html in prep["raw_html_blocks"].items():
        h = re.sub(rf"(?:<p>)?@@OCW_RAW:{re.escape(key)}@@(?:</p>)?", svg_html, h)

    # 3. Replace @@OCW_FIG:key@@
    for key, fmeta in prep["figure_payloads"].items():
        cap_html = tex_snippet_to_html(fmeta["captionTeX"], shared_macros) if fmeta["captionTeX"] else ""
        # resolve refs inside cap_html
        inner_vis = (
            prep["raw_html_blocks"].get(fmeta["rawKey"], "")
            if fmeta["rawKey"]
            else f'<img src="{html.escape(fmeta["imgSrc"])}" alt="{html.escape(fmeta["badge"])}" loading="lazy" class="ocw-figure-img" />'
        )
        fig_html = (
            f'<figure id="{html.escape(fmeta["anchorId"])}" class="ocw-figure">'
            f'<div class="ocw-figure-frame">{inner_vis}</div>'
            f'<figcaption class="ocw-figure-caption"><span class="ocw-fig-badge">{html.escape(fmeta["badge"])}</span>'
            f'{cap_html}</figcaption></figure>'
        )
        h = re.sub(rf"(?:<p>)?@@OCW_FIG:{re.escape(key)}@@(?:</p>)?", lambda _m, out=fig_html: out, h)

    # 4. Replace @@OCW_TAB_START:key@@ ... @@OCW_TAB_END:key@@
    for key, tmeta in prep["table_payloads"].items():
        cap_html = tex_snippet_to_html(tmeta["captionTeX"], shared_macros) if tmeta["captionTeX"] else ""
        t_start = rf"(?:<p>)?@@OCW_TAB_START:{re.escape(key)}@@(?:</p>)?"
        t_end = rf"(?:<p>)?@@OCW_TAB_END:{re.escape(key)}@@(?:</p>)?"
        h = re.sub(
            t_start,
            lambda _m, tm=tmeta, ch=cap_html: (
                f'<figure id="{html.escape(tm["anchorId"])}" class="ocw-table-figure">'
                f'<figcaption class="ocw-table-caption"><span class="ocw-fig-badge">{html.escape(tm["badge"])}</span>{ch}</figcaption>'
                f'<div tabindex="0" role="region" aria-label="{html.escape(tm["badge"])}" class="ocw-table-wrap">'
            ),
            h,
        )
        h = re.sub(t_end, "</div></figure>", h)

    # 5. Replace @@OCW_ENV_START:key@@ ... @@OCW_ENV_END:key@@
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

    # 6. Replace @@OCW_EQ_ANCHOR:a1,a2@@
    def repl_eq_anchor(m: re.Match[str]) -> str:
        raw_ids = m.group(1) or m.group(2) or ""
        ids = [x.strip() for x in raw_ids.split(",") if x.strip()]
        return "".join(f'<span id="{html.escape(i)}" class="ocw-eq-anchor"></span>' for i in ids)

    h = re.sub(r"<p>\s*@@OCW_EQ_ANCHOR:([^@]+)@@\s*</p>|@@OCW_EQ_ANCHOR:([^@]+)@@", repl_eq_anchor, h)

    # 7. Restore lstlisting placeholders
    for sl in prep["slices"]:
        for tok, code_html in sl["lst_store"].items():
            h = re.sub(rf"(?:<p>)?{re.escape(tok)}(?:</p>)?", lambda _m, ch=code_html: ch, h)

    # 8. Replace @@OCW_BIB_HERE@@ (note pandoc citeproc appends <div id="refs" class="references..."> at the end; we'll place refs cleanly)
    refs_match = re.search(r'<div id="refs" class="references[^"]*"[^>]*>.*</div>\s*$', h, flags=re.S)
    refs_html = ""
    if refs_match:
        refs_html = refs_match.group(0)
        h = h[: refs_match.start()]
        h = h.replace("<p>@@OCW_BIB_HERE@@</p>", "").replace("@@OCW_BIB_HERE@@", "")
    else:
        h = h.replace("<p>@@OCW_BIB_HERE@@</p>", "").replace("@@OCW_BIB_HERE@@", "")

    # 9. Resolve @@OCW_REF:mode:label@@
    def repl_ref(m: re.Match[str]) -> str:
        mode, lbl = m.group(1), m.group(2)
        info = ref_registry.get(lbl)
        if not info:
            return html.escape(lbl)
        if mode == "eqref":
            disp = info["number"]
        else:
            # bare number for ref (since Chinese prose already says 第~\ref{...}章 / 表~\ref{...} / 命题~\ref{...})
            disp = info.get("raw_num", info["number"])
        return (
            f'<a href="{html.escape(info["href"])}" class="ocw-ref" '
            f'data-ref="{html.escape(lbl)}">{html.escape(disp)}</a>'
        )

    h = re.sub(r"@@OCW_REF:(ref|eqref):([^@]+)@@", repl_ref, h)

    # 10. Split by @@OCW_UNIT:uid@@
    unit_parts = re.split(r"(?:<p>)?@@OCW_UNIT:([^@]+)@@(?:</p>)?", h)
    # unit_parts = [preamble_junk, uid1, html1, uid2, html2, ...]
    html_by_uid: dict[str, str] = {}
    for idx in range(1, len(unit_parts), 2):
        uid = unit_parts[idx].strip()
        uhtml = unit_parts[idx + 1].strip() if idx + 1 < len(unit_parts) else ""
        html_by_uid[uid] = uhtml

    # Assemble final units
    final_units: list[dict[str, Any]] = []
    slice_map = {sl["id"]: sl for sl in prep["slices"]}
    for sl in prep["slices"]:
        uid = sl["id"]
        uhtml = html_by_uid.get(uid, "")
        # Attach refs_html to summary if present, or to last unit
        final_units.append(
            {
                "id": uid,
                "number": sl["number"],
                "title": sl["title"],
                "isAdvanced": sl["isAdvanced"],
                "kind": sl["kind"],
                "subsections": sl["subsections"],
                "html": uhtml,
            }
        )

    if refs_html and final_units:
        target_unit = next((u for u in final_units if u["id"] == "summary"), final_units[-1])
        target_unit["html"] = (
            target_unit["html"]
            + f'\n<section class="ocw-bibliography"><h3 class="ocw-subsection">参考文献</h3>{refs_html}</section>'
        )

    # Extract overview structured metadata (学习目标 / 前置知识 / 阅读路线) cleanly if present
    overview_unit = next((u for u in final_units if u["id"] == "overview"), None)
    objectives: list[str] = []
    prerequisites_html = ""
    reading_guide_html = ""
    if overview_unit:
        oh = overview_unit["html"]
        # Match <h4>学习目标</h4><ul>...</ul> or <p><strong>学习目标</strong></p><ul>...</ul>
        obj_m = re.search(r"<h4[^>]*>\s*学习目标\s*</h4>\s*<ul>(.*?)</ul>", oh, flags=re.S)
        if not obj_m:
            obj_m = re.search(r"<p><strong>学习目标</strong>\s*</p>\s*<ul>(.*?)</ul>", oh, flags=re.S)
        if obj_m:
            objectives = [re.sub(r"\s+", " ", li).strip() for li in re.findall(r"<li>(.*?)</li>", obj_m.group(1), flags=re.S)]
            oh = oh[: obj_m.start()] + oh[obj_m.end() :]
        pre_m = re.search(r"<h4[^>]*>\s*前置知识\s*</h4>\s*<p>(.*?)</p>", oh, flags=re.S)
        if not pre_m:
            pre_m = re.search(r"<p><strong>前置知识</strong>\s*(.*?)</p>", oh, flags=re.S)
        if not pre_m:
            pre_m = re.search(r"<p><strong>前置知识</strong>\s*</p>\s*<p>(.*?)</p>", oh, flags=re.S)
        if pre_m:
            prerequisites_html = pre_m.group(1).strip()
            oh = oh[: pre_m.start()] + oh[pre_m.end() :]
        guide_m = re.search(r"<h4[^>]*>\s*阅读路线\s*</h4>\s*<p>(.*?)</p>", oh, flags=re.S)
        if not guide_m:
            guide_m = re.search(r"<p><strong>阅读路线</strong>\s*</p>\s*<p>(.*?)</p>", oh, flags=re.S)
        if not guide_m:
            guide_m = re.search(r"<p><strong>阅读路线</strong>\s*(.*?)</p>", oh, flags=re.S)
        if guide_m:
            reading_guide_html = guide_m.group(1).strip()
            oh = oh[: guide_m.start()] + oh[guide_m.end() :]
        overview_unit["html"] = oh.strip()

    labs = collect_labs_for_doc(cid)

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
        "objectives": objectives,
        "prerequisitesHtml": prerequisites_html,
        "readingGuideHtml": reading_guide_html,
        "units": final_units,
        "labs": labs,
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

    shared_macros_tex = (BOOK_ROOT / "shared" / "macros.tex").read_text(encoding="utf-8") + "\n" + (
        BOOK_ROOT / "shared" / "notation.tex"
    ).read_text(encoding="utf-8")
    shared_macros_tex += "\n\\providecommand{\\indep}{\\perp\\!\\!\\!\\perp}\n"
    bib_preambles, bib_entries = extract_bibtex_entries(BOOK_ROOT / "bibliography" / "references.bib")

    ref_registry: dict[str, dict[str, Any]] = {}
    prepared: list[dict[str, Any]] = []

    print("Pass 1: Parsing chapter structures, counters, and cross-references...")
    for d in docs:
        raw = d["tex_path"].read_text(encoding="utf-8")
        prep = preprocess_doc(d, raw, fig_map, ref_registry)
        prepared.append(prep)
    print(f"Registered {len(ref_registry)} cross-reference labels.")

    manifest_chapters: list[dict[str, Any]] = []
    search_index: list[dict[str, Any]] = []

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = pathlib.Path(tmpdir)
        for prep in prepared:
            cid = prep["doc"]["id"]
            tex_body = protect_refs_for_pandoc(prep["joined_tex"])

            # Subset bibliography entries for speed
            cited_keys = set()
            for cm in re.finditer(r"\\(?:textcite|parencite|cite)\{([^}]+)\}", tex_body):
                for k in cm.group(1).split(","):
                    if k.strip():
                        cited_keys.add(k.strip())

            chapter_bib = tmp_path / f"{cid}.bib"
            bib_chunks = list(bib_preambles)
            for k in sorted(cited_keys):
                if k in bib_entries:
                    bib_chunks.append(bib_entries[k])
            chapter_bib.write_text("\n\n".join(bib_chunks), encoding="utf-8")

            doc_header = (
                "\\documentclass{article}\n"
                + shared_macros_tex
                + "\n"
                + "\n".join(prep["local_defs"])
                + "\n\\begin{document}\n"
                + tex_body
                + "\n\\end{document}\n"
            )
            tex_file = tmp_path / f"{cid}.tex"
            tex_file.write_text(doc_header, encoding="utf-8")

            cmd = [
                str(PANDOC_EXE),
                str(tex_file),
                "-f",
                "latex",
                "-t",
                "html5",
                "--katex",
                "--wrap=none",
            ]
            if cited_keys:
                cmd.extend(["--citeproc", "--bibliography", str(chapter_bib)])

            proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
            if proc.returncode != 0:
                print(f"[ERROR] pandoc failed on {cid}: {proc.stderr}", file=sys.stderr)
                return 1

            chapter_json = postprocess_pandoc_html(proc.stdout, prep, ref_registry, shared_macros_tex)
            out_file = OUT_CHAPTERS / f"{cid}.json"
            out_file.write_text(json.dumps(chapter_json, ensure_ascii=False, indent=2), encoding="utf-8")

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
                    "hasLabs": bool(chapter_json["labs"]["python"] or chapter_json["labs"]["julia"]),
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

            # Populate search index
            search_index.append(
                {
                    "kind": "chapter",
                    "badge": chapter_json["numberLabel"],
                    "title": chapter_json["title"],
                    "chapterId": cid,
                    "href": f"/courses/structural-estimation/{cid}",
                }
            )
            for u in chapter_json["units"]:
                if u["id"] != "overview":
                    search_index.append(
                        {
                            "kind": "section",
                            "badge": u["number"] or chapter_json["numberLabel"],
                            "title": u["title"],
                            "chapterTitle": chapter_json["fullTitle"],
                            "href": f"/courses/structural-estimation/{cid}/{u['id']}",
                        }
                    )
            print(f"  compiled {cid}: {len(chapter_json['units'])} units, {len(chapter_json['labs']['python'])} py, {len(chapter_json['labs']['julia'])} jl")

    # Add named theorems/definitions/examples to search index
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

    # Render ref_registry previewTeX -> raw previewHtml (KaTeX pass will finish the math inside them)
    refs_out: dict[str, Any] = {}
    for lbl, rinfo in ref_registry.items():
        entry = dict(rinfo)
        if "previewMath" in rinfo:
            entry["previewHtml"] = f'<div class="ocw-preview-math"><span class="math display">\\[{rinfo["previewMath"]}\\]</span></div>'
            del entry["previewMath"]
        elif "previewTeX" in rinfo:
            if rinfo["kind"] in ("env", "figure", "table"):
                try:
                    entry["previewHtml"] = tex_snippet_to_html(rinfo["previewTeX"], shared_macros_tex)
                except Exception:
                    entry["previewHtml"] = html.escape(rinfo["previewTeX"])
            else:
                entry["previewHtml"] = html.escape(rinfo["previewTeX"])
            del entry["previewTeX"]
        elif "previewHtml" not in entry:
            entry["previewHtml"] = html.escape(entry.get("title", ""))
        refs_out[lbl] = entry

    manifest = {
        "courseId": "structural-estimation",
        "title": "结构估计导论",
        "subtitle": "Introduction to Structural Estimation",
        "version": RELEASE_VER,
        "codeVersion": CODE_VER,
        "textbookPdfUrl": TEXTBOOK_PDF_URL,
        "codeZipUrl": CODE_ZIP_URL,
        "parts": VOLUMES_AND_PARTS,
        "chapters": manifest_chapters,
        "pathways": [
            {
                "id": "all",
                "label": "全书通览",
                "summary": "包含上册方法基础、下册三大领域专题与四篇配套附录。",
                "chapters": [c["id"] for c in manifest_chapters],
            },
            {
                "id": "core",
                "label": "核心基础（上册）",
                "summary": "建立识别、估计、计算、推断以及离散与动态选择的统一分析框架。",
                "chapters": ["preface", "ch01", "ch02", "ch03", "ch04", "ch05", "ch06", "ch07", "ch08", "ch09", "ch10", "ch11", "app-a", "app-b", "app-c"],
            },
            {
                "id": "io",
                "label": "产业组织方向",
                "summary": "以上册识别与离散选择为基础，聚焦需求估计、定价合并、进入、拍卖与动态博弈。",
                "chapters": ["ch01", "ch02", "ch03", "ch04", "ch05", "ch07", "ch10", "ch11", "ch12", "ch13", "ch14", "ch15", "ch16", "app-d"],
            },
            {
                "id": "labor-public",
                "label": "劳动与公共经济方向",
                "summary": "覆盖自选择与政策效应、潜在技能、动态决策、劳动市场搜索、人力资本、家庭、财政与医疗。",
                "chapters": ["ch01", "ch02", "ch03", "ch05", "ch06", "ch07", "ch08", "ch09", "ch10", "ch17", "ch18", "ch19", "ch20", "ch21", "ch22", "ch23", "ch24", "app-d"],
            },
            {
                "id": "macro-trade",
                "label": "宏观与贸易方向",
                "summary": "聚焦动态规划、需求系统与定量均衡、DSGE、异质主体宏观及贸易与空间均衡。",
                "chapters": ["ch01", "ch02", "ch03", "ch04", "ch10", "ch12", "ch19", "ch25", "ch26", "ch27", "app-d"],
            },
        ],
    }

    (OUT_COURSE / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_COURSE / "search-index.json").write_text(json.dumps(search_index, ensure_ascii=False, indent=2), encoding="utf-8")
    (OUT_COURSE / "refs.json").write_text(json.dumps(refs_out, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Compilation step 1 complete.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
