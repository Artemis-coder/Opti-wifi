'use client';

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/lib/stores/authStore';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { BottomNav } from '@/components/layout/BottomNav';
import { createClient } from '@/lib/supabase/client';
import { Profile } from '@/types/database';
import { AccountNotices } from '@/components/layout/AccountNotices';
import { PushPrompt } from '@/components/notifications/PushPrompt';
import { AmountsPrivacyBoundary } from '@/components/privacy/AmountsPrivacy';
import { PendingWhatsappButton } from '@/components/layout/PendingWhatsappButton';
import dynamic from 'next/dynamic';
import { primeOnboarding, type OnboardingSnapshot } from '@/lib/onboarding';
import { ReadOnlyBanner, ReadOnlyPage } from '@/components/layout/ReadOnlyBanner';
import { useAccessStore } from '@/lib/stores/accessStore';
import { ConfidentialityGuard } from '@/components/security/ConfidentialityGuard';
import { READ_ONLY_BLOCKED_PATHS } from '@/lib/read-only';
import { confirmLogout } from '@/components/ui/ConfirmDialog';
import { DataGuard } from '@hors-connexion/components/data-guard';
import { OpeningOutage } from '@hors-connexion/components/opening-outage';

// Guide de démarrage : module chargé à part (il ne concerne que les nouveaux espaces)
const OnboardingBanner = dynamic(() => import('@/components/onboarding/OnboardingGuide').then((m) => m.OnboardingBanner), {
  ssr: false,
  loading: () => null,
});
const OnboardingLayer = dynamic(() => import('@/components/onboarding/OnboardingGuide').then((m) => m.OnboardingLayer), {
  ssr: false,
  loading: () => null,
});

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const setReadOnly = useAccessStore((s) => s.setReadOnly);
  const { user, isLoading, setUser } = useAuthStore();
  const supabase = createClient();

  const [orgStatus, setOrgStatus] = useState<string | null>(null);
  const [orgName, setOrgName] = useState<string | null>(null);
  const [checkingOrg, setCheckingOrg] = useState(true);
  const [checkingSub, setCheckingSub] = useState(true);
  // Licence expirée : calculée côté serveur (même règle que le blocage des données)
  const [licenceExpired, setLicenceExpired] = useState(false);
  // OptiSpace en panne à l'ouverture (la session n'a pas pu être vérifiée) : écran « Oups ! », pas la connexion
  const [serverDown, setServerDown] = useState(false);
  const [renewState, setRenewState] = useState<'idle' | 'pending'>('idle');

  useEffect(() => {
    let isMounted = true;
    let failing = false;

    // Safety timeout: never stay in loading state longer than 4 seconds
    const safetyTimer = setTimeout(() => {
      if (isMounted) {
        setCheckingOrg(false);
      }
    }, 4000);

        /** Ouverture en un seul appel (session, profil, licence, guide). null : réseau ou serveur indisponible. */
        async function initFromBootstrap(): Promise<boolean> {
          if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
          const boot = await fetch('/api/auth/bootstrap', { credentials: 'include', cache: 'no-store' })
            .then((res) => {
              failing = res.status >= 500;
              return res.ok ? res.json() : null;
            })
            .catch(() => null) as {
              user: (Profile & { licence_expired?: boolean }) | null;
              profile: (Profile & { organization?: { id: string; name: string; status: string } | null }) | null;
              onboarding?: OnboardingSnapshot | null;
            } | null;
          if (!boot || !isMounted) return false;

          // Session vérifiée en ligne : mémorisée pour rester connecté hors ligne (comme getUser)
          void import('@/lib/offline/store').then((o) => o.rememberSessionUser(boot.user || null));

          let currentUser = user;
          if (!currentUser) {
            if (!boot.user) {
              if (!isLoading) {
                setCheckingOrg(false);
                setCheckingSub(false);
                router.push('/login');
              }
              return true;
            }
            currentUser = boot.user as unknown as Profile;
            setUser(currentUser);
          }

          const refreshedProfile = boot.profile;
          if (refreshedProfile) {
            if (refreshedProfile.role !== currentUser.role) {
              setUser(refreshedProfile);
            }
            if (refreshedProfile.organization) {
              const org = refreshedProfile.organization;
              setOrgStatus(org.status);
              setOrgName(org.name);
              const expired = boot.user?.licence_expired === true;
              setLicenceExpired(expired);
              if (boot.user) setReadOnly(currentUser.id, expired);
              if (refreshedProfile.organization_id) {
                primeOnboarding(currentUser.id, refreshedProfile.organization_id, boot.onboarding);
              }
            }
          }
          return true;
        }

        /** Ancien chemin, gardé pour le mode hors ligne : il lit la copie locale. */
        async function initUserAndProfile() {
          try {
            let currentUser = user;

            // If user is not yet loaded in Zustand store (e.g. page refresh), check cookie session
            if (!currentUser) {
              const { data } = await supabase.auth.getUser();
              if (data?.user) {
                currentUser = data.user as unknown as Profile;
                setUser(currentUser);
              } else if (!isLoading) {
                if (isMounted && failing) setServerDown(true);
                else if (isMounted) {
                  setCheckingOrg(false);
                  setCheckingSub(false);
                  router.push('/login');
                }
                return;
              }
            }

            if (!currentUser) return;

            const { data: refreshedProfile } = await supabase
              .from('profiles')
              .select('*, organization:organizations(id, name, status)')
              .eq('id', currentUser.id)
              .single();

            // Ni la session ni le profil : aucune donnée à montrer
            if (isMounted && failing && !refreshedProfile) setServerDown(true);
            if (isMounted && refreshedProfile) {
              if (refreshedProfile.role !== currentUser.role) {
                setUser(refreshedProfile);
              }
              if (refreshedProfile.organization) {
                const org = refreshedProfile.organization as { id: string; name: string; status: string };
                setOrgStatus(org.status);
                setOrgName(org.name);

                // État de la licence, calculé par le serveur
                const session = await fetch('/api/auth/session')
                  .then((res) => (res.ok ? res.json() : null))
                  .catch(() => null);
                if (isMounted) {
                  const expired = session?.user?.licence_expired === true;
                  setLicenceExpired(expired);
                  // Hors ligne (session inconnue) : on garde le dernier état connu
                  if (session?.user) setReadOnly(currentUser.id, expired);
                  setCheckingSub(false);
                }
              }
            }
          } catch (err) {
            console.warn('Could not refresh profile:', err);
          } finally {
            if (isMounted) {
              setCheckingOrg(false);
              setCheckingSub(false);
            }
          }
        }

    (async () => {
      try {
        if (await initFromBootstrap()) return;
      } catch (err) {
        console.warn('Could not load workspace:', err);
      }
      if (isMounted) await initUserAndProfile();
    })().finally(() => {
      if (isMounted) {
        setCheckingOrg(false);
        setCheckingSub(false);
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(safetyTimer);
    };
    }, [user?.id, isLoading, router, setUser, setReadOnly]);

  const isSubscriptionExpired = licenceExpired;

  // Abonnement expiré : demande de renouvellement déjà envoyée ?
  useEffect(() => {
    if (!isSubscriptionExpired || user?.role !== 'administrateur') return;
    fetch('/api/subscriptions/renew')
      .then((res) => (res.ok ? res.json() : null))
      .then((state) => {
        if (state?.data?.pendingRequest) setRenewState('pending');
      })
      .catch(() => {});
  }, [isSubscriptionExpired, user?.role]);

  const handleSignOut = async () => {
    if (!(await confirmLogout())) return;
    await supabase.auth.signOut();
    useAuthStore.getState().logout();
    router.push('/login');
  };

  if (serverDown) return <OpeningOutage />;

  // Attendre la vérification (organisation + licence) avant d'afficher l'espace :
  // sinon le tableau de bord apparaîtrait brièvement pour un compte expiré ou suspendu.
  if (isLoading || checkingOrg || checkingSub) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-warning border-t-transparent rounded-full animate-spin" />
          <div className="text-sm text-muted font-medium">Chargement du tableau de bord...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Pending approval screen
  if (orgStatus === 'pending_approval') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background text-center">
        <div className="w-full max-w-md bg-surface rounded-2xl shadow-xl border border-border p-8 space-y-4">
          <div className="w-16 h-16 rounded-xl bg-warning-soft text-warning-soft-foreground flex items-center justify-center mx-auto">
            <svg className="w-8 h-8 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">Compte en attente de validation</h1>
            <p className="text-xs text-muted mt-2">
              Votre entreprise <strong className="text-foreground">{orgName || 'enregistrée'}</strong> est en attente d&apos;approbation par l&apos;administrateur de la plateforme.
            </p>
            <p className="text-xs text-muted mt-1">
              Vous aurez accès à vos outils dès que votre compte sera activé.
            </p>
          </div>
          <div className="pt-2 flex flex-col gap-2">
            {/* Écrire au support pour accélérer la validation */}
            <PendingWhatsappButton />
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-warning hover:bg-warning-hover text-foreground font-semibold rounded-xl text-xs transition"
            >
              Vérifier le statut
            </button>
            <button
              onClick={handleSignOut}
              className="w-full py-2.5 px-4 text-muted hover:text-foreground font-semibold text-xs transition"
            >
              Se déconnecter
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Suspended screen
  if (orgStatus === 'suspended' || orgStatus === 'cancelled' || orgStatus === 'archived') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-background text-center">
        <div className="w-full max-w-md bg-surface rounded-2xl shadow-xl border border-danger/30 p-8 space-y-4">
          <div className="w-16 h-16 rounded-xl bg-danger-soft text-danger flex items-center justify-center mx-auto">
            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
            </svg>
          </div>
          <div>
            <h1 className="text-xl font-semibold text-danger">
              {orgStatus === 'suspended' ? 'Espace désactivé' : 'Inscription refusée'}
            </h1>
            <p className="text-xs text-muted mt-2">
              {orgStatus === 'suspended' ? (
                <>L&apos;accès pour l&apos;organisation <strong className="text-foreground">{orgName}</strong> a été désactivé.</>
              ) : (
                <>L&apos;inscription de l&apos;organisation <strong className="text-foreground">{orgName}</strong> n&apos;a pas été validée.</>
              )}
            </p>
            <p className="text-xs text-muted mt-1">
              Veuillez contacter le support pour réactiver votre compte.
            </p>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full py-2.5 px-4 bg-default hover:bg-default text-foreground font-semibold rounded-xl text-xs transition"
          >
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background text-foreground">
      <Sidebar isMobileOpen={isMobileOpen} onCloseMobile={() => setIsMobileOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <Header onOpenMobileMenu={() => setIsMobileOpen(true)} />

        <main className="flex-1 overflow-y-auto p-4 pb-24 sm:p-6 sm:pb-24 lg:pb-6">
          {isSubscriptionExpired && (
            <ReadOnlyBanner
              isAdmin={user.role === 'administrateur'}
              renewPending={renewState === 'pending'}
            />
          )}
          <AccountNotices />
          {!isSubscriptionExpired && <OnboardingBanner />}
          <AmountsPrivacyBoundary>
            {/* Consultation seule : les pages de saisie sont remplacées par une explication */}
            {isSubscriptionExpired && READ_ONLY_BLOCKED_PATHS.some((re) => re.test(pathname)) ? <ReadOnlyPage /> : <DataGuard>{children}</DataGuard>}
          </AmountsPrivacyBoundary>
        </main>

        <BottomNav onOpenMobileMenu={() => setIsMobileOpen(true)} />
      </div>
      {!isSubscriptionExpired && <OnboardingLayer />}
      <ConfidentialityGuard />
      {/* Tous les comptes, point de vente compris : son téléphone sonne à chaque ticket reçu */}
      <PushPrompt userId={user?.id} audience={user?.role === 'collecteur' ? 'collector' : user?.role === 'point_de_vente' ? 'pos' : 'client'} />
    </div>
  );
}
