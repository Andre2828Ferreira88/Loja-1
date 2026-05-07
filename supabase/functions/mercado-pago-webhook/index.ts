// Supabase Edge Function: mercado-pago-webhook
// Deploy: supabase functions deploy mercado-pago-webhook
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

serve(async (req) => {
  try {
    const payload = await req.json().catch(() => ({}));
    const paymentId = payload?.data?.id || new URL(req.url).searchParams.get('id');
    if (!paymentId) return new Response('ignored', { status: 200 });

    const token = Deno.env.get('MERCADO_PAGO_ACCESS_TOKEN');
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const mp = await mpRes.json();
    if (!mpRes.ok) throw new Error(mp.message || 'Falha ao consultar pagamento.');

    const statusMap: Record<string, string> = {
      approved: 'approved',
      pending: 'pending',
      in_process: 'pending',
      rejected: 'rejected',
      cancelled: 'cancelled',
      refunded: 'refunded'
    };
    const status = statusMap[mp.status] || 'pending';
    const orderId = mp.external_reference;

    await supabase.from('payments').update({
      provider_payment_id: String(paymentId),
      status,
      payment_method: mp.payment_method_id,
      raw_response: mp
    }).eq('order_id', orderId);

    await supabase.from('orders').update({
      payment_status: status,
      order_status: status === 'approved' ? 'paid' : status === 'cancelled' || status === 'rejected' ? 'cancelled' : 'awaiting_payment'
    }).eq('id', orderId);

    return new Response('ok', { status: 200 });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }
});
