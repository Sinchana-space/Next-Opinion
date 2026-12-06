import React, { useEffect, useRef, useState } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";
import { useNavigate } from "react-router-dom";
import API, { errorMessage, getUser } from "../api";

export default function VideoCall({ channelName }) {
  const navigate = useNavigate();
  const user = getUser();

  const clientRef = useRef(null);
  const tracksRef = useRef([]);
  const appointmentIdRef = useRef(sessionStorage.getItem("activeAppointmentId"));
  const localRef = useRef(null);
  const remoteRef = useRef(null);

  const [status, setStatus] = useState("Connecting…");
  const [remoteJoined, setRemoteJoined] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
    clientRef.current = client;

    // Register handlers before joining so no remote event is missed.
    client.on("user-published", async (remoteUser, mediaType) => {
      await client.subscribe(remoteUser, mediaType);
      if (mediaType === "video" && remoteRef.current) {
        remoteUser.videoTrack.play(remoteRef.current);
        setRemoteJoined(true);
      }
      if (mediaType === "audio") remoteUser.audioTrack.play();
    });
    client.on("user-unpublished", (_u, mediaType) => {
      if (mediaType === "video") setRemoteJoined(false);
    });
    client.on("user-left", () => {
      setRemoteJoined(false);
      setStatus("The other participant left the call.");
    });

    const start = async () => {
      try {
        const res = await API.post("/generate_token", { channel_name: channelName });
        const { token, uid, appId, appointmentId } = res.data;
        appointmentIdRef.current = appointmentId;
        if (cancelled) return;
        await client.join(appId, channelName, token, uid);
        const tracks = await AgoraRTC.createMicrophoneAndCameraTracks();
        if (cancelled) {
          tracks.forEach((t) => t.close());
          return;
        }
        tracksRef.current = tracks;
        tracks[1].play(localRef.current);
        await client.publish(tracks);
        setStatus("Waiting for the other participant to join…");
      } catch (err) {
        console.error("Call error:", err);
        const msg = err?.response ? errorMessage(err) : err?.message || "";
        setStatus(
          msg.includes("Permission") || err?.name === "NotAllowedError"
            ? "Camera or microphone permission was denied. Allow access in your browser and reload."
            : `Could not join the call. ${msg}`
        );
      }
    };
    start();

    return () => {
      cancelled = true;
      tracksRef.current.forEach((t) => {
        t.stop();
        t.close();
      });
      tracksRef.current = [];
      client.removeAllListeners();
      client.leave().catch(() => {});
    };
  }, [channelName]);

  const leaveCall = () => {
    // Cleanup runs on unmount; just navigate.
    if (user?.role === "doctor" && appointmentIdRef.current) {
      navigate(`/final-report/${appointmentIdRef.current}`);
    } else {
      navigate("/thank-you");
    }
  };

  const toggleMic = async () => {
    const t = tracksRef.current[0];
    if (t) {
      await t.setEnabled(!micOn);
      setMicOn(!micOn);
    }
  };
  const toggleCam = async () => {
    const t = tracksRef.current[1];
    if (t) {
      await t.setEnabled(!camOn);
      setCamOn(!camOn);
    }
  };

  return (
    <div className="relative h-screen w-screen bg-gray-900 flex items-center justify-center overflow-hidden">
      <div className="relative w-[90%] h-[80%] bg-black rounded-2xl shadow-2xl shadow-purple-500/20 overflow-hidden">
        <div ref={remoteRef} className="absolute inset-0" />
        {!remoteJoined && (
          <p className="absolute inset-0 flex items-center justify-center text-xl font-medium text-gray-400 p-6 text-center">{status}</p>
        )}
      </div>

      <div ref={localRef} className="absolute bottom-28 right-10 w-48 h-36 bg-black rounded-xl shadow-2xl overflow-hidden border-2 border-purple-500/50" />

      <div className="absolute bottom-6 flex space-x-6 bg-gray-800/70 backdrop-blur-md px-8 py-4 rounded-full shadow-2xl border border-gray-700">
        <button onClick={toggleMic} title={micOn ? "Mute" : "Unmute"} className={`p-4 rounded-full text-white ${micOn ? "bg-blue-600" : "bg-red-600"}`}>
          {micOn ? "🎤" : "🔇"}
        </button>
        <button onClick={toggleCam} title={camOn ? "Camera off" : "Camera on"} className={`p-4 rounded-full text-white ${camOn ? "bg-blue-600" : "bg-red-600"}`}>
          {camOn ? "📷" : "🚫"}
        </button>
        <button onClick={leaveCall} className="p-4 rounded-full bg-red-600 text-white font-semibold hover:bg-red-700">
          End call
        </button>
      </div>
    </div>
  );
}
