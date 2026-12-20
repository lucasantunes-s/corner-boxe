// Dados de exemplo para o modo demonstração.
import type { Aluno, Cobranca, Equipamento, HorarioFixo, Lancamento, Plano, Tabelas } from './tipos'
import { cobrancasParaGerar } from './regras'
import { hoje, mesDe, somarMeses, inicioMes, somarDias } from './datas'

export function dadosExemplo(): Tabelas {
  const id = () => crypto.randomUUID()
  const hj = hoje()
  const inicio3 = inicioMes(somarMeses(mesDe(hj), -3))
  const inicio1 = inicioMes(somarMeses(mesDe(hj), -1))
  type Def = [string, string, 'academia' | 'domicilio', 'personal' | 'manopla', number, number, [number, string][], string]
  const defs: Def[] = [
    ['Ana Beatriz Costa', '49 99911-0001', 'academia', 'manopla', 2, 540, [[1, '07:00'], [3, '07:00']], inicio3],
    ['Bruno Henrique', '49 99911-0002', 'academia', 'personal', 1, 500, [[2, '17:00']], inicio3],
    ['Carla Mendes', '49 99911-0003', 'domicilio', 'personal', 2, 980, [[1, '19:00'], [4, '20:00']], inicio3],
    ['Diego Rocha', '49 99911-0004', 'academia', 'manopla', 1, 290, [[2, '18:00']], inicio1],
    ['Eduarda Lima', '49 99911-0005', 'academia', 'personal', 2, 980, [[1, '08:00'], [3, '08:00']], inicio3],
    ['Felipe Souza', '49 99911-0006', 'academia', 'manopla', 2, 540, [[2, '19:00'], [4, '19:00']], inicio1],
    ['Gabriela Nunes', '49 99911-0007', 'domicilio', 'manopla', 1, 290, [[5, '07:00']], inicio3],
    ['Heitor Alves', '49 99911-0008', 'academia', 'manopla', 1, 290, [[2, '20:00']], inicio3],
  ]
  const alunos: Aluno[] = []
  const planos: Plano[] = []
  const horarios: HorarioFixo[] = []
  for (const [nome, whats, local, mod, vezes, valor, hs, ini] of defs) {
    const a: Aluno = { id: id(), nome, whatsapp: whats, local_tipo: local, endereco: local === 'domicilio' ? 'Rua das Flores, 100 — Centro' : null, observacoes: null, ativo: true }
    alunos.push(a)
    planos.push({ id: id(), aluno_id: a.id, modalidade: mod, aulas_semana: vezes, valor_mensal: valor, dia_vencimento: 10, inicio: ini, fim: null })
    for (const [dow, hora] of hs)
      horarios.push({ id: id(), aluno_id: a.id, dia_semana: dow, hora, modalidade: mod, duracao_min: mod === 'personal' ? 60 : 30, inicio: ini, fim: null })
  }
  // uma aluna que saiu mês passado
  const saiu: Aluno = { id: id(), nome: 'Igor Martins', whatsapp: '49 99911-0009', local_tipo: 'academia', endereco: null, observacoes: null, ativo: false }
  alunos.push(saiu)
  planos.push({ id: id(), aluno_id: saiu.id, modalidade: 'manopla', aulas_semana: 1, valor_mensal: 290, dia_vencimento: 10, inicio: inicio3, fim: somarDias(inicio1, -1) })
  horarios.push({ id: id(), aluno_id: saiu.id, dia_semana: 4, hora: '20:00', modalidade: 'manopla', duracao_min: 30, inicio: inicio3, fim: somarDias(inicio1, -1) })

  const equipamentos: Equipamento[] = [
    { id: id(), nome: 'Par de manoplas', valor: 380, data_compra: inicio3, vida_util_meses: 12 },
    { id: id(), nome: 'Luvas 12oz (2 pares)', valor: 640, data_compra: inicio3, vida_util_meses: 18 },
  ]
  const lancamentos: Lancamento[] = equipamentos.map((e) => ({
    id: id(), data: e.data_compra, tipo: 'saida', categoria: 'compra_equipamento', valor: e.valor, descricao: e.nome, cobranca_id: null, equipamento_id: e.id,
  }))
  for (let i = 3; i >= 0; i--) {
    const m = somarMeses(mesDe(hj), -i)
    const dia = i === 0 ? hj : `${m}-15`
    lancamentos.push({ id: id(), data: dia, tipo: 'saida', categoria: 'transporte', valor: 180 + i * 15, descricao: 'Gasolina', cobranca_id: null, equipamento_id: null })
  }
  // mensalidades: todas pagas até o mês passado, menos a da Gabriela (pra ter um atrasado)
  const cobrancas: Cobranca[] = cobrancasParaGerar(planos, [], alunos, mesDe(hj)).map((c) => ({ ...c, id: id() }))
  const gabriela = alunos.find((a) => a.nome.startsWith('Gabriela'))!.id
  for (const c of cobrancas) {
    const atrasada = c.aluno_id === gabriela && c.competencia === somarMeses(mesDe(hj), -1)
    if (c.vencimento >= hj || atrasada) continue
    c.pago_em = somarDias(c.vencimento, -2)
    c.forma = 'Pix'
    const nome = alunos.find((a) => a.id === c.aluno_id)!.nome
    lancamentos.push({ id: id(), data: c.pago_em, tipo: 'entrada', categoria: 'mensalidade', valor: c.valor, descricao: `${nome} — Mensalidade ${c.competencia}`, cobranca_id: c.id, equipamento_id: null })
  }
  return { alunos, planos, horarios_fixos: horarios, aulas: [], cobrancas, lancamentos, equipamentos, confirmacoes: [] }
}
