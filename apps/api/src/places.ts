import type { DepotDisponible } from '@cocagne/shared';
import argon2 from 'argon2';

import type { Transaction } from './contexte.js';
import { ErreurApi } from './erreurs.js';

/**
 * Dépôts qu'un visiteur ou un adhérent peut choisir pour une saison, avec les
 * places restantes. Les dépôts professionnels (paniers d'entreprise) sont
 * attribués par l'équipe du jardin et n'apparaissent jamais ici.
 */
export async function depotsDisponibles(
  tx: Transaction,
  jardinId: string,
  saisonId: string,
): Promise<DepotDisponible[]> {
  const [depots, occupations] = await Promise.all([
    tx.depot.findMany({
      where: { jardinId, actif: true, categorie: { in: ['ouvert', 'reserve'] } },
      orderBy: { nom: 'asc' },
      select: {
        id: true,
        nom: true,
        adresse: true,
        codePostal: true,
        ville: true,
        latitude: true,
        longitude: true,
        horaires: true,
        categorie: true,
        capacite: true,
        arrets: {
          select: { tournee: { select: { nom: true, jourSemaine: true } } },
          orderBy: { tournee: { nom: 'asc' } },
          take: 1,
        },
      },
    }),
    tx.abonnement.groupBy({
      by: ['depotId'],
      where: { jardinId, saisonId, statut: 'actif' },
      _count: { _all: true },
    }),
  ]);
  const occupes = new Map(occupations.map((o) => [o.depotId, o._count._all]));
  return depots.map(({ capacite, arrets, categorie, ...depot }) => {
    const restantes =
      capacite === null ? null : Math.max(0, capacite - (occupes.get(depot.id) ?? 0));
    return {
      ...depot,
      categorie: categorie as DepotDisponible['categorie'],
      placesRestantes: restantes,
      complet: restantes === 0,
      jourLivraison: arrets[0]?.tournee.jourSemaine ?? null,
    };
  });
}

export interface DepotReserve {
  readonly id: string;
  readonly categorie: 'ouvert' | 'reserve' | 'professionnel';
  readonly motDePasse: string | null;
}

/**
 * Verrouille le dépôt jusqu'à la fin de la transaction, puis vérifie qu'il reste
 * une place pour la saison. Deux inscriptions simultanées sur la dernière place
 * passent l'une après l'autre : la seconde trouve le dépôt complet.
 */
export async function reserverPlace(
  tx: Transaction,
  jardinId: string,
  depotId: string,
  saisonId: string,
): Promise<DepotReserve> {
  const [depot] = await tx.$queryRaw<(DepotReserve & { capacite: number | null })[]>`
    SELECT id, capacite, categorie::text AS categorie, mot_de_passe AS "motDePasse"
    FROM depots
    WHERE jardin_id = ${jardinId}::uuid AND id = ${depotId}::uuid AND actif = true
    FOR UPDATE`;
  if (!depot) throw ErreurApi.introuvable("Ce dépôt n'existe pas ou n'est plus actif.");
  if (depot.capacite !== null) {
    const occupation = await tx.abonnement.count({
      where: { jardinId, depotId, saisonId, statut: 'actif' },
    });
    if (occupation >= depot.capacite) {
      throw new ErreurApi(409, 'depot_complet', 'Ce dépôt est complet.');
    }
  }
  return depot;
}

/**
 * Contrôle d'accès d'un dépôt choisi par un adhérent : jamais un dépôt
 * professionnel, et le mot de passe du dépôt s'il est réservé.
 */
export async function verifierAccesDepot(
  depot: DepotReserve,
  motDePasse: string | undefined,
): Promise<void> {
  if (depot.categorie === 'professionnel') {
    throw ErreurApi.introuvable("Ce dépôt n'existe pas ou n'est plus actif.");
  }
  if (depot.categorie === 'reserve') {
    const valide =
      depot.motDePasse !== null &&
      motDePasse !== undefined &&
      (await argon2.verify(depot.motDePasse, motDePasse));
    if (!valide) {
      throw new ErreurApi(
        403,
        'mot_de_passe_depot',
        'Ce dépôt est réservé : le mot de passe indiqué est incorrect.',
      );
    }
  }
}
