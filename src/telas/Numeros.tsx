import { useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useDados } from '../lib/dados'
import { CATEGORIAS_SAIDA } from '../lib/tipos'
import { calcularNumeros, serieMensal } from '../lib/regras'
import { dataCurta, dinheiro, fimMes, hoje, inicioMes, mesDe, nomeMes, somarMeses } from '../lib/datas'
import { Botao, Cabecalho, Campo, Entrada, Escolha, Numero } from '../ui'

type Periodo = 'mes' | 'mes_passado' | 'tres' | 'ano' | 'livre'

function intervalo(p: Periodo, livre: [string, string]): [string, string] {
  const m = mesDe(hoje())
  switch (p) {
    case 'mes': return [inicioMes(m), fimMes(m)]
    case 'mes_passado': { const a = somarMeses(m, -1); return [inicioMes(a), fimMes(a)] }
    case 'tres': return [inicioMes(somarMeses(m, -2)), fimMes(m)]
    case 'ano': return [`${m.slice(0, 4)}-01-01`, `${m.slice(0, 4)}-12-31`]
    case 'livre': return livre
  }
}

const reais = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1).replace('.', ',')} mil` : String(Math.round(v)))

export function Numeros() {
  const d = useDados()
  const hj = hoje()
  const [periodo, setPeriodo] = useState<Periodo>('mes')
  const [livre, setLivre] = useState<[string, string]>([inicioMes(mesDe(hj)), hj])
  const [ini, fim] = intervalo(periodo, livre)
  const n = useMemo(() => calcularNumeros(ini, fim, d.t, hj), [ini, fim, d.t, hj])
  const serie = useMemo(
    () => serieMensal(mesDe(fim < hj ? fim : hj), 12, d.t, hj).map((p) => ({ ...p, nome: nomeMes(p.mes) })),
    [fim, hj, d.t],
  )

  const baixarCsv = () => {
    const linhas = [
      ['Aluno', 'Aulas dadas', 'Horas', 'Faltas', 'Canceladas', 'Reposições', 'Pagou no período (R$)'],
      ...n.porAluno.map((l) => [l.nome, l.dadas, l.horas.toFixed(1).replace('.', ','), l.faltas, l.canceladas, l.reposicoes, l.pago.toFixed(2).replace('.', ',')]),
    ]
    const csv = '\ufeff' + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `aulas-por-aluno_${ini}_a_${fim}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div>
      <Cabecalho titulo="Números" sub={`${dataCurta(ini)}/${ini.slice(2, 4)} a ${dataCurta(fim)}/${fim.slice(2, 4)}`} />
      <div className="mb-4 space-y-2">
        <Escolha value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)} aria-label="Período">
          <option value="mes">Este mês</option>
          <option value="mes_passado">Mês passado</option>
          <option value="tres">Últimos 3 meses</option>
          <option value="ano">Este ano</option>
          <option value="livre">Escolher datas</option>
        </Escolha>
        {periodo === 'livre' && (
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo="De"><Entrada type="date" value={livre[0]} onChange={(e) => setLivre([e.target.value, livre[1]])} /></Campo>
            <Campo rotulo="Até"><Entrada type="date" value={livre[1]} onChange={(e) => setLivre([livre[0], e.target.value])} /></Campo>
          </div>
        )}
      </div>

      <h2 className="mb-2 text-sm font-bold">Dinheiro</h2>
      <div className="mb-2 grid grid-cols-2 gap-2">
        <Numero rotulo="Recebido" valor={dinheiro(n.recebido)} destaque sub={`Previsto: ${dinheiro(n.previsto)}`} />
        <Numero rotulo="Lucro de verdade" valor={<span className={n.resultado < 0 ? 'text-luva' : ''}>{dinheiro(n.resultado)}</span>} sub="já tirando a depreciação" />
        <Numero rotulo="Gastos" valor={dinheiro(n.gastosTotal)} sub={Object.entries(n.gastos).map(([k, v]) => `${CATEGORIAS_SAIDA[k] ?? k}: ${dinheiro(v)}`).join(' · ') || 'nenhum'} />
        <Numero rotulo="Depreciação" valor={dinheiro(n.depreciacao)} sub="desgaste dos equipamentos" />
        <Numero rotulo="Ganho por hora de aula" valor={dinheiro(n.porHora)} sub={`${n.horasDadas.toFixed(1).replace('.', ',')} h dadas`} />
        <Numero rotulo="Atrasado hoje" valor={<span className={n.emAtraso ? 'text-luva' : ''}>{dinheiro(n.emAtraso)}</span>} />
      </div>
      <p className="mb-5 text-xs text-apagado">
        <b>Lucro de verdade</b> = recebido − gastos do dia a dia − depreciação. A compra de equipamento não entra de uma vez: ela é diluída nos meses de uso.
      </p>

      <h2 className="mb-2 text-sm font-bold">Aulas e alunos</h2>
      <div className="mb-5 grid grid-cols-3 gap-2">
        <Numero rotulo="Aulas dadas" valor={n.aulasDadas} />
        <Numero rotulo="Faltas" valor={n.faltas} />
        <Numero rotulo="Canceladas" valor={n.canceladasComAviso + n.canceladasSemAviso} sub={`${n.canceladasComAviso} com aviso`} />
        <Numero rotulo="Alunos ativos" valor={n.alunosAtivos} />
        <Numero rotulo="Entraram" valor={n.novos} />
        <Numero rotulo="Saíram" valor={n.saidas} />
        <Numero rotulo="Personal" valor={n.porModalidade.personal} sub="aulas" />
        <Numero rotulo="Manopla" valor={n.porModalidade.manopla} sub="aulas" />
        <Numero rotulo="Avulsas" valor={n.avulsas} sub={`${n.reposicoes} reposições`} />
      </div>

      <h2 className="mb-2 text-sm font-bold">Crescimento (12 meses)</h2>
      <div className="mb-2 h-56 rounded-2xl border border-linha bg-cartao p-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="#e3ddd1" vertical={false} />
            <XAxis dataKey="nome" tick={{ fontSize: 10 }} interval={1} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v) => [v, 'Alunos com plano']} />
            <Bar dataKey="alunos" fill="#16130f" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="mb-5 h-56 rounded-2xl border border-linha bg-cartao p-2">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={serie} margin={{ top: 8, right: 8, bottom: 0, left: -10 }}>
            <CartesianGrid stroke="#e3ddd1" vertical={false} />
            <XAxis dataKey="nome" tick={{ fontSize: 10 }} interval={1} />
            <YAxis tickFormatter={reais} tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v, nome) => [dinheiro(Number(v)), nome]} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="recebido" name="Recebido" stroke="#1f7a4d" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="gastos" name="Gastos" stroke="#c8102e" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <h2 className="mb-2 text-sm font-bold">Dias mais cheios</h2>
      <div className="mb-5 h-44 rounded-2xl border border-linha bg-cartao p-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={n.porDiaSemana} margin={{ top: 8, right: 8, bottom: 0, left: -20 }}>
            <CartesianGrid stroke="#e3ddd1" vertical={false} />
            <XAxis dataKey="dia" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
            <Tooltip formatter={(v) => [v, 'Aulas dadas']} />
            <Bar dataKey="aulas" fill="#c8102e" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-bold">Aulas por aluno</h2>
        {n.porAluno.length > 0 && <Botao variante="secundario" className="min-h-9 px-3 text-xs" onClick={baixarCsv}>Baixar planilha</Botao>}
      </div>
      {n.porAluno.length === 0 ? (
        <p className="text-sm text-apagado">Nenhuma aula no período.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-linha bg-cartao">
          <table className="num w-full text-sm">
            <thead>
              <tr className="border-b border-linha text-left text-[11px] text-apagado uppercase">
                <th className="px-3 py-2">Aluno</th>
                <th className="px-2 py-2 text-right">Dadas</th>
                <th className="px-2 py-2 text-right">Faltas</th>
                <th className="px-2 py-2 text-right">Canc.</th>
                <th className="px-3 py-2 text-right">Pagou</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-linha">
              {n.porAluno.map((l) => (
                <tr key={l.aluno_id}>
                  <td className="max-w-[9rem] truncate px-3 py-2">{l.nome}</td>
                  <td className="px-2 py-2 text-right font-semibold">{l.dadas}</td>
                  <td className="px-2 py-2 text-right">{l.faltas}</td>
                  <td className="px-2 py-2 text-right">{l.canceladas}</td>
                  <td className="px-3 py-2 text-right">{dinheiro(l.pago)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
