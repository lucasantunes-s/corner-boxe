import { describe, expect, it } from 'vitest'
import type { Aluno, Aula, Cobranca, HorarioFixo, Plano } from './tipos'
import { CONFIG_PADRAO } from './tipos'
import {
  aulasParaGerar, avisosDoDia, calcularNumeros, cobrancasParaGerar, creditosReposicao,
  depreciacaoNoMes, linkWhats, mensagemSemana, precoPlano, statusEfetivo, telefoneWhats,
} from './regras'
import { inicioSemana } from './datas'

const aluno = (id: string, extra: Partial<Aluno> = {}): Aluno => ({
  id, nome: `Aluno ${id}`, whatsapp: '(49) 99999-1234', local_tipo: 'academia', endereco: null, observacoes: null, ativo: true, ...extra,
})
const aula = (id: string, extra: Partial<Aula> = {}): Aula => ({
  id, aluno_id: 'a1', data: '2026-12-22', hora: '17:00', duracao_min: 60, modalidade: 'personal', local_tipo: 'academia',
  status: 'marcada', tipo: 'plano', horario_fixo_id: null, data_original: null, aviso_previo: false, reposicao_de: null,
  valor: null, obs: null, ...extra,
})

describe('datas', () => {
  it('semana começa na segunda', () => {
    expect(inicioSemana('2026-12-19')).toBe('2026-12-14') // sábado
    expect(inicioSemana('2026-12-20')).toBe('2026-12-14') // domingo
    expect(inicioSemana('2026-12-21')).toBe('2026-12-21') // segunda
  })
})

describe('preços', () => {
  it('usa a tabela do professor', () => {
    expect(precoPlano(CONFIG_PADRAO, 'manopla', 1)).toBe(290)
    expect(precoPlano(CONFIG_PADRAO, 'manopla', 2)).toBe(540)
    expect(precoPlano(CONFIG_PADRAO, 'personal', 1)).toBe(500)
    expect(precoPlano(CONFIG_PADRAO, 'personal', 2)).toBe(980)
    expect(precoPlano(CONFIG_PADRAO, 'personal', 3)).toBeNull()
  })
})

