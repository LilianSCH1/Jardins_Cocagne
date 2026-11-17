import { PrismaClient } from '@prisma/client';

/**
 * Données de développement : le jardin pilote de Thaon et un second jardin, Angers,
 * qui sert à vérifier la séparation des données. Coordonnées de Thaon : Prairie
 * Claudel ; celles d'Angers sont fictives.
 */
const prisma = new PrismaClient();

const jardins = [
  {
    slug: 'thaon',
    nom: 'Jardin de Cocagne de Thaon-les-Vosges',
    codePostal: '88150',
    ville: 'Thaon-les-Vosges',
    latitude: 48.2534,
    longitude: 6.4256,
  },
  {
    slug: 'angers',
    nom: 'Jardin de Cocagne angevin',
    codePostal: '49000',
    ville: 'Angers',
    latitude: 47.4784,
    longitude: -0.5632,
  },
];

for (const jardin of jardins) {
  await prisma.jardin.upsert({ where: { slug: jardin.slug }, update: jardin, create: jardin });
}

console.log(`${jardins.length} jardins prêts.`);
await prisma.$disconnect();
