"""Check the shape of /chat replies: one short question, as the chat prompt asks.

Not part of `verify`. It does not judge whether the question is a good one.
"""

import os
import sys
from pathlib import Path

import httpx

from evals.classify import load_cases

CASES = Path(__file__).with_name("chat_cases.jsonl")


def score(reply: str) -> list[tuple[str, bool]]:
    return [
        ("question", reply.endswith(("?", "？"))),
        ("single", reply.count("?") + reply.count("？") == 1),
        ("short", 0 < len(reply) <= 60),
        ("plain", "\n" not in reply and "**" not in reply),
    ]


def main() -> None:
    url = os.getenv("LLM_SERVICE_URL", "http://localhost:8000")
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else CASES
    passed = total = 0
    with httpx.Client(base_url=url, timeout=180) as client:
        for case in load_cases(path):
            response = client.post("/chat", json={"messages": case["messages"]})
            response.raise_for_status()
            reply = response.json()["reply"]
            checks = score(reply)
            passed += sum(ok for _, ok in checks)
            total += len(checks)
            failed = ", ".join(name for name, ok in checks if not ok)
            print(f"{case['id']:12} {failed or 'ok':32} {reply!r}")
    print(f"total {passed}/{total}")


if __name__ == "__main__":
    main()
