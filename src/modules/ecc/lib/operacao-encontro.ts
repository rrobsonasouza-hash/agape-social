import type { EccEncontro, EccPainel } from "../types/ecc.types";
import { dataLocalEcc, identificarMomentoEdicao } from "./momento-edicao.ts";

export function diaOperacionalEcc(edicao: Pick<EccEncontro, "dataInicio" | "dataFim">, hoje = dataLocalEcc()) {
  if (hoje < edicao.dataInicio) return edicao.dataInicio;
  if (hoje > edicao.dataFim) return edicao.dataFim;
  return hoje;
}

export function resumoOperacionalEcc(dados: EccPainel, edicao: EccEncontro, dia: string, agora: Date) {
  const { id } = edicao;
  const hora = `${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`;
  const hoje = dataLocalEcc(agora);
  const aoVivo = dia === hoje && identificarMomentoEdicao(edicao, hoje) === "durante";
  const atividades = dados.programacao.filter((item) => item.encontroId === id && item.data === dia)
    .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
  const pendentes = atividades.filter((item) => item.status === "PLANEJADA" || item.status === "CONFIRMADA");
  const emAndamento = aoVivo ? pendentes.filter((item) => {
    const inicio = item.horaInicio.slice(0, 5);
    const fim = item.horaFim.slice(0, 5);
    return inicio <= hora && (fim ? hora < fim : hora === inicio);
  }) : [];
  const proxima = aoVivo ? pendentes.find((item) => item.horaInicio.slice(0, 5) > hora) : undefined;

  const credenciados = dados.credenciamentos.filter((item) => item.encontroId === id && item.status === "CREDENCIADO").length;
  const presencas = new Set(dados.presencasDiarias.filter((item) => item.encontroId === id && item.data === dia && item.presente).map((item) => item.casalId)).size;
  const escalas = dados.equipe.filter((item) => item.encontroId === id && item.dataEscala === dia);
  const confirmadosNaEscala = escalas.filter((item) => item.status === "CONFIRMADO" || item.status === "PARTICIPOU");
  const presentes = new Set(dados.equipePresencas.filter((item) => item.encontroId === id && item.data === dia && item.presente).map((item) => item.equipeId));
  const equipePresente = escalas.filter((item) => presentes.has(item.id)).length;
  const refeicoes = dados.refeicoes.filter((item) => item.encontroId === id && item.data === dia).sort((a, b) => a.hora.localeCompare(b.hora));

  return { aoVivo, atividades, emAndamento, proxima, credenciados, presencas, escalas, confirmadosNaEscala, equipePresente, refeicoes };
}
