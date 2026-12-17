import Holidays from 'date-holidays';

/** Date civile stockée en base, toujours interprétée à midi UTC pour éviter les fuseaux. */
export function dateSeule(valeur: string): Date {
  return new Date(`${valeur}T12:00:00.000Z`);
}

export function isoDate(valeur: Date): string {
  return valeur.toISOString().slice(0, 10);
}

export function ajouterJours(valeur: Date, jours: number): Date {
  const copie = new Date(valeur);
  copie.setUTCDate(copie.getUTCDate() + jours);
  return copie;
}

/** 1 = lundi … 7 = dimanche. */
export function jourSemaine(valeur: Date): number {
  return valeur.getUTCDay() || 7;
}

export function estWeekend(valeur: Date): boolean {
  return jourSemaine(valeur) >= 6;
}

export function numeroSemaine(valeur: Date): number {
  const d = new Date(Date.UTC(valeur.getUTCFullYear(), valeur.getUTCMonth(), valeur.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  const debut = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - debut) / 86_400_000 + 1) / 7);
}

export function cleSemaine(valeur: Date): string {
  const jeudi = new Date(
    Date.UTC(valeur.getUTCFullYear(), valeur.getUTCMonth(), valeur.getUTCDate()),
  );
  jeudi.setUTCDate(jeudi.getUTCDate() + 4 - (jeudi.getUTCDay() || 7));
  return `${jeudi.getUTCFullYear()}-W${String(numeroSemaine(valeur)).padStart(2, '0')}`;
}

export interface JourFerie {
  date: string;
  motif: string;
}

/**
 * Jours fériés légaux de France, avec les deux jours propres à l'Alsace-Moselle.
 * `date-holidays` ne fournit pas encore la subdivision Alsace-Moselle : le Vendredi
 * saint (trois jours avant le Lundi de Pâques) et le 26 décembre sont ajoutés ici.
 */
export function joursFeries(annees: readonly number[]): JourFerie[] {
  const calendrier = new Holidays('FR');
  return [...new Set(annees)]
    .flatMap((annee) => {
      const jours = calendrier
        .getHolidays(annee)
        .filter((jour) => jour.type === 'public')
        .map((jour) => ({ date: jour.date.slice(0, 10), motif: jour.name }));
      const paques = jours.find((jour) => jour.motif === 'Lundi de Pâques');
      if (paques) {
        jours.push({
          date: isoDate(ajouterJours(dateSeule(paques.date), -3)),
          motif: 'Vendredi saint',
        });
      }
      jours.push({ date: `${annee}-12-26`, motif: 'Deuxième jour de Noël' });
      return jours;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Du 1er janvier au 31 décembre, ou du 1er avril au 31 mars. */
export function bornesPeriode(
  periode: 'annee_civile' | 'avril_mars',
  annee: number,
  decalage = 0,
): { debut: string; fin: string } {
  if (periode === 'annee_civile') {
    return { debut: `${annee + decalage}-01-01`, fin: `${annee + decalage}-12-31` };
  }
  return { debut: `${annee + decalage}-04-01`, fin: `${annee + decalage + 1}-03-31` };
}

/**
 * Jours de prévenance : une livraison ne se modifie plus (absence, changement de
 * dépôt) à moins de deux jours, car le panier est en préparation la veille.
 */
export const DELAI_PREVENANCE_JOURS = 2;

/** Date civile du jour à Paris, quel que soit le fuseau du serveur. */
export function aujourdhuiParis(maintenant: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(maintenant);
}

/** Première date de livraison que l'adhérent peut encore modifier. */
export function premierJourModifiable(maintenant: Date): string {
  return isoDate(ajouterJours(dateSeule(aujourdhuiParis(maintenant)), DELAI_PREVENANCE_JOURS));
}
