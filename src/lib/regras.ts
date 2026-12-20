// Regras do negócio (sem tela, sem banco): fáceis de testar.
import type { Aluno, Aula, Cobranca, Config, Equipamento, HorarioFixo, Lancamento, Modalidade, Plano, StatusAula } from './tipos'
import { CONFIG_PADRAO } from './tipos'
import { diaDaSemana, fimMes, inicioMes, mesDe, minutos, nomeDia, dataCurta, somarDias, somarMeses, horaDe } from './datas'

export type NovaAula = Omit<Aula, 'id'>
export type NovaCobranca = Omit<Cobranca, 'id'>

export function mesclarConfig(parcial: Partial<Config> | null | undefined): Config {
  const p = parcial ?? {}
  return {
    ...CONFIG_PADRAO,
    ...p,
    precos: {
      plano: {
        manopla: { ...CONFIG_PADRAO.precos.plano.manopla, ...(p.precos?.plano?.manopla ?? {}) },
        personal: { ...CONFIG_PADRAO.precos.plano.personal, ...(p.precos?.plano?.personal ?? {}) },
      },
      avulsa: { ...CONFIG_PADRAO.precos.avulsa, ...(p.precos?.avulsa ?? {}) },
    },
    duracao: { ...CONFIG_PADRAO.duracao, ...(p.duracao ?? {}) },
  }
}

export function precoPlano(cfg: Config, modalidade: Modalidade, vezes: number): number | null {
  const v = cfg.precos.plano[modalidade]?.[String(vezes)]
  return typeof v === 'number' ? v : null
}

export function horarioAtivoEm(h: HorarioFixo, data: string): boolean {
  return h.inicio <= data && (h.fim === null || data <= h.fim)
}

export function planoAtivoEm(p: Plano, data: string): boolean {
  return p.inicio <= data && (p.fim === null || data <= p.fim)
}

export function planoAtivoNoMes(p: Plano, competencia: string): boolean {
  return p.inicio <= fimMes(competencia) && (p.fim === null || p.fim >= inicioMes(competencia))
}

export function planoAtual(planos: Plano[], alunoId: string, data: string): Plano | null {
  return (
    planos
      .filter((p) => p.aluno_id === alunoId && planoAtivoEm(p, data))
      .sort((a, b) => b.inicio.localeCompare(a.inicio))[0] ?? null
  )
}

/** Aulas dos horários fixos que ainda não existem, até a data `ate`. */
export function aulasParaGerar(
  horarios: HorarioFixo[],
  aulas: Aula[],
  alunos: Aluno[],
  ate: string,
): NovaAula[] {
  const existentes = new Set(
    aulas.filter((a) => a.horario_fixo_id).map((a) => `${a.horario_fixo_id}|${a.data_original}`),
  )
  const alunoPorId = new Map(alunos.map((a) => [a.id, a]))
  const novas: NovaAula[] = []
  for (const h of horarios) {
    const aluno = alunoPorId.get(h.aluno_id)
    if (!aluno || !aluno.ativo) continue
    const limite = h.fim && h.fim < ate ? h.fim : ate
    // primeiro dia da semana certo a partir do início
    let d = h.inicio
    const delta = (h.dia_semana - diaDaSemana(d) + 7) % 7
    d = somarDias(d, delta)
    for (; d <= limite; d = somarDias(d, 7)) {
      if (existentes.has(`${h.id}|${d}`)) continue
      novas.push({
        aluno_id: h.aluno_id,
        data: d,
        hora: h.hora,
        duracao_min: h.duracao_min,
        modalidade: h.modalidade,
        local_tipo: aluno.local_tipo,
        status: 'marcada',
        tipo: 'plano',
        horario_fixo_id: h.id,
        data_original: d,
        aviso_previo: false,
        reposicao_de: null,
        valor: null,
        obs: null,
      })
    }
  }
  return novas
}

/** Aula que já passou e não foi marcada como falta/cancelada conta como dada. */
export function statusEfetivo(a: Aula, hojeStr: string): StatusAula {
  if ((a.status === 'marcada' || a.status === 'confirmada') && a.data < hojeStr) return 'dada'
  return a.status
}

export const aulaAtiva = (a: Aula) => a.status !== 'cancelada' && a.status !== 'falta'

export interface Aviso {
  tipo: 'conflito' | 'cansaco'
  texto: string
  aulaIds: string[]
}

