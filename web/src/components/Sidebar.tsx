import type { SavedProblemSummary } from "../api/client";
import { formatTimestamp } from "../lib/format";
import { btnDanger, btnGhost, btnSm } from "../ui";
import StatusMessage from "./StatusMessage";

type Props = {
  problems: SavedProblemSummary[];
  status: string;
  statusKind: "ok" | "error" | null;
  onRefresh: () => void;
  onLoad: (id: number) => void;
  onDelete: (id: number) => void;
};

export default function Sidebar({
  problems,
  status,
  statusKind,
  onRefresh,
  onLoad,
  onDelete,
}: Props) {
  const empty = problems.length === 0;

  return (
    <aside
      className="relative h-auto overflow-auto border-b border-slate-200 bg-slate-50/90 p-4 pb-6 dark:border-[#2a3441] dark:bg-[#171d25]/[0.88] md:sticky md:top-0 md:h-screen md:border-b-0 md:border-r"
      aria-labelledby="history-title"
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h2
          id="history-title"
          className="m-0 text-base font-semibold tracking-wide text-slate-900 dark:text-[#e7ecf2]"
        >
          Histórico
        </h2>
        <button
          type="button"
          className={`${btnGhost} ${btnSm}`}
          title="Atualizar lista"
          onClick={onRefresh}
        >
          Atualizar
        </button>
      </div>
      <p className="mb-4 mt-0 text-[0.8rem] text-slate-500 dark:text-[#9aa8b8]">
        Salve problemas renderizados para revisitar depois.
      </p>
      <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-live="polite">
        {problems.map((item) => {
          const count =
            typeof item.test_case_count === "number"
              ? item.test_case_count
              : null;
          const meta =
            count === null
              ? formatTimestamp(item.created_at)
              : `${count} teste${count === 1 ? "" : "s"} · ${formatTimestamp(item.created_at)}`;

          return (
            <li
              key={item.id}
              className="flex flex-col gap-1.5 rounded-md border border-slate-200 bg-white p-2.5 dark:border-[#2a3441] dark:bg-[#0c1015]"
              data-id={String(item.id)}
            >
              <p className="m-0 break-words text-[0.88rem] font-semibold leading-snug text-slate-900 dark:text-[#e7ecf2]">
                {item.title}
              </p>
              <p className="m-0 text-[0.72rem] text-slate-500 dark:text-[#9aa8b8]">
                {meta}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className={`${btnGhost} ${btnSm}`}
                  onClick={() => onLoad(item.id)}
                >
                  Carregar
                </button>
                <button
                  type="button"
                  className={`${btnDanger} ${btnSm}`}
                  onClick={() => onDelete(item.id)}
                >
                  Excluir
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {empty ? (
        <p className="mt-2 text-[0.85rem] text-slate-500 dark:text-[#9aa8b8]">
          Nenhum problema salvo.
        </p>
      ) : null}
      <StatusMessage message={status} kind={statusKind} />
    </aside>
  );
}
