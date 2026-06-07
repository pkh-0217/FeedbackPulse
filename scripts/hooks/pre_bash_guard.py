#!/usr/bin/env python3
"""
PreToolUse(Bash) 훅 — 위험 명령을 차단한다.

Claude Code 훅 인터페이스:
- stdin으로 JSON을 받는다 (tool_input.command에 실행될 명령이 들어있다)
- exit 2 → 도구 호출 차단, stderr가 Claude에게 피드백됨
- exit 0 → 통과
"""

import json
import re
import sys

# Windows cp949 콘솔에서도 stderr 피드백이 깨지지 않도록 UTF-8 강제
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8")

# 위험 패턴 (POSIX + PowerShell/cmd 변형 포함)
DANGEROUS_PATTERNS = [
    (r"\brm\s+(-[a-zA-Z]+\s+)*-[a-zA-Z]*[rf][a-zA-Z]*[rf]", "rm -rf 계열 재귀 강제 삭제"),
    (r"\bgit\s+push\s+(\S+\s+)*(--force\b|-f\b)", "git push --force"),
    (r"\bgit\s+reset\s+(\S+\s+)*--hard", "git reset --hard"),
    (r"\bgit\s+clean\s+(\S+\s+)*-[a-zA-Z]*f", "git clean -f"),
    (r"\bgit\s+checkout\s+(\S+\s+)*--\s", "git checkout -- (작업 트리 변경 폐기)"),
    (r"remove-item\b(?=.*-recurse)(?=.*-force)", "Remove-Item -Recurse -Force"),
    (r"\b(rd|rmdir)\s+/s", "rd /s (재귀 디렉토리 삭제)"),
    (r"\bdrop\s+table\b", "DROP TABLE"),
]


def main() -> int:
    try:
        # utf-8-sig: PowerShell 파이프 등이 붙이는 BOM을 안전하게 제거
        raw = sys.stdin.buffer.read().decode("utf-8-sig", errors="replace")
        payload = json.loads(raw)
    except (json.JSONDecodeError, ValueError):
        return 0  # 입력 파싱 실패 시 차단하지 않는다

    command = (payload.get("tool_input") or {}).get("command", "")
    if not command:
        return 0

    for pattern, label in DANGEROUS_PATTERNS:
        if re.search(pattern, command, re.IGNORECASE):
            print(
                f"BLOCKED: 위험한 명령어가 감지되었습니다 ({label}).\n"
                f"명령: {command}\n"
                f"이 작업이 정말 필요하면 사용자에게 직접 실행을 요청하라.",
                file=sys.stderr,
            )
            return 2

    return 0


if __name__ == "__main__":
    sys.exit(main())
