// Onde os dados ficam: Supabase (de verdade) ou o próprio navegador (modo demonstração).
// As duas versões têm exatamente as mesmas 6 operações, e toda a regra mora em regras.ts.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Config, NomeTabela, Tabelas } from './tipos'
import { NOMES_TABELAS } from './tipos'

export interface Banco {
  modo: 'supabase' | 'demo'
  carregarTudo(): Promise<{ tabelas: Tabelas; config: Partial<Config> }>
  inserir<T extends NomeTabela>(t: T, linhas: Omit<Tabelas[T][number], 'id'>[]): Promise<Tabelas[T]>
  atualizar<T extends NomeTabela>(t: T, id: string, mudanca: Partial<Tabelas[T][number]>): Promise<Tabelas[T][number]>
  remover(t: NomeTabela, ids: string[]): Promise<void>
  salvarConfig(c: Partial<Config>): Promise<void>
  substituirTudo(tabelas: Tabelas, config: Partial<Config>): Promise<void>
}

const vazio = (): Tabelas => ({
  alunos: [], planos: [], horarios_fixos: [], aulas: [], cobrancas: [], lancamentos: [], equipamentos: [], confirmacoes: [],
})

// ordem para apagar (filhos antes dos pais) e para inserir (pais antes dos filhos)
const ORDEM_INSERIR: NomeTabela[] = ['alunos', 'planos', 'horarios_fixos', 'aulas', 'cobrancas', 'equipamentos', 'lancamentos', 'confirmacoes']

// ---------------------------------------------------------------------------
// Supabase
// ---------------------------------------------------------------------------
export const URL_SUPABASE = import.meta.env.VITE_SUPABASE_URL as string | undefined
export const CHAVE_SUPABASE = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

let cliente: SupabaseClient | null = null
export function supabase(): SupabaseClient {
  if (!cliente) cliente = createClient(URL_SUPABASE!, CHAVE_SUPABASE!)
  return cliente
}

const erro = (e: { message: string } | null) => {
  if (e) throw new Error(e.message)
}

const numeros: Partial<Record<NomeTabela, string[]>> = {
  planos: ['valor_mensal'],
  aulas: ['valor'],
  cobrancas: ['valor'],
  lancamentos: ['valor'],
  equipamentos: ['valor'],
}
// o Postgres devolve "numeric" como texto: converte para número
function normalizar<T>(t: NomeTabela, linhas: T[]): T[] {
  const campos = numeros[t]
  if (!campos) return linhas
  return linhas.map((l) => {
    const r = { ...l } as Record<string, unknown>
    for (const c of campos) if (r[c] !== null && r[c] !== undefined) r[c] = Number(r[c])
    return r as T
  })
}

export function bancoSupabase(): Banco {
  const sb = supabase()
  async function lerTabela(t: NomeTabela) {
    const todas: unknown[] = []
    for (let de = 0; ; de += 1000) {
      const { data, error } = await sb.from(t).select('*').order('id').range(de, de + 999)
      erro(error)
      todas.push(...(data ?? []))
      if (!data || data.length < 1000) break
    }
    return normalizar(t, todas)
  }
  return {
    modo: 'supabase',
    async carregarTudo() {
      const tabelas = vazio() as unknown as Record<NomeTabela, unknown[]>
      await Promise.all(NOMES_TABELAS.map(async (t) => { tabelas[t] = await lerTabela(t) }))
      const { data, error } = await sb.from('config').select('dados').maybeSingle()
      erro(error)
      return { tabelas: tabelas as unknown as Tabelas, config: (data?.dados ?? {}) as Partial<Config> }
    },
    async inserir(t, linhas) {
      if (!linhas.length) return [] as never
      const saida: unknown[] = []
      for (let i = 0; i < linhas.length; i += 500) {
        const { data, error } = await sb.from(t).insert(linhas.slice(i, i + 500) as never[]).select()
        erro(error)
        saida.push(...(data ?? []))
      }
      return normalizar(t, saida) as never
    },
    async atualizar(t, id, mudanca) {
      const { data, error } = await sb.from(t).update(mudanca as never).eq('id', id).select().single()
      erro(error)
      return normalizar(t, [data])[0] as never
    },
    async remover(t, ids) {
      if (!ids.length) return
      for (let i = 0; i < ids.length; i += 200) {
        const { error } = await sb.from(t).delete().in('id', ids.slice(i, i + 200))
        erro(error)
      }
    },
    async salvarConfig(c) {
      const { data: u } = await sb.auth.getUser()
      const { error } = await sb.from('config').upsert({ user_id: u.user?.id, dados: c, atualizado_em: new Date().toISOString() })
      erro(error)
    },
    async substituirTudo(tabelas, config) {
      // apaga tudo do professor (alunos leva junto quase tudo em cascata)
      for (const t of [...ORDEM_INSERIR].reverse()) {
        const { error } = await sb.from(t).delete().not('id', 'is', null)
        erro(error)
      }
      for (const t of ORDEM_INSERIR) {
        let origem = [...((tabelas[t] ?? []) as { reposicao_de?: string | null }[])]
        // reposição aponta pra outra aula: grava as aulas originais primeiro
        if (t === 'aulas') origem = origem.sort((a, b) => Number(Boolean(a.reposicao_de)) - Number(Boolean(b.reposicao_de)))
        const linhas = origem.map((l) => {
          const r = { ...l } as Record<string, unknown>
          delete r.user_id
          return r
        })
        for (let i = 0; i < linhas.length; i += 500) {
          const { error } = await sb.from(t).insert(linhas.slice(i, i + 500) as never[])
          erro(error)
        }
      }
      await this.salvarConfig(config)
    },
  }
}

