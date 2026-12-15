import { SetaBaixo } from './Icones.jsx'
import { CONTEXTOS } from '../lib/contextos.js'

// <select> com o visual do app (seta em pixel art)
export function SelectPixel({ value, onChange, children, ...resto }) {
  return (
    <span className="select-pixel">
      <select value={value} onChange={(e) => onChange(e.target.value)} {...resto}>
        {children}
      </select>
      <SetaBaixo tamanho={14} />
    </span>
  )
}

export function SelectRank({ value, onChange }) {
  return (
    <SelectPixel value={value} onChange={onChange}>
      <option value="C">C · Pequena</option>
      <option value="B">B · Média</option>
      <option value="A">A · Grande</option>
      <option value="S">S · Extrema</option>
    </SelectPixel>
  )
}

export function SelectContexto({ value, onChange }) {
  return (
    <SelectPixel value={value ?? ''} onChange={onChange}>
      <option value="">Sem contexto</option>
      {CONTEXTOS.map((c) => (
        <option key={c} value={c}>
          {c}
        </option>
      ))}
    </SelectPixel>
  )
}
