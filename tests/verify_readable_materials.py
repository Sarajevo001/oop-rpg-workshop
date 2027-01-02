"""Check current beginner source and presentation excerpts.

The punctuation scan is a limited lexical check, not a JavaScript parser.
Conceptual diagrams need not be executable.
"""
from html import unescape
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1] / "src" / "public"
sources = {}
for file in sorted((ROOT / "examples").glob("*/*/demo.js")):
    stage = file.parent.relative_to(ROOT / "examples").as_posix()
    source = file.read_text(encoding="utf-8")
    sources[stage] = source
    tokens = re.sub(
        r"//[^\n]*|/\*[\s\S]*?\*/|'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"|\x60(?:\\.|[^\x60\\])*\x60",
        "",
        source,
    )
    assert not re.search(r"return\s+(?:target\s+instanceof|target\s+===\s+enemySlime|this\.team\s+!==\s+target\.team)", tokens), stage
    assert "?" not in tokens, f"{stage}: unexpected conditional shorthand"
    assert not re.search(r"\$\s*\(|\b(?:const|let|function)\s+\$(?=\s|=|\()", tokens), stage

assert len(sources) == 21, "stage count"

# Regression guards for the known naming collisions in the current teaching
# stages. This is not a general semantic naming checker or a ban on reuse
# in other projects; the concept/name review is recorded in materials_audit.
for stage, source in sources.items():
    assert not re.search(r"\b(?:result|controller|trackingControl|getPlayerTarget|TrackingController|autoFriend|setAutoFriend|changeAutoFriend|characterList)\b", source), stage
    assert not re.search(r"\b(?:const|let)\s+(?:name|hp|sprite|select|attack)\b", source), stage
    assert "memory.target" not in source, stage
    if stage == "chapter0/demo":
        assert "formatAttack(attackResult)" in source
    else:
        for expected in (
            "#outcome", "#attackResults",
            "class Game {", "#battle;", "this.#battle = new Battle(",
            "function showBattleStart(battle", "const game = new Game();",
            "for (const attackResult of battle.attackResults)",
            "function showAttack(container, attackResult)",
            "function renderBattleStatus(battle",
            "for (const character of battle.characters)",
        ):
            assert expected in source, f"{stage}: naming regression: {expected}"
        assert not re.search(r"^(?:let|var) battle\b|^function resetGame\(", source, re.MULTILINE), stage
        # These three temporary DOM references are no longer needed:
        # construct, configure, and append each card child as one operation.
        assert not re.search(r"\b(?:spriteElement|nameElement|hpElement)\b", source), stage
        for tag in ("'div'", "'h2'", "'p'"):
            assert f"card.append(Object.assign(document.createElement({tag}), {{" in source, stage
        if "function renderAttackChecks(" in source:
            assert "let permissionText = '不可';" in source, stage
        if "function renderTargetOptions(" in source:
            assert "const targetSelectElement" in source, stage
print("PASS: known teaching-code naming collisions and consistent names across 21 stages")

def normalize(text):
    return re.sub(r"\s+", " ", text).strip()

def without_source_comments(text):
    # The teaching slides explicitly omit standalone source comments.
    # Preserve every executable line and its order; presentation annotations
    # are handled separately, as before.
    return "\n".join(line for line in text.split("\n")
                     if not line.lstrip().startswith("//"))

excerpt_sources = {stage: without_source_comments(source)
                   for stage, source in sources.items()}

