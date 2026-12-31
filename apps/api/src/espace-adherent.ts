import { randomBytes } from 'node:crypto';

import type { PrismaClient } from '@prisma/client';
import { schemaChangementDepot, schemaPreferences, type Reponse } from '@cocagne/shared';
import { Router, type Request } from 'express';
import { rateLimit } from 'express-rate-limit';

import { exigerRole } from './auth.js';
import { dansJardin, jardinDe, type Transaction } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';
import type { OptionsEspace } from './inscription.js';
import { confierAuxMails } from './mails/envoi.js';
import { messageAbsence, messageChangementDepot } from './mails/modeles.js';
import { preparerMail } from './mails/notifications.js';
import { aujourdhuiParis, dateSeule, isoDate, premierJourModifiable } from './outils/dates.js';
import { depotsDisponibles, reserverPlace, verifierAccesDepot } from './places.js';

/**
 * Espace de l'adhérent connecté (`/api/v1/moi`). Chaque requête part du compte
 * de la session : un adhérent ne peut ni lire ni modifier la fiche d'un autre,
 * même en devinant un identifiant.
 */
export function routesEspaceAdherent(prisma: PrismaClient, options: OptionsEspace): Router {
  const routeur = Router();
  routeur.use(exigerRole('adherent'));

  routeur.get('/', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const aujourdhui = aujourdhuiParis(options.maintenant());
    const donnees = await dansJardin(prisma, jardinId, async (tx) => {
      const [adhesions, abonnements, prochaine] = await Promise.all([
        tx.adhesion.findMany({
          where: { jardinId, adherentId: adherent.id },
          orderBy: { saison: { debut: 'desc' } },
          select: {
            payeeLe: true,
            montant: true,
            saison: { select: { nom: true, debut: true, fin: true } },
            typeAdhesion: { select: { nom: true } },
          },
        }),
        tx.abonnement.findMany({
          where: { jardinId, adherentId: adherent.id, statut: { not: 'termine' } },
          orderBy: { debut: 'desc' },
          select: {
            id: true,
            frequence: true,
            statut: true,
            nombreLivraisons: true,
            produit: { select: { nom: true } },
            saison: { select: { nom: true } },
            depot: {
              select: { id: true, nom: true, adresse: true, ville: true, horaires: true },
            },
            tournee: { select: { nom: true, jourSemaine: true } },
            livraisons: { select: { statut: true, date: true } },
          },
        }),
        tx.livraison.findFirst({
          where: {
            jardinId,
            date: { gte: dateSeule(aujourdhui) },
            statut: { in: ['prevue', 'reportee'] },
            abonnement: { adherentId: adherent.id, statut: 'actif' },
          },
          orderBy: { date: 'asc' },
          select: {
            id: true,
            date: true,
            abonnement: { select: { depot: { select: { nom: true } } } },
          },
        }),
      ]);
      return {
        adherent: ficheVisible(adherent),
        adhesion: adhesions[0]
          ? {
              ...adhesions[0],
              payeeLe: adhesions[0].payeeLe ? isoDate(adhesions[0].payeeLe) : null,
              montant: adhesions[0].montant ? Number(adhesions[0].montant) : null,
              saison: {
                nom: adhesions[0].saison.nom,
                debut: isoDate(adhesions[0].saison.debut),
                fin: isoDate(adhesions[0].saison.fin),
              },
            }
          : null,
        abonnements: abonnements.map(({ livraisons, ...a }) => ({
          ...a,
          livraisons: {
            prevues: livraisons.filter(
              (l) => isoDate(l.date) >= aujourdhui && ['prevue', 'reportee'].includes(l.statut),
            ).length,
            livrees: livraisons.filter((l) => l.statut === 'livree').length,
            absences: livraisons.filter(
              (l) => l.statut === 'absence' || l.statut === 'absence_signalee',
            ).length,
          },
        })),
        prochaineLivraison: prochaine
          ? {
              id: prochaine.id,
              date: isoDate(prochaine.date),
              depot: prochaine.abonnement.depot.nom,
            }
          : null,
      };
    });
    res.json({ donnees } satisfies Reponse<unknown>);
  });

  routeur.get('/livraisons', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const limite = premierJourModifiable(options.maintenant());
    const livraisons = await dansJardin(prisma, jardinId, (tx) =>
      tx.livraison.findMany({
        where: { jardinId, abonnement: { adherentId: adherent.id } },
        orderBy: { date: 'asc' },
        select: {
          id: true,
          date: true,
          statut: true,
          abonnement: {
            select: {
              id: true,
              statut: true,
              produit: { select: { nom: true } },
              depot: { select: { nom: true } },
            },
          },
        },
      }),
    );
    res.json({
      donnees: livraisons.map(({ abonnement, ...l }) => {
        const date = isoDate(l.date);
        const modifiable = abonnement.statut === 'actif' && date >= limite;
        return {
          id: l.id,
          date,
          statut: l.statut,
          abonnementId: abonnement.id,
          produit: abonnement.produit.nom,
          depot: abonnement.depot.nom,
          peutSignalerAbsence: modifiable && (l.statut === 'prevue' || l.statut === 'reportee'),
          peutAnnulerAbsence: modifiable && l.statut === 'absence_signalee',
        };
      }),
    } satisfies Reponse<unknown>);
  });

  routeur.post('/livraisons/:id/absence', async (req, res) => {
    await basculerAbsence(prisma, req, options, true);
    res.status(204).end();
  });

  routeur.delete('/livraisons/:id/absence', async (req, res) => {
    await basculerAbsence(prisma, req, options, false);
    res.status(204).end();
  });

  /** Dépôts où l'abonnement peut être déplacé : même jour de livraison, et de la place. */
  routeur.get('/abonnements/:id/depots', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const depots = await dansJardin(prisma, jardinId, async (tx) => {
      const abonnement = await abonnementDe(tx, jardinId, adherent.id, parametre(req.params['id']));
      const tous = await depotsDisponibles(tx, jardinId, abonnement.saisonId);
      return tous.filter(
        (d) =>
          d.id !== abonnement.depotId &&
          !d.complet &&
          d.jourLivraison === abonnement.tournee?.jourSemaine,
      );
    });
    res.json({ donnees: depots } satisfies Reponse<unknown>);
  });

  /**
   * Le mot de passe d'un dépôt réservé ne doit pas se deviner par essais : cinq
   * échecs par heure et par adhérent, quelle que soit son adresse IP.
   */
  const limiteurDepot = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => req.utilisateur!.id,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new ErreurApi(
          429,
          'trop_de_tentatives',
          'Trop de tentatives de changement de dépôt. Réessayez dans une heure.',
        ),
      ),
  });

  routeur.put('/abonnements/:id/depot', limiteurDepot, async (req, res) => {
    const { depotId, motDePasseDepot } = valider(schemaChangementDepot, req.body);
    const { jardin, jardinId, adherent } = await contexte(prisma, req);
    const mail = await dansJardin(prisma, jardinId, async (tx) => {
      const abonnement = await abonnementDe(tx, jardinId, adherent.id, parametre(req.params['id']));
      if (abonnement.statut !== 'actif') {
        throw new ErreurApi(409, 'abonnement_inactif', 'Cet abonnement n’est pas actif.');
      }
      if (abonnement.depotId === depotId) {
        throw new ErreurApi(400, 'meme_depot', 'Votre panier est déjà livré dans ce dépôt.');
      }
      const depot = await reserverPlace(tx, jardinId, depotId, abonnement.saisonId);
      await verifierAccesDepot(depot, motDePasseDepot);
      // Même jour de livraison : les dates déjà prévues restent valables.
      const arret = await tx.arretTournee.findFirst({
        where: {
          jardinId,
          depotId,
          tournee: { jourSemaine: abonnement.tournee?.jourSemaine ?? -1 },
        },
        orderBy: { tournee: { nom: 'asc' } },
      });
      if (!arret) {
        throw new ErreurApi(
          409,
          'jour_different',
          'Ce dépôt n’est pas livré le même jour que le vôtre : contactez le jardin pour ce changement.',
        );
      }
      await tx.abonnement.update({
        where: { jardinId_id: { jardinId, id: abonnement.id } },
        data: { depotId, tourneeId: arret.tourneeId },
      });
      const nouveau = await tx.depot.findUniqueOrThrow({
        where: { jardinId_id: { jardinId, id: depotId } },
        select: { nom: true, adresse: true, ville: true, horaires: true },
      });
      return preparerMail(tx, {
        jardinId,
        adherentId: adherent.id,
        destinataire: adherent.email,
        message: messageChangementDepot({
          jardin: jardin.nom,
          prenom: adherent.prenom,
          depot: nouveau.nom,
          adresse: `${nouveau.adresse}, ${nouveau.ville}`,
          horaires: nouveau.horaires,
        }),
      });
    });
    confierAuxMails(options.mails, [mail], req.log);
    res.status(204).end();
  });

  routeur.patch('/preferences', async (req, res) => {
    const donnees = valider(schemaPreferences, req.body);
    const { jardinId, adherent } = await contexte(prisma, req);
    const consentementChange =
      (donnees.accepteMails !== undefined && donnees.accepteMails !== adherent.accepteMails) ||
      (donnees.accepteSms !== undefined && donnees.accepteSms !== adherent.accepteSms);
    const fiche = await dansJardin(prisma, jardinId, (tx) =>
      tx.adherent.update({
        where: { jardinId_id: { jardinId, id: adherent.id } },
        data: {
          ...donnees,
          // Preuve du consentement (RGPD, art. 7) : date du dernier choix.
          ...(consentementChange ? { consentementLe: options.maintenant() } : {}),
        },
      }),
    );
    res.json({ donnees: ficheVisible(fiche) } satisfies Reponse<unknown>);
  });

  /** Droit d'accès et de portabilité (RGPD, art. 15 et 20) : toutes les données de l'adhérent. */
  routeur.get('/donnees', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const export_ = await dansJardin(prisma, jardinId, async (tx) => ({
      exporteLe: options.maintenant().toISOString(),
      adherent: ficheVisible(adherent),
      compte: await tx.utilisateur
        .findFirst({
          where: { jardinId, id: req.utilisateur!.id },
          select: {
            email: true,
            nom: true,
            prenom: true,
            creeLe: true,
            roles: { select: { role: { select: { nom: true } } } },
          },
        })
        .then((c) =>
          c
            ? {
                email: c.email,
                nom: c.nom,
                prenom: c.prenom,
                roles: c.roles.map((l) => l.role.nom),
                creeLe: c.creeLe,
              }
            : null,
        ),
      adhesions: await tx.adhesion.findMany({
        where: { jardinId, adherentId: adherent.id },
        select: {
          payeeLe: true,
          montant: true,
          saison: { select: { nom: true } },
          typeAdhesion: { select: { nom: true } },
        },
      }),
      abonnements: await tx.abonnement.findMany({
        where: { jardinId, adherentId: adherent.id },
        select: {
          frequence: true,
          debut: true,
          fin: true,
          statut: true,
          produit: { select: { nom: true } },
          depot: { select: { nom: true } },
          saison: { select: { nom: true } },
          livraisons: { select: { date: true, statut: true }, orderBy: { date: 'asc' } },
        },
      }),
      emails: await tx.notification.findMany({
        where: { jardinId, adherentId: adherent.id },
        select: { sujet: true, statut: true, creeLe: true, envoyeeLe: true },
        orderBy: { creeLe: 'asc' },
      }),
    }));
    res
      .set('Content-Disposition', 'attachment; filename="mes-donnees-cocagne.json"')
      .set('Cache-Control', 'no-store')
      .json({ donnees: export_ });
  });

  /** Lien d'abonnement iCal ; créé à la première demande. */
  routeur.get('/calendrier', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const jeton = adherent.jetonCalendrier ?? (await nouveauJeton(prisma, jardinId, adherent.id));
    res.set('Cache-Control', 'no-store').json({ donnees: { url: `/api/v1/ical/${jeton}.ics` } });
  });

  /** Nouveau lien : l'ancien cesse aussitôt de fonctionner (lien partagé par erreur…). */
  routeur.post('/calendrier/renouveler', async (req, res) => {
    const { jardinId, adherent } = await contexte(prisma, req);
    const jeton = await nouveauJeton(prisma, jardinId, adherent.id);
    res.set('Cache-Control', 'no-store').json({ donnees: { url: `/api/v1/ical/${jeton}.ics` } });
  });

  return routeur;
}

