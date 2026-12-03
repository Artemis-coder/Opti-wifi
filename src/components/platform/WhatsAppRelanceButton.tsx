'use client';

import React, { useState } from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils/cn';
import {
  RELANCE_LABELS,
  relanceKinds,
  relanceMessage,
  whatsappDigits,
  whatsappUrl,
  type RelanceClient,
  type RelanceKind,
} from '@/lib/whatsapp-relance';

/**
 * « Relancer sur WhatsApp » : choisit le message prédéfini adapté à la situation du client
 * (le plus adapté est présélectionné), permet de le retoucher, puis ouvre WhatsApp avec le
 * texte prêt à envoyer au numéro WhatsApp donné à l'inscription.
 */
export function WhatsAppRelanceButton({
  client,
  size = 'sm',
  compact = false,
}: {
  client: RelanceClient;
  size?: 'sm' | 'md';
  /** Icône seule (tableau des clients). */
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const kinds = relanceKinds(client);
  const [kind, setKind] = useState<RelanceKind>(kinds[0]);
  const [text, setText] = useState('');

  if (whatsappDigits(client.phone).length < 8) return null;

  const start = () => {
    setKind(kinds[0]);
    setText(relanceMessage(kinds[0], client));
    setOpen(true);
  };
  const choose = (k: RelanceKind) => {
    setKind(k);
    setText(relanceMessage(k, client));
  };
  const send = () => {
    window.open(whatsappUrl(client.phone as string, text), '_blank', 'noopener,noreferrer');
    setOpen(false);
  };

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size={size}
        onClick={start}
        isIconOnly={compact}
        aria-label={compact ? `Relancer ${client.name} sur WhatsApp` : undefined}
        title={`Relancer sur WhatsApp : ${RELANCE_LABELS[kinds[0]]}`}
      >
        <MessageCircle className="size-4 text-[#128C7E]" />
        {!compact && 'Relancer sur WhatsApp'}
      </Button>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={`Relancer ${client.name} sur WhatsApp`}>
        <div className="space-y-4 text-left">
          <p className="text-sm text-muted">
            Message envoyé au <strong className="text-foreground">{client.phone}</strong>. Choisissez la situation, retouchez le
            texte si besoin, puis ouvrez WhatsApp.
          </p>

          {/* Situation : la plus adaptée en premier */}
          <div role="radiogroup" aria-label="Type de relance" className="flex flex-wrap gap-1.5">
            {kinds.map((k, i) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => choose(k)}
                className={cn(
                  'inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-semibold border transition',
                  kind === k
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-surface text-muted border-border hover:text-foreground',
                )}
              >
                {i === 0 && <Sparkles className="size-3.5" aria-label="Conseillé" />}
                {RELANCE_LABELS[k]}
              </button>
            ))}
          </div>

          <label className="block space-y-1.5">
            <span className="block text-xs font-semibold text-muted">Message</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={9}
              className="w-full rounded-field border border-border bg-surface px-3.5 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-focus"
            />
          </label>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Annuler
            </Button>
            <Button type="button" onClick={send} disabled={!text.trim()}>
              <MessageCircle className="size-4" /> Ouvrir WhatsApp
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
