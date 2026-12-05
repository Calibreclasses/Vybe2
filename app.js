import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getDatabase, ref, set, get, push, onValue, update, remove } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyCWxa_PQVGbpDCO-ShmQrCFGSJYpl1zlQk",
  authDomain: "vybe-2-feb7f.firebaseapp.com",
  databaseURL: "https://vybe-2-feb7f-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "vybe-2-feb7f",
  storageBucket: "vybe-2-feb7f.firebasestorage.app",
  messagingSenderId: "601931507286",
  appId: "1:601931507286:web:445ed88b42724edef8bdf7",
  measurementId: "G-FXXEKVD93R"
};

// Firebase और Realtime Database शुरू करें
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// Local Storage हेल्पर्स (ताकि login.html और बाकी पेज सही से काम करें)
function setStore(key, value) {
  localStorage.setItem(key, value);
}

function getStore(key) {
  return localStorage.getItem(key);
}

function isLoggedIn() {
  return getStore('vybe_logged_in') === 'true';
}

function logoutUser() {
  localStorage.removeItem('vybe_logged_in');
  localStorage.removeItem('vybe_user_name');
  localStorage.removeItem('vybe_user_code');
  window.location.href = 'login.html';
}

// यूज़र का डेटा Firebase Realtime Database में सेव करने का फंक्शन
async function saveUserToFirebase(userCode, userName) {
  try {
    await set(ref(db, 'users/' + userCode), {
      name: userName,
      code: userCode,
      online: true,
      lastSeen: Date.now()
    });
    console.log("User Firebase में सेव हो गया!");
  } catch (error) {
    console.error("Firebase Error:", error);
  }
}

// इन्हें window में जोड़ें ताकि HTML के onclick इवेंट्स सीधे काम कर सकें
window.setStore = setStore;
window.getStore = getStore;
window.isLoggedIn = isLoggedIn;
window.logoutUser = logoutUser;
window.saveUserToFirebase = saveUserToFirebase;

// बाकी JS फाइलों के लिए export करें
export { db, ref, set, get, push, onValue, update, remove, setStore, getStore, isLoggedIn, saveUserToFirebase };
