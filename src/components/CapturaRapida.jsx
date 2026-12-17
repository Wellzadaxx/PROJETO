import { useEffect, useRef, useState } from 'react'
import { anotarNaCaixa, interpretarCaptura } from '../lib/caixa.js'
import { useVoz } from '../lib/voz.js'

// Campo de anotar rápido na Caixa de entrada. Enter salva.
// `aoAnotar(item)` roda depois de salvar (fechar a janela, avisar…).
export default function CapturaRapida({ aoAnotar, aoCancelar, autoFocus = true, rotulo = 'ANOTAR NA CAIXA', focarQuando, aoColarLista = null }) {
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)
  const campo = useRef(null)
  const previa = interpretarCaptura(texto)
  const voz = useVoz((frase) => setTexto((t) => `${t.trim() ? `${t.trim()} ` : ''}${frase.replace(/\n+/g, ' ')}`.slice(0, 260)))

  // A janela de captura do Windows é reaproveitada: a cada vez que aparece, foca o campo
  useEffect(() => {
    if (focarQuando === undefined) return
    setErro('')
    campo.current?.focus()
  }, [focarQuando])

  async function salvar(e) {
    e?.preventDefault()
    if (salvando || !previa.titulo) return
    setSalvando(true)
    setErro('')
    try {
      const item = await anotarNaCaixa(texto)
      setTexto('')
      aoAnotar?.(item)
    } catch (err) {
      setErro(err.message)
    } finally {
      setSalvando(false)
      campo.current?.focus()
    }
  }

  return (
    <form className="captura" onSubmit={salvar}>
      <label className="captura-campo">
        <span className="rotulo">{rotulo}</span>
        <input
          ref={campo}
          type="text"
          autoFocus={autoFocus}
          maxLength={260}
          value={texto}
          placeholder="O que pediram? Ex.: Ajustar relatório @Carlos #Gestão !amanhã"
          aria-label="Anotar na caixa de entrada"
          aria-describedby="captura-dica"
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && aoCancelar) {
              e.preventDefault()
              e.stopPropagation()
              aoCancelar()
            }
          }}
        />
      </label>
      <div className="captura-rodape">
        <span id="captura-dica" className="captura-previa">
          {previa.grupo && <span className="etiqueta etiqueta-grupo">◆ {previa.grupo}</span>}
          {previa.pedido_por && <span className="etiqueta etiqueta-pedido">↳ {previa.pedido_por}</span>}
          {previa.dia && <span className="etiqueta etiqueta-azul">SUGERIDO: {previa.dia === 'hoje' ? 'HOJE' : 'AMANHÃ'}</span>}
          {!previa.pedido_por && !previa.dia && !previa.grupo && <span className="texto-fraco">@nome = quem pediu · #grupo · !hoje ou !amanhã = dia sugerido · Enter salva</span>}
        </span>
        <span className="captura-extras">
          {aoColarLista && (
            <button type="button" className="botao-link" onClick={aoColarLista} title="Colar ou ditar várias tarefas de uma vez">
              Colar lista
            </button>
          )}
          {voz.disponivel && (
            <button
              type="button"
              className={`botao ${voz.ouvindo ? 'botao-perigo' : 'botao-contorno'} botao-microfone`}
              aria-pressed={voz.ouvindo}
              aria-label={voz.ouvindo ? 'Parar de ouvir' : 'Ditar por voz'}
              title={voz.ouvindo ? 'Parar de ouvir' : 'Ditar por voz'}
              onClick={() => (voz.ouvindo ? voz.parar() : voz.iniciar({ continuo: false }))}
            >
              {voz.ouvindo ? '■' : '🎤'}
            </button>
          )}
          <button type="submit" className="botao botao-ouro" disabled={salvando || !previa.titulo}>
            {salvando ? 'Anotando…' : 'Anotar'}
          </button>
        </span>
      </div>
      {voz.ouvindo && <p className="texto-fraco captura-ouvindo">{voz.parcial || 'Ouvindo…'}</p>}
      {(erro || voz.erro) && <p className="msg msg-erro" role="alert">{erro || voz.erro}</p>}
    </form>
  )
}
