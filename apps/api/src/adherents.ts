import type { PrismaClient } from '@prisma/client';
import type { Reponse } from '@cocagne/shared';
import { Router } from 'express';
import { z } from 'zod';

import { exigerRole } from './auth.js';
import { dansJardin, jardinDe } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';

/** Fiche résumée d'un adhérent, pour les listes de la gestion. */
export interface AdherentResume {
  id: string;
  nom: string;
  prenom: string;
  ville: string;
  codePostal: string;
}

const selection = { id: true, nom: true, prenom: true, ville: true, codePostal: true } as const;

/**
 * Consultation des adhérents, réservée à l'encadrement.
 *
 * Chaque requête filtre sur le jardin, et RLS le garantit une seconde fois en
 * base (le test d'isolation vérifie les deux niveaux). La saisie arrive en phase 2.
 */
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
    const corps: Reponse<AdherentResume[]> = { donnees: adherents };
    res.json(corps);
  });

  routeur.get('/:id', async (req, res) => {
    const id = valider(
      z.uuid({ error: "L'identifiant de l'adhérent n'est pas valide." }),
      req.params.id,
    );
    const { id: jardinId } = jardinDe(req);
    const adherent = await dansJardin(prisma, jardinId, (tx) =>
      tx.adherent.findUnique({ where: { id, jardinId }, select: selection }),
    );
    if (!adherent) throw ErreurApi.introuvable("Cet adhérent n'existe pas.");
    const corps: Reponse<AdherentResume> = { donnees: adherent };
    res.json(corps);
  });

  return routeur;
}
