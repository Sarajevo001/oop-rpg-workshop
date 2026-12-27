"""Check chapter solution -> next starter continuity.

Run: python3 verify_handoffs.py
Require identical handoffs except the approved chapter 2 to 3 refactoring.
That boundary must preserve battle behavior and explain the source changes in the transition review.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
PAIRS = ((1, 2), (2, 3), (3, 4))
def main() -> int:
    failures = []
    for previous, following in PAIRS:
        left = ROOT / "src" / "public" / "examples" / f"chapter{previous}" / "solution"
        right = ROOT / "src" / "public" / "examples" / f"chapter{following}" / "starter"
        for name in ("demo.js", "demo.html", "demo.css"):
            try:
                a = (left / name).read_text(encoding="utf-8")
                b = (right / name).read_text(encoding="utf-8")
                if (previous, following) == (2, 3) and name == 'demo.js':
                    continue  # Behavioral equivalence is verified below.
                if (previous, following) == (2, 3) and name == 'demo.html':
                    a = a.replace('⚔️ スライムRPG 第2章', '⚔️ スライムRPG 第3章（リファクタリング後）')
                if a != b:
                    failures.append(f"Chapter {previous} -> {following}: {name} differs")
            except (OSError, ValueError) as exc:
                failures.append(f"Chapter {previous} -> {following}: {name}: {exc}")
    if failures:
        print("Handoff verification FAILED:")
        for issue in failures:
            print(" -", issue)
        return 1
    subprocess.run(["node", str(ROOT / "tests/verify_chapter2_handoff.cjs")], check=True)
    print("Handoff verification passed: 1→2 and 3→4 identical, 2→3 approved title and behavior-preserving refactoring.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
