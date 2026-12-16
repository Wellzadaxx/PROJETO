import { useState } from 'react'
import { SelectContexto, SelectPixel, SelectRank } from './SelectPixel.jsx'
import { OPCOES_ESTIMATIVA, formatarMin, tempoTipico } from '../lib/estimativa.js'
import { useGruposUsados, useNomesPedidoPor } from '../lib/pedidoPor.js'

const INICIAL = { titulo: '', rank: 'C', contexto: '', emergencia: false, importante: true, urgente: false, prazo: '', pedido_por: '', grupo: '', estimativa_min: '' }

// `comPrazo` mostra o campo de prazo; `semEmergencia` esconde a opção Emergência (ex.: no Quadro).
export default function NovaMissao({ aoAdicionar, autoFocus = false, className = '', rotulo = 'NOVA MISSÃO', textoBotao = 'Adicionar', comPrazo = false, comPedido = false, semEmergencia = false, idTitulo }) {
  const [dados, setDados] = useState(INICIAL)
  const [enviando, setEnviando] = useState(false)
  const nomes = useNomesPedidoPor()
  const grupos = useGruposUsados()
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
    // Rank, contexto e grupo ficam para a próxima (várias tarefas do mesmo grupo seguidas)
    const limpar = () => setDados((d) => ({ ...INICIAL, rank: d.rank, contexto: d.contexto, grupo: d.grupo }))
    const ok = await aoAdicionar({ ...dados, titulo }, limpar)
    setEnviando(false)
    if (ok !== false) limpar()
  }

  return (
    <form className={`nova-missao moldura-fina ${className}`} onSubmit={enviar}>
      <label className="campo campo-largo">
        <span className="rotulo">{rotulo}</span>
        <input
          type="text"
          id={idTitulo}
          placeholder="O que precisa ser feito?"
          maxLength={200}
          autoFocus={autoFocus}
          value={dados.titulo}
          onChange={(e) => mudar('titulo', e.target.value)}
        />
      </label>
      <label className="campo">
        <span className="rotulo">RANK</span>
        <SelectRank value={dados.rank} onChange={(v) => mudar('rank', v)} />
      </label>
      <label className="campo">
        <span className="rotulo">CONTEXTO</span>
        <SelectContexto value={dados.contexto} onChange={(v) => mudar('contexto', v)} />
      </label>
      <label className="campo">
        <span className="rotulo">TEMPO</span>
        <SelectPixel value={String(dados.estimativa_min)} aria-label="Estimativa de tempo" onChange={(v) => mudar('estimativa_min', v ? Number(v) : '')}>
          <option value="">Auto (~{formatarMin(tempoTipico(dados.rank))})</option>
          {OPCOES_ESTIMATIVA.map((m) => (
            <option key={m} value={m}>
              {formatarMin(m)}
            </option>
          ))}
        </SelectPixel>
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
      <label className="campo">
        <span className="rotulo">GRUPO</span>
        <input type="text" maxLength={40} list="grupos-novo" placeholder="Opcional" value={dados.grupo} onChange={(e) => mudar('grupo', e.target.value)} />
        <datalist id="grupos-novo">
          {grupos.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
      </label>
      {comPrazo && (
        <label className="campo">
          <span className="rotulo">PRAZO (OPCIONAL)</span>
          <input type="date" value={dados.prazo} onChange={(e) => mudar('prazo', e.target.value)} />
        </label>
      )}
      {comPedido && (
        <label className="campo">
          <span className="rotulo">PEDIDO POR (OPCIONAL)</span>
          <input type="text" maxLength={60} list="nomes-pedido-novo" placeholder="Quem pediu?" value={dados.pedido_por} onChange={(e) => mudar('pedido_por', e.target.value)} />
          <datalist id="nomes-pedido-novo">
            {nomes.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </label>
      )}
      {!semEmergencia && (
      <div className="campo">
        <span className="rotulo">TIPO</span>
        <label className="toggle toggle-emergencia">
          <input type="checkbox" className="check-pixel" checked={dados.emergencia} onChange={(e) => marcarEmergencia(e.target.checked)} />
          EMERGÊNCIA
        </label>
      </div>
      )}
      <button type="submit" className="botao botao-ouro" disabled={enviando || !dados.titulo.trim()}>
        {enviando ? 'Adicionando…' : textoBotao}
      </button>
    </form>
  )
}
