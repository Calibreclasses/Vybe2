// =========================================================
// VYBE - Mobile Number Search, Profile Lookup & Real-Time Chat
// =========================================================

let currentUserProfile = null;
let activePeerUser = null;
let activeChatId = null;
let messagesListener = null;

auth.onAuthStateChanged(async (user) => {
  if (!user) return;
  const snap = await db.ref('users/' + user.uid).once('value');
  if (snap.exists()) {
    currentUserProfile = snap.val();
    const badge = document.getElementById('myPhoneBadge');
    if (badge) {
      badge.innerText = currentUserProfile.phone
        ? '+91 ' + currentUserProfile.phone
        : (currentUserProfile.name || 'VYBE User');
    }
    db.ref('users/' + user.uid + '/online').set(true);
    db.ref('users/' + user.uid + '/online').onDisconnect().set(false);
    db.ref('users/' + user.uid + '/lastSeen').onDisconnect().set(Date.now());
  }
  loadRecentChats();
});

// 1. Search User by 10-Digit Mobile Number or Name
async function searchVybeUsers(query) {
  const box = document.getElementById('searchResultsBox');
  if (!box) return;
  const raw = (query || '').trim();
  if (!raw) {
    box.innerHTML = '';
    return;
  }

  const digits = raw.replace(/\D/g, '');
  const clean10 = digits.length > 10 ? digits.slice(-10) : digits;
  const matchedUsers = [];

  // Exact 10-digit mobile number lookup via phones index
  if (clean10.length === 10) {
    const phoneSnap = await db.ref('phones/' + clean10).once('value');
    if (phoneSnap.exists()) {
      const targetUid = phoneSnap.val();
      if (targetUid !== auth.currentUser.uid) {
        const uSnap = await db.ref('users/' + targetUid).once('value');
        if (uSnap.exists()) matchedUsers.push(uSnap.val());
      }
    }
  }

  // Fallback partial match on mobile number or name
  if (matchedUsers.length === 0 && raw.length >= 3) {
    const allSnap = await db.ref('users').once('value');
    allSnap.forEach(child => {
      const u = child.val();
      if (u && u.uid !== auth.currentUser.uid) {
        const uPhone = (u.phone || '').toLowerCase();
        const uName = (u.name || '').toLowerCase();
        if (
          (clean10.length >= 4 && uPhone.includes(clean10)) ||
          uName.includes(raw.toLowerCase())
        ) {
          matchedUsers.push(u);
        }
      }
    });
  }

  if (matchedUsers.length === 0) {
    box.innerHTML = `<div class="glass-card" style="padding:12px;margin-bottom:10px;text-align:center;font-size:13px;opacity:0.75;">
      No VYBE profile found for "${raw}"
    </div>`;
    return;
  }

  box.innerHTML = matchedUsers.map(u => `
    <div class="glass-card" style="padding:12px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:10px;">
      <div style="display:flex;align-items:center;gap:10px;">
        <img src="${u.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(u.name || 'V') + '&background=0ea5e9&color=fff'}"
             style="width:44px;height:44px;border-radius:50%;object-fit:cover;" />
        <div>
          <h4 style="margin:0;font-size:15px;">${u.name || 'VYBE User'}</h4>
          <small style="color:var(--accent);font-weight:600;">${u.phone ? '+91 ' + u.phone : (u.email || '')}</small>
          <div style="font-size:11px;opacity:0.7;">${u.bio || 'Hey there! I am using VYBE.'}</div>
        </div>
      </div>
      <button class="btn-primary" style="padding:8px 14px;font-size:13px;" onclick='openChatWithUser(${JSON.stringify(u).replace(/'/g, "&#39;")})'>
        Chat
      </button>
    </div>
  `).join('');
}

// 2. Open Direct Chat Room with Searched Profile
function openChatWithUser(peer) {
  activePeerUser = peer;
  const myUid = auth.currentUser.uid;
  activeChatId = myUid < peer.uid ? `${myUid}_${peer.uid}` : `${peer.uid}_${myUid}`;

  document.getElementById('peerName').innerText = peer.name || peer.phone || 'User';
  document.getElementById('peerStatus').innerText = peer.phone ? '+91 ' + peer.phone : (peer.online ? 'Online' : 'Offline');
  document.getElementById('peerAvatar').src = peer.photoURL || ('https://ui-avatars.com/api/?name=' + encodeURIComponent(peer.name || 'V') + '&background=0ea5e9&color=fff');

  document.getElementById('chatRoomView').classList.add('open');
  document.getElementById('searchResultsBox').innerHTML = '';
  document.getElementById('chatSearchInput').value = '';

  listenForMessages(activeChatId);
}

function closeChatRoom() {
  document.getElementById('chatRoomView').classList.remove('open');
  if (messagesListener && activeChatId) {
    db.ref('chats/' + activeChatId + '/messages').off('value', messagesListener);
  }
  activeChatId = null;
}

