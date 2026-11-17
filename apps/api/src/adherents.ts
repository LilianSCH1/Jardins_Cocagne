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
 * Les requêtes ne filtrent pas elles-mêmes sur le jardin : c'est le rôle de RLS,
 * ce qui permet au test d'isolation de vérifier la base et non un `where` oublié.
 * La saisie arrive en phase 2.
 */
export function routesAdherents(prisma: PrismaClient): Router {
  const routeur = Router();
  routeur.use(exigerRole('direction', 'salarie'));

  routeur.get('/', async (req, res) => {
    const adherents = await dansJardin(prisma, jardinDe(req).id, (tx) =>
      tx.adherent.findMany({ select: selection, orderBy: [{ nom: 'asc' }, { prenom: 'asc' }] }),
    );
    const corps: Reponse<AdherentResume[]> = { donnees: adherents };
    res.json(corps);
  });

  routeur.get('/:id', async (req, res) => {
    const id = valider(
      z.uuid({ error: "L'identifiant de l'adhérent n'est pas valide." }),
      req.params.id,
    );
    const adherent = await dansJardin(prisma, jardinDe(req).id, (tx) =>
      tx.adherent.findUnique({ where: { id }, select: selection }),
    );
    if (!adherent) throw ErreurApi.introuvable("Cet adhérent n'existe pas.");
    const corps: Reponse<AdherentResume> = { donnees: adherent };
    res.json(corps);
  });

  return routeur;
}
