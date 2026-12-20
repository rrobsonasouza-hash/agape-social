"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, CalendarDays, ClipboardCheck, Clock3, HeartHandshake, House, ListTodo, MapPin, Palette, QrCode, ShoppingCart, Smartphone, Users, Utensils, Wallet } from "lucide-react";
import { dataLocalEcc, identificarMomentoEdicao, type MomentoEdicaoEcc } from "../lib/momento-edicao";
import type { AbaPendenciaEcc } from "../lib/prontidao";
import type { EccEncontro, EccPainel } from "../types/ecc.types";
import { ProntidaoEccSection } from "./ProntidaoEccSection";
import { QuadroAreasEccSection } from "./QuadroAreasEccSection";

export type DestinoCentralEcc = AbaPendenciaEcc | "secretaria" | "mapa" | "cronograma" | "credenciamento" | "qr" | "refeicoes" | "pos_encontro" | "modo_encontro";

const momentos = [
  { id: "pre", nome: "Pré-Encontro", Icon: ClipboardCheck },
  { id: "durante", nome: "Durante", Icon: CalendarDays },
  { id: "pos", nome: "Pós-Encontro", Icon: HeartHandshake },
] as const;

const ferramentas = {
  pre: [
    { destino: "secretaria", nome: "Secretaria", Icon: Users },
    { destino: "visitas", nome: "Visitas", Icon: House },
    { destino: "mapa", nome: "Mapa e distâncias", Icon: MapPin },
    { destino: "equipes", nome: "Equipes", Icon: HeartHandshake },
    { destino: "tarefas", nome: "Tarefas", Icon: ListTodo },
    { destino: "arrecadacao", nome: "Compras e doações", Icon: ShoppingCart },
  ],
  durante: [
    { destino: "modo_encontro", nome: "Modo Encontro", Icon: Smartphone },
    { destino: "cronograma", nome: "Cronograma", Icon: Clock3 },
    { destino: "credenciamento", nome: "Credenciamento", Icon: BadgeCheck },
    { destino: "qr", nome: "QR Check-in", Icon: QrCode },
    { destino: "circulos", nome: "Círculos e cuidados", Icon: Palette },
    { destino: "refeicoes", nome: "Refeições", Icon: Utensils },
  ],
  pos: [{ destino: "pos_encontro", nome: "Pós-encontro", Icon: HeartHandshake }],
} as const satisfies Record<MomentoEdicaoEcc, ReadonlyArray<{ destino: DestinoCentralEcc; nome: string; Icon: typeof Users }>>;

const atalho = "inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50";

export function CentralEdicaoEccSection({ edicao, dados, visao, onSelecionarFase, onNavigate, onFinanceiro, onSaved }: {
  edicao: EccEncontro;
  dados: EccPainel;
  visao: MomentoEdicaoEcc | null;
  onSelecionarFase: (fase: MomentoEdicaoEcc) => void;
  onNavigate: (aba: DestinoCentralEcc) => void;
  onFinanceiro: () => void;
  onSaved: () => Promise<void>;
}) {
  const [hoje, setHoje] = useState(dataLocalEcc);

  useEffect(() => {
    const timer = window.setInterval(() => setHoje(dataLocalEcc()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const momentoAtual = identificarMomentoEdicao(edicao, hoje);
  const momento = visao ?? momentoAtual;

  return (
    <section aria-labelledby="central-edicao-ecc" className="space-y-4">
      <div className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="central-edicao-ecc" className="text-xl font-black text-slate-950">Central da edição</h2>
            <p className="mt-1 text-sm text-slate-600">
              Momento da edição: <strong>{momentos.find((item) => item.id === momentoAtual)?.nome}</strong>
            </p>
          </div>
          <a href="#relatorios-ecc" className={atalho}>Relatórios da edição</a>
        </div>
        <div role="group" aria-label="Momento do encontro" className="mt-4 grid gap-2 sm:grid-cols-3">
          {momentos.map(({ id, nome, Icon }) => (
            <button key={id} type="button" aria-pressed={momento === id} onClick={() => onSelecionarFase(id)}
              className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 font-bold focus-visible:outline-2 focus-visible:outline-blue-600 ${momento === id ? "border-blue-700 bg-blue-700 text-white" : "text-slate-700 hover:bg-slate-50"}`}>
              <Icon size={17} aria-hidden="true" />{nome}
            </button>
          ))}
        </div>
        <nav aria-label="Ferramentas da fase selecionada" className="mt-3 flex flex-wrap gap-2 border-t pt-3">
          {ferramentas[momento]
            .filter(({ destino }) => (destino !== "visitas" || dados.podeGerenciarVisitas) && (destino !== "pos_encontro" || dados.podeGerenciarPosEncontro))
            .map(({ destino, nome, Icon }) => (
              <button key={destino} type="button" onClick={() => onNavigate(destino)} className={destino === "modo_encontro" ? "inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-700 px-3 py-2 text-sm font-bold text-white hover:bg-blue-800" : atalho}>
                <Icon size={16} aria-hidden="true" />{nome}
              </button>
            ))}
          {momento !== "durante" && <button type="button" onClick={onFinanceiro} className={atalho}><Wallet size={16} aria-hidden="true" />Orçamento e caixa</button>}
        </nav>
      </div>

      <QuadroAreasEccSection key={momento} encontroId={edicao.id} dados={dados} momento={momento} hoje={hoje} onSaved={onSaved}
        onAbrir={(destino) => destino === "financeiro" ? onFinanceiro() : onNavigate(destino)} />

      {momento === "pre" && (
        <details className="rounded-2xl border bg-white p-3 shadow-sm">
          <summary className="cursor-pointer rounded-xl px-2 py-2 text-sm font-bold text-blue-800">Consultar checklist de prontidão</summary>
          <div className="mt-2"><ProntidaoEccSection encontroId={edicao.id} dados={dados} onNavigate={onNavigate} emPreparacao={momentoAtual === "pre"} /></div>
        </details>
      )}
    </section>
  );
}
