"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRight, Plus, Settings2 } from "lucide-react";
import toast from "react-hot-toast";
import { useEcc } from "../hooks/useEcc";
import type { MomentoEdicaoEcc } from "../lib/momento-edicao";
import { areasDaEdicao, chaveDaEquipe, resumoAreaEcc } from "../lib/planejamento";
import type { EccAreaEdicao, EccPainel } from "../types/ecc.types";

type Destino = ReturnType<typeof areasDaEdicao>[number]["destino"];
const campo = "min-h-11 rounded-xl border bg-white px-3 py-2 text-sm";
const filtroMomento = { pre: "Pré-Encontro", durante: "Durante", pos: "Pós-Encontro" };

export function QuadroAreasEccSection({ encontroId, dados, momento, hoje, onSaved, onAbrir }: {
  encontroId: string;
  dados: EccPainel;
  momento: MomentoEdicaoEcc;
  hoje: string;
  onSaved: () => Promise<void>;
  onAbrir: (destino: Destino) => void;
}) {
  const { salvarAreaEdicao } = useEcc();
  const [form, setForm] = useState<EccAreaEdicao | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const todas = areasDaEdicao(dados, encontroId);
  const ativos = new Set(dados.voluntarios.map((item) => item.id));
  const casaisDisponiveis = dados.casais.filter((casal) => casal.voluntarioUmId !== casal.voluntarioDoisId && ativos.has(casal.voluntarioUmId) && ativos.has(casal.voluntarioDoisId));
  const podeEditar = dados.planejamentoDisponivel && dados.podeGerenciarPlanejamento && dados.encontros.find((item) => item.id === encontroId)?.status !== "ENCERRADO";
  const areas = todas.filter((area) => area.momento === momento && (area.ativa || (podeEditar && mostrarInativas)))
    .map((area) => ({ area, resumo: resumoAreaEcc(area, dados, hoje) }))
    .sort((a, b) => Number(b.area.ativa) - Number(a.area.ativa) || b.resumo.prioridade - a.resumo.prioridade || a.area.nome.localeCompare(b.area.nome, "pt-BR"));
  const semResponsavel = areas.filter(({ area, resumo }) => area.ativa && !resumo.responsavel).length;
  const vencidas = areas.reduce((total, { area, resumo }) => total + (area.ativa ? resumo.vencidas : 0), 0);

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !podeEditar) return;
    const chave = form.chave || chaveDaEquipe(form.nome.trim());
    if (!form.chave && todas.some((area) => area.chave === chave)) {
      toast.error("Esta área já está no quadro. Abra a configuração da área existente.");
      return;
    }
    setSalvando(true);
    try {
      await salvarAreaEdicao({ ...form, chave });
      setForm(null);
      await onSaved();
      toast.success("Área da edição atualizada.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar a área."); }
    finally { setSalvando(false); }
  }

  return (
    <section className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-black">Equipes deste momento</h3>
          <p className="mt-1 text-sm text-slate-600">{semResponsavel} sem responsável · {vencidas} tarefa(s) vencida(s)</p>
        </div>
        {podeEditar && <button type="button" onClick={() => setForm({ encontroId, chave: "", nome: "", momento, casalId: "", voluntarioId: "", prazo: "", ativa: true })}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-bold text-blue-700"><Plus size={16} />Adicionar área</button>}
      </div>

      {podeEditar && todas.some((area) => area.momento === momento && !area.ativa) && (
        <label className="mt-3 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={mostrarInativas} onChange={(event) => setMostrarInativas(event.target.checked)} />Incluir áreas inativas</label>
      )}

      {form && podeEditar && (
        <form onSubmit={(event) => void salvar(event)} className="mt-4 grid gap-3 rounded-xl bg-blue-50 p-4 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold">Nome da área<input className={campo} required minLength={2} maxLength={120} value={form.nome} onChange={(event) => setForm({ ...form, nome: event.target.value })} /></label>
          <label className="grid gap-1 text-sm font-bold">Momento principal<select className={campo} value={form.momento} onChange={(event) => setForm({ ...form, momento: event.target.value as MomentoEdicaoEcc })}>
            {Object.entries(filtroMomento).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
          </select></label>
          <label className="grid gap-1 text-sm font-bold">Casal coordenador<select className={campo} value={form.casalId} onChange={(event) => setForm({ ...form, casalId: event.target.value, voluntarioId: "" })}>
            <option value="">Selecionar casal cadastrado</option>
            {form.casalId && !casaisDisponiveis.some((casal) => casal.id === form.casalId) && <option value={form.casalId} disabled>Vínculo do casal requer revisão</option>}
            {casaisDisponiveis.map((casal) => <option key={casal.id} value={casal.id}>{casal.conjugeUmNome} e {casal.conjugeDoisNome}</option>)}
          </select></label>
          <label className="grid gap-1 text-sm font-bold">Voluntário responsável<select className={campo} value={form.voluntarioId} onChange={(event) => setForm({ ...form, voluntarioId: event.target.value, casalId: "" })}>
            <option value="">Selecionar voluntário individual</option>
            {form.voluntarioId && !ativos.has(form.voluntarioId) && <option value={form.voluntarioId} disabled>Voluntário fora da escala ativa</option>}
            {dados.voluntarios.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select></label>
          <p className="text-xs text-slate-700 sm:col-span-2">A seleção usa voluntários ativos do ECC. Para coordenar em casal, vincule os dois cônjuges ao cadastro de <Link href="/voluntarios" className="font-bold text-blue-800 underline">Voluntários</Link>.</p>
          <label className="grid gap-1 text-sm font-bold">Prazo para definir a coordenação<input type="date" className={campo} value={form.prazo} onChange={(event) => setForm({ ...form, prazo: event.target.value })} /></label>
          <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={form.ativa} onChange={(event) => setForm({ ...form, ativa: event.target.checked })} />Área ativa nesta edição</label>
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <button type="submit" disabled={salvando} className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50">{salvando ? "Salvando…" : "Salvar área"}</button>
            <button type="button" onClick={() => setForm(null)} disabled={salvando} className="min-h-11 rounded-xl border bg-white px-4 text-sm font-bold">Cancelar</button>
          </div>
        </form>
      )}

      <ul className="mt-4 divide-y">
        {areas.map(({ area, resumo }) => {
          const proxima = resumo.tarefas[0];
          const temAcesso = (area.destino !== "visitas" || dados.podeGerenciarVisitas) && (area.destino !== "pos_encontro" || dados.podeGerenciarPosEncontro);
          return (
            <li key={area.chave} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0 break-words">
                <strong>{area.nome}</strong>
                <p className={`text-sm ${resumo.responsavel ? "text-slate-600" : "text-amber-800"}`}>{area.ativa ? resumo.responsavel || "Definir responsável" : "Inativa nesta edição"}</p>
                {area.ativa && !resumo.responsavel && area.prazo && <p className="text-xs text-slate-600">Prazo · {area.prazo.split("-").reverse().join("/")}</p>}
                {area.ativa && proxima && <p className="text-xs text-slate-600">{proxima.titulo}{proxima.responsavelNome && ` · ${proxima.responsavelNome}`}{proxima.prazo && ` · ${proxima.prazo.split("-").reverse().join("/")}`}{resumo.vencidas > 0 && ` · ${resumo.vencidas} vencida(s)`}</p>}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {podeEditar && <button type="button" aria-label={`Configurar ${area.nome}`} onClick={() => setForm(area)} className="grid min-h-11 min-w-11 place-items-center rounded-xl text-slate-700 hover:bg-slate-100"><Settings2 size={17} /></button>}
                {area.ativa && temAcesso && <button type="button" aria-label={`Abrir ferramentas de ${area.nome}`} onClick={() => onAbrir(area.destino)} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-3 text-sm font-bold text-blue-700 hover:bg-blue-50">Abrir <ArrowRight size={16} /></button>}
              </div>
            </li>
          );
        })}
      </ul>
      {!areas.length && <p className="text-sm text-slate-600">Nenhuma área ativa neste momento.</p>}
    </section>
  );
}
