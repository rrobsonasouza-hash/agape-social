"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, LayoutGrid, RefreshCw, Users, Utensils } from "lucide-react";
import { dataLocalEcc } from "../lib/momento-edicao";
import { diaOperacionalEcc, resumoOperacionalEcc } from "../lib/operacao-encontro";
import type { EccEncontro, EccPainel, EccProgramacao, EccProgramacaoStatus } from "../types/ecc.types";
import { CredenciamentoEccSection } from "./CredenciamentoEccSection";
import { CronogramaEccSection } from "./CronogramaEccSection";
import { EquipesEccSection } from "./EquipesEccSection";
import { RefeicoesEccSection } from "./RefeicoesEccSection";

const secoes = [
  { id: "resumo", titulo: "Resumo", Icon: LayoutGrid },
  { id: "cronograma", titulo: "Cronograma", Icon: CalendarDays },
  { id: "credenciamento", titulo: "Credenciamento", Icon: BadgeCheck },
  { id: "equipes", titulo: "Escalas", Icon: Users },
  { id: "refeicoes", titulo: "Refeições", Icon: Utensils },
] as const;
type Secao = (typeof secoes)[number]["id"];

function Atividade({ atividade }: { atividade: EccProgramacao }) {
  const apoio = [atividade.ambiente, atividade.equipe, atividade.responsavelNome].filter(Boolean).join(" · ");
  return (
    <div className="min-w-0 break-words">
      <p className="text-sm font-bold text-blue-700">{atividade.horaInicio.slice(0, 5)}{atividade.horaFim && `–${atividade.horaFim.slice(0, 5)}`}</p>
      <p className="font-bold text-slate-950">{atividade.titulo}</p>
      {apoio && <p className="text-sm text-slate-600">{apoio}</p>}
    </div>
  );
}

