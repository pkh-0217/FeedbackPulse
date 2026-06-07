#!/usr/bin/env python3
"""
Stop 훅 — 응답 종료 시 lint + test를 실행해 깨진 상태로 멈추는 것을 막는다.

Claude Code 훅 인터페이스:
- stdin으로 JSON을 받는다 (stop_hook_active: 이 훅의 피드백으로 이미 재개된 경우 true)
- exit 2 → 종료 차단, stderr가 Claude에게 피드백되어 자가 수정
- exit 0 → 통과

동작 규칙:
- stop_hook_active가 true면 즉시 통과 (무한루프 방지)
- package.json이 없으면 통과 (프로젝트 셋업 전 단계)
- npm run lint → npm run test -- --run 순서로 실행, 실패 시 출력 꼬리를 피드백
"""

import json
import shutil
import subprocess
import sys
from pathlib import Path

# Windows cp949 콘솔에서도 stderr 피드백이 깨지지 않도록 UTF-8 강제
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

ROOT = Path(__file__).resolve().parent.parent.parent
TAIL_CHARS = 3000  # 피드백에 포함할 출력 꼬리 길이


def run_check(npm: str, *args: str) -> "subprocess.CompletedProcess[str]":
    return subprocess.run(
        [npm, *args],
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=240,
    )


def main() -> int:
    try:
        # utf-8-sig: PowerShell 파이프 등이 붙이는 BOM을 안전하게 제거
        raw = sys.stdin.buffer.read().decode("utf-8-sig", errors="replace")
        payload = json.loads(raw)
    except (json.JSONDecodeError, ValueError):
        payload = {}

    if payload.get("stop_hook_active"):
        return 0  # 이미 이 훅의 피드백으로 재개된 세션 — 무한루프 방지

    if not (ROOT / "package.json").exists():
        return 0  # 프로젝트 셋업 전 — 검사할 것이 없다

    npm = shutil.which("npm")
    if npm is None:
        return 0  # npm이 없으면 조용히 통과 (환경 문제로 세션을 막지 않는다)

    checks = [
        ("npm run lint", ["run", "lint"]),
        ("npm run test -- --run", ["run", "test", "--", "--run"]),
    ]

    for label, args in checks:
        try:
            r = run_check(npm, *args)
        except subprocess.TimeoutExpired:
            print(f"{label} 이(가) 시간 초과(240s)되었습니다. watch 모드 여부를 확인하라.", file=sys.stderr)
            return 2
        if r.returncode != 0:
            tail = (r.stdout + "\n" + r.stderr)[-TAIL_CHARS:]
            print(
                f"{label} 실패 (exit {r.returncode}). 아래 출력을 보고 수정한 뒤 다시 검증하라.\n\n{tail}",
                file=sys.stderr,
            )
            return 2

    return 0


if __name__ == "__main__":
    sys.exit(main())
