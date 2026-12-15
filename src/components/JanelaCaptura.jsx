import { useEffect, useState } from 'react'
import CapturaRapida from './CapturaRapida.jsx'
import { esconderWidget } from '../lib/desktop.js'

// Janela pequena do programa de Windows aberta pelo Ctrl+Shift+Espaço:
// escreve, Enter, e ela some. Esc ou clicar fora também escondem.
export default function JanelaCaptura({ conectado }) {
  const [vez, setVez] = useState(0)
  const [feito, setFeito] = useState('')

  useEffect(() => {
    document.body.classList.add('corpo-captura')
    const aoFocar = () => {
      setFeito('')
      setVez((v) => v + 1)
    }
    const aoSair = () => esconderWidget()
    window.addEventListener('focus', aoFocar)
    window.addEventListener('blur', aoSair)
    return () => {
      window.removeEventListener('focus', aoFocar)
      window.removeEventListener('blur', aoSair)
    }
  }, [])

  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && esconderWidget()
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  if (!conectado) {
    return (
      <div className="janela-captura">
        <p className="texto-suave">Entre no Diário de Missões (app completo) para anotar na caixa.</p>
      </div>
    )
  }

  return (
    <div className="janela-captura">
      {feito ? (
        <p className="captura-feito" role="status">✓ {feito}</p>
      ) : (
        <CapturaRapida
          focarQuando={vez}
          aoCancelar={() => esconderWidget()}
          aoAnotar={(item) => {
            setFeito(item.enviado ? 'Anotado na caixa' : 'Anotado (sem internet: sobe depois)')
            setTimeout(() => {
              esconderWidget()
              setFeito('')
            }, 700)
          }}
        />
      )}
    </div>
  )
}
