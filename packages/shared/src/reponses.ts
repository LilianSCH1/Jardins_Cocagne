/** Réponse réussie de l'API : les données sont toujours sous `donnees`. */
export interface Reponse<T> {
  donnees: T;
}

/** Réponse en erreur de l'API, quel que soit le statut HTTP. */
export interface ReponseErreur {
  erreur: {
    /** Code stable, destiné aux programmes (par exemple `donnees_invalides`). */
    code: string;
    /** Message en français, affichable tel quel. */
    message: string;
    /** Champs refusés, pour une erreur de validation. */
    details?: { champ: string; message: string }[];
  };
}
