"use client";
import { useSyncExternalStore } from "react";

/**
 * Période des fêtes : du 1er décembre au 6 janvier inclus, chaque année, sans
 * rien à retirer à la main.
 *
 * La date est lue sur l'appareil du visiteur. L'accueil est pré-rendu au build :
 * une date lue côté serveur serait celle du déploiement, et le décor
 * n'apparaîtrait qu'au déploiement suivant. Le rendu serveur ne montre donc
 * rien, et le navigateur corrige à l'hydratation.
 */
export function estPeriodeDesFetes(d: Date): boolean {
  const mois = d.getMonth();
  return mois === 11 || (mois === 0 && d.getDate() <= 6);
}

// La date ne « change » pas pendant une visite au sens de React : rien à écouter.
const sAbonner = () => () => {};

export function usePeriodeDesFetes(): boolean {
  return useSyncExternalStore(sAbonner, () => estPeriodeDesFetes(new Date()), () => false);
}
