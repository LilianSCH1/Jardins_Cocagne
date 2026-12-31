import { PrismaClient } from '@prisma/client';
import type { RoleApi } from '@cocagne/shared';

import { hacherMotDePasse } from '../src/auth.js';
import { calculerDates } from '../src/calendrier.js';
import { dansJardin, type Transaction } from '../src/contexte.js';
import { dateSeule, isoDate } from '../src/outils/dates.js';

/**
 * Données de développement : le jardin pilote de Thaon et un second jardin, Angers,
 * qui sert à vérifier la séparation des données. Coordonnées de Thaon : Prairie
 * Claudel ; celles d'Angers sont fictives.
 *
 * Le jeu est rechargé à chaque lancement : il efface les données métier des deux
 * jardins. Il refuse de tourner en production.
 *
 * Comptes créés : <role>@<jardin>.test (par exemple direction@thaon.test), tous avec
 * le mot de passe SEED_MOT_DE_PASSE du fichier .env.
 */
const MOT_DE_PASSE_DEV = process.env['SEED_MOT_DE_PASSE'];
if (!MOT_DE_PASSE_DEV) throw new Error('SEED_MOT_DE_PASSE manquant : voir apps/api/.env.example.');

if (process.env['NODE_ENV'] === 'production') {
  throw new Error('Le jeu de données de développement ne se charge pas en production.');
}
const url = process.env['DATABASE_URL_ADMIN'];
if (!url) throw new Error('DATABASE_URL_ADMIN manquante : voir apps/api/.env.example.');

const prisma = new PrismaClient({ datasourceUrl: url });
const empreinte = await hacherMotDePasse(MOT_DE_PASSE_DEV);

interface Description {
  slug: string;
  nom: string;
  codePostal: string;
  ville: string;
  latitude: number;
  longitude: number;
  roles: RoleApi[];
  adherents: [prenom: string, nom: string][];
  depots: [nom: string, adresse: string][];
}

const jardins: Description[] = [
  {
    slug: 'thaon',
    nom: 'Jardin de Cocagne de Thaon-les-Vosges',
    codePostal: '88150',
    ville: 'Thaon-les-Vosges',
    latitude: 48.2534,
    longitude: 6.4256,
    roles: ['direction', 'salarie', 'benevole', 'livreur', 'adherent'],
    adherents: [
      ['Claire', 'Durand'],
      ['Paul', 'Lambert'],
      ['Sophie', 'Marchal'],
    ],
    depots: [
      ['Jardin (Prairie Claudel)', 'Prairie Claudel'],
      ['Épinal centre', 'Place des Vosges'],
      ['Golbey', 'Rue du Général Leclerc'],
    ],
  },
  {
    slug: 'angers',
    nom: 'Jardin de Cocagne angevin',
    codePostal: '49000',
    ville: 'Angers',
    latitude: 47.4784,
    longitude: -0.5632,
    roles: ['direction', 'adherent'],
    adherents: [
      ['Hugo', 'Bernier'],
      ['Léa', 'Poirier'],
    ],
    depots: [['Angers gare', 'Place de la Gare']],
  },
];

// Filtre explicite : le compte propriétaire peut échapper à RLS (superutilisateur),
// un deleteMany sans filtre viderait alors les autres jardins.
async function vider(tx: Transaction, jardinId: string): Promise<void> {
  const ici = { where: { jardinId } };
  await tx.notification.deleteMany(ici);
  await tx.livraison.deleteMany(ici);
  await tx.abonnement.deleteMany(ici);
  await tx.arretTournee.deleteMany(ici);
  await tx.tournee.deleteMany(ici);
  await tx.adhesion.deleteMany(ici);
  await tx.adherent.deleteMany(ici);
  await tx.utilisateurRole.deleteMany(ici);
  await tx.session.deleteMany(ici);
  await tx.utilisateur.deleteMany(ici);
  await tx.depot.deleteMany(ici);
  await tx.produit.deleteMany(ici);
  await tx.typeAdhesion.deleteMany(ici);
  await tx.categorieClient.deleteMany(ici);
  await tx.decalageFermeture.deleteMany(ici);
  await tx.fermeture.deleteMany(ici);
  await tx.saison.deleteMany(ici);
}

