/** Enveloppe des réponses réussies de l'API. */
export interface Reponse<T> {
  donnees: T;
}

/** Enveloppe des réponses en erreur. Le message est affichable tel quel. */
export interface ReponseErreur {
  erreur: {
    code: string;
    message: string;
  };
}
