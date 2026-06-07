import { useEffect, useRef, useState, type FormEvent } from 'react';
import { parseVideoId } from '../lib/parseVideoId';

// URL 입력 + 분석 시작/취소 (PRD F1, UI_GUIDE 입력 필드). 컴포넌트는 props/콜백만 사용한다.
// 입력 중 parseVideoId로 인라인 검증 — 네트워크 호출 전에 형식 오류를 차단 (ADR-008).

interface UrlInputFormProps {
  busy: boolean;
  onSubmit: (url: string) => void;
  onCancel: () => void;
  initialUrl?: string;
}

export function UrlInputForm({
  busy,
  onSubmit,
  onCancel,
  initialUrl = '',
}: UrlInputFormProps) {
  const [value, setValue] = useState(initialUrl);
  const inputRef = useRef<HTMLInputElement>(null);

  // 마운트 시 자동 포커스 (PRD 일반 분석 플로우).
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const trimmed = value.trim();
  // 빈 입력에서는 검증 에러를 띄우지 않는다.
  const invalid = trimmed.length > 0 && parseVideoId(trimmed) === null;
  const canSubmit = !busy && trimmed.length > 0 && !invalid;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit(trimmed);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2">
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          ref={inputRef}
          type="text"
          inputMode="url"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={busy}
          placeholder="유튜브 영상 URL을 입력하세요"
          aria-label="유튜브 영상 URL"
          aria-invalid={invalid}
          className={`flex-1 rounded-lg border bg-neutral-900 px-4 py-3 text-neutral-100 placeholder:text-neutral-500 focus:border-neutral-600 focus:outline-none disabled:opacity-50 ${
            invalid ? 'border-red-500/50' : 'border-neutral-800'
          }`}
        />

        {busy ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 font-medium text-neutral-300 hover:border-neutral-600 hover:text-white focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
          >
            취소
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSubmit}
            className="rounded-lg bg-white px-4 py-3 font-medium text-black hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
          >
            분석
          </button>
        )}
      </div>

      {invalid && (
        <p className="text-xs text-red-400">
          유튜브 영상 URL이 아닙니다. youtube.com/watch?v=… 또는 youtu.be/… 형식으로 입력해 주세요.
        </p>
      )}
    </form>
  );
}
