import { createHash, createHmac, timingSafeEqual } from "node:crypto";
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

export type AppSessionRole = "admin" | "pos";

export type SessionPayload = {
  role: AppSessionRole;
  exp: number;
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

const sha256 = (value: string): Buffer =>
  createHash("sha256").update(value, "utf8").digest();

const getSigningSecret = (): string | null => {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.ADMIN_ACCESS_PIN ||
    process.env.POS_ACCESS_PIN ||
    "";
  return secret.length > 0 ? secret : null;
};

export const isPinConfigured = (
  envVarName: "ADMIN_ACCESS_PIN" | "POS_ACCESS_PIN",
): boolean => {
  const expected = process.env[envVarName];
  return typeof expected === "string" && expected.trim().length > 0;
};

export const verifyPinMatchesEnv = (
  pin: string,
  envVarName: "ADMIN_ACCESS_PIN" | "POS_ACCESS_PIN",
): { configured: boolean; valid: boolean } => {
  const expected = process.env[envVarName];
  if (typeof expected !== "string" || expected.trim().length === 0) {
    return { configured: false, valid: false };
  }
  if (typeof pin !== "string" || pin.length === 0) {
    return { configured: true, valid: false };
  }
  const actualHash = sha256(pin);
  const expectedHash = sha256(expected);
  return {
    configured: true,
    valid: timingSafeEqual(actualHash, expectedHash),
  };
};

export const createSignedSessionToken = (
  role: AppSessionRole,
  ttlMs = 1000 * 60 * 60 * 12,
): string => {
  const secret = getSigningSecret();
  if (!secret) {
    throw new Error("Session signing secret is not configured.");
  }
  const payload: SessionPayload = { role, exp: Date.now() + ttlMs };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
};

export const verifySignedSessionToken = (
  token: string | undefined,
  allowedRoles: readonly AppSessionRole[],
): SessionPayload | null => {
  if (!token) return null;
  const secret = getSigningSecret();
  if (!secret) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const encodedPayload = parts[0];
  const signature = parts[1];
  if (!encodedPayload || !signature) return null;

  const expectedSig = createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
  const actualBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (actualBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as Partial<SessionPayload>;
    if (
      !decoded ||
      typeof decoded.exp !== "number" ||
      decoded.exp <= Date.now() ||
      (decoded.role !== "admin" && decoded.role !== "pos")
    ) {
      return null;
    }
    if (!allowedRoles.includes(decoded.role)) {
      return null;
    }
    return { role: decoded.role, exp: decoded.exp };
  } catch {
    return null;
  }
};
