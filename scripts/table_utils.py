"""Shared LaTeX tabular & Pandoc HTML table normalization helpers for OCW compilers."""

from __future__ import annotations

import html
import re


def _parse_braced_arg(text: str, pos: int) -> tuple[str, int]:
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


def _parse_bracket_arg(text: str, pos: int) -> tuple[str | None, int]:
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


def clean_tabular_colspec(spec: str) -> str:
    """Reduce arbitrary LaTeX tabular/tabularx/array column specs to Pandoc-safe l/c/r."""
    out: list[str] = []
    i = 0
    n = len(spec)
    while i < n:
        ch = spec[i]
        if ch == "*":
            count_str, p1 = _parse_braced_arg(spec, i + 1)
            subspec, p2 = _parse_braced_arg(spec, p1)
            if p2 > p1 and count_str.strip().isdigit():
                out.append(clean_tabular_colspec(subspec) * int(count_str.strip()))
                i = p2
                continue
        if ch in (">", "<", "@", "!"):
            _, nxt = _parse_braced_arg(spec, i + 1)
            i = nxt if nxt > i + 1 else i + 1
            continue
        if ch in ("p", "m", "b"):
            _, nxt = _parse_braced_arg(spec, i + 1)
            if nxt > i + 1:
                out.append("l")
                i = nxt
                continue
        if ch == "X":
            out.append("l")
            i += 1
            continue
        if ch in ("|", " "):
            i += 1
            continue
        if ch in ("l", "c", "r"):
            out.append(ch)
        i += 1
    return "".join(out) or "l"


def expand_tabhead(tex: str) -> str:
    """Expand \\tabhead{A \\\\ B} globally into single-cell text with @@OCW_THBR@@ breaks."""
    while "\\tabhead" in tex:
        idx = tex.find("\\tabhead")
        arg, end = _parse_braced_arg(tex, idx + len("\\tabhead"))
        if end == idx + len("\\tabhead"):
            break
        cleaned = re.sub(r"\s*\\\\\s*(?:\[[^\]]*\])?\s*", " @@OCW_THBR@@ ", arg.strip())
        tex = tex[:idx] + cleaned + tex[end:]
    return tex


def count_header_rows_in_tabular(tab_body: str) -> int:
    """Count header rows before the first \\midrule (or return 1 if \\toprule/\\hline wraps first row)."""
    # Strip leading \toprule / \hline
    s = tab_body.lstrip()
    m_mid = re.search(r"\\midrule\b", s)
    if not m_mid:
        # Check \hline ... \hline pattern
        hlines = list(re.finditer(r"\\hline\b", s))
        if len(hlines) >= 2:
            head_chunk = s[hlines[0].end() : hlines[1].start()]
            rows = [r for r in re.split(r"\\\\", head_chunk) if r.strip()]
            return max(1, len(rows))
        return 1 if ("\\toprule" in s or hlines) else 0
    head_chunk = s[: m_mid.start()]
    head_chunk = re.sub(r"\\toprule\b|\\hline\b", "", head_chunk)
    # Count \\ line breaks terminating header rows
    rows = [r for r in re.split(r"\\\\", head_chunk) if r.strip()]
    return max(1, len(rows))


def normalize_tabular_blocks(tex: str, cid: str, uid: str, wrap_bare: bool = True) -> str:
    """
    Normalize all \\tabhead, \\begin{tabularx}, \\setlength{\\tabcolsep}, and bare \\begin{tabular}
    outside @@OCW_TAB_START:...@@ blocks.
    """
    tex = expand_tabhead(tex)
    tex = re.sub(r"\\setlength\{\\tabcolsep\}\{[^}]*\}", "", tex)
    tex = re.sub(r"\\renewcommand\{\\arraystretch\}\{[^}]*\}", "", tex)

    # Convert \begin{tabularx}{width}{spec} ... \end{tabularx} -> \begin{tabular}{clean} ... \end{tabular}
    while "\\begin{tabularx}" in tex:
        idx = tex.find("\\begin{tabularx}")
        _, p2 = _parse_braced_arg(tex, idx + len("\\begin{tabularx}"))
        spec, p3 = _parse_braced_arg(tex, p2)
        cs = clean_tabular_colspec(spec)
        tex = tex[:idx] + f"\\begin{{tabular}}{{{cs}}}" + tex[p3:]
    tex = tex.replace("\\end{tabularx}", "\\end{tabular}")

    # Clean all \begin{tabular}[pos]{spec} column specs (outside math arrays)
    pos = 0
    out: list[str] = []
    inline_counter = 0
    while pos < len(tex):
        m = re.search(r"\\begin\{tabular\}", tex[pos:])
        if not m:
            out.append(tex[pos:])
            break
        abs_start = pos + m.start()
        out.append(tex[pos:abs_start])
        after_cmd = pos + m.end()
        _opt, after_opt = _parse_bracket_arg(tex, after_cmd)
        spec, body_start = _parse_braced_arg(tex, after_opt)
        cs = clean_tabular_colspec(spec)
        end_m = tex.find("\\end{tabular}", body_start)
        if end_m == -1:
            out.append(tex[abs_start:])
            break
        tab_body = tex[body_start:end_m]
        hdr_rows = count_header_rows_in_tabular(tab_body)
        tabular_str = f"\\begin{{tabular}}{{{cs}}}{tab_body}\\end{{tabular}}"

        # Check if already wrapped by @@OCW_TAB_START:key@@ earlier in out
        joined_so_far = "".join(out)
        last_start = joined_so_far.rfind("@@OCW_TAB_START:")
        last_end = joined_so_far.rfind("@@OCW_TAB_END:")
        already_wrapped = last_start > last_end

        if wrap_bare and not already_wrapped:
            inline_counter += 1
            key = f"{cid}_{uid}_inline_{inline_counter}"
            out.append(f"\n\n@@OCW_BARE_TAB_START:{hdr_rows}:{key}@@\n\n{tabular_str}\n\n@@OCW_BARE_TAB_END:{key}@@\n\n")
        else:
            # Put a lightweight header-row hint right before tabular if wrapped by @@OCW_TAB_START
            if already_wrapped:
                out.append(f"\n\n@@OCW_TAB_HDR:{hdr_rows}@@\n\n{tabular_str}")
            else:
                out.append(tabular_str)
        pos = end_m + len("\\end{tabular}")

    res = "".join(out)

    # Strip trivial \begin{center} wrappers that only surround @@OCW_BARE_TAB_START ... @@OCW_BARE_TAB_END
    res = re.sub(
        r"\\begin\{center\}\s*(?:\\(?:small|footnotesize|scriptsize)\s*)*(@@OCW_BARE_TAB_START:[^@]+@@[\s\S]*?@@OCW_BARE_TAB_END:[^@]+@@)\s*\\end\{center\}",
        r"\1",
        res,
    )
    return res


