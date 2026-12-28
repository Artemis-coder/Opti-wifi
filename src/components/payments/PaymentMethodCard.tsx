'use client';

import React, { useState } from 'react';
import { Camera, Check, Copy, MessageCircle, QrCode } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils/cn';
import { whatsappFromNumber, whatsappHref } from '@/lib/whatsapp';

export interface PublicPaymentMethod {
  id: string;
  /** Opérateur (ex. Wave) */
  name: string;
  /** Numéro de paiement, à copier */
  account_number: string;
  /** Titulaire du compte */
  account_name: string | null;
  /** Lien WhatsApp pour le justificatif ; vide = wa.me/<numéro de paiement> */
  whatsapp_url: string | null;
  /** Instructions de paiement */
  description: string | null;
  /** QR code de paiement d'OptiWifi (data URL) */
  logo: string | null;
  /** Logo de l'opérateur (data URL) */
  brand_logo: string | null;
  /** Couleur de l'affiche (#rrggbb) */
  brand_color: string | null;
  /** Pays où le moyen est utilisable ; vide = tous les pays */
  countries?: string[];
}

/** Bleu Wave, utilisé si aucune couleur n'est renseignée */
export const DEFAULT_BRAND_COLOR = '#1dc3ff';

/**
 * Affiche « Payez avec <opérateur> » sur le modèle de l'affiche Wave :
 * fond de la couleur de l'opérateur, logo, QR code d'OptiWifi dans un cadre blanc, consigne de scan.
 */
export function PaymentPoster({ method, className }: { method: PublicPaymentMethod; className?: string }) {
  return (
    <div
      className={cn('rounded-xl px-5 pt-6 pb-7 sm:px-7 text-white space-y-4 shadow-sm', className)}
      style={{ background: method.brand_color || DEFAULT_BRAND_COLOR }}
    >
      <div className="flex items-center justify-center gap-3">
        {method.brand_logo && (
          // Data URL stockée en base : next/image n'apporte rien ici
          // eslint-disable-next-line @next/next/no-img-element
          <img src={method.brand_logo} alt="" className="h-16 sm:h-20 w-auto shrink-0 object-contain" />
        )}
        <p className="min-w-0 font-semibold leading-none tracking-tight drop-shadow-sm">
          <span className="block text-2xl">Payez</span>
          {/* Nom long (« Orange Money Côte d'Ivoire ») : plus petit et sur deux lignes, jamais coupé */}
          <span
            className={cn(
              'block',
              method.name.length <= 8 ? 'text-[2.5rem] leading-none whitespace-nowrap' : 'text-[1.75rem] leading-tight text-balance wrap-anywhere'
            )}
          >
            avec {method.name}
          </span>
        </p>
      </div>

      <div className="mx-auto w-full max-w-[17rem] aspect-square rounded-xl bg-surface p-3 sm:p-4">
        {method.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={method.logo} alt={`QR code de paiement ${method.name}`} className="w-full h-full object-contain" />
        ) : (
          <span className="w-full h-full flex items-center justify-center text-muted">
            <QrCode className="w-1/2 h-1/2" />
          </span>
        )}
      </div>

      <p className="flex items-start justify-center gap-2.5 text-xl sm:text-2xl font-semibold leading-tight drop-shadow-sm">
        <Camera className="w-6 h-6 mt-0.5 shrink-0" />
        <span>Scanner le QR code pour payer</span>
      </p>
    </div>
  );
}

/** Miniature du QR code (liste du back-office). */
export function PaymentQrThumb({ method }: { method: Pick<PublicPaymentMethod, 'logo' | 'name' | 'brand_color'> }) {
  return (
    <span className="w-16 h-16 shrink-0 rounded-xl p-1.5" style={{ background: method.brand_color || DEFAULT_BRAND_COLOR }}>
      <span className="w-full h-full rounded-xl bg-surface p-1 flex items-center justify-center">
        {method.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={method.logo} alt={`QR code ${method.name}`} className="w-full h-full object-contain" />
        ) : (
          <QrCode className="w-6 h-6 text-muted" />
        )}
      </span>
    </span>
  );
}

function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success('Numéro copié');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Copie impossible : notez le numéro');
    }
  };
  return { copied, copy };
}

/** Numéro de paiement à copier (alternative au scan). */
export function PayNumber({ method }: { method: PublicPaymentMethod }) {
  const { copied, copy } = useCopy();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3.5">
      <div className="min-w-0 flex-1 basis-40">
        <p className="font-mono text-base sm:text-lg font-semibold text-foreground break-words">{method.account_number}</p>
        {method.account_name && <p className="text-xs text-muted">Au nom de {method.account_name}</p>}
      </div>
      <button
        type="button"
        onClick={() => copy(method.account_number)}
        className="shrink-0 inline-flex items-center gap-1.5 h-11 px-4 rounded-xl text-sm font-semibold text-foreground bg-default hover:bg-default transition"
      >
        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
        {copied ? 'Copié' : 'Copier'}
      </button>
    </div>
  );
}

/** Envoi du justificatif de paiement : un seul bouton qui ouvre la conversation WhatsApp. */
export function WhatsappReceiptButton({ method, message }: { method: PublicPaymentMethod; message: string }) {
  const href = whatsappHref(method.whatsapp_url || whatsappFromNumber(method.account_number), message);
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Envoyer le justificatif de paiement sur WhatsApp"
      className="w-full inline-flex items-center justify-center gap-2 min-h-12 px-4 py-2 rounded-xl text-base font-semibold text-white bg-[#128C7E] hover:bg-[#0e7268] active:scale-[0.99] transition touch-manipulation"
    >
      <MessageCircle className="w-5 h-5 shrink-0" /> Envoyer sur WhatsApp
    </a>
  );
}

/** Aperçu du back-office : ce que voit le client. */
export function PaymentMethodPreview({ method }: { method: PublicPaymentMethod }) {
  return (
    <div className="space-y-4">
      <PaymentPoster method={method} />
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-muted">Ou copiez le numéro {method.name}</p>
        <PayNumber method={method} />
      </div>
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-muted">Après le paiement</p>
        <WhatsappReceiptButton method={method} message={`Bonjour, voici le justificatif de mon paiement ${method.name} pour mon abonnement OptiWifi.`} />
      </div>
    </div>
  );
}
