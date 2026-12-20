import type { EccEncontro } from "../types/ecc.types";

export type MomentoEdicaoEcc = "pre" | "durante" | "pos";

export function dataLocalEcc(data = new Date()) {
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function identificarMomentoEdicao(
  edicao: Pick<EccEncontro, "dataInicio" | "dataFim" | "status">,
  hoje = dataLocalEcc(),
): MomentoEdicaoEcc {
  if (edicao.status === "REALIZADO" || edicao.status === "ENCERRADO" || hoje > edicao.dataFim) return "pos";
  return hoje < edicao.dataInicio ? "pre" : "durante";
}

export function selecionarEdicaoInicial(encontros: EccEncontro[], hoje = dataLocalEcc()) {
  const porInicio = [...encontros].sort((a, b) => a.dataInicio.localeCompare(b.dataInicio));
  const emAndamento = porInicio.findLast((edicao) => identificarMomentoEdicao(edicao, hoje) === "durante");
  const proxima = porInicio.find((edicao) => identificarMomentoEdicao(edicao, hoje) === "pre");
  return emAndamento ?? proxima ?? porInicio.at(-1);
}
