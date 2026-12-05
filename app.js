// =========================================================
// VYBE - Firebase Setup, 4-Digit Auth & Flicker-Free Guard
// =========================================================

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

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const auth = firebase.auth();
const db = firebase.database();
const storage = firebase.storage();

// 1. Multi-Language Dictionary (English, Hindi, Hinglish)
const VYBE_LANG = {
  en: {
    enter_pin: "Enter 4-Digit App PIN",
    search_chats: "Search name or 4-digit code...",
    status_title: "Status (24h)",
    add_status: "My Status",
    channels_title: "Channels",
    comm_title: "Communities & Groups",
    comm_desc: "Create groups using 4-digit codes, run polls, and broadcast updates.",
    new_group: "+ Create New Group",
    call_btn: "Call",
    sched_btn: "Schedule",
    keypad_btn: "Keypad",
    fav_btn: "Favourites",
    recent_calls: "Recent Calls",
    change_code: "Change 4-Digit Code",
    share_id: "Share ID",
    app_lang: "App Language",
    single_theme: "Single-Color Theme",
    ghost_mode: "Ghost Mode (Hide Online & Ticks)",
    app_lock: "App Lock (4-Digit PIN)",
    disappear_msg: "Disappearing Messages",
    export_chat: "Export Chat Backup",
    logout_btn: "Logout",
    tab_chats: "Chats",
    tab_updates: "Updates",
    tab_comm: "Communities",
    tab_calls: "Calls"
  },
  hi: {
    enter_pin: "4-अंकों का ऐप पिन डालें",
    search_chats: "नाम या 4-अंकों का कोड खोजें...",
    status_title: "स्टेटस (24 घंटे)",
    add_status: "मेरा स्टेटस",
    channels_title: "चैनल्स",
    comm_title: "कम्युनिटी और ग्रुप",
    comm_desc: "4-अंकों के कोड से ग्रुप बनाएं, पोल चलाएं और अपडेट भेजें।",
    new_group: "+ नया ग्रुप बनाएं",
    call_btn: "कॉल",
    sched_btn: "शेड्यूल",
    keypad_btn: "कीपैड",
    fav_btn: "पसंदीदा",
    recent_calls: "हालिया कॉल",
    change_code: "4-अंक कोड बदलें",
    share_id: "ID शेयर करें",
    app_lang: "ऐप की भाषा",
    single_theme: "एक-रंग थीम",
    ghost_mode: "घोस्ट मोड (ऑनलाइन और टिक छिपाएं)",
    app_lock: "ऐप लॉक (4-अंक पिन)",
    disappear_msg: "गायब होने वाले मैसेज",
    export_chat: "चैट बैकअप डाउनलोड करें",
    logout_btn: "लॉग आउट",
    tab_chats: "चैट्स",
    tab_updates: "अपडेट्स",
    tab_comm: "कम्युनिटी",
    tab_calls: "कॉल"
  },
  hinglish: {
    enter_pin: "4-Digit App PIN Daalein",
    search_chats: "Naam ya 4-digit code search karein...",
    status_title: "Status (24h)",
    add_status: "Mera Status",
    channels_title: "Channels",
    comm_title: "Communities & Groups",
    comm_desc: "4-digit code se group banayein, polls aur updates bhejein.",
    new_group: "+ Naya Group Banayein",
    call_btn: "Call",
    sched_btn: "Schedule",
    keypad_btn: "Keypad",
    fav_btn: "Favourites",
    recent_calls: "Recent Calls",
    change_code: "4-Digit Code Badlein",
    share_id: "ID Share Karein",
    app_lang: "App Language",
    single_theme: "Single-Color Theme",
    ghost_mode: "Ghost Mode (Online & Ticks Chhupayein)",
    app_lock: "App Lock (4-Digit PIN)",
    disappear_msg: "Disappearing Messages",
    export_chat: "Chat Backup Export Karein",
    logout_btn: "Logout",
    tab_chats: "Chats",
    tab_updates: "Updates",
    tab_comm: "Communities",
    tab_calls: "Calls"
  }
};

let currentLang = localStorage.getItem('vybe_lang') || 'en';
function applyLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('vybe_lang', lang);
  const dict = VYBE_LANG[lang] || VYBE_LANG.en;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.innerText = dict[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) el.placeholder = dict[key];
  });
  const lbl = document.getElementById('langLabel');
  if (lbl) lbl.innerText = lang === 'en' ? 'English' : lang === 'hi' ? 'हिन्दी' : 'Hinglish';
}

function cycleAppLanguage() {
  const order = ['en', 'hi', 'hinglish'];
  const next = order[(order.indexOf(currentLang) + 1) % order.length];
  applyLanguage(next);
}

// 2. Login Page Helpers (login.html)
function toggleAuthTab(mode) {
  const isLogin = mode === 'login';
  document.getElementById('loginForm').style.display = isLogin ? 'block' : 'none';
  document.getElementById('signupForm').style.display = isLogin ? 'none' : 'block';
  document.getElementById('tabLoginBtn').className = isLogin ? 'btn-primary' : 'btn-glass';
  document.getElementById('tabSignupBtn').className = isLogin ? 'btn-glass' : 'btn-primary';
}

