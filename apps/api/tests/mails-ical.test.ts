import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { dansJardin } from '../src/contexte.js';
import { genererIcal } from '../src/ical.js';
import { traiterNotification, type Expediteur } from '../src/mails/envoi.js';
import { connexionRedis } from '../src/mails/file.js';
import { dateLisible } from '../src/mails/modeles.js';
import { admin, preparerJeu, prismaApi } from './jeu-de-test.js';

describe('genererIcal', () => {
  const ics = genererIcal(
    'Paniers – Thaon',
    [
      {
        uid: 'a@cocagne',
        date: '2027-03-09',
        titre: 'Panier : petit, frais',
        lieu: 'Mairie; place de la République, Thaon',
        description: 'Retrait : mardi\n17 h – 19 h',
      },
    ],
    new Date('2027-03-01T09:00:00.123Z'),
  );

  it('produit un événement sur la journée, avec des lignes CRLF', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTAMP:20270301T090000Z');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270309\r\nDTEND;VALUE=DATE:20270310');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('échappe les caractères spéciaux et coupe les lignes à 75 octets', () => {
    const deplie = ics.replace(/\r\n /g, '');
    expect(deplie).toContain('SUMMARY:Panier : petit\\, frais');
    expect(deplie).toContain('LOCATION:Mairie\\; place de la République\\, Thaon');
    expect(deplie).toContain('DESCRIPTION:Retrait : mardi\\n17 h – 19 h');
    for (const ligne of ics.split('\r\n')) expect(Buffer.byteLength(ligne)).toBeLessThanOrEqual(75);
  });
});

describe('Outils des e-mails', () => {
  it('écrit les dates en toutes lettres', () => {
    expect(dateLisible('2027-03-09')).toBe('mardi 9 mars 2027');
  });

  it('lit une adresse Redis complète', () => {
    const motDePasse = ['mot', 'passe'].join('@');
    const adresse = ['rediss://moi:', encodeURIComponent(motDePasse), '@cache.local:6380/2'].join(
      '',
    );
    expect(connexionRedis(adresse)).toMatchObject({
      host: 'cache.local',
      port: 6380,
      username: 'moi',
      password: motDePasse,
      db: 2,
      tls: {},
    });
  });
});

describe('traiterNotification', () => {
  let jardinId: string;
  let id: string;

  beforeAll(async () => {
    const jeu = await preparerJeu();
    jardinId = jeu.thaon.id;
    ({ id } = await dansJardin(admin, jardinId, (tx) =>
      tx.notification.create({
        data: { jardinId, destinataire: 'a@exemple.fr', sujet: 'Sujet', corps: 'Corps' },
      }),
    ));
  });
  afterAll(() => Promise.all([admin.$disconnect(), prismaApi.$disconnect()]));

  const lire = () =>
    dansJardin(admin, jardinId, (tx) => tx.notification.findUniqueOrThrow({ where: { id } }));

  it('note l’échec, puis le passe en « echec » à la dernière tentative', async () => {
    const enPanne: Expediteur = { envoyer: () => Promise.reject(new Error('SMTP injoignable')) };
    await expect(
      traiterNotification(prismaApi, { jardinId, id }, enPanne, { derniereTentative: false }),
    ).rejects.toThrow('SMTP');
    expect(await lire()).toMatchObject({
      statut: 'en_attente',
      tentatives: 1,
      erreur: 'SMTP injoignable',
    });
    await expect(
      traiterNotification(prismaApi, { jardinId, id }, enPanne, { derniereTentative: true }),
    ).rejects.toThrow();
    expect((await lire()).statut).toBe('echec');
  });

  it('envoie une seule fois, même si la tâche est rejouée', async () => {
    const envois: string[] = [];
    const expediteur: Expediteur = {
      envoyer: (m) => Promise.resolve(void envois.push(m.a)),
    };
    const ref = { jardinId, id };
    const options = { derniereTentative: false };
    expect(await traiterNotification(prismaApi, ref, expediteur, options)).toBe('envoyee');
    expect(await traiterNotification(prismaApi, ref, expediteur, options)).toBe('deja_envoyee');
    expect(envois).toEqual(['a@exemple.fr']);
    expect((await lire()).envoyeeLe).not.toBeNull();
  });

  it('ignore une notification d’un autre jardin (RLS)', async () => {
    const jeu = await admin.jardin.findUniqueOrThrow({ where: { slug: 'angers' } });
    const expediteur: Expediteur = { envoyer: () => Promise.resolve() };
    expect(
      await traiterNotification(prismaApi, { jardinId: jeu.id, id }, expediteur, {
        derniereTentative: false,
      }),
    ).toBe('introuvable');
  });
});
