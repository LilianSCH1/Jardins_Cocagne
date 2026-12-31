import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';

import { dansJardin, jardinDe } from './contexte.js';
import { ErreurApi } from './erreurs.js';
import { isoDate } from './outils/dates.js';

export interface EvenementIcal {
  readonly uid: string;
  /** Date civile AAAA-MM-JJ : événement sur la journée entière. */
  readonly date: string;
  readonly titre: string;
  readonly lieu?: string | null;
  readonly description?: string | null;
}

/** Échappement des valeurs texte (RFC 5545, § 3.3.11). */
function echapper(valeur: string): string {
  return valeur
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/** Coupe les lignes à 75 octets, la suite commençant par une espace (RFC 5545, § 3.1). */
function plier(ligne: string): string {
  const morceaux: string[] = [];
  let courant = '';
  let octets = 0;
  for (const caractere of ligne) {
    const taille = Buffer.byteLength(caractere);
    const limite = morceaux.length ? 74 : 75;
    if (octets + taille > limite) {
      morceaux.push(courant);
      courant = '';
      octets = 0;
    }
    courant += caractere;
    octets += taille;
  }
  morceaux.push(courant);
  return morceaux.join('\r\n ');
}

/** Calendrier iCalendar des livraisons, lisible par Google Agenda, Outlook ou Apple Calendrier. */
export function genererIcal(
  nom: string,
  evenements: readonly EvenementIcal[],
  maintenant: Date,
): string {
  const horodatage = maintenant
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
  const lignes = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jardins de Cocagne//Livraisons//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${echapper(nom)}`,
    'X-WR-TIMEZONE:Europe/Paris',
  ];
  for (const e of evenements) {
    const jour = e.date.replace(/-/g, '');
    const lendemain = new Date(`${e.date}T12:00:00Z`);
    lendemain.setUTCDate(lendemain.getUTCDate() + 1);
    lignes.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${horodatage}`,
      `DTSTART;VALUE=DATE:${jour}`,
      `DTEND;VALUE=DATE:${isoDate(lendemain).replace(/-/g, '')}`,
      `SUMMARY:${echapper(e.titre)}`,
      ...(e.lieu ? [`LOCATION:${echapper(e.lieu)}`] : []),
      ...(e.description ? [`DESCRIPTION:${echapper(e.description)}`] : []),
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lignes.push('END:VCALENDAR');
  return lignes.map(plier).join('\r\n') + '\r\n';
}

const FICHIER = /^([A-Za-z0-9_-]{43})\.ics$/;

/**
 * Abonnement iCal d'un adhérent : `/api/v1/ical/<jeton>.ics`. Les agendas ne
 * savent pas envoyer de cookie : le jeton secret tient lieu de connexion et ne
 * donne accès qu'aux dates de livraison. L'adhérent peut le renouveler.
 */
export function routesIcal(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.get('/:fichier', async (req, res) => {
    const jeton = FICHIER.exec(req.params.fichier)?.[1];
    const jardin = jardinDe(req);
    const donnees = jeton
      ? await dansJardin(prisma, jardin.id, async (tx) => {
          const adherent = await tx.adherent.findFirst({
            where: { jardinId: jardin.id, jetonCalendrier: jeton },
            select: { id: true },
          });
          if (!adherent) return null;
          return tx.livraison.findMany({
            where: {
              jardinId: jardin.id,
              statut: { not: 'absence_signalee' },
              abonnement: { adherentId: adherent.id },
            },
            orderBy: { date: 'asc' },
            include: {
              abonnement: {
                select: {
                  produit: { select: { nom: true } },
                  depot: { select: { nom: true, adresse: true, ville: true, horaires: true } },
                },
              },
            },
          });
        })
      : null;
    if (!donnees)
      throw ErreurApi.introuvable('Ce lien de calendrier est inconnu ou a été renouvelé.');

    const ics = genererIcal(
      `Paniers – ${jardin.nom}`,
      donnees.map((l) => {
        const { produit, depot } = l.abonnement;
        return {
          uid: `${l.id}@cocagne`,
          date: isoDate(l.date),
          titre: `Panier : ${produit.nom}`,
          lieu: `${depot.nom}, ${depot.adresse}, ${depot.ville}`,
          description: depot.horaires ? `Retrait : ${depot.horaires}` : null,
        };
      }),
      new Date(),
    );
    res
      .type('text/calendar; charset=utf-8')
      .set('Cache-Control', 'private, max-age=900')
      .set('Content-Disposition', 'inline; filename="livraisons.ics"')
      .send(ics);
  });
  return routeur;
}
