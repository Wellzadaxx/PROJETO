import Rank from './Rank.jsx'
import { QUADRANTES, quadrante } from '../lib/prioridade.js'

const ORDEM = ['fazer', 'agendar', 'delegar', 'eliminar']

// Matriz de Eisenhower com as missões abertas do dia.
export default function Matriz({ missoes, aoEditar }) {
  const porQuadrante = Object.fromEntries(ORDEM.map((q) => [q, []]))
  for (const m of missoes) porQuadrante[quadrante(m)].push(m)

  return (
    <section className="matriz" aria-label="Matriz de Eisenhower">
      <p className="texto-suave matriz-ajuda">Toque numa missão para mudar se ela é importante ou urgente.</p>
      <div className="matriz-grade">
        {ORDEM.map((q) => (
          <div key={q} className={`matriz-quadrante matriz-${q}`}>
            <h2 className="matriz-titulo">
              {QUADRANTES[q].nome} <span className="matriz-contagem">{porQuadrante[q].length}</span>
            </h2>
            <p className="matriz-dica">{QUADRANTES[q].dica}</p>
            {porQuadrante[q].length === 0 ? (
              <p className="matriz-vazio">Nada aqui.</p>
            ) : (
              <ul className="matriz-lista">
                {porQuadrante[q].map((m) => (
                  <li key={m.id}>
                    <button type="button" className="matriz-item" onClick={() => aoEditar(m)}>
                      <Rank rank={m.rank} tamanho="pequeno" />
                      <span className="matriz-item-titulo">{m.titulo}</span>
                      {m.emergencia && <span className="etiqueta etiqueta-brasa">EMERG.</span>}
                      {m.status === 'em_andamento' && <span className="etiqueta etiqueta-azul">AGORA</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}