# A comparison needs the actual excerpts from both specified stages.
expected_pairs = {
    "chapter0": [],
    "chapter1": [("starter", "task1"), ("task1", "task2"), ("task2", "solution")],
    "chapter2": [("starter", "task1"), ("task2-starter", "task2"), ("task2", "solution")],
    "chapter3": [("starter", "task1-starter"), ("task1-starter", "task1"),
                 ("task2-starter", "task2"), ("task2", "solution")],
    "chapter4": [("starter", "task1"), ("task2-starter", "task2"), ("task2", "solution")],
    "summary": [],
}
appendix_count = 0
excerpt_count = 0
for deck, expected in expected_pairs.items():
    html = (ROOT / "presentations" / deck / "index.html").read_text(encoding="utf-8")
    actual_pairs = []
    for slide in re.findall(r'<section class="slide[^"]*"[^>]*>[\s\S]*?</section>', html):
        for stage, content in re.findall(r'<div class="feature code"[^>]*?\bdata-code-source="([^"]+)"[^>]*>([\s\S]*?)</div>', slide):
            assert stage in sources, stage
            assert "コメント省略" in slide, f"{deck}: omitted comments must be disclosed"
            for line in unescape(content).splitlines():
                line = line.strip()
                if not line or line.startswith("//"):
                    continue
                assert normalize(line) in normalize(excerpt_sources[stage]), f"{deck} {stage}: {line}"
            excerpt_count += 1
        blocks = re.findall(
            r'<div class="reference-code" data-reference-side="(before|after)" data-reference-stage="([^"]+)">'
            r'<h2>([^<]+)</h2><pre\b[^>]*><code>([\s\S]*?)</code></pre></div>', slide)
        pre_count = len(re.findall(r"<pre\b[^>]*><code>", slide))
        if "参考資料：" in slide:
            assert len(blocks) == pre_count == 2, f"{deck}: both excerpts required"
            assert [side for side, *_ in blocks] == ["before", "after"], deck
            assert normalize(unescape(blocks[0][3])) != normalize(unescape(blocks[1][3])), f"{deck}: unchanged excerpts"
            stages = []
            for side, stage, heading, content in blocks:
                assert stage.startswith(deck + "/") and stage in sources, stage
                label = "変更前" if side == "before" else "変更後"
                assert heading.startswith(label + "："), (stage, heading)
                assert "（コメント省略）" in slide, f"{deck}: omitted comments must be disclosed"
                assert unescape(content) in excerpt_sources[stage], f"{stage}: outdated appendix excerpt"
                link = rf'/src/public/examples/{re.escape(stage)}/demo\.js"[^>]*>{label}のJavaScript'
                assert len(re.findall(link, slide)) == 1, f"{stage}: missing comparison source link"
                stages.append(stage.split("/")[1])
            actual_pairs.append(tuple(stages))
            appendix_count += 1
        else:
            assert pre_count == 0, f"{deck}: unexpected appendix"
        assert "$('auto-friend')" not in slide, deck
    assert actual_pairs == expected, (deck, actual_pairs, expected)
assert appendix_count == 13, appendix_count
assert excerpt_count >= 13, excerpt_count
print(f"PASS: 21 readable sources, {excerpt_count} marked main excerpts, {appendix_count} appendix pairs (26 exact excerpts)")

# The chapter 4 problem and solution must expose the actual complete methods.
chapter4 = (ROOT / "presentations" / "chapter4" / "index.html").read_text(encoding="utf-8")
for stage, marker, pattern in (
    ("chapter4/task2", "irritation-sticker", r"function chooseTrackingTarget\(targets, actor\) \{[\s\S]*?\n\}"),
    ("chapter4/solution", "attention-sticker", r"class TrackingTargetSelector \{[\s\S]*?\n\}"),
):
    expected = re.search(pattern, excerpt_sources[stage]).group()
    slide = next(s for s in re.findall(r'<section class="slide[^"]*"[^>]*>[\s\S]*?</section>', chapter4) if f'role-sticker {marker}' in s)
    assert normalize(expected) in normalize(unescape(slide)), stage

# Each task 1 example must contain its core implementation, not just names
# or a placeholder for the behavior that the exercise implements.
for deck, patterns in (
    ("chapter1", (
        r"class FriendlySlime extends Character \{[\s\S]*?\n\}",
        r"    this\.#friendlySlime = new FriendlySlime\([^\n]+",
        r"    if \(this\.#enemySlime\.isAlive\(\) === true\) \{\n      this\.#attackResults.push\(this\.#friendlySlime\.attack\(this\.#enemySlime\)\);\n    \}",
    )),
    ("chapter2", (
        r"  canAttack\(actor, target\) \{[\s\S]*?\n  \}",
        r"  resolveAttack\(actor, target\) \{[\s\S]*?\n  \}",
    )),
    ("chapter3", (
        r"      let target;\n      if \(actor\.team === \'friend\'\) \{[\s\S]*?\n      validateTarget\(targets, target\);\n      this\.#attackResults.push\(actor\.attack\(target\)\);",
    )),
    ("chapter4", (
        r"let lockedTarget = null;",
        r"function chooseTrackingTarget\(targets\) \{[\s\S]*?\n\}",
    )),
):
    stage = f"{deck}/task1"
    html = (ROOT / "presentations" / deck / "index.html").read_text(encoding="utf-8")
    slide = next(
        item for item in re.findall(r'<section class="slide[^"]*"[^>]*>[\s\S]*?</section>', html)
        if re.search(r"<h1>課題1：実装例(?:を確認)?</h1>", item)
    )
    blocks = re.findall(r'<div class="feature code"[^>]*?\bdata-code-source="([^"]+)"[^>]*>([\s\S]*?)</div>', slide)
    excerpts = [normalize(unescape(content)) for source, content in blocks if source == stage]
    for pattern in patterns:
        expected = normalize(re.search(pattern, excerpt_sources[stage]).group())
        assert any(expected in excerpt for excerpt in excerpts), f"{stage}: core example missing: {expected}"
