import { describe, expect, it } from 'vitest';

import { placerLivraisons } from '../src/moteur-calendrier.js';
import { numeroSemaine } from '../src/outils/dates.js';

const feries2027 = ['2027-05-06', '2027-05-17', '2027-12-25'];
const base = {
  debut: '2027-01-07',
  fin: '2027-12-30',
  jourLivraison: 4,
  frequence: 'hebdomadaire' as const,
  parite: null,
  fermetures: [],
  feries: feries2027,
};

describe('Moteur de calendrier', () => {
  it('place 25 livraisons et décale l’Ascension du jeudi au vendredi', () => {
    const resultat = placerLivraisons({ ...base, nombreLivraisons: 25 });

    expect(resultat.dates).toHaveLength(25);
    expect(resultat.manquantes).toBe(0);
    expect(resultat.dates).toContain('2027-05-07');
    expect(resultat.dates).not.toContain('2027-05-06');
    expect(
      resultat.dates.every((date) => {
        const jour = new Date(`${date}T12:00:00Z`).getUTCDay();
        return jour !== 0 && jour !== 6;
      }),
    ).toBe(true);
  });

  it('place 20 livraisons en sautant les semaines fermées', () => {
    const resultat = placerLivraisons({
      ...base,
      nombreLivraisons: 20,
      fermetures: ['2027-02-15', '2027-03-15', '2027-04-19', '2027-05-17'],
    });

    expect(resultat.dates).toHaveLength(20);
    expect(resultat.manquantes).toBe(0);
    expect(resultat.dates).not.toContain('2027-02-18');
    expect(resultat.dates).not.toContain('2027-03-18');
    expect(resultat.dates).not.toContain('2027-05-20');
  });

  it('place 17 livraisons en quinzaine avec parité choisie', () => {
    const resultat = placerLivraisons({
      ...base,
      nombreLivraisons: 17,
      frequence: 'quinzaine',
      parite: 1,
      fermetures: ['2027-05-17'],
    });

    expect(resultat.dates).toHaveLength(17);
    expect(new Set(resultat.dates).size).toBe(17);
    const semaines = resultat.dates.map((date) => numeroSemaine(new Date(`${date}T12:00:00Z`)) % 2);
    expect(new Set(semaines)).toEqual(new Set([1]));
  });

  it('place une livraison par mois avec la semaine du mois demandée', () => {
    const resultat = placerLivraisons({
      ...base,
      nombreLivraisons: 12,
      frequence: 'mensuelle',
      semaineDuMois: 2,
    });

    expect(resultat.dates).toHaveLength(12);
    expect(resultat.dates[0]).toBe('2027-01-14');
    expect(resultat.dates[1]).toBe('2027-02-11');
  });

  it('applique un report explicite de fermeture', () => {
    const resultat = placerLivraisons({
      ...base,
      nombreLivraisons: 20,
      feries: ['2027-05-06', ...feries2027],
      decalages: { '2027-05-06': '2027-05-07' },
    });

    expect(resultat.dates).toContain('2027-05-07');
    expect(resultat.dates).not.toContain('2027-05-06');
  });

  it('signale les livraisons impossibles avant la fin de saison', () => {
    const resultat = placerLivraisons({ ...base, fin: '2027-02-25', nombreLivraisons: 25 });

    expect(resultat.dates).toHaveLength(8);
    expect(resultat.manquantes).toBe(17);
  });
});
