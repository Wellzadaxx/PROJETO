import { SelectPixel } from './SelectPixel.jsx'
import { SEM_GRUPO } from '../lib/grupos.js'

// Seletor "GRUPO" usado no Hoje e no Quadro. Some quando ainda não há grupos.
export default function FiltroGrupo({ grupos, valor, aoMudar, temSemGrupo = true }) {
  if (grupos.length === 0) return null
  return (
    <label className="filtro-pedido filtro-grupo">
      <span className="rotulo">GRUPO</span>
      <SelectPixel value={valor} aria-label="Filtrar por grupo" onChange={aoMudar}>
        <option value="">Todos</option>
        {grupos.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
        {temSemGrupo && <option value={SEM_GRUPO}>Sem grupo</option>}
      </SelectPixel>
    </label>
  )
}