for (const { roles, adherents, depots, ...fiche } of jardins) {
  const jardin = await prisma.jardin.upsert({
    where: { slug: fiche.slug },
    update: fiche,
    create: fiche,
  });

  await dansJardin(prisma, jardin.id, async (tx) => {
    await vider(tx, jardin.id);
    const jardinId = jardin.id;

    const catalogueRoles = await tx.role.findMany();
    const roleId = new Map(catalogueRoles.map((r) => [r.nom, r.id]));
    for (const role of roles) {
      const idRole = roleId.get(role);
      if (!idRole) throw new Error(`Rôle manquant en base : ${role}`);
      const utilisateur = await tx.utilisateur.create({
        data: {
          jardinId,
          email: `${role}@${fiche.slug}.test`,
          nom: role === 'adherent' ? adherents[0]![1] : fiche.ville,
          prenom: role === 'adherent' ? adherents[0]![0] : role[0]!.toUpperCase() + role.slice(1),
          motDePasse: empreinte,
        },
      });
      await tx.utilisateurRole.create({
        data: { jardinId, utilisateurId: utilisateur.id, roleId: idRole },
      });
    }
    const compteAdherent = await tx.utilisateur.findFirst({
      where: { jardinId, roles: { some: { role: { nom: 'adherent' } } } },
    });

    const saison = await tx.saison.create({
      data: { jardinId, nom: '2027', debut: new Date('2027-01-04'), fin: new Date('2027-12-17') },
    });
    await tx.fermeture.createMany({
      data: [
        {
          jardinId,
          dateDebut: new Date('2027-05-01'),
          dateFin: new Date('2027-05-01'),
          type: 'ferie',
          motif: 'Fête du Travail',
        },
        {
          jardinId,
          dateDebut: new Date('2027-12-24'),
          dateFin: new Date('2027-12-24'),
          type: 'fermeture',
          motif: 'Fermeture de fin d’année',
        },
      ],
    });
    const categorie = await tx.categorieClient.create({ data: { jardinId, nom: 'Standard' } });
    await tx.categorieClient.create({ data: { jardinId, nom: 'Solidaire' } });
    const type = await tx.typeAdhesion.create({
      data: { jardinId, nom: 'Adhésion annuelle', montant: 20 },
    });
    const produit = await tx.produit.create({
      data: { jardinId, nom: 'Panier moyen', prix: 15.5 },
    });
    await tx.produit.create({ data: { jardinId, nom: 'Petit panier', prix: 10 } });

    const lieux: { id: string }[] = [];
    for (const [nom, adresse] of depots) {
      lieux.push(
        await tx.depot.create({
          data: {
            jardinId,
            nom,
            adresse,
            codePostal: fiche.codePostal,
            ville: fiche.ville,
            capacite: 25,
            referent: 'Équipe du jardin',
            horaires: 'Mardi 17 h – 19 h',
          },
        }),
      );
    }
    const tournee = await tx.tournee.create({
      data: {
        jardinId,
        nom: 'Tournée du mardi',
        nomCourt: 'Mardi',
        jourSemaine: 2,
        jourPreparation: 1,
        couleur: '#c8ec5a',
      },
    });
    await tx.arretTournee.createMany({
      data: lieux.map((depot, i) => ({
        jardinId,
        tourneeId: tournee.id,
        depotId: depot.id,
        ordre: i + 1,
      })),
    });

    for (const [i, [prenom, nom]] of adherents.entries()) {
      const adherent = await tx.adherent.create({
        data: {
          jardinId,
          prenom,
          nom,
          codePostal: fiche.codePostal,
          ville: fiche.ville,
          categorieId: categorie.id,
          // Le premier adhérent est relié au compte adherent@<jardin>.test (espace adhérent).
          utilisateurId: i === 0 ? compteAdherent?.id : undefined,
          email: i === 0 ? compteAdherent?.email : undefined,
          accepteMails: i === 0,
          consentementLe: i === 0 ? new Date() : undefined,
        },
      });
      await tx.adhesion.create({
        data: {
          jardinId,
          adherentId: adherent.id,
          typeAdhesionId: type.id,
          saisonId: saison.id,
          dateDebut: saison.debut,
          dateFin: saison.fin,
        },
      });
      const abonnement = await tx.abonnement.create({
        data: {
          jardinId,
          adherentId: adherent.id,
          produitId: produit.id,
          depotId: lieux[i % lieux.length]!.id,
          saisonId: saison.id,
          tourneeId: tournee.id,
          frequence: 'hebdomadaire',
          debut: saison.debut,
          fin: saison.fin,
          nombreLivraisons: 25,
        },
      });
      const { dates } = await calculerDates(tx, jardinId, {
        debut: isoDate(saison.debut),
        fin: isoDate(saison.fin),
        jourLivraison: tournee.jourSemaine,
        frequence: 'hebdomadaire',
        nombreLivraisons: 25,
      });
      await tx.livraison.createMany({
        data: dates.map((date) => ({
          jardinId,
          abonnementId: abonnement.id,
          depotId: lieux[i % lieux.length]!.id,
          tourneeId: tournee.id,
          date: dateSeule(date),
        })),
      });
    }
  });
}

console.log(`${jardins.length} jardins prêts, comptes <role>@<jardin>.test.`);
await prisma.$disconnect();
