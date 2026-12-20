import type { EccProgramacao, EccProgramacaoStatus } from "../types/ecc.types";

const situacoes: Record<EccProgramacaoStatus, string> = {
  PLANEJADA: "Planejada", CONFIRMADA: "Confirmada", CONCLUIDA: "Concluída", CANCELADA: "Cancelada",
};

export function CronogramaEccSection({ atividades, dia, salvando, onAtualizar }: {
  atividades: EccProgramacao[];
  dia?: string;
  salvando: string;
  onAtualizar: (atividadeId: string, status: EccProgramacaoStatus) => Promise<void>;
}) {
  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-xl font-black">{dia ? "Cronograma do dia" : "Cronograma do encontro"}</h2>
      <div className="mt-4 space-y-3">
        {atividades.map((item) => (
          <article key={item.id} className="grid gap-3 rounded-xl border p-4 md:grid-cols-[140px_minmax(0,1fr)_180px]">
            <div className="text-sm font-black text-blue-700">
              {!dia && <>{new Date(`${item.data}T12:00:00`).toLocaleDateString("pt-BR")}<br /></>}
              {item.horaInicio.slice(0, 5)}{item.horaFim && `–${item.horaFim.slice(0, 5)}`}
            </div>
            <div className="min-w-0 break-words">
              <strong>{item.titulo}</strong>
              <p className="text-sm text-slate-600">{[item.ambiente, item.equipe, item.responsavelNome].filter(Boolean).join(" · ")}</p>
            </div>
            <select aria-label={`Situação de ${item.titulo}`} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
              value={item.status} disabled={salvando === `agenda-${item.id}`} onChange={(event) => void onAtualizar(item.id, event.target.value as EccProgramacaoStatus)}>
              {Object.entries(situacoes).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
            </select>
          </article>
        ))}
        {!atividades.length && <p className="py-8 text-center text-slate-600">{dia ? "Nenhuma atividade programada para este dia." : "O cronograma ainda não possui atividades."}</p>}
      </div>
    </section>
  );
}
