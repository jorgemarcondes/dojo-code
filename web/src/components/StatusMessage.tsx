import { useEffect, useState } from "react";

type StatusKind = "ok" | "error" | null;

type Props = {
  message: string;
  kind?: StatusKind;
  /** Auto-hide ok/error after a few seconds. In-progress (kind null) stays until replaced. */
  ephemeral?: boolean;
  /** Visible duration for ok/error when ephemeral. */
  durationMs?: number;
};

const DEFAULT_EPHEMERAL_MS = 3500;

export default function StatusMessage({
  message,
  kind = null,
  ephemeral = true,
  durationMs = DEFAULT_EPHEMERAL_MS,
}: Props) {
  const [visible, setVisible] = useState(Boolean(message));

  useEffect(() => {
    if (!message) {
      setVisible(false);
      return;
    }
    setVisible(true);
    // Keep loading / in-progress copy until the parent replaces it.
    if (!ephemeral || kind == null) return;
    const id = window.setTimeout(() => setVisible(false), durationMs);
    return () => window.clearTimeout(id);
  }, [message, kind, ephemeral, durationMs]);

  const color =
    kind === "ok"
      ? "text-dojo-pass"
      : kind === "error"
        ? "text-dojo-danger"
        : "text-slate-500 dark:text-[#9aa8b8]";

  const show = visible && Boolean(message);

  return (
    <p
      className={`mt-2.5 min-h-5 text-sm transition-opacity duration-300 ${color} ${
        show ? "opacity-100" : "opacity-0"
      }`}
      role="status"
      aria-hidden={!show}
    >
      {show ? message : ""}
    </p>
  );
}