print("PASS: four task 1 slides contain complete core implementation excerpts")

# The opening question is the only pre-reveal theory label, apart from the
# historical book title. Keep the visual question identical at the callback.
def deck_slides(deck):
    document = (ROOT / "presentations" / deck / "index.html").read_text(encoding="utf-8")
    return re.findall(r'<section class="slide[^"]*"[^>]*>[\s\S]*?</section>', document)

# Exercise entry and role labels are deliberate presentation cues.
for deck in ("chapter1", "chapter2", "chapter3", "chapter4"):
    slides = deck_slides(deck)
    exercises = [slide for slide in slides if 'class="slide exercise-slide"' in slide]
    assert len(exercises) == 2, deck
    assert sum('class="try-sticker"' in slide for slide in slides) == 2, deck
    for slide in exercises:
        assert re.search(r"</h1><div class=\"try-sticker\"[^>]*>LET'S TRY!!</div>", slide), deck
    for role, label in (("irritation", "イラッとポイント"), ("attention", "注目ポイント")):
        assert sum(f'class="role-sticker {role}-sticker">{label}</div>' in slide for slide in slides) == 1, deck
print("PASS: all eight exercises retain LET'S TRY and all eight problem/improvement cues")

def no_early_theory(slide):
    if "<h1>歴史の一場面</h1>" in slide or 'data-reveal-beat="history"' in slide:
        for book_reference in ("Design Patterns", "Design_Patterns", "『デザインパターン』"):
            slide = slide.replace(book_reference, "")
    if 'data-reveal-beat="question"' in slide:
        slide = slide.replace("<h1>依存性の注入</h1>", "")
        # The approved opening question may also be read aloud in the script.
        slide = slide.replace("ところで、依存性の注入。", "", 1)
    assert not re.search(
        r"\bDI\b|Dependency\s+Injection|依存性の注入|オブジェクト指向|デザインパターン|Design[\s_-]+Patterns|\bStrategy\b|ストラテジー|クロージャ",
        unescape(slide), re.IGNORECASE,
    ), "theory name or closure disclosed before the reveal"

for deck in ("chapter0", "chapter1", "chapter2", "chapter3", "chapter4", "summary"):
    document = (ROOT / "presentations" / deck / "index.html").read_text(encoding="utf-8")
    assert "RPGで学ぶ！プログラム改造ハンズオン" in re.search(r"<title>(.*?)</title>", document).group(1)
    assert "オブジェクト指向" not in re.search(r"<title>(.*?)</title>", document).group(1)
    if deck != "summary":
        for slide in deck_slides(deck):
            no_early_theory(slide)

intro = deck_slides("chapter0")
summary = deck_slides("summary")
assert len(intro) == 8 and len(summary) == 11
assert "<h1>歴史の一場面</h1>" in intro[-1]
assert "敵だったスライムを、仲間にしたい！" not in "".join(intro)
assert "今あるRPGに仲間を増やしてみよう。" in deck_slides("chapter1")[0]
assert "<h1>RPGで学ぶ！プログラム改造ハンズオン</h1>" in intro[0]
assert 'data-reveal-beat="question"' in intro[1]
assert sum('data-reveal-beat="question"' in slide for slide in intro) == 1
for slide in summary[:2]:
    no_early_theory(slide)
