from evals.chat import score as chat_score
from evals.classify import CASES, load_cases, score
from evals.rephrase import score as rephrase_score

# the values the form offers; "" means the text gives no signal
CHOICES = {
    "aspiration": {"高め", "普通", "低め", ""},
    "next_step": {"次に進めたい", "保留", "辞退", ""},
}


def test_cases_use_only_choices_the_form_offers():
    cases = load_cases() + load_cases(CASES.with_name("classify_holdout.jsonl"))
    assert len({case["id"] for case in cases}) == len(cases)
    for case in cases:
        for key, want in case["expect"].items():
            assert want in CHOICES[key], case["id"]


def test_score_counts_matches_and_failed_requests():
    case = {"expect": {"aspiration": "高め"}, "mentions": {"concern": ["給与"]}}
    assert score(case, {"aspiration": "高め", "concern": "特になし"}) == [
        ("aspiration=", True),
        ("concern~給与", False),
    ]
    assert not any(done for _, done in score(case, None))


def test_chat_score_wants_one_short_question():
    assert all(ok for _, ok in chat_score("どの点が気になりましたか？"))
    failed = [name for name, ok in chat_score("**なぜ？**\nどうして？それは") if not ok]
    assert failed == ["question", "single", "plain"]


def test_rephrase_score_rejects_an_employers_voice():
    case = {"intent": ["保留"], "facts": ["給与"]}
    assert all(ok for _, ok in rephrase_score(case, "給与が不明なので保留にしたい。"))
    failed = [name for name, ok in rephrase_score(case, "採用を見送らせていただきます。") if not ok]
    assert failed == ["viewpoint", "intent", "facts"]


def test_rephrase_score_ignores_spaces_and_accepts_another_wording():
    case = {"intent": ["断"], "facts": ["週2", ["違", "異"]]}
    assert all(ok for _, ok in rephrase_score(case, "週 2 日で話と異なるので断る。"))


def test_rephrase_score_catches_a_reversed_waiting():
    case = {"intent": ["待"], "facts": ["返事"]}
    assert dict(rephrase_score(case, "返事はお待たせします。"))["viewpoint"] is False
