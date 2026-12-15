import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase.js'
import Login from './components/Login.jsx'
import Hoje from './components/Hoje.jsx'
import Widget from './components/Widget.jsx'
import { abrirAppPrincipal, arrastarJanela, modoCaptura, modoWidget, redimensionarWidget } from './lib/desktop.js'
import IconeWidget from './components/IconeWidget.jsx'
import JanelaCaptura from './components/JanelaCaptura.jsx'

// Lê a última conta conectada salva pelo Supabase neste aparelho
function sessaoSalva() {
  try {
    const chave = Object.keys(localStorage).find((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
    const salvo = chave ? JSON.parse(localStorage.getItem(chave)) : null
    return salvo?.user ? { user: salvo.user, offline: true } : null
  } catch {
    return null
  }
}

export default function App() {
  const [sessao, setSessao] = useState(undefined) // undefined = carregando

  // Programa de Windows sem conta conectada: o assistente fica só no ícone
  useEffect(() => {
    if (!modoWidget || sessao) return
    document.body.classList.add('corpo-widget')
    redimensionarWidget('icone').catch(() => {})
  }, [sessao])

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) return setSessao(data.session)
      // Sem internet o login não consegue ser renovado: usa a conta salva no aparelho
      if (!navigator.onLine) {
        const salvo = sessaoSalva()
        if (salvo) return setSessao(salvo)
      }
      setSessao(null)
    })
    const { data } = supabase.auth.onAuthStateChange((evento, novaSessao) => {
      if (!novaSessao && evento !== 'SIGNED_OUT' && !navigator.onLine) return
      setSessao(novaSessao)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (sessao === undefined) {
    return <div className="tela-carregando">Carregando…</div>
  }

  // Janela de anotar rápido no programa de PC
  if (modoCaptura) return <JanelaCaptura conectado={Boolean(sessao)} />

  // Janela do assistente no programa de PC
  if (modoWidget) {
    return sessao ? (
      <Widget />
    ) : (
      <IconeWidget aoAbrir={abrirAppPrincipal} aoArrastar={arrastarJanela} rotulo="Entrar no Diário de Missões" />
    )
  }

  return sessao ? <Hoje usuario={sessao.user} /> : <Login />
}