assert [re.search(r'data-reveal-beat="([^"]+)"', slide).group(1) for slide in summary[:8]] == [
    "recap", "history", "mapping", "callback", "climax", "strategy-detail", "di-detail", "wisdom",
]
question = r'<div class="reveal-question">[\s\S]*?</div>'
assert re.search(question, intro[1]).group() == re.search(question, summary[3]).group()
assert "この言葉、聞いたことありますか？<br>意味、分かりますか？" in intro[1]
assert summary[0].count('class="reveal-tile"') == 4
assert "変更の面倒さを減らしたかったから、ですよね？" in summary[0]
# Task 2 must preserve each successful learner's own Task 1 implementation.
assert "課題1が完成した人は自分のコードをそのまま使い、未完成の人は課題1の実装例を使う" in intro[2]
for chapter, page in ((1, 7), (2, 5), (3, 10), (4, 6)):
    exercise = deck_slides(f"chapter{chapter}")[page - 1]
    assert "課題1が完成した人は自分のコード" in exercise, chapter
    assert "未完成の人はこちら" in exercise, chapter
    assert "task2-preparation.html" not in exercise
    assert "準備部分だけ" not in exercise and "準備部分を追加" not in exercise
    assert "課題1の実装例" in exercise
# Guard the presentation/implementation boundary and avoid requiring verification code.
c1 = deck_slides("chapter1")
c2 = deck_slides("chapter2")
c3 = deck_slides("chapter3")
c4 = deck_slides("chapter4")
assert "宣言も追加" not in c1[4] and "宣言と読み取り口が用意済み" in c1[4]
assert "敵スライムHP16、勇者HP33" in c2[2] and "canAttack(actor, target)</code> を変更" in c2[2]
assert "魔法使いは既に参加している" in c2[4]
assert "後の課題で使う仲間スライムのCPU切替欄" in c3[2]
assert "Gameが管理するPlayerSelection" in c3[4]
assert "課題1開始時からある仲間スライムのCPU切替欄" in c3[9]
# Guard the concrete communication defects established in the 2026-12-31
# review. These checks detect regressions of particular explanations, not
# comprehension or universal compliance with natural-language requirements.
assert "画面で選んだ敵を勇者・仲間・魔法使いが攻撃する" not in "".join(c3)
assert "味方はプレイヤーが画面で選んだ敵を攻撃する" in c3[7]
assert "敵はこれまでどおりCPUが攻撃相手を選ぶ" in c3[7]
assert "勇者・仲間スライム・魔法使いの全員が敵スライムBを攻撃する" in c3[7]
assert "スライムが自分を攻撃する場合も不可。勇者・魔法使いの攻撃ルールは従来どおり" in c2[4]
assert "種類・個体を判定" in c2[6]
assert "勇者・魔法使いにも同じ所属ルールを適用する" in c2[6]
assert "確認欄の8組の攻撃可否と通常の戦闘結果は変わらない" in c2[6]
assert "HPが最も多い相手が複数いる場合は、その中で先に並んでいる相手を選ぶ" in c3[5]
for anchor in ("共通の準備", "試行1：チェックなし", "試行2：手順1・2を繰り返す", "それぞれの2ターン目の攻撃ログ"):
    assert anchor in c3[9], anchor
assert "2ページ目の表と比較する" in c4[3]
assert "前のページと比較する" not in c4[3]
# Task 1 explains the two enemies' different behaviors before the exercise.
assert "敵スライムA（今回の変更）" in c4[2] and "敵スライムB（変更なし）" in c4[2]
assert "一度選んだ相手が攻撃できる候補に残っている間は、その相手を攻撃し続ける" in c4[2]
assert "攻撃するたびに、その時点でHPが最も多い相手を選ぶ" in c4[2]
assert "敵スライムAだけ、覚えた標的を追い続ける" in c4[3]
assert "敵スライムBは変更しない" in c4[3]
# Abbreviations must not replace the character's name in teaching prose.
# The historical diagram uses A/B as unrelated generic component labels.
for index, slide in enumerate(c4):
    if index == 9:
        continue
    prose = re.sub(r'<(?:style|svg|pre)\b.*?</(?:style|svg|pre)>', '', slide, flags=re.S)
    prose = re.sub(r'<div class="feature code"[^>]*>.*?</div>', '', prose, flags=re.S)
    prose = re.sub(r'<[^>]*>', ' ', prose)
    assert not re.search(r'(?<!スライム)(?<![A-Za-z0-9_])(?:敵)?[AB](?![A-Za-z0-9_])', prose), index + 1

