import type { PrismaClient } from '@prisma/client';
import {
  schemaDecalageFermeture,
  schemaFermeture,
  schemaFicheJardin,
  schemaSaison,
  type Reponse,
} from '@cocagne/shared';
import { Router } from 'express';

import { exigerRole } from './auth.js';
import { dansJardin, jardinDe } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';
import { dateSeule, isoDate, joursFeries } from './outils/dates.js';

interface JardinReglages {
  id: string;
  slug: string;
  nom: string;
  raisonSociale: string | null;
  siegeSocial: string | null;
  adresseGestion: string | null;
  adresse: string | null;
  codePostal: string;
  ville: string;
  siret: string | null;
  logoUrl: string | null;
  email: string | null;
  telephone: string | null;
  contact: string | null;
  siteWeb: string | null;
  iban: string | null;
  bic: string | null;
  ics: string | null;
  soumisTva: boolean;
  periodeAdhesion: string;
  dateCharniere: string | null;
  tarifTrimestriel: number | null;
  partReseau: number | null;
}

/**
 * Réglages du jardin : fiche, saisons, semaines fermées et jours fériés.
 * Les écritures sont réservées à la direction ; les lectures à l'encadrement.
 */
export function routesReglages(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie'));

  routeur.get('/', async (req, res) => {
    const { id } = jardinDe(req);
    const [jardin, saisons, fermetures] = await dansJardin(prisma, id, (tx) =>
      Promise.all([
        tx.jardin.findUniqueOrThrow({ where: { id } }),
        tx.saison.findMany({ where: { jardinId: id }, orderBy: { debut: 'desc' } }),
        tx.fermeture.findMany({
          where: { jardinId: id },
          orderBy: { dateDebut: 'asc' },
          include: { decalages: { select: { tourneeId: true, dateReport: true } } },
        }),
      ]),
    );
    const annees = saisons.flatMap((s) => [s.debut.getUTCFullYear(), s.fin.getUTCFullYear()]);
    const corps: Reponse<unknown> = {
      donnees: {
        jardin: versJardin(jardin),
        saisons: saisons.map(versSaison),
        fermetures: fermetures.map(versFermeture),
        joursFeries: joursFeries(
          annees.length ? annees : [new Date().getUTCFullYear(), new Date().getUTCFullYear() + 1],
        ),
      },
    };
    res.json(corps);
  });

  routeur.patch('/jardin', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaFicheJardin, req.body);
    const { id } = jardinDe(req);
    const jardin = await dansJardin(prisma, id, (tx) =>
      tx.jardin.update({
        where: { id },
        data: {
          ...donnees,
          dateCharniere: donnees.dateCharniere === '' ? null : donnees.dateCharniere,
        },
      }),
    );
    res.json({ donnees: versJardin(jardin) } satisfies Reponse<JardinReglages>);
  });

  routeur.get('/saisons', async (req, res) => {
    const { id } = jardinDe(req);
    const saisons = await dansJardin(prisma, id, (tx) =>
      tx.saison.findMany({ where: { jardinId: id }, orderBy: { debut: 'desc' } }),
    );
    res.json({ donnees: saisons.map(versSaison) } satisfies Reponse<unknown>);
  });

  routeur.post('/saisons', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaSaison, req.body);
    const { id } = jardinDe(req);
    const saison = await dansJardin(prisma, id, (tx) =>
      tx.saison.create({
        data: {
          jardinId: id,
          nom: donnees.nom,
          debut: dateSeule(donnees.debut),
          fin: dateSeule(donnees.fin),
        },
      }),
    );
    res.status(201).json({ donnees: versSaison(saison) } satisfies Reponse<unknown>);
  });

  routeur.patch('/saisons/:id', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaSaison, req.body);
    const { id: jardinId } = jardinDe(req);
    const saison = await dansJardin(prisma, jardinId, (tx) =>
      tx.saison.update({
        where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } },
        data: { nom: donnees.nom, debut: dateSeule(donnees.debut), fin: dateSeule(donnees.fin) },
      }),
    );
    res.json({ donnees: versSaison(saison) } satisfies Reponse<unknown>);
  });

  routeur.delete('/saisons/:id', exigerRole('direction'), async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    try {
      await dansJardin(prisma, jardinId, (tx) =>
        tx.saison.delete({ where: { jardinId_id: { jardinId, id: parametre(req.params['id']) } } }),
      );
    } catch {
      throw new ErreurApi(
        409,
        'saison_utilisee',
        'Cette saison porte encore des adhésions ou des abonnements.',
      );
    }
    res.status(204).end();
  });

  routeur.get('/fermetures', async (req, res) => {
    const { id } = jardinDe(req);
    const fermetures = await dansJardin(prisma, id, (tx) =>
      tx.fermeture.findMany({
        where: { jardinId: id },
        orderBy: { dateDebut: 'asc' },
        include: { decalages: { select: { tourneeId: true, dateReport: true } } },
      }),
    );
    res.json({ donnees: fermetures.map(versFermeture) });
  });

  routeur.post('/fermetures', exigerRole('direction'), async (req, res) => {
    const donnees = valider(schemaFermeture, req.body);
    const debut = donnees.dateDebut ?? donnees.date!;
    const fin = donnees.dateFin ?? debut;
    const { id } = jardinDe(req);
    try {
      const fermeture = await dansJardin(prisma, id, (tx) =>
        tx.fermeture.create({
          data: {
            jardinId: id,
            dateDebut: dateSeule(debut),
            dateFin: dateSeule(fin),
            type: donnees.type ?? 'fermeture',
            motif: donnees.motif,
          },
          include: { decalages: { select: { tourneeId: true, dateReport: true } } },
        }),
      );
      res.status(201).json({ donnees: versFermeture(fermeture) });
    } catch (erreur) {
      if (
        typeof erreur === 'object' &&
        erreur !== null &&
        'code' in erreur &&
        erreur.code === 'P2002'
      ) {
        throw new ErreurApi(409, 'fermeture_existe', 'Cette période est déjà fermée.');
      }
      throw erreur;
    }
  });

  routeur.put('/fermetures/:id/decalages', exigerRole('direction'), async (req, res) => {
    const { tourneeId, dateReport } = valider(schemaDecalageFermeture, req.body);
    const { id: jardinId } = jardinDe(req);
    const fermetureId = parametre(req.params['id']);
    const decalage = await dansJardin(prisma, jardinId, async (tx) => {
      const fermeture = await tx.fermeture.findUnique({
        where: { jardinId_id: { jardinId, id: fermetureId } },
        select: { id: true },
      });
      if (!fermeture) throw ErreurApi.introuvable("Cette fermeture n'existe pas.");
      const tournee = await tx.tournee.findUnique({
        where: { jardinId_id: { jardinId, id: tourneeId } },
        select: { id: true },
      });
      if (!tournee) throw ErreurApi.introuvable("Cette tournée n'existe pas.");
      return tx.decalageFermeture.upsert({
        where: { fermetureId_tourneeId: { fermetureId, tourneeId } },
        create: { jardinId, fermetureId, tourneeId, dateReport: dateSeule(dateReport) },
        update: { dateReport: dateSeule(dateReport) },
      });
    });
    res.json({
      donnees: {
        fermetureId: decalage.fermetureId,
        tourneeId: decalage.tourneeId,
        dateReport: isoDate(decalage.dateReport),
      },
    });
  });

  routeur.delete('/fermetures/:id', exigerRole('direction'), async (req, res) => {
    const { id } = jardinDe(req);
    await dansJardin(prisma, id, (tx) =>
      tx.fermeture.delete({ where: { id: parametre(req.params['id']) } }),
    );
    res.status(204).end();
  });

  routeur.get('/jours-feries', (req, res) => {
    const annee = Number(req.query['annee'] ?? new Date().getUTCFullYear());
    const annees = Number.isInteger(annee) ? [annee, annee + 1] : [new Date().getUTCFullYear()];
    res.json({ donnees: joursFeries(annees) });
  });

  return routeur;
}

