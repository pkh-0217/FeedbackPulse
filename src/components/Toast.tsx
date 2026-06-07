import { useEffect } from 'react';

// 비차단 알림 (히스토리 저장 실패 등, ADR-008/UI_GUIDE). 하단 우측 고정, 4초 후 자동 제거.
// 주 콘텐츠를 가리지 않는다.

const AUTO_DISMISS_MS = 4000;

export function Toast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    const id = setTimeout(onDone, AUTO_DISMISS_MS);
    return () => clearTimeout(id);
  }, [onDone]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-in fixed bottom-4 right-4 z-50 rounded-lg border border-neutral-700 bg-neutral-800 px-4 py-3 text-sm text-neutral-200 shadow-lg"
    >
      {message}
    </div>
  );
}
