// Datas sempre como texto 'AAAA-MM-DD' (sem fuso horário) e horas como 'HH:MM'.

const pad = (n: number) => String(n).padStart(2, '0')

export function paraTexto(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function deTexto(s: string): Date {
  const [a, m, d] = s.split('-').map(Number)
  return new Date(a, m - 1, d, 12)
}

export function hoje(): string {
  return paraTexto(new Date())
}

export function somarDias(s: string, dias: number): string {
  const d = deTexto(s)
  d.setDate(d.getDate() + dias)
  return paraTexto(d)
}

export function diaDaSemana(s: string): number {
  return deTexto(s).getDay()
}

/** Segunda-feira da semana da data. */
export function inicioSemana(s: string): string {
  const dow = diaDaSemana(s)
  const delta = dow === 0 ? -6 : 1 - dow
  return somarDias(s, delta)
}

export function diasEntre(a: string, b: string): number {
  return Math.round((deTexto(b).getTime() - deTexto(a).getTime()) / 86400000)
}

export function mesDe(s: string): string {
  return s.slice(0, 7)
}

export function inicioMes(competencia: string): string {
  return `${competencia}-01`
}

export function fimMes(competencia: string): string {
  const [a, m] = competencia.split('-').map(Number)
  const ultimo = new Date(a, m, 0).getDate()
  return `${competencia}-${pad(ultimo)}`
}

export function somarMeses(competencia: string, n: number): string {
  const [a, m] = competencia.split('-').map(Number)
  const d = new Date(a, m - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

export function minutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number)
  return h * 60 + m
}

export function horaDe(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`
}

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const MESES_LONGOS = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
]

export const nomeDia = (dow: number) => DIAS[dow]
export const nomeDiaCurto = (dow: number) => DIAS_CURTOS[dow]

export function dataCurta(s: string): string {
  const d = deTexto(s)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`
}

export function dataLonga(s: string): string {
  const d = deTexto(s)
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES_LONGOS[d.getMonth()]}`
}

export function nomeMes(competencia: string, longo = false): string {
  const [a, m] = competencia.split('-').map(Number)
  return longo ? `${MESES_LONGOS[m - 1]} de ${a}` : `${MESES[m - 1]}/${String(a).slice(2)}`
}

export function dinheiro(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Ordena horários de segunda a domingo e depois pela hora. */
export function horarioOrdem(a: { dia_semana: number; hora: string }, b: { dia_semana: number; hora: string }): number {
  const da = (a.dia_semana + 6) % 7
  const db = (b.dia_semana + 6) % 7
  return da - db || a.hora.localeCompare(b.hora)
}
