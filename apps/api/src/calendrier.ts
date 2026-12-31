import type { PrismaClient } from '@prisma/client';
import type { Reponse } from '@cocagne/shared';
import { Router } from 'express';
import { z } from 'zod';

import { exigerRole } from './auth.js';
import { dansJardin, jardinDe, type Transaction } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';
import {
  placerLivraisons,
  type RegleCalendrier,
  type ResultatCalendrier,
} from './moteur-calendrier.js';
import { dateSeule, isoDate, joursFeries } from './outils/dates.js';

const schemaGeneration = z.object({ remplacer: z.boolean().optional() });
const schemaDate = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La date doit être au format AAAA-MM-JJ.'),
  motif: z.string().trim().max(300).nullable().optional(),
});

/** Calendrier d'un abonnement, livraisons et feuilles de route. */
export function routesCalendrier(prisma: PrismaClient): Router {
  const routeur = Router();
  const staff = exigerRole('direction', 'salarie', 'benevole', 'livreur');

  routeur.get('/abonnements/:id/calendrier', staff, async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const abonnementId = parametre(req.params['id']);
    const donnees = await dansJardin(prisma, jardinId, async (tx) => {
      const abonnement = await chargerAbonnement(tx, jardinId, abonnementId);
      const livraisons = await tx.livraison.findMany({
        where: { jardinId, abonnementId },
        orderBy: { date: 'asc' },
        select: { id: true, date: true, statut: true },
      });
      return {
        abonnement: {
          id: abonnement.id,
          nombreLivraisons: abonnement.nombreLivraisons,
          frequence: abonnement.frequence,
          tournee: abonnement.tournee,
        },
        livraisons: livraisons.map((l) => ({ ...l, date: isoDate(l.date) })),
        manquantes: Math.max(0, abonnement.nombreLivraisons - livraisons.length),
      };
    });
    res.json({ donnees } satisfies Reponse<unknown>);
  });

  routeur.post('/abonnements/:id/calendrier', staff, async (req, res) => {
    const { remplacer } = valider(schemaGeneration, req.body ?? {});
    const { id: jardinId } = jardinDe(req);
    const abonnementId = parametre(req.params['id']);
    const donnees = await dansJardin(prisma, jardinId, async (tx) => {
      // Sérialise deux générations concurrentes sur le même abonnement.
      const verrou = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM abonnements
        WHERE jardin_id = ${jardinId}::uuid AND id = ${abonnementId}::uuid
        FOR UPDATE`;
      if (!verrou.length) throw ErreurApi.introuvable("Cet abonnement n'existe pas.");
      const abonnement = await chargerAbonnement(tx, jardinId, abonnementId);
      const existantes = await tx.livraison.findMany({
        where: { jardinId, abonnementId },
        select: { statut: true },
      });
      if (existantes.length && !remplacer) {
        const livraisons = await tx.livraison.findMany({
          where: { jardinId, abonnementId },
          orderBy: { date: 'asc' },
          select: { id: true, date: true, statut: true },
        });
        return {
          dates: livraisons.map((l) => isoDate(l.date)),
          manquantes: Math.max(0, abonnement.nombreLivraisons - livraisons.length),
          livraisons: livraisons.map((l) => ({ ...l, date: isoDate(l.date) })),
        };
      }
      if (existantes.some((l) => l.statut === 'livree' || l.statut === 'absence') && !remplacer) {
        throw new ErreurApi(
          409,
          'calendrier_verrouille',
          'Des livraisons sont déjà pointées. Demandez explicitement le remplacement.',
        );
      }
      const resultat = await calculer(tx, jardinId, abonnement);
      if (resultat.manquantes > 0) {
        throw new ErreurApi(
          422,
          'calendrier_incomplet',
          `La saison ne permet de placer que ${resultat.dates.length} livraisons sur ${abonnement.nombreLivraisons}.`,
        );
      }
      await tx.livraison.deleteMany({ where: { jardinId, abonnementId } });
      if (resultat.dates.length) {
        await tx.livraison.createMany({
          data: resultat.dates.map((date) => ({
            jardinId,
            abonnementId,
            depotId: abonnement.depotId,
            tourneeId: abonnement.tourneeId,
            date: dateSeule(date),
          })),
        });
      }
      const livraisons = await tx.livraison.findMany({
        where: { jardinId, abonnementId },
        orderBy: { date: 'asc' },
        select: { id: true, date: true, statut: true },
      });
      return {
        dates: resultat.dates,
        manquantes: 0,
        livraisons: livraisons.map((l) => ({ ...l, date: isoDate(l.date) })),
      };
    });
    res.status(201).json({ donnees } satisfies Reponse<unknown>);
  });

  routeur.get('/livraisons', staff, async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const date = texte(req.query['date']);
    const debut = texte(req.query['debut']);
    const fin = texte(req.query['fin']);
    const tourneeId = texte(req.query['tourneeId']);
    const livraisons = await dansJardin(prisma, jardinId, (tx) =>
      tx.livraison.findMany({
        where: {
          jardinId,
          ...(date ? { date: dateSeule(date) } : {}),
          ...(debut || fin
            ? {
                date: {
                  ...(debut ? { gte: dateSeule(debut) } : {}),
                  ...(fin ? { lte: dateSeule(fin) } : {}),
                },
              }
            : {}),
          ...(tourneeId ? { tourneeId } : {}),
        },
        orderBy: [{ date: 'asc' }, { abonnement: { adherent: { nom: 'asc' } } }],
        include: {
          abonnement: {
            include: {
              adherent: { select: { id: true, nom: true, prenom: true, telephone: true } },
              produit: { select: { id: true, nom: true } },
              depot: { select: { id: true, nom: true } },
              tournee: { select: { id: true, nom: true, nomCourt: true, couleur: true } },
            },
          },
        },
      }),
    );
    res.json({
      donnees: livraisons.map((l) => ({ ...l, date: isoDate(l.date) })),
    } satisfies Reponse<unknown>);
  });

  routeur.patch('/livraisons/:id', staff, async (req, res) => {
    const { date, motif } = valider(schemaDate, req.body);
    const { id: jardinId } = jardinDe(req);
    try {
      const livraison = await dansJardin(prisma, jardinId, async (tx) => {
        const id = parametre(req.params['id']);
        const verrou = await tx.$queryRaw<{ id: string }[]>`
          SELECT id FROM livraisons
          WHERE jardin_id = ${jardinId}::uuid AND id = ${id}::uuid
          FOR UPDATE`;
        if (!verrou.length) throw ErreurApi.introuvable("Cette livraison n'existe pas.");
        const actuelle = await tx.livraison.findUniqueOrThrow({
          where: { id },
          select: { date: true, dateInitiale: true },
        });
        return tx.livraison.update({
          where: { id },
          data: {
            date: dateSeule(date),
            dateInitiale: actuelle.dateInitiale ?? actuelle.date,
            statut: 'reportee',
            ...(motif === undefined ? {} : { motif }),
          },
        });
      });
      res.json({ donnees: { ...livraison, date: isoDate(livraison.date) } });
    } catch (erreur) {
      if (
        typeof erreur === 'object' &&
        erreur !== null &&
        'code' in erreur &&
        erreur.code === 'P2002'
      ) {
        throw new ErreurApi(409, 'date_occupee', 'Une livraison existe déjà à cette date.');
      }
      throw erreur;
    }
  });

  routeur.get('/tournees/:id/feuille-de-route', staff, async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const tourneeId = parametre(req.params['id']);
    const date = texte(req.query['date']);
    if (!date) throw new ErreurApi(400, 'date_absente', 'Indiquez la date de la feuille de route.');
    const donnees = await dansJardin(prisma, jardinId, async (tx) => {
      const tournee = await tx.tournee.findUnique({
        where: { jardinId_id: { jardinId, id: tourneeId } },
        include: {
          arrets: {
            orderBy: { ordre: 'asc' },
            include: { depot: true },
          },
        },
      });
      if (!tournee) throw ErreurApi.introuvable("Cette tournée n'existe pas.");
      const livraisons = await tx.livraison.findMany({
        // Un adhérent qui a annoncé son absence n'a pas de panier à déposer.
        where: {
          jardinId,
          date: dateSeule(date),
          tourneeId,
          statut: { not: 'absence_signalee' },
        },
        include: { abonnement: { include: { adherent: true, produit: true } } },
      });
      const parDepot = new Map<string, typeof livraisons>();
      for (const livraison of livraisons) {
        parDepot.set(livraison.depotId, [...(parDepot.get(livraison.depotId) ?? []), livraison]);
      }
      return {
        tournee: {
          id: tournee.id,
          nom: tournee.nom,
          nomCourt: tournee.nomCourt,
          couleur: tournee.couleur,
          jourSemaine: tournee.jourSemaine,
        },
        date,
        arrets: tournee.arrets.map(({ ordre, depot }) => {
          const colis = parDepot.get(depot.id) ?? [];
          return {
            ordre,
            depot: {
              id: depot.id,
              nom: depot.nom,
              adresse: depot.adresse,
              codePostal: depot.codePostal,
              ville: depot.ville,
              referent: depot.referent,
              telephone: depot.telephone,
              horaires: depot.horaires,
            },
            paniers: colis.length,
            adherents: colis.map((l) => ({
              nom: l.abonnement.adherent.nom,
              prenom: l.abonnement.adherent.prenom,
              produit: l.abonnement.produit.nom,
            })),
          };
        }),
      };
    });
    res.json({ donnees });
  });

  return routeur;
}

async function chargerAbonnement(tx: Transaction, jardinId: string, abonnementId: string) {
  const abonnement = await tx.abonnement.findUnique({
    where: { jardinId_id: { jardinId, id: abonnementId } },
    include: { tournee: true, saison: true, depot: true, adherent: true },
  });
  if (!abonnement) throw ErreurApi.introuvable("Cet abonnement n'existe pas.");
  if (abonnement.statut !== 'actif') {
    throw new ErreurApi(409, 'abonnement_inactif', 'Cet abonnement n’est pas actif.');
  }
  if (!abonnement.tournee) {
    throw new ErreurApi(400, 'tournee_absente', 'Choisissez une tournée pour cet abonnement.');
  }
  return abonnement;
}

async function calculer(
  tx: Transaction,
  jardinId: string,
  abonnement: Awaited<ReturnType<typeof chargerAbonnement>>,
): Promise<ResultatCalendrier> {
  const debut = new Date(Math.max(abonnement.debut.getTime(), abonnement.saison.debut.getTime()));
  const fin = new Date(
    Math.min((abonnement.fin ?? abonnement.saison.fin).getTime(), abonnement.saison.fin.getTime()),
  );
  return calculerDates(tx, jardinId, {
    debut: isoDate(debut),
    fin: isoDate(fin),
    jourLivraison: abonnement.tournee!.jourSemaine,
    frequence: abonnement.frequence,
    parite: abonnement.parite,
    semaineDuMois: abonnement.semaineDuMois,
    nombreLivraisons: abonnement.nombreLivraisons,
    tourneeId: abonnement.tourneeId,
  });
}

/** Place des livraisons en tenant compte des fermetures du jardin, des jours fériés et de DÉCALER. */
export async function calculerDates(
  tx: Transaction,
  jardinId: string,
  regle: Omit<RegleCalendrier, 'fermetures' | 'feries' | 'decalages'> & {
    readonly tourneeId?: string;
  },
): Promise<ResultatCalendrier> {
  const { tourneeId, ...base } = regle;
  const fermetures = await tx.fermeture.findMany({
    where: {
      jardinId,
      dateDebut: { lte: dateSeule(base.fin) },
      dateFin: { gte: dateSeule(base.debut) },
    },
    include: tourneeId ? { decalages: { where: { tourneeId } } } : undefined,
  });
  const datesFermees: string[] = [];
  const decalages: Record<string, string> = {};
  for (const f of fermetures) {
    const decalage =
      tourneeId && 'decalages' in f && Array.isArray(f.decalages) ? f.decalages[0] : undefined;
    if (decalage && 'dateReport' in decalage) {
      decalages[isoDate(f.dateDebut)] = isoDate(decalage.dateReport as Date);
      continue;
    }
    const courant = new Date(f.dateDebut);
    while (courant <= f.dateFin) {
      datesFermees.push(isoDate(courant));
      courant.setUTCDate(courant.getUTCDate() + 1);
    }
  }
  const annees = [Number(base.debut.slice(0, 4)), Number(base.fin.slice(0, 4))];
  return placerLivraisons({
    ...base,
    fermetures: datesFermees,
    feries: joursFeries(annees).map((f) => f.date),
    decalages,
  });
}

function texte(valeur: unknown): string | undefined {
  return typeof valeur === 'string' && valeur.length > 0 ? valeur : undefined;
}

function parametre(valeur: string | string[] | undefined): string {
  return Array.isArray(valeur) ? (valeur[0] ?? '') : (valeur ?? '');
}
