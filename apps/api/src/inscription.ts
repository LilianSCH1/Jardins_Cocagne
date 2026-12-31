import { Prisma, type PrismaClient } from '@prisma/client';
import { schemaInscription, type Reponse } from '@cocagne/shared';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';

import { calculerMontant } from './adherents.js';
import { hacherMotDePasse } from './auth.js';
import { calculerDates } from './calendrier.js';
import { dansJardin, jardinDe, type Transaction } from './contexte.js';
import { ErreurApi, valider } from './erreurs.js';
import { confierAuxMails } from './mails/envoi.js';
import { messageBienvenue } from './mails/modeles.js';
import { preparerMail, type FileMails } from './mails/notifications.js';
import {
  aujourdhuiParis,
  dateSeule,
  isoDate,
  numeroSemaine,
  premierJourModifiable,
} from './outils/dates.js';
import { depotsDisponibles, reserverPlace, verifierAccesDepot } from './places.js';

export interface OptionsEspace {
  readonly mails: FileMails;
  /** Horloge injectée : les tests fixent la date du jour. */
  readonly maintenant: () => Date;
}

/** Plafond du calcul : une saison complète en hebdomadaire ne dépasse pas 53 livraisons. */
const LIVRAISONS_MAX = 100;

/** Même réponse qu'il s'agisse d'un compte ou d'une fiche existante : rien n'est dévoilé de plus. */
const MESSAGE_ADRESSE_CONNUE =
  'Cette adresse e-mail est déjà connue du jardin. Connectez-vous, ou contactez le jardin pour activer votre compte.';

/**
 * Inscription en ligne, sans compte : offre du jardin, places restantes en
 * direct et création de l'adhérent, de son adhésion, de son abonnement et de
 * son calendrier en une seule transaction.
 */