/** Conflitos de horário e blocos com aulas seguidas demais, num dia. */
export function avisosDoDia(aulasDoDia: Aula[], cfg: Config, nomeAluno: (id: string) => string): Aviso[] {
  const ativas = aulasDoDia.filter(aulaAtiva).sort((a, b) => minutos(a.hora) - minutos(b.hora))
  const avisos: Aviso[] = []
  let bloco: Aula[] = ativas.length ? [ativas[0]] : []
  const fecharBloco = () => {
    if (bloco.length > cfg.limite_seguidas) {
      avisos.push({
        tipo: 'cansaco',
        texto: `${bloco.length} aulas seguidas (${bloco[0].hora}–${horaDe(minutos(bloco[bloco.length - 1].hora) + bloco[bloco.length - 1].duracao_min)}). Teu limite é ${cfg.limite_seguidas}.`,
        aulaIds: bloco.map((a) => a.id),
      })
    }
  }
  for (let i = 1; i < ativas.length; i++) {
    const a = ativas[i - 1]
    const b = ativas[i]
    const fimA = minutos(a.hora) + a.duracao_min
    const inicioB = minutos(b.hora)
    const precisa = a.local_tipo === 'domicilio' || b.local_tipo === 'domicilio' ? cfg.intervalo_domicilio_min : 0
    if (inicioB < fimA) {
      avisos.push({
        tipo: 'conflito',
        texto: `${nomeAluno(a.aluno_id)} (${a.hora}) e ${nomeAluno(b.aluno_id)} (${b.hora}) estão no mesmo horário.`,
        aulaIds: [a.id, b.id],
      })
    } else if (inicioB < fimA + precisa) {
      avisos.push({
        tipo: 'conflito',
        texto: `Entre ${nomeAluno(a.aluno_id)} e ${nomeAluno(b.aluno_id)} tem ${inicioB - fimA} min. Aula em domicílio precisa de ${precisa} min de deslocamento.`,
        aulaIds: [a.id, b.id],
      })
    }
    // mesmo bloco se o intervalo for de até 30 min
    if (inicioB - fimA <= 30) bloco.push(b)
    else {
      fecharBloco()
      bloco = [b]
    }
  }
  fecharBloco()
  return avisos
}

export interface Credito {
  aula: Aula
  prazo: string
}

/** Aulas canceladas com aviso prévio que ainda podem ser repostas. */
export function creditosReposicao(aulas: Aula[], cfg: Config, hojeStr: string): Credito[] {
  const repostas = new Set(
    aulas.filter((a) => a.reposicao_de && a.status !== 'cancelada').map((a) => a.reposicao_de as string),
  )
  return aulas
    .filter((a) => a.status === 'cancelada' && a.aviso_previo && a.tipo !== 'avulsa' && !repostas.has(a.id))
    .map((a) => ({ aula: a, prazo: somarDias(a.data_original ?? a.data, cfg.dias_reposicao) }))
    .filter((c) => c.prazo >= hojeStr)
    .sort((x, y) => x.prazo.localeCompare(y.prazo))
}

/** Mensalidades que ainda não foram criadas, do início de cada plano até `ateCompetencia`. */
export function cobrancasParaGerar(planos: Plano[], cobrancas: Cobranca[], alunos: Aluno[], ateCompetencia: string): NovaCobranca[] {
  // uma mensalidade por aluno por mês (se trocou de plano no meio do mês, vale a que já existia)
  const existentes = new Set(cobrancas.filter((c) => c.plano_id).map((c) => `${c.aluno_id}|${c.competencia}`))
  const alunoPorId = new Map(alunos.map((a) => [a.id, a]))
  const novas: NovaCobranca[] = []
  for (const p of planos) {
    if (!alunoPorId.has(p.aluno_id)) continue
    // aluno antigo cadastrado hoje com início no passado: só cobra a partir do mês do cadastro
    const diaCadastro = p.criado_em ? p.criado_em.slice(0, 10) : p.inicio
    const comecaCobrar = diaCadastro > p.inicio ? diaCadastro : p.inicio
    for (let comp = mesDe(comecaCobrar); comp <= ateCompetencia; comp = somarMeses(comp, 1)) {
      if (!planoAtivoNoMes(p, comp)) continue
      if (existentes.has(`${p.aluno_id}|${comp}`)) continue
      existentes.add(`${p.aluno_id}|${comp}`)
      const dia = String(Math.min(p.dia_vencimento, 28)).padStart(2, '0')
      novas.push({
        aluno_id: p.aluno_id,
        plano_id: p.id,
        aula_id: null,
        competencia: comp,
        descricao: null,
        valor: p.valor_mensal,
        // 1º mês de quem começa depois do dia do vencimento: vence no dia que começou
        vencimento: `${comp}-${dia}` < comecaCobrar ? comecaCobrar : `${comp}-${dia}`,
        pago_em: null,
        forma: null,
      })
    }
  }
  return novas
}

