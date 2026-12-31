import type { Prisma, PrismaClient } from '@prisma/client';
import {
  schemaAdherent,
  schemaAdhesion,
  schemaCategorieClient,
  schemaTypeAdhesion,
  type Reponse,
} from '@cocagne/shared';
import { Router } from 'express';

import { exigerRole } from './auth.js';
import { dansJardin, jardinDe, type Transaction } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';
import { dateSeule, isoDate } from './outils/dates.js';

const selection = {
  id: true,
  type: true,
  civilite: true,
  raisonSociale: true,
  nom: true,
  prenom: true,
  email: true,
  telephone: true,
  telephone2: true,
  telephone3: true,
  adresse: true,
  codePostal: true,
  ville: true,
  profession: true,
  dateNaissance: true,
  commentaire: true,
  dispenseAdhesion: true,
  creeLe: true,
  categorie: { select: { id: true, nom: true } },
} as const;

/** Consultation et saisie des adhérents, réservées à l'encadrement. */
export function routesAdherents(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie'));

  routeur.get('/', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const adherents = await dansJardin(prisma, jardinId, (tx) =>
      tx.adherent.findMany({
        where: { jardinId },
        select: selection,
        orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
      }),
    );
    res.json({ donnees: adherents.map(versAdherent) } satisfies Reponse<unknown>);
  });

  routeur.get('/:id', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const adherent = await dansJardin(prisma, jardinId, (tx) =>
      tx.adherent.findUnique({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        select: {
          ...selection,
          adhesions: {
            select: {
              id: true,
              dateDebut: true,
              dateFin: true,
              statut: true,
              payeeLe: true,
              montant: true,
              saison: { select: { id: true, nom: true } },
              typeAdhesion: { select: { id: true, nom: true } },
            },
            orderBy: { saison: { debut: 'desc' } },
          },
        },
      }),
    );
    if (!adherent) throw ErreurApi.introuvable("Cet adhérent n'existe pas.");
    res.json({
      donnees: {
        ...versAdherent(adherent),
        adhesions: adherent.adhesions.map((a) => ({
          ...a,
          dateDebut: a.dateDebut ? isoDate(a.dateDebut) : null,
          dateFin: a.dateFin ? isoDate(a.dateFin) : null,
          payeeLe: a.payeeLe ? isoDate(a.payeeLe) : null,
          montant: a.montant ? Number(a.montant) : null,
        })),
      },
    });
  });

  routeur.post('/', async (req, res) => {
    const donnees = valider(schemaAdherent, req.body);
    const { id: jardinId } = jardinDe(req);
    const adherent = await dansJardin(prisma, jardinId, (tx) =>
      tx.adherent.create({
        data: {
          jardinId,
          ...donnees,
          email: donnees.email ?? null,
          dateNaissance: donnees.dateNaissance ? dateSeule(donnees.dateNaissance) : null,
          categorieId: donnees.categorieId ?? null,
        },
        select: selection,
      }),
    );
    res.status(201).json({ donnees: versAdherent(adherent) });
  });

  routeur.patch('/:id', async (req, res) => {
    const donnees = valider(schemaAdherent.partial(), req.body);
    const { id: jardinId } = jardinDe(req);
    const adherent = await dansJardin(prisma, jardinId, (tx) =>
      tx.adherent.update({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        data: {
          ...donnees,
          email: donnees.email === undefined ? undefined : (donnees.email ?? null),
          dateNaissance:
            donnees.dateNaissance === undefined
              ? undefined
              : donnees.dateNaissance
                ? dateSeule(donnees.dateNaissance)
                : null,
          categorieId:
            donnees.categorieId === undefined ? undefined : (donnees.categorieId ?? null),
        },
        select: selection,
      }),
    );
    res.json({ donnees: versAdherent(adherent) });
  });

  routeur.delete('/:id', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.adherent.delete({
          where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        }),
      );
    } catch {
      throw new ErreurApi(
        409,
        'adherent_utilise',
        'Cet adhérent porte encore une adhésion ou un abonnement.',
      );
    }
    res.status(204).end();
  });

  return routeur;
}

