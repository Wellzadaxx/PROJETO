import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase.js'
import Login from './components/Login.jsx'
import Hoje from './components/Hoje.jsx'
import Widget from './components/Widget.jsx'
import { abrirAppPrincipal, modoWidget } from './lib/desktop.js'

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

  // Janela do assistente no programa de PC
  if (modoWidget) {
    return sessao ? (
      <Widget />
    ) : (
      <div className="widget moldura widget-sem-login">
        <span className="rotulo">ASSISTENTE</span>
        <p>Entre na sua conta pelo app completo.</p>
        <button type="button" className="botao botao-ouro" onClick={abrirAppPrincipal}>Abrir app</button>
      </div>
    )
  }

  return sessao ? <Hoje usuario={sessao.user} /> : <Login />
}
