import { obterTokenAcesso } from "@/lib/auth/client-session";
import type {
  EccCasalFormData,
  EccEncontroFormData,
  EccEquipeFormData,
  EccEquipePresencaFormData,
  EccParticipacaoFormData,
  EccProgramacaoFormData,
  EccTarefaFormData,
  EccVinculoCasalFormData,
  EccNovoVoluntarioFormData,
  EccVisitaFormData,
  EccComunicacaoFormData,
  EccDocumentoFormData,
  EccCredenciamentoFormData,
  EccPresencaDiaFormData,
  EccArrecadacaoFormData,
  EccNecessidadeFormData,
  EccDespesaFormData,
  eccAreaEdicaoSchema,
  eccItemOrcamentoSchema,
  EccRefeicaoFormData,
  EccPosEncontroFormData,
} from "../schemas/ecc.schema";
import type { EccComunicacaoStatus, EccDocumentoStatus, EccPainel, EccProgramacaoStatus, EccTarefaStatus } from "../types/ecc.types";
import type { z } from "zod";

async function requisicao<T>(init?: RequestInit): Promise<T> {
  const token = await obterTokenAcesso();
  if (!token) throw new Error("Sessão expirada.");
  const resposta = await fetch("/api/ecc", {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
  const dados = await resposta.json();
  if (!resposta.ok)
    throw new Error(dados.erro || "Não foi possível concluir a operação do ECC.");
  return dados as T;
}

async function requisicaoDocumento<T>(caminho: string, init?: RequestInit): Promise<T> {
  const token = await obterTokenAcesso();
  if (!token) throw new Error("Sessão expirada.");
  const resposta = await fetch(caminho, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init?.headers },
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || "Não foi possível concluir a operação com o documento.");
  return dados as T;
}

export class EccRepository {
  listar() { return requisicao<EccPainel>(); }
  obterTokenCheckin(encontroId: string) { return requisicaoDocumento<{ token: string }>(`/api/ecc/checkin-link?encontro=${encodeURIComponent(encontroId)}`, { cache: "no-store" }); }
  criarEncontro(dados: EccEncontroFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "encontro", dados }) }); }
  atualizarEncontro(id: string, dados: EccEncontroFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "encontro", id, dados }) }); }
  reabrirEncontro(id: string) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "reabertura", id }) }); }
  criarCasal(dados: EccCasalFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "casal", dados }) }); }
  atualizarCasal(id: string, dados: EccCasalFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "casal", id, dados }) }); }
  vincularCasal(dados: EccVinculoCasalFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "participacao", dados }) }); }
  adicionarEquipe(dados: EccEquipeFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "equipe", dados }) }); }
  atualizarEquipe(id: string, dados: EccEquipeFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "equipe", id, dados }) }); }
  registrarPresencaEquipe(dados: EccEquipePresencaFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "equipe_presenca", dados }) }); }
  criarProgramacao(dados: EccProgramacaoFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "programacao", dados }) }); }
  criarTarefa(dados: EccTarefaFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "tarefa", dados }) }); }
  cadastrarConjugeComoVoluntario(dados: EccNovoVoluntarioFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "voluntario", dados }) }); }
  criarVisita(dados: EccVisitaFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "visita", dados }) }); }
  criarComunicacao(dados: EccComunicacaoFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "comunicacao", dados }) }); }
  criarDocumento(dados: EccDocumentoFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "documento", dados }) }); }
  enviarDocumento(dados: EccDocumentoFormData, arquivo: File) {
    const formulario = new FormData();
    formulario.set("arquivo", arquivo);
    formulario.set("encontroId", dados.encontroId);
    formulario.set("titulo", dados.titulo);
    formulario.set("categoria", dados.categoria);
    formulario.set("observacoes", dados.observacoes);
    formulario.set("status", dados.status);
    return requisicaoDocumento<{ id: string }>("/api/ecc/documentos", { method: "POST", body: formulario });
  }
  abrirDocumento(id: string) { return requisicaoDocumento<{ url: string }>(`/api/ecc/documentos/${id}`); }
  excluirDocumento(id: string) { return requisicaoDocumento<{ id: string }>(`/api/ecc/documentos/${id}`, { method: "DELETE" }); }
  registrarCredenciamento(dados: EccCredenciamentoFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "credenciamento", dados }) }); }
  registrarPresencaDia(dados: EccPresencaDiaFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "presenca_dia", dados }) }); }
  criarArrecadacao(dados: EccArrecadacaoFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "arrecadacao", dados }) }); }
  atualizarArrecadacao(id: string, dados: EccArrecadacaoFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "arrecadacao", id, dados }) }); }
  criarNecessidade(dados: EccNecessidadeFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "necessidade", dados }) }); }
  atualizarNecessidade(id: string, dados: EccNecessidadeFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "necessidade", id, dados }) }); }
  criarDespesa(dados: EccDespesaFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "despesa", dados }) }); }
  salvarAreaEdicao(dados: z.output<typeof eccAreaEdicaoSchema>) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "area_edicao", dados }) }); }
  salvarItemOrcamento(dados: z.output<typeof eccItemOrcamentoSchema>) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "item_orcamento", dados }) }); }
  atualizarDespesa(id: string, dados: EccDespesaFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "despesa", id, dados }) }); }
  criarRefeicao(dados: EccRefeicaoFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "refeicao", dados }) }); }
  atualizarRefeicao(id: string, dados: EccRefeicaoFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "refeicao", id, dados }) }); }
  salvarPosEncontro(dados: EccPosEncontroFormData) { return requisicao<{ id: string }>({ method: "POST", body: JSON.stringify({ tipo: "pos_encontro", dados }) }); }
  encerrarEdicao(encontroId: string) { return requisicao<{ id: string; participantesConcluidos: number }>({ method: "POST", body: JSON.stringify({ tipo: "encerramento", dados: { encontroId } }) }); }
  atualizarVisita(id: string, dados: EccVisitaFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "visita", id, dados }) }); }
  atualizarParticipacao(id: string, dados: EccParticipacaoFormData) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "participacao", id, dados }) }); }
  registrarConvite(id: string) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "convite", id }) }); }
  atualizarTarefa(id: string, status: EccTarefaStatus) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "tarefa", id, dados: { status } }) }); }
  atualizarProgramacao(id: string, status: EccProgramacaoStatus) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "programacao", id, dados: { status } }) }); }
  atualizarComunicacao(id: string, status: EccComunicacaoStatus) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "comunicacao", id, dados: { status } }) }); }
  atualizarDocumento(id: string, status: EccDocumentoStatus) { return requisicao<{ id: string }>({ method: "PATCH", body: JSON.stringify({ tipo: "documento", id, dados: { status } }) }); }
}
