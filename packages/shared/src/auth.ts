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

/** Accès de démonstration : le rôle à essayer, sans mot de passe (si l'API l'autorise). */
export const schemaAccesDemo = z.object({
  role: z.enum(ROLES, { error: 'Rôle inconnu.' }),
});
export type AccesDemo = z.infer<typeof schemaAccesDemo>;

/** Rôles qu'on peut essayer en démonstration dans le jardin consulté. */
export interface RolesDemo {
  roles: RoleApi[];
}

/** Personne connectée, telle que l'API la décrit à l'interface. */
export interface UtilisateurConnecte {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  /** Rôle principal (conservé pour l'interface ; déduit de `roles`). */
  role: RoleApi;
  /** Ensemble des rôles attribués à l'utilisateur (table `utilisateur_roles`). */
  roles: RoleApi[];
  jardin: { slug: string; nom: string };
}
