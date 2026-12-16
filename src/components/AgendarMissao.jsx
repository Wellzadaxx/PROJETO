import { useEffect, useRef, useState } from 'react'
import { LIMITES, cabeNoDia } from '../lib/prioridade.js'
import { amanhaISO, hojeISO, juntarDataHora, nomeDoDia, nomeDoDiaFrase } from '../lib/tempo.js'
import Limites from './Limites.jsx'
import { minutosDaMissao } from '../lib/estimativa.js'
import Rank from './Rank.jsx'

// Janela para tirar uma missão do Quadro e marcar dia (e, se quiser, hora).
// `usoDe(data)` devolve o uso do limite do dia daquele dia, sem contar a própria missão.
export default function AgendarMissao({ missao, usoDe, aoAgendar, aoFechar }) {
  const dialogo = useRef(null)
  const [data, setData] = useState(missao.data_planejada ?? '')
  const [hora, setHora] = useState(missao.hora_planejada ? missao.hora_planejada.slice(0, 5) : '')
  const [avisar, setAvisar] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const el = dialogo.current
    el.showModal()
    return () => el.open && el.close()
  }, [])

  const hoje = hojeISO()
  const amanha = amanhaISO()
  const uso = data ? usoDe(data) : null
  const cabe = !uso || cabeNoDia(missao.rank, missao.emergencia, uso)
  const momento = juntarDataHora(data, hora)
  const horarioPassou = momento && new Date(momento) <= new Date()

  async function confirmar(e) {
    e.preventDefault()
    if (!data || !cabe) return
    setSalvando(true)
    setErro('')
    const resultado = await aoAgendar({
      data,
      hora: hora || null,
      lembrar_em: avisar && momento && !horarioPassou ? new Date(momento).toISOString() : null
    })
    setSalvando(false)
    if (typeof resultado === 'string') setErro(resultado)
    else if (resultado !== false) aoFechar()
  }

  return (
    <dialog ref={dialogo} className="dialogo moldura" onClose={aoFechar} aria-labelledby="agendar-titulo">
      <form onSubmit={confirmar} className="dialogo-form">
        <h2 id="agendar-titulo" className="dialogo-titulo">Agendar missão</h2>
        <div className="agendar-missao">
          <Rank rank={missao.rank} />
          <span className="missao-titulo">{missao.titulo}</span>
        </div>

        <div className="campo">
          <span className="rotulo">DIA</span>
          <div className="agendar-dias">
            <button type="button" className={`filtro ${data === hoje ? 'filtro-ativo' : ''}`} aria-pressed={data === hoje} onClick={() => setData(hoje)}>
              Hoje
            </button>
            <button type="button" className={`filtro ${data === amanha ? 'filtro-ativo' : ''}`} aria-pressed={data === amanha} onClick={() => setData(amanha)}>
              Amanhã
            </button>
            <input type="date" aria-label="Escolher outro dia" min={hoje} value={data} onChange={(e) => setData(e.target.value)} />
          </div>
        </div>

        <div className="linha-campos">
          <label className="campo">
            <span className="rotulo">HORA (OPCIONAL)</span>
            <input type="time" value={hora} onChange={(e) => setHora(e.target.value)} />
          </label>
          <label className={`toggle toggle-azul agendar-aviso ${hora ? '' : 'toggle-desligado'}`}>
            <input type="checkbox" className="check-pixel" checked={avisar && !!hora} disabled={!hora} onChange={(e) => setAvisar(e.target.checked)} />
            AVISAR NO HORÁRIO
          </label>
        </div>
        {hora && avisar && horarioPassou && <p className="texto-suave agendar-nota">Esse horário já passou hoje, então não haverá aviso.</p>}

        {data && (
          <div className="agendar-limite">
            <span className="rotulo">{nomeDoDia(data).toUpperCase()} · VAGAS</span>
            <Limites uso={uso} destaque={missao.rank} rotulo={`Limite de missões por rank em ${nomeDoDia(data)}`} dia={data} minExtra={minutosDaMissao(missao)} />
            {!cabe && (
              <p className="msg msg-erro" role="alert">
                {nomeDoDiaFrase(data)} já está cheio no rank {missao.rank} ({uso[missao.rank]}/{LIMITES[missao.rank]}). Escolha outro dia ou mude o rank da missão.
              </p>
            )}
          </div>
        )}

        {erro && <p className="msg msg-erro" role="alert">{erro}</p>}
        <div className="dialogo-botoes">
          <span className="espaco" />
          <button type="button" className="botao botao-contorno" onClick={() => dialogo.current.close()}>
            Cancelar
          </button>
          <button type="submit" className="botao botao-ouro" disabled={salvando || !data || !cabe}>
            {salvando ? 'Agendando…' : 'Agendar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
