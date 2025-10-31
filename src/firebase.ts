import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDJLBKkjV1Dx0WCoqmk8e3TloH80lwUUOE",
  authDomain: "zyntrakpr.firebaseapp.com",
  projectId: "zyntrakpr",
  storageBucket: "zyntrakpr.firebasestorage.app",
  messagingSenderId: "674411873735",
  appId: "1:674411873735:web:c28536855a6dbccc9645e2",
  measurementId: "G-F571PLZ2K6"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export the services you need
export const auth = getAuth(app);
export const db = getFirestore(app); // We need this to save the user's 'fullName'
export default app;