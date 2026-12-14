export interface ResultatExtraction {
  litres?: string;
  montant?: string;
  kilometrage?: string;
  messages: string[];
}

export interface BlocOcr {
  text: string;
  frame?: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
}

function parseNombreBrut(raw: string): number {
  const propre = raw.replace(/\s+/g, '').replace(',', '.');
  return parseFloat(propre);
}

function regrouperLignesTicket(texte: string, lignesOcr: BlocOcr[]): string {
  const fragments = lignesOcr.flatMap(({ text, frame }) => {
    if (!frame || frame.height <= 0) return [];
    return [{ text, frame, centreY: frame.top + frame.height / 2 }];
  });
  if (fragments.length !== lignesOcr.length) return texte;

  // ML Kit peut lire les libellés et les chiffres comme deux colonnes distinctes.
  // Les fragments à la même hauteur appartiennent à la même ligne du ticket.
  fragments.sort((a, b) => a.centreY - b.centreY);
  const lignes: (typeof fragments)[] = [];
  for (const fragment of fragments) {
    const derniereLigne = lignes.at(-1);
    const reference = derniereLigne?.[0];
    if (
      derniereLigne && reference &&
      Math.abs(fragment.centreY - reference.centreY) <= Math.min(fragment.frame.height, reference.frame.height) / 2
    ) {
      derniereLigne.push(fragment);
    } else {
      lignes.push([fragment]);
    }
  }

  if (lignes.length === fragments.length) return texte;
  return lignes.map((ligne) => ligne
    .sort((a, b) => a.frame.left - b.frame.left)
    .map((fragment) => fragment.text)
    .join(' ')
  ).join('\n');
}

/**
 * Extrait le volume (L) et le montant total (€) depuis le texte d'une pompe ou d'un ticket.
 */
