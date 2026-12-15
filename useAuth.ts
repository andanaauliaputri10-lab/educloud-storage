import { useCallback, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { checkIsAdmin } from '../services/storageService';

export interface AuthState {
  session: Session | null;
  user: User | null;
  isAdmin: boolean;
  adminCheckError: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshAdminStatus: () => Promise<void>;
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckError, setAdminCheckError] = useState<string | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);

  const verifyAdmin = useCallback(async (activeSession: Session | null) => {
    if (!activeSession?.user) {
      setIsAdmin(false);
      setAdminCheckError(null);
      return;
    }
    try {
      const allowed = await checkIsAdmin(activeSession.user.id);
      setIsAdmin(allowed);
      setAdminCheckError(
        allowed
          ? null
          : 'Akun ini belum terdaftar pada tabel public.admin_users. Hubungi pengelola untuk hak akses tulis.',
      );
    } catch (err) {
      setIsAdmin(false);
      setAdminCheckError(
        err instanceof Error
          ? err.message
          : 'Tidak dapat memverifikasi hak akses administrator.',
      );
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    const client = getSupabaseClient();
    let mounted = true;

    client.auth
      .getSession()
      .then(async ({ data }) => {
        if (!mounted) return;
        setSession(data.session);
        await verifyAdmin(data.session);
        if (mounted) setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });

    const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      void verifyAdmin(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [verifyAdmin]);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = getSupabaseClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(
        error.message === 'Invalid login credentials'
          ? 'Email atau kata sandi tidak sesuai.'
          : error.message,
      );
    }
    setSession(data.session);
    await verifyAdmin(data.session);
  }, [verifyAdmin]);

  const signOut = useCallback(async () => {
    const client = getSupabaseClient();
    const { error } = await client.auth.signOut();
    if (error) throw new Error(error.message);
    setSession(null);
    setIsAdmin(false);
    setAdminCheckError(null);
  }, []);

  const refreshAdminStatus = useCallback(async () => {
    await verifyAdmin(session);
  }, [session, verifyAdmin]);

  return {
    session,
    user: session?.user ?? null,
    isAdmin,
    adminCheckError,
    loading,
    signIn,
    signOut,
    refreshAdminStatus,
  };
}
