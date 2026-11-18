import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { GardenMap } from './layout/garden-map/garden-map';
import { Navbar } from './layout/navbar/navbar';
import { Topbar } from './layout/topbar/topbar';

/**
 * Coquille de l'application : le jardin vu du ciel en fond, et par-dessus la barre
 * du haut, le menu flottant et la page courante.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, GardenMap, Navbar, Topbar],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