export type SituacaoCobranca = 'paga' | 'atrasada' | 'a_vencer'
export function situacao(c: Cobranca, hojeStr: string): SituacaoCobranca {
  if (c.pago_em) return 'paga'
  return c.vencimento < hojeStr ? 'atrasada' : 'a_vencer'
}

// ---------------------------------------------------------------------------
// Números
// ---------------------------------------------------------------------------

export function depreciacaoNoMes(equipamentos: Equipamento[], competencia: string): number {
  let total = 0
  for (const e of equipamentos) {
    const inicio = mesDe(e.data_compra)
    const fim = somarMeses(inicio, e.vida_util_meses - 1)
    if (competencia >= inicio && competencia <= fim) total += e.valor / e.vida_util_meses
  }
  return total
}

export function competenciasEntre(ini: string, fim: string): string[] {
  const out: string[] = []
  for (let c = mesDe(ini); c <= mesDe(fim); c = somarMeses(c, 1)) out.push(c)
  return out
}

export interface LinhaAluno {
  aluno_id: string
  nome: string
  dadas: number
  faltas: number
  canceladas: number
  reposicoes: number
  horas: number
  pago: number
}

export interface Numeros {
  aulasDadas: number
  horasDadas: number
  faltas: number
  canceladasComAviso: number
  canceladasSemAviso: number
  reposicoes: number
  avulsas: number
  porAluno: LinhaAluno[]
  porModalidade: Record<Modalidade, number>
  porDiaSemana: { dia: string; aulas: number }[]
  recebido: number
  previsto: number
  emAtraso: number
  gastos: Record<string, number>
  gastosTotal: number
  depreciacao: number
  caixa: number
  resultado: number
  porHora: number
  alunosAtivos: number
  novos: number
  saidas: number
}

export function calcularNumeros(
  ini: string,
  fim: string,
  dados: { alunos: Aluno[]; planos: Plano[]; aulas: Aula[]; cobrancas: Cobranca[]; lancamentos: Lancamento[]; equipamentos: Equipamento[] },
  hojeStr: string,
): Numeros {
  const noPeriodo = (d: string) => d >= ini && d <= fim
  const aulas = dados.aulas.filter((a) => noPeriodo(a.data))
  const nome = new Map(dados.alunos.map((a) => [a.id, a.nome]))
  const linhas = new Map<string, LinhaAluno>()
  const linha = (id: string) => {
    let l = linhas.get(id)
    if (!l) {
      l = { aluno_id: id, nome: nome.get(id) ?? '—', dadas: 0, faltas: 0, canceladas: 0, reposicoes: 0, horas: 0, pago: 0 }
      linhas.set(id, l)
    }
    return l
  }
  const porModalidade: Record<Modalidade, number> = { personal: 0, manopla: 0 }
  const porDow = [0, 0, 0, 0, 0, 0, 0]
  let aulasDadas = 0, horas = 0, faltas = 0, cAviso = 0, cSem = 0, repos = 0, avulsas = 0
  for (const a of aulas) {
    const s = statusEfetivo(a, hojeStr)
    const l = linha(a.aluno_id)
    if (s === 'dada') {
      aulasDadas++
      horas += a.duracao_min / 60
      l.dadas++
      l.horas += a.duracao_min / 60
      porModalidade[a.modalidade]++
      porDow[diaDaSemana(a.data)]++
      if (a.tipo === 'reposicao') { repos++; l.reposicoes++ }
      if (a.tipo === 'avulsa') avulsas++
    } else if (s === 'falta') {
      faltas++
      l.faltas++
    } else if (s === 'cancelada') {
      if (a.aviso_previo) cAviso++
      else cSem++
      l.canceladas++
    }
  }
  const cobrancaPorId = new Map(dados.cobrancas.map((c) => [c.id, c]))
  const lanc = dados.lancamentos.filter((l) => noPeriodo(l.data))
  let recebido = 0
  const gastos: Record<string, number> = {}
  for (const l of lanc) {
    if (l.tipo === 'entrada') {
      recebido += l.valor
      const c = l.cobranca_id ? cobrancaPorId.get(l.cobranca_id) : null
      if (c) linha(c.aluno_id).pago += l.valor
    } else gastos[l.categoria] = (gastos[l.categoria] ?? 0) + l.valor
  }
  const gastosTotal = Object.values(gastos).reduce((s, v) => s + v, 0)
  const depreciacao = competenciasEntre(ini, fim).reduce((s, c) => s + depreciacaoNoMes(dados.equipamentos, c), 0)
  const previsto = dados.cobrancas.filter((c) => noPeriodo(c.vencimento)).reduce((s, c) => s + c.valor, 0)
  const emAtraso = dados.cobrancas.filter((c) => situacao(c, hojeStr) === 'atrasada').reduce((s, c) => s + c.valor, 0)
  const gastosOperacionais = gastosTotal - (gastos['compra_equipamento'] ?? 0)

  // alunos: ativo = tem plano em algum dia do período
  const ativos = new Set(dados.planos.filter((p) => p.inicio <= fim && (p.fim === null || p.fim >= ini)).map((p) => p.aluno_id))
  const primeiro = new Map<string, string>()
  const ultimoFim = new Map<string, string | null>()
  for (const p of dados.planos) {
    const pi = primeiro.get(p.aluno_id)
    if (!pi || p.inicio < pi) primeiro.set(p.aluno_id, p.inicio)
    const uf = ultimoFim.get(p.aluno_id)
    if (p.fim === null || uf === null) ultimoFim.set(p.aluno_id, null)
    else if (uf === undefined || p.fim > uf) ultimoFim.set(p.aluno_id, p.fim)
  }
  let novos = 0, saidas = 0
  for (const d of primeiro.values()) if (noPeriodo(d)) novos++
  for (const d of ultimoFim.values()) if (d && noPeriodo(d)) saidas++

  return {
    aulasDadas,
    horasDadas: horas,
    faltas,
    canceladasComAviso: cAviso,
    canceladasSemAviso: cSem,
    reposicoes: repos,
    avulsas,
    porAluno: [...linhas.values()].sort((a, b) => b.dadas - a.dadas || a.nome.localeCompare(b.nome)),
    porModalidade,
    porDiaSemana: [1, 2, 3, 4, 5, 6, 0].map((d) => ({ dia: nomeDia(d).slice(0, 3), aulas: porDow[d] })),
    recebido,
    previsto,
    emAtraso,
    gastos,
    gastosTotal,
    depreciacao,
    caixa: recebido - gastosTotal,
    resultado: recebido - gastosOperacionais - depreciacao,
    porHora: horas > 0 ? recebido / horas : 0,
    alunosAtivos: ativos.size,
    novos,
    saidas,
  }
}

