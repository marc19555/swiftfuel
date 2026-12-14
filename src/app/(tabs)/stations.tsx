import { useTheme } from '@/hooks/use-theme';
import { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  ActivityIndicator,
  Pressable,
  ScrollView,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { fetchAllStationsBasRhin, StationE85 } from '../../utils/stationsApi';

const RACCOURCIS_VILLES = [
  { label: 'Tout le 67', valeur: '' },
  { label: 'Obernai', valeur: 'Obernai' },
  { label: 'Villé', valeur: 'Villé' },
  { label: 'Sélestat', valeur: 'Sélestat' },
  { label: 'Strasbourg', valeur: 'Strasbourg' },
];

// Normalise les accents et la casse ("Villé" -> "ville") pour un filtrage local ultra fiable
function normaliserTexte(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatDateMaj(isoDate?: string): string {
  if (!isoDate) return 'Date inconnue';
  const date = new Date(isoDate);
  if (isNaN(date.getTime())) return isoDate;
  return date.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function StationsScreen() {
  const theme = useTheme();
  const [saisie, setSaisie] = useState('');
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      setIsOffline(!(state.isConnected && state.isInternetReachable !== false));
    });
  }, []);

  // Une seule requête mise en cache pour tout le Bas-Rhin (67)
  const {
    data: toutesLesStations,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery<StationE85[]>({
    queryKey: ['stations-e85-bas-rhin'],
    queryFn: fetchAllStationsBasRhin,
  });

  // Filtrage 100% instantané en mémoire sur les données en cache (0 requête réseau)
  const stationsFiltrees = useMemo(() => {
    if (!toutesLesStations) return [];
    const terme = normaliserTexte(saisie);
    if (!terme) return toutesLesStations;

    return toutesLesStations.filter((station) => {
      const ville = normaliserTexte(station.ville);
      const cp = station.cp.trim();
      const nom = normaliserTexte(station.nom || '');
      const adresse = normaliserTexte(station.adresse);

      return (
        ville.includes(terme) ||
        cp.startsWith(terme) ||
        nom.includes(terme) ||
        adresse.includes(terme)
      );
    });
  }, [toutesLesStations, saisie]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, padding: 16, gap: 12 }}>
      {/* Bandeau Hors-Ligne */}
      {isOffline && (
        <View style={{ backgroundColor: theme.errorContainer, padding: 10, borderRadius: 8 }}>
          <Text style={{ color: theme.onErrorContainer, fontWeight: '600', textAlign: 'center', fontSize: 13 }}>
            Mode hors-ligne : filtrage actif sur le cache du Bas-Rhin
          </Text>
        </View>
      )}

      {/* Barre de recherche locale (ville, CP, enseigne ou rue dans le 67) */}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={saisie}
          onChangeText={setSaisie}
          placeholder="Filtrer dans le 67 (ville, CP, enseigne...)"
          placeholderTextColor={theme.textSecondary}
          selectionColor={theme.primary}
          clearButtonMode="while-editing"
          style={{
            flex: 1,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.outline,
            color: theme.text,
            borderRadius: 10,
            paddingHorizontal: 14,
            paddingVertical: 12,
          }}
        />
        {saisie.length > 0 && (
          <Pressable
            onPress={() => setSaisie('')}
            style={{
              justifyContent: 'center',
              paddingHorizontal: 14,
              backgroundColor: theme.backgroundElement,
              borderRadius: 10,
            }}
          >
            <Text style={{ fontWeight: 'bold', color: theme.text }}>✕</Text>
          </Pressable>
        )}
      </View>

      {/* Raccourcis rapides (filtrage instantané sans rechargement) */}
      <View style={{ height: 38 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {RACCOURCIS_VILLES.map((item) => {
            const actif = normaliserTexte(saisie) === normaliserTexte(item.valeur);
            return (
              <Pressable
                key={item.label}
                onPress={() => setSaisie(item.valeur)}
                style={{
                  paddingHorizontal: 14,
                  paddingVertical: 8,
                  borderRadius: 20,
                  backgroundColor: actif ? theme.primary : theme.backgroundElement,
                }}
              >
                <Text
                  style={{
                    fontWeight: '600',
                    fontSize: 13,
                    color: actif ? theme.onPrimary : theme.text,
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* ÉTAT 1 : CHARGEMENT INITIAL DU 67 */}
      {isLoading && (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={{ color: theme.textSecondary }}>Chargement des stations E85 du Bas-Rhin...</Text>
        </View>
      )}

      {/* ÉTAT 2 : ERREUR AVEC BOUTON RÉESSAYER */}
      {isError && !isLoading && (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, gap: 14 }}>
          <Text style={{ fontSize: 16, fontWeight: 'bold', color: theme.error, textAlign: 'center' }}>
            Impossible de récupérer les stations du 67
          </Text>
          <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>
            {(error as Error)?.message || 'Vérifie ta connexion internet.'}
          </Text>
          <Pressable
            onPress={() => refetch()}
            style={{
              backgroundColor: theme.primary,
              paddingHorizontal: 20,
              paddingVertical: 12,
              borderRadius: 8,
            }}
          >
            <Text style={{ color: theme.onPrimary, fontWeight: 'bold' }}>Réessayer</Text>
          </Pressable>
        </View>
      )}

      {/* ÉTAT 3 & 4 : RÉSULTATS FILTRÉS INSTANTANÉMENT OU AUCUN RÉSULTAT */}
      {!isLoading && !isError && toutesLesStations && (
        <FlatList
          data={stationsFiltrees}
          keyExtractor={(item) => item.id}
          onRefresh={refetch}
          refreshing={isFetching}
          contentContainerStyle={{ gap: 10, paddingBottom: 20 }}
          ListHeaderComponent={
            <Text style={{ fontSize: 13, color: theme.textSecondary, marginBottom: 4 }}>
              {stationsFiltrees.length} station{stationsFiltrees.length > 1 ? 's' : ''} E85 dans le 67 (triées par prix)
            </Text>
          }
          ListEmptyComponent={
            <View style={{ alignItems: 'center', marginTop: 40, gap: 8 }}>
              <Text style={{ fontSize: 16, fontWeight: 'bold', color: theme.text }}>
                Aucune station E85 trouvée
              </Text>
              <Text style={{ color: theme.textSecondary, textAlign: 'center' }}>
                Aucune station avec du E85 disponible ne correspond à « {saisie} » dans le Bas-Rhin.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View
              style={{
                backgroundColor: theme.surface,
                padding: 15,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: theme.outlineVariant,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: 'bold', fontSize: 16, color: theme.text }}>
                  {item.nom ? `${item.nom} — ${item.ville}` : `${item.ville} (${item.cp})`}
                </Text>

                <Text style={{ color: theme.textSecondary, marginTop: 2 }} numberOfLines={2}>
                  {item.adresse} ({item.cp})
                </Text>

                <Text style={{ fontSize: 12, color: theme.textSecondary, marginTop: 6 }}>
                  Mis à jour le {formatDateMaj(item.e85_maj)}
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: theme.primaryContainer,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 8,
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontWeight: 'bold', fontSize: 17, color: theme.onPrimaryContainer }}>
                  {item.e85_prix.toFixed(3)} €
                </Text>
                <Text style={{ fontSize: 11, color: theme.onPrimaryContainer }}>/ litre</Text>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}