import { useEffect, useRef, useState } from 'react'
import { rotuloDia, sugestaoDoDia, textoDoDia } from '../lib/diario.js'
import { copiarTexto } from '../lib/pedidoPor.js'
import { hojeISO } from '../lib/tempo.js'

// Escrever (ou editar) o diário de bordo de um dia. "O que fiz" vem preenchido
// com as missões concluídas e o tempo de foco do dia, para você completar.
export default function DialogoDiario({ dia = hojeISO(), entrada, missoesLocais, aoSalvar, aoFechar, fechamento = null }) {
  const [movidas, setMovidas] = useState(false)
  const dialogo = useRef(null)
  const [fiz, setFiz] = useState(entrada?.fiz ?? '')
  const [travei, setTravei] = useState(entrada?.travei ?? '')
  const [amanha, setAmanha] = useState(entrada?.amanha ?? '')
  const [sugerido, setSugerido] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [copiado, setCopiado] = useState(false)

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  // Entrada nova: sugere o "O que fiz"
  useEffect(() => {
    if (entrada?.fiz) return
    let vivo = true
    sugestaoDoDia(dia, missoesLocais)
      .then((texto) => {
        if (!vivo || !texto) return
        setFiz((atual) => {
          if (atual.trim()) return atual
          setSugerido(true)
          return texto
        })
      })
      .catch(() => {})
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dia])

  async function salvar(e) {
    e.preventDefault()
    setSalvando(true)
    setErro('')
    try {
      await aoSalvar(dia, { fiz, travei, amanha })
      dialogo.current.close()
    } catch (err) {
      setErro(err.message)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura dialogo-diario" onClose={aoFechar} aria-labelledby="titulo-diario">
      <form className="dialogo-form" onSubmit={salvar}>
        <h2 id="titulo-diario" className="dialogo-titulo">
          Diário de bordo <span className="contador">{dia === hojeISO() ? 'hoje' : rotuloDia(dia)}</span>
        </h2>
        <p className="texto-suave">Menos de um minuto: tudo é opcional. {entrada ? '' : 'A primeira entrada do dia dá +5 XP.'}</p>
        {fechamento && dia === hojeISO() && fechamento.total > 0 && (
          <div className="diario-fechamento">
            <span>
              <strong>
                {fechamento.concluidas} de {fechamento.total}
              </strong>{' '}
              missões do dia concluídas
              {fechamento.sobraram.length > 0 && !movidas && ` · ${fechamento.sobraram.length} ${fechamento.sobraram.length === 1 ? 'sobrou' : 'sobraram'}`}
            </span>
            {fechamento.sobraram.length > 0 && !movidas && (
              <button
                type="button"
                className="botao botao-contorno botao-pequeno"
                title={fechamento.sobraram.map((m) => m.titulo).join('\n')}
                onClick={async () => {
                  if (await fechamento.aoMoverSobra()) setMovidas(true)
                }}
              >
                Mandar {fechamento.sobraram.length === 1 ? 'a que sobrou' : `as ${fechamento.sobraram.length}`} para amanhã
              </button>
            )}
            {movidas && <span className="texto-fraco">Movidas para amanhã.</span>}
          </div>
        )}
        <label className="campo">
          <span className="rotulo">O QUE FIZ</span>
          <textarea rows={5} maxLength={4000} value={fiz} onChange={(e) => setFiz(e.target.value)} placeholder="O que andou hoje?" />
          {sugerido && <span className="texto-fraco campo-nota">Preenchido com as missões concluídas e o foco do dia. Complete ou corrija.</span>}
        </label>
        <label className="campo">
          <span className="rotulo">ONDE TRAVEI</span>
          <textarea rows={2} maxLength={2000} value={travei} onChange={(e) => setTravei(e.target.value)} placeholder="Algo que atrasou, faltou informação, ficou confuso…" />
        </label>
        <label className="campo">
          <span className="rotulo">AMANHÃ COMEÇO POR</span>
          <input type="text" maxLength={500} value={amanha} onChange={(e) => setAmanha(e.target.value)} placeholder="Aparece no topo da tela Hoje amanhã" />
        </label>
        {erro && <p className="msg msg-erro" role="alert">{erro}</p>}
        <div className="dialogo-botoes">
          <button
            type="button"
            className="botao botao-contorno"
            disabled={!fiz.trim() && !travei.trim() && !amanha.trim()}
            onClick={async () => {
              setCopiado(await copiarTexto(textoDoDia({ dia, fiz, travei, amanha })))
              setTimeout(() => setCopiado(false), 2500)
            }}
          >
            {copiado ? 'Copiado!' : 'Copiar resumo'}
          </button>
          <span className="espaco" />
          <button type="button" className="botao botao-contorno" onClick={() => dialogo.current.close()}>
            Cancelar
          </button>
          <button type="submit" className="botao botao-ouro" disabled={salvando || (!fiz.trim() && !travei.trim() && !amanha.trim())}>
            {salvando ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