export function routesCategories(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie'));
  routeur.get('/', async (req, res) => {
    const { id } = jardinDe(req);
    res.json({
      donnees: await dansJardin(prisma, id, (tx) =>
        tx.categorieClient.findMany({ where: { jardinId: id }, orderBy: { nom: 'asc' } }),
      ),
    });
  });
  routeur.post('/', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaCategorieClient, req.body);
    const { id } = jardinDe(req);
    const categorie = await dansJardin(prisma, id, (tx) =>
      tx.categorieClient.create({ data: { jardinId: id, nom: donnees.nom } }),
    );
    res.status(201).json({ donnees: categorie });
  });
  routeur.patch('/:id', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaCategorieClient, req.body);
    const { id: jardinId } = jardinDe(req);
    const categorie = await dansJardin(prisma, jardinId, (tx) =>
      tx.categorieClient.update({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        data: { nom: donnees.nom },
      }),
    );
    res.json({ donnees: categorie });
  });
  routeur.delete('/:id', exigerRole('direction'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.categorieClient.delete({
          where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        }),
      );
    } catch {
      throw new ErreurApi(409, 'categorie_utilisee', 'Cette catégorie est encore utilisée.');
    }
    res.status(204).end();
  });
  return routeur;
}

export function routesTypesAdhesion(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie'));
  routeur.get('/', async (req, res) => {
    const { id } = jardinDe(req);
    const types = await dansJardin(prisma, id, (tx) =>
      tx.typeAdhesion.findMany({ where: { jardinId: id }, orderBy: { nom: 'asc' } }),
    );
    res.json({
      donnees: types.map((t) => ({ ...t, montant: Number(t.montant) })),
    });
  });
  routeur.post('/', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaTypeAdhesion, req.body);
    const { id } = jardinDe(req);
    const type = await dansJardin(prisma, id, (tx) =>
      tx.typeAdhesion.create({ data: { jardinId: id, ...donnees } }),
    );
    res.status(201).json({ donnees: { ...type, montant: Number(type.montant) } });
  });
  routeur.patch('/:id', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaTypeAdhesion, req.body);
    const { id: jardinId } = jardinDe(req);
    const type = await dansJardin(prisma, jardinId, (tx) =>
      tx.typeAdhesion.update({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        data: donnees,
      }),
    );
    res.json({ donnees: { ...type, montant: Number(type.montant) } });
  });
  routeur.delete('/:id', exigerRole('direction'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.typeAdhesion.delete({
          where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        }),
      );
    } catch {
      throw new ErreurApi(409, 'type_utilise', 'Ce type est encore utilisé par une adhésion.');
    }
    res.status(204).end();
  });
  return routeur;
}

