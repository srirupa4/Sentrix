import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  demoMode: process.env.DEMO_MODE !== 'false',
  
  // Gemini
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  hasGemini: !!(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 5),

  // Google Maps
  googleMapsApiKey: process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '',
  hasGoogleMaps: !!(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY),

  // Firebase
  firebase: {
    apiKey: process.env.VITE_FIREBASE_API_KEY || '',
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
    appId: process.env.VITE_FIREBASE_APP_ID || '',
  },
  hasFirebase: !!(
    process.env.VITE_FIREBASE_API_KEY && 
    process.env.VITE_FIREBASE_PROJECT_ID &&
    process.env.VITE_FIREBASE_API_KEY !== 'your_firebase_api_key_here'
  ),
  
  storageDir: path.resolve(process.cwd(), 'uploads'),
};
