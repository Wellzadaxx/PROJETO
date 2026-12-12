import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase.js'
import Login from './components/Login.jsx'
import Hoje from './components/Hoje.jsx'

export default function App() {
  const [sessao, setSessao] = useState(undefined) // undefined = carregando

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSessao(data.session))
    const { data } = supabase.auth.onAuthStateChange((_evento, novaSessao) => {
      setSessao(novaSessao)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (sessao === undefined) {
    return <div className="tela-carregando">Carregando…</div>
  }

  return sessao ? <Hoje usuario={sessao.user} /> : <Login />
}
