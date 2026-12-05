// =========================================================
// VYBE - Core Chat, Raw Media, Zoom, Language & Settings
// =========================================================

let me = null;
let myProfile = {};
let activeChatId = null;
let activePeer = null;
let replyContext = null;
let isViewOnce = false;
let zoomScale = 1;

// 1. English / Hindi Language Dictionary
const i18n = {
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
    enter_pin: "4-अंकों का ऐप PIN डालें",
    search_chats: "नाम या 4-अंक कोड खोजें...",
    status_title: "स्टेटस (24 घंटे)",
    add_status: "मेरा स्टेटस",
    channels_title: "चैनल्स",
    comm_title: "कम्युनिटी और ग्रुप्स",
    comm_desc: "4-अंक कोड से ग्रुप बनाएं, वोटिंग/पोल चलाएं और अपडेट भेजें।",
    new_group: "+ नया ग्रुप बनाएं",
    call_btn: "कॉल",
    sched_btn: "शेड्यूल",
    keypad_btn: "कीपैड",
    fav_btn: "पसंदीदा",
    recent_calls: "हालिया कॉल्स",
    change_code: "4-अंक कोड बदलें",
    share_id: "ID शेयर करें",
    app_lang: "ऐप की भाषा",
    single_theme: "सिंगल-कलर थीम",
    ghost_mode: "घोस्ट मोड (ऑनलाइन और टिक छिपाएं)",
    app_lock: "ऐप लॉक (4-अंक PIN)",
    disappear_msg: "गायब होने वाले मैसेज",
    export_chat: "चैट बैकअप डाउनलोड करें",
    logout_btn: "लॉगआउट",
    tab_chats: "चैट्स",
    tab_updates: "अपडेट्स",
    tab_comm: "कम्युनिटी",
    tab_calls: "कॉल्स"
  }
};

let currentLang = localStorage.getItem('vybe_lang') || 'en';

function applyLanguage() {
  const dict = i18n[currentLang];
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.innerText = dict[key];
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (dict[key]) el.placeholder = dict[key];
  });
  const langLabel = document.getElementById('langLabel');
  if (langLabel) langLabel.innerText = currentLang === 'en' ? 'English' : 'हिंदी';
}

function cycleAppLanguage() {
  currentLang = currentLang === 'en' ? 'hi' : 'en';
  localStorage.setItem('vybe_lang', currentLang);
  applyLanguage();
}

// 2. Single-Color Monochrome Theme Switcher
const themes = [
  { id: '', label: 'Obsidian' },
  { id: 'midnight', label: 'Midnight Blue' },
  { id: 'emerald', label: 'Emerald' },
  { id: 'carbon', label: 'Pure Carbon' }
];
let themeIdx = Math.max(0, themes.findIndex(t => t.id === (localStorage.getItem('vybe_theme') || '')));

function cycleMonochromeTheme() {
  themeIdx = (themeIdx + 1) % themes.length;
  const chosen = themes[themeIdx];
  if (chosen.id) document.body.setAttribute('data-theme', chosen.id);
  else document.body.removeAttribute('data-theme');
  localStorage.setItem('vybe_theme', chosen.id);
  document.getElementById('themeLabel').innerText = chosen.label;
}

// 3. Auth Guard & App Lock Check
firebase.auth().onAuthStateChanged(async (user) => {
  if (!user) {
    if (!window.location.pathname.includes('login.html')) {
      window.location.href = 'login.html';
    }
    return;
  }
  me = user;
  applyLanguage();
  document.getElementById('themeLabel').innerText = themes[themeIdx].label;

  const savedPin = localStorage.getItem('vybe_app_pin');
  if (savedPin) {
    document.getElementById('appLockModal').classList.add('open');
    document.getElementById('pinLabel').innerText = 'On';
  }

  const snap = await firebase.database().ref('users/' + me.uid).once('value');
  if (!snap.exists() || !snap.val().vybeCode) {
    window.location.href = 'login.html';
    return;
  }
  myProfile = snap.val();
  renderMyProfile();
  loadRecentChats();
  loadStatusesAndGroups();

  if (!myProfile.ghostMode) {
    firebase.database().ref('users/' + me.uid + '/online').set(true);
    firebase.database().ref('users/' + me.uid + '/online').onDisconnect().set(false);
    firebase.database().ref('users/' + me.uid + '/lastSeen').onDisconnect().set(firebase.database.ServerValue.TIMESTAMP);
  }
});

