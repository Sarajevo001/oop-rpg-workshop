"""Regression checks for C-1108 and staged comment continuity.

The scanner recognizes the declaration style of these teaching scripts; it
does not establish the meaning of comments or parse arbitrary JavaScript.
"""
from pathlib import Path
import os
import re
import subprocess

# Repository and current teaching-stage locations.
ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "src/public/examples"

# Prepared members are the only intentional contextual additions to the
# common declaration comments. Once used, these notes must not survive.
PREPARATION_NOTES = {
    ("chapter1/starter", "Battle.#friendlySlime"):
        "課題1で追加するため、現時点では未設定。",
    ("chapter1/starter", "Battle.get friendlySlime"):
        "課題1で追加するため、現時点では未設定。",
    ("chapter3/task1-starter", "PlayerSelection.choose"):
        "課題1で使用する。選択処理の本体は変更不要。",
    ("chapter3/task1-starter", "Battle.advanceTurn"):
        "引数のplayerSelectionは課題1で使用する。",
}
for stage in ("chapter3/task1-starter", "chapter3/task1", "chapter3/task2-starter"):
    PREPARATION_NOTES[stage, "Battle.#friendlySlime"] = "課題2でも使用するため準備済み。課題1では変更不要。"
    PREPARATION_NOTES[stage, "Battle.#friendlySlimeCpuEnabled"] = "現在は記録するだけ。操作方法の切替は課題2で扱う。"
for stage in ("chapter1/task1", "chapter1/task2", "chapter1/solution",
              "chapter3/task1-starter", "chapter3/task1", "chapter3/task2-starter", "chapter3/task2"):
    PREPARATION_NOTES[stage, "Battle.get friendlySlime"] = "現時点では未使用。変更不要。"

# Section labels describe a group rather than an individual declaration.
GROUP_LABELS = {"画面表示", "標的の選択"}


# Collect required declarations and their immediately preceding comments.
def declarations(source):
    result = {}
    cls = None
    pending = []
    for line_number, line in enumerate(source.splitlines(), 1):
        comment = re.fullmatch(r"([ ]*)//\s*(.+)", line)
        if comment:
            pending.append((comment[1], comment[2]))
            continue
        key = None
        if match := re.match(r"class (\w+)", line):
            cls = match[1]
            key = f"class.{cls}"
        elif line == "}":
            cls = None
        elif cls and (match := re.match(r"^  (#[\w]+|(?:get |set )?\w+)\s*(?:[;=(])", line)):
            key = f"{cls}.{match[1]}"
        elif match := re.match(r"^(?:function|const|let|var) (\w+)", line):
            key = f"global.{match[1]}"
        if key:
            indent = line[:len(line) - len(line.lstrip())]
            attached = [text for level, text in pending if level == indent and text not in GROUP_LABELS]
            assert key not in result, f"duplicate declaration {key}"
            result[key] = (line_number, attached)
        pending = []
    return result


# Strip only standalone comments from the current scripts for exact code
# comparisons, keeping every executable line, indentation and blank line.
def without_comments(source):
    return "\n".join(line for line in source.split("\n")
                     if not line.lstrip().startswith("//"))


# Enforce coverage, a stable core comment for each corresponding declaration,
# and the limited stage-specific notes reviewed in this migration.
def verify(stages):
    common_comments = {}
    observed_preparation = set()
    count = 0
    for stage, source in sorted(stages.items()):
        assert not re.search(r"^\s*//.*(?:依存性の注入|デザインパターン|\bStrategy\b|クロージャ|\bDI\b)", source, re.M)
        for key, (line_number, attached) in declarations(source).items():
            assert attached, f"{stage}:{line_number}: missing comment for {key}"
            assert attached[0] == common_comments.setdefault(key, attached[0]), f"{stage}: inconsistent meaning comment for {key}"
            note = PREPARATION_NOTES.get((stage, key))
            if note is not None:
                assert attached[1:] == [note], f"{stage}: obsolete/missing preparation note for {key}"
                observed_preparation.add((stage, key))
            else:
                assert len(attached) == 1, f"{stage}: unexplained comment difference for {key}"
            count += 1
    assert observed_preparation == set(PREPARATION_NOTES)
    return count, len(common_comments)


# Verify the known failure cases are actually rejected.
def expect_rejected(stages, stage, original, replacement, reason):
    altered = dict(stages)
    assert original in altered[stage]
    altered[stage] = altered[stage].replace(original, replacement, 1)
    try:
        verify(altered)
    except AssertionError as error:
        assert reason in str(error), str(error)
    else:
        raise AssertionError(f"did not reject {reason}")


# Run stage checks and, only for the comment-only migration, compare with the
# fixed pre-change source. The optional baseline is never a permanent ban on
# later legitimate code changes.
def main():
    stages = {p.parent.relative_to(EXAMPLES).as_posix(): p.read_text()
              for p in EXAMPLES.glob("*/*/demo.js")}
    assert len(stages) == 21
    count, concepts = verify(stages)
    print(f"PASS C-1108: {count} declared elements across 21 stages; {concepts} corresponding declaration keys")
    expect_rejected(stages, "chapter4/solution", "  // キャラクターの現在のHP。\n", "", "missing comment")
    expect_rejected(stages, "chapter4/solution", "  // キャラクターの現在のHP。", "  // キャラクターの残り体力。", "inconsistent meaning comment")
    expect_rejected(stages, "chapter3/task2", "  // 仲間スライムをCPU操作にするかどうかの設定。\n", "  // 仲間スライムをCPU操作にするかどうかの設定。\n  // 現在は記録するだけ。操作方法の切替は課題2で扱う。\n", "unexplained comment difference")
    print("PASS rejection: missing, inconsistent and obsolete preparation comments")
    if baseline := os.environ.get("RPG_COMMENT_BASELINE"):
        assert re.fullmatch(r"[0-9a-f]{40}", baseline)
        scripts = sorted([*ROOT.glob("src/public/**/*.js"), *ROOT.glob("src/public/**/*.mjs")])
        for path in scripts:
            old = subprocess.check_output(["git", "show", f"{baseline}:{path.relative_to(ROOT).as_posix()}"], cwd=ROOT).decode("utf-8")
            assert without_comments(path.read_text()) == without_comments(old), f"{path}: executable lines changed"
        print(f"PASS comment-only migration: executable lines unchanged in {len(scripts)} public JS/MJS files")


if __name__ == "__main__":
    main()
