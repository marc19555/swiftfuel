import AsyncStorage from '@react-native-async-storage/async-storage';

const BASE_URL =
  'https://data.economie.gouv.fr/api/explore/v2.1/catalog/datasets/prix-des-carburants-en-france-flux-instantane-v2/records';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const OSM_CACHE_KEY = '@swiftfuel_osm_67_v2';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 jours
const ENSEIGNES_VERIFIEES: Partial<Record<string, string>> = {
  // Le flux des prix rattache cette fiche à Neuve-Église. L'enseigne la publie sous Villé.
  '67220003': 'Super U Villé',
};

export interface StationE85 {
  id: string;
  nom?: string;
  adresse: string;
  cp: string;
  ville: string;
  e85_prix: number;
  e85_maj: string;
  geom?: {
    lon: number;
    lat: number;
  };
}

interface OsmPoi {
  lat: number;
  lon: number;
  nom: string;
  isFuel: boolean;
}

interface OsmCache {
  timestamp: number;
  pois: OsmPoi[];
}

interface ApiResponse {
  total_count: number;
  results: StationE85[];
}

function distanceMetres(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) * Math.sin(dp / 2) +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Bounding box exacte du Bas-Rhin (67) : plus rapide et plus fiable que area["ref:INSEE"]
async function getAnnuaireOsm67(): Promise<OsmPoi[]> {
  try {
    const cachedRaw = await AsyncStorage.getItem(OSM_CACHE_KEY);
    if (cachedRaw) {
      const cached: OsmCache = JSON.parse(cachedRaw);
      if (Date.now() - cached.timestamp < CACHE_TTL_MS && cached.pois.length > 0) {
        return cached.pois;
      }
    }

    // Sud: 48.12, Ouest: 7.05, Nord: 49.08, Est: 8.23 (tout le Bas-Rhin)
    const query = `[out:json][timeout:15];(nwr["amenity"="fuel"](48.12,7.05,49.08,8.23);nwr["shop"="supermarket"](48.12,7.05,49.08,8.23););out center tags;`;

    const res = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });

    if (!res.ok) return [];

    const data = await res.json();
    const pois: OsmPoi[] = [];

    for (const el of data.elements || []) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      const nom = el.tags?.brand || el.tags?.name || el.tags?.operator;
      if (lat && lon && nom) {
        pois.push({
          lat,
          lon,
          nom,
          isFuel: el.tags?.amenity === 'fuel',
        });
      }
    }

    if (pois.length > 0) {
      const payload: OsmCache = { timestamp: Date.now(), pois };
      await AsyncStorage.setItem(OSM_CACHE_KEY, JSON.stringify(payload));
    }

    return pois;
  } catch {
    return [];
  }
}

async function enrichirAvecEnseignesOSM(stations: StationE85[]): Promise<StationE85[]> {
  const pois = await getAnnuaireOsm67();
  if (pois.length === 0) return stations;

  return stations.map((station) => {
    if (station.nom || !station.geom) return station;

    let bestFuelNom: string | undefined;
    let bestFuelDist = 250;

    let bestShopNom: string | undefined;
    let bestShopDist = 250;

    for (const poi of pois) {
      if (Math.abs(poi.lat - station.geom.lat) > 0.003) continue;
      if (Math.abs(poi.lon - station.geom.lon) > 0.004) continue;

      const dist = distanceMetres(station.geom.lat, station.geom.lon, poi.lat, poi.lon);

      if (poi.isFuel && dist < bestFuelDist) {
        bestFuelDist = dist;
        bestFuelNom = poi.nom;
      } else if (!poi.isFuel && dist < bestShopDist) {
        bestShopDist = dist;
        bestShopNom = poi.nom;
      }
    }

    return {
      ...station,
      nom: bestFuelNom || bestShopNom,
    };
  });
}

// Télécharge UNIQUEMENT toutes les stations E85 du Bas-Rhin (67) en une seule fois
export async function fetchAllStationsBasRhin(): Promise<StationE85[]> {
  const params = new URLSearchParams({
    where: 'code_departement="67" AND e85_prix IS NOT NULL AND e85_rupture_type IS NULL',
    order_by: 'e85_prix ASC',
    limit: '100',
  });

  const response = await fetch(`${BASE_URL}?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Erreur API gouvernementale (${response.status})`);
  }

  const data: ApiResponse = await response.json();
  const stations = data.results.map((station) => {
    const nom = ENSEIGNES_VERIFIEES[station.id];
    return nom ? { ...station, nom } : station;
  });
  return enrichirAvecEnseignesOSM(stations);
}
