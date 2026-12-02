"""Build models.json: the list of Odoo 19.0 community model classes the typing test can use.

Only the file path and class name are stored. The code itself is fetched live
from https://raw.githubusercontent.com/odoo/odoo/19.0/ by the web page.

Usage:
    python3 tools/build_index.py /path/to/odoo        # a 19.0 checkout of odoo/odoo
"""

import ast
import json
import subprocess
import sys
from pathlib import Path

REQUIRED_BRANCH = "19.0"
OUTPUT_FILE = Path(__file__).resolve().parent.parent / "models.json"

# Model files live in <addon>/models/*.py, both in addons/ and odoo/addons/ (base, etc.).
MODEL_FILE_PATTERNS = ["addons/*/models/*.py", "odoo/addons/*/models/*.py"]

# Skip tiny classes: they would make passages that are over in a few seconds.
MIN_CLASS_CHARS = 400


def check_checkout(odoo_dir):
    """Stop unless odoo_dir is an odoo/odoo (community) checkout on the 19.0 branch."""
    if not (odoo_dir / "odoo" / "release.py").is_file():
        sys.exit(f"{odoo_dir} does not look like an odoo/odoo checkout (no odoo/release.py).")

    branch = subprocess.run(
        ["git", "-C", str(odoo_dir), "branch", "--show-current"],
        capture_output=True, text=True, check=False,
    ).stdout.strip()
    if branch != REQUIRED_BRANCH:
        sys.exit(f"{odoo_dir} is on branch '{branch}', expected '{REQUIRED_BRANCH}'.")


def string_attributes(class_node):
    """Return {name: value} for simple `name = 'text'` lines in a class body."""
    attributes = {}
    for statement in class_node.body:
        if not isinstance(statement, ast.Assign) or len(statement.targets) != 1:
            continue
        target = statement.targets[0]
        value = statement.value
        if isinstance(target, ast.Name) and isinstance(value, ast.Constant) and isinstance(value.value, str):
            attributes[target.id] = value.value
    return attributes


def new_model_classes(file_path):
    """Yield names of classes in file_path that define both _name and _description."""
    source = file_path.read_text(encoding="utf-8")
    for node in ast.parse(source).body:  # top-level classes only
        if not isinstance(node, ast.ClassDef):
            continue
        attributes = string_attributes(node)
        is_new_model = "_name" in attributes and "_description" in attributes
        is_long_enough = len(ast.get_source_segment(source, node)) >= MIN_CLASS_CHARS
        if is_new_model and is_long_enough:
            yield node.name


def is_test_code(file_path):
    """True for test fixtures: a test-only module (test_orm, test_mail, ...)
    or a test file inside a regular module (e.g. html_editor/models/test_models.py)."""
    module_name = file_path.parent.parent.name  # <module>/models/<file>.py
    return module_name.startswith("test_") or file_path.name.startswith("test_")


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)

    odoo_dir = Path(sys.argv[1]).expanduser().resolve()
    check_checkout(odoo_dir)

    entries = []
    for pattern in MODEL_FILE_PATTERNS:
        for file_path in sorted(odoo_dir.glob(pattern)):
            if is_test_code(file_path):
                continue
            relative_path = file_path.relative_to(odoo_dir).as_posix()
            for class_name in new_model_classes(file_path):
                entries.append({"path": relative_path, "class": class_name})

    entries.sort(key=lambda entry: (entry["path"], entry["class"]))
    # One entry per line keeps the file readable and the git diffs small.
    lines = [json.dumps(entry) for entry in entries]
    OUTPUT_FILE.write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8")
    print(f"Wrote {len(entries)} model classes to {OUTPUT_FILE}")


if __name__ == "__main__":
    main()