# The selected enemy deliberately permits the other enemy's actions to be observed.
assert "敵スライムAが3ターン目まで生き残り" in c4[1]
assert "敵スライムAを3ターン目まで生き残らせる" in c4[3]
assert "敵スライムBを2ターン目まで生き残らせる" in c4[5]
assert "それぞれが覚えた相手が攻撃できる候補に残っている間は、その相手を攻撃し続ける" in c4[5]

assert "引数を1つだけ宣言した関数に2つ渡すこともできる" in c4[6]
assert "追加の引数を使わない" in c4[6]
assert "追加引数を渡しても、それを使用しなければ処理は変わりません" in c4[11]
for slide, target in ((c3[2], "B"), (c3[4], "B"), (c3[7], "B"), (c3[9], "A"),
                      (c4[1], "B"), (c4[3], "B"), (c4[5], "A")):
    assert f"「プレイヤーが狙う敵」で「敵スライム{target}」を選" in slide
assert "HeroとSlimeはCharacterを継承したクラス" in intro[5]
assert "new Hero(...)" in intro[5]
assert "四つの場所を変更しました" in c1[5]
assert "charactersの一覧に加え、画面の表示対象にする" in c1[5]
assert "advanceTurnで仲間スライムの行動順と攻撃を追加する" in c1[5]
assert "Gameはrefreshで残った敵に合わせて選択を見直し、画面に反映する" in c3[4]
assert "所属（team）やプレイヤー共通の標的の記録は変えない" in c3[11]
for slide in (c4[3], c4[5]):
    assert "従来のCPUと同じくその時点でHPが最も多い候補" in slide
    assert "HPが最も多い相手が複数なら、その中で先に並ぶ相手を選ぶ" in slide
print("PASS: concrete communication regression guards for the 13 approved review findings")
for slide in (c4[3], c4[5]):
    assert "reselection-check" not in slide and "data-check-script" not in slide
    assert "reselection-demo.html" not in slide
    assert "確認用のコードを追加する必要はない" in slide
assert "敵スライムAが覚えた勇者が敵スライムBの攻撃候補に残っている間" not in c4[5]
assert "敵スライムAが覚えた勇者が敵スライムBの攻撃候補に残っている間、敵スライムBも勇者を攻撃してしまう" in c4[6]
# The exercise first invites a natural trial; only then does the instructor
# offer the explicit array hint. Do not expose the failure or the final
# class-based improvement on the learner-facing exercise slide.
task2_visible = re.sub(r"<aside\b.*?</aside>", "", c4[5], flags=re.S)
assert "まず敵スライムBにも同じ関数を渡して動かしてみよう" in task2_visible
assert "配列を使ってみましょう" not in task2_visible
assert "TrackingTargetSelector" not in task2_visible
task2_script = re.search(r'<aside class="instructor-script"[^>]*>.*?</aside>', c4[5], re.S).group()
assert task2_script.index("実際に変更して動作を確認してもらう") < task2_script.index("配列を使ってみましょう")
assert "どの敵が、誰を覚えているか" in task2_script
assert "既に記憶を独立させている受講者は、要求を満たせば正解" in task2_script
# Make the additional management work explicit and retain the real source.
for anchor in ("攻撃する敵（actor）と、その敵が覚えた標的（lockedTarget）を一つのオブジェクトにして、配列targetMemoriesに保存する。", '課題1の実装例</th><th scope="col">課題2の配列版', "配列からその敵の記録を探す。なければ追加する。", "見つけた記録の標的を書き換える", "配列を空にする", "標的を覚えたいだけなのに"):
    assert anchor in c4[6], anchor
assert "配列が悪いという話ではありません" in c4[6]
# Guard the data representation and explicit conditions, not just the label.
assert "配列 targetMemories にある組" not in c4[6]
assert "6ページ目の動作確認と同じ条件" in c4[6]
assert "攻撃する敵 → 覚えた標的" in c4[6]
assert "敵スライムA → 勇者<br>敵スライムB → 魔法使い" in c4[6]
assert "記録なし（空の配列）" in c4[6]
assert "次のターンでは、for文で攻撃する敵の記録を探す" in c4[6]
assert "チェックなしの攻撃相手" in c3[9] and "チェックありの攻撃相手" in c3[9]
for slide in (c3[4], c3[5], c3[8], summary[5]):
    assert "正しく記録されてい" in slide
