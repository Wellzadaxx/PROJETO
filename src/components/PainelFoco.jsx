import { useState } from 'react'
import { CONTEXTOS } from '../lib/contextos.js'
import { formatarDuracao } from '../lib/tempo.js'
import { OPCOES_FOCO, OPCOES_PAUSA, OPCOES_PAUSA_LONGA } from '../lib/foco.js'
import { SelectPixel } from './SelectPixel.jsx'

// Horas de foco na semana por contexto + ajustes do ciclo de foco
// parte: 'tudo' | 'registro' (só as horas) | 'ajustes' (só o ciclo de foco)
export default function PainelFoco({ focoSemana, foco, avisar, parte = 'tudo' }) {
  const [salvando, setSalvando] = useState(false)
  const prefs = foco.prefs
  const maxSeg = Math.max(1, ...CONTEXTOS.map((c) => focoSemana[c]?.seg ?? 0))
  const totalSeg = Object.values(focoSemana).reduce((s, v) => s + (v?.seg ?? 0), 0)
  const totalFocos = Object.values(focoSemana).reduce((s, v) => s + (v?.focos ?? 0), 0)

  async function mudar(campo, valor) {
    setSalvando(true)
    try {
      await foco.salvarPrefs({ [campo]: valor })
      avisar('Modo foco atualizado.')
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setSalvando(false)
    }
  }

  const seletor = (campo, rotulo, opcoes) => (
    <label className="campo campo-foco">
      <span className="rotulo">{rotulo}</span>
      <SelectPixel value={prefs[campo]} disabled={salvando} aria-label={rotulo} onChange={(v) => mudar(campo, Number(v))}>
        {[...new Set([...opcoes, prefs[campo]])].sort((a, b) => a - b).map((n) => (
          <option key={n} value={n}>{n} min</option>
        ))}
      </SelectPixel>
    </label>
  )

  return (
    <section className="painel" aria-labelledby="titulo-foco">
      <h2 id="titulo-foco" className="painel-titulo">{parte === 'ajustes' ? 'CICLO DE FOCO' : 'FOCO NA SEMANA'}</h2>
      {parte !== 'ajustes' && (
      <>
      {CONTEXTOS.map((c) => {
        const v = focoSemana[c]
        return (
          <div key={c} className="horas-linha">
            <span>{c}</span>
            <div className="horas-trilho"><div className="horas-barra horas-barra-foco" style={{ width: `${Math.round(((v?.seg ?? 0) / maxSeg) * 100)}%` }} /></div>
            <span className="horas-valor">{!v?.seg ? '-' : v.seg < 60 ? '< 1 min' : formatarDuracao(v.seg)}</span>
          </div>
        )
      })}
      <p className="texto-fraco painel-nota">
        {totalFocos > 0
          ? `${totalFocos} ${totalFocos === 1 ? 'foco completo' : 'focos completos'} desde segunda · ${formatarDuracao(totalSeg)} em foco.`
          : 'Nenhum foco nesta semana ainda. Use "Focar" numa missão.'}
      </p>

      </>
      )}
      {parte !== 'registro' && (
      <>
      {parte === 'tudo' && <h3 className="rotulo foco-ajustes-titulo">CICLO DE FOCO</h3>}
      <div className="foco-ajustes">
        {seletor('foco_min', 'FOCO', OPCOES_FOCO)}
        {seletor('pausa_min', 'PAUSA', OPCOES_PAUSA)}
        {seletor('pausa_longa_min', 'PAUSA LONGA', OPCOES_PAUSA_LONGA)}
        <label className="campo campo-foco">
          <span className="rotulo">PAUSA LONGA A CADA</span>
          <SelectPixel value={prefs.foco_ciclos} disabled={salvando} aria-label="Pausa longa a cada" onChange={(v) => mudar('foco_ciclos', Number(v))}>
            {[2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>{n} focos</option>
            ))}
          </SelectPixel>
        </label>
      </div>
      <label className="toggle toggle-azul pref-toggle foco-som">
        <input type="checkbox" className="check-pixel" checked={prefs.foco_som} disabled={salvando} onChange={(e) => mudar('foco_som', e.target.checked)} />
        Tocar um som no fim do foco e da pausa
      </label>
      <p className="texto-fraco painel-nota">Foco completo de 10 min ou mais dá XP no atributo do contexto da missão (25 min = +5 XP).</p>
      </>
      )}
    </section>
  )
}
