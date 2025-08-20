// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getStorage } from "firebase/storage";
import { getFirestore } from "firebase/firestore"

import {getAuth, GoogleAuthProvider} from 'firebase/auth'

const firebaseConfig = {
  apiKey: "AIzaSyDZF8YYqJ8x1aBNEz5sJ91XiNgIkar3uec",
  authDomain: "aeternus-52a8c.firebaseapp.com",
  projectId: "aeternus-52a8c",
  storageBucket: "aeternus-52a8c.firebasestorage.app",
  messagingSenderId: "222339638565",
  appId: "1:222339638565:web:24c75168d7ed65607ee6cc",
  measurementId: "G-0JF2VRHZ51"


};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const storage = getStorage(app);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
