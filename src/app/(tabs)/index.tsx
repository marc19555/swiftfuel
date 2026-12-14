import { useTheme } from '@/hooks/use-theme';
import { useState, useCallback } from 'react';
import { View, Text, Pressable, FlatList, Dimensions } from 'react-native';
import { Link, useFocusEffect } from 'expo-router';
import { LineChart } from 'react-native-chart-kit';
import { getPleins, calculerStatistiques, Plein, StatsGlobales } from '../../utils/pleinsStorage';

function chartColor(hex: string, opacity: number) {
  const red = parseInt(hex.slice(1, 3), 16);
  const green = parseInt(hex.slice(3, 5), 16);
  const blue = parseInt(hex.slice(5, 7), 16);
  return `rgba(${red}, ${green}, ${blue}, ${opacity})`;
}

export default function ConsommationScreen() {
  const theme = useTheme();
  const [pleins, setPleins] = useState<Plein[]>([]);
  const [stats, setStats] = useState<StatsGlobales | null>(null);

  useFocusEffect(
    useCallback(() => {
      let actif = true;
      getPleins().then((data) => {
        if (actif) {
          setPleins(data);
          setStats(calculerStatistiques(data));
        }
      });
      return () => {
        actif = false;
      };
    }, [])
  );

  // Associe un intervalle calculé à son plein d'arrivée pour l'afficher dans la liste
  const getIntervallePourPlein = (pleinId: string) =>
    stats?.intervalles.find((i) => i.pleinId === pleinId);

  const screenWidth = Dimensions.get('window').width - 40;

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ padding: 20, gap: 12 }}
      data={pleins}
      keyExtractor={(item) => item.id}
      ListHeaderComponent={
        <View style={{ gap: 16, marginBottom: 8 }}>
          {/* Bouton d'ajout */}
          <Link href="/ajouter-plein" asChild>
            <Pressable style={{ backgroundColor: theme.primary, padding: 15, borderRadius: 10 }}>
              <Text style={{ color: theme.onPrimary, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>
                + Ajouter un plein
              </Text>
            </Pressable>
          </Link>

          {/* Cartes de moyennes pondérées */}
          {stats && stats.consoMoyenne !== null ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, backgroundColor: theme.surface, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: theme.outlineVariant }}>
                <Text style={{ fontSize: 12, color: theme.textSecondary }}>Conso moyenne</Text>
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: theme.primary, marginTop: 4 }}>
                  {stats.consoMoyenne.toFixed(2)} L/100
                </Text>
              </View>
              <View style={{ flex: 1, backgroundColor: theme.surface, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: theme.outlineVariant }}>
                <Text style={{ fontSize: 12, color: theme.textSecondary }}>Coût aux 100 km</Text>
                <Text style={{ fontSize: 20, fontWeight: 'bold', color: theme.text, marginTop: 4 }}>
                  {stats.coutMoyen100?.toFixed(2)} €
                </Text>
              </View>
            </View>
          ) : (
            <View style={{ backgroundColor: theme.tertiaryContainer, padding: 12, borderRadius: 8 }}>
              <Text style={{ color: theme.onTertiaryContainer, fontSize: 13 }}>
                Enregistre au moins deux pleins complets pour calculer ta consommation et afficher la courbe.
              </Text>
            </View>
          )}

          {/* Graphique d'évolution L/100 km */}
          {stats && stats.intervalles.length > 0 && (
            <View style={{ backgroundColor: theme.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: theme.outlineVariant }}>
              <Text style={{ fontWeight: 'bold', marginBottom: 8, color: theme.text }}>
                Évolution consommation (L/100 km)
              </Text>
              <LineChart
                data={{
                  // Affiche JJ/MM sur l'axe X pour éviter que les dates se chevauchent
                  labels: stats.intervalles.map((i) => i.date.slice(0, 5)),
                  datasets: [{ data: stats.intervalles.map((i) => Number(i.consoL100.toFixed(2))) }],
                }}
                width={screenWidth - 24}
                height={190}
                yAxisSuffix=" L"
                chartConfig={{
                  backgroundColor: theme.surface,
                  backgroundGradientFrom: theme.surface,
                  backgroundGradientTo: theme.surface,
                  decimalPlaces: 1,
                  color: (opacity = 1) => chartColor(theme.primary, opacity),
                  labelColor: (opacity = 1) => chartColor(theme.textSecondary, opacity),
                  propsForDots: { r: '5', strokeWidth: '2', stroke: theme.primary },
                }}
                bezier
                style={{ borderRadius: 8 }}
              />
            </View>
          )}

          <Text style={{ fontWeight: 'bold', fontSize: 16, color: theme.text, marginTop: 4 }}>
            Historique des pleins
          </Text>
        </View>
      }
      ListEmptyComponent={
        <Text style={{ textAlign: 'center', color: theme.textSecondary, marginTop: 20 }}>
          Aucun plein enregistré.
        </Text>
      }
      renderItem={({ item }) => {
        const intervalle = getIntervallePourPlein(item.id);
        return (
          <Link href={{ pathname: '/plein/[id]', params: { id: item.id } }} asChild>
            <Pressable style={{ padding: 15, backgroundColor: theme.surface, borderRadius: 10, borderWidth: 1, borderColor: theme.outlineVariant }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: theme.text, fontWeight: 'bold', fontSize: 16 }}>
                  {item.date} {item.estComplet === false ? '(Partiel)' : ''}
                </Text>
                {intervalle ? (
                  <View style={{ backgroundColor: theme.primaryContainer, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 }}>
                    <Text style={{ color: theme.onPrimaryContainer, fontWeight: 'bold', fontSize: 13 }}>
                      {intervalle.consoL100.toFixed(2)} L/100 ({intervalle.cout100.toFixed(2)} €/100)
                    </Text>
                  </View>
                ) : (
                  <Text style={{ fontSize: 12, color: theme.textSecondary }}>
                    {item.estComplet === false ? 'En attente plein complet' : 'Point de départ'}
                  </Text>
                )}
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={{ color: theme.textSecondary }}>
                  {item.litres.toFixed(2)} L — {item.montant.toFixed(2)} € ({(item.montant / item.litres).toFixed(3)} €/L)
                </Text>
                <Text style={{ fontWeight: '600', color: theme.text }}>{item.kilometrage} km</Text>
              </View>
            </Pressable>
          </Link>
        );
      }}
    />
  );
}