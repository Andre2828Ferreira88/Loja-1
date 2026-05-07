import { supabase, requireSupabaseConfig } from './supabaseClient.js';

function friendlyAuthError(error) {
  const msg = String(error?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) return new Error('Email ou senha incorretos. Se você acabou de criar sua conta, confirme seu e-mail antes de entrar.');
  if (msg.includes('email not confirmed')) return new Error('Confirme seu e-mail antes de entrar.');
  if (msg.includes('user already registered') || msg.includes('already registered') || msg.includes('already exists')) return new Error('Este e-mail já está cadastrado. Tente entrar na sua conta.');
  if (msg.includes('password') && msg.includes('6')) return new Error('A senha precisa ter no mínimo 6 caracteres.');
  return new Error(error?.message || 'Não foi possível concluir a ação agora. Tente novamente.');
}

export const authService = {
  async signUp({ email, password, full_name, phone }) {
    requireSupabaseConfig();
    const { data, error } = await supabase.auth.signUp({
      email: String(email || '').trim().toLowerCase(),
      password,
      options: {
        data: {
          full_name: String(full_name || '').trim(),
          phone: String(phone || '').trim()
        }
      }
    });
    if (error) throw friendlyAuthError(error);

    // Se a confirmação de e-mail estiver desligada, o Supabase já retorna sessão.
    // Nesse caso garantimos o profile também pelo front. Com confirmação ligada,
    // data.session vem null e o profile é criado pela trigger do schema/auth-fix.sql.
    if (data?.session?.user) {
      await this.ensureProfile(data.session.user, { full_name, phone });
    }

    return data;
  },

  async signIn(email, password) {
    requireSupabaseConfig();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(),
      password
    });
    if (error) throw friendlyAuthError(error);
    if (data?.user) await this.ensureProfile(data.user);
    return data;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw friendlyAuthError(error);

    // Limpa apenas rastros locais de autenticação antigos.
    // O carrinho local não é removido para preservar a experiência de compra.
    const authKeys = [
      'user',
      'usuarioLogado',
      'authUser',
      'currentUser',
      'access_token',
      'refresh_token',
      'supabase.auth.token'
    ];

    authKeys.forEach((key) => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    });
  },


  async resetPasswordForEmail(email) {
    requireSupabaseConfig();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const redirectTo = `${window.location.origin}/nova-senha.html`;

    const { data, error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo
    });

    if (error) throw friendlyAuthError(error);
    return data;
  },

  async updatePassword(newPassword) {
    requireSupabaseConfig();

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword
    });

    if (error) throw friendlyAuthError(error);
    return data;
  },

  async getCurrentUser() {
    if (!supabase) return null;
    const { data } = await supabase.auth.getUser();
    return data?.user || null;
  },

  async getSession() {
    const { data } = await supabase.auth.getSession();
    return data?.session || null;
  },

  async ensureProfile(user, fallback = {}) {
    if (!user?.id) return null;
    const fullName = fallback.full_name || user.user_metadata?.full_name || user.email || '';
    const phone = fallback.phone || user.user_metadata?.phone || null;

    const { data: existing, error: selectError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (selectError && selectError.code !== 'PGRST116') throw selectError;
    if (existing) return existing;

    const { data, error } = await supabase
      .from('profiles')
      .insert({ id: user.id, full_name: fullName, phone, role: 'customer' })
      .select('*')
      .single();

    if (error) throw error;
    return data;
  },

  async getProfile(userId) {
    requireSupabaseConfig();
    const user = await this.getCurrentUser();
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error && error.code !== 'PGRST116') throw error;
    if (data) return data;
    if (user?.id === userId) return await this.ensureProfile(user);
    return null;
  },

  async isAdmin() {
    const user = await this.getCurrentUser();
    if (!user) return false;
    const profile = await this.getProfile(user.id);
    return profile?.role === 'admin' && !profile?.is_blocked;
  }
};