assert "攻撃する側がSlimeなら、相手がHeroかを調べます" in c2[9]
for slide in (c4[4], c4[6], c4[7]):
    assert "reselection-demo.html" in slide.split('<aside class="speaker"')[1].split('</aside>')[0]
assert "当時、私たちにはそれが見えていなかった" not in intro[7]
assert (ROOT / "examples/task2-preparation.html").is_file()
assert summary[1].count('class="reveal-history-card"') == 5
for reference in ("Simula 67", "Smalltalk-72", "パーナス", "Self", "Design Patterns"):
    assert reference in summary[1], reference
for chapter in range(5):
    history = next(slide for slide in deck_slides(f"chapter{chapter}") if "<h1>歴史の一場面</h1>" in slide)
    figure = re.search(r'<figure class="history-visual">[\s\S]*?</figure>', history).group()
    assert figure.replace('class="history-visual"', 'class="reveal-history-visual"') in summary[1]
assert summary[2].count('class="reveal-tile"') == 4
assert "Strategy・DI" in summary[2] and "コンポジション・DI" in summary[2]
assert "Dependency Injection / DI" in summary[3]
assert "オブジェクト指向開発ってね、<br>こういうことなんですよ。" in summary[4]
assert "<h1>デザインパターン：Strategy</h1>" in summary[5]
assert "<h1>DI：依存性の注入</h1>" in summary[6]
di_visible = summary[6].split('<aside class="speaker"')[0]
assert all(word in di_visible for word in ("第3章", "第4章", "クロージャ", "インスタンス", "外から渡す"))
assert all("クロージャ" not in slide for slide in summary[:6])
assert "<h1>オブジェクト指向は、魔法ではない</h1>" in summary[7]
wisdom_visible = summary[7].split('<aside class="speaker"')[0]
assert all(word in wisdom_visible for word in ("先人たちが失敗と工夫を積み重ねて磨いてきた、知恵の蓄積。", "銀の弾丸ではない。", "状況に応じて使いどころを考える価値がある。"))
assert '<h1 class="illustrated-tools-title">道具は、使いどころが大事</h1>' in summary[8]
assert "<h1>質疑・終了</h1>" in summary[9]
assert "<h1>自習用の確認問題</h1>" in summary[10]
print("PASS: no-silver-bullet message follows DI and precedes tool selection")
assert "『Design Patterns』刊行" in next(
    slide for slide in deck_slides("chapter4") if "<h1>歴史の一場面</h1>" in slide
)
print("PASS: opening question, all five historical callbacks, four mappings, climax and deferred details")

assert 'src="./overengineering.jpg"' in summary[8]
assert (ROOT / "presentations" / "summary" / "overengineering.jpg").read_bytes().startswith(bytes.fromhex("ffd8ff"))
assert 'alt="道具は、使いどころが大事。' in summary[8]
print("PASS: approved illustration on summary slide 9")

