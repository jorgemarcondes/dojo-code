import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { useI18n } from "../i18n/context";
import { formatElapsed } from "../lib/format";
import { btnGhost, btnSm } from "../ui";

export type AttemptTimerHandle = {
  /** True after Start was pressed at least once since last reset. */
  hasStarted: () => boolean;
  getElapsedMs: () => number;
};

type Props = {
  resetKey?: number | string | null;
  /** Fired the first time Start is pressed for this resetKey. */
  onStarted?: () => void;
};

const AttemptTimer = forwardRef<AttemptTimerHandle, Props>(
  function AttemptTimer({ resetKey, onStarted }, ref) {
    const { t } = useI18n();
    const [running, setRunning] = useState(false);
    const [elapsedMs, setElapsedMs] = useState(0);
    const startedAtRef = useRef<number | null>(null);
    const accumulatedRef = useRef(0);
    const hasStartedRef = useRef(false);
    const onStartedRef = useRef(onStarted);
    onStartedRef.current = onStarted;

    function readElapsedMs(): number {
      if (startedAtRef.current != null) {
        return accumulatedRef.current + (Date.now() - startedAtRef.current);
      }
      return accumulatedRef.current;
    }

    useImperativeHandle(ref, () => ({
      hasStarted: () => hasStartedRef.current,
      getElapsedMs: () => readElapsedMs(),
    }));

    useEffect(() => {
      setRunning(false);
      setElapsedMs(0);
      startedAtRef.current = null;
      accumulatedRef.current = 0;
      hasStartedRef.current = false;
    }, [resetKey]);

    useEffect(() => {
      if (!running) return;

      const tick = () => {
        setElapsedMs(readElapsedMs());
      };

      tick();
      const id = window.setInterval(tick, 250);
      return () => window.clearInterval(id);
    }, [running]);

    function handleStart() {
      if (running) return;
      const firstStart = !hasStartedRef.current;
      hasStartedRef.current = true;
      startedAtRef.current = Date.now();
      setRunning(true);
      if (firstStart) {
        onStartedRef.current?.();
      }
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
      hasStartedRef.current = false;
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
);

export default AttemptTimer;