type FicheAdherent = NonNullable<Awaited<ReturnType<typeof chargerFiche>>>;

function chargerFiche(tx: Transaction, jardinId: string, utilisateurId: string) {
  return tx.adherent.findFirst({ where: { jardinId, utilisateurId } });
}

/** Fiche de l'adhérent rattachée au compte connecté. */
async function contexte(prisma: PrismaClient, req: Request) {
  const jardin = jardinDe(req);
  const adherent = await dansJardin(prisma, jardin.id, (tx) =>
    chargerFiche(tx, jardin.id, req.utilisateur!.id),
  );
  if (!adherent) {
    throw ErreurApi.introuvable(
      'Aucune fiche adhérent n’est rattachée à ce compte. Contactez le jardin.',
    );
  }
  return { jardin, jardinId: jardin.id, adherent };
}

/** Ce que l'adhérent voit de sa fiche : jamais le jeton iCal ni les identifiants internes. */
function ficheVisible(a: FicheAdherent) {
  return {
    nom: a.nom,
    prenom: a.prenom,
    email: a.email,
    telephone: a.telephone,
    adresse: a.adresse,
    codePostal: a.codePostal,
    ville: a.ville,
    accepteMails: a.accepteMails,
    accepteSms: a.accepteSms,
    consentementLe: a.consentementLe?.toISOString() ?? null,
  };
}