describe('gerar aulas dos horários fixos', () => {
  const h: HorarioFixo = { id: 'h1', aluno_id: 'a1', dia_semana: 2, hora: '17:00', modalidade: 'personal', duracao_min: 60, inicio: '2026-12-01', fim: null }
  it('gera toda terça até a data limite', () => {
    const novas = aulasParaGerar([h], [], [aluno('a1')], '2026-12-31')
    expect(novas.map((a) => a.data)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29'])
  })
  it('não repete aula que já existe (mesmo se foi trocada de dia)', () => {
    const existente = aula('x', { horario_fixo_id: 'h1', data_original: '2026-12-08', data: '2026-12-10' })
    const novas = aulasParaGerar([h], [existente], [aluno('a1')], '2026-12-15')
    expect(novas.map((a) => a.data)).toEqual(['2026-12-01', '2026-12-15'])
  })
  it('respeita o fim do horário e aluno inativo', () => {
    expect(aulasParaGerar([{ ...h, fim: '2026-12-10' }], [], [aluno('a1')], '2026-12-31')).toHaveLength(2)
    expect(aulasParaGerar([h], [], [aluno('a1', { ativo: false })], '2026-12-31')).toHaveLength(0)
  })
  it('aula de aluno em domicílio nasce como domicílio', () => {
    expect(aulasParaGerar([h], [], [aluno('a1', { local_tipo: 'domicilio' })], '2026-12-01')[0].local_tipo).toBe('domicilio')
  })
})

describe('status', () => {
  it('aula marcada que já passou conta como dada', () => {
    expect(statusEfetivo(aula('1', { data: '2026-12-01' }), '2026-12-19')).toBe('dada')
    expect(statusEfetivo(aula('1', { data: '2026-12-25' }), '2026-12-19')).toBe('marcada')
    expect(statusEfetivo(aula('1', { data: '2026-12-01', status: 'falta' }), '2026-12-19')).toBe('falta')
  })
})

describe('avisos do dia', () => {
  const nome = (id: string) => id
  it('acusa aulas no mesmo horário', () => {
    const av = avisosDoDia([aula('1'), aula('2', { aluno_id: 'a2', hora: '17:30' })], CONFIG_PADRAO, nome)
    expect(av.some((a) => a.tipo === 'conflito')).toBe(true)
  })
  it('academia pode emendar uma aula na outra', () => {
    expect(avisosDoDia([aula('1'), aula('2', { hora: '18:00' })], CONFIG_PADRAO, nome)).toEqual([])
  })
  it('domicílio precisa de 30 min de deslocamento', () => {
    const av = avisosDoDia([aula('1'), aula('2', { hora: '18:00', local_tipo: 'domicilio' })], CONFIG_PADRAO, nome)
    expect(av[0]?.tipo).toBe('conflito')
    expect(avisosDoDia([aula('1'), aula('2', { hora: '18:30', local_tipo: 'domicilio' })], CONFIG_PADRAO, nome)).toEqual([])
  })
  it('avisa quando passa do limite de aulas seguidas', () => {
    const cinco = ['14:00', '15:00', '16:00', '17:00', '18:00'].map((h, i) => aula(String(i), { hora: h }))
    expect(avisosDoDia(cinco.slice(0, 4), CONFIG_PADRAO, nome)).toEqual([])
    const av = avisosDoDia(cinco, CONFIG_PADRAO, nome)
    expect(av).toHaveLength(1)
    expect(av[0].tipo).toBe('cansaco')
  })
  it('aula cancelada não conta', () => {
    expect(avisosDoDia([aula('1'), aula('2', { status: 'cancelada' })], CONFIG_PADRAO, nome)).toEqual([])
  })
})

describe('reposição', () => {
  it('cancelada com aviso vira crédito por 14 dias', () => {
    const c = aula('c', { status: 'cancelada', aviso_previo: true, data: '2026-12-15', data_original: '2026-12-15' })
    expect(creditosReposicao([c], CONFIG_PADRAO, '2026-12-19')[0].prazo).toBe('2026-12-29')
    expect(creditosReposicao([c], CONFIG_PADRAO, '2026-12-30')).toHaveLength(0)
  })
  it('sem aviso não gera crédito; reposta some da lista', () => {
    const semAviso = aula('s', { status: 'cancelada', aviso_previo: false })
    expect(creditosReposicao([semAviso], CONFIG_PADRAO, '2026-12-19')).toHaveLength(0)
    const c = aula('c', { status: 'cancelada', aviso_previo: true, data: '2026-12-15' })
    const rep = aula('r', { tipo: 'reposicao', reposicao_de: 'c' })
    expect(creditosReposicao([c, rep], CONFIG_PADRAO, '2026-12-19')).toHaveLength(0)
  })
})

describe('cobranças', () => {
  const p: Plano = { id: 'p1', aluno_id: 'a1', modalidade: 'manopla', aulas_semana: 2, valor_mensal: 540, dia_vencimento: 10, inicio: '2026-10-15', fim: null }
  it('cria uma mensalidade por mês, vencendo dia 10', () => {
    const novas = cobrancasParaGerar([p], [], [aluno('a1')], '2026-12')
    expect(novas.map((c) => c.vencimento)).toEqual(['2026-10-15', '2026-11-10', '2026-12-10'])
    expect(novas.every((c) => c.valor === 540)).toBe(true)
  })
  it('não duplica e para quando o plano termina', () => {
    const ja = { id: 'c1', aluno_id: 'a1', plano_id: 'p1', competencia: '2026-10' } as Cobranca
    expect(cobrancasParaGerar([{ ...p, fim: '2026-11-20' }], [ja], [aluno('a1')], '2026-12').map((c) => c.competencia)).toEqual(['2026-11'])
  })
  it('aluno antigo cadastrado agora não gera atrasados dos meses passados', () => {
    const novas = cobrancasParaGerar([{ ...p, inicio: '2026-03-01', criado_em: '2026-12-20T10:00:00Z' }], [], [aluno('a1')], '2026-12')
    expect(novas.map((c) => c.competencia)).toEqual(['2026-12'])
    expect(novas[0].vencimento).toBe('2026-12-20') // cadastrou dia 20, não nasce atrasado
  })
  it('quem começa depois do dia 10 paga o 1º mês no dia que começa', () => {
    const novas = cobrancasParaGerar([p], [], [aluno('a1')], '2026-11')
    expect(novas.map((c) => c.vencimento)).toEqual(['2026-10-15', '2026-11-10'])
  })
  it('trocou de plano no meio do mês: não cobra duas vezes', () => {
    const velho = { ...p, fim: '2026-12-14' }
    const novo: Plano = { ...p, id: 'p2', valor_mensal: 980, modalidade: 'personal', inicio: '2026-12-15' }
    const ja = { id: 'c1', aluno_id: 'a1', plano_id: 'p1', competencia: '2026-12' } as Cobranca
    const novas = cobrancasParaGerar([velho, novo], [ja], [aluno('a1')], '2027-01')
    expect(novas.filter((c) => c.competencia >= '2026-12').map((c) => [c.competencia, c.valor])).toEqual([['2027-01', 980]])
  })
})

describe('números', () => {
  it('depreciação divide o valor pela vida útil', () => {
    const e = [{ id: 'e', nome: 'Luvas', valor: 600, data_compra: '2026-01-05', vida_util_meses: 12 }]
    expect(depreciacaoNoMes(e, '2026-01')).toBe(50)
    expect(depreciacaoNoMes(e, '2026-12')).toBe(50)
    expect(depreciacaoNoMes(e, '2027-01')).toBe(0)
  })
  it('soma aulas por aluno, caixa e resultado', () => {
    const n = calcularNumeros('2026-12-01', '2026-12-31', {
      alunos: [aluno('a1')],
      planos: [{ id: 'p', aluno_id: 'a1', modalidade: 'personal', aulas_semana: 1, valor_mensal: 500, dia_vencimento: 10, inicio: '2026-12-01', fim: null }],
      aulas: [aula('1', { data: '2026-12-01' }), aula('2', { data: '2026-12-08', status: 'falta' }), aula('3', { data: '2026-12-15' })],
      cobrancas: [{ id: 'c', aluno_id: 'a1', plano_id: 'p', aula_id: null, competencia: '2026-12', descricao: null, valor: 500, vencimento: '2026-12-10', pago_em: '2026-12-08', forma: 'pix' }],
      lancamentos: [
        { id: 'l1', data: '2026-12-08', tipo: 'entrada', categoria: 'mensalidade', valor: 500, descricao: null, cobranca_id: 'c', equipamento_id: null },
        { id: 'l2', data: '2026-12-09', tipo: 'saida', categoria: 'transporte', valor: 50, descricao: null, cobranca_id: null, equipamento_id: null },
        { id: 'l3', data: '2026-12-09', tipo: 'saida', categoria: 'compra_equipamento', valor: 1200, descricao: null, cobranca_id: null, equipamento_id: 'e' },
      ],
      equipamentos: [{ id: 'e', nome: 'Saco', valor: 1200, data_compra: '2026-12-09', vida_util_meses: 24 }],
    }, '2026-12-19')
    expect(n.aulasDadas).toBe(2)
    expect(n.faltas).toBe(1)
    expect(n.porAluno[0].pago).toBe(500)
    expect(n.caixa).toBe(500 - 50 - 1200)
    expect(n.resultado).toBe(500 - 50 - 50) // compra não entra, entra a depreciação (1200/24)
    expect(n.porHora).toBe(250)
    expect(n.novos).toBe(1)
  })
})

describe('whatsapp', () => {
  it('arruma o número', () => {
    expect(telefoneWhats('(49) 99999-1234')).toBe('5549999991234')
    expect(telefoneWhats('+55 49 99999-1234')).toBe('5549999991234')
    expect(telefoneWhats('123')).toBeNull()
  })
  it('monta a mensagem com o primeiro nome e as aulas', () => {
    const txt = mensagemSemana(CONFIG_PADRAO.mensagem_semana, aluno('a1', { nome: 'João da Silva' }), [aula('1')])
    expect(txt).toContain('Fala, João!')
    expect(txt).toContain('Terça 22/12 às 17:00 (Personal)')
    expect(linkWhats('49999991234', 'oi')).toBe('https://wa.me/5549999991234?text=oi')
  })
})