function parametre(valeur: string | string[] | undefined): string {
  return Array.isArray(valeur) ? (valeur[0] ?? '') : (valeur ?? '');
}

function versJardin(jardin: {
  id: string;
  slug: string;
  nom: string;
  raisonSociale: string | null;
  siegeSocial: string | null;
  adresseGestion: string | null;
  adresse: string | null;
  codePostal: string;
  ville: string;
  siret: string | null;
  logoUrl: string | null;
  email: string | null;
  telephone: string | null;
  contact: string | null;
  siteWeb: string | null;
  iban: string | null;
  bic: string | null;
  ics: string | null;
  soumisTva: boolean;
  periodeAdhesion: string;
  dateCharniere: string | null;
  tarifTrimestriel: { toNumber(): number } | null;
  partReseau: { toNumber(): number } | null;
}): JardinReglages {
  return {
    ...jardin,
    tarifTrimestriel: jardin.tarifTrimestriel ? Number(jardin.tarifTrimestriel) : null,
    partReseau: jardin.partReseau ? Number(jardin.partReseau) : null,
  };
}

function versFermeture(f: {
  id: string;
  dateDebut: Date;
  dateFin: Date;
  type: string;
  motif: string;
  decalages: { tourneeId: string; dateReport: Date }[];
}) {
  return {
    id: f.id,
    date: isoDate(f.dateDebut),
    dateDebut: isoDate(f.dateDebut),
    dateFin: isoDate(f.dateFin),
    type: f.type,
    motif: f.motif,
    decalages: f.decalages.map((d) => ({
      tourneeId: d.tourneeId,
      dateReport: isoDate(d.dateReport),
    })),
  };
}

function versSaison(saison: { id: string; nom: string; debut: Date; fin: Date }) {
  return { id: saison.id, nom: saison.nom, debut: isoDate(saison.debut), fin: isoDate(saison.fin) };
}
