import { useTheme } from '@/hooks/use-theme';
import TextRecognition from '@react-native-ml-kit/text-recognition';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  extraireDonneesPompe,
  extraireKilometrageCompteur,
} from '../utils/ocrParser';
import {
  addPlein,
  getPleins,
  sauvegarderPhotoPermanente,
} from '../utils/pleinsStorage';

function getTodayFormatted(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  return `${d}/${m}/${y}`;
}

function parseFrenchFloat(val: string): number {
  return parseFloat(val.replace(',', '.').trim());
}

export default function AjouterPleinModal() {
  const theme = useTheme();
  const router = useRouter();
  const volumeInput = useRef<ComponentRef<typeof TextInput>>(null);
  const amountInput = useRef<ComponentRef<typeof TextInput>>(null);
  const mileageInput = useRef<ComponentRef<typeof TextInput>>(null);

  const [date, setDate] = useState(getTodayFormatted());
  const [litres, setLitres] = useState('');
  const [montant, setMontant] = useState('');
  const [kilometrage, setKilometrage] = useState('');
  const [estComplet, setEstComplet] = useState(true);
  const [saving, setSaving] = useState(false);
  const [analyseEnCours, setAnalyseEnCours] = useState(false);

  const [tempPhotoPompe, setTempPhotoPompe] = useState<string | undefined>();
  const [tempPhotoCompteur, setTempPhotoCompteur] = useState<string | undefined>();

  const [retourAnalyse, setRetourAnalyse] = useState<string[]>([]);
  const [diagnosticOcr, setDiagnosticOcr] = useState('');

  const afficherErreur = (titre: string, msg: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${titre} : ${msg}`);
    } else {
      Alert.alert(titre, msg);
    }
  };

  const analyserPhotoOcr = async (
    uri: string,
    cible: 'pompe' | 'compteur',
    dims?: { width: number; height: number }
  ) => {
    let diagnostic = `Photo ${cible} · ${Platform.OS}${dims ? ` · ${dims.width} × ${dims.height}` : ''}`;
    if (Platform.OS === 'web') {
      if (__DEV__) setDiagnosticOcr(`${diagnostic}\n\nML Kit est disponible sur Android et iOS.`);
      setRetourAnalyse((prev) => [
        ...prev,
        `Photo ${cible} enregistrée (OCR natif ML Kit actif uniquement sur Android/iOS).`,
      ]);
      return;
    }

    setAnalyseEnCours(true);
    let etape = 'ML Kit';
    try {
      const resultatOcr = await TextRecognition.recognize(uri);
      const texteReconnu = resultatOcr.text ?? '';
      const blocsOcr = resultatOcr.blocks ?? [];
      const lignesOcr = blocsOcr.flatMap((bloc) => bloc.lines);
      if (__DEV__) {
        const fragments = lignesOcr.map(({ text, frame }) => {
          if (!frame) return text;
          return `[x ${Math.round(frame.left)}, y ${Math.round(frame.top)}, h ${Math.round(frame.height)}] ${text}`;
        });
        diagnostic += `\n\nTexte brut ML Kit\n${texteReconnu.trim() ? texteReconnu : '(aucun texte)'}`;
        diagnostic += `\n\nDécoupage ML Kit · ${blocsOcr.length} blocs, ${lignesOcr.length} lignes`;
        if (fragments.length > 0) diagnostic += `\n${fragments.join('\n')}`;
        setDiagnosticOcr(diagnostic);
      }

      if (!texteReconnu.trim()) {
        setRetourAnalyse((prev) => [
          ...prev,
          `Photo ${cible} : aucun texte lisible détecté (photo floue ?). Complète manuellement.`,
        ]);
        return;
      }

      etape = 'Extraction des valeurs';
      if (cible === 'pompe') {
        const res = extraireDonneesPompe(texteReconnu, lignesOcr);
        if (res.litres !== undefined) setLitres(res.litres);
        if (res.montant !== undefined) setMontant(res.montant);
        setRetourAnalyse((prev) => [
          ...prev,
          ...(res.messages.length > 0
            ? res.messages
            : ['Photo pompe analysée : valeurs non reconnues, saisis-les manuellement.']),
        ]);
      } else {
        const historique = await getPleins();
        const dernierKm =
          historique.length > 0
            ? Math.max(...historique.map((p) => p.kilometrage))
            : undefined;

        const res = extraireKilometrageCompteur(
          texteReconnu,
          dernierKm,
          blocsOcr,
          dims
        );
        if (res.kilometrage !== undefined) setKilometrage(res.kilometrage);
        setRetourAnalyse((prev) => [...prev, ...res.messages]);
      }
    } catch (error) {
      if (__DEV__) setDiagnosticOcr(`${diagnostic}\n\n${etape} · ${String(error)}`);
      setRetourAnalyse((prev) => [
        ...prev,
        `Erreur OCR sur la photo ${cible}. Le formulaire manuel reste disponible.`,
      ]);
    } finally {
      setAnalyseEnCours(false);
    }
  };

  const prendrePhoto = async (cible: 'pompe' | 'compteur') => {
    if (__DEV__) setDiagnosticOcr(`Photo ${cible} · ${Platform.OS}\n\nOuverture de la caméra…`);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        if (__DEV__) setDiagnosticOcr(`Photo ${cible} · Autorisation caméra refusée.`);
        return afficherErreur(
          'Autorisation caméra refusée',
          'Tu peux autoriser la caméra dans les paramètres ou saisir les valeurs manuellement.'
        );
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.9,
        allowsEditing: false,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        if (__DEV__) setDiagnosticOcr(`Photo ${cible} · La caméra n’a renvoyé aucune image.`);
        return;
      }

      const asset = result.assets[0];
      const uri = asset.uri;
      if (cible === 'pompe') {
        setTempPhotoPompe(uri);
      } else {
        setTempPhotoCompteur(uri);
      }

      await analyserPhotoOcr(uri, cible, { width: asset.width, height: asset.height });
    } catch (error) {
      if (__DEV__) setDiagnosticOcr(`Photo ${cible} · Caméra\n\n${String(error)}`);
      afficherErreur(
        'Caméra indisponible',
        'Impossible d’ouvrir la caméra sur cet appareil. Continue en saisie manuelle.'
      );
    }
  };

  const handleSave = async () => {
    const vol = parseFrenchFloat(litres);
    const prix = parseFrenchFloat(montant);
    const km = parseFrenchFloat(kilometrage);

    if (!date.trim()) {
      return afficherErreur('Date manquante', 'Renseigne une date valide.');
    }
    if (isNaN(vol) || vol <= 0) {
      return afficherErreur('Volume invalide', 'Le volume en litres doit être positif.');
    }
    if (isNaN(prix) || prix <= 0) {
      return afficherErreur('Montant invalide', 'Le montant payé doit être positif.');
    }
    if (isNaN(km) || km <= 0) {
      return afficherErreur('Kilométrage invalide', 'Entre le kilométrage affiché au compteur.');
    }

    setSaving(true);
    try {
      const historique = await getPleins();
      if (historique.length > 0) {
        const dernierKm = Math.max(...historique.map((p) => p.kilometrage));
        if (km <= dernierKm) {
          setSaving(false);
          return afficherErreur(
            'Kilométrage incohérent',
            `Le compteur (${km} km) doit être supérieur au dernier plein enregistré (${dernierKm} km).`
          );
        }
      }

      const photoPompePermanente = await sauvegarderPhotoPermanente(tempPhotoPompe, 'pompe');
      const photoCompteurPermanente = await sauvegarderPhotoPermanente(tempPhotoCompteur, 'compteur');

      await addPlein({
        date: date.trim(),
        litres: vol,
        montant: prix,
        kilometrage: km,
        estComplet,
        photoPompeUri: photoPompePermanente,
        photoCompteurUri: photoCompteurPermanente,
      });

      router.back();
    } catch {
      afficherErreur('Erreur de sauvegarde', 'Impossible d’enregistrer le plein. Réessaie.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      enabled={Platform.OS === 'android'}
      behavior="height"
      style={{ flex: 1, backgroundColor: theme.background }}
    >
      <ScrollView
        style={{ flex: 1 }}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'none'}
        contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 40 }}
      >
        {/* Deux boutons caméra indépendants */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable
            onPress={() => prendrePhoto('pompe')}
            disabled={analyseEnCours}
            style={{
              flex: 1,
              backgroundColor: tempPhotoPompe ? theme.primaryContainer : theme.backgroundElement,
              padding: 14,
              borderRadius: 10,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: tempPhotoPompe ? theme.primary : theme.outline,
            }}
          >
            <Text style={{ fontWeight: 'bold', color: tempPhotoPompe ? theme.onPrimaryContainer : theme.text, textAlign: 'center' }}>
              {tempPhotoPompe ? '✓ Photo pompe OK' : '📷 Photographier la pompe'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => prendrePhoto('compteur')}
            disabled={analyseEnCours}
            style={{
              flex: 1,
              backgroundColor: tempPhotoCompteur ? theme.primaryContainer : theme.backgroundElement,
              padding: 14,
              borderRadius: 10,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: tempPhotoCompteur ? theme.primary : theme.outline,
            }}
          >
            <Text style={{ fontWeight: 'bold', color: tempPhotoCompteur ? theme.onPrimaryContainer : theme.text, textAlign: 'center' }}>
              {tempPhotoCompteur ? '✓ Photo compteur OK' : '📷 Photographier le compteur'}
            </Text>
          </Pressable>
        </View>

        {/* Indicateur de lecture OCR */}
        {analyseEnCours && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: theme.primaryContainer, padding: 12, borderRadius: 8 }}>
            <ActivityIndicator size="small" color={theme.primary} />
            <Text style={{ color: theme.onPrimaryContainer, fontWeight: '600' }}>Lecture automatique (ML Kit) en cours...</Text>
          </View>
        )}

        {/* Résultat de l’extraction */}
        {retourAnalyse.length > 0 && (
          <View style={{ backgroundColor: theme.backgroundElement, padding: 12, borderRadius: 8, gap: 4, borderWidth: 1, borderColor: theme.outline }}>
            <Text style={{ fontWeight: 'bold', fontSize: 12, color: theme.text, marginBottom: 2 }}>
              Résultat de la lecture automatique :
            </Text>
            {retourAnalyse.map((msg, idx) => (
              <Text key={idx} style={{ fontSize: 12, color: theme.text }}>
                • {msg}
              </Text>
            ))}
          </View>
        )}

        {__DEV__ && diagnosticOcr.length > 0 && (
          <View style={{ backgroundColor: theme.surface, padding: 12, borderRadius: 8, gap: 6, borderWidth: 1, borderColor: theme.outline }}>
            <Text style={{ fontWeight: 'bold', color: theme.text }}>Diagnostic du scan</Text>
            <Text selectable style={{ color: theme.text, fontSize: 12 }}>
              {diagnosticOcr}
            </Text>
          </View>
        )}

        {/* Miniatures des photos prises */}
        {(tempPhotoPompe || tempPhotoCompteur) && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {tempPhotoPompe && (
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 12, color: theme.textSecondary }}>Aperçu pompe :</Text>
                <Image
                  source={{ uri: tempPhotoPompe }}
                  style={{ width: '100%', height: 110, borderRadius: 8 }}
                  resizeMode="cover"
                />
              </View>
            )}
            {tempPhotoCompteur && (
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontSize: 12, color: theme.textSecondary }}>Aperçu compteur :</Text>
                <Image
                  source={{ uri: tempPhotoCompteur }}
                  style={{ width: '100%', height: 110, borderRadius: 8 }}
                  resizeMode="cover"
                />
              </View>
            )}
          </View>
        )}

        <View>
          <Text style={{ color: theme.text, fontWeight: '600', marginBottom: 6 }}>Date</Text>
          <TextInput
            value={date}
            onChangeText={setDate}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => volumeInput.current?.focus()}
            placeholder="JJ/MM/AAAA"
            placeholderTextColor={theme.textSecondary}
            selectionColor={theme.primary}
            style={{ borderWidth: 1, borderColor: theme.outline, borderRadius: 8, padding: 12, backgroundColor: theme.surface, color: theme.text }}
          />
        </View>

        <View>
          <Text style={{ color: theme.text, fontWeight: '600', marginBottom: 6 }}>Volume (Litres)</Text>
          <TextInput
            ref={volumeInput}
            value={litres}
            onChangeText={setLitres}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => amountInput.current?.focus()}
            placeholder="Ex: 38,5"
            placeholderTextColor={theme.textSecondary}
            selectionColor={theme.primary}
            keyboardType="decimal-pad"
            style={{ borderWidth: 1, borderColor: theme.outline, borderRadius: 8, padding: 12, backgroundColor: theme.surface, color: theme.text }}
          />
        </View>

        <View>
          <Text style={{ color: theme.text, fontWeight: '600', marginBottom: 6 }}>Montant payé (€)</Text>
          <TextInput
            ref={amountInput}
            value={montant}
            onChangeText={setMontant}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => mileageInput.current?.focus()}
            placeholder="Ex: 32,70"
            placeholderTextColor={theme.textSecondary}
            selectionColor={theme.primary}
            keyboardType="decimal-pad"
            style={{ borderWidth: 1, borderColor: theme.outline, borderRadius: 8, padding: 12, backgroundColor: theme.surface, color: theme.text }}
          />
        </View>

        <View>
          <Text style={{ color: theme.text, fontWeight: '600', marginBottom: 6 }}>Kilométrage compteur (km)</Text>
          <TextInput
            ref={mileageInput}
            value={kilometrage}
            onChangeText={setKilometrage}
            returnKeyType="done"
            submitBehavior="blurAndSubmit"
            placeholder="Ex: 145230"
            placeholderTextColor={theme.textSecondary}
            selectionColor={theme.primary}
            keyboardType="numeric"
            style={{ borderWidth: 1, borderColor: theme.outline, borderRadius: 8, padding: 12, backgroundColor: theme.surface, color: theme.text }}
          />
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 }}>
          <View>
            <Text style={{ color: theme.text, fontWeight: '600' }}>Plein complet (jusqu'au clic)</Text>
            <Text style={{ fontSize: 12, color: theme.textSecondary }}>Décoche si tu as juste fait un appoint</Text>
          </View>
          <Switch value={estComplet} onValueChange={setEstComplet} trackColor={{ true: theme.primary, false: theme.outline }} />
        </View>

        <Pressable
          onPress={handleSave}
          disabled={saving}
          style={{
            backgroundColor: saving ? theme.secondaryContainer : theme.primary,
            padding: 16,
            borderRadius: 8,
            marginTop: 6,
          }}
        >
          <Text style={{ color: saving ? theme.onSecondaryContainer : theme.onPrimary, textAlign: 'center', fontWeight: 'bold', fontSize: 16 }}>
            {saving ? 'Enregistrement...' : 'Enregistrer le plein'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
