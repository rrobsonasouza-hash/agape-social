"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useEcc } from "../hooks/useEcc";
import { areasDaEdicao, calcularOrcamentoEcc } from "../lib/planejamento";
import type { EccDespesa, EccItemOrcamento, EccPainel } from "../types/ecc.types";

const moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const formatarCentavosEcc = (centavos: number) => moeda.format(centavos / 100);
const campo = "min-h-11 min-w-0 rounded-xl border bg-white px-3 text-sm";

export function OrcamentoEccSection({ encontroId, dados, despesas, onSaved }: {
  encontroId: string; dados: EccPainel; despesas: EccDespesa[]; onSaved: () => Promise<void>;
}) {
  const { salvarItemOrcamento } = useEcc();
  const [form, setForm] = useState<Omit<EccItemOrcamento, "id"> & { id?: string } | null>(null);
  const [salvando, setSalvando] = useState(false);
  const areas = areasDaEdicao(dados, encontroId);
  const itens = (dados.itensOrcamento ?? []).filter((item) => item.encontroId === encontroId);
  const resumo = calcularOrcamentoEcc(itens, despesas);
  const podeEditar = dados.podeGerenciarPlanejamento && dados.encontros.find((item) => item.id === encontroId)?.status !== "ENCERRADO";

  async function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form || !podeEditar) return;
    setSalvando(true);
    try {
      await salvarItemOrcamento(form);
      setForm(null);
      await onSaved();
      toast.success("Verba da categoria registrada.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Não foi possível salvar o orçamento."); }
    finally { setSalvando(false); }
  }

  if (!dados.planejamentoDisponivel) return null;
  return (
    <section className="mt-5 rounded-xl border border-blue-100 bg-blue-50/50 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="font-black">Orçamento aprovado</h3><p className="text-sm text-slate-600">Limites por área e categoria, separados do saldo de caixa.</p></div>
        {podeEditar && <button type="button" onClick={() => setForm({ encontroId, areaChave: "", categoria: "", valorAprovado: 0 })}
          className="min-h-11 rounded-xl border bg-white px-4 text-sm font-bold text-blue-700">Nova categoria</button>}
      </div>
      {form && podeEditar && (
        <form onSubmit={(event) => void salvar(event)} className="mt-4 grid gap-3 rounded-xl bg-white p-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm font-bold">Área<select className={campo} disabled={Boolean(form.id)} required value={form.areaChave} onChange={(event) => setForm({ ...form, areaChave: event.target.value })}>
            <option value="">Selecione</option>{areas.filter((area) => area.ativa || area.chave === form.areaChave).map((area) => <option key={area.chave} value={area.chave}>{area.nome}</option>)}
          </select></label>
          <label className="grid gap-1 text-sm font-bold">Categoria<input className={campo} required minLength={2} maxLength={120} disabled={Boolean(form.id)} value={form.categoria} onChange={(event) => setForm({ ...form, categoria: event.target.value })} /></label>
          <label className="grid gap-1 text-sm font-bold">Limite aprovado (R$)<input className={campo} type="number" required min="0" step="0.01" value={form.valorAprovado} onChange={(event) => setForm({ ...form, valorAprovado: Number(event.target.value) })} /></label>
          <div className="flex flex-wrap gap-2 sm:col-span-3">
            <button type="submit" disabled={salvando} className="min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-50">{salvando ? "Salvando…" : "Salvar limite"}</button>
            <button type="button" disabled={salvando} onClick={() => setForm(null)} className="min-h-11 rounded-xl border px-4 text-sm font-bold">Cancelar</button>
          </div>
        </form>
      )}
      {itens.length === 0 ? <p className="mt-3 text-sm text-slate-600">Nenhum limite cadastrado para esta edição.</p> : (
        <>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><dt className="text-xs text-slate-600">Aprovado</dt><dd className="font-black">{formatarCentavosEcc(resumo.aprovado)}</dd></div>
            <div><dt className="text-xs text-slate-600">Comprometido</dt><dd className="font-black">{formatarCentavosEcc(resumo.comprometido)}</dd></div>
            <div><dt className="text-xs text-slate-600">Pago com vínculo</dt><dd className="font-black">{formatarCentavosEcc(resumo.pago)}</dd></div>
            <div><dt className="text-xs text-slate-600">Verba disponível</dt><dd className="font-black">{formatarCentavosEcc(resumo.saldoOrcamentario)}</dd></div>
          </dl>
          {(resumo.pagoSemVinculo > 0 || resumo.pendenteSemVinculo > 0) && <p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Sem categoria de orçamento: {formatarCentavosEcc(resumo.pagoSemVinculo)} pagos e {formatarCentavosEcc(resumo.pendenteSemVinculo)} pendentes. Classifique esses registros na lista de despesas.</p>}
          <ul className="mt-4 space-y-2">
            {resumo.linhas.map((item) => {
              const excesso = item.solicitado - item.disponivel;
              return (
                <li key={item.id} className="rounded-xl border bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><strong>{areas.find((area) => area.chave === item.areaChave)?.nome ?? item.areaChave} · {item.categoria}</strong>
                    {podeEditar && <button type="button" onClick={() => setForm(item)} className="min-h-11 rounded-xl px-3 text-sm font-bold text-blue-700">Editar limite</button>}
                  </div>
                  <p className="text-sm text-slate-600">{formatarCentavosEcc(item.aprovado)} aprovados · {formatarCentavosEcc(item.pago)} pagos · {formatarCentavosEcc(item.comprometido)} reservados</p>
                  <p className="text-sm font-bold">{formatarCentavosEcc(item.disponivel)} disponíveis{item.solicitado > 0 && ` · ${formatarCentavosEcc(item.solicitado)} em solicitações`}</p>
                  {item.disponivel < 0 ? <p className="mt-1 text-sm font-bold text-red-800">O realizado e os compromissos ultrapassam a verba.</p>
                    : excesso > 0 && <p className="mt-1 text-sm font-bold text-amber-900">Aprovar todas as solicitações excederia a verba em {formatarCentavosEcc(excesso)}.</p>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
