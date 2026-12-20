import { useRef, useState } from 'react'
import { useDados } from '../lib/dados'
import type { Config, Modalidade } from '../lib/tipos'
import { supabase } from '../lib/banco'
import { dadosExemplo } from '../lib/exemplo'
import { dataCurta, hoje, diasEntre } from '../lib/datas'
import { Botao, Cabecalho, Campo, Entrada, lerValor } from '../ui'

export function Ajustes() {
  const d = useDados()
  const [c, setC] = useState<Config>(d.cfg)
  const [ocupado, setOcupado] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  const mudou = JSON.stringify(c) !== JSON.stringify(d.cfg)

  const preco = (m: Modalidade, vezes: string) => (
    <Entrada inputMode="decimal" aria-label={`${m} ${vezes}x`} value={String(c.precos.plano[m][vezes] ?? '')}
      onChange={(e) => setC({ ...c, precos: { ...c.precos, plano: { ...c.precos.plano, [m]: { ...c.precos.plano[m], [vezes]: lerValor(e.target.value) } } } })} />
  )

  const salvar = async () => {
    setOcupado(true)
    try { await d.salvarConfig(c); d.avisar('Ajustes salvos') } catch { /* */ } finally { setOcupado(false) }
  }

  const baixarBackup = async () => {
    const json = d.exportar()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
    a.download = `backup-boxe-${hoje()}.json`
    a.click()
    URL.revokeObjectURL(a.href)
    const nova = { ...d.cfg, ultimo_backup: hoje() }
    try { await d.salvarConfig(nova); setC({ ...c, ultimo_backup: hoje() }) } catch { /* */ }
    d.avisar('Backup baixado. Guarde no Drive ou mande pra você no WhatsApp.')
  }

  const restaurar = async (f: File) => {
    if (!confirm('Restaurar este backup APAGA tudo o que está no app agora e coloca o conteúdo do arquivo no lugar. Continuar?')) return
    setOcupado(true)
    try {
      await d.importar(await f.text())
      d.avisar('Backup restaurado')
    } catch (e) {
      d.avisar('Não deu: ' + (e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  const carregarExemplo = async () => {
    if (!confirm('Trocar o que está aqui por alunos de exemplo?')) return
    setOcupado(true)
    try {
      await d.importar(JSON.stringify({ app: 'professor-boxe', tabelas: dadosExemplo(), config: d.cfg }))
      d.avisar('Exemplo carregado. Veja a aba Financeiro pra marcar pagamentos.')
    } finally { setOcupado(false) }
  }

  const ultimo = d.cfg.ultimo_backup
  return (
    <div className="space-y-6">
      <Cabecalho titulo="Ajustes" />

      <section className="space-y-3">
        <h2 className="text-sm font-bold">Preços</h2>
        <div className="grid grid-cols-[1fr_1fr_1fr] items-end gap-2 text-sm">
          <span />
          <span className="text-xs font-semibold text-apagado uppercase">1x/semana</span>
          <span className="text-xs font-semibold text-apagado uppercase">2x/semana</span>
          <span className="font-semibold">Manopla</span>{preco('manopla', '1')}{preco('manopla', '2')}
          <span className="font-semibold">Personal</span>{preco('personal', '1')}{preco('personal', '2')}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Avulsa Manopla"><Entrada inputMode="decimal" value={c.precos.avulsa.manopla} onChange={(e) => setC({ ...c, precos: { ...c.precos, avulsa: { ...c.precos.avulsa, manopla: lerValor(e.target.value) } } })} /></Campo>
          <Campo rotulo="Avulsa Personal"><Entrada inputMode="decimal" value={c.precos.avulsa.personal} onChange={(e) => setC({ ...c, precos: { ...c.precos, avulsa: { ...c.precos.avulsa, personal: lerValor(e.target.value) } } })} /></Campo>
        </div>
        <p className="text-xs text-apagado">Mudar o preço aqui vale para planos novos. Quem já tem plano continua com o valor dele (mude na ficha do aluno).</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold">Aulas</h2>
        <div className="grid grid-cols-2 gap-2">
          <Campo rotulo="Personal dura (min)"><Entrada type="number" value={c.duracao.personal} onChange={(e) => setC({ ...c, duracao: { ...c.duracao, personal: Number(e.target.value) || 60 } })} /></Campo>
          <Campo rotulo="Manopla dura (min)"><Entrada type="number" value={c.duracao.manopla} onChange={(e) => setC({ ...c, duracao: { ...c.duracao, manopla: Number(e.target.value) || 30 } })} /></Campo>
          <Campo rotulo="Intervalo p/ domicílio (min)"><Entrada type="number" value={c.intervalo_domicilio_min} onChange={(e) => setC({ ...c, intervalo_domicilio_min: Number(e.target.value) || 0 })} /></Campo>
          <Campo rotulo="Máx. aulas seguidas"><Entrada type="number" value={c.limite_seguidas} onChange={(e) => setC({ ...c, limite_seguidas: Number(e.target.value) || 4 })} /></Campo>
          <Campo rotulo="Prazo de reposição (dias)"><Entrada type="number" value={c.dias_reposicao} onChange={(e) => setC({ ...c, dias_reposicao: Number(e.target.value) || 14 })} /></Campo>
          <Campo rotulo="Vencimento padrão (dia)"><Entrada type="number" min={1} max={28} value={c.dia_vencimento} onChange={(e) => setC({ ...c, dia_vencimento: Math.max(1, Math.min(28, Number(e.target.value) || 10)) })} /></Campo>
        </div>
        <p className="text-xs text-apagado">A duração vale para horários cadastrados daqui pra frente.</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold">Mensagens</h2>
        <Campo rotulo="Mensagem da confirmação da semana" dica="{nome} vira o primeiro nome do aluno; {aulas} vira a lista de aulas da semana.">
          <textarea className="min-h-32 w-full rounded-xl border border-linha bg-cartao p-3 outline-none focus:border-tinta"
            value={c.mensagem_semana} onChange={(e) => setC({ ...c, mensagem_semana: e.target.value })} />
        </Campo>
        <Campo rotulo="Chave Pix" dica="Vai junto no lembrete de pagamento.">
          <Entrada value={c.chave_pix} onChange={(e) => setC({ ...c, chave_pix: e.target.value })} />
        </Campo>
      </section>

      <Botao variante="primario" className="w-full" disabled={!mudou || ocupado} onClick={salvar}>{mudou ? 'Salvar ajustes' : 'Ajustes salvos'}</Botao>

      <section className="space-y-3 rounded-2xl border border-linha bg-cartao p-4">
        <h2 className="text-sm font-bold">Backup</h2>
        <p className="text-sm text-apagado">
          {ultimo ? `Último backup: ${dataCurta(ultimo)} (${diasEntre(ultimo, hoje())} dias atrás).` : 'Você ainda não fez nenhum backup.'} Faça um por semana e guarde o arquivo no Drive ou mande pra você no WhatsApp.
        </p>
        <Botao variante="primario" className="w-full" onClick={baixarBackup}>Baixar backup agora</Botao>
        <input ref={arquivo} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void restaurar(f) }} />
        <Botao variante="secundario" className="w-full" disabled={ocupado} onClick={() => arquivo.current?.click()}>Restaurar de um backup</Botao>
      </section>

      {d.banco.modo === 'demo' ? (
        <section className="space-y-2 rounded-2xl border border-alerta/30 bg-alerta/5 p-4">
          <h2 className="text-sm font-bold text-alerta">Modo demonstração</h2>
          <p className="text-sm">Os dados estão só neste navegador. Serve pra testar e mostrar.</p>
          <Botao className="w-full" disabled={ocupado} onClick={carregarExemplo}>Carregar alunos de exemplo</Botao>
          <Botao variante="perigo" className="w-full" disabled={ocupado}
            onClick={async () => { if (confirm('Apagar tudo da demonstração?')) { await d.importar(JSON.stringify({ app: 'professor-boxe', tabelas: {}, config: {} })); d.avisar('Tudo apagado') } }}>
            Apagar tudo
          </Botao>
        </section>
      ) : (
        <Botao variante="fantasma" className="w-full" onClick={() => { void supabase().auth.signOut() }}>Sair da conta</Botao>
      )}
    </div>
  )
}
