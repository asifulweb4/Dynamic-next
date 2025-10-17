import { admin } from './firebase-admin';
// Firebase Admin is initialized in shared/firebase-admin.ts

// Helper function to verify authentication
export async function verifyAuth(req: any): Promise<string> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('No valid authorization header');
  }

  const idToken = authHeader.split('Bearer ')[1];
  
  // Check if running in emulator environment
  const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true' || 
                     process.env.FIREBASE_AUTH_EMULATOR_HOST || 
                     process.env.FIRESTORE_EMULATOR_HOST;
  
  if (isEmulator && idToken === 'test-token') {
    // Return a test user ID for local development
    return 'dwTjEZY1X5d9E7a1TJRykxJhC5V2';
  }
  
  try {
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    return decodedToken.uid;
  } catch (error) {
    if (isEmulator) {
      // In emulator, if token verification fails, use test user
      return 'dwTjEZY1X5d9E7a1TJRykxJhC5V2';
    }
    throw error;
  }
}

// Helper function to handle authentication errors
export function handleAuthError(error: any, res: any) {
  if (error.message === 'No valid authorization header') {
    res.status(401).json({ error: 'Unauthorized' });
  } else {
    res.status(500).json({ error: 'Authentication failed' });
  }
} 