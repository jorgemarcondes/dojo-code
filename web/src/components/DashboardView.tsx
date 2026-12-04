import { panel, panelTitle } from "../ui";

type Props = {
  challengeCount: number;
  testCaseCount: number;
};

export default function DashboardView({
  challengeCount,
  testCaseCount,
}: Props) {
  return (
    <section className={panel} aria-labelledby="dashboard-title">
      <h2 id="dashboard-title" className={panelTitle}>
        Dashboard
      </h2>
      <p className="-mt-1.5 mb-5 text-[0.95rem] text-slate-500 dark:text-[#9aa8b8]">
        Resumo da sua biblioteca local de desafios.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-5 dark:border-[#2a3441] dark:bg-[#0c1015]">
          <p className="m-0 text-[0.8rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
            Desafios
          </p>
          <p className="m-0 mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-[#e7ecf2]">
            {challengeCount}
          </p>
        </div>
        <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-5 dark:border-[#2a3441] dark:bg-[#0c1015]">
          <p className="m-0 text-[0.8rem] uppercase tracking-wide text-slate-500 dark:text-[#9aa8b8]">
            Casos de teste
          </p>
          <p className="m-0 mt-1.5 text-3xl font-bold tabular-nums text-slate-900 dark:text-[#e7ecf2]">
            {testCaseCount}
          </p>
        </div>
      </div>
    </section>
  );
}
