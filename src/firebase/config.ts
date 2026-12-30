import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import appletConfig from '../../firebase-applet-config.json';

interface FirebaseRuntimeConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

function readEnv(key: string): string | undefined {
  const val = (import.meta.env as Record<string, string | undefined>)[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : undefined;
}

// Supports both AI Studio's auto-provisioned firebase-applet-config.json and
// VITE_FIREBASE_* environment variables for GitHub Pages / custom hosting.
const resolvedConfig: FirebaseRuntimeConfig = {
  apiKey: readEnv('VITE_FIREBASE_API_KEY') ?? appletConfig.apiKey,
  authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN') ?? appletConfig.authDomain,
  projectId: readEnv('VITE_FIREBASE_PROJECT_ID') ?? appletConfig.projectId,
  storageBucket: readEnv('VITE_FIREBASE_STORAGE_BUCKET') ?? appletConfig.storageBucket,
  messagingSenderId: readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') ?? appletConfig.messagingSenderId,
  appId: readEnv('VITE_FIREBASE_APP_ID') ?? appletConfig.appId,
  firestoreDatabaseId:
    readEnv('VITE_FIREBASE_DATABASE_ID') ?? appletConfig.firestoreDatabaseId,
};

const isPlaceholder =
  !resolvedConfig.apiKey ||
  !resolvedConfig.projectId ||
  resolvedConfig.apiKey.includes('YOUR_') ||
  resolvedConfig.projectId === 'remixed-project-id';

let app: FirebaseApp | null = null;
let db: Firestore | null = null;
let auth: Auth | null = null;
let configured = false;

if (!isPlaceholder) {
  try {
    app = initializeApp({
      apiKey: resolvedConfig.apiKey,
      authDomain: resolvedConfig.authDomain,
      projectId: resolvedConfig.projectId,
      storageBucket: resolvedConfig.storageBucket,
      messagingSenderId: resolvedConfig.messagingSenderId,
      appId: resolvedConfig.appId,
    });
    // Explicitly pass provisioned databaseId when present (critical for Enterprise Edition)
    db = resolvedConfig.firestoreDatabaseId
      ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
      : getFirestore(app);
    auth = getAuth(app);
    configured = true;
  } catch (err) {
    console.warn('Firebase initialization failed, falling back to localStorage:', err);
    app = null;
    db = null;
    auth = null;
    configured = false;
  }
}

export const firebaseApp = app;
export const firebaseDb = db;
export const firebaseAuth = auth;
export const isFirebaseConfigured = configured;
export const firebaseDatabaseId = resolvedConfig.firestoreDatabaseId ?? '(default)';
export const firebaseProjectId = resolvedConfig.projectId;
