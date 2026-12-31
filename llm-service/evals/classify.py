"""Score /classify-feedback of a running llm-service against synthetic cases.

Not part of `verify`: it needs a model server and its output varies between runs.
"""

import json
import os
import sys
import time
from pathlib import Path

import httpx

CASES = Path(__file__).with_name("classify_cases.jsonl")


def load_cases(path: Path = CASES) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line]


def score(case: dict, result: dict | None) -> list[tuple[str, bool]]:
    """Return (check name, passed) pairs. A failed request fails every check."""
    result = result or {}
    checks = [(f"{key}=", result.get(key) == want) for key, want in case["expect"].items()]
    for key, words in case["mentions"].items():
        value = str(result.get(key, ""))
        checks += [(f"{key}~{word}", word in value) for word in words]
    return checks


def main() -> None:
    url = os.getenv("LLM_SERVICE_URL", "http://localhost:8000")
    passed = total = errors = 0
    with httpx.Client(base_url=url, timeout=180) as client:
        path = Path(sys.argv[1]) if len(sys.argv) > 1 else CASES
        for case in load_cases(path):
            started = time.monotonic()
            try:
                response = client.post("/classify-feedback", json={"text": case["text"]})
                response.raise_for_status()
                result = response.json()
            except (httpx.HTTPError, ValueError) as error:
                result, errors = None, errors + 1
                print(f"  request failed: {error}", file=sys.stderr)
            checks = score(case, result)
            ok = sum(done for _, done in checks)
            passed, total = passed + ok, total + len(checks)
            failed = ", ".join(name for name, done in checks if not done)
            seconds = time.monotonic() - started
            print(f"{case['id']:14} {ok}/{len(checks)} {seconds:5.1f}s {failed}")
    print(f"total {passed}/{total}, failed requests {errors}")


if __name__ == "__main__":
    main()