function verifyAppUnlock() {
  const val = document.getElementById('unlockPinInput').value;
  if (val === localStorage.getItem('vybe_app_pin')) {
    document.getElementById('appLockModal').classList.remove('open');
    document.getElementById('unlockPinInput').value = '';
  }
}

function setupAppPin() {
  const existing = localStorage.getItem('vybe_app_pin');
  if (existing) {
    if (confirm("App Lock PIN हटाना चाहते हैं?")) {
      localStorage.removeItem('vybe_app_pin');
      document.getElementById('pinLabel').innerText = 'Off';
    }
    return;
  }
  const pin = prompt("नया 4-अंकों का App Lock PIN सेट करें:");
  if (pin && /^\d{4}$/.test(pin)) {
    localStorage.setItem('vybe_app_pin', pin);
    document.getElementById('pinLabel').innerText = 'On';
    alert("App Lock चालू हो गया है।");
  }
}

// 4. Profile, DP Change & Custom Code Update
function renderMyProfile() {
  document.getElementById('myProfileName').innerText = myProfile.name || 'User';
  document.getElementById('myCodeBadge').innerText = 'VYBE Code: ' + myProfile.vybeCode;
  document.getElementById('myBioBubble').innerText = (myProfile.bio || 'Hey there! I am using VYBE.') + ' ✏️';
  document.getElementById('ghostLabel').innerText = myProfile.ghostMode ? 'On' : 'Off';

  if (myProfile.photoURL) {
    const img = document.getElementById('myProfileImg');
    img.src = myProfile.photoURL;
    img.style.display = 'block';
    document.getElementById('myProfileInitial').style.display = 'none';
  } else {
    document.getElementById('myProfileInitial').innerText = (myProfile.name || 'U')[0].toUpperCase();
  }
}

async function changeProfileDP(e) {
  const file = e.target.files[0];
  if (!file || !me) return;
  const ref = firebase.storage().ref('dps/' + me.uid + '_' + Date.now() + '_' + file.name);
  await ref.put(file); // 100% Raw Full-Quality Upload
  const url = await ref.getDownloadURL();
  await firebase.database().ref('users/' + me.uid + '/photoURL').set(url);
  myProfile.photoURL = url;
  renderMyProfile();
}

function updateBioBubble() {
  const next = prompt("अपना नया बायो बबल लिखें:", myProfile.bio || "");
  if (next && next.trim()) {
    myProfile.bio = next.trim();
    firebase.database().ref('users/' + me.uid + '/bio').set(myProfile.bio);
    renderMyProfile();
  }
}

async function changeCustomCode() {
  const newCode = prompt("अपना नया 4-अंकों का VYBE कोड लिखें:");
  if (!newCode || !/^\d{4}$/.test(newCode)) return alert("कृपया सही 4 अंक डालें।");
  const tx = await firebase.database().ref('codes/' + newCode).transaction(c => c === null ? me.uid : undefined);
  if (!tx.committed) return alert("यह कोड पहले से किसी और के पास है।");
  await firebase.database().ref('codes/' + myProfile.vybeCode).remove();
  await firebase.database().ref('users/' + me.uid + '/vybeCode').set(newCode);
  myProfile.vybeCode = newCode;
  renderMyProfile();
  alert("नया कोड सेट हो गया: " + newCode);
}

function toggleGhostMode() {
  const next = !myProfile.ghostMode;
  myProfile.ghostMode = next;
  firebase.database().ref('users/' + me.uid).update({ ghostMode: next, online: !next });
  document.getElementById('ghostLabel').innerText = next ? 'On' : 'Off';
}

function shareInviteCard() {
  const text = `Join me on VYBE! My 4-Digit Code is: ${myProfile.vybeCode}`;
  if (navigator.share) navigator.share({ title: 'VYBE ID', text });
  else prompt("Copy & share your VYBE ID:", text);
}

function logoutVybe() {
  firebase.auth().signOut().then(() => window.location.href = 'login.html');
}