def ensure_table_thead(table_html: str, hdr_rows: int) -> str:
    """If Pandoc emitted <table><tbody>... without <thead> (e.g. multicolumn headers), promote first hdr_rows."""
    if hdr_rows <= 0 or "<thead>" in table_html:
        return table_html
    m_tbody = re.search(r"<tbody>([\s\S]*?)</tbody>", table_html)
    if not m_tbody:
        return table_html
    tbody_inner = m_tbody.group(1)
    rows = list(re.finditer(r"<tr>[\s\S]*?</tr>", tbody_inner))
    if len(rows) <= hdr_rows:
        return table_html
    cut = rows[hdr_rows - 1].end()
    head_rows_html = tbody_inner[:cut]
    rest_rows_html = tbody_inner[cut:]

    def promote_row(row_match: re.Match[str]) -> str:
        r = row_match.group(0)
        r = re.sub(r"<td\b", "<th", r)
        r = r.replace("</td>", "</th>")
        return r

    head_rows_html = re.sub(r"<tr>[\s\S]*?</tr>", promote_row, head_rows_html)
    new_sections = f"<thead>{head_rows_html}</thead>\n<tbody>{rest_rows_html}</tbody>"
    return table_html[: m_tbody.start()] + new_sections + table_html[m_tbody.end() :]


def postprocess_html_tables(h: str) -> str:
    """Restore @@OCW_THBR@@, fix missing <thead>, and wrap all bare/unwrapped tables cleanly."""
    h = h.replace("@@OCW_THBR@@", '<br class="ocw-th-br" />')

    # Clean empty <p> around sentinels or divs
    # 1. Explicit captioned table header hints @@OCW_TAB_HDR:k@@ inside .ocw-table-wrap
    def repl_captioned_hdr(m: re.Match[str]) -> str:
        hdr_rows = int(m.group(1))
        tab_html = ensure_table_thead(m.group(2), hdr_rows)
        return tab_html

    h = re.sub(
        r"(?:<p>)?@@OCW_TAB_HDR:(\d+)@@(?:</p>)?\s*(<table[\s\S]*?</table>)",
        repl_captioned_hdr,
        h,
    )

    # 2. Bare tables marked with @@OCW_BARE_TAB_START:{k}:{key}@@ ... @@OCW_BARE_TAB_END:{key}@@
    def repl_bare(m: re.Match[str]) -> str:
        hdr_rows = int(m.group(1))
        key = m.group(2)
        inner = m.group(3).strip()
        # Strip any leftover <div class="center"> wrapper inside
        inner = re.sub(r'^<div class="center">\s*([\s\S]*?)\s*</div>$', r"\1", inner)
        inner = re.sub(r"(<table[\s\S]*?</table>)", lambda tm: ensure_table_thead(tm.group(1), hdr_rows), inner)
        return (
            f'<figure id="{html.escape(key)}" class="ocw-table-figure ocw-table-inline">'
            f'<div tabindex="0" role="region" aria-label="数据表" class="ocw-table-wrap">{inner}</div>'
            f"</figure>"
        )

    h = re.sub(
        r'(?:<div class="center">\s*)?(?:<p>)?@@OCW_BARE_TAB_START:(\d+):([^@]+)@@(?:</p>)?([\s\S]*?)(?:<p>)?@@OCW_BARE_TAB_END:\2@@(?:</p>)?(?:\s*</div>)?',
        repl_bare,
        h,
    )

    # 3. Clean any stray <div class="center">\s*(<figure class="ocw-table-figure...)</figure>\s*</div>
    h = re.sub(
        r'<div class="center">\s*(<figure[^>]*class="[^"]*ocw-table-figure[^"]*"[\s\S]*?</figure>)\s*</div>',
        r"\1",
        h,
    )

    # 4. Safety net: wrap any remaining bare <table>...</table> not inside ocw-table-wrap
    parts: list[str] = []
    pos = 0
    for tm in re.finditer(r"<table\b[\s\S]*?</table>", h):
        before = h[pos : tm.start()]
        preceding_all = h[: tm.start()]
        last_wrap = preceding_all.rfind('class="ocw-table-wrap"')
        last_fig_end = preceding_all.rfind("</figure>")
        inside_wrap = last_wrap > last_fig_end
        parts.append(before)
        if inside_wrap:
            parts.append(tm.group(0))
        else:
            parts.append(
                f'<figure class="ocw-table-figure ocw-table-inline">'
                f'<div tabindex="0" role="region" aria-label="数据表" class="ocw-table-wrap">{tm.group(0)}</div>'
                f"</figure>"
            )
        pos = tm.end()
    parts.append(h[pos:])
    return "".join(parts)
