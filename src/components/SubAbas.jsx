// Abas internas de uma tela (ex.: Quadro → Lista | Mural | Matriz)
export default function SubAbas({ abas, valor, aoMudar, rotulo, className = '' }) {
  return (
    <div className={`sub-abas ${className}`} role="tablist" aria-label={rotulo}>
      {abas.map(([id, nome, extra]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={valor === id}
          className={`sub-aba ${valor === id ? 'sub-aba-ativa' : ''}`}
          onClick={() => aoMudar(id)}
        >
          {nome}
          {extra != null && extra !== 0 && <span className="sub-aba-extra">{extra}</span>}
        </button>
      ))}
    </div>
  )
}
