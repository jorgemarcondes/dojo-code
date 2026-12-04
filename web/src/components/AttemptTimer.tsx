import { useEffect, useRef, useState } from "react";
import { useI18n } from "../i18n/context";
import { btnGhost, btnSm } from "../ui";

function formatElapsed(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  if (h > 0) {
    return `${h}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

type Props = {
  resetKey?: number | string | null;
};

export default function AttemptTimer({ resetKey }: Props) {
  const { t } = useI18n();
  const [running, setRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const startedAtRef = useRef<number | null>(null);
  const accumulatedRef = useRef(0);

  useEffect(() => {
    setRunning(false);
    setElapsedMs(0);
    startedAtRef.current = null;
    accumulatedRef.current = 0;
  }, [resetKey]);

  useEffect(() => {
    if (!running) return;

    const tick = () => {
      const started = startedAtRef.current ?? Date.now();
      setElapsedMs(accumulatedRef.current + (Date.now() - started));
    };

    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running]);

  function handleStart() {
    if (running) return;
    startedAtRef.current = Date.now();
    setRunning(true);
  }

  function handlePause() {
    if (!running) return;
    const started = startedAtRef.current ?? Date.now();
    accumulatedRef.current += Date.now() - started;
    startedAtRef.current = null;
    setElapsedMs(accumulatedRef.current);
    setRunning(false);
  }

  function handleReset() {
    setRunning(false);
    setElapsedMs(0);
    startedAtRef.current = null;
    accumulatedRef.current = 0;
  }

  return (
    <div
      className="flex flex-wrap items-center gap-1.5"
      aria-label={t("timer.aria")}
    >
      <time
        className="min-w-[3.25rem] font-mono text-[0.82rem] tabular-nums text-slate-700 dark:text-[#c5d0dc]"
        dateTime={`PT${Math.floor(elapsedMs / 1000)}S`}
      >
        {formatElapsed(elapsedMs)}
      </time>
      {running ? (
        <button
          type="button"
          className={`${btnGhost} ${btnSm}`}
          onClick={handlePause}
        >
          {t("timer.pause")}
        </button>
      ) : (
        <button
          type="button"
          className={`${btnGhost} ${btnSm}`}
          onClick={handleStart}
        >
          {elapsedMs > 0 ? t("timer.resume") : t("timer.start")}
        </button>
      )}
      <button
        type="button"
        className={`${btnGhost} ${btnSm}`}
        onClick={handleReset}
        disabled={elapsedMs === 0 && !running}
      >
        {t("timer.reset")}
      </button>
    </div>
  );
}
