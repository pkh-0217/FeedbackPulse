import { useEffect, useMemo, useRef, useState } from 'react';
import type { Report } from './types/report';
import { DEFAULT_MODEL } from './types/settings';
import type { HistoryEntry } from './services/storage';
import { useSettings } from './hooks/useSettings';
import { useHistory } from './hooks/useHistory';
import { useAnalysis } from './hooks/useAnalysis';
import { UrlInputForm } from './components/UrlInputForm';
import { ProgressSteps } from './components/ProgressSteps';
import { ReportView } from './components/ReportView';
import { ErrorBanner } from './components/ErrorBanner';
import { HistoryList } from './components/HistoryList';
import { SettingsPanel } from './components/SettingsPanel';
import { Toast } from './components/Toast';
import {
  SAMPLE_ANALYZED_AT,
  SAMPLE_COMMENT_COUNT,
  SAMPLE_META,
  SAMPLE_REPORT,
} from './fixtures/sampleReport';

// 전체 조립 (PRD 사용자 플로우). 외부 호출·스토리지는 훅/서비스만 경유한다 (CLAUDE.md).
// 라우터 없는 단일 화면 — view 상태로 샘플/히스토리/라이브 분석을 전환한다.

// 라이브 분석 외에 메인 영역에 띄울 수 있는 화면.
type View = { type: 'sample' } | { type: 'history'; entry: HistoryEntry } | null;

