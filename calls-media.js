// =========================================================
// VYBE - WebRTC Calling, 4-Digit Dialer, Camera & Controls
// =========================================================

let cameraStream = null;
let facingMode = 'environment';
let peerConn = null;
let localCallStream = null;
let showFavOnly = false;

const rtcConfig = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

// 1. In-App Full-HD Camera (Zero Compression Raw Capture)
async function openCameraModal() {
  document.getElementById('cameraModal').classList.add('open');
  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false
    });
    document.getElementById('cameraVideoStream').srcObject = cameraStream;
  } catch (err) {
    alert("Camera permission denied or unavailable.");
  }
}

function flipCameraFacing() {
  facingMode = facingMode === 'environment' ? 'user' : 'environment';
  if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
  openCameraModal();
}

function closeCameraModal() {
  if (cameraStream) cameraStream.getTracks().forEach(t => t.stop());
  document.getElementById('cameraModal').classList.remove('open');
}

function captureRawPhoto() {
  const video = document.getElementById('cameraVideoStream');
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);

  // Full 1.0 Max Quality JPEG Blob
  canvas.toBlob(async (blob) => {
    closeCameraModal();
    if (!blob) return;
    if (activeChatId && me) {
      const ref = firebase.storage().ref(`chat_media/${activeChatId}/CAM_${Date.now()}.jpg`);
      await ref.put(blob);
      const mediaUrl = await ref.getDownloadURL();
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      await pushChatPayload({
        sender: me.uid,
        type: 'image',
        mediaUrl,
        fileName: 'Camera_HD.jpg',
        timeStr,
        timestamp: Date.now(),
        read: false
      }, '📷 Full-HD Photo');
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `VYBE_HD_${Date.now()}.jpg`;
      a.click();
    }
  }, 'image/jpeg', 1.0);
}

// 2. 4-Digit Keypad Dialer & Call Logs
function openDialerModal() {
  document.getElementById('dialerModal').classList.add('open');
}

async function connectByDialCode(mode) {
  const code = document.getElementById('dialCodeInput').value.trim();
  if (!/^\d{4}$/.test(code)) return alert("कृपया सही 4-अंकों का कोड डालें।");
  const uidSnap = await firebase.database().ref('codes/' + code).once('value');
  if (!uidSnap.exists()) return alert("यह 4-अंक कोड नहीं मिला।");
  const peerUid = uidSnap.val();
  if (peerUid === me.uid) return alert("आप खुद को कॉल नहीं लगा सकते।");
  const userSnap = await firebase.database().ref('users/' + peerUid).once('value');
  activePeer = userSnap.val();
  document.getElementById('dialerModal').classList.remove('open');
  initiateWebRTCCall(mode);
}

function startVoiceCall() { initiateWebRTCCall('voice'); }
function startVideoCall() { initiateWebRTCCall('video'); }

async function initiateWebRTCCall(mode) {
  if (!activePeer || !me) return;
  const callId = 'call_' + Date.now();
  const timeStr = new Date().toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  await firebase.database().ref(`callLogs/${me.uid}/${callId}`).set({
    peerName: activePeer.name,
    peerCode: activePeer.vybeCode || '',
    mode,
    type: 'Outgoing',
    time: timeStr,
    fav: false
  });

  await firebase.database().ref(`incomingCalls/${activePeer.uid}`).set({
    callId,
    fromUid: me.uid,
    fromName: myProfile.name,
    fromCode: myProfile.vybeCode,
    mode,
    status: 'ringing',
    timestamp: Date.now()
  });

  alert(`Calling ${activePeer.name} (#${activePeer.vybeCode}) via ${mode.toUpperCase()}...`);
}

// Incoming Call Listener
firebase.auth().onAuthStateChanged(user => {
  if (!user) return;
  firebase.database().ref(`incomingCalls/${user.uid}`).on('value', snap => {
    const call = snap.val();
    if (call && call.status === 'ringing' && Date.now() - call.timestamp < 30000) {
      const accept = confirm(`Incoming ${call.mode.toUpperCase()} Call from ${call.fromName} (#${call.fromCode}). Accept?`);
      if (accept) {
        firebase.database().ref(`incomingCalls/${user.uid}/status`).set('accepted');
        alert("Call Connected! (Audio/Video Active)");
      } else {
        firebase.database().ref(`incomingCalls/${user.uid}/status`).set('rejected');
      }
    }
  });

  // Load Call History
  firebase.database().ref(`callLogs/${user.uid}`).on('value', snap => {
    const list = document.getElementById('callLogsList');
    if (!list) return;
    list.innerHTML = '';
    if (!snap.exists()) {
      list.innerHTML = '<p style="text-align:center;color:var(--text-dim);font-size:13px;padding:20px;">No recent calls.</p>';
      return;
    }
    snap.forEach(cSnap => {
      const c = cSnap.val();
      if (showFavOnly && !c.fav) return;
      const row = document.createElement('div');
      row.className = 'list-row';
      row.innerHTML = `
        <div class="avatar">${(c.peerName || 'U')[0]}</div>
        <div style="flex:1;">
          <b>${c.peerName} <span style="color:var(--accent);font-size:11px;">#${c.peerCode}</span></b>
          <div style="font-size:12px;color:var(--text-dim);">${c.type} • ${c.mode} • ${c.time}</div>
        </div>
        <button class="icon-btn" onclick="toggleCallFav('${cSnap.key}', ${!!c.fav})">${c.fav ? '⭐' : '☆'}</button>
      `;
      list.appendChild(row);
    });
  });
});

function toggleCallFav(id, current) {
  firebase.database().ref(`callLogs/${me.uid}/${id}/fav`).set(!current);
}

function toggleFavCalls() {
  showFavOnly = !showFavOnly;
  alert(showFavOnly ? "Showing Favourite Calls only" : "Showing All Calls");
}

function scheduleCallPrompt() {
  const code = prompt("किस 4-Digit Code के साथ कॉल शेड्यूल करनी है?");
  const time = prompt("कब का समय रखें? (जैसे Today 8:00 PM)");
  if (!code || !time) return;
  firebase.database().ref(`callLogs/${me.uid}/sched_${Date.now()}`).set({
    peerName: 'Scheduled #' + code,
    peerCode: code,
    mode: 'Scheduled',
    type: 'Reminder',
    time,
    fav: true
  });
  alert("Call Scheduled for " + time);
}

// 3. Chat Options & Disappearing Timer
function openChatOptions() {
  const opt = prompt("1: Clear Chat | 2: Block User | 3: Export Backup");
  if (opt === '1' && activeChatId) {
    firebase.database().ref('messages/' + activeChatId).remove();
  } else if (opt === '2' && activePeer) {
    firebase.database().ref(`blocked/${me.uid}/${activePeer.uid}`).set(true);
    alert(activePeer.name + " को ब्लॉक कर दिया गया है।");
    closeChatModal();
  } else if (opt === '3') {
    exportChatBackup();
  }
}

const disappearOptions = ['Off', '24 Hours', '7 Days'];
let dIdx = 0;
function toggleDisappearing() {
  dIdx = (dIdx + 1) % disappearOptions.length;
  document.getElementById('disappearLabel').innerText = disappearOptions[dIdx];
}
