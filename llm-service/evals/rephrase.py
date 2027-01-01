"""Check that /chat/rephrase keeps the writer's viewpoint, intention and facts.

Not part of `verify`. It only looks for words, so it cannot judge the whole meaning.
"""

import os
import sys
from pathlib import Path

import httpx

from evals.classify import load_cases

CASES = Path(__file__).with_name("rephrase_cases.jsonl")

# wording an employer or a business letter uses, never a private memo
OUTSIDER = ("させていただ", "させて頂", "いたします", "致します", "弊社", "貴社", "当社")
OUTSIDER += ("候補者", "応募者", "採用を", "ご検討")
# turns "waiting for their answer" into "I will keep you waiting"
OUTSIDER += ("お待たせ",)


def score(case: dict, reply: str) -> list[tuple[str, bool]]:
    # "週 2" and "週2" are the same fact
    packed = "".join(reply.split())
    return [
        ("viewpoint", bool(reply) and not any(word in reply for word in OUTSIDER)),
        ("intent", any(word in packed for word in case["intent"])),
        # a fact written as a list accepts any of its wordings
        (
            "facts",
            all(
                any(word in packed for word in ([fact] if isinstance(fact, str) else fact))
                for fact in case["facts"]
            ),
        ),
    ]


def main() -> None:
    url = os.getenv("LLM_SERVICE_URL", "http://localhost:8000")
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else CASES
    passed = total = 0
    with httpx.Client(base_url=url, timeout=180) as client:
        for case in load_cases(path):
            response = client.post("/chat/rephrase", json={"text": case["text"]})
            response.raise_for_status()
            reply = response.json()["reply"]
            checks = score(case, reply)
            passed += sum(ok for _, ok in checks)
            total += len(checks)
            failed = ", ".join(name for name, ok in checks if not ok)
            print(f"{case['id']:8} {failed or 'ok':26} {reply!r}")
    print(f"total {passed}/{total}")


if __name__ == "__main__":
    main()
