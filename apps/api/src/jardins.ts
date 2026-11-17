import type { PrismaClient } from '@prisma/client';
import { schemaSlugJardin, type JardinPublic, type Reponse } from '@cocagne/shared';
import { Router } from 'express';

/** Routes publiques des jardins : la liste du réseau et la fiche d'un jardin. */
export function routesJardins(prisma: PrismaClient): Router {
  const routeur = Router();

  routeur.get('/', async (_req, res) => {
    const jardins = await prisma.jardin.findMany({ orderBy: { nom: 'asc' } });
    const corps: Reponse<JardinPublic[]> = { donnees: jardins.map(versPublic) };
    res.json(corps);
  });

  routeur.get('/:slug', async (req, res) => {
    const slug = schemaSlugJardin.safeParse(req.params.slug);
    const jardin = slug.success
      ? await prisma.jardin.findUnique({ where: { slug: slug.data } })
      : null;
    if (!jardin) {
      res.status(404).json({
        erreur: {
          code: 'introuvable',
          message: `Aucun jardin ne porte l'adresse « ${req.params.slug} ».`,
        },
      });
      return;
    }
    const corps: Reponse<JardinPublic> = { donnees: versPublic(jardin) };
    res.json(corps);
  });

  return routeur;
}

type LigneJardin = Awaited<ReturnType<PrismaClient['jardin']['findFirstOrThrow']>>;

function versPublic(jardin: LigneJardin): JardinPublic {
  return {
    slug: jardin.slug,
    nom: jardin.nom,
    ville: jardin.ville,
    codePostal: jardin.codePostal,
    position:
      jardin.latitude !== null && jardin.longitude !== null
        ? { latitude: jardin.latitude, longitude: jardin.longitude }
        : null,
  };
}
