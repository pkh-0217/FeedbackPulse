import { useCallback, useEffect, useRef, useState } from 'react';
import type { Comment, VideoMeta } from '../types/comment';
import type { Report } from '../types/report';
import type { Settings } from '../types/settings';
import { AppError, appError } from '../types/errors';
import { fetchComments, fetchVideoMeta } from '../services/youtube';
import { analyzeComments } from '../services/claude';
import { parseVideoId } from '../lib/parseVideoId';
import { preprocess } from '../lib/preprocess';

// 분석 파이프라인 상태 머신 + 오케스트레이션 (ARCHITECTURE.md 데이터 흐름, ADR-008/010).
// 외부 호출은 services/lib만 경유한다. 전역 스토어 없이 useState/useRef로 구성.

export type AnalysisState =
  | { status: 'idle' }
  | { status: 'fetching'; fetched: number }
  | {
      status: 'analyzing';
      stats: { count: number; totalLikes: number; topComment: Comment | null };
    }
  | {
      status: 'done';
      report: Report;
      meta: VideoMeta;
      lowReliability: boolean;
      analyzedCommentCount: number;
    }
  | { status: 'error'; error: AppError; canRetryAnalysisOnly: boolean };

// analyzing 단계에 보여줄 수집 통계 (총 좋아요, 최다 좋아요 댓글).
function computeStats(comments: Comment[]): {
  count: number;
  totalLikes: number;
  topComment: Comment | null;
} {
  let totalLikes = 0;
  let topComment: Comment | null = null;
  for (const c of comments) {
    totalLikes += c.likeCount;
    if (!topComment || c.likeCount > topComment.likeCount) topComment = c;
  }
  return { count: comments.length, totalLikes, topComment };
}

function toAppError(err: unknown): AppError {
  return err instanceof AppError ? err : appError('UNKNOWN', { cause: err });
}

// 분석 단계 입력 — 부분 실패 복구("분석만 다시 시도")를 위해 ref에 보존한다 (ADR-008).
interface Preserved {
  meta: VideoMeta;
  comments: Comment[]; // 전처리 완료본
  lowReliability: boolean;
}

export function useAnalysis(settings: Settings | null): {
  state: AnalysisState;
  start(url: string): Promise<void>;
  retryAnalysisOnly(): Promise<void>;
  cancel(): void;
  reset(): void;
} {
  const [state, setState] = useState<AnalysisState>({ status: 'idle' });

  // 항상 최신 settings를 참조하기 위한 ref (콜백이 stale 클로저를 잡지 않도록).
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const abortRef = useRef<AbortController | null>(null);
  const runningRef = useRef(false); // 이중 실행 방지
  const preservedRef = useRef<Preserved | null>(null);

  // 취소/언마운트 이후의 늦은 state 갱신을 막는다 (해당 실행이 여전히 활성일 때만 반영).
  const setActive = useCallback((controller: AbortController, next: AnalysisState) => {
    if (abortRef.current === controller && !controller.signal.aborted) {
      setState(next);
    }
  }, []);

  // 전처리된 댓글로 Claude 분석만 수행 (start와 retryAnalysisOnly가 공유).
  const runAnalysis = useCallback(
    async (
      currentSettings: Settings,
      preserved: Preserved,
      controller: AbortController,
    ) => {
      setActive(controller, {
        status: 'analyzing',
        stats: computeStats(preserved.comments),
      });
      const report = await analyzeComments({
        meta: preserved.meta,
        comments: preserved.comments,
        model: currentSettings.model,
        apiKey: currentSettings.anthropicApiKey,
        signal: controller.signal,
      });
      setActive(controller, {
        status: 'done',
        report,
        meta: preserved.meta,
        lowReliability: preserved.lowReliability,
        analyzedCommentCount: preserved.comments.length,
      });
    },
    [setActive],
  );

  // ABORTED는 error로 노출하지 않는다 — 취소는 조용히 idle 복귀 (ADR-008).
  const handleError = useCallback(
    (err: unknown, canRetryAnalysisOnly: boolean, controller: AbortController) => {
      const e = toAppError(err);
      if (e.code === 'ABORTED') return;
      setActive(controller, { status: 'error', error: e, canRetryAnalysisOnly });
    },
    [setActive],
  );

  const start = useCallback(
    async (url: string) => {
      if (runningRef.current) return; // 이중 실행 방지
      const currentSettings = settingsRef.current;
      if (!currentSettings) return; // 가드는 컴포넌트 책임이지만 방어적으로 no-op

      // 네트워크 호출 전에 URL 검증 (실패 시 즉시 차단).
      const videoId = parseVideoId(url);
      if (!videoId) {
        setState({
          status: 'error',
          error: appError('INVALID_URL'),
          canRetryAnalysisOnly: false,
        });
        return;
      }

      runningRef.current = true;
      const controller = new AbortController();
      abortRef.current = controller;
      preservedRef.current = null;

      // 전처리(preprocess)까지가 fetch 단계 — 실패 시 canRetryAnalysisOnly: false.
      let preserved: Preserved;
      try {
        setActive(controller, { status: 'fetching', fetched: 0 });
        const meta = await fetchVideoMeta(
          videoId,
          currentSettings.youtubeApiKey,
          controller.signal,
        );
        const comments = await fetchComments(
          videoId,
          currentSettings.youtubeApiKey,
          controller.signal,
          (fetched) => setActive(controller, { status: 'fetching', fetched }),
        );
        const { comments: processed, lowReliability } = preprocess(comments);
        preserved = { meta, comments: processed, lowReliability };
        // 분석 단계 진입 전에 보존 — 이후 실패는 "분석만 다시 시도" 대상 (ADR-008).
        preservedRef.current = preserved;
      } catch (err) {
        handleError(err, false, controller);
        if (abortRef.current === controller) runningRef.current = false;
        return;
      }

      // 여기서부터는 분석 단계 — 실패 시 canRetryAnalysisOnly: true.
      try {
        await runAnalysis(currentSettings, preserved, controller);
      } catch (err) {
        handleError(err, true, controller);
      } finally {
        if (abortRef.current === controller) runningRef.current = false;
      }
    },
    [handleError, runAnalysis, setActive],
  );

  const retryAnalysisOnly = useCallback(async () => {
    if (runningRef.current) return;
    const currentSettings = settingsRef.current;
    const preserved = preservedRef.current;
    if (!currentSettings || !preserved) return; // 보존된 댓글 없으면 no-op

    runningRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      // YouTube 재호출 없이 분석만 재실행 (쿼터 절약, ADR-008).
      await runAnalysis(currentSettings, preserved, controller);
    } catch (err) {
      handleError(err, true, controller);
    } finally {
      if (abortRef.current === controller) runningRef.current = false;
    }
  }, [handleError, runAnalysis]);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    runningRef.current = false;
    setState({ status: 'idle' }); // 조용히 복귀 (에러 표시 없음)
  }, []);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    runningRef.current = false;
    preservedRef.current = null; // 보존된 댓글도 폐기
    setState({ status: 'idle' });
  }, []);

  // 언마운트 시 진행 중 요청 abort (ADR-010).
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  return { state, start, retryAnalysisOnly, cancel, reset };
}