export function ModoEncontroEccSection({ edicao, dados, carregando, salvando, onVoltar, onAtualizar, onStatusAtividade }: {
  edicao: EccEncontro;
  dados: EccPainel;
  carregando: boolean;
  salvando: string;
  onVoltar: () => void;
  onAtualizar: () => Promise<void>;
  onStatusAtividade: (atividadeId: string, status: EccProgramacaoStatus) => Promise<void>;
}) {
  const [agora, setAgora] = useState(() => new Date());
  const [diaEscolhido, setDiaEscolhido] = useState<string | null>(null);
  const [secao, setSecao] = useState<Secao>("resumo");

  useEffect(() => {
    const atualizarHora = () => setAgora(new Date());
    const intervalo = window.setInterval(atualizarHora, 15_000);
    document.addEventListener("visibilitychange", atualizarHora);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", atualizarHora);
    };
  }, []);

  const hoje = dataLocalEcc(agora);
  const diaPadrao = diaOperacionalEcc(edicao, hoje);
  const dia = diaEscolhido && diaEscolhido >= edicao.dataInicio && diaEscolhido <= edicao.dataFim ? diaEscolhido : diaPadrao;
  const operacao = resumoOperacionalEcc(dados, edicao, dia, agora);
  const participacoes = dados.participacoes.filter((item) => item.encontroId === edicao.id);
  const equipeDaEdicao = dados.equipe.filter((item) => item.encontroId === edicao.id);
  const credenciamentos = dados.credenciamentos.filter((item) => item.encontroId === edicao.id);
  const refeicoesAtivas = operacao.refeicoes.filter((item) => item.status !== "CANCELADA");
  const refeicoesServidas = refeicoesAtivas.filter((item) => item.status === "SERVIDA").length;
  const atalhos = [
    { id: "credenciamento", titulo: "Credenciamento", Icon: BadgeCheck, detalhe: `${operacao.presencas} presença(s) no dia · ${operacao.credenciados} credenciado(s) na edição` },
    { id: "equipes", titulo: "Escalas do dia", Icon: Users, detalhe: `${operacao.confirmadosNaEscala.length} confirmado(s) · ${operacao.equipePresente} presente(s)` },
    { id: "refeicoes", titulo: "Refeições do dia", Icon: Utensils, detalhe: `${refeicoesServidas} servida(s) de ${refeicoesAtivas.length} programada(s)` },
  ] as const;

  return (
    <main className="mx-auto w-full min-w-0 max-w-5xl space-y-4 pb-8">
      <header className="rounded-2xl bg-blue-950 p-4 text-white sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onVoltar} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 font-bold hover:bg-white/10">
            <ArrowLeft size={18} aria-hidden="true" />Central da edição
          </button>
          <button type="button" disabled={carregando} onClick={() => void onAtualizar()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 px-3 font-bold hover:bg-white/10 disabled:opacity-60">
            <RefreshCw size={16} aria-hidden="true" />{carregando ? "Atualizando…" : "Atualizar"}
          </button>
        </div>
        <h1 className="mt-3 text-2xl font-black sm:text-3xl">Modo Encontro</h1>
        <p className="mt-1 break-words text-sm text-blue-100">{edicao.numero}º ECC · {edicao.nome}{edicao.local && ` · ${edicao.local}`}</p>
        <label className="mt-4 grid max-w-xs gap-1 text-sm font-bold">
          Dia da operação
          <input type="date" required min={edicao.dataInicio} max={edicao.dataFim} value={dia}
            onChange={(event) => setDiaEscolhido(event.target.value || null)}
            className="min-h-11 min-w-0 rounded-xl border border-blue-300 bg-white px-3 font-normal text-slate-900" />
        </label>
      </header>

      <nav aria-label="Áreas do Modo Encontro" className="grid grid-cols-2 gap-2 rounded-2xl border bg-white p-2 sm:grid-cols-5">
        {secoes.map(({ id, titulo, Icon }) => (
          <button type="button" key={id} aria-pressed={secao === id} onClick={() => setSecao(id)}
            className={`flex min-h-12 min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 text-center text-sm font-bold focus-visible:outline-2 focus-visible:outline-blue-600 ${secao === id ? "bg-blue-700 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
            <Icon size={16} aria-hidden="true" className="shrink-0" /><span className="min-w-0 break-words">{titulo}</span>
          </button>
        ))}
      </nav>

      {secao === "resumo" && <>
        <section className="space-y-4 rounded-2xl border bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black">Programação do dia</h2>
            <button type="button" onClick={() => setSecao("cronograma")} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-blue-700 hover:bg-blue-50">
              Ver cronograma <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {operacao.aoVivo ? (
              <>
                <div className="space-y-2 rounded-xl bg-blue-50 p-4">
                  <h3 className="text-sm font-black text-blue-900">Previsto para agora</h3>
                  {operacao.emAndamento.length ? operacao.emAndamento.map((atividade) => <Atividade key={atividade.id} atividade={atividade} />) : <p className="text-sm text-slate-600">Nenhuma atividade prevista neste horário.</p>}
                </div>
                <div className="space-y-2 rounded-xl bg-slate-50 p-4">
                  <h3 className="text-sm font-black text-slate-900">A seguir</h3>
                  {operacao.proxima ? <Atividade atividade={operacao.proxima} /> : <p className="text-sm text-slate-600">Sem próxima atividade para este dia.</p>}
                </div>
              </>
            ) : <p className="text-sm text-slate-600 sm:col-span-2">{operacao.atividades.length} atividade(s) no cronograma deste dia.</p>}
          </div>
        </section>
        <div className="grid gap-3 sm:grid-cols-3">
          {atalhos.map(({ id, titulo, Icon, detalhe }) => (
            <button type="button" key={id} onClick={() => setSecao(id)} className="flex min-h-20 items-start gap-3 rounded-xl border bg-white p-4 text-left hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-600">
              <Icon size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-blue-700" />
              <span className="min-w-0 flex-1"><span className="block font-bold">{titulo}</span><span className="mt-1 block text-sm text-slate-600">{detalhe}</span></span>
              <ArrowRight size={16} aria-hidden="true" className="mt-1 shrink-0 text-blue-700" />
            </button>
          ))}
        </div>
      </>}

      {secao === "cronograma" && <CronogramaEccSection atividades={operacao.atividades} dia={dia} salvando={salvando} onAtualizar={onStatusAtividade} />}
      {secao === "credenciamento" && <CredenciamentoEccSection key={dia} encontroId={edicao.id} dataInicio={dia} dataFim={dia} participacoes={participacoes}
        casais={dados.casais} credenciamentos={credenciamentos} presencasDiarias={dados.presencasDiarias} onSaved={onAtualizar} />}
      {secao === "equipes" && <EquipesEccSection key={dia} encontroId={edicao.id} dataInicio={dia} equipes={operacao.escalas}
        tarefas={dados.tarefas} presencas={dados.equipePresencas} onSaved={onAtualizar} diaFixo />}
      {secao === "refeicoes" && <RefeicoesEccSection key={dia} encontroId={edicao.id} dataInicio={dia} dataFim={dia} refeicoes={operacao.refeicoes}
        participacoes={participacoes} equipes={equipeDaEdicao} credenciamentos={credenciamentos} onSaved={onAtualizar} />}
    </main>
  );
}
