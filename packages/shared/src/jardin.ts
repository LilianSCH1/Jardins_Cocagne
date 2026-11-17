import { z } from 'zod';

/**
 * Sous-domaine d'un jardin : « thaon » pour thaon.cocagne.fr
 * (proposition technique, page 6).
 */
export const schemaSlugJardin = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "L'adresse d'un jardin ne contient que des minuscules sans accent, des chiffres et des tirets.",
  )
  .min(2)
  .max(40);

/** Ce qu'un visiteur ou un partenaire peut lire d'un jardin, sans compte. */
export const schemaJardinPublic = z.object({
  slug: schemaSlugJardin,
  nom: z.string(),
  ville: z.string(),
  codePostal: z.string().length(5),
  position: z.object({ latitude: z.number(), longitude: z.number() }).nullable(),
});

export type JardinPublic = z.infer<typeof schemaJardinPublic>;