function videoUrlOf(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

function App() {
  const { settings, save, clearKeys, validation, storageAvailable } = useSettings();
  const { entries, add: addHistoryEntry, remove, clear } = useHistory();
  const analysis = useAnalysis(settings);
  const { state, start, retryAnalysisOnly, cancel } = analysis;

  const [showSettings, setShowSettings] = useState(false);
  const [keyGuard, setKeyGuard] = useState(false);
  const [pendingUrl, setPendingUrl] = useState('');
  const [view, setView] = useState<View>(null);
  const [toast, setToast] = useState<string | null>(null);
  // "내 영상 분석하기" 등에서 URL 입력을 다시 마운트해 자동 포커스시키기 위한 키.
  const [formKey, setFormKey] = useState(0);

  const busy = state.status === 'fetching' || state.status === 'analyzing';

  // 라이브 분석 완료 시점의 분석 일시 — report 단위로 고정 (재렌더에도 동일).
  const liveAnalyzedAt = useMemo(
    () => (state.status === 'done' ? new Date().toISOString() : ''),
    // report 객체가 바뀔 때만 새 시각 생성.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.status === 'done' ? state.report : null],
  );

  // 설정이 생기면 키 미설정 안내를 닫는다.
  useEffect(() => {
    if (settings) setKeyGuard(false);
  }, [settings]);

  // done 진입 시 1회만 히스토리에 저장한다 (ADR-008 — 저장 실패는 리포트 표시를 막지 않는다).
  const savedReportRef = useRef<Report | null>(null);
  useEffect(() => {
    if (state.status !== 'done') return;
    if (savedReportRef.current === state.report) return;
    savedReportRef.current = state.report;

    const entry: HistoryEntry = {
      id: crypto.randomUUID(),
      meta: state.meta,
      analyzedAt: liveAnalyzedAt,
      analyzedCommentCount: state.analyzedCommentCount,
      model: settings?.model ?? DEFAULT_MODEL,
      report: state.report,
    };
    const { storageFailed } = addHistoryEntry(entry);
    if (storageFailed) setToast('히스토리 저장에 실패했습니다');
  }, [state, liveAnalyzedAt, addHistoryEntry, settings]);

  // URL 제출 — 키 미설정이면 분석 대신 안내를 띄우고 URL을 보존한다 (PRD 최초 방문 플로우).
  const handleSubmit = (url: string) => {
    setPendingUrl(url);
    if (!settings) {
      setKeyGuard(true);
      return;
    }
    setKeyGuard(false);
    setView(null);
    start(url);
  };

  const handleCopied = (ok: boolean) => {
    setToast(ok ? '복사되었습니다' : '복사에 실패했습니다');
  };

  // 샘플 닫고 내 영상 분석으로 — URL 입력을 다시 마운트해 포커스시킨다.
  const handleAnalyzeMine = () => {
    setView(null);
    setFormKey((k) => k + 1);
  };

  const handleSelectHistory = (entry: HistoryEntry) => {
    setView({ type: 'history', entry });
  };

  const handleReanalyze = (entry: HistoryEntry) => {
    handleSubmit(videoUrlOf(entry.meta.videoId));
  };

  const handleSave = (next: Parameters<typeof save>[0]) => {
    void save(next);
  };

  // 메인 영역 — 샘플/히스토리 화면이 우선, 그 외에는 라이브 분석 상태를 따른다.
  const renderMain = () => {
    if (view?.type === 'sample') {
      return (
        <ReportView
          report={SAMPLE_REPORT}
          meta={SAMPLE_META}
          analyzedAt={SAMPLE_ANALYZED_AT}
          analyzedCommentCount={SAMPLE_COMMENT_COUNT}
          model={DEFAULT_MODEL}
          isSample
          onAnalyzeMine={handleAnalyzeMine}
          onCopied={handleCopied}
        />
      );
    }
    if (view?.type === 'history') {
      const e = view.entry;
      return (
        <ReportView
          report={e.report}
          meta={e.meta}
          analyzedAt={e.analyzedAt}
          analyzedCommentCount={e.analyzedCommentCount}
          model={e.model}
          onCopied={handleCopied}
        />
      );
    }

    switch (state.status) {
      case 'fetching':
      case 'analyzing':
        return <ProgressSteps state={state} />;
      case 'done':
        return (
          <ReportView
            report={state.report}
            meta={state.meta}
            analyzedAt={liveAnalyzedAt}
            analyzedCommentCount={state.analyzedCommentCount}
            model={settings?.model ?? DEFAULT_MODEL}
            lowReliability={state.lowReliability}
            onCopied={handleCopied}
          />
        );
      case 'error':
        return (
          <ErrorBanner
            error={state.error}
            onRetry={() => start(pendingUrl)}
            onRetryAnalysisOnly={
              state.canRetryAnalysisOnly ? () => void retryAnalysisOnly() : undefined
            }
            onOpenSettings={() => setShowSettings(true)}
          />
        );
      default:
        return (
          <HistoryList
            entries={entries}
            onSelect={handleSelectHistory}
            onReanalyze={handleReanalyze}
            onRemove={remove}
            onClearAll={clear}
            onShowSample={() => setView({ type: 'sample' })}
          />
        );
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-6 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-4xl font-semibold text-white">FeedbackPulse</h1>
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          aria-label="설정"
          className="relative rounded-lg border border-neutral-800 bg-neutral-900 p-2 text-neutral-300 hover:border-neutral-600 hover:text-white focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
        >
          <svg
            className="h-5 w-5"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          {!settings && (
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-400"
            />
          )}
        </button>
      </header>

      {!storageAvailable && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-neutral-200">
          이 브라우저에서는 설정과 히스토리가 저장되지 않습니다.
        </div>
      )}

      {showSettings && (
        <SettingsPanel
          settings={settings}
          validation={validation}
          onSave={handleSave}
          onClearKeys={clearKeys}
          onClose={() => setShowSettings(false)}
        />
      )}

      <section className="space-y-3">
        <UrlInputForm key={formKey} busy={busy} onSubmit={handleSubmit} onCancel={cancel} />
        {keyGuard && !settings && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-sm text-neutral-200">
              분석하려면 API 키 설정이 필요합니다. 설정에서 키를 입력해 주세요.
            </p>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
            >
              설정 열기
            </button>
          </div>
        )}
      </section>

      <main>{renderMain()}</main>

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </div>
  );
}

export default App;