export function routesAdhesions(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie'));

  routeur.get('/', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const saisonId = typeof req.query['saisonId'] === 'string' ? req.query['saisonId'] : undefined;
    const adhesions = await dansJardin(prisma, jardinId, (tx) =>
      tx.adhesion.findMany({
        where: { jardinId, ...(saisonId ? { saisonId } : {}) },
        include: {
          adherent: { select: { id: true, nom: true, prenom: true } },
          typeAdhesion: { select: { id: true, nom: true, montant: true } },
          saison: { select: { id: true, nom: true, debut: true, fin: true } },
        },
        orderBy: { saison: { debut: 'desc' } },
      }),
    );
    res.json({
      donnees: adhesions.map((a) => ({
        ...a,
        dateDebut: a.dateDebut ? isoDate(a.dateDebut) : null,
        dateFin: a.dateFin ? isoDate(a.dateFin) : null,
        payeeLe: a.payeeLe ? isoDate(a.payeeLe) : null,
        montant: a.montant ? Number(a.montant) : null,
        typeAdhesion: { ...a.typeAdhesion, montant: Number(a.typeAdhesion.montant) },
        saison: { ...a.saison, debut: isoDate(a.saison.debut), fin: isoDate(a.saison.fin) },
      })),
    });
  });

  routeur.post('/', async (req, res) => {
    const donnees = valider(schemaAdhesion, req.body);
    const { id: jardinId } = jardinDe(req);
    const adhesion = await dansJardin(prisma, jardinId, async (tx) => {
      const montant = await calculerMontant(tx, jardinId, donnees.typeAdhesionId, donnees.payeeLe);
      return tx.adhesion.upsert({
        where: {
          jardinId_adherentId_saisonId: {
            jardinId,
            adherentId: donnees.adherentId,
            saisonId: donnees.saisonId,
          },
        },
        create: {
          jardinId,
          adherentId: donnees.adherentId,
          typeAdhesionId: donnees.typeAdhesionId,
          saisonId: donnees.saisonId,
          dateDebut: donnees.dateDebut ? dateSeule(donnees.dateDebut) : null,
          dateFin: donnees.dateFin ? dateSeule(donnees.dateFin) : null,
          payeeLe: donnees.payeeLe ? dateSeule(donnees.payeeLe) : null,
          montant,
          statut: donnees.statut ?? 'active',
        },
        update: {
          typeAdhesionId: donnees.typeAdhesionId,
          ...(donnees.dateDebut === undefined
            ? {}
            : { dateDebut: donnees.dateDebut ? dateSeule(donnees.dateDebut) : null }),
          ...(donnees.dateFin === undefined
            ? {}
            : { dateFin: donnees.dateFin ? dateSeule(donnees.dateFin) : null }),
          payeeLe: donnees.payeeLe ? dateSeule(donnees.payeeLe) : null,
          montant,
          ...(donnees.statut === undefined ? {} : { statut: donnees.statut }),
        },
      });
    });
    res.status(201).json({
      donnees: {
        ...adhesion,
        dateDebut: adhesion.dateDebut ? isoDate(adhesion.dateDebut) : null,
        dateFin: adhesion.dateFin ? isoDate(adhesion.dateFin) : null,
        payeeLe: adhesion.payeeLe ? isoDate(adhesion.payeeLe) : null,
        montant: adhesion.montant ? Number(adhesion.montant) : null,
      },
    });
  });

  routeur.delete('/:id', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    await dansJardin(prisma, jardinId, (tx) =>
      tx.adhesion.delete({ where: { id: parametre(req.params['id']) } }),
    );
    res.status(204).end();
  });

  return routeur;
}

/** Convertit les dates civiles de la fiche adhérent au format AAAA-MM-JJ. */
function versAdherent<T extends { dateNaissance: Date | null }>(adherent: T) {
  return {
    ...adherent,
    dateNaissance: adherent.dateNaissance ? isoDate(adherent.dateNaissance) : null,
  };
}

/**
 * Tarif plein du type, ou tarif trimestriel après la date charnière du jardin.
 * La date charnière est stockée en MM-JJ : la comparaison ignore l'année.
 */
export async function calculerMontant(
  tx: Transaction,
  jardinId: string,
  typeAdhesionId: string,
  payeeLe?: string | null,
): Promise<Prisma.Decimal> {
  const [type, jardin] = await Promise.all([
    tx.typeAdhesion.findUnique({
      where: { jardinId_id: { jardinId, id: typeAdhesionId } },
      select: { montant: true },
    }),
    tx.jardin.findUnique({
      where: { id: jardinId },
      select: { dateCharniere: true, tarifTrimestriel: true },
    }),
  ]);
  if (!type) throw ErreurApi.introuvable("Ce type d'adhésion n'existe pas.");
  if (
    payeeLe &&
    jardin?.dateCharniere &&
    jardin.tarifTrimestriel &&
    payeeLe.slice(5) > jardin.dateCharniere
  ) {
    return jardin.tarifTrimestriel;
  }
  return type.montant;
}

function parametre(valeur: string | string[] | undefined): string {
  return Array.isArray(valeur) ? (valeur[0] ?? '') : (valeur ?? '');
}
