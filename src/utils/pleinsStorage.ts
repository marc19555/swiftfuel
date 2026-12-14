import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';

const STORAGE_KEY = '@swiftfuel_pleins';

export interface Plein {
  id: string;
  date: string;              // Format JJ/MM/AAAA
  litres: number;            // Volume en L
  montant: number;           // Prix payé en €
  kilometrage: number;       // Compteur total
  estComplet?: boolean;      // true = plein complet, false = appoint partiel
  photoPompeUri?: string;    // Chemin permanent dans documentDirectory
  photoCompteurUri?: string; // Chemin permanent dans documentDirectory
}

export interface IntervalleConso {
  pleinId: string;
  date: string;
  distance: number;
  litres: number;
  montant: number;
  consoL100: number;
  cout100: number;
  prixLitre: number;
}

export interface StatsGlobales {
  
  intervalles: IntervalleConso[];
  consoMoyenne: number | null;
  coutMoyen100: number | null;
  prixMoyenLitre: number | null;
  distanceTotale: number;
  litresTotaux: number;
  coutTotal: number;
}

// Copie une photo temporaire (cache) vers le stockage permanent de l'application
export async function sauvegarderPhotoPermanente(
  tempUri: string | undefined,
  prefixe: 'pompe' | 'compteur'
): Promise<string | undefined> {
  if (!tempUri) return undefined;
  if (!FileSystem.documentDirectory) return tempUri; // Fallback web

  const dossierPhotos = `${FileSystem.documentDirectory}photos_pleins/`;
  const dirInfo = await FileSystem.getInfoAsync(dossierPhotos);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(dossierPhotos, { intermediates: true });
  }

  const extension = tempUri.split('.').pop() || 'jpg';
  const nomFichier = `${prefixe}_${Date.now()}.${extension}`;
  const destinationUri = `${dossierPhotos}${nomFichier}`;

  await FileSystem.copyAsync({
    from: tempUri,
    to: destinationUri,
  });

  return destinationUri;
}

export async function getPleins(): Promise<Plein[]> {
  const json = await AsyncStorage.getItem(STORAGE_KEY);
  if (!json) return [];
  const pleins: Plein[] = JSON.parse(json);
  return pleins.sort((a, b) => b.kilometrage - a.kilometrage);
}

export async function addPlein(nouveau: Omit<Plein, 'id'>): Promise<Plein> {
  const pleins = await getPleins();
  const pleinComplet: Plein = {
    ...nouveau,
    estComplet: nouveau.estComplet ?? true,
    id: Date.now().toString(),
  };
  const maj = [pleinComplet, ...pleins];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(maj));
  return pleinComplet;
}

export async function deletePlein(id: string): Promise<void> {
  const pleins = await getPleins();
  const cible = pleins.find((p) => p.id === id);

  // Nettoie les fichiers photos associés sur le disque
  if (cible?.photoPompeUri) {
    await FileSystem.deleteAsync(cible.photoPompeUri, { idempotent: true }).catch(() => {});
  }
  if (cible?.photoCompteurUri) {
    await FileSystem.deleteAsync(cible.photoCompteurUri, { idempotent: true }).catch(() => {});
  }

  const filtres = pleins.filter((p) => p.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtres));
}

export function calculerStatistiques(pleinsDesc: Plein[]): StatsGlobales {
  const chrono = [...pleinsDesc].sort((a, b) => a.kilometrage - b.kilometrage);

  const intervalles: IntervalleConso[] = [];
  let dernierKmComplet: number | null = null;
  let cumulLitres = 0;
  let cumulMontant = 0;

  for (const plein of chrono) {
    const isFull = plein.estComplet !== false;

    if (dernierKmComplet === null) {
      if (isFull) {
        dernierKmComplet = plein.kilometrage;
      }
      continue;
    }

    cumulLitres += plein.litres;
    cumulMontant += plein.montant;

    if (isFull) {
      const distance = plein.kilometrage - dernierKmComplet;
      if (distance > 0) {
        intervalles.push({
          pleinId: plein.id,
          date: plein.date,
          distance,
          litres: cumulLitres,
          montant: cumulMontant,
          consoL100: (cumulLitres / distance) * 100,
          cout100: (cumulMontant / distance) * 100,
          prixLitre: plein.montant / plein.litres,
        });
      }
      dernierKmComplet = plein.kilometrage;
      cumulLitres = 0;
      cumulMontant = 0;
    }
  }

  const distanceTotale = intervalles.reduce((acc, i) => acc + i.distance, 0);
  const litresTotaux = intervalles.reduce((acc, i) => acc + i.litres, 0);
  const coutTotal = intervalles.reduce((acc, i) => acc + i.montant, 0);

  return {
    intervalles,
    consoMoyenne: distanceTotale > 0 ? (litresTotaux / distanceTotale) * 100 : null,
    coutMoyen100: distanceTotale > 0 ? (coutTotal / distanceTotale) * 100 : null,
    prixMoyenLitre: litresTotaux > 0 ? coutTotal / litresTotaux : null,
    distanceTotale,
    litresTotaux,
    coutTotal,
  };
}