# Lecture timing belongs to activity blocks, not individual pages.
lecture_decks = ("chapter0", "chapter1", "chapter2", "chapter3", "chapter4", "summary")
lecture_labels = ("導入・第0章", "第1章", "第2章", "第3章", "第4章", "まとめ・種明かし・質疑")
lecture_counts = (8, 11, 9, 14, 10, 10)
plan = (ROOT.parents[1] / "docs" / "oop_rpg_workshop_plan.md").read_text(encoding="utf-8")
plan_table = plan.split("<!-- lecture-timing:start -->", 1)[1].split("<!-- lecture-timing:end -->", 1)[0]
planned_rows = re.findall(r"^\| ([^|]+) \| (\d+(?:〜\d+)?) \| [^|]+ \| (\d+) \| [^|]+ \|$", plan_table, re.MULTILINE)
chapter_table = plan.split("## 現行時間計画\n", 1)[1].split("### 現行の進行枠別時間配分", 1)[0]
planned_totals = re.findall(r"^\| ([^|]+) \| (\d+)分 \| (\d+)〜(\d+) \|$", chapter_table, re.MULTILINE)
actual_rows = []
actual_totals = []
covered = 0
exercise_minutes = 0
exercise_by_task = {1: 0, 2: 0}
exercise_counts = {1: 0, 2: 0}
for deck, label, count in zip(lecture_decks, lecture_labels, lecture_counts):
    next_start = 1
    active_end = 0
    active_minutes = 0
    total = 0
    for index, slide in enumerate(deck_slides(deck), start=1):
        notes = re.findall(r'<aside class="speaker"[^>]*>([\s\S]*?)</aside>', slide)
        if index > count:
            assert not notes, f"{deck} slide {index}: unexpected scheduled appendix"
            continue
        assert len(notes) == 1, f"{deck} slide {index}: speaker note count"
        assert not re.search(r"(?:^|約)\d+分(?:：|。)", notes[0]), f"{deck} slide {index}: obsolete page timing"
        block = re.match(r"進行枠（(\d+)(?:〜(\d+))?ページ・(\d+)分）：", notes[0])
        if block:
            first = int(block[1])
            last = int(block[2] or block[1])
            active_minutes = int(block[3])
            assert index == first == next_start and first <= last <= count, f"{deck} slide {index}: block gap/overlap"
            assert active_minutes > 0, f"{deck} slide {index}: nonpositive allocation"
            active_end = last
            next_start = last + 1
            actual_rows.append((label, block[1] + ("〜" + block[2] if block[2] else ""), block[3]))
            total += active_minutes
        else:
            assert index <= active_end, f"{deck} slide {index}: no activity block"
            assert "進行枠（" not in notes[0], f"{deck} slide {index}: malformed block"
        if 'exercise-start' in slide:
            assert block and active_end == index, f"{deck} slide {index}: exercise needs its own work block"
            task = re.search(r"<h1>課題([12])：", slide)
            assert task, f"{deck} slide {index}: task number missing"
            task_number = int(task[1])
            exercise_minutes += active_minutes
            exercise_by_task[task_number] += active_minutes
            exercise_counts[task_number] += 1
        covered += 1
    assert next_start == count + 1, f"{deck}: incomplete activity block coverage"
    actual_totals.append((label, str(total), str(sum(int(t[1]) for t in actual_totals)), str(sum(int(t[1]) for t in actual_totals) + total)))
assert planned_rows == actual_rows, "plan table and speaker-note blocks disagree"
assert planned_totals == actual_totals, "chapter totals and activity blocks disagree"
assert covered == 62 and int(actual_totals[-1][3]) == 150
assert len(actual_rows) < covered, "activity blocks must not revert to per-page timing"
exercise_plan = re.search(r"\*\*演習枠の合計：(\d+)分（課題1：(\d+)分、課題2：(\d+)分）。\*\*", plan)
assert exercise_plan, "exercise subtotal missing from canonical plan"
assert exercise_counts == {1: 4, 2: 4}, exercise_counts
assert (exercise_minutes, exercise_by_task[1], exercise_by_task[2]) == tuple(map(int, exercise_plan.groups())), "exercise subtotals disagree with canonical plan"
print(f"PASS: {len(actual_rows)} activity blocks cover {covered} lecture slides, 150 minutes including {exercise_minutes} exercise minutes; plan matches notes")
# Each actual slide, including appendices, has one independent, nonempty script.
script_count = 0
for deck, expected in zip(lecture_decks, (8, 14, 12, 18, 13, 11)):
    slides = deck_slides(deck)
    assert len(slides) == expected
    for index, slide in enumerate(slides, start=1):
        scripts = re.findall(r'<aside class="instructor-script" hidden aria-label="講師台本"><strong>講師台本</strong><div class="script-text">([\s\S]*?)</div></aside>', slide)
        assert len(scripts) == 1 and scripts[0].strip(), f"{deck} slide {index}: missing or duplicate script"
        assert "講師台本" not in scripts[0], f"{deck} slide {index}: repeated script heading"
        script_count += 1
assert script_count == 76
print("PASS: one independent instructor script on all 76 slides, including 14 reference/self-study pages")


# Known CD-007 regression: a specific state update must not be presented as
# an unconditional property of method calls. Guard the corrected explanation;
# this is not a general automated proof of logical correctness.
chapter0_slides = deck_slides(lecture_decks[0])
assert '<h1>攻撃されたキャラクターがHPを更新する</h1>' in chapter0_slides[6]
assert 'メソッドを呼んだからといって必ず状態が変わるわけではありません。' in chapter0_slides[6]
assert '攻撃力8の勇者が、HP30の敵スライムを攻撃する例。' in chapter0_slides[6]
print("PASS: specific chapter0 attack example and non-mutating method counterexample")
