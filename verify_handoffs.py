"""Check chapter continuity; intentional chapter-start preparation is allowed.

Chapter 1 → 2 adds the wizard and attack permission infrastructure; chapter 2
→ 3 is the approved behavior-preserving refactoring; chapter 3 → 4 only
updates the chapter heading. Task-to-task continuity has a separate test.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
PAIRS = ((1, 2), (2, 3), (3, 4))


def main() -> int:
    failures = []
    for previous, following in PAIRS:
        left = ROOT / "src/public/examples" / f"chapter{previous}" / "solution"
        right = ROOT / "src/public/examples" / f"chapter{following}" / "starter"
        for name in ("demo.js", "demo.html", "demo.css"):
            try:
                a = (left / name).read_text(encoding="utf-8")
                b = (right / name).read_text(encoding="utf-8")
                if (previous, following) == (1, 2) and name in ("demo.js", "demo.html"):
                    continue  # Intentional preparation is verified in the teaching-stage test below.
                if (previous, following) == (2, 3) and name == "demo.js":
                    continue  # Behavioral equivalence is verified below.
                if (previous, following) == (2, 3) and name == "demo.html":
                    a = a.replace("⚔️ スライムRPG 第2章", "⚔️ スライムRPG 第3章（リファクタリング後）")
                if (previous, following) == (3, 4) and name == "demo.html":
                    a = a.replace("第3章：仲間スライム、誰が操作するねん！", "第4章：仲間スライム、お前の頭の中まで管理するんか！")
                if a != b:
                    failures.append(f"Chapter {previous} -> {following}: {name} differs")
            except (OSError, ValueError) as exc:
                failures.append(f"Chapter {previous} -> {following}: {name}: {exc}")
    if failures:
        print("Handoff verification FAILED:")
        for issue in failures:
            print(" -", issue)
        return 1
    subprocess.run(["node", str(ROOT / "tests/verify_task2_preparation.mjs")], check=True)
    subprocess.run(["node", str(ROOT / "tests/verify_chapter2_handoff.cjs")], check=True)
    print("Handoff verification passed: 1→2 approved preparation, 2→3 behavior-preserving refactoring, 3→4 heading only.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
