import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount,
} from "firebase-admin/app";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

type RawServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

const requiredEnv = (name: string) => {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing ${name} environment variable.`);
  }
  return value;
};

const parseServiceAccount = (raw: string): RawServiceAccount => {
  const data = JSON.parse(raw) as Partial<RawServiceAccount>;
  if (!data.project_id || !data.client_email || !data.private_key) {
    throw new Error("Invalid FIREBASE_SERVICE_ACCOUNT JSON payload.");
  }
  return {
    project_id: data.project_id,
    client_email: data.client_email,
    private_key: data.private_key,
  };
};

export const getFirebaseAdminApp = (): App => {
  if (getApps().length) {
    return getApp();
  }
  const serviceAccount = parseServiceAccount(
    requiredEnv("FIREBASE_SERVICE_ACCOUNT"),
  );
  const credential = {
    projectId: serviceAccount.project_id,
    clientEmail: serviceAccount.client_email,
    privateKey: serviceAccount.private_key,
  } satisfies ServiceAccount;
  return initializeApp({
    credential: cert(credential),
    projectId: serviceAccount.project_id,
  });
};

export const getAdminDb = (): Firestore => getFirestore(getFirebaseAdminApp());
