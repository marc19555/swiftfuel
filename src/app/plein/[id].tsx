import { useTheme } from '@/hooks/use-theme';
import { useState, useEffect } from 'react';
import { View, Text, Pressable, Alert, Platform, Image, ScrollView } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getPleins, deletePlein, Plein } from '../../utils/pleinsStorage';

export default function DetailPleinScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [plein, setPlein] = useState<Plein | null>(null);

  useEffect(() => {
    getPleins().then((liste) => {
      const trouve = liste.find((p) => p.id === id) || null;
      setPlein(trouve);
    });
  }, [id]);

  const executerSuppression = async () => {
    if (!plein) return;
    await deletePlein(plein.id);
    router.back();
  };

  const confirmerSuppression = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Supprimer définitivement ce plein ?')) {
        executerSuppression();
      }
    } else {
      Alert.alert(
        'Supprimer ce plein ?',
        'Cette action est irréversible et supprimera aussi les photos associées.',
        [
          { text: 'Annuler', style: 'cancel' },
          { text: 'Supprimer', style: 'destructive', onPress: executerSuppression },
        ]
      );
    }
  };

  if (!plein) {
    return (
      <View style={{ flex: 1, padding: 20, backgroundColor: theme.background }}>
        <Text style={{ color: theme.text }}>Chargement ou plein introuvable...</Text>
      </View>
    );
  }

  const prixAuLitre = plein.montant / plein.litres;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}
    >
      <View style={{ backgroundColor: theme.surface, padding: 20, borderRadius: 12, gap: 12, borderWidth: 1, borderColor: theme.outlineVariant }}>
        <Text style={{ color: theme.text, fontSize: 20, fontWeight: 'bold' }}>Plein du {plein.date}</Text>
        <Text style={{ color: theme.text, fontSize: 16 }}>
          Kilométrage compteur : <Text style={{ fontWeight: 'bold' }}>{plein.kilometrage} km</Text>
        </Text>
        <Text style={{ color: theme.text, fontSize: 16 }}>
          Volume : <Text style={{ fontWeight: 'bold' }}>{plein.litres.toFixed(2)} L</Text>
        </Text>
        <Text style={{ color: theme.text, fontSize: 16 }}>
          Montant total : <Text style={{ fontWeight: 'bold' }}>{plein.montant.toFixed(2)} €</Text>
        </Text>
        <Text style={{ color: theme.text, fontSize: 16 }}>
          Prix au litre : <Text style={{ fontWeight: 'bold', color: theme.primary }}>{prixAuLitre.toFixed(3)} €/L</Text>
        </Text>
      </View>

      {/* Affichage des justificatifs photo s'ils existent */}
      {plein.photoPompeUri && (
        <View style={{ backgroundColor: theme.surface, padding: 14, borderRadius: 12, gap: 8, borderWidth: 1, borderColor: theme.outlineVariant }}>
          <Text style={{ fontWeight: 'bold', color: theme.text }}>Photo de la pompe</Text>
          <Image
            source={{ uri: plein.photoPompeUri }}
            style={{ width: '100%', height: 220, borderRadius: 8 }}
            resizeMode="cover"
          />
        </View>
      )}

      {plein.photoCompteurUri && (
        <View style={{ backgroundColor: theme.surface, padding: 14, borderRadius: 12, gap: 8, borderWidth: 1, borderColor: theme.outlineVariant }}>
          <Text style={{ fontWeight: 'bold', color: theme.text }}>Photo du compteur</Text>
          <Image
            source={{ uri: plein.photoCompteurUri }}
            style={{ width: '100%', height: 220, borderRadius: 8 }}
            resizeMode="cover"
          />
        </View>
      )}

      <Pressable
        onPress={confirmerSuppression}
        style={{ backgroundColor: theme.error, padding: 15, borderRadius: 8, marginTop: 6 }}
      >
        <Text style={{ color: theme.onError, textAlign: 'center', fontWeight: 'bold' }}>
          Supprimer ce plein
        </Text>
      </Pressable>
    </ScrollView>
  );
}