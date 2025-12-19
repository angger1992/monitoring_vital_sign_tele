// Room default permanen "0012"
let roomHash = "telemedicine-room";

// TODO: Replace with your own channel ID
const drone = new ScaleDrone('E4bOCChcrQenhiee');
// Room name needs to be prefixed with 'observable-'
const roomName = 'observable-' + roomHash;
const configuration = {
  iceServers: [{
    urls: 'stun:stun.l.google.com:19302'
  }]
};
let room;
let pc;


function onSuccess() {};
function onError(error) {
  console.error(error);
};

drone.on('open', error => {
  if (error) {
    return console.error(error);
  }
  room = drone.subscribe(roomName);
  room.on('open', error => {
    if (error) {
      onError(error);
    }
  });
  room.on('members', members => {
    console.log('MEMBERS', members);
    const isOfferer = members.length === 2;
    startWebRTC(isOfferer);
  });
});

// Send signaling data via Scaledrone
function sendMessage(message) {
  drone.publish({
    room: roomName,
    message
  });
}

function startWebRTC(isOfferer) {
  pc = new RTCPeerConnection(configuration);

  pc.onicecandidate = event => {
    if (event.candidate) {
      sendMessage({'candidate': event.candidate});
    }
  };

  if (isOfferer) {
    pc.onnegotiationneeded = () => {
      pc.createOffer().then(localDescCreated).catch(onError);
    }
  }

  pc.onaddstream = event => {
    remoteVideo.srcObject = event.stream;
  };

  navigator.mediaDevices.getUserMedia({
    audio: true,
    video: true,
  }).then(stream => {
    localVideo.srcObject = stream;
    pc.addStream(stream);
  }, onError);

  room.on('data', (message, client) => {
      // Abaikan pesan sendiri
  if (client.id === drone.clientId) return;

  /* ===== TERIMA DATA PASIEN ===== */
  if (message.type === "PATIENT_DATA") {
    console.log("TERIMA DATA PASIEN:", message.payload);

    // fungsi ini ADA di HTML
    updatePatientUI(message.payload);
    return;
  }

  /* ===== SIGNALING WEBRTC (SUDAH ADA) ===== */
  if (message.sdp) {
    pc.setRemoteDescription(
      new RTCSessionDescription(message.sdp),
      () => {
        if (pc.remoteDescription.type === 'offer') {
          pc.createAnswer().then(localDescCreated).catch(onError);
        }
      },
      onError
    );
  } 
  else if (message.candidate) {
    pc.addIceCandidate(
      new RTCIceCandidate(message.candidate),
      onSuccess,
      onError
    );
  }
});
}

function localDescCreated(desc) {
  pc.setLocalDescription(
    desc,
    () => sendMessage({'sdp': pc.localDescription}),
    onError
  );
}
/* ===== KIRIM DATA PASIEN ===== */
function sendPatientData(patientData) {
  sendMessage({
    type: "PATIENT_DATA",
    payload: patientData
  });
}
