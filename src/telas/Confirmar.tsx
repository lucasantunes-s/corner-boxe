import { useMemo, useState } from 'react'
import { useDados } from '../lib/dados'
import { linkWhats, mensagemSemana, planoAtual } from '../lib/regras'
import { dataCurta, diaDaSemana, hoje, inicioSemana, minutos, somarDias } from '../lib/datas'
import { Botao, Cabecalho, Cartao, Selo, Vazio, cx } from '../ui'
import { DetalheAula } from './Semana'

export function Confirmar({ abrirAluno }: { abrirAluno: (id: string) => void }) {
  const d = useDados()
  const hj = hoje()
  // domingo já prepara a semana que vem
  const [semana, setSemana] = useState(() => (diaDaSemana(hj) === 0 ? somarDias(hj, 1) : inicioSemana(hj)))
  const fim = somarDias(semana, 6)
  const [aulaAberta, setAulaAberta] = useState<string | null>(null)
  const aula = aulaAberta ? d.t.aulas.find((a) => a.id === aulaAberta) ?? null : null

  const linhas = useMemo(() => {
    return d.t.alunos
      .filter((a) => a.ativo)
      .map((a) => {
        const plano = planoAtual(d.t.planos, a.id, semana) ?? planoAtual(d.t.planos, a.id, fim)
        const aulas = d.t.aulas
          .filter((x) => x.aluno_id === a.id && x.data >= semana && x.data <= fim && x.status !== 'cancelada' && x.status !== 'falta')
          .sort((x, y) => (x.data + String(minutos(x.hora)).padStart(4, '0')).localeCompare(y.data + String(minutos(y.hora)).padStart(4, '0')))
        const enviada = d.t.confirmacoes.some((c) => c.aluno_id === a.id && c.semana === semana)
        const confirmado = aulas.length > 0 && aulas.every((x) => x.status === 'confirmada' || x.status === 'dada')
        return { aluno: a, plano, aulas, enviada, confirmado }
      })
      .filter((l) => l.plano || l.aulas.length > 0)
      .sort((x, y) => Number(x.confirmado) - Number(y.confirmado) || Number(x.enviada) - Number(y.enviada) || x.aluno.nome.localeCompare(y.aluno.nome))
  }, [d.t, semana, fim])

  const comAula = linhas.filter((l) => l.aulas.length > 0)
  const enviadas = comAula.filter((l) => l.enviada).length
  const confirmados = comAula.filter((l) => l.confirmado).length

  return (
    <div>
      <Cabecalho titulo="Confirmar semana" sub={`${dataCurta(semana)} a ${dataCurta(fim)}`}
        acao={
          <div className="flex">
            <Botao variante="fantasma" aria-label="Semana anterior" onClick={() => setSemana(somarDias(semana, -7))}>‹</Botao>
            <Botao variante="fantasma" aria-label="Próxima semana" onClick={() => setSemana(somarDias(semana, 7))}>›</Botao>
          </div>
        } />

      <div className="mb-4 grid grid-cols-2 gap-2">
        <div className="rounded-2xl border border-linha bg-cartao p-3">
          <div className="text-[11px] font-bold text-apagado uppercase">Mensagens enviadas</div>
          <div className="num text-xl font-bold">{enviadas}/{comAula.length}</div>
        </div>
        <div className="rounded-2xl border border-linha bg-cartao p-3">
          <div className="text-[11px] font-bold text-apagado uppercase">Confirmaram</div>
          <div className="num text-xl font-bold text-ok">{confirmados}/{comAula.length}</div>
        </div>
      </div>

      <p className="mb-3 text-xs text-apagado">
        Toque em <b>Enviar</b>: abre o WhatsApp com a mensagem pronta, é só mandar. Quando o aluno responder, toque em <b>Confirmou</b>. Se ele pedir troca, toque no horário pra mudar ou cancelar.
      </p>

      {comAula.length === 0 ? (
        <Vazio>Nenhuma aula nesta semana.</Vazio>
      ) : (
        <ul className="space-y-2">
          {comAula.map(({ aluno, aulas, enviada, confirmado }) => {
            const texto = mensagemSemana(d.cfg.mensagem_semana, aluno, aulas)
            const link = linkWhats(aluno.whatsapp, texto)
            return (
              <li key={aluno.id}>
                <Cartao className={cx('p-3', confirmado && 'opacity-70')}>
                  <div className="flex items-start justify-between gap-2">
                    <button type="button" className="text-left font-semibold underline-offset-2 active:underline" onClick={() => abrirAluno(aluno.id)}>{aluno.nome}</button>
                    <div className="flex gap-1">
                      {enviada && <Selo>Enviada</Selo>}
                      {confirmado && <Selo cor="verde">Confirmou</Selo>}
                    </div>
                  </div>
                  <ul className="mt-1 text-sm text-apagado">
                    {aulas.map((a) => (
                      <li key={a.id}>
                        <button type="button" className="py-0.5 underline decoration-dotted underline-offset-4" onClick={() => setAulaAberta(a.id)}>
                          {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][diaDaSemana(a.data)]} {dataCurta(a.data)} · {a.hora}
                        </button>
                        {a.status === 'confirmada' && <span className="text-ok"> ✓</span>}
                      </li>
                    ))}
                  </ul>
                  {!confirmado && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {link ? (
                        <a href={link} target="_blank" rel="noreferrer" onClick={() => void d.marcarMensagemEnviada(aluno.id, semana).catch(() => {})}
                          className={cx('inline-flex min-h-11 items-center justify-center rounded-xl px-4 text-sm font-semibold', enviada ? 'border border-linha bg-cartao' : 'bg-[#1f7a4d] text-white')}>
                          {enviada ? 'Enviar de novo' : 'Enviar'}
                        </a>
                      ) : (
                        <Botao disabled title="Cadastre o WhatsApp">Sem WhatsApp</Botao>
                      )}
                      <Botao variante="secundario" onClick={() => d.confirmarSemana(aluno.id, semana).then(() => d.avisar(`${aluno.nome.split(' ')[0]} confirmou`)).catch(() => {})}>
                        Confirmou
                      </Botao>
                    </div>
                  )}
                </Cartao>
              </li>
            )
          })}
        </ul>
      )}

      {linhas.some((l) => l.aulas.length === 0) && (
        <p className="mt-4 text-xs text-apagado">
          Com plano e sem aula nesta semana: {linhas.filter((l) => l.aulas.length === 0).map((l) => l.aluno.nome).join(', ')}.
        </p>
      )}
      {aula && <DetalheAula aula={aula} fechar={() => setAulaAberta(null)} abrirAluno={abrirAluno} />}
    </div>
  )
}