export function routesInscription(
  prisma: PrismaClient,
  options: OptionsEspace & { readonly limite: number },
): Router {
  const routeur = Router();

  routeur.get('/offre', async (req, res) => {
    const { id: jardinId } = jardinDe(req);
    const aujourdhui = dateSeule(aujourdhuiParis(options.maintenant()));
    const offre = await dansJardin(prisma, jardinId, async (tx) => {
      const [saisons, produits, types] = await Promise.all([
        saisonsOuvertes(tx, jardinId, aujourdhui),
        tx.produit.findMany({
          where: { jardinId, actif: true },
          orderBy: { prix: 'asc' },
          select: { id: true, nom: true, prix: true },
        }),
        tx.typeAdhesion.findMany({
          where: { jardinId },
          orderBy: { montant: 'asc' },
          select: { id: true, nom: true, montant: true },
        }),
      ]);
      const saisonId = texte(req.query['saisonId']) ?? saisons[0]?.id;
      return {
        saisons: saisons.map((s) => ({ ...s, debut: isoDate(s.debut), fin: isoDate(s.fin) })),
        produits: produits.map((p) => ({ ...p, prix: Number(p.prix) })),
        typesAdhesion: types.map((t) => ({ ...t, montant: Number(t.montant) })),
        depots: saisonId ? await depotsDisponibles(tx, jardinId, saisonId) : [],
      };
    });
    res.set('Cache-Control', 'no-store').json({ donnees: offre } satisfies Reponse<unknown>);
  });

  /** Places restantes, à rafraîchir pendant que le visiteur remplit le formulaire. */
  routeur.get('/places', async (req, res) => {
    const saisonId = texte(req.query['saisonId']);
    if (!saisonId) throw new ErreurApi(400, 'saison_absente', 'Indiquez la saison.');
    const { id: jardinId } = jardinDe(req);
    const depots = await dansJardin(prisma, jardinId, (tx) =>
      depotsDisponibles(tx, jardinId, saisonId),
    );
    res.set('Cache-Control', 'no-store').json({
      donnees: depots.map(({ id, placesRestantes, complet }) => ({ id, placesRestantes, complet })),
    });
  });

  const limiteur = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: options.limite,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) =>
      next(
        new ErreurApi(
          429,
          'trop_d_inscriptions',
          'Trop d’inscriptions depuis cette adresse. Réessayez dans une heure.',
        ),
      ),
  });

  routeur.post('/', limiteur, async (req, res) => {
    const donnees = valider(schemaInscription, req.body);
    const jardin = jardinDe(req);
    const jardinId = jardin.id;
    // Hachage hors transaction : argon2 est lent, la ligne du dépôt reste verrouillée moins longtemps.
    const empreinte = await hacherMotDePasse(donnees.motDePasse);
    const maintenant = options.maintenant();

    const resultat = await dansJardin(prisma, jardinId, async (tx) => {
      const aujourdhui = dateSeule(aujourdhuiParis(maintenant));
      const saison = (await saisonsOuvertes(tx, jardinId, aujourdhui)).find(
        (s) => s.id === donnees.saisonId,
      );
      if (!saison) {
        throw new ErreurApi(409, 'saison_fermee', 'Les inscriptions à cette saison sont closes.');
      }
      const produit = await tx.produit.findFirst({
        where: { jardinId, id: donnees.produitId, actif: true },
      });
      if (!produit) throw ErreurApi.introuvable("Ce panier n'est plus proposé.");

      const depot = await reserverPlace(tx, jardinId, donnees.depotId, saison.id);
      await verifierAccesDepot(depot, donnees.motDePasseDepot);
      const arret = await tx.arretTournee.findFirst({
        where: { jardinId, depotId: depot.id },
        orderBy: { tournee: { nom: 'asc' } },
        include: { tournee: true },
      });
      if (!arret) {
        throw new ErreurApi(
          409,
          'depot_sans_tournee',
          'Aucune tournée ne dessert encore ce dépôt.',
        );
      }

      const connue = await tx.adherent.findFirst({
        where: { jardinId, email: { equals: donnees.email, mode: 'insensitive' } },
        select: { id: true },
      });
      if (connue) throw new ErreurApi(409, 'adresse_connue', MESSAGE_ADRESSE_CONNUE);

      // Calendrier : du premier jour encore préparable à la fin de la saison.
      const debut = [premierJourModifiable(maintenant), isoDate(saison.debut)].sort().at(-1)!;
      const parite = donnees.frequence === 'quinzaine' ? numeroSemaine(dateSeule(debut)) % 2 : null;
      const { dates } = await calculerDates(tx, jardinId, {
        debut,
        fin: isoDate(saison.fin),
        jourLivraison: arret.tournee.jourSemaine,
        frequence: donnees.frequence,
        parite,
        nombreLivraisons: LIVRAISONS_MAX,
      });
      if (!dates.length) {
        throw new ErreurApi(
          422,
          'saison_terminee',
          'Il ne reste aucune livraison possible cette saison.',
        );
      }

      const roleAdherent = await tx.role.findUniqueOrThrow({
        where: { nom: 'adherent' },
        select: { id: true },
      });
      const utilisateur = await tx.utilisateur.create({
        data: {
          jardinId,
          email: donnees.email,
          nom: donnees.nom,
          prenom: donnees.prenom,
          motDePasse: empreinte,
        },
      });
      await tx.utilisateurRole.create({
        data: { jardinId, utilisateurId: utilisateur.id, roleId: roleAdherent.id },
      });
      const adherent = await tx.adherent.create({
        data: {
          jardinId,
          utilisateurId: utilisateur.id,
          nom: donnees.nom,
          prenom: donnees.prenom,
          email: donnees.email,
          telephone: donnees.telephone ?? null,
          adresse: donnees.adresse ?? null,
          codePostal: donnees.codePostal,
          ville: donnees.ville,
          accepteMails: donnees.accepteMails,
          accepteSms: donnees.accepteSms,
          consentementLe: maintenant,
        },
      });
      await tx.adhesion.create({
        data: {
          jardinId,
          adherentId: adherent.id,
          typeAdhesionId: donnees.typeAdhesionId,
          saisonId: saison.id,
          dateDebut: saison.debut,
          dateFin: saison.fin,
          montant: await calculerMontant(tx, jardinId, donnees.typeAdhesionId, isoDate(aujourdhui)),
        },
      });
      const abonnement = await tx.abonnement.create({
        data: {
          jardinId,
          adherentId: adherent.id,
          produitId: produit.id,
          depotId: depot.id,
          tourneeId: arret.tourneeId,
          saisonId: saison.id,
          frequence: donnees.frequence,
          debut: dateSeule(debut),
          nombreLivraisons: dates.length,
          parite,
        },
      });
      await tx.livraison.createMany({
        data: dates.map((date) => ({
          jardinId,
          abonnementId: abonnement.id,
          depotId: depot.id,
          tourneeId: arret.tourneeId,
          date: dateSeule(date),
        })),
      });

      const nomDepot = await tx.depot.findUniqueOrThrow({
        where: { jardinId_id: { jardinId, id: depot.id } },
        select: { nom: true, horaires: true },
      });
      const mail = await preparerMail(tx, {
        jardinId,
        adherentId: adherent.id,
        destinataire: adherent.email,
        message: messageBienvenue({
          jardin: jardin.nom,
          prenom: adherent.prenom,
          produit: produit.nom,
          depot: nomDepot.nom,
          horaires: nomDepot.horaires,
          premiereLivraison: dates[0]!,
          nombreLivraisons: dates.length,
        }),
      });
      return {
        mail,
        reponse: {
          adherentId: adherent.id,
          abonnementId: abonnement.id,
          premiereLivraison: dates[0]!,
          nombreLivraisons: dates.length,
        },
      };
    }).catch((erreur: unknown) => {
      // Compte déjà ouvert avec cette adresse (contrainte unique jardin + e-mail).
      if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002') {
        throw new ErreurApi(409, 'adresse_connue', MESSAGE_ADRESSE_CONNUE);
      }
      throw erreur;
    });

    confierAuxMails(options.mails, [resultat.mail], req.log);
    res.status(201).json({ donnees: resultat.reponse } satisfies Reponse<unknown>);
  });

  return routeur;
}

/** Saisons dont la fin n'est pas passée, de la plus proche à la plus lointaine. */
function saisonsOuvertes(tx: Transaction, jardinId: string, aujourdhui: Date) {
  return tx.saison.findMany({
    where: { jardinId, fin: { gte: aujourdhui } },
    orderBy: { debut: 'asc' },
    select: { id: true, nom: true, debut: true, fin: true },
  });
}

function texte(valeur: unknown): string | undefined {
  return typeof valeur === 'string' && valeur.length > 0 ? valeur : undefined;
}
