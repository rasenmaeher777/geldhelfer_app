/**
 * Firebase-Web-Konfiguration. Diese Werte sind NICHT geheim – sie identifizieren nur das Projekt.
 * Geschützt werden die Daten durch die Security Rules (firestore.rules) und die Ende-zu-Ende-Verschlüsselung.
 * Werte aus der Firebase-Konsole übernehmen (Projekteinstellungen → Allgemein → Meine Apps → Web-App).
 */
export const firebaseConfig = {
  apiKey: 'DEIN_API_KEY',
  authDomain: 'DEIN_PROJEKT.firebaseapp.com',
  projectId: 'DEIN_PROJEKT',
  storageBucket: 'DEIN_PROJEKT.firebasestorage.app',
  messagingSenderId: 'DEINE_SENDER_ID',
  appId: 'DEINE_APP_ID',
};

/**
 * UIDs der erlaubten Nutzer (Firebase-Konsole → Authentication → Nutzer → Nutzer-UID).
 * Dieselben UIDs müssen in firestore.rules stehen – die Regeln sind der eigentliche Schutz,
 * diese Liste sorgt nur für einen verständlichen Hinweis in der App.
 */
export const ALLOWED_UIDS = ['UID_BESITZER', 'UID_FREUND_1', 'UID_FREUND_2'];

export const isFirebaseConfigured = () => !firebaseConfig.apiKey.startsWith('DEIN_') && !firebaseConfig.projectId.startsWith('DEIN_');
