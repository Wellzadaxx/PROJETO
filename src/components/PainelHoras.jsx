import { useState } from 'react'
import { formatarMin, horasDaSemana, salvarHorasDia, tempoTipico, useEstimativas } from '../lib/estimativa.js'
import { SelectPixel } from './SelectPixel.jsx'
import { useExpediente } from '../lib/agenda.js'

const DIAS = [
  [1, 'Seg'],
  [2, 'Ter'],
  [3, 'Qua'],
  [4, 'Qui'],
  [5, 'Sex'],
  [6, 'Sáb'],
  [0, 'Dom']
]
const OPCOES = Array.from({ length: 25 }, (_, i) => i * 30) // 0 a 12h, de 30 em 30 min

// Horas de trabalho por dia da semana (para o aviso de dia cheio) + tempo típico por rank
export default function PainelHoras({ avisar, planejamento = null }) {
  useEstimativas()
  const horas = horasDaSemana()
  const expediente = useExpediente()

  async function mudarExpediente(campos) {
    setSalvando(true)
    try {
      await expediente.salvar(campos)
      avisar('Expediente atualizado.')
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }
  const [salvando, setSalvando] = useState(false)

  async function mudar(dow, valor) {
    const novas = [...horas]
    novas[dow] = valor
    setSalvando(true)
    const erro = await salvarHorasDia(novas)
    setSalvando(false)
    avisar(erro ? (navigator.onLine ? erro : 'Sem internet: as horas precisam de conexão para salvar.') : 'Horas do dia atualizadas.', erro ? 'erro' : 'sucesso')
  }

  async function mudarPlanejar(campos) {
    setSalvando(true)
    try {
      await planejamento.salvarPrefs(campos)
      avisar('Lembrete de planejar o dia atualizado.')
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  const total = horas.reduce((s, v) => s + v, 0)
  return (
    <section className="painel" aria-labelledby="titulo-horas">
      <h2 id="titulo-horas" className="painel-titulo">HORAS DE TRABALHO</h2>
      <p className="texto-suave painel-nota">
        Quanto tempo você tem por dia para missões. Quando o planejado passa disso, o app avisa (não bloqueia). Total na semana: {formatarMin(total)}.
      </p>
      <div className="horas-semana">
        {DIAS.map(([dow, nome]) => (
          <label key={dow} className="campo campo-hora-dia">
            <span className="rotulo">{nome.toUpperCase()}</span>
            <SelectPixel value={horas[dow]} disabled={salvando} aria-label={`Horas de ${nome}`} onChange={(v) => mudar(dow, Number(v))}>
              {[...new Set([...OPCOES, horas[dow]])].sort((a, b) => a - b).map((m) => (
                <option key={m} value={m}>
                  {m === 0 ? 'Folga' : formatarMin(m)}
                </option>
              ))}
            </SelectPixel>
          </label>
        ))}
      </div>
      <div className="expediente-campos">
        <label className="campo">
          <span className="rotulo">COMEÇO DO EXPEDIENTE</span>
          <input type="time" value={expediente.expediente_inicio} disabled={salvando} onChange={(e) => e.target.value && mudarExpediente({ expediente_inicio: e.target.value })} />
        </label>
        <label className="campo">
          <span className="rotulo">ALMOÇO ÀS</span>
          <input type="time" value={expediente.almoco_inicio} disabled={salvando} onChange={(e) => e.target.value && mudarExpediente({ almoco_inicio: e.target.value })} />
        </label>
        <label className="campo">
          <span className="rotulo">ALMOÇO DURA</span>
          <SelectPixel value={expediente.almoco_min} disabled={salvando} aria-label="Duração do almoço" onChange={(v) => mudarExpediente({ almoco_min: Number(v) })}>
            {[0, 30, 45, 60, 90, 120].map((m) => (
              <option key={m} value={m}>
                {m === 0 ? 'Sem pausa' : formatarMin(m)}
              </option>
            ))}
          </SelectPixel>
        </label>
      </div>
      {planejamento && (
        <div className="diario-lembrete">
          <label className="toggle toggle-azul pref-toggle">
            <input
              type="checkbox"
              className="check-pixel"
              checked={planejamento.prefs.planejar_ativo}
              disabled={salvando}
              onChange={(e) => mudarPlanejar({ planejar_ativo: e.target.checked })}
            />
            Lembrar de planejar o dia às
          </label>
          <input
            type="time"
            className="diario-hora"
            aria-label="Horário do lembrete de planejar o dia"
            value={planejamento.prefs.planejar_hora}
            disabled={salvando || !planejamento.prefs.planejar_ativo}
            onChange={(e) => e.target.value && mudarPlanejar({ planejar_hora: e.target.value })}
          />
        </div>
      )}
      <p className="texto-fraco painel-nota">
        Sem estimativa, a missão conta pelo tempo típico do rank (a mediana das suas últimas missões): S {formatarMin(tempoTipico('S'))} · A{' '}
        {formatarMin(tempoTipico('A'))} · B {formatarMin(tempoTipico('B'))} · C {formatarMin(tempoTipico('C'))}.
      </p>
    </section>
  )
}
