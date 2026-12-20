import type { EccAreaEdicao, EccDespesa, EccItemOrcamento, EccPainel } from "../types/ecc.types";

type DestinoArea = "secretaria" | "visitas" | "cronograma" | "tarefas" | "equipes" | "credenciamento" | "circulos" | "refeicoes" | "arrecadacao" | "pos_encontro" | "financeiro";
type AreaModelo = Pick<EccAreaEdicao, "chave" | "nome" | "momento"> & { destino: DestinoArea; aliases?: string[] };

export const areasModelo: AreaModelo[] = [
  { chave: "dirigente", nome: "Equipe Dirigente", momento: "pre", destino: "equipes" },
  { chave: "direcao-espiritual", nome: "Direção espiritual", momento: "pre", destino: "equipes" },
  { chave: "coordenacao-geral", nome: "Coordenação geral", momento: "pre", destino: "equipes" },
  { chave: "fichas", nome: "Fichas", momento: "pre", destino: "secretaria" },
  { chave: "montagem", nome: "Montagem", momento: "pre", destino: "tarefas" },
  { chave: "palestras", nome: "Palestras", momento: "pre", destino: "cronograma" },
  { chave: "visitacao", nome: "Visitação", momento: "pre", destino: "visitas" },
  { chave: "compras", nome: "Compras", momento: "pre", destino: "arrecadacao" },
  { chave: "sala", nome: "Sala", momento: "durante", destino: "cronograma", aliases: ["Equipe de Sala / Apresentadores", "Equipe de Canto / Boa Vontade"] },
  { chave: "acolhida", nome: "Acolhida", momento: "durante", destino: "credenciamento" },
  { chave: "secretaria", nome: "Secretaria", momento: "durante", destino: "secretaria" },
  { chave: "circulos", nome: "Círculos", momento: "durante", destino: "circulos", aliases: ["Círculo", "Equipe de Círculos de Estudo"] },
  { chave: "cafe", nome: "Café e Mini-Mercado", momento: "durante", destino: "refeicoes", aliases: ["Equipe de Cafezinho / Mini-mercado"] },
  { chave: "cozinha", nome: "Cozinha", momento: "durante", destino: "refeicoes", aliases: ["Equipe de Cozinha / Alimentação"] },
  { chave: "liturgia", nome: "Liturgia e Vigília", momento: "durante", destino: "equipes", aliases: ["Equipe de Liturgia e Vigília"] },
  { chave: "ordem", nome: "Ordem e Limpeza", momento: "durante", destino: "tarefas", aliases: ["Equipe de Ordem e Limpeza"] },
  { chave: "financas", nome: "Finanças", momento: "pos", destino: "financeiro" },
  { chave: "pos-encontro", nome: "Pós-Encontro", momento: "pos", destino: "pos_encontro" },
];

