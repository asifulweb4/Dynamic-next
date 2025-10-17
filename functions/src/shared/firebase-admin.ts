import * as admin from 'firebase-admin';
import { logger } from 'firebase-functions';

// Initialize Firebase Admin if not already initialized
if (!admin.apps.length) {
  // Check if running in emulator
  const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true' || 
                     process.env.FIREBASE_AUTH_EMULATOR_HOST || 
                     process.env.FIRESTORE_EMULATOR_HOST;
  
  if (isEmulator) {
    logger.info('Initializing Firebase Admin for emulator environment');
    admin.initializeApp({
      projectId: process.env.GCLOUD_PROJECT || 'demo-project',
    });
  } else {
    logger.info('Initializing Firebase Admin for production environment');
    admin.initializeApp();
  }
}

// Get Firestore instance
const db = admin.firestore();

// Helper function to get server timestamp that works in both emulator and production
export function getServerTimestamp(): admin.firestore.FieldValue | Date {
  try {
    // Check if we're in emulator environment
    const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true' || 
                       process.env.FIREBASE_AUTH_EMULATOR_HOST || 
                       process.env.FIRESTORE_EMULATOR_HOST;
    
    if (isEmulator) {
      // In emulator, always use Date
      return new Date();
    }
    
    // Try to use Firebase server timestamp in production
    if (admin.firestore && admin.firestore.FieldValue && admin.firestore.FieldValue.serverTimestamp) {
      const serverTimestamp = admin.firestore.FieldValue.serverTimestamp();
      if (serverTimestamp) {
        return serverTimestamp;
      }
    }
  } catch (error) {
    logger.warn('Firebase serverTimestamp not available, using Date.now():', error);
  }
  
  // Fallback to current date
  return new Date();
}

// Helper function to convert Firestore timestamp to Date
export function timestampToDate(timestamp: any): Date {
  if (!timestamp) return new Date();
  
  if (timestamp instanceof Date) return timestamp;
  
  if (typeof timestamp.toDate === 'function') {
    return timestamp.toDate();
  }
  
  if (typeof timestamp === 'object' && timestamp._seconds) {
    return new Date(timestamp._seconds * 1000);
  }
  
  if (typeof timestamp === 'string' || typeof timestamp === 'number') {
    return new Date(timestamp);
  }
  
  return new Date();
}

export { admin, db };
