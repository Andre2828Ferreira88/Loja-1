// Supabase Edge Function: create-payment
// Deploy: supabase functions deploy create-payment
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type'
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const { order_id } = await req.json();
    if (!order_id) throw new Error('order_id obrigatório.');

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: order, error } = await supabase.from('orders').select('*, order_items(*)').eq('id', order_id).single();
    if (error) throw error;

    const token = Deno.env.get('MERCADO_PAGO_ACCESS_TOKEN');
    const siteUrl = Deno.env.get('SITE_URL') || 'http://localhost:5173';

    if (!token || token.includes('xxxxxxxx')) {
      const { data: payment, error: paymentError } = await supabase.from('payments').insert({
        order_id,
        provider: 'demo',
        payment_method: order.payment_method || 'demo',
        status: 'pending',
        amount: order.total,
        payment_url: `${siteUrl}/pedido-confirmado.html?order=${order.order_number}&demo=true`
      }).select('*').single();
      if (paymentError) throw paymentError;
      return new Response(JSON.stringify({ mode: 'demo', payment_url: payment.payment_url, payment }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    const preference = {
      external_reference: order.id,
      items: order.order_items.map((item: any) => ({
        id: item.product_id || item.id,
        title: item.product_name,
        quantity: item.quantity,
        unit_price: Number(item.unit_price),
        currency_id: 'BRL'
      })),
      payer: { name: order.customer_name, email: order.customer_email },
      back_urls: {
        success: `${siteUrl}/pedido-confirmado.html?order=${order.order_number}`,
        failure: `${siteUrl}/checkout.html?payment=failure`,
        pending: `${siteUrl}/pedido-confirmado.html?order=${order.order_number}&pending=true`
      },
      notification_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/mercado-pago-webhook`,
      auto_return: 'approved'
    };

    const mpRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(preference)
    });
    const mp = await mpRes.json();
    if (!mpRes.ok) throw new Error(mp.message || 'Erro ao criar preferência no Mercado Pago.');

    const { data: payment, error: paymentError } = await supabase.from('payments').insert({
      order_id,
      provider: 'mercado_pago',
      provider_payment_id: mp.id,
      payment_method: order.payment_method || 'checkout_pro',
      status: 'pending',
      amount: order.total,
      payment_url: mp.init_point,
      raw_response: mp
    }).select('*').single();
    if (paymentError) throw paymentError;

    return new Response(JSON.stringify({ mode: 'mercado_pago', payment_url: mp.init_point, payment }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  }
});
