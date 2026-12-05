import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getRemoteConfig, fetchAndActivate, getValue } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-remote-config.js";
import { getMessaging, getToken, onMessage } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-messaging.js";
import { getDatabase, ref, update } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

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

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const db = getDatabase(app);
const remoteConfig = getRemoteConfig(app);

// ऐप का वर्तमान वर्ज़न
export const CURRENT_APP_VERSION = "1.0.0";

// Remote Config सेटिंग्स (हर 10 सेकंड में नए अपडेट चेक करने के लिए)
remoteConfig.settings.minimumFetchIntervalMillis = 10000;
remoteConfig.defaultConfig = {
  latest_version: "1.0.0",
  force_update: false,
  update_message: "VYBE का नया Liquid Glass अपडेट उपलब्ध है!",
  update_link: "https://vybe-2-feb7f.web.app",
  maintenance_mode: false
};

// 1. Remote Config से लाइव अपडेट और कंट्रोल चेक करें
export async function checkRemoteUpdates() {
  try {
    await fetchAndActivate(remoteConfig);
    const latestVer = getValue(remoteConfig, "latest_version").asString();
    const forceUpdate = getValue(remoteConfig, "force_update").asBoolean();
    const updateMsg = getValue(remoteConfig, "update_message").asString();
    const updateLink = getValue(remoteConfig, "update_link").asString();
    const maintenance = getValue(remoteConfig, "maintenance_mode").asBoolean();

    if (maintenance) {
      showLiquidGlassUpdateModal({
        title: "सर्वर अपग्रेड चल रहा है",
        message: "बेहतर अनुभव के लिए सिस्टम में सुधार हो रहा है। कृपया थोड़ी देर बाद ऐप खोलें।",
        force: true
      });
      return;
    }

    if (latestVer !== CURRENT_APP_VERSION) {
      showLiquidGlassUpdateModal({
        title: `नया अपडेट v${latestVer}`,
        message: updateMsg,
        link: updateLink,
        force: forceUpdate
      });
    }
  } catch (err) {
    console.warn("Remote Config fetch note:", err);
  }
}

// 2. FCM Push Notification टोकन जेनरेट करके Firebase में सेव करें
export async function setupFCM(myUserCode) {
  try {
    if (!("Notification" in window)) return;
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return;

    const messaging = getMessaging(app);
    // नोट: Firebase Console -> Project Settings -> Cloud Messaging -> Web Push certificates से अपनी VAPID Key यहाँ डालें
    const token = await getToken(messaging, {
      vapidKey: "YOUR_FIREBASE_WEB_VAPID_KEY"
    });

    if (token && myUserCode) {
      await update(ref(db, `users/${myUserCode}`), { fcmToken: token });
    }

    // ऐप खुला होने पर Liquid Glass नोटिफिकेशन पॉप-अप दिखाएँ
    onMessage(messaging, (payload) => {
      const title = payload.notification?.title || "VYBE";
      const body = payload.notification?.body || "नया संदेश आया है";
      showLiquidGlassToast(title, body);
    });
  } catch (err) {
    console.warn("FCM note:", err);
  }
}

// क्रिस्टल-क्लियर Liquid Glass अपडेट पॉप-अप मोडल
export function showLiquidGlassUpdateModal({ title, message, link, force }) {
  const existing = document.getElementById("vybeUpdateModal");
  if (existing) existing.remove();

  const overlay = document.createElement("div");
  overlay.id = "vybeUpdateModal";
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 99999;
    display: flex; align-items: center; justify-content: center; padding: 20px;
    background: rgba(3, 6, 16, 0.72);
    backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
  `;

  overlay.innerHTML = `
    <div style="
      width: 100%; max-width: 360px; padding: 28px 22px; border-radius: 32px; text-align: center; color: #fff;
      background: linear-gradient(145deg, rgba(255,255,255,0.16), rgba(255,255,255,0.04));
      backdrop-filter: blur(28px) saturate(200%); -webkit-backdrop-filter: blur(28px) saturate(200%);
      border: 1px solid rgba(255,255,255,0.28); border-top: 1.5px solid rgba(255,255,255,0.55);
      box-shadow: 0 24px 60px rgba(0,0,0,0.65), inset 0 1px 2px rgba(255,255,255,0.35);
    ">
      <div style="font-size: 36px; margin-bottom: 10px;">✨</div>
      <h3 style="font-size: 21px; font-weight: 800; margin-bottom: 8px; color: #00f2fe;">${title}</h3>
      <p style="font-size: 14px; color: rgba(255,255,255,0.8); line-height: 1.5; margin-bottom: 22px;">${message}</p>
      ${link ? `<button id="vybeUpdateActionBtn" style="
        width: 100%; padding: 14px; border-radius: 18px; border: 1px solid rgba(255,255,255,0.45);
        background: linear-gradient(135deg, rgba(0,242,254,0.85), rgba(2,132,199,0.85));
        color: #03101f; font-size: 15px; font-weight: 800; cursor: pointer; margin-bottom: 10px;
      ">अभी अपडेट करें</button>` : ""}
      ${!force ? `<button id="vybeUpdateDismissBtn" style="
        width: 100%; padding: 12px; border-radius: 18px; border: 1px solid rgba(255,255,255,0.2);
        background: rgba(255,255,255,0.08); color: #fff; font-size: 14px; font-weight: 600; cursor: pointer;
      ">बाद में</button>` : ""}
    </div>
  `;

  document.body.appendChild(overlay);

  const actionBtn = document.getElementById("vybeUpdateActionBtn");
  if (actionBtn) {
    actionBtn.onclick = () => window.open(link, "_blank");
  }
  const dismissBtn = document.getElementById("vybeUpdateDismissBtn");
  if (dismissBtn) {
    dismissBtn.onclick = () => overlay.remove();
  }
}

// क्रिस्टल-क्लियर Liquid Glass लाइव नोटिफिकेशन टोस्ट
export function showLiquidGlassToast(title, body) {
  const toast = document.createElement("div");
  toast.style.cssText = `
    position: fixed; top: 18px; left: 50%; transform: translateX(-50%);
    z-index: 99998; width: 92%; max-width: 390px; padding: 14px 18px;
    border-radius: 24px; color: #fff;
    background: linear-gradient(145deg, rgba(255,255,255,0.18), rgba(255,255,255,0.05));
    backdrop-filter: blur(26px) saturate(200%); -webkit-backdrop-filter: blur(26px) saturate(200%);
    border: 1px solid rgba(255,255,255,0.28); border-top: 1.5px solid rgba(255,255,255,0.5);
    box-shadow: 0 14px 36px rgba(0,0,0,0.55);
  `;
  toast.innerHTML = `<strong style="color:#00f2fe;display:block;font-size:14px;margin-bottom:2px;">${title}</strong><span style="font-size:13px;color:rgba(255,255,255,0.88);">${body}</span>`;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4500);
}
