import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';

import { SessionService } from '../../core/session';

/** Écran de connexion des équipes, des livreurs et des adhérents. */
@Component({
  selector: 'app-connexion',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  templateUrl: './connexion.html',
  styleUrl: './connexion.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Connexion {
  private readonly session = inject(SessionService);
  private readonly routeur = inject(Router);

  protected readonly formulaire = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    motDePasse: ['', Validators.required],
  });
  protected readonly envoi = signal(false);
  protected readonly erreur = signal<string | null>(null);
  protected readonly masque = signal(true);

  protected async envoyer(): Promise<void> {
    if (this.formulaire.invalid) {
      this.formulaire.markAllAsTouched();
      return;
    }
    this.envoi.set(true);
    this.erreur.set(null);
    const { email, motDePasse } = this.formulaire.getRawValue();
    const resultat = await this.session.connecter(email, motDePasse);
    this.envoi.set(false);

    if (resultat.ok) {
      await this.routeur.navigateByUrl(this.session.accueil());
    } else {
      this.erreur.set(resultat.message);
      this.formulaire.controls.motDePasse.reset();
    }
  }
}
