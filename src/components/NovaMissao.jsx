import { useState } from 'react'
import { SetaBaixo } from './Icones.jsx'

export default function NovaMissao({ aoAdicionar, autoFocus = false, className = '' }) {
  const [titulo, setTitulo] = useState('')
  const [rank, setRank] = useState('C')
  const [emergencia, setEmergencia] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e) {
    e.preventDefault()
    const texto = titulo.trim()
    if (!texto) return
    setEnviando(true)
    const ok = await aoAdicionar({ titulo: texto, rank, emergencia })
    setEnviando(false)
    if (ok !== false) {
      setTitulo('')
      setEmergencia(false)
    }
  }

  return (
    <form className={`nova-missao moldura-fina ${className}`} onSubmit={enviar}>
      <label className="campo campo-largo">
        <span className="rotulo">NOVA MISSÃO</span>
        <input
          type="text"
          placeholder="O que precisa ser feito?"
          maxLength={200}
          autoFocus={autoFocus}
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
        />
      </label>
      <label className="campo">
        <span className="rotulo">RANK</span>
        <span className="select-pixel">
          <select value={rank} onChange={(e) => setRank(e.target.value)}>
            <option value="C">C · Pequena</option>
            <option value="B">B · Média</option>
            <option value="A">A · Grande</option>
          </select>
          <SetaBaixo tamanho={14} />
        </span>
      </label>
      <div className="campo">
        <span className="rotulo">TIPO</span>
        <label className="toggle-emergencia">
          <input type="checkbox" className="check-pixel" checked={emergencia} onChange={(e) => setEmergencia(e.target.checked)} />
          EMERGÊNCIA
        </label>
      </div>
      <button type="submit" className="botao botao-ouro" disabled={enviando || !titulo.trim()}>
        {enviando ? 'Adicionando…' : 'Adicionar'}
      </button>
    </form>
  )
}