// 5. Navigation & New Chat by 4-Digit Code
function switchTab(tabId) {
  document.querySelectorAll('.tab-view').forEach(el => el.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');
  const nav = document.getElementById('nav-' + tabId);
  if (nav) nav.classList.add('active');
}

async function openNewChatByCode() {
  const code = prompt("दोस्त का 4-अंकों का VYBE कोड डालें:");
  if (!code || !/^\d{4}$/.test(code)) return;
  const uidSnap = await firebase.database().ref('codes/' + code).once('value');
  if (!uidSnap.exists()) return alert("इस कोड का कोई यूज़र नहीं मिला।");
  const peerUid = uidSnap.val();
  if (peerUid === me.uid) return alert("यह आपका खुद का कोड है।");
  const userSnap = await firebase.database().ref('users/' + peerUid).once('value');
  openChatWithUser(userSnap.val());
}

function filterChatList() {
  const q = document.getElementById('chatSearchInput').value.toLowerCase();
  document.querySelectorAll('#chatListContainer .list-row').forEach(row => {
    row.style.display = row.innerText.toLowerCase().includes(q) ? 'flex' : 'none';
  });
}

// 6. Load Recent Chats & Real-Time Messaging
function loadRecentChats() {
  firebase.database().ref('userChats/' + me.uid).on('value', snap => {
    const box = document.getElementById('chatListContainer');
    box.innerHTML = '';
    if (!snap.exists()) {
      box.innerHTML = '<p style="text-align:center;color:var(--text-dim);font-size:13px;padding:24px;">No chats yet. Tap + to enter a 4-digit code.</p>';
      return;
    }
    snap.forEach(child => {
      const c = child.val();
      const row = document.createElement('div');
      row.className = 'list-row';
      row.innerHTML = `
        <div class="avatar">${c.photoURL ? `<img src="${c.photoURL}">` : (c.name || 'U')[0]}</div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;">
            <b>${c.name} <span style="font-size:11px;color:var(--accent);">#${c.vybeCode || ''}</span></b>
            <span style="font-size:11px;color:var(--text-dim);">${c.time || ''}</span>
          </div>
          <div style="font-size:13px;color:var(--text-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${c.lastMsg || ''}
          </div>
        </div>
      `;
      row.onclick = () => openChatWithUser({ uid: child.key, name: c.name, photoURL: c.photoURL, vybeCode: c.vybeCode });
      box.appendChild(row);
    });
  });
}

function openChatWithUser(peer) {
  activePeer = peer;
  activeChatId = [me.uid, peer.uid].sort().join('_');
  document.getElementById('peerName').innerText = peer.name;
  document.getElementById('peerAvatar').innerHTML = peer.photoURL ? `<img src="${peer.photoURL}">` : (peer.name || 'U')[0];
  document.getElementById('chatModal').classList.add('open');

  // Presence & Typing Listener
  firebase.database().ref('users/' + peer.uid).on('value', s => {
    const u = s.val() || {};
    document.getElementById('peerStatus').innerText = u.online ? 'Online' : 'Offline';
  });
  firebase.database().ref(`typing/${activeChatId}/${peer.uid}`).on('value', s => {
    if (s.val()) document.getElementById('peerStatus').innerText = 'Typing...';
  });

  // Listen to Messages
  firebase.database().ref('messages/' + activeChatId).off();
  firebase.database().ref('messages/' + activeChatId).limitToLast(60).on('value', snap => {
    const area = document.getElementById('messagesContainer');
    area.innerHTML = '';
    snap.forEach(mSnap => {
      const m = mSnap.val();
      const id = mSnap.key;
      const isMine = m.sender === me.uid;

      // Mark Read Receipt if not Ghost Mode
      if (!isMine && !m.read && !myProfile.ghostMode) {
        firebase.database().ref(`messages/${activeChatId}/${id}/read`).set(true);
      }

      // View Once Auto-Remove after viewing
      if (!isMine && m.viewOnce && m.viewed) return;

      const bubble = document.createElement('div');
      bubble.className = 'msg-bubble ' + (isMine ? 'msg-out' : 'msg-in');
      let bodyHTML = '';

      if (m.replyTo) {
        bodyHTML += `<div style="font-size:11px;opacity:0.75;border-left:2px solid var(--accent);padding-left:6px;margin-bottom:4px;">${m.replyTo}</div>`;
      }

      if (m.type === 'image') {
        bodyHTML += `<img src="${m.mediaUrl}" style="max-width:100%;border-radius:12px;cursor:pointer;" onclick="openPhotoZoom('${m.mediaUrl}', '${id}', ${!!m.viewOnce}, ${isMine})">`;
      } else if (m.type === 'video') {
        bodyHTML += `<video src="${m.mediaUrl}" controls style="max-width:100%;border-radius:12px;"></video>`;
      } else if (m.type === 'audio') {
        bodyHTML += `<audio src="${m.mediaUrl}" controls style="max-width:220px;"></audio>`;
      } else if (m.type === 'file') {
        bodyHTML += `<a href="${m.mediaUrl}" target="_blank" style="color:var(--accent);font-weight:600;">📄 ${m.fileName || 'Document'}</a>`;
      } else {
        bodyHTML += `<div>${m.text}</div>`;
      }

      if (m.reaction) {
        bodyHTML += `<div style="font-size:12px;margin-top:2px;">${m.reaction}</div>`;
      }

      bubble.innerHTML = `
        ${bodyHTML}
        <div class="msg-meta">
          <span>${m.timeStr || ''}</span>
          ${isMine ? `<span class="${m.read ? 'tick-read' : ''}">${m.read ? '✓✓' : '✓'}</span>` : ''}
        </div>
      `;

      // Tap for Reply / React / Edit / Delete
      bubble.ondblclick = () => quickMessageAction(id, m, isMine);
      area.appendChild(bubble);
    });
    area.scrollTop = area.scrollHeight;
  });
}

function closeChatModal() {
  document.getElementById('chatModal').classList.remove('open');
  activeChatId = null;
}

// 7. Send Text & @vybe AI Smart Reply
async function sendTextMessage() {
  const box = document.getElementById('msgInputBox');
  const text = box.value.trim();
  if (!text || !activeChatId) return;
  box.value = '';

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  await pushChatPayload({
    sender: me.uid,
    type: 'text',
    text,
    replyTo: replyContext,
    viewOnce: isViewOnce,
    timeStr,
    timestamp: Date.now(),
    read: false
  }, text);

  cancelReply();
  isViewOnce = false;

  // Built-in @vybe Smart Copilot Reply
  if (text.toLowerCase().startsWith('@vybe')) {
    const q = text.replace(/^@vybe/i, '').trim();
    const reply = q ? `VYBE Assistant: "${q}" के लिए आपका नोट सेव कर लिया गया है।` : "VYBE Assistant: बताइए मैं आपकी क्या मदद करूँ?";
    setTimeout(() => {
      pushChatPayload({ sender: 'vybe_ai', type: 'text', text: reply, timeStr, timestamp: Date.now(), read: true }, reply);
    }, 500);
  }
}

async function pushChatPayload(payload, previewText) {
  await firebase.database().ref('messages/' + activeChatId).push(payload);
  const meta = { time: payload.timeStr, lastMsg: previewText };
  await firebase.database().ref(`userChats/${me.uid}/${activePeer.uid}`).update({
    name: activePeer.name,
    photoURL: activePeer.photoURL || '',
    vybeCode: activePeer.vybeCode || '',
    ...meta
  });
  await firebase.database().ref(`userChats/${activePeer.uid}/${me.uid}`).update({
    name: myProfile.name,
    photoURL: myProfile.photoURL || '',
    vybeCode: myProfile.vybeCode || '',
    ...meta
  });
}

// 8. 100% Full-Quality Raw Photo/Video/File Upload (Zero Compression)
async function sendRawMediaFile(event) {
  const file = event.target.files[0];
  if (!file || !activeChatId) return;

  const path = `chat_media/${activeChatId}/${Date.now()}_${file.name}`;
  const ref = firebase.storage().ref(path);
  await ref.put(file); // Direct raw file upload without resizing or quality loss
  const mediaUrl = await ref.getDownloadURL();

  let type = 'file';
  if (file.type.startsWith('image/')) type = 'image';
  else if (file.type.startsWith('video/')) type = 'video';
  else if (file.type.startsWith('audio/')) type = 'audio';

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  await pushChatPayload({
    sender: me.uid,
    type,
    mediaUrl,
    fileName: file.name,
    viewOnce: isViewOnce,
    timeStr,
    timestamp: Date.now(),
    read: false
  }, `📎 ${file.name}`);

  isViewOnce = false;
  event.target.value = '';
}

// 9. Full-Screen Photo Zoom Viewer
function openPhotoZoom(url, msgId, viewOnceFlag, isMine) {
  zoomScale = 1;
  const img = document.getElementById('zoomedImageEl');
  img.src = url;
  img.style.transform = 'scale(1)';
  document.getElementById('downloadRawImgBtn').href = url;
  document.getElementById('photoZoomViewer').classList.add('open');

  if (viewOnceFlag && !isMine && activeChatId) {
    firebase.database().ref(`messages/${activeChatId}/${msgId}/viewed`).set(true);
  }
}

function toggleZoomScale() {
  zoomScale = zoomScale === 1 ? 2.4 : 1;
  document.getElementById('zoomedImageEl').style.transform = `scale(${zoomScale})`;
}

function closePhotoZoom() {
  document.getElementById('photoZoomViewer').classList.remove('open');
}

// 10. Reply, Reactions, Edit, Delete, View Once & Typing
function quickMessageAction(id, m, isMine) {
  const choice = prompt("1: Reply | 2: React ❤️ | 3: Edit | 4: Delete for Everyone");
  if (choice === '1') {
    replyContext = m.text || 'Media';
    document.getElementById('replyBar').style.display = 'flex';
    document.getElementById('replyPreviewText').innerText = 'Replying: ' + replyContext;
  } else if (choice === '2') {
    firebase.database().ref(`messages/${activeChatId}/${id}/reaction`).set('❤️');
  } else if (choice === '3' && isMine && m.type === 'text') {
    const edited = prompt("Edit message:", m.text);
    if (edited) firebase.database().ref(`messages/${activeChatId}/${id}/text`).set(edited + ' (edited)');
  } else if (choice === '4' && isMine) {
    firebase.database().ref(`messages/${activeChatId}/${id}`).remove();
  }
}

function cancelReply() {
  replyContext = null;
  document.getElementById('replyBar').style.display = 'none';
}

function toggleViewOnce() {
  isViewOnce = !isViewOnce;
  alert(isViewOnce ? "View Once ON: अगला फोटो/मैसेज 1 बार देखने के बाद गायब हो जाएगा।" : "View Once OFF");
}

let typingTimer = null;
function notifyTyping() {
  if (!activeChatId || myProfile.ghostMode) return;
  firebase.database().ref(`typing/${activeChatId}/${me.uid}`).set(true);
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => {
    firebase.database().ref(`typing/${activeChatId}/${me.uid}`).set(false);
  }, 1500);
}

