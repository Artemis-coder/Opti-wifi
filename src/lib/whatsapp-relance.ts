// ============================================================
// OPTIWIFI - Relance d'un client sur WhatsApp (back-office super admin).
// Messages prédéfinis selon la situation du client : abonnement expiré ou bientôt expiré,
// essai en cours, impayé, mise en place de l'espace pas terminée, inscription en attente,
// simple prise de nouvelles. Le super admin choisit le message (le plus adapté est proposé
// en premier), peut le retoucher, puis WhatsApp s'ouvre avec le texte prêt à envoyer.
// Module sans dépendance serveur : utilisable dans le navigateur.
// ============================================================

import type { OfferStatus, ClientStatus } from '@/lib/platform-client-status';

export type RelanceKind = 'expired' | 'expiring' | 'trial' | 'unpaid' | 'setup' | 'pending' | 'news';

export interface RelanceClient {
  name: string;
  contact_name?: string | null;
  phone?: string | null;
  client_status?: ClientStatus | null;
  offer_status?: OfferStatus | null;
  offer_end_date?: string | null;
  plan_name?: string | null;
  /** Progression de la mise en place de l'espace (null : inconnue). */
  setup?: {
    spaces: number;
    pos: number;
    ticket_types: number;
    allocations: number;
    collections: number;
  } | null;
}

export const RELANCE_LABELS: Record<RelanceKind, string> = {
  expired: 'Abonnement expiré',
  expiring: 'Abonnement bientôt expiré',
  trial: 'Période d’essai',
  unpaid: 'Paiement en attente',
  setup: 'Premiers pas à terminer',
  pending: 'Inscription en attente',
  news: 'Prise de nouvelles',
};

const SITE = 'https://www.optiwifi.site';

/** Chiffres seuls (format attendu par wa.me : indicatif pays compris, sans « + »). */
export function whatsappDigits(phone: string | null | undefined): string {
  return (phone || '').replace(/\D/g, '');
}

export function whatsappUrl(phone: string, text: string): string {
  return `https://wa.me/${whatsappDigits(phone)}?text=${encodeURIComponent(text)}`;
}

function firstName(c: RelanceClient): string {
  const n = (c.contact_name || '').trim().split(/\s+/)[0];
  return n ? ` ${n}` : '';
}

function dateFR(iso: string | null | undefined): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Abidjan' }).format(new Date(iso));
}

/** Première étape de mise en place qui manque (null : tout est fait ou inconnu). */
export function missingSetupStep(c: RelanceClient): string | null {
  const s = c.setup;
  if (!s) return null;
  if (s.spaces === 0) return 'créer votre zone (votre espace Wi-Fi)';
  if (s.pos === 0) return 'ajouter votre premier point de vente';
  if (s.ticket_types === 0) return 'créer vos types de tickets (durée et prix)';
  if (s.allocations === 0) return 'confier des tickets à un point de vente';
  if (s.collections === 0) return 'enregistrer votre première collecte';
  return null;
}

/** Messages possibles pour ce client, le plus adapté en premier. */
export function relanceKinds(c: RelanceClient): RelanceKind[] {
  const kinds: RelanceKind[] = [];
  if (c.client_status === 'pending') kinds.push('pending');
  if (c.offer_status === 'expired' || c.offer_status === 'cancelled' || c.offer_status === 'suspended') kinds.push('expired');
  if (c.offer_status === 'expiring') kinds.push('expiring');
  if (c.offer_status === 'unpaid') kinds.push('unpaid');
  if (c.offer_status === 'trial') kinds.push('trial');
  if (missingSetupStep(c)) kinds.push('setup');
  kinds.push('news');
  // Les autres messages restent proposés, après les plus adaptés
  for (const k of Object.keys(RELANCE_LABELS) as RelanceKind[]) if (!kinds.includes(k)) kinds.push(k);
  return kinds;
}

/** Texte prédéfini d'une relance. */
export function relanceMessage(kind: RelanceKind, c: RelanceClient): string {
  const hello = `Bonjour${firstName(c)}, c’est l’équipe OptiSpace.`;
  const plan = c.plan_name && c.plan_name !== 'Aucun' ? ` ${c.plan_name}` : '';
  const end = dateFR(c.offer_end_date);
  switch (kind) {
    case 'expired':
      return [
        hello,
        `L’abonnement${plan} de ${c.name} a expiré${end ? ` le ${end}` : ''}. Votre espace est passé en consultation seule : vos données sont conservées, mais vous ne pouvez plus enregistrer d’allocations ni de collectes.`,
        `Pour réactiver votre espace, renouvelez votre abonnement depuis le menu Abonnement : ${SITE}/subscription`,
        'Besoin d’aide ou d’un autre forfait ? Répondez simplement à ce message.',
      ].join('\n\n');
    case 'expiring':
      return [
        hello,
        `L’abonnement${plan} de ${c.name} arrive à échéance${end ? ` le ${end}` : ' dans quelques jours'}.`,
        `Pensez à le renouveler pour continuer vos allocations et vos collectes sans interruption : ${SITE}/subscription`,
        'Une question ? Répondez à ce message, nous sommes là.',
      ].join('\n\n');
    case 'trial':
      return [
        hello,
        `Comment se passe votre essai d’OptiSpace pour ${c.name} ?${end ? ` Il se termine le ${end}.` : ''}`,
        `Si vous voulez continuer, choisissez votre forfait dans le menu Abonnement : ${SITE}/subscription`,
        'Nous pouvons aussi vous aider à configurer votre espace : répondez simplement à ce message.',
      ].join('\n\n');
    case 'unpaid':
      return [
        hello,
        `Nous n’avons pas encore reçu le paiement de l’abonnement${plan} de ${c.name}.`,
        `Vous pouvez le régler depuis le menu Abonnement : ${SITE}/subscription`,
        'Si vous avez déjà payé, envoyez-nous la preuve de paiement en réponse à ce message.',
      ].join('\n\n');
    case 'setup': {
      const step = missingSetupStep(c);
      return [
        hello,
        `Votre espace ${c.name} est créé, mais la mise en place n’est pas terminée${step ? ` : il reste à ${step}` : ''}.`,
        `Le guide de démarrage vous accompagne pas à pas dès votre connexion : ${SITE}/login`,
        'Voulez-vous que nous le fassions ensemble ? Répondez à ce message et nous vous appelons.',
      ].join('\n\n');
    }
    case 'pending':
      return [
        hello,
        `Merci pour votre inscription de ${c.name} sur OptiSpace. Nous finalisons la validation de votre espace.`,
        'Pouvez-vous nous confirmer votre activité (nombre de zones Wi-Fi et de points de vente) ? Nous pourrons ainsi l’activer rapidement.',
      ].join('\n\n');
    case 'news':
    default:
      return [
        hello,
        `Nous prenons des nouvelles de ${c.name} : tout se passe bien avec OptiSpace ?`,
        'Une question, une difficulté ou une idée d’amélioration ? Répondez à ce message, nous sommes à votre écoute.',
      ].join('\n\n');
  }
}
