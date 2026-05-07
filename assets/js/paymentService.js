import { supabase, requireSupabaseConfig } from './supabaseClient.js';

export const paymentService = {
  async createPayment(orderId) {
    requireSupabaseConfig();
    const { data, error } = await supabase.functions.invoke('create-payment', { body: { order_id: orderId } });
    if (error) throw error;
    return data;
  },
  async simulateApproved(orderId) {
    requireSupabaseConfig();
    const { error: payError } = await supabase.from('payments').update({ status: 'approved', provider: 'demo' }).eq('order_id', orderId);
    if (payError) throw payError;
    const { data, error } = await supabase.from('orders').update({ payment_status: 'approved', order_status: 'paid' }).eq('id', orderId).select('*').single();
    if (error) throw error;
    return data;
  }
};
