import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ProvedorDados, useDados } from './lib/dados'
import { bancoDemo, bancoSupabase, supabase, temSupabase } from './lib/banco'
import { diasEntre, hoje } from './lib/datas'
import { Semana } from './telas/Semana'
import { Confirmar } from './telas/Confirmar'
import { Alunos, FichaAluno } from './telas/Alunos'
import { Financeiro } from './telas/Financeiro'
import { Numeros } from './telas/Numeros'
import { Ajustes } from './telas/Ajustes'
import { Botao, Campo, Entrada, cx } from './ui'

type Aba = 'semana' | 'confirmar' | 'alunos' | 'financeiro' | 'numeros' | 'ajustes'

const ICONES: Record<Exclude<Aba, 'ajustes'>, string> = {
  semana: 'M8 2v3M16 2v3M3 9h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
  confirmar: 'M21 12a9 9 0 1 1-4.2-7.6L21 3v5h-5M8 12l3 3 5-6',
  alunos: 'M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8',
  financeiro: 'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  numeros: 'M3 21h18M7 17V10M12 17V5M17 17v-4',
}
const NOMES: Record<Aba, string> = {
  semana: 'Semana', confirmar: 'Confirmar', alunos: 'Alunos', financeiro: 'Financeiro', numeros: 'Números', ajustes: 'Ajustes',
}

function lerAba(): Aba {
  const h = location.hash.replace('#', '') as Aba
  return h in NOMES ? h : 'semana'
}

function Tela({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-md px-4">{children}</div>
}

function Marca({ grande }: { grande?: boolean }) {
  return (
    <span className={cx('titulo tracking-tight', grande ? 'text-4xl' : 'text-base')}>
      <span className="text-luva">●</span> Corner
    </span>
  )
}

function Casca() {
  const d = useDados()
  const [aba, setAba] = useState<Aba>(lerAba)
  const [ficha, setFicha] = useState<string | null>(null)

  useEffect(() => {
    const f = () => {
      setAba(lerAba())
      setFicha(null)
    }
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  const ir = (a: Aba) => {
    location.hash = a
    setAba(a)
    setFicha(null)
    window.scrollTo(0, 0)
  }

  const backupAtrasado = d.t.alunos.length > 0 && (!d.cfg.ultimo_backup || diasEntre(d.cfg.ultimo_backup, hoje()) > 7)

  if (d.carregando && d.t.alunos.length === 0) return <Tela><p className="py-20 text-center text-apagado">Carregando…</p></Tela>
  if (d.erro)
    return (
      <Tela>
        <div className="py-16 text-center">
          <p className="mb-2 font-semibold">Não consegui carregar os dados.</p>
          <p className="mb-4 text-sm text-apagado">{d.erro}</p>
          <Botao variante="primario" onClick={() => d.recarregar()}>Tentar de novo</Botao>
        </div>
      </Tela>
    )

  return (
    <div className="min-h-full pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-20 border-b border-linha bg-papel/90 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex h-12 max-w-2xl items-center justify-between px-4">
          <Marca />
          <div className="flex items-center gap-2">
            {d.banco.modo === 'demo' && <span className="rounded-full bg-alerta/10 px-2 py-0.5 text-[11px] font-bold text-alerta uppercase">demonstração</span>}
            <button type="button" aria-label="Ajustes" onClick={() => ir('ajustes')}
              className={cx('grid size-10 place-items-center rounded-full active:bg-black/5', aba === 'ajustes' && 'text-luva')}>
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-4">
        {backupAtrasado && aba !== 'ajustes' && (
          <button type="button" onClick={() => ir('ajustes')} className="mb-4 w-full rounded-2xl bg-tinta px-4 py-3 text-left text-sm text-white">
            <b>Faz um backup?</b> {d.cfg.ultimo_backup ? `O último foi há ${diasEntre(d.cfg.ultimo_backup, hoje())} dias.` : 'Você ainda não fez nenhum.'} Toque aqui.
          </button>
        )}
        {aba === 'semana' && <Semana abrirAluno={setFicha} />}
        {aba === 'confirmar' && <Confirmar abrirAluno={setFicha} />}
        {aba === 'alunos' && <Alunos abrirAluno={setFicha} />}
        {aba === 'financeiro' && <Financeiro />}
        {aba === 'numeros' && <Numeros />}
        {aba === 'ajustes' && <Ajustes />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-linha bg-cartao pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {(Object.keys(ICONES) as (keyof typeof ICONES)[]).map((a) => (
            <button key={a} type="button" onClick={() => ir(a)} aria-current={aba === a ? 'page' : undefined}
              className={cx('flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold', aba === a ? 'text-luva' : 'text-apagado')}>
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONES[a]} /></svg>
              {NOMES[a]}
            </button>
          ))}
        </div>
      </nav>

      {ficha && <FichaAluno id={ficha} fechar={() => setFicha(null)} />}
      {d.aviso && (
        <div role="status" className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl bg-tinta px-4 py-3 text-center text-sm text-white shadow-lg">
          {d.aviso}
        </div>
      )}
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const entrar = async (e: FormEvent) => {
    e.preventDefault()
    setOcupado(true)
    setErro(null)
    const { error } = await supabase().auth.signInWithPassword({ email: email.trim(), password: senha })
    if (error) setErro(error.message === 'Invalid login credentials' ? 'E-mail ou senha errados.' : error.message)
    setOcupado(false)
  }
  return (
    <Tela>
      <form onSubmit={entrar} className="space-y-4 pt-24">
        <Marca grande />
        <p className="text-sm text-apagado">Alunos, agenda e dinheiro do teu boxe.</p>
        <Campo rotulo="E-mail"><Entrada type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Campo>
        <Campo rotulo="Senha"><Entrada type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} /></Campo>
        {erro && <p className="text-sm font-semibold text-luva">{erro}</p>}
        <Botao variante="primario" type="submit" className="w-full" disabled={ocupado || !email || !senha}>Entrar</Botao>
      </form>
    </Tela>
  )
}

export default function App() {
  const demo = !temSupabase()
  const [sessao, setSessao] = useState<Session | null | undefined>(demo ? null : undefined)
  useEffect(() => {
    if (demo) return
    const sb = supabase()
    void sb.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSessao(s))
    return () => data.subscription.unsubscribe()
  }, [demo])

  const usuario = sessao?.user.id ?? null
  // o banco só muda quando troca o usuário (renovação de login não recarrega tudo)
  const banco = useMemo(() => (demo ? bancoDemo() : usuario ? bancoSupabase() : null), [demo, usuario])

  if (!demo && sessao === undefined) return <Tela><p className="py-20 text-center text-apagado">Carregando…</p></Tela>
  if (!banco) return <Login />
  return (
    <ProvedorDados key={usuario ?? 'demo'} banco={banco}>
      <Casca />
    </ProvedorDados>
  )
}
