import { useEffect, useRef } from 'react'

// Faixa dourada no centro da tela ao subir de nível (estilo souls-like).
export default function SubiuNivel({ evento, aoFechar }) {
  const fechar = useRef(aoFechar)
  fechar.current = aoFechar
  useEffect(() => {
    const id = setTimeout(() => fechar.current(), 4200)
    return () => clearTimeout(id)
  }, [evento])

  return (
    <div className="subiu-nivel" role="alert" onClick={aoFechar}>
      <div className="subiu-faixa">
        <div className="subiu-texto">Nível {evento.nivel} alcançado</div>
        <div className="subiu-detalhe">
          Rank {evento.rank}
          {evento.novoTitulo ? ` · novo título: ${evento.novoTitulo}` : ''}
        </div>
      </div>
    </div>
  )
}
