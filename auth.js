// =========================================================
// VYBE - Firebase Auth (Phone OTP, Google, Email & Mobile Index)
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

// Normalize any phone string to clean 10 digits (e.g. "+919876543210" -> "9876543210")
function normalizePhone10(raw) {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

// 1. Multi-Language Dictionary (English, Hindi, Hinglish)
const VYBE_LANG = {
  en: {
    enter_pin: "Enter 4-Digit App PIN",
    search_chats: "Search name or mobile number...",
    status_title: "Status (24h)",
    add_status: "My Status",
    channels_title: "Channels",
    comm_title: "Communities & Groups",
    comm_desc: "Create groups using mobile numbers, run polls, and broadcast updates.",
    new_group: "+ Create New Group",
    call_btn: "Call",
    sched_btn: "Schedule",
    keypad_btn: "Keypad",
    fav_btn: "Favourites",
    recent_calls: "Recent Calls",
    update_phone: "Update Mobile Number",
    share_id: "Share My Number",
    app_lang: "App Language",
    ghost_mode: "Ghost Mode (Hide Online & Ticks)",
    app_lock: "App Lock (4-Digit PIN)",
    export_chat: "Export Chat Backup",
    logout_btn: "Logout",
    tab_chats: "Chats",
    tab_updates: "Updates",
    tab_comm: "Communities",
    tab_calls: "Calls"
  },
  hi: {
    enter_pin: "4-अंकों का ऐप पिन डालें",
    search_chats: "नाम या मोबाइल नंबर खोजें...",
    status_title: "स्टेटस (24 घंटे)",
    add_status: "मेरा स्टेटस",
    channels_title: "चैनल्स",
    comm_title: "कम्युनिटी और ग्रुप",
    comm_desc: "मोबाइल नंबर से ग्रुप बनाएं, पोल चलाएं और अपडेट भेजें।",
    new_group: "+ नया ग्रुप बनाएं",
    call_btn: "कॉल",
    sched_btn: "शेड्यूल",
    keypad_btn: "कीपैड",
    fav_btn: "पसंदीदा",
    recent_calls: "हालिया कॉल",
    update_phone: "मोबाइल नंबर अपडेट करें",
    share_id: "मेरा नंबर शेयर करें",
    app_lang: "ऐप की भाषा",
    ghost_mode: "घोस्ट मोड (ऑनलाइन और टिक छिपाएं)",
    app_lock: "ऐप लॉक (4-अंक पिन)",
    export_chat: "चैट बैकअप डाउनलोड करें",
    logout_btn: "लॉग आउट",
    tab_chats: "चैट्स",
    tab_updates: "अपडेट्स",
    tab_comm: "कम्युनिटी",
    tab_calls: "कॉल"
  },
  hinglish: {
    enter_pin: "4-Digit App PIN Daalein",
    search_chats: "Naam ya mobile number search karein...",
    status_title: "Status (24h)",
    add_status: "Mera Status",
    channels_title: "Channels",
    comm_title: "Communities & Groups",
    comm_desc: "Mobile number se group banayein, polls aur updates bhejein.",
    new_group: "+ Naya Group Banayein",
    call_btn: "Call",
    sched_btn: "Schedule",
    keypad_btn: "Keypad",
    fav_btn: "Favourites",
    recent_calls: "Recent Calls",
    update_phone: "Mobile Number Update Karein",
    share_id: "Mera Number Share Karein",
    app_lang: "App Language",
    ghost_mode: "Ghost Mode (Online & Ticks Chhupayein)",
    app_lock: "App Lock (4-Digit PIN)",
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

// 2. Login Tabs Switcher (Phone OTP / Email / Sign Up)
function toggleAuthTab(mode) {
  const phoneForm = document.getElementById('phoneForm');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  if (!phoneForm || !loginForm || !signupForm) return;

  phoneForm.style.display = mode === 'phone' ? 'block' : 'none';
  loginForm.style.display = mode === 'login' ? 'block' : 'none';
  signupForm.style.display = mode === 'signup' ? 'block' : 'none';

  document.getElementById('tabPhoneBtn').className = mode === 'phone' ? 'btn-primary' : 'btn-glass';
  document.getElementById('tabLoginBtn').className = mode === 'login' ? 'btn-primary' : 'btn-glass';
  document.getElementById('tabSignupBtn').className = mode === 'signup' ? 'btn-primary' : 'btn-glass';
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

// Save or Update User Profile with Mobile Number Index
async function ensureUserProfile(user, fallbackName, customPhone) {
  const snap = await db.ref('users/' + user.uid).once('value');
  const phone10 = normalizePhone10(customPhone || user.phoneNumber || '');

  if (!snap.exists()) {
    await db.ref('users/' + user.uid).set({
      uid: user.uid,
      name: user.displayName || fallbackName || (phone10 ? 'User ' + phone10.slice(-4) : 'VYBE User'),
      email: user.email || '',
      phone: phone10,
      photoURL: user.photoURL || '',
      bio: 'Hey there! I am using VYBE.',
      online: true,
      lastSeen: Date.now()
    });
    if (phone10) {
      await db.ref('phones/' + phone10).set(user.uid);
    }
  } else if (phone10 && !snap.val().phone) {
    await db.ref('users/' + user.uid + '/phone').set(phone10);
    await db.ref('phones/' + phone10).set(user.uid);
  }
}

// 3. Phone OTP Authentication
let phoneConfirmationResult = null;
let recaptchaVerifierInstance = null;

function initRecaptcha() {
  if (!recaptchaVerifierInstance && document.getElementById('recaptcha-container')) {
    recaptchaVerifierInstance = new firebase.auth.RecaptchaVerifier('recaptcha-container', {
      size: 'invisible'
    });
  }
  return recaptchaVerifierInstance;
}

async function handleSendPhoneOTP() {
  const cc = (document.getElementById('countryCodeInput').value || '+91').trim();
  const num = normalizePhone10(document.getElementById('phoneNumInput').value);
  const btn = document.getElementById('sendOtpBtn');

  if (num.length !== 10) {
    return alert("कृपया 10 अंकों का सही मोबाइल नंबर डालें।");
  }

  const fullPhone = cc + num;
  try {
    if (btn) btn.innerText = "Sending OTP...";
    const appVerifier = initRecaptcha();
    phoneConfirmationResult = await auth.signInWithPhoneNumber(fullPhone, appVerifier);
    document.getElementById('phoneStep1').style.display = 'none';
    document.getElementById('phoneStep2').style.display = 'block';
    if (btn) btn.innerHTML = '<i class="fa-solid fa-comment-sms"></i> Send OTP';
  } catch (err) {
    if (btn) btn.innerHTML = '<i class="fa-solid fa-comment-sms"></i> Send OTP';
    if (recaptchaVerifierInstance) {
      recaptchaVerifierInstance.clear();
      recaptchaVerifierInstance = null;
    }
    alert("OTP Error: " + err.message);
  }
}

async function handleVerifyPhoneOTP() {
  const code = (document.getElementById('otpCodeInput').value || '').trim();
  const btn = document.getElementById('verifyOtpBtn');

  if (!/^\d{6}$/.test(code)) {
    return alert("6-अंकों का OTP कोड डालें।");
  }
  if (!phoneConfirmationResult) {
    return alert("पहले Send OTP पर टैप करें।");
  }

  try {
    if (btn) btn.innerText = "Verifying...";
    const res = await phoneConfirmationResult.confirm(code);
    if (res && res.user) {
      await ensureUserProfile(res.user);
      window.location.replace('index.html');
    }
  } catch (err) {
    if (btn) btn.innerText = "Verify & Login";
    alert("Invalid OTP: " + err.message);
  }
}

function resetPhoneStep() {
  document.getElementById('phoneStep2').style.display = 'none';
  document.getElementById('phoneStep1').style.display = 'block';
  document.getElementById('otpCodeInput').value = '';
}

// 4. Email + Mobile Number Signup & Login
async function handleSignup() {
  const btn = document.getElementById('signupSubmitBtn');
  const name = document.getElementById('regName').value.trim();
  const phone10 = normalizePhone10(document.getElementById('regPhone').value);
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPass').value;
  const dpFile = document.getElementById('regDpFile').files[0];

  if (!name || phone10.length !== 10 || !email || pass.length < 6) {
    return alert("कृपया नाम, 10-अंकों का मोबाइल नंबर, ईमेल और कम से कम 6 अक्षरों का पासवर्ड डालें।");
  }

  try {
    if (btn) btn.innerText = "Creating...";
    const phoneSnap = await db.ref('phones/' + phone10).once('value');
    if (phoneSnap.exists()) {
      if (btn) btn.innerText = "Create Account";
      return alert("यह मोबाइल नंबर पहले से रजिस्टर्ड है, कृपया लॉगिन करें।");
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
      phone: phone10,
      email,
      photoURL,
      bio: 'Hey there! I am using VYBE.',
      online: true,
      lastSeen: Date.now()
    });
    await db.ref('phones/' + phone10).set(uid);
    window.location.replace('index.html');
  } catch (err) {
    if (btn) btn.innerText = "Create Account";
    alert("Signup Error: " + err.message);
  }
}

async function handleEmailLogin() {
  const btn = document.getElementById('emailLoginBtn');
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPass').value;
  if (!email || !pass) return alert("Email और Password डालें।");
  try {
    if (btn) btn.innerText = "Logging in...";
    await auth.signInWithEmailAndPassword(email, pass);
    window.location.replace('index.html');
  } catch (err) {
    if (btn) btn.innerText = "Login with Email";
    alert("Login Error: " + err.message);
  }
}

// 5. Google Sign-In
async function handleGoogleLogin() {
  const btn = document.getElementById('googleLoginBtn');
  const provider = new firebase.auth.GoogleAuthProvider();
  try {
    if (btn) btn.innerText = "Connecting Google...";
    const res = await auth.signInWithPopup(provider);
    if (res && res.user) {
      await ensureUserProfile(res.user);
      window.location.replace('index.html');
    }
  } catch (err) {
    if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') {
      await auth.signInWithRedirect(provider);
    } else {
      if (btn) btn.innerHTML = '<i class="fa-brands fa-google"></i> Continue with Google';
      alert("Google Login Error: " + err.message);
    }
  }
}

auth.getRedirectResult().then(async (res) => {
  if (res && res.user) {
    await ensureUserProfile(res.user);
    window.location.replace('index.html');
  }
}).catch(err => {
  if (err && err.message) alert("Google Auth Error: " + err.message);
});

function logoutVybe() {
  auth.signOut().then(() => {
    window.location.replace('login.html');
  });
}

// 6. Flicker-Free Auth Guard & App Lock Check
document.addEventListener('DOMContentLoaded', () => {
  applyLanguage(currentLang);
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
