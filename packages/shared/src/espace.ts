import { z } from 'zod';

/**
 * Phase 3 : inscription en ligne et espace adhérent. Ces schémas valident les
 * formulaires côté interface et les requêtes côté API.
 */

const email = z.email({ error: "L'adresse e-mail n'est pas valide." }).max(254).toLowerCase();
const codePostal = z.string().regex(/^\d{5}$/, 'Le code postal doit contenir 5 chiffres.');
const texte = (max: number) => z.string().trim().min(1).max(max);
const texteOptionnel = (max: number) => z.string().trim().max(max).nullable().optional();

/** Longueur minimale d'un mot de passe choisi par un adhérent (recommandation ANSSI). */
export const LONGUEUR_MOT_DE_PASSE = 12;

export const schemaInscription = z.object({
  nom: texte(80),
  prenom: texte(80),
  email,
  telephone: texteOptionnel(20),
  adresse: texteOptionnel(300),
  codePostal,
  ville: texte(120),
  motDePasse: z
    .string()
    .min(LONGUEUR_MOT_DE_PASSE, {
      error: `Le mot de passe doit contenir au moins ${LONGUEUR_MOT_DE_PASSE} caractères.`,
    })
    .max(200),
  saisonId: z.uuid(),
  typeAdhesionId: z.uuid(),
  produitId: z.uuid(),
  depotId: z.uuid(),
  frequence: z.enum(['hebdomadaire', 'quinzaine', 'mensuelle']),
  /** Exigé pour un dépôt réservé (entreprise, résidence…). */
  motDePasseDepot: z.string().max(200).optional(),
  accepteMails: z.boolean().default(false),
  accepteSms: z.boolean().default(false),
  accepteConditions: z.literal(true, {
    error: 'Acceptez les conditions et la politique de confidentialité pour vous inscrire.',
  }),
});

export const schemaChangementDepot = z.object({
  depotId: z.uuid(),
  motDePasseDepot: z.string().max(200).optional(),
});

export const schemaPreferences = z
  .object({
    accepteMails: z.boolean(),
    accepteSms: z.boolean(),
    telephone: texteOptionnel(20),
    adresse: texteOptionnel(300),
  })
  .partial();

/** Un dépôt tel qu'un visiteur ou un adhérent le voit : jamais le mot de passe. */
export interface DepotDisponible {
  id: string;
  nom: string;
  adresse: string;
  codePostal: string;
  ville: string;
  latitude: number | null;
  longitude: number | null;
  horaires: string | null;
  categorie: 'ouvert' | 'reserve';
  /** `null` : pas de limite de places. */
  placesRestantes: number | null;
  complet: boolean;
  /** Jour de livraison (1 = lundi … 7 = dimanche) de la tournée qui le dessert. */
  jourLivraison: number | null;
}

export type Inscription = z.infer<typeof schemaInscription>;
export type ChangementDepot = z.infer<typeof schemaChangementDepot>;
export type Preferences = z.infer<typeof schemaPreferences>;
