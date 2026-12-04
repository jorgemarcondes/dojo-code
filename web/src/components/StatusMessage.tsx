type StatusKind = "ok" | "error" | null;

type Props = {
  message: string;
  kind?: StatusKind;
};

export default function StatusMessage({ message, kind = null }: Props) {
  const color =
    kind === "ok"
      ? "text-dojo-pass"
      : kind === "error"
        ? "text-dojo-danger"
        : "text-slate-500 dark:text-[#9aa8b8]";

  return (
    <p className={`mt-2.5 min-h-5 text-sm ${color}`} role="status">
      {message}
    </p>
  );
}
