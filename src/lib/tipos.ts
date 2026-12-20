export type Modalidade = 'personal' | 'manopla'
export type LocalTipo = 'academia' | 'domicilio'
export type StatusAula = 'marcada' | 'confirmada' | 'dada' | 'falta' | 'cancelada'
export type TipoAula = 'plano' | 'avulsa' | 'reposicao'

export interface Base {
  id: string
  user_id?: string
  criado_em?: string
}

export interface Aluno extends Base {
  nome: string
  whatsapp: string | null
  local_tipo: LocalTipo
  endereco: string | null
  observacoes: string | null
  ativo: boolean
}

export interface Plano extends Base {
  aluno_id: string
  modalidade: Modalidade
  aulas_semana: number
  valor_mensal: number
  dia_vencimento: number
  inicio: string
  fim: string | null
}

export interface HorarioFixo extends Base {
  aluno_id: string
  dia_semana: number
  hora: string
  modalidade: Modalidade
  duracao_min: number
  inicio: string
  fim: string | null
}

export interface Aula extends Base {
  aluno_id: string
  data: string
  hora: string
  duracao_min: number
  modalidade: Modalidade
  local_tipo: LocalTipo
  status: StatusAula
  tipo: TipoAula
  horario_fixo_id: string | null
  data_original: string | null
  aviso_previo: boolean
  reposicao_de: string | null
  valor: number | null
  obs: string | null
}

export interface Cobranca extends Base {
  aluno_id: string
  plano_id: string | null
  aula_id: string | null
  competencia: string
  descricao: string | null
  valor: number
  vencimento: string
  pago_em: string | null
  forma: string | null
}

export interface Lancamento extends Base {
  data: string
  tipo: 'entrada' | 'saida'
  categoria: string
  valor: number
  descricao: string | null
  cobranca_id: string | null
  equipamento_id: string | null
}

export interface Equipamento extends Base {
  nome: string
  valor: number
  data_compra: string
  vida_util_meses: number
}

export interface Confirmacao extends Base {
  aluno_id: string
  semana: string
  enviada_em: string
}

export interface Config {
  precos: {
    plano: Record<Modalidade, Record<string, number>>
    avulsa: Record<Modalidade, number>
  }
  duracao: Record<Modalidade, number>
  intervalo_domicilio_min: number
  limite_seguidas: number
  dias_reposicao: number
  dia_vencimento: number
  mensagem_semana: string
  chave_pix: string
  ultimo_backup: string | null
}

export interface ConfigRow {
  user_id?: string
  dados: Partial<Config>
}

export const CONFIG_PADRAO: Config = {
  precos: {
    plano: {
      manopla: { '1': 290, '2': 540 },
      personal: { '1': 500, '2': 980 },
    },
    avulsa: { manopla: 80, personal: 150 },
  },
  duracao: { personal: 60, manopla: 30 },
  intervalo_domicilio_min: 30,
  limite_seguidas: 4,
  dias_reposicao: 14,
  dia_vencimento: 10,
  mensagem_semana:
    'Fala, {nome}! Bora confirmar teus treinos dessa semana:\n{aulas}\n\nTá tudo certo ou precisa trocar algum horário?',
  chave_pix: '',
  ultimo_backup: null,
}

export interface Tabelas {
  alunos: Aluno[]
  planos: Plano[]
  horarios_fixos: HorarioFixo[]
  aulas: Aula[]
  cobrancas: Cobranca[]
  lancamentos: Lancamento[]
  equipamentos: Equipamento[]
  confirmacoes: Confirmacao[]
}

export type NomeTabela = keyof Tabelas

export const NOMES_TABELAS: NomeTabela[] = [
  'alunos',
  'planos',
  'horarios_fixos',
  'aulas',
  'cobrancas',
  'lancamentos',
  'equipamentos',
  'confirmacoes',
]

export const NOME_MODALIDADE: Record<Modalidade, string> = {
  personal: 'Personal',
  manopla: 'Manopla',
}

export const NOME_STATUS: Record<StatusAula, string> = {
  marcada: 'Marcada',
  confirmada: 'Confirmada',
  dada: 'Dada',
  falta: 'Faltou',
  cancelada: 'Cancelada',
}

export const CATEGORIAS_SAIDA: Record<string, string> = {
  compra_equipamento: 'Compra de equipamento',
  transporte: 'Transporte',
  outros: 'Outros gastos',
}

export const CATEGORIAS_ENTRADA: Record<string, string> = {
  mensalidade: 'Mensalidade',
  avulsa: 'Aula avulsa',
  outros_entrada: 'Outras entradas',
}