// 3. Send & Receive Real-Time Messages
async function sendTextMessage() {
  const input = document.getElementById('msgInput');
  const text = (input.value || '').trim();
  if (!text || !activeChatId || !activePeerUser) return;

  input.value = '';
  const myUid = auth.currentUser.uid;
  const msgObj = {
    sender: myUid,
    text,
    type: 'text',
    timestamp: Date.now()
  };

  await db.ref('chats/' + activeChatId + '/messages').push(msgObj);
  await db.ref(`userChats/${myUid}/${activePeerUser.uid}`).set({
    uid: activePeerUser.uid,
    name: activePeerUser.name || 'VYBE User',
    phone: activePeerUser.phone || '',
    photoURL: activePeerUser.photoURL || '',
    lastMessage: text,
    timestamp: Date.now()
  });
  await db.ref(`userChats/${activePeerUser.uid}/${myUid}`).set({
    uid: myUid,
    name: (currentUserProfile && currentUserProfile.name) || 'VYBE User',
    phone: (currentUserProfile && currentUserProfile.phone) || '',
    photoURL: (currentUserProfile && currentUserProfile.photoURL) || '',
    lastMessage: text,
    timestamp: Date.now()
  });
}

function sendQuickReply(text) {
  const input = document.getElementById('msgInput');
  if (input) {
    input.value = text;
    sendTextMessage();
  }
}

function listenForMessages(chatId) {
  const box = document.getElementById('messagesContainer');
  if (!box) return;
  if (messagesListener) {
    db.ref('chats/' + chatId + '/messages').off('value', messagesListener);
  }
  messagesListener = db.ref('chats/' + chatId + '/messages').limitToLast(60).on('value', snap => {
    box.innerHTML = '';
    const myUid = auth.currentUser.uid;
    snap.forEach(child => {
      const m = child.val();
      const isMe = m.sender === myUid;
      const div = document.createElement('div');
      div.className = 'msg-bubble ' + (isMe ? 'sent' : 'received');
      div.innerText = m.text || '';
      box.appendChild(div);
    });
    box.scrollTop = box.scrollHeight;
  });
}

function loadRecentChats() {
  const list = document.getElementById('chatListContainer');
  if (!list || !auth.currentUser) return;
  db.ref('userChats/' + auth.currentUser.uid).on('value', snap => {
    list.innerHTML = '';
    const items = [];
    snap.forEach(c => items.push(c.val()));
    items.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (items.length === 0) {
      list.innerHTML = `<div style="text-align:center;padding:30px 12px;opacity:0.65;font-size:13px;">
        Search any 10-digit mobile number above to find their profile and start chatting.
      </div>`;
      return;
    }

    items.forEach(chat => {
      const row = document.createElement('div');
      row.className = 'glass-card';
      row.style.cssText = 'padding:12px;display:flex;align-items:center;gap:12px;cursor:pointer;';
      row.innerHTML = `
        <img src="${chat.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(chat.name || 'V') + '&background=0ea5e9&color=fff'}"
             style="width:46px;height:46px;border-radius:50%;object-fit:cover;" />
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;">
            <strong style="font-size:15px;">${chat.name || chat.phone}</strong>
            <small style="opacity:0.6;font-size:11px;">${chat.phone ? '+91 ' + chat.phone : ''}</small>
          </div>
          <div style="font-size:13px;opacity:0.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${chat.lastMessage || ''}
          </div>
        </div>
      `;
      row.onclick = () => openChatWithUser(chat);
      list.appendChild(row);
    });
  });
}

// 4. Settings: Update or Add 10-Digit Mobile Number (for Google/Email users)
async function updateMyMobileNumber() {
  const input = prompt("अपना 10-अंकों का मोबाइल नंबर डालें:");
  if (!input) return;
  const clean10 = normalizePhone10(input);
  if (clean10.length !== 10) return alert("सही 10-अंकों का मोबाइल नंबर डालें।");

  const check = await db.ref('phones/' + clean10).once('value');
  if (check.exists() && check.val() !== auth.currentUser.uid) {
    return alert("यह नंबर किसी दूसरे अकाउंट से जुड़ा हुआ है।");
  }

  const uid = auth.currentUser.uid;
  if (currentUserProfile && currentUserProfile.phone) {
    await db.ref('phones/' + currentUserProfile.phone).remove();
  }
  await db.ref('users/' + uid + '/phone').set(clean10);
  await db.ref('phones/' + clean10).set(uid);
  if (currentUserProfile) currentUserProfile.phone = clean10;

  const badge = document.getElementById('myPhoneBadge');
  if (badge) badge.innerText = '+91 ' + clean10;
  alert("आपका मोबाइल नंबर अपडेट हो गया! अब कोई भी इस नंबर से आपकी प्रोफ़ाइल खोज सकता है।");
}

function shareMyVybeNumber() {
  const ph = currentUserProfile && currentUserProfile.phone;
  if (!ph) return updateMyMobileNumber();
  const msg = `Connect with me on VYBE using my mobile number: +91 ${ph}`;
  if (navigator.share) {
    navigator.share({ title: 'VYBE Chat', text: msg });
  } else {
    navigator.clipboard.writeText(ph);
    alert("Copied: +91 " + ph);
  }
}

// 5. Tab Switcher & Modal Helpers
function switchMainTab(tabName, btnEl) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const target = document.getElementById('tab-' + tabName);
  if (target) target.classList.add('active');
  if (btnEl) btnEl.classList.add('active');
}

function openSettingsModal() {
  document.getElementById('settingsModal').classList.add('open');
}
function openDialerModal() {
  document.getElementById('dialerModal').classList.add('open');
}
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}
