# Setup du projet — Jardins de Cocagne

Ce document décrit pas à pas comment le projet Angular a été créé et configuré.
Il sert aussi de guide pour installer le projet sur une nouvelle machine.

---

## Sommaire

1. [Prérequis](#1-prérequis)
2. [Vérification de l'environnement](#2-vérification-de-lenvironnement)
3. [Choix de la version d'Angular](#3-choix-de-la-version-dangular)
4. [Génération du projet](#4-génération-du-projet)
5. [Installation des packages](#5-installation-des-packages)
6. [Personnalisation de l'interface](#6-personnalisation-de-linterface)
7. [Vérification : build et tests](#7-vérification--build-et-tests)
8. [Lancer l'application](#8-lancer-lapplication)
9. [Structure du projet](#9-structure-du-projet)
10. [Installer le projet sur une autre machine](#10-installer-le-projet-sur-une-autre-machine)
11. [Commandes utiles](#11-commandes-utiles)
12. [Organisation des branches Git](#12-organisation-des-branches-git)

---

## 1. Prérequis

| Outil       | Version utilisée | Rôle                                                   |
|-------------|------------------|--------------------------------------------------------|
| Node.js     | 24.13.1          | Environnement d'exécution JavaScript                   |
| npm         | 11.8.0           | Gestionnaire de packages (installé avec Node.js)       |
| Angular CLI | 21.1.4           | Outil en ligne de commande pour créer et gérer le projet |
| Git         | —                | Gestion de versions                                    |

- **Node.js** se télécharge sur https://nodejs.org/ (prendre la version LTS). npm est installé en même temps.
- **Angular CLI** s'installe globalement avec npm :

  ```bash
  npm install -g @angular/cli@21
  ```

  L'option `-g` installe l'outil pour tout le système : la commande `ng` devient alors disponible dans n'importe quel terminal.

---

## 2. Vérification de l'environnement

Avant de créer le projet, on vérifie les versions installées :

```bash
node -v      # affiche v24.13.1
npm -v       # affiche 11.8.0
ng version   # affiche Angular CLI : 21.1.4
```

À ce stade, le dépôt Git contenait seulement :

```
.git/
README.md
```

---

## 3. Choix de la version d'Angular

On a d'abord essayé la dernière version d'Angular (v22) :

```bash
npx @angular/cli@latest new jardins-cocagne ...
```

Cette commande a échoué avec l'erreur :

```
The Angular CLI requires a minimum Node.js version of v22.22.3 or v24.15.0 or v26.0.0.
```

**Explication :** Angular 22 demande Node.js ≥ 24.15.0, et la machine a la v24.13.1.

**Choix retenu :** utiliser **Angular 21**, la version du CLI déjà installée globalement. Elle fonctionne avec la version de Node.js présente sur la machine.

> Pour passer plus tard à Angular 22, il faudra d'abord mettre à jour Node.js (≥ 24.15.0), puis lancer `ng update @angular/core@22 @angular/cli@22`.

---

## 4. Génération du projet

### 4.1 Conflit avec le README existant

Une première tentative de génération directement dans le dépôt a échoué :

```
A merge conflicted on path "/README.md".
```

**Explication :** Angular génère son propre `README.md`, qui entrait en conflit avec celui déjà présent dans le dépôt.

**Solution :** déplacer temporairement le README, générer le projet, puis remettre le README d'origine :

```bash
mv README.md ../README.cocagne.bak     # 1. on met le README de côté
ng new jardins-cocagne ...             # 2. on génère le projet (voir 4.2)
mv -f ../README.cocagne.bak README.md  # 3. on remet le README d'origine
```

### 4.2 Commande de génération

Depuis la racine du dépôt (`Jardins_Cocagne/`) :

```bash
ng new jardins-cocagne --directory . --skip-git --defaults --style=css --ssr=false --routing=false
```

Détail de chaque option :

| Option             | Effet                                                                                     |
|--------------------|-------------------------------------------------------------------------------------------|
| `jardins-cocagne`  | Nom du projet (utilisé dans `package.json` et `angular.json`)                              |
| `--directory .`    | Génère les fichiers dans le dossier courant au lieu de créer un sous-dossier               |
| `--skip-git`       | N'initialise pas Git ni de commit initial (le dépôt existe déjà)                           |
| `--defaults`       | Accepte les réponses par défaut, donc aucune question interactive                          |
| `--style=css`      | Utilise du CSS classique pour les styles (pas de SCSS/Sass/Less)                           |
| `--ssr=false`      | Désactive le rendu côté serveur (Server-Side Rendering), inutile pour une appli simple     |
| `--routing=false`  | Ne configure pas le routeur pour l'instant (une seule page)                                |

La commande crée tous les fichiers de configuration et le code source de départ (voir [section 9](#9-structure-du-projet)).

---

## 5. Installation des packages

À la fin de `ng new`, Angular lance automatiquement `npm install`. Cette commande :

1. lit le fichier `package.json` ;
2. télécharge chaque package listé dans le dossier `node_modules/` ;
3. crée le fichier `package-lock.json`, qui fige les versions exactes installées. Ainsi, tout le monde dans l'équipe obtient les mêmes versions.

Message affiché à la fin :

```
✔ Packages installed successfully.
```

### 5.1 Dépendances de l'application (`dependencies`)

Packages utilisés par l'application quand elle tourne dans le navigateur :

| Package                     | Version   | Rôle                                                       |
|-----------------------------|-----------|------------------------------------------------------------|
| `@angular/core`             | ^21.1.0   | Cœur du framework (composants, signaux, injection…)        |
| `@angular/common`           | ^21.1.0   | Fonctionnalités communes (pipes, directives, HTTP…)        |
| `@angular/compiler`         | ^21.1.0   | Compilateur des templates Angular                          |
| `@angular/platform-browser` | ^21.1.0   | Affichage de l'application dans le navigateur              |
| `@angular/forms`            | ^21.1.0   | Gestion des formulaires                                    |
| `@angular/router`           | ^21.1.0   | Navigation entre pages (installé, pas encore utilisé)      |
| `rxjs`                      | ~7.8.0    | Programmation réactive (Observables)                       |
| `tslib`                     | ^2.3.0    | Fonctions utilitaires utilisées par le code TypeScript compilé |

### 5.2 Dépendances de développement (`devDependencies`)

Packages utilisés seulement pendant le développement (build, tests), jamais envoyés au navigateur :

| Package                 | Version  | Rôle                                                 |
|-------------------------|----------|------------------------------------------------------|
| `@angular/cli`          | ^21.1.4  | Commande `ng` propre au projet                        |
| `@angular/build`        | ^21.1.4  | Système de build (esbuild/Vite)                       |
| `@angular/compiler-cli` | ^21.1.0  | Compilation TypeScript + templates Angular            |
| `typescript`            | ~5.9.2   | Langage TypeScript                                    |
| `vitest`                | ^4.0.8   | Framework de tests unitaires                          |
| `jsdom`                 | ^27.1.0  | Simule un navigateur pour exécuter les tests          |

> **À propos des versions :** `^21.1.0` accepte les mises à jour mineures et correctives (21.x.x), tandis que `~7.8.0` accepte seulement les correctifs (7.8.x).

---

## 6. Personnalisation de l'interface

Par défaut, Angular génère une page de démonstration. Elle a été remplacée par une page minimale qui affiche seulement le titre **« Jardins de Cocagne »**.

### 6.1 `src/app/app.ts` — le composant principal

On change la valeur du titre (stockée dans un *signal*) :

```ts
protected readonly title = signal('Jardins de Cocagne');
```

Un **signal** est une valeur réactive : quand elle change, l'affichage se met à jour automatiquement.

### 6.2 `src/app/app.html` — le template

Tout le contenu de démonstration a été supprimé et remplacé par :

```html
<main>
  <h1>{{ title() }}</h1>
</main>
```

`{{ title() }}` affiche la valeur du signal `title` dans la page (interpolation).

### 6.3 `src/app/app.css` — le style du composant

```css
main {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
}

h1 {
  font-family: system-ui, sans-serif;
  color: #2e7d32;
}
```

- `display: flex` + `align-items` + `justify-content` centrent le titre horizontalement et verticalement.
- `min-height: 100vh` fait occuper au moins toute la hauteur de l'écran à `main`.
- `#2e7d32` est un vert, en rapport avec le thème des jardins.

### 6.4 `src/styles.css` — styles globaux

Ajout de :

```css
html, body { margin: 0; }
```

Cette règle supprime la marge par défaut du navigateur. Sans elle, une barre de défilement apparaît avec `min-height: 100vh`.

### 6.5 `src/index.html` — la page HTML racine

- `<html lang="en">` → `<html lang="fr">` : le site est en français (utile pour l'accessibilité et le référencement).
- `<title>JardinsCocagne</title>` → `<title>Jardins de Cocagne</title>` : texte affiché dans l'onglet du navigateur.

### 6.6 `src/app/app.spec.ts` — le test unitaire

Le test généré vérifiait l'ancien texte `Hello, jardins-cocagne`. Il a été adapté au nouveau titre :

```ts
expect(compiled.querySelector('h1')?.textContent).toContain('Jardins de Cocagne');
```

---

## 7. Vérification : build et tests

### 7.1 Compilation

```bash
npx ng build
```

Cette commande compile l'application en version de production dans `dist/jardins-cocagne/`. Résultat :

```
Application bundle generation complete.
Output location: ...\Jardins_Cocagne\dist\jardins-cocagne
```

### 7.2 Tests unitaires

```bash
npx ng test --watch=false
```

L'option `--watch=false` lance les tests une seule fois, au lieu de les relancer à chaque modification. Résultat :

```
Test Files  1 passed (1)
     Tests  2 passed (2)
```

Les 2 tests vérifient que :
1. le composant `App` se crée correctement ;
2. le `<h1>` contient bien « Jardins de Cocagne ».

---

## 8. Lancer l'application

```bash
npm start
```

(équivalent à `ng serve`)

Ouvrir ensuite **http://localhost:4200** dans un navigateur.
Le serveur de développement recharge la page automatiquement à chaque modification du code.
Pour l'arrêter : `Ctrl + C` dans le terminal.

---

## 9. Structure du projet

```
Jardins_Cocagne/
├── .vscode/              # Réglages et extensions recommandées pour VS Code
├── public/
│   └── favicon.ico       # Icône de l'onglet du navigateur
├── src/
│   ├── app/
│   │   ├── app.ts        # Composant principal (logique)
│   │   ├── app.html      # Composant principal (template)
│   │   ├── app.css       # Composant principal (style)
│   │   ├── app.spec.ts   # Tests du composant principal
│   │   └── app.config.ts # Configuration globale de l'application
│   ├── index.html        # Page HTML racine
│   ├── main.ts           # Point d'entrée : démarre l'application
│   └── styles.css        # Styles globaux
├── .editorconfig         # Règles d'indentation/encodage partagées entre éditeurs
├── .gitignore            # Fichiers ignorés par Git (node_modules, dist…)
├── angular.json          # Configuration du CLI Angular (build, serve, test)
├── package.json          # Dépendances et scripts npm
├── package-lock.json     # Versions exactes des dépendances installées
├── tsconfig.json         # Configuration TypeScript commune
├── tsconfig.app.json     # Configuration TypeScript de l'application
├── tsconfig.spec.json    # Configuration TypeScript des tests
├── README.md             # Présentation du projet (fichier d'origine conservé)
└── SETUP.md              # Ce document
```

Les dossiers `node_modules/` et `dist/` sont générés localement. Ils sont ignorés par Git (voir `.gitignore`) et ne doivent pas être commités.

---

## 10. Installer le projet sur une autre machine

Pour un membre de l'équipe qui récupère le projet :

```bash
# 1. Cloner le dépôt
git clone <url-du-depot>
cd Jardins_Cocagne

# 2. Vérifier la version de Node.js (≥ 20.19 requis par Angular 21)
node -v

# 3. Installer les dépendances à partir de package-lock.json
npm ci

# 4. Lancer l'application
npm start
```

> **`npm ci` ou `npm install` ?** `npm ci` installe exactement les versions de `package-lock.json`. C'est la commande recommandée pour récupérer un projet existant. `npm install` sert surtout à ajouter ou mettre à jour des packages.

Il n'est pas nécessaire d'installer Angular CLI globalement pour travailler sur le projet : `npm start`, `npm test` et `npx ng ...` utilisent la version installée dans `node_modules/`.

---

## 11. Commandes utiles

| Commande                          | Effet                                                    |
|-----------------------------------|----------------------------------------------------------|
| `npm start`                       | Lance le serveur de développement (http://localhost:4200) |
| `npm run build`                   | Compile l'application pour la production (`dist/`)        |
| `npm run watch`                   | Recompile automatiquement à chaque modification           |
| `npm test`                        | Lance les tests unitaires (Vitest)                        |
| `npx ng generate component <nom>` | Crée un nouveau composant                                 |
| `npx ng generate service <nom>`   | Crée un nouveau service                                   |

---

## 12. Organisation des branches Git

La branche `main` est protégée par une *ruleset* GitHub : on ne peut pas pousser directement dessus. Toute modification passe par une **Pull Request (PR)**.

### 12.1 Les branches

```
main                         ← version stable, livrable (protégée)
 └── dev                     ← intégration : regroupe les fonctionnalités terminées
      ├── feature/setup-angular      ← initialisation du projet Angular
      ├── feature/authentification   ← connexion / inscription des utilisateurs
      ├── feature/adherents          ← gestion des adhérents
      ├── feature/paniers            ← gestion des paniers de légumes
      ├── feature/livraisons         ← tournées et livraisons
      ├── feature/points-depot       ← points de dépôt des paniers
      ├── feature/calendrier         ← calendrier des distributions
      └── feature/admin              ← interface d'administration
```

| Branche           | Créée depuis | Mergée dans | Rôle                                                          |
|-------------------|--------------|-------------|---------------------------------------------------------------|
| `main`            | —            | —           | Code stable, présentable. Ne reçoit que des merges de `dev` (ou `hotfix/*`) |
| `dev`             | `main`       | `main`      | Branche de travail commune où on intègre les fonctionnalités   |
| `feature/<nom>`   | `dev`        | `dev`       | Une branche par fonctionnalité                                 |
| `hotfix/<nom>`    | `main`       | `main` + `dev` | Correction urgente d'un bug en production (créée au besoin) |

### 12.2 Méthode de travail

1. **Se placer sur la branche de la fonctionnalité** (après avoir récupéré les dernières modifications) :

   ```bash
   git fetch
   git switch feature/paniers
   git merge origin/dev        # pour avoir le code le plus récent de dev
   ```

2. **Coder puis commiter** régulièrement :

   ```bash
   git add .
   git commit -m "Ajout de la liste des paniers"
   ```

3. **Pousser la branche** sur GitHub :

   ```bash
   git push -u origin feature/paniers
   ```

   L'option `-u` relie la branche locale à la branche distante. Ensuite, un simple `git push` suffit.

4. **Ouvrir une Pull Request** sur GitHub, de `feature/paniers` vers `dev`. Les autres membres la relisent, puis on la merge.

5. **Livraison** : quand `dev` est stable, on ouvre une PR de `dev` vers `main`.

### 12.3 Créer une nouvelle branche de fonctionnalité

```bash
git switch dev
git pull
git switch -c feature/<nom-de-la-fonctionnalite>
```

Convention de nommage : en minuscules, mots séparés par des tirets (ex. `feature/export-pdf`).
