import { ref, set, onValue, remove, push } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const rtcServers = {
  iceServers: [
    { urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] }
  ]
};

let peerConnection = null;
let localStream = null;
let currentCallNode = null;

// 1. आउटगोइंग कॉल शुरू करें (Audio या Video)
export async function startWebRTCCall(db, myCode, myName, targetCode, targetName, isVideo, callbacks) {
  try {
    currentCallNode = targetCode;
    peerConnection = new RTCPeerConnection(rtcServers);

    localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: isVideo ? { facingMode: "user" } : false
    });

    if (callbacks.onLocalStream) callbacks.onLocalStream(localStream);

    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
    });

    peerConnection.ontrack = (event) => {
      if (callbacks.onRemoteStream) callbacks.onRemoteStream(event.streams[0]);
    };

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        push(ref(db, `calls/${targetCode}/callerCandidates`), event.candidate.toJSON());
      }
    };

    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    await set(ref(db, `calls/${targetCode}`), {
      callerCode: myCode,
      callerName: myName,
      targetCode: targetCode,
      targetName: targetName,
      type: isVideo ? "video" : "audio",
      offer: { type: offer.type, sdp: offer.sdp },
      status: "ringing",
      createdAt: Date.now()
    });

    onValue(ref(db, `calls/${targetCode}`), async (snap) => {
      const data = snap.val();
      if (!data) {
        cleanupCall(callbacks.onCallEnded);
        return;
      }
      if (data.answer && peerConnection && !peerConnection.currentRemoteDescription) {
        await peerConnection.setRemoteDescription(new RTCSessionDescription(data.answer));
        if (callbacks.onConnected) callbacks.onConnected();
      }
    });

    onValue(ref(db, `calls/${targetCode}/calleeCandidates`), (snap) => {
      snap.forEach((child) => {
        if (peerConnection) {
          peerConnection.addIceCandidate(new RTCIceCandidate(child.val())).catch(() => {});
        }
      });
    });
  } catch (err) {
    alert("माइक या कैमरा की अनुमति दें: " + err.message);
    cleanupCall(callbacks.onCallEnded);
  }
}

// 2. इनकमिंग कॉल के लिए रीयल-टाइम लिसनर
export function listenIncomingCalls(db, myCode, onIncoming) {
  onValue(ref(db, `calls/${myCode}`), (snap) => {
    const data = snap.val();
    if (data && data.status === "ringing" && data.offer) {
      onIncoming(data);
    }
  });
}

// 3. इनकमिंग कॉल रिसीव करें (Answer)
export async function acceptWebRTCCall(db, myCode, callData, callbacks) {
  try {
    currentCallNode = myCode;
    const isVideo = callData.type === "video";
    peerConnection = new RTCPeerConnection(rtcServers);

    localStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: isVideo ? { facingMode: "user" } : false
    });

    if (callbacks.onLocalStream) callbacks.onLocalStream(localStream);

    localStream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, localStream);
    });

    peerConnection.ontrack = (event) => {
      if (callbacks.onRemoteStream) callbacks.onRemoteStream(event.streams[0]);
    };

    peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        push(ref(db, `calls/${myCode}/calleeCandidates`), event.candidate.toJSON());
      }
    };

    await peerConnection.setRemoteDescription(new RTCSessionDescription(callData.offer));
    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);

    await set(ref(db, `calls/${myCode}/answer`), { type: answer.type, sdp: answer.sdp });
    await set(ref(db, `calls/${myCode}/status`), "connected");

    if (callbacks.onConnected) callbacks.onConnected();

    onValue(ref(db, `calls/${myCode}/callerCandidates`), (snap) => {
      snap.forEach((child) => {
        if (peerConnection) {
          peerConnection.addIceCandidate(new RTCIceCandidate(child.val())).catch(() => {});
        }
      });
    });

    onValue(ref(db, `calls/${myCode}`), (snap) => {
      if (!snap.exists()) {
        cleanupCall(callbacks.onCallEnded);
      }
    });
  } catch (err) {
    alert("कॉल कनेक्ट करने में समस्या: " + err.message);
    cleanupCall(callbacks.onCallEnded);
  }
}

// 4. माइक म्यूट / अनम्यूट करें
export function toggleMicMute() {
  if (!localStream) return false;
  const audioTrack = localStream.getAudioTracks()[0];
  if (audioTrack) {
    audioTrack.enabled = !audioTrack.enabled;
    return !audioTrack.enabled; // true = muted
  }
  return false;
}

// 5. कैमरा ऑन / ऑफ करें
export function toggleVideoCamera() {
  if (!localStream) return false;
  const videoTrack = localStream.getVideoTracks()[0];
  if (videoTrack) {
    videoTrack.enabled = !videoTrack.enabled;
    return !videoTrack.enabled; // true = camera off
  }
  return false;
}

// 6. कॉल काटें
export async function hangupWebRTCCall(db, targetOrMyCode, onEndedCallback) {
  const nodeToRemove = targetOrMyCode || currentCallNode;
  if (nodeToRemove) {
    await remove(ref(db, `calls/${nodeToRemove}`)).catch(() => {});
  }
  cleanupCall(onEndedCallback);
}

function cleanupCall(onEndedCallback) {
  if (localStream) {
    localStream.getTracks().forEach((t) => t.stop());
    localStream = null;
  }
  if (peerConnection) {
    peerConnection.close();
    peerConnection = null;
  }
  currentCallNode = null;
  if (onEndedCallback) onEndedCallback();
}
