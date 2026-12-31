import {
  ajouterJours,
  cleSemaine,
  dateSeule,
  estWeekend,
  isoDate,
  jourSemaine,
  numeroSemaine,
} from './outils/dates.js';

export interface RegleCalendrier {
  readonly debut: string;
  readonly fin: string;
  /** 1 = lundi … 7 = dimanche. */
  readonly jourLivraison: number;
  readonly frequence: 'hebdomadaire' | 'quinzaine' | 'mensuelle';
  /** 0 = semaines paires, 1 = impaires. */
  readonly parite?: number | null;
  /** 1 à 5 : rang de la semaine dans le mois pour une fréquence mensuelle. */
  readonly semaineDuMois?: number | null;
  readonly nombreLivraisons: number;
  readonly fermetures: readonly string[];
  readonly feries: readonly string[];
  /** Reports explicites par date d'origine (DÉCALER : date fériée -> date de report). */
  readonly decalages?: Readonly<Record<string, string>>;
}

export interface ResultatCalendrier {
  readonly dates: readonly string[];
  /** Livraisons qui n'ont pas pu être placées avant la fin de la saison. */
  readonly manquantes: number;
}

/**
 * Place les livraisons d'un abonnement.
 *
 * Une semaine fermée est sautée en entier. Un férié décale la livraison : vendredi
 * vers jeudi, lundi vers mardi, sinon vers le lendemain. Le décalage recommence si
 * la nouvelle date est aussi fériée, fermée ou un week-end. Aucun week-end n'est
 * jamais retenu. La quinzaine filtre sur la parité de la semaine ISO.
 */
export function placerLivraisons(regle: RegleCalendrier): ResultatCalendrier {
  const debut = dateSeule(regle.debut);
  const fin = dateSeule(regle.fin);
  const fermees = new Set(regle.fermetures.map((date) => cleSemaine(dateSeule(date))));
  const feries = new Set(regle.feries);
  const decalages = regle.decalages ?? {};
  const parite = regle.parite ?? numeroSemaine(debut) % 2;
  const rangMois = regle.semaineDuMois ?? Math.floor((debut.getUTCDate() - 1) / 7) + 1;
  const dates: string[] = [];
  const vues = new Set<string>();

  let candidat = new Date(debut);
  while (jourSemaine(candidat) !== regle.jourLivraison) candidat = ajouterJours(candidat, 1);

  while (candidat <= fin && dates.length < regle.nombreLivraisons) {
    const semaine = cleSemaine(candidat);
    if (regle.frequence === 'quinzaine' && numeroSemaine(candidat) % 2 !== parite) {
      candidat = ajouterJours(candidat, 7);
      continue;
    }
    if (
      regle.frequence === 'mensuelle' &&
      Math.floor((candidat.getUTCDate() - 1) / 7) + 1 !== rangMois
    ) {
      candidat = ajouterJours(candidat, 7);
      continue;
    }
    const cleCandidat = isoDate(candidat);
    const reportExplicite = decalages[cleCandidat];
    if (reportExplicite) {
      const dateReport = dateSeule(reportExplicite);
      if (!estWeekend(dateReport) && !vues.has(reportExplicite)) {
        vues.add(reportExplicite);
        dates.push(reportExplicite);
      }
      candidat = ajouterJours(candidat, 7);
      continue;
    }
    if (fermees.has(semaine)) {
      candidat = ajouterJours(candidat, 7);
      continue;
    }

    let date = candidat;
    if (feries.has(cleCandidat)) {
      const deplacee = decalerFerie(date, feries, fermees);
      if (!deplacee) {
        candidat = ajouterJours(candidat, 7);
        continue;
      }
      date = deplacee;
    }
    if (estWeekend(date) || feries.has(isoDate(date)) || fermees.has(cleSemaine(date))) {
      candidat = ajouterJours(candidat, 7);
      continue;
    }

    const cle = isoDate(date);
    if (!vues.has(cle)) {
      vues.add(cle);
      dates.push(cle);
    }
    candidat = ajouterJours(candidat, 7);
  }

  dates.sort();
  return { dates, manquantes: Math.max(0, regle.nombreLivraisons - dates.length) };
}

function decalerFerie(
  date: Date,
  feries: ReadonlySet<string>,
  fermees: ReadonlySet<string>,
): Date | null {
  const direction = jourSemaine(date) === 5 ? -1 : 1;
  let candidat = date;
  for (let essai = 0; essai < 14; essai++) {
    candidat = ajouterJours(candidat, direction);
    if (estWeekend(candidat)) continue;
    if (fermees.has(cleSemaine(candidat))) return null;
    if (!feries.has(isoDate(candidat))) return candidat;
  }
  return null;
}
