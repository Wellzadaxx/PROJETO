export const RANKS = {
  S: { nome: 'Extrema', xp: 100 },
  A: { nome: 'Grande', xp: 50 },
  B: { nome: 'Média', xp: 25 },
  C: { nome: 'Pequena', xp: 10 }
}

export default function Rank({ rank, tamanho = 'normal' }) {
  return (
    <span className={`rank rank-${rank} rank-${tamanho}`} title={`Rank ${rank} · ${RANKS[rank]?.nome}`}>
      {rank}
    </span>
  )
}
