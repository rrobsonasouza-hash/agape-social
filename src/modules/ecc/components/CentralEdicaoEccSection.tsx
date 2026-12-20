"use client";

import { useEffect, useState } from "react";
import { ArrowRight, BadgeCheck, CalendarDays, ClipboardCheck, HeartHandshake, Users, Utensils, Wallet } from "lucide-react";
import { dataLocalEcc, identificarMomentoEdicao, type MomentoEdicaoEcc } from "../lib/momento-edicao";
import type { AbaPendenciaEcc } from "../lib/prontidao";
import type { EccEncontro, EccPainel } from "../types/ecc.types";
import { ProntidaoEccSection } from "./ProntidaoEccSection";

export type DestinoCentralEcc = AbaPendenciaEcc | "cronograma" | "credenciamento" | "refeicoes" | "pos_encontro";

const momentos = [
  { id: "pre", nome: "Pré-Encontro", Icon: ClipboardCheck },
  { id: "durante", nome: "Durante", Icon: CalendarDays },
  { id: "pos", nome: "Pós-Encontro", Icon: HeartHandshake },
] as const;

function formatarDia(data: string) {
  return data.split("-").reverse().join("/");
}

function Atalho({ titulo, detalhe, Icon, acao }: {
  titulo: string;
  detalhe: string;
  Icon: typeof CalendarDays;
  acao: () => void;
}) {
  return (
    <button type="button" onClick={acao} className="flex items-start gap-3 rounded-xl border bg-white p-4 text-left hover:border-blue-400 focus-visible:outline-2 focus-visible:outline-blue-600">
      <Icon size={20} className="mt-0.5 shrink-0 text-blue-700" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block font-bold text-slate-900">{titulo}</span>
        <span className="mt-1 block text-sm text-slate-600">{detalhe}</span>
      </span>
      <ArrowRight size={16} className="mt-1 shrink-0 text-blue-700" aria-hidden="true" />
    </button>
  );
}

export function CentralEdicaoEccSection({ edicao, dados, onNavigate, onFinanceiro }: {
  edicao: EccEncontro;
  dados: EccPainel;
  onNavigate: (aba: DestinoCentralEcc) => void;
  onFinanceiro: () => void;
}) {
  const [hoje, setHoje] = useState(dataLocalEcc);
  const [visao, setVisao] = useState<MomentoEdicaoEcc | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setHoje(dataLocalEcc()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const momentoAtual = identificarMomentoEdicao(edicao, hoje);
  const momento = visao ?? momentoAtual;
  const diaOperacional = hoje < edicao.dataInicio ? edicao.dataInicio : hoje > edicao.dataFim ? edicao.dataFim : hoje;
  const atividades = dados.programacao.filter((item) => item.encontroId === edicao.id && item.data === diaOperacional && item.status !== "CANCELADA");
  const atividadePendente = atividades.filter((item) => item.status !== "CONCLUIDA").sort((a, b) => a.horaInicio.localeCompare(b.horaInicio)).at(0);
  const credenciados = dados.credenciamentos.filter((item) => item.encontroId === edicao.id && item.status === "CREDENCIADO").length;
  const escalados = dados.equipe.filter((item) => item.encontroId === edicao.id && item.dataEscala === diaOperacional && ["CONFIRMADO", "PARTICIPOU"].includes(item.status)).length;
  const refeicoesPendentes = dados.refeicoes.filter((item) => item.encontroId === edicao.id && item.data === diaOperacional && ["PLANEJADA", "CONFIRMADA"].includes(item.status)).length;
  const retornos = dados.podeGerenciarPosEncontro ? dados.posEncontro.filter((item) => item.encontroId === edicao.id) : [];
  const avaliacoes = retornos.filter((item) => item.avaliacao !== null).length;
  const acompanhamentos = retornos.filter((item) => item.acompanhamentoNecessario && item.status !== "CONCLUIDO").length;
  const despesasPendentes = dados.despesas.filter((item) => item.encontroId === edicao.id && item.status === "PENDENTE").length;

  return (
    <section aria-labelledby="central-edicao-ecc" className="space-y-4">
      <div className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        <h2 id="central-edicao-ecc" className="text-xl font-black text-slate-950">Central da edição</h2>
        <p className="mt-1 text-sm text-slate-600">
          Momento da edição: <strong>{momentos.find((item) => item.id === momentoAtual)?.nome}</strong>
        </p>
        <div role="group" aria-label="Momento do encontro" className="mt-4 grid gap-2 sm:grid-cols-3">
          {momentos.map(({ id, nome, Icon }) => (
            <button key={id} type="button" aria-pressed={momento === id} onClick={() => setVisao(id === momentoAtual ? null : id)}
              className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 font-bold focus-visible:outline-2 focus-visible:outline-blue-600 ${momento === id ? "border-blue-700 bg-blue-700 text-white" : "text-slate-700 hover:bg-slate-50"}`}>
              <Icon size={17} aria-hidden="true" />{nome}
            </button>
          ))}
        </div>
      </div>

      {momento === "pre" && <ProntidaoEccSection encontroId={edicao.id} dados={dados} onNavigate={onNavigate} emPreparacao={momentoAtual === "pre"} />}

      {momento === "durante" && (
        <section className="rounded-2xl border bg-slate-50 p-4 sm:p-5">
          <h3 className="font-black text-slate-900">Operação do dia · {formatarDia(diaOperacional)}</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Atalho titulo="Cronograma" Icon={CalendarDays} acao={() => onNavigate("cronograma")}
              detalhe={atividadePendente ? `${atividadePendente.horaInicio} · ${atividadePendente.titulo}` : atividades.length ? "Atividades do dia concluídas" : "Sem atividades previstas para este dia"} />
            <Atalho titulo="Credenciamento" detalhe={`${credenciados} casal(is) credenciado(s) na edição`} Icon={BadgeCheck} acao={() => onNavigate("credenciamento")} />
            <Atalho titulo="Escalas das equipes" detalhe={`${escalados} integrante(s) confirmado(s) na escala do dia`} Icon={Users} acao={() => onNavigate("equipes")} />
            <Atalho titulo="Refeições" detalhe={`${refeicoesPendentes} refeição(ões) programada(s) ainda não servida(s)`} Icon={Utensils} acao={() => onNavigate("refeicoes")} />
          </div>
        </section>
      )}

      {momento === "pos" && (
        <section className="rounded-2xl border bg-slate-50 p-4 sm:p-5">
          <h3 className="font-black text-slate-900">Acompanhamento e encerramento</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {dados.podeGerenciarPosEncontro && (
              <Atalho titulo="Avaliações e acompanhamentos" detalhe={`${avaliacoes} avaliação(ões) registrada(s) · ${acompanhamentos} acompanhamento(s) em aberto`}
                Icon={HeartHandshake} acao={() => onNavigate("pos_encontro")} />
            )}
            <Atalho titulo="Encerramento financeiro" detalhe={edicao.status === "ENCERRADO" ? "Edição encerrada · consultar histórico" : `${despesasPendentes} despesa(s) pendente(s)`}
              Icon={Wallet} acao={onFinanceiro} />
          </div>
        </section>
      )}
    </section>
  );
}
