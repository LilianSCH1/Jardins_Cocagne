import type { PrismaClient } from '@prisma/client';
import type { Reponse } from '@cocagne/shared';
import { Router, type Request } from 'express';

import { exigerRole } from './auth.js';
import { dansJardin, jardinDe, type Transaction } from './contexte.js';
import { ErreurApi } from './erreurs.js';
import type { OptionsEspace } from './inscription.js';
import { aujourdhuiParis, dateSeule, isoDate, premierJourModifiable } from './outils/dates.js';

/**
 * Espace de l'adhérent connecté (`/api/v1/moi`). Chaque requête part du compte
 * de la session : un adhérent ne peut ni lire ni modifier la fiche d'un autre,
 * même en devinant un identifiant.
 */
export function routesEspaceAdherent(prisma: PrismaClient, options: OptionsEspace): Router {
  const routeur = Router();
  routeur.use(exigerRole('adherent'));

  routeur.get('/', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const aujourdhui = aujourdhuiParis(options.maintenant());
    const donnees = await dansJardin(prisma, jardinId, async (tx) => {
      const [adhesions, abonnements, prochaine] = await Promise.all([
        tx.adhesion.findMany({
          where: { jardinId, adherentId: adherent.id },
          orderBy: { saison: { debut: 'desc' } },
          select: {
            payeeLe: true,
            montant: true,
            saison: { select: { nom: true, debut: true, fin: true } },
            typeAdhesion: { select: { nom: true } },
          },
        }),
        tx.abonnement.findMany({
          where: { jardinId, adherentId: adherent.id, statut: { not: 'termine' } },
          orderBy: { debut: 'desc' },
          select: {
            id: true,
            frequence: true,
            statut: true,
            nombreLivraisons: true,
            produit: { select: { nom: true } },
            saison: { select: { nom: true } },
            depot: {
              select: { id: true, nom: true, adresse: true, ville: true, horaires: true },
            },
            tournee: { select: { nom: true, jourSemaine: true } },
            livraisons: { select: { statut: true, date: true } },
          },
        }),
        tx.livraison.findFirst({
          where: {
            jardinId,
            date: { gte: dateSeule(aujourdhui) },
            statut: { in: ['prevue', 'reportee'] },
            abonnement: { adherentId: adherent.id, statut: 'actif' },
          },
          orderBy: { date: 'asc' },
          select: {
            id: true,
            date: true,
            abonnement: { select: { depot: { select: { nom: true } } } },
          },
        }),
      ]);
      return {
        adherent: ficheVisible(adherent),
        adhesion: adhesions[0]
          ? {
              ...adhesions[0],
              payeeLe: adhesions[0].payeeLe ? isoDate(adhesions[0].payeeLe) : null,
              montant: adhesions[0].montant ? Number(adhesions[0].montant) : null,
              saison: {
                nom: adhesions[0].saison.nom,
                debut: isoDate(adhesions[0].saison.debut),
                fin: isoDate(adhesions[0].saison.fin),
              },
            }
          : null,
        abonnements: abonnements.map(({ livraisons, ...a }) => ({
          ...a,
          livraisons: {
            prevues: livraisons.filter(
              (l) => isoDate(l.date) >= aujourdhui && ['prevue', 'reportee'].includes(l.statut),
            ).length,
            livrees: livraisons.filter((l) => l.statut === 'livree').length,
            absences: livraisons.filter(
              (l) => l.statut === 'absence' || l.statut === 'absence_signalee',
            ).length,
          },
        })),
        prochaineLivraison: prochaine
          ? {
              id: prochaine.id,
              date: isoDate(prochaine.date),
              depot: prochaine.abonnement.depot.nom,
            }
          : null,
      };
    });
    res.json({ donnees } satisfies Reponse<unknown>);
  });

  routeur.get('/livraisons', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const limite = premierJourModifiable(options.maintenant());
    const livraisons = await dansJardin(prisma, jardinId, (tx) =>
      tx.livraison.findMany({
        where: { jardinId, abonnement: { adherentId: adherent.id } },
        orderBy: { date: 'asc' },
        select: {
          id: true,
          date: true,
          statut: true,
          abonnement: {
            select: {
              id: true,
              statut: true,
              produit: { select: { nom: true } },
              depot: { select: { nom: true } },
            },
          },
        },
      }),
    );
    res.json({
      donnees: livraisons.map(({ abonnement, ...l }) => {
        const date = isoDate(l.date);
        const modifiable = abonnement.statut === 'actif' && date >= limite;
        return {
          id: l.id,
          date,
          statut: l.statut,
          abonnementId: abonnement.id,
          produit: abonnement.produit.nom,
          depot: abonnement.depot.nom,
          peutSignalerAbsence: modifiable && (l.statut === 'prevue' || l.statut === 'reportee'),
          peutAnnulerAbsence: modifiable && l.statut === 'absence_signalee',
        };
      }),
    } satisfies Reponse<unknown>);
  });

  return routeur;
}

type FicheAdherent = NonNullable<Awaited<ReturnType<typeof chargerFiche>>>;

function chargerFiche(tx: Transaction, jardinId: string, utilisateurId: string) {
  return tx.adherent.findFirst({ where: { jardinId, utilisateurId } });
}

/** Fiche de l'adhérent rattachée au compte connecté. */
async function contexte(prisma: PrismaClient, req: Request) {
  const jardin = jardinDe(req);
  const adherent = await dansJardin(prisma, jardin.id, (tx) =>
    chargerFiche(tx, jardin.id, req.utilisateur!.id),
  );
  if (!adherent) {
    throw ErreurApi.introuvable(
      'Aucune fiche adhérent n’est rattachée à ce compte. Contactez le jardin.',
    );
  }
  return { jardin, jardinId: jardin.id, adherent };
}

/** Ce que l'adhérent voit de sa fiche : jamais le jeton iCal ni les identifiants internes. */
function ficheVisible(a: FicheAdherent) {
  return {
    nom: a.nom,
    prenom: a.prenom,
    email: a.email,
    telephone: a.telephone,
    adresse: a.adresse,
    codePostal: a.codePostal,
    ville: a.ville,
    accepteMails: a.accepteMails,
    accepteSms: a.accepteSms,
    consentementLe: a.consentementLe?.toISOString() ?? null,
  };
}
