import { inject, signal } from '@angular/core';

import { GestionService, messageErreur } from './gestion.service';

/**
 * Socle commun des écrans de gestion : service partagé, état d'erreur et de
 * confirmation, et exécution d'une action suivie du rechargement de l'écran.
 */
export abstract class GestionPage {
  protected readonly service = inject(GestionService);
  protected readonly erreur = signal('');
  protected readonly message = signal('');

  /** Recharge les données de l'écran. */
  protected abstract charger(): Promise<void>;

  /** Exécute une action, affiche son erreur ou sa confirmation, puis recharge. */
  protected async lancer(
    action: () => Promise<unknown>,
    succes?: string,
    recharger = true,
  ): Promise<void> {
    this.erreur.set('');
    this.message.set('');
    try {
      await action();
      if (succes) this.message.set(succes);
      if (recharger) await this.charger();
    } catch (erreur) {
      this.erreur.set(messageErreur(erreur));
    }
  }

  /** Demande confirmation avant une action destructrice. */
  protected confirmer(question: string): boolean {
    return typeof window === 'undefined' || window.confirm(question);
  }
}