async function abonnementDe(tx: Transaction, jardinId: string, adherentId: string, id: string) {
  // Filtre sur l'adhérent : l'abonnement d'un autre est « introuvable », pas « interdit ».
  const abonnement = await tx.abonnement.findFirst({
    where: { jardinId, id, adherentId },
    include: { tournee: { select: { jourSemaine: true } } },
  });
  if (!abonnement) throw ErreurApi.introuvable("Cet abonnement n'existe pas.");
  return abonnement;
}

async function basculerAbsence(
  prisma: PrismaClient,
  req: Request,
  options: OptionsEspace,
  absent: boolean,
): Promise<void> {
  const { jardin, jardinId, adherent } = await contexte(prisma, req);
  const id = parametre(req.params['id']);
  const maintenant = options.maintenant();
  const mail = await dansJardin(prisma, jardinId, async (tx) => {
    const [ligne] = await tx.$queryRaw<{ id: string }[]>`
      SELECT l.id FROM livraisons l
      JOIN abonnements a ON a.jardin_id = l.jardin_id AND a.id = l.abonnement_id
      WHERE l.jardin_id = ${jardinId}::uuid AND l.id = ${id}::uuid
        AND a.adherent_id = ${adherent.id}::uuid
      FOR UPDATE OF l`;
    if (!ligne) throw ErreurApi.introuvable("Cette livraison n'existe pas.");
    const livraison = await tx.livraison.findUniqueOrThrow({
      where: { id },
      include: { abonnement: { select: { statut: true } } },
    });
    const date = isoDate(livraison.date);
    if (livraison.abonnement.statut !== 'actif' || date < premierJourModifiable(maintenant)) {
      throw new ErreurApi(
        409,
        'livraison_figee',
        'Cette livraison est trop proche ou déjà passée : contactez le jardin.',
      );
    }
    if (absent && !['prevue', 'reportee'].includes(livraison.statut)) {
      throw new ErreurApi(409, 'absence_impossible', 'Une absence est déjà notée pour ce panier.');
    }
    if (!absent && livraison.statut !== 'absence_signalee') {
      throw new ErreurApi(409, 'aucune_absence', 'Aucune absence n’est annoncée pour ce panier.');
    }
    await tx.livraison.update({
      where: { id },
      data: absent
        ? { statut: 'absence_signalee', absenceSignaleeLe: maintenant }
        : { statut: 'prevue', absenceSignaleeLe: null },
    });
    return preparerMail(tx, {
      jardinId,
      adherentId: adherent.id,
      destinataire: adherent.email,
      message: messageAbsence({
        jardin: jardin.nom,
        prenom: adherent.prenom,
        date,
        annulee: !absent,
      }),
    });
  });
  confierAuxMails(options.mails, [mail], req.log);
}

async function nouveauJeton(prisma: PrismaClient, jardinId: string, adherentId: string) {
  // 32 octets aléatoires : 43 caractères base64url, impossibles à deviner.
  const jeton = randomBytes(32).toString('base64url');
  await dansJardin(prisma, jardinId, (tx) =>
    tx.adherent.update({
      where: { jardinId_id: { jardinId, id: adherentId } },
      data: { jetonCalendrier: jeton },
    }),
  );
  return jeton;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Identifiant de l'URL ; un identifiant mal formé désigne une ressource introuvable. */
function parametre(valeur: string | string[] | undefined): string {
  const id = Array.isArray(valeur) ? (valeur[0] ?? '') : (valeur ?? '');
  if (!UUID.test(id)) throw ErreurApi.introuvable('Cette ressource n’existe pas.');
  return id;
}
