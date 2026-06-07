import { useState } from 'react';
import type { ModelId, Settings } from '../types/settings';
import { DEFAULT_MODEL } from '../types/settings';
import type { KeyValidation } from '../hooks/useSettings';

// 설정 패널 (PRD F4, ADR-012). 키 입력·검증 상태 표시·모델 선택.
// 컴포넌트는 props/콜백만 사용한다 — 저장/검증은 호출부(useSettings)가 수행 (조립은 step 9).

interface ModelOption {
  id: ModelId;
  label: string;
  desc: string;
}

// 모델 설명은 PRD F4 문구 그대로.
const MODELS: ModelOption[] = [
  { id: 'claude-sonnet-4-6', label: 'claude-sonnet-4-6', desc: '품질·속도·비용 균형, 권장' },
  { id: 'claude-opus-4-8', label: 'claude-opus-4-8', desc: '최고 품질, 느리고 비쌈' },
  { id: 'claude-haiku-4-5', label: 'claude-haiku-4-5', desc: '가장 빠르고 저렴, 분석 깊이 낮음' },
];

const YT_GUIDE = 'https://console.cloud.google.com/apis/credentials';
const ANTHROPIC_GUIDE = 'https://console.anthropic.com/settings/keys';

const INPUT_CLASS =
  'w-full rounded-lg border border-neutral-800 bg-neutral-900 px-4 py-3 text-neutral-100 placeholder:text-neutral-500 focus:border-neutral-600 focus:outline-none';
const LINK_CLASS =
  'text-xs text-neutral-400 underline underline-offset-2 hover:text-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none';

interface SettingsPanelProps {
  settings: Settings | null;
  validation: { youtube: KeyValidation; anthropic: KeyValidation };
  onSave: (next: {
    youtubeApiKey: string;
    anthropicApiKey: string;
    model: ModelId;
  }) => void;
  onClearKeys: () => void;
  onClose: () => void;
}

// 필드별 검증 상태 표시 (검증 중 스피너 / 성공 / 실패 인라인).
function ValidationStatus({ status }: { status: KeyValidation }) {
  if (status === 'checking') {
    return (
      <p className="flex items-center gap-1.5 text-xs text-neutral-400">
        <svg
          className="h-3.5 w-3.5 animate-spin"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" className="opacity-25" />
          <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="opacity-75" />
        </svg>
        확인 중
      </p>
    );
  }
  if (status === 'valid') {
    return <p className="text-xs text-green-500">연결됨</p>;
  }
  if (status === 'invalid') {
    return <p className="text-xs text-red-400">이 키로 API에 연결할 수 없습니다</p>;
  }
  return null;
}

export function SettingsPanel({
  settings,
  validation,
  onSave,
  onClearKeys,
  onClose,
}: SettingsPanelProps) {
  const [youtubeApiKey, setYoutubeApiKey] = useState(settings?.youtubeApiKey ?? '');
  const [anthropicApiKey, setAnthropicApiKey] = useState(settings?.anthropicApiKey ?? '');
  const [model, setModel] = useState<ModelId>(settings?.model ?? DEFAULT_MODEL);
  const [showYoutube, setShowYoutube] = useState(false);
  const [showAnthropic, setShowAnthropic] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSave = () => {
    onSave({ youtubeApiKey: youtubeApiKey.trim(), anthropicApiKey: anthropicApiKey.trim(), model });
  };

  return (
    <section className="rounded-lg border border-neutral-800 bg-[#141414] p-6">
      <div className="mb-6 flex items-center justify-between">
        <h2 className="text-sm font-medium uppercase tracking-wide text-neutral-400">설정</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-sm text-neutral-500 hover:text-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
        >
          닫기
        </button>
      </div>

      <div className="space-y-6">
        {/* YouTube 키 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="fp-youtube-key" className="text-sm text-neutral-300">
              YouTube Data API 키
            </label>
            <a href={YT_GUIDE} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              발급 안내
            </a>
          </div>
          <div className="flex gap-2">
            <input
              id="fp-youtube-key"
              type={showYoutube ? 'text' : 'password'}
              value={youtubeApiKey}
              onChange={(e) => setYoutubeApiKey(e.target.value)}
              autoComplete="off"
              className={INPUT_CLASS}
            />
            <button
              type="button"
              onClick={() => setShowYoutube((v) => !v)}
              aria-label={showYoutube ? 'YouTube 키 가리기' : 'YouTube 키 보기'}
              className="shrink-0 rounded-lg border border-neutral-800 bg-neutral-900 px-3 text-sm text-neutral-300 hover:border-neutral-600 hover:text-white focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
            >
              {showYoutube ? '가리기' : '보기'}
            </button>
          </div>
          <ValidationStatus status={validation.youtube} />
        </div>

        {/* Anthropic 키 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="fp-anthropic-key" className="text-sm text-neutral-300">
              Anthropic API 키
            </label>
            <a href={ANTHROPIC_GUIDE} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
              발급 안내
            </a>
          </div>
          <div className="flex gap-2">
            <input
              id="fp-anthropic-key"
              type={showAnthropic ? 'text' : 'password'}
              value={anthropicApiKey}
              onChange={(e) => setAnthropicApiKey(e.target.value)}
              autoComplete="off"
              className={INPUT_CLASS}
            />
            <button
              type="button"
              onClick={() => setShowAnthropic((v) => !v)}
              aria-label={showAnthropic ? 'Anthropic 키 가리기' : 'Anthropic 키 보기'}
              className="shrink-0 rounded-lg border border-neutral-800 bg-neutral-900 px-3 text-sm text-neutral-300 hover:border-neutral-600 hover:text-white focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
            >
              {showAnthropic ? '가리기' : '보기'}
            </button>
          </div>
          <ValidationStatus status={validation.anthropic} />
        </div>

        {/* 모델 선택 */}
        <fieldset className="space-y-2">
          <legend className="text-sm text-neutral-300">분석 모델</legend>
          <div className="space-y-2">
            {MODELS.map((m) => (
              <label
                key={m.id}
                className="flex cursor-pointer items-start gap-3 rounded-lg border border-neutral-800 bg-neutral-900 p-3"
              >
                <input
                  type="radio"
                  name="fp-model"
                  value={m.id}
                  checked={model === m.id}
                  onChange={() => setModel(m.id)}
                  className="mt-0.5 accent-white"
                />
                <span>
                  <span className="block text-sm text-neutral-200">{m.label}</span>
                  <span className="block text-xs text-neutral-500">{m.desc}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {/* 프라이버시 · 공용 PC 안내 */}
        <div className="space-y-1 text-xs text-neutral-500">
          <p>모든 데이터는 이 브라우저 안에만 저장됩니다. 댓글 작성자명은 분석에 사용하지 않습니다.</p>
          <p>키는 이 브라우저에만 저장됩니다. 공용 PC에서는 사용 후 삭제하세요.</p>
        </div>

        {/* 액션 */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-white px-4 py-2 text-sm font-medium text-black hover:bg-neutral-200 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
          >
            저장
          </button>

          {confirmClear ? (
            <span className="flex items-center gap-3 text-sm text-neutral-400">
              키를 삭제하시겠습니까
              <button
                type="button"
                onClick={() => {
                  setConfirmClear(false);
                  setYoutubeApiKey('');
                  setAnthropicApiKey('');
                  onClearKeys();
                }}
                className="text-red-400 hover:text-red-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
              >
                삭제
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="text-neutral-500 hover:text-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
              >
                취소
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="text-sm text-neutral-500 hover:text-neutral-300 focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a0a0a] focus-visible:outline-none"
            >
              키 삭제
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