// ---------------------------------------------------------------------------
// Demonstração (dados só neste navegador)
// ---------------------------------------------------------------------------
const CHAVE_DEMO = 'professor-boxe-demo-v1'

export function bancoDemo(): Banco {
  type Estado = { tabelas: Tabelas; config: Partial<Config> }
  const ler = (): Estado => {
    try {
      const s = localStorage.getItem(CHAVE_DEMO)
      if (s) {
        const e = JSON.parse(s) as Estado
        return { tabelas: { ...vazio(), ...e.tabelas }, config: e.config ?? {} }
      }
    } catch { /* ignora */ }
    return { tabelas: vazio(), config: {} }
  }
  const gravar = (e: Estado) => localStorage.setItem(CHAVE_DEMO, JSON.stringify(e))
  const uuid = () => crypto.randomUUID()
  return {
    modo: 'demo',
    async carregarTudo() {
      return ler()
    },
    async inserir(t, linhas) {
      const e = ler()
      const novas = linhas.map((l) => ({ id: uuid(), criado_em: new Date().toISOString(), ...l }))
      ;(e.tabelas[t] as unknown[]).push(...novas)
      gravar(e)
      return novas as never
    },
    async atualizar(t, id, mudanca) {
      const e = ler()
      const lista = e.tabelas[t] as { id: string }[]
      const i = lista.findIndex((l) => l.id === id)
      if (i < 0) throw new Error('Registro não encontrado')
      lista[i] = { ...lista[i], ...mudanca }
      gravar(e)
      return lista[i] as never
    },
    async remover(t, ids) {
      const e = ler()
      const set = new Set(ids)
      ;(e.tabelas as unknown as Record<string, { id: string }[]>)[t] = (e.tabelas[t] as { id: string }[]).filter((l) => !set.has(l.id))
      // imita o "apagar em cascata" do banco de verdade
      if (t === 'alunos') {
        for (const nt of NOMES_TABELAS) {
          const lista = e.tabelas[nt] as { aluno_id?: string }[]
          ;(e.tabelas as unknown as Record<string, unknown[]>)[nt] = lista.filter((l) => !l.aluno_id || !set.has(l.aluno_id))
        }
      }
      if (t === 'cobrancas') e.tabelas.lancamentos = e.tabelas.lancamentos.filter((l) => !l.cobranca_id || !set.has(l.cobranca_id))
      gravar(e)
    },
    async salvarConfig(c) {
      const e = ler()
      e.config = c
      gravar(e)
    },
    async substituirTudo(tabelas, config) {
      gravar({ tabelas: { ...vazio(), ...tabelas }, config })
    },
  }
}

export const temSupabase = () => Boolean(URL_SUPABASE && CHAVE_SUPABASE)