// 11. Hold-to-Record Voice Note
let mediaRecorder = null;
let audioChunks = [];

async function startVoiceNote() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    mediaRecorder = new MediaRecorder(stream);
    audioChunks = [];
    mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
    mediaRecorder.onstop = async () => {
      const blob = new Blob(audioChunks, { type: 'audio/webm' });
      const ref = firebase.storage().ref(`voice_notes/${activeChatId}/${Date.now()}.webm`);
      await ref.put(blob);
      const mediaUrl = await ref.getDownloadURL();
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      await pushChatPayload({
        sender: me.uid,
        type: 'audio',
        mediaUrl,
        timeStr,
        timestamp: Date.now(),
        read: false
      }, '🎤 Voice Note');
    };
    mediaRecorder.start();
  } catch (e) {
    alert("Microphone permission needed for Voice Notes.");
  }
}

function stopVoiceNote() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
}

// 12. Status, Groups & Backup Export
function postNewStatus() {
  const txt = prompt("अपना 24-घंटे वाला स्टेटस लिखें:");
  if (!txt || !me) return;
  firebase.database().ref('statuses/' + me.uid).set({
    name: myProfile.name,
    text: txt,
    expiresAt: Date.now() + 86400000
  });
}

function loadStatusesAndGroups() {
  firebase.database().ref('statuses').on('value', snap => {
    const strip = document.getElementById('statusListStrip');
    strip.innerHTML = '';
    snap.forEach(s => {
      const st = s.val();
      if (st.expiresAt > Date.now()) {
        const div = document.createElement('div');
        div.style.textAlign = 'center';
        div.innerHTML = `<div class="avatar" style="border:2px solid var(--accent);">${(st.name || 'U')[0]}</div><div style="font-size:11px;margin-top:4px;">${st.name}</div>`;
        div.onclick = () => alert(`${st.name}'s Status:\n\n${st.text}`);
        strip.appendChild(div);
      }
    });
  });
}

function createGroupPrompt() {
  const gName = prompt("नए ग्रुप का नाम लिखें:");
  if (!gName) return;
  const gId = 'grp_' + Date.now();
  firebase.database().ref('groups/' + gId).set({
    name: gName,
    admin: me.uid,
    members: { [me.uid]: true }
  });
  alert("ग्रुप बन गया: " + gName);
}

function exportChatBackup() {
  if (!activeChatId) return alert("बैकअप के लिए पहले किसी की चैट खोलें।");
  firebase.database().ref('messages/' + activeChatId).once('value', snap => {
    const data = JSON.stringify(snap.val(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `VYBE_Backup_${activeChatId}.json`;
    a.click();
  });
}
