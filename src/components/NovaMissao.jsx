import { useState } from 'react'
import { SetaBaixo } from './Icones.jsx'

const INICIAL = { titulo: '', rank: 'C', emergencia: false, importante: true, urgente: false }

export default function NovaMissao({ aoAdicionar, autoFocus = false, className = '' }) {
  const [dados, setDados] = useState(INICIAL)
  const [enviando, setEnviando] = useState(false)
  const mudar = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }))

  function marcarEmergencia(valor) {
    // Emergência é, por definição, importante e urgente
    setDados((d) => ({ ...d, emergencia: valor, ...(valor ? { importante: true, urgente: true } : {}) }))
  }

  async function enviar(e) {
    e.preventDefault()
    const titulo = dados.titulo.trim()
    if (!titulo) return
    setEnviando(true)
    const limpar = () => setDados((d) => ({ ...INICIAL, rank: d.rank }))
    const ok = await aoAdicionar({ ...dados, titulo }, limpar)
    setEnviando(false)
    if (ok !== false) limpar()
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
          value={dados.titulo}
          onChange={(e) => mudar('titulo', e.target.value)}
        />
      </label>
      <label className="campo">
        <span className="rotulo">RANK</span>
        <span className="select-pixel">
          <select value={dados.rank} onChange={(e) => mudar('rank', e.target.value)}>
            <option value="C">C · Pequena</option>
            <option value="B">B · Média</option>
            <option value="A">A · Grande</option>
          </select>
          <SetaBaixo tamanho={14} />
        </span>
      </label>
      <div className="campo">
        <span className="rotulo">PRIORIDADE</span>
        <div className="grupo-toggles">
          <label className="toggle toggle-ouro">
            <input type="checkbox" className="check-pixel" checked={dados.importante} onChange={(e) => mudar('importante', e.target.checked)} />
            IMPORTANTE
          </label>
          <label className="toggle toggle-azul">
            <input type="checkbox" className="check-pixel" checked={dados.urgente} onChange={(e) => mudar('urgente', e.target.checked)} />
            URGENTE
          </label>
        </div>
      </div>
      <div className="campo">
        <span className="rotulo">TIPO</span>
        <label className="toggle toggle-emergencia">
          <input type="checkbox" className="check-pixel" checked={dados.emergencia} onChange={(e) => marcarEmergencia(e.target.checked)} />
          EMERGÊNCIA
        </label>
      </div>
      <button type="submit" className="botao botao-ouro" disabled={enviando || !dados.titulo.trim()}>
        {enviando ? 'Adicionando…' : 'Adicionar'}
      </button>
    </form>
  )
}
