"""Require review of each actual stage transition, not only snippet accuracy.

The reviewed fingerprints force a renewed review when the delivered stage
changes. Visible anchors are regression guards for specific explanations;
they do not establish their semantic sufficiency or student understanding.
"""
from copy import deepcopy
from hashlib import sha256
from html import unescape
from pathlib import Path
import json
import re

REPO = Path(__file__).resolve().parents[1]
PUBLIC = REPO / "src/public"
FILES = ("demo.js", "demo.html", "demo.css", "demo.details")
BEHAVIOR_FILES = FILES[:3]
STAGE_ORDER = ("demo", "starter", "task1-starter", "task1", "task2-starter", "task2", "solution")


def stage_order(name):
    chapter, stage = name.split("/")
    return int(chapter.removeprefix("chapter")), STAGE_ORDER.index(stage)


def normalize(text):
    return re.sub(r"\s+", " ", text).strip()


def visible_slide(html, number):
    matches = re.findall(
        rf'<section\b[^>]*aria-label="スライド{number}"[^>]*>.*?</section>',
        html, re.S,
    )
    assert len(matches) == 1, f"missing/duplicate slide {number}"
    content = re.sub(r"<aside\b.*?</aside>|<svg\b.*?</svg>|<style\b.*?</style>", "", matches[0], flags=re.S)
    return normalize(unescape(re.sub(r"<[^>]+>", "", content)))


def verify(record, stage_files, decks):
    stages = record["stages"]
    names = [s["stage"] for s in stages]
    assert len(names) == len(set(names)), "duplicate reviewed stage"
    assert set(names) == set(stage_files), "stage inventory changed: review all transitions"
    assert names == sorted(names, key=stage_order), "stage sequence differs from lecture order"
    for stage in stages:
        name = stage["stage"]
        expected = stage["sha256"]
        assert set(expected) == set(FILES), f"{name}: reviewed file inventory"
        for file in FILES:
            assert sha256(stage_files[name][file]).hexdigest() == expected[file], (
                f"{name}/{file}: changed since transition review; inspect preceding and following transitions"
            )

    transitions = record["transitions"]
    pairs = [(t["from"], t["to"]) for t in transitions]
    assert pairs == list(zip(names, names[1:])), "missing, duplicated or unordered stage transition"
    for t in transitions:
        a, b = t["from"], t["to"]
        same = all(stage_files[a][f] == stage_files[b][f] for f in BEHAVIOR_FILES)
        assert t["kind"] in ("same", "preparation", "exercise", "improvement", "refactoring"), (a, b)
        assert same == (t["kind"] == "same"), f"{a} -> {b}: incorrect same-stage classification"
        assert t["reviewed_changes"].strip() and t["evidence"], f"{a} -> {b}: review missing"
        for e in t["evidence"]:
            location = f"{e['deck']} slide {e['slide']}"
            slide = visible_slide(decks[e["deck"]], e["slide"])
            assert e["anchors"] and all(x.strip() for x in e["anchors"]), location
            for anchor in e["anchors"]:
                assert normalize(anchor) in slide, f"{a} -> {b}: {location} explanation missing: {anchor}"


def expect_rejected(label, record, stage_files, decks, reason):
    try:
        verify(record, stage_files, decks)
    except AssertionError as error:
        assert reason in str(error), f"{label}: rejected for unexpected reason: {error}"
        print(f"PASS rejection: {label}")
    else:
        raise AssertionError(f"{label}: missing rejection")


def main():
    record = json.loads((REPO / "docs/stage_transition_review.json").read_text(encoding="utf-8"))
    root = PUBLIC / "examples"
    stage_files = {
        f.parent.relative_to(root).as_posix(): {name: (f.parent / name).read_bytes() for name in FILES}
        for f in root.glob("*/*/demo.js")
    }
    decks = {
        f"chapter{i}": (PUBLIC / "presentations" / f"chapter{i}/index.html").read_text(encoding="utf-8")
        for i in range(5)
    }
    verify(record, stage_files, decks)
    print(f"PASS: {len(record['stages'])} stages, {len(record['transitions'])} reviewed transitions and visible evidence")

    # The originally observed error must actually be rejected, even when
    # a separately valid constructor snippet remains on the page.
    bad_decks = dict(decks)
    anchor = "第0章の3つの引数に、画面に表示する絵文字（sprite）を講師が追加した。"
    assert anchor in bad_decks["chapter1"]
    bad_decks["chapter1"] = bad_decks["chapter1"].replace(anchor, "", 1)
    expect_rejected("sprite explanation removed", record, stage_files, bad_decks, "explanation missing")

    changed = dict(stage_files)
    changed["chapter1/starter"] = dict(changed["chapter1/starter"])
    changed["chapter1/starter"]["demo.js"] += b"\n// changed\n"
    expect_rejected("unreviewed source change", record, changed, decks, "changed since transition review")

    missing = deepcopy(record)
    missing["transitions"].pop(0)
    expect_rejected("omitted chapter0 transition", missing, stage_files, decks, "missing, duplicated or unordered")
    added = dict(stage_files)
    added["chapter1/unreviewed"] = stage_files["chapter1/starter"]
    expect_rejected("unreviewed new stage", record, added, decks, "stage inventory changed")


if __name__ == "__main__":
    main()
