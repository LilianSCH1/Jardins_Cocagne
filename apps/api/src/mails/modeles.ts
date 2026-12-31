/**
 * Textes des e-mails envoyés aux adhérents. Texte brut : lisible partout, y
 * compris par les lecteurs d'écran, et sans risque d'injection HTML.
 */
export interface Message {
  readonly sujet: string;
  readonly corps: string;
}

const JOURS = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** 2027-03-09 → « mardi 9 mars 2027 ». */
export function dateLisible(iso: string): string {
  const date = new Date(`${iso}T12:00:00Z`);
  const jour = JOURS[date.getUTCDay() || 7];
  const reste = new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  return `${jour} ${reste}`;
}

const signature = (jardin: string) => `\n\nÀ bientôt,\nL'équipe du ${jardin}`;

export function messageBienvenue(p: {
  jardin: string;
  prenom: string;
  produit: string;
  depot: string;
  horaires: string | null;
  premiereLivraison: string;
  nombreLivraisons: number;
}): Message {
  return {
    sujet: `Bienvenue au ${p.jardin}`,
    corps:
      `Bonjour ${p.prenom},\n\n` +
      `Votre inscription est enregistrée : ${p.produit}, ${p.nombreLivraisons} livraisons ` +
      `au dépôt « ${p.depot} »${p.horaires ? ` (${p.horaires})` : ''}.\n` +
      `Premier panier : ${dateLisible(p.premiereLivraison)}.\n\n` +
      `Votre espace adhérent vous permet de suivre vos livraisons, d'annoncer une absence ` +
      `et de changer de dépôt.` +
      signature(p.jardin),
  };
}

export function messageAbsence(p: {
  jardin: string;
  prenom: string;
  date: string;
  annulee: boolean;
}): Message {
  return p.annulee
    ? {
        sujet: 'Absence annulée',
        corps:
          `Bonjour ${p.prenom},\n\nVotre absence du ${dateLisible(p.date)} est annulée : ` +
          `votre panier sera préparé.` +
          signature(p.jardin),
      }
    : {
        sujet: 'Absence enregistrée',
        corps:
          `Bonjour ${p.prenom},\n\nNous avons noté votre absence du ${dateLisible(p.date)} : ` +
          `votre panier ne sera pas préparé ce jour-là. Vous pouvez annuler cette absence ` +
          `depuis votre espace adhérent jusqu'à deux jours avant la livraison.` +
          signature(p.jardin),
      };
}

export function messageChangementDepot(p: {
  jardin: string;
  prenom: string;
  depot: string;
  adresse: string;
  horaires: string | null;
}): Message {
  return {
    sujet: 'Changement de dépôt enregistré',
    corps:
      `Bonjour ${p.prenom},\n\nVos prochains paniers seront déposés à « ${p.depot} », ` +
      `${p.adresse}${p.horaires ? `, ${p.horaires}` : ''}.` +
      signature(p.jardin),
  };
}
