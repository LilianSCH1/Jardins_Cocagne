import { z } from 'zod';

/** Date civile au format ISO, sans heure : 2027-05-06. */
const dateIso = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La date doit être au format AAAA-MM-JJ.')
  .refine((valeur) => !Number.isNaN(Date.parse(`${valeur}T00:00:00Z`)), 'Cette date est invalide.');

const texte = (max: number) => z.string().trim().min(1).max(max);
const texteOptionnel = (max: number) => z.string().trim().max(max).nullable().optional();

export const CATEGORIES_DEPOT = ['ouvert', 'reserve', 'professionnel'] as const;
export const PERIODES_ADHESION = ['annee_civile', 'avril_mars'] as const;
export const STATUTS_ABONNEMENT = ['actif', 'suspendu', 'termine'] as const;
export const FREQUENCES = ['hebdomadaire', 'quinzaine', 'mensuelle'] as const;
export const TYPES_FERMETURE = ['ferie', 'fermeture', 'exceptionnelle'] as const;
export const TYPES_CLIENT = ['physique', 'morale'] as const;
export const STATUTS_ADHESION = ['en_attente', 'active', 'expiree', 'annulee'] as const;
export const TYPES_PRODUIT = ['elementaire', 'lot', 'non_alimentaire'] as const;

export const schemaFicheJardin = z
  .object({
    nom: texte(120),
    raisonSociale: texteOptionnel(160),
    siegeSocial: texteOptionnel(300),
    adresseGestion: texteOptionnel(300),
    adresse: texteOptionnel(300),
    codePostal: z.string().regex(/^\d{5}$/, 'Le code postal doit contenir 5 chiffres.'),
    ville: texte(120),
    siret: z
      .string()
      .regex(/^\d{14}$/, 'Le SIRET doit contenir 14 chiffres.')
      .nullable()
      .optional(),
    logoUrl: texteOptionnel(500),
    email: z.email({ error: "L'adresse e-mail n'est pas valide." }).max(254).nullable().optional(),
    telephone: texteOptionnel(20),
    contact: texteOptionnel(120),
    siteWeb: texteOptionnel(300),
    iban: texteOptionnel(34),
    bic: texteOptionnel(11),
    ics: texteOptionnel(35),
    soumisTva: z.boolean().optional(),
    periodeAdhesion: z.enum(PERIODES_ADHESION).optional(),
    dateCharniere: z
      .string()
      .regex(
        /^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/,
        'La date charnière doit être au format MM-JJ.',
      )
      .nullable()
      .optional(),
    tarifTrimestriel: z.number().min(0).max(999999.99).nullable().optional(),
    partReseau: z.number().min(0).max(999999.99).nullable().optional(),
  })
  .partial();

export const schemaSaison = z
  .object({
    nom: texte(80),
    debut: dateIso,
    fin: dateIso,
  })
  .refine(({ debut, fin }) => debut <= fin, {
    message: 'La fin de saison doit suivre son début.',
    path: ['fin'],
  });

export const schemaFermeture = z
  .object({
    /** Ancien alias conservé pour les appels existants (vaut `dateDebut` = `dateFin`). */
    date: dateIso.optional(),
    dateDebut: dateIso.optional(),
    dateFin: dateIso.optional(),
    type: z.enum(TYPES_FERMETURE).optional(),
    motif: texte(120),
  })
  .refine((v) => Boolean(v.dateDebut ?? v.date), {
    message: 'Indiquez la date de début de la fermeture.',
    path: ['dateDebut'],
  })
  .refine(
    (v) => {
      const debut = v.dateDebut ?? v.date;
      const fin = v.dateFin ?? debut;
      return !debut || !fin || debut <= fin;
    },
    { message: 'La fin de fermeture doit suivre son début.', path: ['dateFin'] },
  );

export const schemaDecalageFermeture = z.object({
  tourneeId: z.uuid(),
  dateReport: dateIso,
});

export const schemaCategorieClient = z.object({ nom: texte(80) });
export const schemaTypeAdhesion = z.object({
  nom: texte(80),
  montant: z.number().min(0).max(999999.99),
});

export const schemaAdherent = z.object({
  type: z.enum(TYPES_CLIENT).optional(),
  civilite: texteOptionnel(20),
  raisonSociale: texteOptionnel(160),
  nom: texte(80),
  prenom: texte(80),
  email: z.email({ error: "L'adresse e-mail n'est pas valide." }).max(254).nullish(),
  telephone: texteOptionnel(20),
  telephone2: texteOptionnel(20),
  telephone3: texteOptionnel(20),
  adresse: texteOptionnel(300),
  codePostal: z.string().regex(/^\d{5}$/, 'Le code postal doit contenir 5 chiffres.'),
  ville: texte(120),
  profession: texteOptionnel(120),
  dateNaissance: dateIso.nullable().optional(),
  commentaire: texteOptionnel(1000),
  dispenseAdhesion: z.boolean().optional(),
  categorieId: z.uuid().nullable().optional(),
});

