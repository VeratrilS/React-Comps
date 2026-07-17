
import { initializeApp } from "firebase/app";
import {getAuth, GoogleAuthProvider} from "firebase/auth"

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_APIKEY,
  authDomain: "react-comps.firebaseapp.com",
  projectId: "react-comps",
  storageBucket: "react-comps.firebasestorage.app",
  messagingSenderId: "710236005981",
  appId: "1:710236005981:web:807ce8f0a1e18bc2afcfb4"
};


const app = initializeApp(firebaseConfig);

const auth = getAuth(app)

const provider = new GoogleAuthProvider()

export {auth , provider}