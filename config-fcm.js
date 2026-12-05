// =========================================================
// VYBE - Push Notifications, Live Polls & Scheduled Messages
// =========================================================

// 1. Native Capacitor Push Notifications Setup
firebase.auth().onAuthStateChanged(user => {
  if (!user) return;

  if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.PushNotifications) {
    const { PushNotifications } = window.Capacitor.Plugins;

    PushNotifications.requestPermissions().then(res => {
      if (res.receive === 'granted') {
        PushNotifications.register();
      }
    });

    PushNotifications.addListener('registration', token => {
      firebase.database().ref(`users/${user.uid}/fcmToken`).set(token.value);
    });

    PushNotifications.addListener('pushNotificationReceived', notification => {
      console.log('Push received:', notification);
    });
  }

  // हर 15 सेकंड में शेड्यूल किए गए मैसेज चेक करेगा
  setInterval(() => processScheduledMessages(user.uid), 15000);
});

// 2. Scheduled Messages (तय समय पर अपने आप मैसेज भेजना)
async function scheduleNewMessage() {
  if (!activeChatId || !me) return alert("पहले किसी की चैट खोलें।");
  const text = prompt("शेड्यूल करने के लिए मैसेज लिखें:");
  if (!text) return;
  const mins = parseInt(prompt("कितने मिनट बाद भेजना है? (जैसे 5 या 60):"), 10);
  if (!mins || mins <= 0) return alert("सही मिनट डालें।");

  const sendAt = Date.now() + mins * 60000;
  await firebase.database().ref(`scheduledMessages/${me.uid}`).push({
    chatId: activeChatId,
    peerUid: activePeer.uid,
    peerName: activePeer.name,
    peerPhoto: activePeer.photoURL || '',
    peerCode: activePeer.vybeCode || '',
    text,
    sendAt
  });
  alert(`मैसेज ${mins} मिनट बाद अपने आप भेज दिया जाएगा।`);
}

async function processScheduledMessages(uid) {
  const snap = await firebase.database().ref(`scheduledMessages/${uid}`).once('value');
  if (!snap.exists()) return;
  const now = Date.now();
  snap.forEach(item => {
    const msg = item.val();
    if (msg.sendAt <= now) {
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      firebase.database().ref('messages/' + msg.chatId).push({
        sender: uid,
        type: 'text',
        text: msg.text,
        timeStr,
        timestamp: now,
        read: false
      });
      firebase.database().ref(`userChats/${uid}/${msg.peerUid}`).update({
        name: msg.peerName,
        lastMsg: msg.text,
        time: timeStr
      });
      firebase.database().ref(`scheduledMessages/${uid}/${item.key}`).remove();
    }
  });
}

// 3. Live Polls & Voting in Chat
async function createChatPoll() {
  if (!activeChatId || !me) return alert("पहले किसी की चैट खोलें।");
  const question = prompt("पोल का सवाल लिखें:");
  if (!question) return;
  const opt1 = prompt("विकल्प 1 (Option 1):");
  const opt2 = prompt("विकल्प 2 (Option 2):");
  if (!opt1 || !opt2) return;

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  await firebase.database().ref('messages/' + activeChatId).push({
    sender: me.uid,
    type: 'poll',
    text: `📊 POLL: ${question}\n1️⃣ ${opt1}\n2️⃣ ${opt2}\n(Reply 1 or 2 to vote)`,
    timeStr,
    timestamp: Date.now(),
    read: false
  });
}