function previewSignupDP(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const img = document.getElementById('signupDpPreview');
    img.src = ev.target.result;
    img.style.display = 'block';
    document.getElementById('dpPlaceholderIcon').style.display = 'none';
  };
  reader.readAsDataURL(file);
}

async function handleSignup() {
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPass').value;
  let code = document.getElementById('regCode').value.trim();
  const dpFile = document.getElementById('regDpFile').files[0];

  if (!name || !email || pass.length < 6) {
    return alert("कृपया नाम, ईमेल और कम से कम 6 अक्षरों का पासवर्ड डालें।");
  }

  try {
    if (!code) {
      code = Math.floor(1000 + Math.random() * 9000).toString();
    } else if (!/^\d{4}$/.test(code)) {
      return alert("4-Digit Code केवल 4 अंकों (0000-9999) का होना चाहिए।");
    }

    const codeSnap = await db.ref('codes/' + code).once('value');
    if (codeSnap.exists()) {
      return alert("यह 4-Digit Code पहले से किसी और ने लिया हुआ है, कोई दूसरा चुनें।");
    }

    const cred = await auth.createUserWithEmailAndPassword(email, pass);
    const uid = cred.user.uid;
    let photoURL = '';

    if (dpFile) {
      const ref = storage.ref(`profile_pics/${uid}/dp_full.jpg`);
      await ref.put(dpFile);
      photoURL = await ref.getDownloadURL();
    }

    await db.ref('users/' + uid).set({
      uid,
      name,
      email,
      vybeCode: code,
      photoURL,
      bio: 'Hey there! I am using VYBE.',
      online: true,
      lastSeen: Date.now()
    });
    await db.ref('codes/' + code).set(uid);
    window.location.replace('index.html');
  } catch (err) {
    alert("Signup Error: " + err.message);
  }
}

async function handleEmailLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPass').value;
  if (!email || !pass) return alert("Email और Password डालें।");
  try {
    await auth.signInWithEmailAndPassword(email, pass);
    window.location.replace('index.html');
  } catch (err) {
    alert("Login Error: " + err.message);
  }
}

// Capacitor Android WebView के लिए Google Sign-In Redirect
async function handleGoogleLogin() {
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    await auth.signInWithRedirect(provider);
  } catch (err) {
    alert("Google Login Error: " + err.message);
  }
}

// Redirect से वापस आने पर नया यूज़र प्रोफ़ाइल और 4-Digit Code बनाना
auth.getRedirectResult().then(async (res) => {
  if (res && res.user) {
    const user = res.user;
    const snap = await db.ref('users/' + user.uid).once('value');
    if (!snap.exists()) {
      let code = Math.floor(1000 + Math.random() * 9000).toString();
      await db.ref('users/' + user.uid).set({
        uid: user.uid,
        name: user.displayName || 'VYBE User',
        email: user.email || '',
        vybeCode: code,
        photoURL: user.photoURL || '',
        bio: 'Hey there! I am using VYBE.',
        online: true,
        lastSeen: Date.now()
      });
      await db.ref('codes/' + code).set(user.uid);
    }
    window.location.replace('index.html');
  }
}).catch(err => {
  if (err && err.message) {
    alert("Google Auth Error: " + err.message);
  }
});

function logoutVybe() {
  auth.signOut().then(() => {
    window.location.replace('login.html');
  });
}

// 3. Flicker-Free Auth Guard & App Lock Check
document.addEventListener('DOMContentLoaded', () => {
  applyLanguage(currentLang);
  const savedTheme = localStorage.getItem('vybe_theme');
  if (savedTheme) document.documentElement.setAttribute('data-theme', savedTheme);

  const savedPin = localStorage.getItem('vybe_app_pin');
  const lockModal = document.getElementById('appLockModal');
  if (savedPin && lockModal) {
    lockModal.classList.add('open');
  }

  const isLoginPage = window.location.pathname.endsWith('login.html');
  auth.onAuthStateChanged(user => {
    if (!user && !isLoginPage) {
      window.location.replace('login.html');
    } else if (user && isLoginPage) {
      window.location.replace('index.html');
    } else {
      const guard = document.getElementById('auth-hide-guard');
      if (guard) guard.remove();
      document.documentElement.style.visibility = 'visible';
    }
  });
});

function verifyAppUnlock() {
  const val = document.getElementById('unlockPinInput').value;
  if (val === localStorage.getItem('vybe_app_pin')) {
    document.getElementById('appLockModal').classList.remove('open');
    document.getElementById('unlockPinInput').value = '';
  }
}

function setupAppPin() {
  const current = localStorage.getItem('vybe_app_pin');
  if (current) {
    localStorage.removeItem('vybe_app_pin');
    document.getElementById('pinLabel').innerText = 'Off';
    alert("App Lock हटा दिया गया है।");
  } else {
    const pin = prompt("नया 4-Digit App Lock PIN सेट करें:");
    if (pin && /^\d{4}$/.test(pin)) {
      localStorage.setItem('vybe_app_pin', pin);
      document.getElementById('pinLabel').innerText = 'On';
      alert("4-Digit App Lock चालू हो गया!");
    }
  }
}
