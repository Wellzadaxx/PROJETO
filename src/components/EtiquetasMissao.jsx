import { progressoPassos } from '../lib/subtarefas.js'

// "PASSOS 4/6" com uma barrinha; dourada quando todos estão feitos
export function EtiquetaPassos({ missao }) {
  const { feitas, total } = progressoPassos(missao)
  if (!total) return null
  return (
    <span className={`etiqueta etiqueta-passos ${feitas === total ? 'etiqueta-ouro' : ''}`} title={`${feitas} de ${total} passos feitos`}>
      PASSOS {feitas}/{total}
      <span className="mini-barra" aria-hidden="true">
        <span style={{ width: `${Math.round((feitas / total) * 100)}%` }} />
      </span>
    </span>
  )
}

export function EtiquetaPedido({ missao }) {
  if (!missao.pedido_por) return null
  return (
    <span className="etiqueta etiqueta-pedido" title={`Pedido por ${missao.pedido_por}`}>
      ↳ {missao.pedido_por}
    </span>
  )
}

export function EtiquetaGrupo({ missao }) {
  if (!missao.grupo) return null
  return (
    <span className="etiqueta etiqueta-grupo" title={`Grupo: ${missao.grupo}`}>
      ◆ {missao.grupo}
    </span>
  )
}