export function extraireDonneesPompe(texte: string, lignesOcr: BlocOcr[] = []): ResultatExtraction {
  const messages: string[] = [];
  let litresTrouves: number | undefined;
  let montantTrouve: number | undefined;

  const lignes = regrouperLignesTicket(texte, lignesOcr).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const texteComplet = lignes.join(' \n ');

  // Le libellé suffit si l'OCR a perdu l'unité en fin de ligne.
  const regexVolumeEtiquete = /\b(?:volume|vol\.?|quantit[ée])[ \t]*:?[ \t]*(\d{1,3}(?:[.,][ \t]*\d{1,3})?)[ \t]*(?:l(?:itres?)?)?$/gim;
  const volumesEtiquetes = Array.from(lignes.join('\n').matchAll(regexVolumeEtiquete), (match) =>
    parseNombreBrut(match[1])
  ).filter((volume) => volume >= 1 && volume <= 150);

  // 1. RECHERCHE EXPLICITE DU VOLUME EN LITRES
  const regexLitres = /(?:volume|vol\.?|litres?|quantit[ée])?\s*:?\s*(\d{1,3}(?:[.,]\s*\d{1,3})?)\s*(?:l|litres?)\b/gi;
  const candidatsLitres: number[] = [];
  let matchL: RegExpExecArray | null;

  while ((matchL = regexLitres.exec(texteComplet)) !== null) {
    const val = parseNombreBrut(matchL[1]);
    if (!isNaN(val) && val >= 1 && val <= 150) {
      candidatsLitres.push(val);
    }
  }

  const volumesDistincts = [...new Set(volumesEtiquetes.length > 0 ? volumesEtiquetes : candidatsLitres)];
  if (volumesDistincts.length === 1) {
    litresTrouves = volumesDistincts[0];
    messages.push(`Volume détecté : ${litresTrouves.toFixed(2)} L`);
  }

  // 2. RECHERCHE EXPLICITE DU MONTANT TOTAL TTC (€)
  const regexTotalExplicite =
    /(?:montant\s+total(?:\s+ttc)?|total(?:\s+ttc)?|payer|cb|carte|somme)\s*:?\s*(\d{1,4}(?:[.,]\s*\d{1,2})?)\s*(?:€|eur)?/gi;
  const totalsExplicites: number[] = [];
  let matchTot: RegExpExecArray | null;

  while ((matchTot = regexTotalExplicite.exec(texteComplet)) !== null) {
    const val = parseNombreBrut(matchTot[1]);
    if (!isNaN(val) && val >= 1 && val <= 500) {
      totalsExplicites.push(val);
    }
  }

  if (Array.from(new Set(totalsExplicites)).length === 1) {
    montantTrouve = totalsExplicites[0];
    messages.push(`Montant total détecté : ${montantTrouve.toFixed(2)} €`);
  } else {
    const texteSansTvaHt = lignes
      .filter((l) => !/\b(?:tva|ht|unitaire)\b/i.test(l))
      .join(' \n ');

    const regexEuros = /(\d{1,4}(?:[.,]\s*\d{1,3})?)\s*(?:€|eur)(?!\s*\/\s*(?:l|litre))/gi;
    const candidatsEuros: number[] = [];
    let matchEu: RegExpExecArray | null;

    while ((matchEu = regexEuros.exec(texteSansTvaHt)) !== null) {
      const val = parseNombreBrut(matchEu[1]);
      if (!isNaN(val) && val >= 1 && val <= 500) {
        candidatsEuros.push(val);
      }
    }

    const uniquesEuros = Array.from(new Set(candidatsEuros));
    if (uniquesEuros.length === 1) {
      montantTrouve = uniquesEuros[0];
      messages.push(`Montant détecté : ${montantTrouve.toFixed(2)} €`);
    } else if (uniquesEuros.length > 1) {
      const vraisTotals = uniquesEuros.filter((v) => v >= 3);
      if (vraisTotals.length >= 1) {
        montantTrouve = Math.max(...vraisTotals);
        messages.push(`Montant total TTC détecté : ${montantTrouve.toFixed(2)} €`);
      }
    }
  }

  // 3. MODE COLONNES SÉPARÉES
  if (litresTrouves === undefined || montantTrouve === undefined) {
    const aLibellesPompe = /(?:montant|payer|volume|litres)/i.test(texteComplet);
    const regexDecimaux2 = /\b(\d{1,3}[.,]\s*\d{2})\b(?!\d)/g;
    const decimauxTrouves: number[] = [];
    let matchDec: RegExpExecArray | null;

    while ((matchDec = regexDecimaux2.exec(texteComplet)) !== null) {
      const val = parseNombreBrut(matchDec[1]);
      if (!isNaN(val) && val >= 2.5 && val <= 300) {
        decimauxTrouves.push(val);
      }
    }

    const uniquesDec = Array.from(new Set(decimauxTrouves));
    if (aLibellesPompe && uniquesDec.length === 2) {
      const posMontant = texteComplet.search(/montant|payer/i);
      const posVolume = texteComplet.search(/volume|litres/i);

      if (posMontant !== -1 && posVolume !== -1 && posMontant < posVolume) {
        montantTrouve = uniquesDec[0];
        litresTrouves = uniquesDec[1];
        messages.push(`Colonnes pompe associées : ${montantTrouve.toFixed(2)} € et ${litresTrouves.toFixed(2)} L`);
      } else if (posMontant !== -1 && posVolume !== -1 && posVolume < posMontant) {
        litresTrouves = uniquesDec[0];
        montantTrouve = uniquesDec[1];
        messages.push(`Colonnes pompe associées : ${litresTrouves.toFixed(2)} L et ${montantTrouve.toFixed(2)} €`);
      }
    }
  }

  return {
    litres: litresTrouves !== undefined ? litresTrouves.toString() : undefined,
    montant: montantTrouve !== undefined ? montantTrouve.toString() : undefined,
    messages,
  };
}

// Détecte les faux nombres créés par le collage de deux graduations du compteur (ex: "20" + "140" = 20140)
function estCollageGraduations(val: number): boolean {
  const s = val.toString();
  const graduations = ['20', '40', '60', '80', '100', '120', '140', '160', '180', '200', '220'];
  for (const g1 of graduations) {
    for (const g2 of graduations) {
      if (s === `${g1}${g2}`) return true;
    }
  }
  return false;
}

