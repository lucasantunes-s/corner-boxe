import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

type Variante = 'primario' | 'secundario' | 'perigo' | 'fantasma' | 'ok'
export function Botao({ variante = 'secundario', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  const v: Record<Variante, string> = {
    primario: 'bg-luva text-white active:bg-luva-escura',
    secundario: 'bg-cartao border border-linha text-tinta active:bg-papel',
    perigo: 'bg-cartao border border-luva/40 text-luva active:bg-luva/10',
    fantasma: 'text-tinta/80 active:bg-black/5',
    ok: 'bg-ok text-white active:opacity-90',
  }
  return (
    <button
      type="button"
      {...p}
      className={cx('inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-40', v[variante], className)}
    />
  )
}

export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold tracking-wide text-apagado uppercase">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-apagado">{dica}</span>}
    </label>
  )
}

const estiloEntrada = 'w-full min-h-11 rounded-xl border border-linha bg-cartao px-3 outline-none focus:border-tinta'
export function Entrada({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(estiloEntrada, className)} />
}
export function Escolha({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...p} className={cx(estiloEntrada, 'appearance-none bg-[length:12px] bg-[right_12px_center] bg-no-repeat pr-8', className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%2316130f' stroke-width='1.6' fill='none'/%3E%3C/svg%3E\")" }}>
      {children}
    </select>
  )
}

export function Opcoes<T extends string | number>({ valor, opcoes, mudar }: { valor: T; opcoes: { v: T; r: string }[]; mudar: (v: T) => void }) {
  return (
    <div className="flex gap-1 rounded-xl bg-black/5 p-1">
      {opcoes.map((o) => (
        <button key={String(o.v)} type="button" onClick={() => mudar(o.v)}
          className={cx('min-h-9 flex-1 rounded-lg px-2 text-sm font-semibold', valor === o.v ? 'bg-cartao shadow-sm' : 'text-apagado')}>
          {o.r}
        </button>
      ))}
    </div>
  )
}

export function Cartao({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  const C = onClick ? 'button' : 'div'
  return (
    <C type={onClick ? 'button' : undefined} onClick={onClick}
      className={cx('block w-full rounded-2xl border border-linha bg-cartao p-4 text-left', onClick && 'active:bg-papel', className)}>
      {children}
    </C>
  )
}

export function Folha({ aberta, fechar, titulo, children, rodape }: { aberta: boolean; fechar: () => void; titulo: string; children: ReactNode; rodape?: ReactNode }) {
  useEffect(() => {
    if (!aberta) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    window.addEventListener('keydown', f)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', f)
      document.body.style.overflow = ''
    }
  }, [aberta, fechar])
  if (!aberta) return null
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <div className="absolute inset-0 bg-black/40" onClick={fechar} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-papel sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-linha px-5 py-3">
          <h2 className="titulo text-lg">{titulo}</h2>
          <button type="button" onClick={fechar} aria-label="Fechar" className="-mr-2 grid size-10 place-items-center rounded-full text-2xl leading-none active:bg-black/5">×</button>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
        {rodape && <div className="flex gap-2 border-t border-linha px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{rodape}</div>}
      </div>
    </div>
  )
}

export function Selo({ cor = 'cinza', children }: { cor?: 'cinza' | 'verde' | 'vermelho' | 'laranja' | 'preto'; children: ReactNode }) {
  const c = {
    cinza: 'bg-black/5 text-apagado',
    verde: 'bg-ok/10 text-ok',
    vermelho: 'bg-luva/10 text-luva',
    laranja: 'bg-alerta/10 text-alerta',
    preto: 'bg-tinta text-white',
  }[cor]
  return <span className={cx('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase', c)}>{children}</span>
}

export function Vazio({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-linha px-4 py-8 text-center text-sm text-apagado">{children}</p>
}

export function Cabecalho({ titulo, sub, acao }: { titulo: string; sub?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h1 className="titulo text-2xl leading-tight">{titulo}</h1>
        {sub && <div className="mt-0.5 text-sm text-apagado">{sub}</div>}
      </div>
      {acao}
    </div>
  )
}

export function Numero({ rotulo, valor, sub, destaque }: { rotulo: string; valor: ReactNode; sub?: ReactNode; destaque?: boolean }) {
  return (
    <div className={cx('rounded-2xl border p-3', destaque ? 'border-tinta bg-tinta text-white' : 'border-linha bg-cartao')}>
      <div className={cx('text-[11px] font-bold tracking-wide uppercase', destaque ? 'text-white/60' : 'text-apagado')}>{rotulo}</div>
      <div className="num mt-1 text-xl font-bold">{valor}</div>
      {sub && <div className={cx('mt-0.5 text-xs', destaque ? 'text-white/60' : 'text-apagado')}>{sub}</div>}
    </div>
  )
}

/** Converte "1.234,50" ou "1234.5" em número. */
export function lerValor(s: string): number {
  const limpo = s.replace(/[^\d,.-]/g, '')
  if (limpo.includes(',')) return Number(limpo.replace(/\./g, '').replace(',', '.')) || 0
  return Number(limpo) || 0
}
