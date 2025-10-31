import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  GoogleAuthProvider, // Import Google provider
  signInWithPopup,    // Import sign-in with popup
} from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore'; // Import getDoc
import { auth, db } from '../firebase'; // Imports from your firebase.ts

// --- New Function ---
// This function handles creating a user doc in Firestore
// after Google sign-in, but only if they are a new user.
const updateUserProfileInFirestore = async (user: User) => {
  const userDocRef = doc(db, 'users', user.uid);
  const userDocSnap = await getDoc(userDocRef);

  // If the user document does not exist, create it
  if (!userDocSnap.exists()) {
    await setDoc(userDocRef, {
      uid: user.uid,
      email: user.email,
      fullName: user.displayName, // Get name from Google profile
      createdAt: serverTimestamp(),
    });
  }
  // If they already exist, we can just let them sign in.
  // You could add logic here to update their profile if needed.
};
// --------------------


// Define the shape of the context value
interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<any>;
  signIn: (email: string, password: string) => Promise<any>;
  signInWithGoogle: () => Promise<any>; // Add new function type
  logOut: () => Promise<any>;
}

// Create the context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Custom hook to use the AuthContext
export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

// Provider component props
interface AuthProviderProps {
  children: ReactNode;
}

// Provider component
export function AuthProvider({ children }: AuthProviderProps) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Sign up function
  async function signUp(email: string, password: string, fullName: string) {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid,
      email: user.email,
      fullName: fullName,
      createdAt: serverTimestamp(),
    });

    return userCredential;
  }

  // Sign in function
  function signIn(email: string, password: string) {
    return signInWithEmailAndPassword(auth, email, password);
  }

  // --- New Google Sign-In Function ---
  async function signInWithGoogle() {
    const provider = new GoogleAuthProvider();
    const userCredential = await signInWithPopup(auth, provider);
    // This function will create their profile if they are new
    await updateUserProfileInFirestore(userCredential.user);
    return userCredential;
  }
  // ---------------------------------

  // Log out function
  function logOut() {
    return signOut(auth);
  }

  // Listen for auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  // The value to pass to consumers
  const value: AuthContextType = {
    currentUser,
    loading,
    signUp,
    signIn,
    signInWithGoogle, // Add new function to value
    logOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}