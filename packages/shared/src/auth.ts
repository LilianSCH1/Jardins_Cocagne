import { z } from 'zod';

/** Rôles reconnus par l'API (proposition technique, page 14). */
export const ROLES = ['direction', 'salarie', 'benevole', 'livreur', 'adherent'] as const;
export type RoleApi = (typeof ROLES)[number];

export const schemaConnexion = z.object({
  email: z.email({ error: "L'adresse e-mail n'est pas valide." }).max(254).toLowerCase(),
  motDePasse: z
    .string({ error: 'Le mot de passe est obligatoire.' })
    .min(1, { error: 'Le mot de passe est obligatoire.' })
    .max(200),
});
export type Connexion = z.infer<typeof schemaConnexion>;

/** Personne connectée, telle que l'API la décrit à l'interface. */
export interface UtilisateurConnecte {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  role: RoleApi;
  jardin: { slug: string; nom: string };
}