export interface PontoMes {
  mes: string
  alunos: number
  recebido: number
  gastos: number
  aulas: number
}

export function serieMensal(
  ateCompetencia: string,
  meses: number,
  dados: { planos: Plano[]; aulas: Aula[]; lancamentos: Lancamento[] },
  hojeStr: string,
): PontoMes[] {
  const out: PontoMes[] = []
  for (let i = meses - 1; i >= 0; i--) {
    const c = somarMeses(ateCompetencia, -i)
    const alunos = new Set(dados.planos.filter((p) => planoAtivoNoMes(p, c)).map((p) => p.aluno_id)).size
    let recebido = 0, gastos = 0
    for (const l of dados.lancamentos) {
      if (mesDe(l.data) !== c) continue
      if (l.tipo === 'entrada') recebido += l.valor
      else gastos += l.valor
    }
    const aulas = dados.aulas.filter((a) => mesDe(a.data) === c && statusEfetivo(a, hojeStr) === 'dada').length
    out.push({ mes: c, alunos, recebido, gastos, aulas })
  }
  return out
}

// ---------------------------------------------------------------------------
// WhatsApp
// ---------------------------------------------------------------------------

export function telefoneWhats(numero: string | null): string | null {
  if (!numero) return null
  let d = numero.replace(/\D/g, '')
  if (d.startsWith('0')) d = d.replace(/^0+/, '')
  if (d.length === 10 || d.length === 11) d = '55' + d
  return d.length >= 12 ? d : null
}

export function linhaAula(a: Aula): string {
  const mod = a.modalidade === 'personal' ? 'Personal' : 'Manopla'
  return `• ${nomeDia(diaDaSemana(a.data))} ${dataCurta(a.data)} às ${a.hora} (${mod})`
}

export function mensagemSemana(template: string, aluno: Aluno, aulas: Aula[]): string {
  const primeiro = aluno.nome.trim().split(/\s+/)[0]
  const lista = aulas.length ? aulas.map(linhaAula).join('\n') : '• (nenhuma aula marcada)'
  return template.replaceAll('{nome}', primeiro).replaceAll('{aulas}', lista)
}

export function linkWhats(numero: string | null, texto: string): string | null {
  const tel = telefoneWhats(numero)
  if (!tel) return null
  return `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`
}
