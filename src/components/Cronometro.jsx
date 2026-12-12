import { useEffect, useState } from 'react'
import { formatarCronometro } from '../lib/tempo.js'

// Mostra o tempo total da missão: o que já foi gasto + a sessão aberta agora.
export default function Cronometro({ segundosAnteriores = 0, inicio, className = '' }) {
  const [agora, setAgora] = useState(() => Date.now())

  useEffect(() => {
    if (!inicio) return
    const id = setInterval(() => setAgora(Date.now()), 1000)
    return () => clearInterval(id)
  }, [inicio])

  const emCurso = inicio ? (agora - new Date(inicio).getTime()) / 1000 : 0
  return (
    <span className={className} role="timer" aria-live="off">
      {formatarCronometro(segundosAnteriores + emCurso)}
    </span>
  )
}
