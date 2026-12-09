/**
 * Firebase-Web-Konfiguration. Diese Werte sind NICHT geheim – sie identifizieren nur das Projekt.
 * Geschützt werden die Daten durch die Security Rules (firestore.rules) und die Ende-zu-Ende-Verschlüsselung.
 * Werte aus der Firebase-Konsole übernehmen (Projekteinstellungen → Allgemein → Meine Apps → Web-App).
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyCr7SP51AOnpp_q4VVEz4v6WhbxnxSmNcI',
  authDomain: 'geldhelfer-a26b2.firebaseapp.com',
  projectId: 'geldhelfer-a26b2',
  storageBucket: 'geldhelfer-a26b2.firebasestorage.app',
  messagingSenderId: '1077125930964',
  appId: '1:1077125930964:web:cea24525c771e0c8f7c041',
};

/**
 * UIDs der erlaubten Nutzer (Firebase-Konsole → Authentication → Nutzer → Nutzer-UID).
 * Dieselben UIDs müssen in firestore.rules stehen – die Regeln sind der eigentliche Schutz,
 * diese Liste sorgt nur für einen verständlichen Hinweis in der App.
 */
export const ALLOWED_UIDS = ['IQNPIClobiUc2IUaZHbwZBNXZkf1'];

export const isFirebaseConfigured = () => !firebaseConfig.apiKey.startsWith('DEIN_') && !firebaseConfig.projectId.startsWith('DEIN_');
