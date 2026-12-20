// Estado do app + todas as ações (o que cada botão faz).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Banco } from './banco'
import type { Aluno, Aula, Config, Equipamento, HorarioFixo, Lancamento, Modalidade, NomeTabela, Plano, StatusAula, Tabelas } from './tipos'
import { aulasParaGerar, cobrancasParaGerar, mesclarConfig } from './regras'
import { hoje, inicioSemana, mesDe, somarDias } from './datas'

export interface NovoPlano {
  modalidade: Modalidade
  aulas_semana: number
  valor_mensal: number
  dia_vencimento: number
}
export interface NovoHorario {
  dia_semana: number
  hora: string
}

interface Ctx {
  banco: Banco
  carregando: boolean
  erro: string | null
  t: Tabelas
  cfg: Config
  aviso: string | null
  avisar(msg: string): void
  recarregar(): Promise<void>
  nomeAluno(id: string): string
  alunoPorId(id: string): Aluno | undefined
  // alunos
  criarAluno(a: Omit<Aluno, 'id'>, plano: NovoPlano | null, horarios: NovoHorario[], inicio: string): Promise<void>
  editarAluno(id: string, mudanca: Partial<Aluno>): Promise<void>
  trocarPlanoEHorarios(alunoId: string, plano: NovoPlano | null, horarios: NovoHorario[], aPartirDe: string): Promise<void>
  encerrarAluno(alunoId: string, ultimoDia: string): Promise<void>
  reativarAluno(alunoId: string): Promise<void>
  apagarAluno(alunoId: string): Promise<void>
  // aulas
  moverAula(id: string, data: string, hora: string): Promise<void>
  mudarStatus(id: string, status: StatusAula, avisoPrevio?: boolean): Promise<void>
  criarAulaExtra(d: { aluno_id: string; data: string; hora: string; modalidade: Modalidade; tipo: 'avulsa' | 'reposicao'; valor: number | null; reposicao_de: string | null }): Promise<void>
  apagarAula(id: string): Promise<void>
  // confirmação
  marcarMensagemEnviada(alunoId: string, semana: string): Promise<void>
  confirmarSemana(alunoId: string, semana: string): Promise<void>
  // financeiro
  receber(cobrancaId: string, data: string, forma: string, valor: number): Promise<void>
  desfazerRecebimento(cobrancaId: string): Promise<void>
  editarCobranca(cobrancaId: string, mudanca: { valor?: number; vencimento?: string }): Promise<void>
  apagarCobranca(cobrancaId: string): Promise<void>
  criarLancamento(l: Omit<Lancamento, 'id' | 'cobranca_id' | 'equipamento_id'>): Promise<void>
  apagarLancamento(id: string): Promise<void>
  criarEquipamento(e: Omit<Equipamento, 'id'>, registrarCompra: boolean): Promise<void>
  apagarEquipamento(id: string): Promise<void>
  // ajustes
  salvarConfig(c: Config): Promise<void>
  exportar(): string
  importar(json: string): Promise<void>
}

const Contexto = createContext<Ctx | null>(null)
export const useDados = () => {
  const c = useContext(Contexto)
  if (!c) throw new Error('fora do provedor')
  return c
}

const vazio = (): Tabelas => ({
  alunos: [], planos: [], horarios_fixos: [], aulas: [], cobrancas: [], lancamentos: [], equipamentos: [], confirmacoes: [],
})

