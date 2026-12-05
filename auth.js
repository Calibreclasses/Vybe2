// =========================================================
// VYBE - Google Verification, Custom 4-Digit Code & Raw DP
// =========================================================

// अपना असली Firebase Config यहाँ पेस्ट करें:
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

// Saved Single-Color Theme Load करें
const savedTheme = localStorage.getItem('vybe_theme');
if (savedTheme) document.body.setAttribute('data-theme', savedTheme);

let currentAuthUser = null;
let selectedDPFile = null;

// 1. Google Account Verification
function verifyGoogleAccount() {
  const provider = new firebase.auth.GoogleAuthProvider();
  const msg = document.getElementById('loginMsg');
  if (msg) msg.innerText = "Google से वेरिफ़ाई हो रहा है...";

  firebase.auth().signInWithPopup(provider)
    .then(res => onGoogleVerified(res.user))
    .catch(err => {
      if (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment') {
        firebase.auth().signInWithRedirect(provider);
      } else if (msg) {
        msg.innerText = err.message;
      }
    });
}

firebase.auth().getRedirectResult().then(res => {
  if (res && res.user) onGoogleVerified(res.user);
});

async function onGoogleVerified(user) {
  currentAuthUser = user;
  const snap = await firebase.database().ref('users/' + user.uid + '/vybeCode').once('value');
  if (snap.exists()) {
    window.location.href = 'index.html';
    return;
  }
  document.getElementById('stepGoogle').style.display = 'none';
  document.getElementById('stepSetup').style.display = 'block';
  document.getElementById('verifiedBanner').innerText = "✓ Verified: " + user.email;

  if (user.photoURL) {
    const img = document.getElementById('dpPreviewImg');
    img.src = user.photoURL;
    img.style.display = 'block';
    document.getElementById('dpPlaceholder').style.display = 'none';
  }
}

// 2. Full-Quality DP Preview
function previewSelectedDP(event) {
  const file = event.target.files[0];
  if (!file) return;
  selectedDPFile = file;
  const img = document.getElementById('dpPreviewImg');
  img.src = URL.createObjectURL(file);
  img.style.display = 'block';
  document.getElementById('dpPlaceholder').style.display = 'none';
}

// 3. मनपसंद 4-Digit Code Availability Check
let codeDebounce = null;
function checkLiveCode() {
  const input = document.getElementById('userCustomCode');
  input.value = input.value.replace(/[^0-9]/g, '');
  const code = input.value;
  const status = document.getElementById('codeStatusText');
  const btn = document.getElementById('saveProfileBtn');

  btn.disabled = true;
  if (code.length < 4) {
    status.innerText = "कोई भी 4 अंक लिखें (जैसे 0007, 1111)";
    return;
  }

  status.innerText = "जाँच हो रही है...";
  clearTimeout(codeDebounce);
  codeDebounce = setTimeout(async () => {
    const snap = await firebase.database().ref('codes/' + code).once('value');
    if (snap.exists()) {
      status.innerText = "✕ " + code + " पहले से लिया जा चुका है, दूसरा चुनें";
      btn.disabled = true;
    } else {
      status.innerText = "✓ " + code + " उपलब्ध है!";
      btn.disabled = false;
    }
  }, 250);
}

// 4. Atomic Transaction से Code लॉक और Full-Quality DP अपलोड
async function completeAccountSetup() {
  const code = document.getElementById('userCustomCode').value;
  if (!currentAuthUser || code.length !== 4) return;

  const btn = document.getElementById('saveProfileBtn');
  btn.disabled = true;
  btn.innerText = "Setting up...";

  const tx = await firebase.database().ref('codes/' + code).transaction(curr => {
    return curr === null ? currentAuthUser.uid : undefined;
  });

  if (!tx.committed) {
    alert("यह कोड अभी-अभी किसी और ने ले लिया, कृपया दूसरा चुनें।");
    btn.innerText = "Lock Code & Enter VYBE";
    checkLiveCode();
    return;
  }

  let finalPhotoURL = currentAuthUser.photoURL || "";
  if (selectedDPFile) {
    // 100% Raw Full-Quality DP Upload without compression
    const ref = firebase.storage().ref('dps/' + currentAuthUser.uid + '_' + selectedDPFile.name);
    await ref.put(selectedDPFile);
    finalPhotoURL = await ref.getDownloadURL();
  }

  await firebase.database().ref('users/' + currentAuthUser.uid).set({
    uid: currentAuthUser.uid,
    name: currentAuthUser.displayName || "VYBE User",
    email: currentAuthUser.email,
    photoURL: finalPhotoURL,
    vybeCode: code,
    bio: "Hey there! I am using VYBE.",
    verified: true,
    ghostMode: false,
    online: true,
    lastSeen: Date.now()
  });

  window.location.href = 'index.html';
}