export function normalizarAreaEcc(nome: string) {
  return nome.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function chaveDaEquipe(nome: string) {
  const chave = normalizarAreaEcc(nome);
  return areasModelo.find((area) => [area.chave, area.nome, ...(area.aliases ?? [])].some((alias) => normalizarAreaEcc(alias) === chave))?.chave ?? chave;
}

export function areasDaEdicao(dados: Pick<EccPainel, "areasEdicao" | "equipe" | "tarefas" | "programacao">, encontroId: string) {
  const areas = new Map<string, EccAreaEdicao & { destino: DestinoArea }>();
  for (const { chave, nome, momento, destino } of areasModelo) {
    areas.set(chave, { encontroId, chave, nome, momento, destino, casalId: "", voluntarioId: "", prazo: "", ativa: true });
  }
  for (const area of dados.areasEdicao ?? []) {
    if (area.encontroId === encontroId) areas.set(area.chave, { ...area, destino: areas.get(area.chave)?.destino ?? "equipes" });
  }
  for (const item of [...dados.equipe, ...dados.tarefas, ...dados.programacao]) {
    if (item.encontroId !== encontroId) continue;
    const chave = chaveDaEquipe(item.equipe);
    if (chave.length > 1 && chave.length <= 80 && !areas.has(chave) && ![...areas.values()].some((area) => normalizarAreaEcc(area.nome) === chave)) {
      areas.set(chave, { encontroId, chave, nome: item.equipe, momento: "durante", destino: "equipes", casalId: "", voluntarioId: "", prazo: "", ativa: true });
    }
  }
  return [...areas.values()];
}

export function resumoAreaEcc(area: EccAreaEdicao, dados: Pick<EccPainel, "equipe" | "tarefas" | "casais" | "voluntarios">, hoje: string) {
  const pertence = (item: { encontroId: string; equipe: string }) => item.encontroId === area.encontroId && (chaveDaEquipe(item.equipe) === area.chave || normalizarAreaEcc(item.equipe) === normalizarAreaEcc(area.nome));
  const casal = dados.casais.find((item) => item.id === area.casalId);
  const coordenadores = [...new Set(dados.equipe.filter((item) => pertence(item) && item.coordenador && ["CONFIRMADO", "PARTICIPOU"].includes(item.status)).map((item) => item.voluntarioNome))];
  const voluntario = dados.voluntarios.find((item) => item.id === area.voluntarioId);
  const responsavel = casal ? [casal.conjugeUmNome, casal.conjugeDoisNome].filter(Boolean).join(" e ") : voluntario?.nome || area.responsavelNome || coordenadores.join(" e ");
  const tarefas = dados.tarefas.filter((item) => pertence(item) && ["PENDENTE", "EM_ANDAMENTO"].includes(item.status)).sort((a, b) => (a.prazo || "9999").localeCompare(b.prazo || "9999"));
  const vencidas = tarefas.filter((item) => item.prazo && item.prazo < hoje).length;
  const prioridade = !responsavel && area.prazo && area.prazo < hoje ? 3 : vencidas ? 2 : !responsavel ? 1 : 0;
  return { responsavel, tarefas, vencidas, prioridade };
}

export const emCentavos = (valor: number) => Math.round(valor * 100);

export function calcularOrcamentoEcc(itens: EccItemOrcamento[], despesas: EccDespesa[]) {
  const porItem = new Map<string, { pago: number; comprometido: number; solicitado: number }>();
  let pagoSemVinculo = 0;
  let pendenteSemVinculo = 0;
  const idsValidos = new Set(itens.map((item) => item.id));
  for (const despesa of despesas) {
    if (despesa.status === "CANCELADA") continue;
    const valor = emCentavos(despesa.valor);
    if (!despesa.orcamentoId || !idsValidos.has(despesa.orcamentoId)) {
      if (despesa.status === "PAGA") pagoSemVinculo += valor;
      else pendenteSemVinculo += valor;
      continue;
    }
    const totais = porItem.get(despesa.orcamentoId) ?? { pago: 0, comprometido: 0, solicitado: 0 };
    if (despesa.status === "PAGA") totais.pago += valor;
    else if (despesa.status === "APROVADA") totais.comprometido += valor;
    else totais.solicitado += valor;
    porItem.set(despesa.orcamentoId, totais);
  }

  const linhas = itens.map((item) => {
    const valores = porItem.get(item.id) ?? { pago: 0, comprometido: 0, solicitado: 0 };
    const aprovado = emCentavos(item.valorAprovado);
    return { ...item, ...valores, aprovado, disponivel: aprovado - valores.pago - valores.comprometido };
  });
  return {
    linhas, pagoSemVinculo, pendenteSemVinculo,
    aprovado: linhas.reduce((total, item) => total + item.aprovado, 0),
    comprometido: linhas.reduce((total, item) => total + item.comprometido, 0),
    pago: linhas.reduce((total, item) => total + item.pago, 0),
    saldoOrcamentario: linhas.reduce((total, item) => total + item.disponivel, 0),
  };
}