/**
 * Extrait le kilométrage total (ODO) en privilégiant la zone centrale basse (écran LCD orange)
 * et en éliminant les graduations du compteur de vitesse autour.
 */
export function extraireKilometrageCompteur(
  texte: string,
  dernierKmConnu?: number,
  blocs?: BlocOcr[],
  imageDims?: { width: number; height: number }
): ResultatExtraction {
  const messages: string[] = [];
  let kmTrouve: number | undefined;

  // 1. Si on dispose des coordonnées spatiales des blocs ML Kit, on isole la zone centrale (écran LCD)
  let texteCible = texte;
  if (blocs && blocs.length > 0 && imageDims && imageDims.width > 0 && imageDims.height > 0) {
    const blocsZoneLcd = blocs.filter((b) => {
      if (!b.frame) return false;
      const centreX = (b.frame.left + b.frame.width / 2) / imageDims.width;
      const centreY = (b.frame.top + b.frame.height / 2) / imageDims.height;
      // Zone centrale du combiné (exclut les graduations périphériques gauche/droite/haut)
      return centreX >= 0.30 && centreX <= 0.72 && centreY >= 0.45 && centreY <= 0.88;
    });

    const texteLcd = blocsZoneLcd.map((b) => b.text).join('\n').trim();
    if (texteLcd.length > 0) {
      texteCible = texteLcd;
    }
  }

  // 2. Recherche explicite d'un libellé ODO / TOTAL
  const regexOdoExplicite = /(?:odo|total|compteur)\s*:?\s*(\d{1,3}(?:[\s.]\d{3})+|\d{4,6})\s*(?:km)?/gi;
  const odoExplicites: number[] = [];
  let matchOdo: RegExpExecArray | null;

  while ((matchOdo = regexOdoExplicite.exec(texteCible)) !== null) {
    const val = Math.round(parseNombreBrut(matchOdo[1]));
    if (!isNaN(val) && val >= 100 && val <= 999999 && !estCollageGraduations(val)) {
      odoExplicites.push(val);
    }
  }

  const uniquesOdo = Array.from(new Set(odoExplicites));
  if (uniquesOdo.length === 1) {
    kmTrouve = uniquesOdo[0];
    messages.push(`Odomètre (ODO) détecté : ${kmTrouve} km`);
    return { kilometrage: kmTrouve.toString(), messages };
  }

  // 3. Analyse sans lignes TRIP et sans collages de graduations
  const lignesSansTrip = texteCible
    .split(/\r?\n/)
    .filter((ligne) => !/\btrip\b/i.test(ligne))
    .join('\n');

  const regexCandidats = /(\d{1,3}(?:\s\d{3})+|\d{4,6})(?:[.,](\d+))?\s*(?:km)?/gi;
  const candidatsEntiers: number[] = [];
  let match: RegExpExecArray | null;

  while ((match = regexCandidats.exec(lignesSansTrip)) !== null) {
    const aUneDecimale = Boolean(match[2]);
    const val = parseNombreBrut(match[1]);

    if (aUneDecimale) continue;
    if (estCollageGraduations(val)) continue;
    if (dernierKmConnu && val <= dernierKmConnu) continue;

    if (!isNaN(val) && val >= 1000 && val <= 999999) {
      candidatsEntiers.push(val);
    }
  }

  const uniques = Array.from(new Set(candidatsEntiers));

  if (uniques.length === 1) {
    kmTrouve = uniques[0];
    messages.push(`Kilométrage LCD détecté : ${kmTrouve} km`);
  } else if (uniques.length > 1) {
    messages.push(
      `Plusieurs kilométrages plausibles (${uniques.join(' km, ')} km) — à compléter manuellement.`
    );
  } else {
    messages.push('Aucun kilométrage total fiable détecté sur l’afficheur.');
  }

  return {
    kilometrage: kmTrouve !== undefined ? kmTrouve.toString() : undefined,
    messages,
  };
}
