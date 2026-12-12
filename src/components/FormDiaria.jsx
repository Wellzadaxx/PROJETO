import { useState } from 'react'
import { DIAS_SEMANA } from '../lib/contextos.js'
import { SelectContexto, SelectRank } from './SelectPixel.jsx'

const VAZIA = {
  titulo: '',
  rank: 'C',
  contexto: '',
  importante: true,
  urgente: false,
  dias_semana: [0, 1, 2, 3, 4, 5, 6],
  horario_limite: ''
}

// Formulário para criar ou editar uma Missão Diária.
// `validar(dados)` pode devolver uma mensagem de erro (ex.: limite de Diárias no dia).
export default function FormDiaria({ inicial, aoSalvar, aoCancelar, validar }) {
  const [dados, setDados] = useState(() =>
    inicial
      ? {
          ...VAZIA,
          ...inicial,
          contexto: inicial.contexto ?? '',
          horario_limite: inicial.horario_limite ? inicial.horario_limite.slice(0, 5) : ''
        }
      : VAZIA
  )
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')
  const mudar = (campo, valor) => setDados((d) => ({ ...d, [campo]: valor }))

  function alternarDia(valor) {
    setDados((d) => ({
      ...d,
      dias_semana: d.dias_semana.includes(valor) ? d.dias_semana.filter((v) => v !== valor) : [...d.dias_semana, valor]
    }))
  }

  async function enviar(e) {
    e.preventDefault()
    const titulo = dados.titulo.trim()
    if (!titulo) return
    if (dados.dias_semana.length === 0) {
      setErro('Escolha pelo menos um dia da semana.')
      return
    }
    const problema = validar?.(dados)
    if (problema) {
      setErro(problema)
      return
    }
    setErro('')
    setEnviando(true)
    const ok = await aoSalvar({
      titulo,
      rank: dados.rank,
      contexto: dados.contexto || null,
      importante: dados.importante,
      urgente: dados.urgente,
      dias_semana: [...dados.dias_semana].sort((a, b) => a - b),
      horario_limite: dados.horario_limite || null
    })
    setEnviando(false)
    if (ok !== false && !inicial) setDados((d) => ({ ...VAZIA, rank: d.rank, contexto: d.contexto }))
  }

  return (
    <form className="form-diaria moldura-fina" onSubmit={enviar}>
      <label className="campo campo-largo">
        <span className="rotulo">{inicial ? 'EDITAR MISSÃO DIÁRIA' : 'NOVA MISSÃO DIÁRIA'}</span>
        <input
          type="text"
          placeholder="Ex.: Estudar Python 1h"
          maxLength={200}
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
        <span className="rotulo">ATÉ QUE HORAS (OPCIONAL)</span>
        <input type="time" value={dados.horario_limite} onChange={(e) => mudar('horario_limite', e.target.value)} />
      </label>
      <fieldset className="campo dias-semana">
        <legend className="rotulo">DIAS</legend>
        <div className="dias-botoes">
          {DIAS_SEMANA.map((d) => {
            const ativo = dados.dias_semana.includes(d.valor)
            return (
              <button
                key={d.valor}
                type="button"
                className={`dia ${ativo ? 'dia-ativo' : ''}`}
                aria-pressed={ativo}
                aria-label={d.nome}
                title={d.nome}
                onClick={() => alternarDia(d.valor)}
              >
                {d.curto}
              </button>
            )
          })}
        </div>
      </fieldset>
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
      {erro && <p className="msg msg-erro campo-largo" role="alert">{erro}</p>}
      <div className="form-diaria-botoes">
        {aoCancelar && (
          <button type="button" className="botao botao-contorno" onClick={aoCancelar}>
            Cancelar
          </button>
        )}
        <button type="submit" className="botao botao-ouro" disabled={enviando || !dados.titulo.trim()}>
          {enviando ? 'Salvando…' : inicial ? 'Salvar' : 'Criar diária'}
        </button>
      </div>
    </form>
  )
}
