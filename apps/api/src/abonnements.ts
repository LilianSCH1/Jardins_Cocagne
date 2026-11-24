import type { PrismaClient } from '@prisma/client';
import { schemaAbonnement, schemaProduit, STATUTS_ABONNEMENT } from '@cocagne/shared';
import { Router } from 'express';
import { z } from 'zod';

import { exigerRole } from './auth.js';
import { dansJardin, jardinDe } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';
import { dateSeule, isoDate } from './outils/dates.js';

const schemaStatut = z.object({ statut: z.enum(STATUTS_ABONNEMENT) });

/** Paniers et abonnements : la capacité d'un dépôt est verrouillée en base. */
export function routesProduits(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie'));
  routeur.get('/', async (req, res) => {
    const { id } = jardinDe(req);
    res.json({
      donnees: await dansJardin(prisma, id, (tx) =>
        tx.produit.findMany({ where: { jardinId: id }, orderBy: { nom: 'asc' } }),
      ),
    });
  });
  routeur.post('/', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaProduit, req.body);
    const { id } = jardinDe(req);
    const produit = await dansJardin(prisma, id, (tx) =>
      tx.produit.create({ data: { jardinId: id, ...donnees } }),
    );
    res.status(201).json({ donnees: { ...produit, prix: Number(produit.prix) } });
  });
  routeur.patch('/:id', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaProduit.partial(), req.body);
    const { id: jardinId } = jardinDe(req);
    const produit = await dansJardin(prisma, jardinId, (tx) =>
      tx.produit.update({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        data: donnees,
      }),
    );
    res.json({ donnees: { ...produit, prix: Number(produit.prix) } });
  });
  routeur.delete('/:id', exigerRole('direction'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.produit.delete({
          where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        }),
      );
    } catch {
      throw new ErreurApi(
        409,
        'produit_utilise',
        'Ce produit est encore utilisé par un abonnement.',
      );
    }
    res.status(204).end();
  });
  return routeur;
}

export function routesAbonnements(prisma: PrismaClient): Router {
  const routeur = Router();

  routeur.get('/', exigerRole('direction', 'salarie', 'benevole'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const abonnements = await dansJardin(prisma, jardinId, (tx) =>
      tx.abonnement.findMany({
        where: { jardinId },
        orderBy: { debut: 'desc' },
        include: {
          adherent: { select: { id: true, nom: true, prenom: true } },
          produit: { select: { id: true, nom: true, prix: true } },
          depot: { select: { id: true, nom: true, capacite: true } },
          tournee: { select: { id: true, nom: true, couleur: true, jourSemaine: true } },
          saison: { select: { id: true, nom: true } },
          _count: { select: { livraisons: true } },
        },
      }),
    );
    res.json({
      donnees: abonnements.map((a) => ({
        ...a,
        debut: isoDate(a.debut),
        fin: a.fin ? isoDate(a.fin) : null,
        produit: { ...a.produit, prix: Number(a.produit.prix) },
        livraisonsGenerees: a._count.livraisons,
        _count: undefined,
      })),
    });
  });

  routeur.post('/', exigerRole('direction', 'salarie'), async (req, res) => {
    const donnees = valider(schemaAbonnement, req.body);
    const { id: jardinId } = jardinDe(req);
    const abonnement = await dansJardin(prisma, jardinId, async (tx) => {
      // Verrou de ligne : deux créations simultanées ne peuvent pas dépasser la capacité.
      const [depot] = await tx.$queryRaw<{ id: string; capacite: number | null }[]>`
        SELECT id, capacite FROM depots
        WHERE jardin_id = ${jardinId}::uuid AND id = ${donnees.depotId}::uuid AND actif = true
        FOR UPDATE`;
      if (!depot) throw ErreurApi.introuvable("Ce dépôt n'existe pas ou n'est plus actif.");
      if (depot.capacite !== null) {
        const occupation = await tx.abonnement.count({
          where: {
            jardinId,
            depotId: donnees.depotId,
            saisonId: donnees.saisonId,
            statut: 'actif',
          },
        });
        if (occupation >= depot.capacite) {
          throw new ErreurApi(409, 'depot_complet', 'Ce dépôt est complet.');
        }
      }
      const arret = await tx.arretTournee.findUnique({
        where: { tourneeId_depotId: { tourneeId: donnees.tourneeId, depotId: donnees.depotId } },
      });
      if (!arret) {
        throw new ErreurApi(
          400,
          'depot_hors_tournee',
          "Ce dépôt n'est pas desservi par cette tournée.",
        );
      }
      return tx.abonnement.create({
        data: {
          jardinId,
          ...donnees,
          fin: donnees.fin ? dateSeule(donnees.fin) : null,
          debut: dateSeule(donnees.debut),
        },
      });
    }).catch((erreur: unknown) => {
      if (
        typeof erreur === 'object' &&
        erreur !== null &&
        'code' in erreur &&
        erreur.code === 'P2002'
      ) {
        throw new ErreurApi(
          409,
          'abonnement_existe',
          'Cet adhérent a déjà ce panier pour cette saison.',
        );
      }
      throw erreur;
    });
    res.status(201).json({
      donnees: {
        ...abonnement,
        debut: isoDate(abonnement.debut),
        fin: abonnement.fin ? isoDate(abonnement.fin) : null,
      },
    });
  });

  routeur.patch('/:id', exigerRole('direction', 'salarie'), async (req, res) => {
    const { statut } = valider(schemaStatut, req.body);
    const { id: jardinId } = jardinDe(req);
    const abonnement = await dansJardin(prisma, jardinId, async (tx) => {
      const id = parametre(req.params['id']);
      await tx.$executeRaw`SELECT 1 FROM abonnements WHERE jardin_id = ${jardinId}::uuid AND id = ${id}::uuid FOR UPDATE`;
      return tx.abonnement.update({
        where: { jardinId_id: { jardinId, id } },
        data: { statut },
      });
    });
    res.json({
      donnees: {
        ...abonnement,
        debut: isoDate(abonnement.debut),
        fin: abonnement.fin ? isoDate(abonnement.fin) : null,
      },
    });
  });

  routeur.delete('/:id', exigerRole('direction'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.abonnement.delete({
          where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        }),
      );
    } catch {
      throw new ErreurApi(
        409,
        'abonnement_historique',
        'Cet abonnement porte des livraisons : suspendez-le plutôt que le supprimer.',
      );
    }
    res.status(204).end();
  });

  return routeur;
}

function parametre(valeur: string | string[] | undefined): string {
  return Array.isArray(valeur) ? (valeur[0] ?? '') : (valeur ?? '');
}