export function ProvedorDados({ banco, children }: { banco: Banco; children: ReactNode }) {
  const [t, setT] = useState<Tabelas>(vazio)
  const [cfgParcial, setCfgParcial] = useState<Partial<Config>>({})
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const tRef = useRef(t)
  tRef.current = t
  const cfg = useMemo(() => mesclarConfig(cfgParcial), [cfgParcial])
  const cfgRef = useRef(cfg)
  cfgRef.current = cfg

  const avisar = useCallback((msg: string) => {
    setAviso(msg)
    window.setTimeout(() => setAviso((a) => (a === msg ? null : a)), 3500)
  }, [])

  // helpers que mexem no banco e no estado juntos
  const add = useCallback(async <K extends NomeTabela>(tab: K, linhas: Omit<Tabelas[K][number], 'id'>[]) => {
    const novas = await banco.inserir(tab, linhas)
    setT((s) => ({ ...s, [tab]: [...s[tab], ...novas] }))
    tRef.current = { ...tRef.current, [tab]: [...tRef.current[tab], ...novas] }
    return novas
  }, [banco])
  const upd = useCallback(async <K extends NomeTabela>(tab: K, id: string, m: Partial<Tabelas[K][number]>) => {
    const nova = await banco.atualizar(tab, id, m)
    const troca = (lista: Tabelas[K]) => lista.map((l) => (l.id === id ? nova : l)) as Tabelas[K]
    setT((s) => ({ ...s, [tab]: troca(s[tab]) }))
    tRef.current = { ...tRef.current, [tab]: troca(tRef.current[tab]) }
  }, [banco])
  const del = useCallback(async (tab: NomeTabela, ids: string[]) => {
    if (!ids.length) return
    await banco.remover(tab, ids)
    const set = new Set(ids)
    const filtra = (s: Tabelas): Tabelas => {
      const n = { ...s, [tab]: (s[tab] as { id: string }[]).filter((l) => !set.has(l.id)) } as Tabelas
      if (tab === 'cobrancas') n.lancamentos = n.lancamentos.filter((l) => !l.cobranca_id || !set.has(l.cobranca_id))
      return n
    }
    setT(filtra)
    tRef.current = filtra(tRef.current)
  }, [banco])

  /** Cria as aulas fixas até o fim da semana que vem e as mensalidades até o mês atual. */
  const sincronizar = useCallback(async () => {
    const s = tRef.current
    const ate = somarDias(inicioSemana(hoje()), 13)
    const aulas = aulasParaGerar(s.horarios_fixos, s.aulas, s.alunos, ate)
    if (aulas.length) await add('aulas', aulas)
    const cobr = cobrancasParaGerar(s.planos, s.cobrancas, s.alunos, mesDe(hoje()))
    if (cobr.length) await add('cobrancas', cobr)
  }, [add])

  const recarregar = useCallback(async () => {
    setCarregando(true)
    setErro(null)
    try {
      const { tabelas, config } = await banco.carregarTudo()
      tRef.current = tabelas
      setT(tabelas)
      setCfgParcial(config)
      await sincronizar()
    } catch (e) {
      setErro((e as Error).message)
    } finally {
      setCarregando(false)
    }
  }, [banco, sincronizar])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  // ao voltar pro app num outro dia, gera a semana nova
  useEffect(() => {
    let dia = hoje()
    const f = () => {
      if (document.visibilityState === 'visible' && hoje() !== dia) {
        dia = hoje()
        void sincronizar()
      }
    }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [sincronizar])

  const proteger = useCallback(<A extends unknown[]>(fn: (...a: A) => Promise<void>) => async (...a: A) => {
    try {
      await fn(...a)
    } catch (e) {
      avisar('Não deu certo: ' + (e as Error).message)
      throw e
    }
  }, [avisar])

  const acoes = useMemo(() => {
    const s = () => tRef.current

    /** Fecha planos e horários do aluno a partir de uma data e tira as aulas futuras geradas por eles. */
    async function fecharAPartirDe(alunoId: string, aPartirDe: string) {
      const ontem = somarDias(aPartirDe, -1)
      for (const p of s().planos.filter((p) => p.aluno_id === alunoId && (p.fim === null || p.fim >= aPartirDe))) {
        if (p.inicio >= aPartirDe) {
          await del('cobrancas', s().cobrancas.filter((c) => c.plano_id === p.id && !c.pago_em).map((c) => c.id))
          await del('planos', [p.id])
        } else await upd('planos', p.id, { fim: ontem })
      }
      const hs = s().horarios_fixos.filter((h) => h.aluno_id === alunoId && (h.fim === null || h.fim >= aPartirDe))
      const ids = new Set(hs.map((h) => h.id))
      const futuras = s().aulas.filter(
        (a) => a.horario_fixo_id && ids.has(a.horario_fixo_id) && (a.data_original ?? a.data) >= aPartirDe && a.status !== 'dada',
      )
      await del('aulas', futuras.map((a) => a.id))
      for (const h of hs) {
        if (h.inicio >= aPartirDe) await del('horarios_fixos', [h.id])
        else await upd('horarios_fixos', h.id, { fim: ontem })
      }
    }

    async function abrir(alunoId: string, plano: NovoPlano | null, horarios: NovoHorario[], inicio: string) {
      if (plano) await add('planos', [{ aluno_id: alunoId, ...plano, inicio, fim: null }] as Omit<Plano, 'id'>[])
      const mod: Modalidade = plano?.modalidade ?? 'personal'
      if (horarios.length)
        await add('horarios_fixos', horarios.map((h) => ({
          aluno_id: alunoId, dia_semana: h.dia_semana, hora: h.hora, modalidade: mod,
          duracao_min: cfgRef.current.duracao[mod], inicio, fim: null,
        })) as Omit<HorarioFixo, 'id'>[])
      await sincronizar()
    }

    return {
      async criarAluno(a: Omit<Aluno, 'id'>, plano: NovoPlano | null, horarios: NovoHorario[], inicio: string) {
        const [novo] = await add('alunos', [a])
        await abrir(novo.id, plano, horarios, inicio)
      },
      async editarAluno(id: string, m: Partial<Aluno>) {
        await upd('alunos', id, m)
        if (m.local_tipo) {
          // aulas futuras passam a usar o novo local
          for (const a of s().aulas.filter((a) => a.aluno_id === id && a.data >= hoje() && a.local_tipo !== m.local_tipo))
            await upd('aulas', a.id, { local_tipo: m.local_tipo })
        }
      },
      async trocarPlanoEHorarios(alunoId: string, plano: NovoPlano | null, horarios: NovoHorario[], aPartirDe: string) {
        await fecharAPartirDe(alunoId, aPartirDe)
        await abrir(alunoId, plano, horarios, aPartirDe)
      },
      async encerrarAluno(alunoId: string, ultimoDia: string) {
        await fecharAPartirDe(alunoId, somarDias(ultimoDia, 1))
        await upd('alunos', alunoId, { ativo: false })
      },
      async reativarAluno(alunoId: string) {
        await upd('alunos', alunoId, { ativo: true })
      },
      async apagarAluno(alunoId: string) {
        // o banco apaga junto planos, horários, aulas, cobranças (e os recebimentos delas)
        const cobr = new Set(s().cobrancas.filter((c) => c.aluno_id === alunoId).map((c) => c.id))
        await banco.remover('alunos', [alunoId])
        const filtra = (st: Tabelas): Tabelas => ({
          alunos: st.alunos.filter((a) => a.id !== alunoId),
          planos: st.planos.filter((x) => x.aluno_id !== alunoId),
          horarios_fixos: st.horarios_fixos.filter((x) => x.aluno_id !== alunoId),
          aulas: st.aulas.filter((x) => x.aluno_id !== alunoId),
          cobrancas: st.cobrancas.filter((x) => x.aluno_id !== alunoId),
          confirmacoes: st.confirmacoes.filter((x) => x.aluno_id !== alunoId),
          lancamentos: st.lancamentos.filter((l) => !l.cobranca_id || !cobr.has(l.cobranca_id)),
          equipamentos: st.equipamentos,
        })
        tRef.current = filtra(tRef.current)
        setT(filtra)
      },

      async moverAula(id: string, data: string, hora: string) {
        await upd('aulas', id, { data, hora })
      },
      async mudarStatus(id: string, status: StatusAula, avisoPrevio = false) {
        const a = s().aulas.find((x) => x.id === id)
        await upd('aulas', id, { status, aviso_previo: status === 'cancelada' ? avisoPrevio : false })
        // avulsa cancelada: some a cobrança que ainda não foi paga
        if (a?.tipo === 'avulsa' && status === 'cancelada')
          await del('cobrancas', s().cobrancas.filter((c) => c.aula_id === id && !c.pago_em).map((c) => c.id))
      },
      async criarAulaExtra(d: { aluno_id: string; data: string; hora: string; modalidade: Modalidade; tipo: 'avulsa' | 'reposicao'; valor: number | null; reposicao_de: string | null }) {
        const aluno = s().alunos.find((a) => a.id === d.aluno_id)
        const [nova] = await add('aulas', [{
          aluno_id: d.aluno_id, data: d.data, hora: d.hora, duracao_min: cfgRef.current.duracao[d.modalidade],
          modalidade: d.modalidade, local_tipo: aluno?.local_tipo ?? 'academia', status: 'marcada', tipo: d.tipo,
          horario_fixo_id: null, data_original: null, aviso_previo: false, reposicao_de: d.reposicao_de,
          valor: d.tipo === 'avulsa' ? d.valor : null, obs: null,
        }] as Omit<Aula, 'id'>[])
        if (d.tipo === 'avulsa' && d.valor)
          await add('cobrancas', [{
            aluno_id: d.aluno_id, plano_id: null, aula_id: nova.id, competencia: mesDe(d.data),
            descricao: `Aula avulsa ${d.modalidade === 'personal' ? 'Personal' : 'Manopla'}`, valor: d.valor,
            vencimento: d.data, pago_em: null, forma: null,
          }])
      },
      async apagarAula(id: string) {
        await del('cobrancas', s().cobrancas.filter((c) => c.aula_id === id).map((c) => c.id))
        await del('aulas', [id])
      },

      async marcarMensagemEnviada(alunoId: string, semana: string) {
        if (!s().confirmacoes.some((c) => c.aluno_id === alunoId && c.semana === semana))
          await add('confirmacoes', [{ aluno_id: alunoId, semana, enviada_em: new Date().toISOString() }])
      },
      async confirmarSemana(alunoId: string, semana: string) {
        const fim = somarDias(semana, 6)
        for (const a of s().aulas.filter((a) => a.aluno_id === alunoId && a.data >= semana && a.data <= fim && a.status === 'marcada'))
          await upd('aulas', a.id, { status: 'confirmada' })
      },

      async receber(cobrancaId: string, data: string, forma: string, valor: number) {
        const c = s().cobrancas.find((x) => x.id === cobrancaId)
        if (!c) return
        if (valor !== c.valor) await upd('cobrancas', cobrancaId, { valor })
        await upd('cobrancas', cobrancaId, { pago_em: data, forma })
        const nome = s().alunos.find((a) => a.id === c.aluno_id)?.nome ?? ''
        await add('lancamentos', [{
          data, tipo: 'entrada', categoria: c.aula_id ? 'avulsa' : 'mensalidade', valor,
          descricao: `${nome} — ${c.descricao ?? 'Mensalidade ' + c.competencia}`, cobranca_id: cobrancaId, equipamento_id: null,
        }])
      },
      async desfazerRecebimento(cobrancaId: string) {
        await del('lancamentos', s().lancamentos.filter((l) => l.cobranca_id === cobrancaId).map((l) => l.id))
        await upd('cobrancas', cobrancaId, { pago_em: null, forma: null })
      },
      async editarCobranca(cobrancaId: string, m: { valor?: number; vencimento?: string }) {
        await upd('cobrancas', cobrancaId, m)
      },
      async apagarCobranca(cobrancaId: string) {
        await del('cobrancas', [cobrancaId])
      },
      async criarLancamento(l: Omit<Lancamento, 'id' | 'cobranca_id' | 'equipamento_id'>) {
        await add('lancamentos', [{ ...l, cobranca_id: null, equipamento_id: null }])
      },
      async apagarLancamento(id: string) {
        const l = s().lancamentos.find((x) => x.id === id)
        if (l?.cobranca_id) {
          await upd('cobrancas', l.cobranca_id, { pago_em: null, forma: null })
        }
        await del('lancamentos', [id])
      },
      async criarEquipamento(e: Omit<Equipamento, 'id'>, registrarCompra: boolean) {
        const [novo] = await add('equipamentos', [e])
        if (registrarCompra)
          await add('lancamentos', [{
            data: e.data_compra, tipo: 'saida', categoria: 'compra_equipamento', valor: e.valor,
            descricao: e.nome, cobranca_id: null, equipamento_id: novo.id,
          }])
      },
      async apagarEquipamento(id: string) {
        await del('lancamentos', s().lancamentos.filter((l) => l.equipamento_id === id).map((l) => l.id))
        await del('equipamentos', [id])
      },

      async salvarConfig(c: Config) {
        await banco.salvarConfig(c)
        setCfgParcial(c)
      },
      exportar() {
        return JSON.stringify({ app: 'professor-boxe', versao: 1, exportado_em: new Date().toISOString(), config: cfgRef.current, tabelas: s() }, null, 1)
      },
      async importar(json: string) {
        const d = JSON.parse(json)
        if (d?.app !== 'professor-boxe' || !d.tabelas) throw new Error('Esse arquivo não é um backup deste app.')
        await banco.substituirTudo({ ...vazio(), ...d.tabelas }, d.config ?? {})
        await recarregar()
      },
    }
  }, [add, upd, del, banco, sincronizar, recarregar])

  const protegidas = useMemo(() => {
    const out: Record<string, unknown> = {}
    for (const [k, fn] of Object.entries(acoes)) {
      out[k] = k === 'exportar' ? fn : proteger(fn as (...a: unknown[]) => Promise<void>)
    }
    return out as typeof acoes
  }, [acoes, proteger])

  const alunoMap = useMemo(() => new Map(t.alunos.map((a) => [a.id, a])), [t.alunos])

  const valor: Ctx = {
    banco, carregando, erro, t, cfg, aviso, avisar, recarregar,
    nomeAluno: (id) => alunoMap.get(id)?.nome ?? '—',
    alunoPorId: (id) => alunoMap.get(id),
    ...protegidas,
  }
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}
