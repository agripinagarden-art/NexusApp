import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, doc, setDoc, updateDoc, Firestore } from "firebase/firestore";
import { FirebaseConnectionConfig } from "./types";

let currentDbInstance: Firestore | null = null;
let currentAppInstance: any = null;

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | null;
    email: string | null;
  };
}

// Exception Handler in accordance with firebase-integration skill
function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: "anonymous-local-api", // Using anonymous/local configuration
      email: null,
    },
    operationType,
    path,
  };
  console.error("Firestore Error Detailed Details:", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Initializes Firebase dynamically using custom parameters entered by the user
 */
export function initializeDynamicFirebase(config: FirebaseConnectionConfig): Firestore {
  try {
    const apps = getApps();
    let app;
    if (apps.length > 0) {
      // Clean previous initialization if any
      app = apps[0];
    } else {
      app = initializeApp({
        apiKey: config.apiKey,
        authDomain: `${config.projectId}.firebaseapp.com`,
        projectId: config.projectId,
        storageBucket: `${config.projectId}.appspot.com`,
        databaseURL: config.databaseUrl,
        appId: config.appId,
      });
    }
    
    currentAppInstance = app;
    currentDbInstance = getFirestore(app);
    return currentDbInstance;
  } catch (error) {
    console.error("Failed to initialize Firebase with given parameters:", error);
    throw error;
  }
}

/**
 * Checks if Firebase is initialized
 */
export function isFirebaseConnected(): boolean {
  return currentDbInstance !== null;
}

/**
 * Get current initialized Firestore instance
 */
export function getFirebaseDb(): Firestore | null {
  return currentDbInstance;
}

/**
 * Writes a Command Payload value to a specific Firebase document path
 * e.g. Path: "garden/comandos/piscina" -> Doc path "garden/comandos" field "piscina" OR a specific doc hierarchy.
 * We'll split the path dynamically to support standard nested collection layouts!
 */
export async function sendCommandToFirebase(pathStr: string, value: string): Promise<boolean> {
  if (!currentDbInstance) {
    throw new Error("Firebase contains no active connection. Please configure in 'Cloud Sync' screen.");
  }

  // Sanitize path (e.g. "garden/comandos/piscina" or "living/ac/status")
  const segments = pathStr.split("/").filter(Boolean);
  if (segments.length < 2) {
    throw new Error("Invalid document path segment. Path must be at least Collection/Document (e.g., config/devices)");
  }

  try {
    // If segments length is even, it points to a document.
    // E.g. "garden/comandos/piscina" has length 3 (odd).
    // Let's support mapping odd lengths like "collection/document/field" dynamically:
    if (segments.length % 2 === 1) {
      // Odd: Last segment is a field name, rest is Firestore document path
      const fieldName = segments[segments.length - 1];
      const docPath = segments.slice(0, segments.length - 1).join("/");
      const docRef = doc(currentDbInstance, docPath);
      
      await setDoc(docRef, { [fieldName]: value }, { merge: true });
    } else {
      // Even: Represents direct document path
      const docPath = segments.join("/");
      const docRef = doc(currentDbInstance, docPath);
      
      await setDoc(docRef, { value, updatedAt: new Date().toISOString() }, { merge: true });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, pathStr);
    return false;
  }
}
