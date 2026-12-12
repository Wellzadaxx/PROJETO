// Função de envio dos lembretes (Supabase Edge Function).
//
// Dois jeitos de chamar:
// 1. Agendador do banco (a cada 5 min), com o cabeçalho x-segredo: envia os lembretes que estão na hora.
// 2. App, com a pessoa logada: envia uma notificação de teste para os aparelhos dela.
//
// As chaves VAPID (que assinam as notificações) são criadas aqui na primeira vez e
// guardadas no cofre (Vault) do banco. A chave privada nunca sai do servidor.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false }
})

async function lerSegredo(nome: string): Promise<string | null> {
  const { data, error } = await admin.rpc('ler_segredo', { p_nome: nome })
  if (error) throw error
  return data
}

let vapidPronto = false
async function prepararVapid() {
  if (vapidPronto) return
  let publica = await lerSegredo('vapid_publica')
  let privada = await lerSegredo('vapid_privada')
  if (!publica || !privada) {
    const chaves = webpush.generateVAPIDKeys()
    const r1 = await admin.rpc('guardar_segredo', { p_nome: 'vapid_privada', p_valor: chaves.privateKey })
    const r2 = await admin.rpc('guardar_segredo', { p_nome: 'vapid_publica', p_valor: chaves.publicKey })
    if (r1.error || r2.error) {
      // Outra execução criou ao mesmo tempo: usa as que ficaram guardadas
      publica = await lerSegredo('vapid_publica')
      privada = await lerSegredo('vapid_privada')
    } else {
      publica = chaves.publicKey
      privada = chaves.privateKey
    }
  }
  webpush.setVapidDetails('https://wellzadaxx.github.io/PROJETO/', publica!, privada!)
  vapidPronto = true
}

type Aviso = { titulo: string; corpo: string; url: string; tag: string }

async function enviarPara(userId: string, aviso: Aviso) {
  const { data: inscricoes, error } = await admin
    .from('push_inscricoes')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', userId)
  if (error) throw error
  let enviados = 0
  let falhas = 0
  for (const i of inscricoes ?? []) {
    try {
      await webpush.sendNotification(
        { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } },
        JSON.stringify(aviso),
        { TTL: 60 * 60, urgency: 'normal' }
      )
      enviados += 1
    } catch (e) {
      falhas += 1
      const status = (e as { statusCode?: number }).statusCode
      // Aparelho que cancelou a inscrição: remove
      if (status === 404 || status === 410) await admin.from('push_inscricoes').delete().eq('id', i.id)
      console.warn('push falhou', status, (e as { body?: string }).body ?? String(e))
    }
  }
  return { aparelhos: inscricoes?.length ?? 0, enviados, falhas }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    await prepararVapid()

    // 1. Chamada do agendador
    const segredo = req.headers.get('x-segredo')
    if (segredo) {
      if (segredo !== (await lerSegredo('lembretes_segredo'))) return responder({ erro: 'não autorizado' }, 401)
      const { data: devidos, error } = await admin.rpc('lembretes_devidos')
      if (error) throw error
      let enviados = 0
      for (const d of devidos ?? []) {
        // Reserva a chave antes de enviar: se outra execução já reservou, pula
        const { data: reservado, error: erroReserva } = await admin
          .from('notificacoes_enviadas')
          .upsert({ user_id: d.user_id, chave: d.chave }, { onConflict: 'user_id,chave', ignoreDuplicates: true })
          .select('id')
        if (erroReserva) throw erroReserva
        if (!reservado?.length) continue
        const r = await enviarPara(d.user_id, { titulo: d.titulo, corpo: d.corpo, url: d.url, tag: d.chave })
        enviados += r.enviados
      }
      // Limpa o histórico antigo
      await admin.from('notificacoes_enviadas').delete().lt('enviada_em', new Date(Date.now() - 30 * 864e5).toISOString())
      return responder({ devidos: devidos?.length ?? 0, enviados })
    }

    // 2. Teste pedido pelo app (pessoa logada)
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data, error } = await admin.auth.getUser(token)
    if (error || !data.user) return responder({ erro: 'faça login para testar' }, 401)
    const r = await enviarPara(data.user.id, {
      titulo: 'Diário de Missões',
      corpo: '[SISTEMA] Notificações funcionando! Os lembretes vão chegar aqui.',
      url: '/PROJETO/',
      tag: 'teste'
    })
    return responder(r)
  } catch (e) {
    console.error(e)
    return responder({ erro: (e as Error).message ?? String(e) }, 500)
  }
})
