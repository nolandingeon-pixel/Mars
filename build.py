#!/usr/bin/env python3
"""Assemble template.html + modules JS -> index.html dans le dossier du script."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TEMPLATE_PATH = ROOT / "template.html"
MODULES_DIR = ROOT / "modules"
OUTPUT_PATH = ROOT / "index.html"

# Marqueurs acceptés dans template.html (par ordre de priorité)
MARKERS = (
    "/*__MODULES__*/",
    "/*__GAME_MODULES__*/",
    "// __MODULES__",
    "<!--__MODULES__-->",
)


def find_js_modules() -> list[Path]:
    """Cherche les fichiers .js dans modules/, puis à la racine en secours."""
    if MODULES_DIR.is_dir():
        js_files = sorted(MODULES_DIR.glob("*.js"), key=lambda p: p.name.lower())
        if js_files:
            return js_files

    # Secours : si les fichiers 01_... / 02_... ont été posés direct dans Mars/
    fallback_files = sorted(
        (p for p in ROOT.glob("*.js") if not p.name.startswith("build")),
        key=lambda p: p.name.lower(),
    )
    return fallback_files


def build_index() -> None:
    if not TEMPLATE_PATH.is_file():
        sys.exit(f"Erreur : {TEMPLATE_PATH.name} introuvable dans {ROOT}")

    files = find_js_modules()
    if not files:
        sys.exit(f"Erreur : aucun fichier .js trouvé dans {MODULES_DIR} ni dans {ROOT}")

    parts: list[str] = []
    for file_path in files:
        code = file_path.read_text(encoding="utf-8")
        if "</script" in code.lower():
            sys.exit(f"Erreur dans {file_path.name} : '</script' interdit (casserait le HTML)")
        parts.append(f"\n// ===== {file_path.name} =====\n{code.rstrip()}\n")

    merged_js = "".join(parts)
    template = TEMPLATE_PATH.read_text(encoding="utf-8")

    marker = next((m for m in MARKERS if m in template), None)
    if marker:
        final_html = template.replace(marker, merged_js, 1)
    elif "</body>" in template:
        final_html = template.replace(
            "</body>",
            f"<script type=\"module\">{merged_js}</script>\n</body>",
            1,
        )
    else:
        sys.exit("Erreur : aucun marqueur trouvé et pas de balise </body> dans template.html")

    OUTPUT_PATH.write_text(final_html, encoding="utf-8")
    size_kb = len(final_html.encode("utf-8")) / 1024
    print(f"OK -> {OUTPUT_PATH.name} généré ({len(files)} module(s), {size_kb:.1f} Ko) :")
    for f in files:
        print(f"  - {f.relative_to(ROOT)}")


if __name__ == "__main__":
    build_index()