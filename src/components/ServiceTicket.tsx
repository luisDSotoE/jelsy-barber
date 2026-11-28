import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { ServiceIcon } from './BarberIcons'
import { useCountUp } from '../motion/hooks'
import { isFinePointer, prefersReduced } from '../motion/tokens'
import { cop } from '../lib/utils'

export default function ServiceTicket({ v, index }: { v: any; index: number }) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const { ref: priceRef, text: priceText } = useCountUp(v.price, cop)

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFinePointer() || prefersReduced() || !cardRef.current) return
    const r = cardRef.current.getBoundingClientRect()
    const rx = ((e.clientY - r.top) / r.height - 0.5) * -7
    const ry = ((e.clientX - r.left) / r.width - 0.5) * 7
    cardRef.current.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`
  }

  const onLeave = () => {
    if (cardRef.current) cardRef.current.style.transform = 'perspective(700px) rotateX(0deg) rotateY(0deg)'
  }

  return (
    <div
      ref={cardRef}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
      className="svc-ticket ticket-card group flex flex-col justify-between gap-4 transition-transform duration-200 hover:border-brand/70"
    >
      {/* Trazo superior de navaja al hacer hover */}
      <span className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left scale-x-0 bg-brand transition-transform duration-300 group-hover:scale-x-100" />

      <div>
        <div className="mb-3 flex items-center justify-between border-b border-dashed border-white/15 pb-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-brass">
            TICKET #{String(index + 1).padStart(2, '0')}
          </span>
          <span className="inline-flex items-center gap-1 rounded-sm border border-white/15 px-2 py-0.5 font-mono text-xs text-white/75">
            <Clock size={12} className="text-brand" /> {v.duration_min} min
          </span>
        </div>

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 rounded-sm bg-brand/15 p-2 text-brand">
              <ServiceIcon name={v.name} />
            </span>
            <div>
              <h3 className="text-lg leading-tight">{v.name}</h3>
              {v.description && <p className="mt-1.5 text-sm text-white/65">{v.description}</p>}
            </div>
          </div>

          <span ref={priceRef as any} className="font-display text-xl text-brand shrink-0">
            {priceText}
          </span>
        </div>

        {v.sunday_price != null && (
          <p className="mt-2 font-mono text-xs text-brass">Domingos: {cop(v.sunday_price)}</p>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-white/10 pt-3">
        <span className="font-mono text-[11px] uppercase tracking-wider text-white/45">
          Incluye mascarilla
        </span>
        <Link to={`/reservar?servicio=${v.id}`} className="btn btn-ghost btn-sm">
          Reservar
        </Link>
      </div>
    </div>
  )
}
