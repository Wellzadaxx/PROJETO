import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import {
  ativarNotificacoes,
  desativarNotificacoes,
  estadoNotificacoes,
  testarNotificacao
} from '../lib/notificacoes.js'
import { SelectPixel } from './SelectPixel.jsx'
import { emTauri } from '../lib/desktop.js'

const PADRAO = {
  resumo_ativo: true,
  resumo_hora: '08:00',
  sequencia_ativo: true,
  sequencia_hora: '20:00',
  diarias_ativo: true,
  diarias_antes_min: 30,
  cronometro_ativo: true,
  cronometro_horas: 2,
  lembretes_ativo: true
}

const TEXTO_ESTADO = {
  ativadas: { texto: 'Ativadas neste aparelho', classe: 'texto-azul' },
  desativadas: { texto: 'Desativadas neste aparelho', classe: 'texto-fraco' },
  bloqueadas: { texto: 'Bloqueadas pelo navegador', classe: 'texto-brasa' },
  'sem-suporte': { texto: 'Este navegador não recebe notificações', classe: 'texto-fraco' },
  'instalar-ios': { texto: 'No iPhone, instale o app na tela de início primeiro', classe: 'texto-brasa' },
  tauri: { texto: 'No programa de PC, as notificações chegam pelo Chrome: abra o site no Chrome uma vez e ative por lá', classe: 'texto-fraco' }
}

const hora = (t) => (t ? t.slice(0, 5) : '')

function Linha({ ativo, aoAlternar, rotulo, children }) {
  return (
    <div className="pref-linha">
      <label className="toggle toggle-azul pref-toggle">
        <input type="checkbox" className="check-pixel" checked={ativo} onChange={(e) => aoAlternar(e.target.checked)} />
        {rotulo}
      </label>
      <div className="pref-detalhe">{children}</div>
    </div>
  )
}

// Ativar notificações neste aparelho e escolher quais lembretes receber.
export default function PainelNotificacoes({ avisar }) {
  const [estado, setEstado] = useState('desativadas')
  const [prefs, setPrefs] = useState(PADRAO)
  const [ocupado, setOcupado] = useState(false)

  const atualizarEstado = useCallback(async () => setEstado(emTauri ? 'tauri' : await estadoNotificacoes()), [])

  useEffect(() => {
    atualizarEstado()
    supabase
      .from('preferencias')
      .select('*')
      .maybeSingle()
      .then(({ data }) => {
        if (data) setPrefs({ ...PADRAO, ...data, resumo_hora: hora(data.resumo_hora), sequencia_hora: hora(data.sequencia_hora) })
      })
  }, [atualizarEstado])

  async function mudar(campo, valor) {
    const anteriores = prefs
    const novas = { ...prefs, [campo]: valor }
    setPrefs(novas)
    const { user_id: _ignorado, ...campos } = novas
    const { error } = await supabase.from('preferencias').upsert(campos)
    if (error) {
      setPrefs(anteriores)
      avisar(navigator.onLine ? `Não consegui salvar: ${error.message}` : 'Sem internet: as preferências precisam de conexão para salvar.', 'erro')
    }
  }

  async function executar(fn, mensagem) {
    setOcupado(true)
    try {
      const resultado = await fn()
      if (mensagem) avisar(typeof mensagem === 'function' ? mensagem(resultado) : mensagem)
    } catch (e) {
      avisar(e.message, 'erro')
    } finally {
      setOcupado(false)
      atualizarEstado()
    }
  }

  const info = TEXTO_ESTADO[estado]

  return (
    <section className="painel painel-largo" aria-labelledby="titulo-notificacoes">
      <h2 id="titulo-notificacoes" className="painel-titulo">NOTIFICAÇÕES</h2>
      <div className="notif-topo">
        <span className={info.classe}>{info.texto}</span>
        <div className="notif-botoes">
          {estado === 'desativadas' && (
            <button type="button" className="botao botao-ouro" disabled={ocupado} onClick={() => executar(ativarNotificacoes, 'Notificações ativadas neste aparelho.')}>
              Ativar neste aparelho
            </button>
          )}
          {estado === 'ativadas' && (
            <>
              <button
                type="button"
                className="botao botao-azul"
                disabled={ocupado}
                onClick={() =>
                  executar(testarNotificacao, (r) =>
                    r?.enviados > 0
                      ? `Teste enviado para ${r.enviados} ${r.enviados === 1 ? 'aparelho' : 'aparelhos'}. Deve chegar em alguns segundos.`
                      : 'Nenhum aparelho recebeu o teste. Tente desativar e ativar de novo.'
                  )
                }
              >
                Enviar teste
              </button>
              <button type="button" className="botao botao-contorno" disabled={ocupado} onClick={() => executar(desativarNotificacoes, 'Notificações desativadas neste aparelho.')}>
                Desativar
              </button>
            </>
          )}
        </div>
      </div>
      <p className="texto-fraco painel-nota">
        Ative em cada aparelho onde quer receber (PC e celular). Os lembretes chegam mesmo com o app fechado e são conferidos a cada 5 minutos.
      </p>

      <div className="prefs">
        <Linha ativo={prefs.resumo_ativo} aoAlternar={(v) => mudar('resumo_ativo', v)} rotulo="RESUMO DA MANHÃ">
          <label>
            às <input type="time" className="pref-hora" value={prefs.resumo_hora} onChange={(e) => e.target.value && mudar('resumo_hora', e.target.value)} />
          </label>
        </Linha>
        <Linha ativo={prefs.diarias_ativo} aoAlternar={(v) => mudar('diarias_ativo', v)} rotulo="MISSÕES DIÁRIAS">
          <span>avisar</span>
          <SelectPixel value={String(prefs.diarias_antes_min)} onChange={(v) => mudar('diarias_antes_min', Number(v))} aria-label="Minutos antes do horário limite">
            {[15, 30, 60, 120].map((m) => (
              <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60}h`}</option>
            ))}
          </SelectPixel>
          <span>antes do horário limite</span>
        </Linha>
        <Linha ativo={prefs.lembretes_ativo} aoAlternar={(v) => mudar('lembretes_ativo', v)} rotulo="LEMBRETES DAS MISSÕES">
          <span>no dia e hora marcados em "Lembrar em" (na edição da missão)</span>
        </Linha>
        <Linha ativo={prefs.sequencia_ativo} aoAlternar={(v) => mudar('sequencia_ativo', v)} rotulo="SEQUÊNCIA EM RISCO">
          <label>
            às <input type="time" className="pref-hora" value={prefs.sequencia_hora} onChange={(e) => e.target.value && mudar('sequencia_hora', e.target.value)} />
          </label>
          <span>se nada foi concluído no dia</span>
        </Linha>
        <Linha ativo={prefs.cronometro_ativo} aoAlternar={(v) => mudar('cronometro_ativo', v)} rotulo="CRONÔMETRO ESQUECIDO">
          <span>depois de</span>
          <SelectPixel value={String(prefs.cronometro_horas)} onChange={(v) => mudar('cronometro_horas', Number(v))} aria-label="Horas com o cronômetro ligado">
            {[1, 2, 3, 4, 6].map((h) => (
              <option key={h} value={h}>{h}h</option>
            ))}
          </SelectPixel>
          <span>ligado</span>
        </Linha>
      </div>
    </section>
  )
}
