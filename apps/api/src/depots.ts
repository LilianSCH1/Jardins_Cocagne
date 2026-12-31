import type { PrismaClient } from '@prisma/client';
import {
  schemaArretsTournee,
  schemaDepot,
  schemaTournee,
  type CategorieDepot,
} from '@cocagne/shared';
import { Router } from 'express';

import { exigerRole, hacherMotDePasse } from './auth.js';
import { dansJardin, jardinDe } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';

const selection = {
  id: true,
  nom: true,
  adresse: true,
  codePostal: true,
  ville: true,
  latitude: true,
  longitude: true,
  capacite: true,
  actif: true,
  categorie: true,
  categorieClientId: true,
  texteReserve: true,
  email: true,
  siteWeb: true,
  photoUrl: true,
  presentation: true,
  commentaire: true,
  referent: true,
  referentEmail: true,
  referentTelephone: true,
  telephone: true,
  creneauLivraison: true,
  horaires: true,
  motDePasse: true,
} as const;

/** Points de dépôt : capacité, catégorie et mot de passe d'accès. */
export function routesDepots(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie', 'benevole'));

  routeur.get('/', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const [depots, occupations] = await dansJardin(prisma, jardinId, (tx) =>
      Promise.all([
        tx.depot.findMany({ where: { jardinId }, select: selection, orderBy: { nom: 'asc' } }),
        tx.abonnement.groupBy({
          by: ['depotId'],
          where: { jardinId, statut: 'actif' },
          _count: { _all: true },
        }),
      ]),
    );
    const compte = new Map(occupations.map((o) => [o.depotId, o._count._all]));
    res.json({
      donnees: depots.map(({ motDePasse, ...depot }) => {
        const occupation = compte.get(depot.id) ?? 0;
        return {
          ...depot,
          occupation,
          complet: depot.capacite !== null && occupation >= depot.capacite,
          protege: motDePasse !== null,
        };
      }),
    });
  });

  routeur.post('/', exigerRole('direction', 'salarie'), async (req, res) => {
    const donnees = valider(schemaDepot, req.body);
    if (donnees.categorie === 'reserve' && !donnees.motDePasse) {
      throw new ErreurApi(
        400,
        'mot_de_passe_requis',
        'Un dépôt réservé doit avoir un mot de passe.',
      );
    }
    const { id: jardinId } = jardinDe(req);
    const { motDePasse, ...champs } = donnees;
    const empreinte = motDePasse ? await hacherMotDePasse(motDePasse) : null;
    const depot = await dansJardin(prisma, jardinId, (tx) =>
      tx.depot.create({
        data: {
          jardinId,
          ...champs,
          motDePasse: empreinte,
        },
        select: selection,
      }),
    );
    res.status(201).json({ donnees: sansSecret(depot) });
  });

  routeur.patch('/:id', exigerRole('direction', 'salarie'), async (req, res) => {
    const donnees = valider(schemaDepot.partial(), req.body);
    const { id: jardinId } = jardinDe(req);
    const { motDePasse, ...champs } = donnees;
    const depot = await dansJardin(prisma, jardinId, async (tx) => {
      const actuel = await tx.depot.findUniqueOrThrow({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        select: { motDePasse: true, categorie: true },
      });
      const categorie = (donnees.categorie ?? actuel.categorie) as CategorieDepot;
      const empreinte =
        motDePasse === undefined
          ? undefined
          : motDePasse
            ? await hacherMotDePasse(motDePasse)
            : null;
      if (categorie === 'reserve' && !(empreinte ?? actuel.motDePasse)) {
        throw new ErreurApi(
          400,
          'mot_de_passe_requis',
          'Un dépôt réservé doit avoir un mot de passe.',
        );
      }
      return tx.depot.update({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        data: { ...champs, ...(empreinte === undefined ? {} : { motDePasse: empreinte }) },
        select: selection,
      });
    });
    res.json({ donnees: sansSecret(depot) });
  });

  routeur.delete('/:id', exigerRole('direction'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.depot.delete({ where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } } }),
      );
    } catch {
      throw new ErreurApi(
        409,
        'depot_utilise',
        'Ce dépôt est encore utilisé par une tournée ou un abonnement.',
      );
    }
    res.status(204).end();
  });

  return routeur;
}

/** Tournées et ordre des arrêts ; le glisser-déposer enregistre la liste complète. */
export function routesTournees(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie', 'benevole', 'livreur'));

  routeur.get('/', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const tournees = await dansJardin(prisma, jardinId, (tx) =>
      tx.tournee.findMany({
        where: { jardinId },
        orderBy: { nom: 'asc' },
        include: {
          arrets: {
            orderBy: { ordre: 'asc' },
            select: {
              ordre: true,
              depot: { select: { id: true, nom: true, ville: true, capacite: true } },
            },
          },
        },
      }),
    );
    res.json({ donnees: tournees });
  });

  routeur.post('/', exigerRole('direction', 'salarie'), async (req, res) => {
    const donnees = valider(schemaTournee, req.body);
    const { id: jardinId } = jardinDe(req);
    const tournee = await dansJardin(prisma, jardinId, (tx) =>
      tx.tournee.create({ data: { jardinId, ...donnees } }),
    );
    res.status(201).json({ donnees: tournee });
  });

  routeur.patch('/:id', exigerRole('direction', 'salarie'), async (req, res) => {
    const donnees = valider(schemaTournee.partial(), req.body);
    const { id: jardinId } = jardinDe(req);
    const tournee = await dansJardin(prisma, jardinId, (tx) =>
      tx.tournee.update({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        data: donnees,
      }),
    );
    res.json({ donnees: tournee });
  });

  routeur.put('/:id/arrets', exigerRole('direction', 'salarie'), async (req, res) => {
    const { depotIds } = valider(schemaArretsTournee, req.body);
    const { id: jardinId } = jardinDe(req);
    const tourneeId = parametre(req.params['id']);
    await dansJardin(prisma, jardinId, async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM tournees WHERE jardin_id = ${jardinId}::uuid AND id = ${tourneeId}::uuid FOR UPDATE`;
      const depots = await tx.depot.findMany({
        where: { jardinId, id: { in: depotIds } },
        select: { id: true },
      });
      if (depots.length !== new Set(depotIds).size) {
        throw new ErreurApi(400, 'depot_inconnu', "Un dépôt n'appartient pas à ce jardin.");
      }
      await tx.arretTournee.deleteMany({ where: { jardinId, tourneeId } });
      if (depotIds.length) {
        await tx.arretTournee.createMany({
          data: depotIds.map((depotId, index) => ({
            jardinId,
            tourneeId,
            depotId,
            ordre: index + 1,
          })),
        });
      }
    });
    res.status(204).end();
  });

  routeur.delete('/:id', exigerRole('direction'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.tournee.delete({
          where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        }),
      );
    } catch {
      throw new ErreurApi(409, 'tournee_utilisee', 'Cette tournée porte encore des abonnements.');
    }
    res.status(204).end();
  });

  return routeur;
}

function sansSecret<T extends { motDePasse: string | null }>(depot: T) {
  const { motDePasse, ...reste } = depot;
  return { ...reste, protege: motDePasse !== null };
}

function parametre(valeur: string | string[] | undefined): string {
  return Array.isArray(valeur) ? (valeur[0] ?? '') : (valeur ?? '');
}
