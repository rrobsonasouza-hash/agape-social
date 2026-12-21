import type { Row } from "write-excel-file/universal-single-thread";
import { baixarArquivoEcc } from "./baixar-arquivo.ts";

type Linha = (string | number)[];

export type RelatorioDoacoesEcc = {
  edicao: string;
  unidade: string;
  planejamento: Linha[];
  doacoes: Linha[];
};

const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const moeda = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function tabelas(relatorio: RelatorioDoacoesEcc) {
  return [
    {
      titulo: "Planejamento", unidade: 2, linhas: relatorio.planejamento,
      colunas: ["Categoria", "Item", "Unidade", "Necessário", "Prometido", "Recebido", "Ainda falta"],
      larguras: [24, 38, 20, 16, 16, 16, 16],
    },
    {
      titulo: "Doações", unidade: 3, linhas: relatorio.doacoes,
      colunas: ["Categoria", "Item", "Casal doador", "Unidade", "Prometido", "Recebido", "Situação"],
      larguras: [24, 38, 42, 20, 16, 16, 22],
    },
  ];
}

export async function gerarPlanilhaDoacoesEcc(relatorio: RelatorioDoacoesEcc) {
  const { default: escreverExcel } = await import("write-excel-file/universal-single-thread");
  const abas = tabelas(relatorio).map(({ titulo, unidade, linhas, colunas, larguras }) => {
    const cabecalho: Row = colunas.map((value) => ({ value, fontWeight: "bold", color: "#FFFFFF", backgroundColor: "#174369" }));
    const dados: Row[] = linhas.map((linha) => linha.map((value) => typeof value === "number"
      ? { value, type: Number, format: linha[unidade] === "R$" ? "\"R$\" #,##0.00" : "#,##0.##" }
      : { value, type: String }));
    return {
      sheet: titulo,
      columns: larguras.map((width) => ({ width })),
      data: [[relatorio.edicao], [relatorio.unidade], [], cabecalho, ...dados],
    };
  });
  return escreverExcel(abas).toArrayBuffer();
}

export async function gerarPdfDoacoesEcc(relatorio: RelatorioDoacoesEcc) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const pdf = new jsPDF({ orientation: "landscape", format: "a4" });
  const largura = pdf.internal.pageSize.getWidth();
  const altura = pdf.internal.pageSize.getHeight();
  let inicio = 37;

  for (const { titulo, unidade, linhas, colunas } of tabelas(relatorio)) {
    if (inicio > altura - 35) {
      pdf.addPage();
      inicio = 37;
    }
    const corpo = linhas.map((linha) => linha.map((valor) => typeof valor === "number"
      ? (linha[unidade] === "R$" ? moeda : numero).format(valor)
      : valor));
    autoTable(pdf, {
      startY: inicio,
      margin: { top: 37, right: 12, bottom: 15, left: 12 },
      head: [[{ content: titulo, colSpan: colunas.length }], colunas],
      body: corpo.length ? corpo : [[{ content: "Sem registros", colSpan: colunas.length }]],
      styles: { fontSize: 9, cellPadding: 2.4, overflow: "linebreak" },
      headStyles: { fillColor: [23, 67, 105] },
      rowPageBreak: "avoid",
      didDrawPage: (dados) => { inicio = (dados.cursor?.y ?? altura - 15) + 8; },
    });
  }

  const total = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= total; pagina++) {
    pdf.setPage(pagina);
    pdf.setTextColor(23, 67, 105);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(17);
    pdf.text("Lista de doações do ECC", 12, 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(10);
    const cabecalho: string[] = pdf.splitTextToSize(`${relatorio.unidade} · ${relatorio.edicao}`, largura - 24);
    pdf.text(cabecalho.length > 2 ? [cabecalho[0], `${cabecalho[1]}…`] : cabecalho, 12, 20);
    pdf.text(`${pagina} / ${total}`, largura - 12, altura - 7, { align: "right" });
  }
  return pdf.output("arraybuffer");
}

export async function exportarDoacoesEcc(relatorio: RelatorioDoacoesEcc, formato: "pdf" | "xlsx") {
  const pdf = formato === "pdf";
  const bytes = await (pdf ? gerarPdfDoacoesEcc(relatorio) : gerarPlanilhaDoacoesEcc(relatorio));
  const tipo = pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  baixarArquivoEcc(new Blob([bytes], { type: tipo }), `doacoes-ecc.${formato}`);
}
