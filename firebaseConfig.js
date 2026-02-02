// Import Firebase SDK
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

// Firebase Config
const firebaseConfig = {
  apiKey: "AIzaSyChjmVdREU9HlFJtGfs8uU5tDse3o0XeYE",
  authDomain: "vermi-54d04.firebaseapp.com",
  projectId: "vermi-54d04",
  storageBucket: "vermi-54d04.firebasestorage.app",
  messagingSenderId: "951794140228",
  appId: "1:951794140228:web:7000d86cc9ac00365a2811",
  measurementId: "G-CNJ5DDNQ2S"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firebase Services
export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
export default app;