export const schemaAdhesion = z.object({
  adherentId: z.uuid(),
  typeAdhesionId: z.uuid(),
  saisonId: z.uuid(),
  dateDebut: dateIso.nullable().optional(),
  dateFin: dateIso.nullable().optional(),
  payeeLe: dateIso.nullable().optional(),
  statut: z.enum(STATUTS_ADHESION).optional(),
});

export const schemaProduit = z.object({
  nom: texte(120),
  unite: texte(40).optional(),
  prix: z.number().min(0).max(999999.99),
  marge: z.number().min(0).max(100).nullable().optional(),
  type: z.enum(TYPES_PRODUIT).optional(),
  description: texteOptionnel(1000),
  photoUrl: texteOptionnel(500),
  actif: z.boolean().optional(),
});

export const schemaDepot = z.object({
  nom: texte(120),
  adresse: texte(300),
  codePostal: z.string().regex(/^\d{5}$/, 'Le code postal doit contenir 5 chiffres.'),
  ville: texte(120),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  capacite: z.number().int().min(0).max(100000).nullable().optional(),
  actif: z.boolean().optional(),
  categorie: z.enum(CATEGORIES_DEPOT).optional(),
  categorieClientId: z.uuid().nullable().optional(),
  texteReserve: texteOptionnel(300),
  motDePasse: z.string().min(8).max(200).nullable().optional(),
  email: z.email({ error: "L'adresse e-mail n'est pas valide." }).max(254).nullable().optional(),
  siteWeb: texteOptionnel(300),
  photoUrl: texteOptionnel(500),
  presentation: texteOptionnel(1000),
  commentaire: texteOptionnel(1000),
  referent: texteOptionnel(120),
  referentEmail: z
    .email({ error: "L'adresse e-mail du référent n'est pas valide." })
    .max(254)
    .nullable()
    .optional(),
  referentTelephone: texteOptionnel(20),
  telephone: texteOptionnel(20),
  creneauLivraison: texteOptionnel(120),
  horaires: texteOptionnel(300),
});

export const schemaTournee = z.object({
  nom: texte(120),
  nomCourt: texteOptionnel(40),
  jourSemaine: z.number().int().min(1).max(7),
  jourPreparation: z.number().int().min(1).max(7).nullable().optional(),
  couleur: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'La couleur doit être au format #RRGGBB.'),
});

export const schemaArretsTournee = z.object({
  depotIds: z.array(z.uuid()).max(500),
});

export const schemaAbonnement = z
  .object({
    adherentId: z.uuid(),
    produitId: z.uuid(),
    depotId: z.uuid(),
    tourneeId: z.uuid(),
    saisonId: z.uuid(),
    frequence: z.enum(FREQUENCES),
    debut: dateIso,
    fin: dateIso.nullable().optional(),
    nombreLivraisons: z.number().int().min(1).max(100),
    parite: z.number().int().min(0).max(1).nullable().optional(),
    semaineDuMois: z.number().int().min(1).max(5).nullable().optional(),
  })
  .refine(({ debut, fin }) => !fin || debut <= fin, {
    message: 'La fin doit suivre le début.',
    path: ['fin'],
  });

export const schemaDateLivraison = z.object({ date: dateIso, motif: texteOptionnel(300) });

export type FicheJardin = z.infer<typeof schemaFicheJardin>;
export type Saison = z.infer<typeof schemaSaison>;
export type Fermeture = z.infer<typeof schemaFermeture>;
export type CategorieClient = z.infer<typeof schemaCategorieClient>;
export type TypeAdhesion = z.infer<typeof schemaTypeAdhesion>;
export type Adherent = z.infer<typeof schemaAdherent>;
export type Adhesion = z.infer<typeof schemaAdhesion>;
export type Produit = z.infer<typeof schemaProduit>;
export type Depot = z.infer<typeof schemaDepot>;
export type Tournee = z.infer<typeof schemaTournee>;
export type Abonnement = z.infer<typeof schemaAbonnement>;
export type CategorieDepot = (typeof CATEGORIES_DEPOT)[number];
export type PeriodeAdhesion = (typeof PERIODES_ADHESION)[number];
export type StatutAbonnement = (typeof STATUTS_ABONNEMENT)[number];
export type Frequence = (typeof FREQUENCES)[number];
export type TypeFermeture = (typeof TYPES_FERMETURE)[number];
export type TypeClient = (typeof TYPES_CLIENT)[number];
export type StatutAdhesion = (typeof STATUTS_ADHESION)[number];
export type TypeProduit = (typeof TYPES_PRODUIT)[number];
