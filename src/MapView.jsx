// src/MapView.jsx
import React, { useState, useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { supabase } from "./supabaseClient";
import iconUrl from "leaflet/dist/images/marker-icon.png";
import iconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";
import "./MapView.css"; // Import the CSS file

// Fix Leaflet marker icons for Vite/ES Modules
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl,
  iconUrl,
  shadowUrl,
});

// Custom user location icon (blue)
const userIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCAzMCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cGF0aCBkPSJNMTUgMEMxMC44NTc5IDAgNy41IDMuMzU3ODYgNy41IDcuNUM3LjUgMTMuMTI1IDE1IDI1IDE1IDI1QzE1IDI1IDIyLjUgMTMuMTI1IDIyLjUgNy41QzIyLjUgMy4zNTc4NiAxOS4xNDIxIDAgMTUgMFoiIGZpbGw9IiMzQjgyRjYiLz48Y2lyY2xlIGN4PSIxNSIgY3k9IjcuNSIgcj0iNCIgZmlsbD0id2hpdGUiLz48L3N2Zz4=',
  iconSize: [30, 40],
  iconAnchor: [15, 40],
  popupAnchor: [0, -40],
});

// Custom audio note icon (red)
const audioIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCAzMCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cGF0aCBkPSJNMTUgMEMxMC44NTc5IDAgNy41IDMuMzU3ODYgNy41IDcuNUM3LjUgMTMuMTI1IDE1IDI1IDE1IDI1QzE1IDI1IDIyLjUgMTMuMTI1IDIyLjUgNy41QzIyLjUgMy4zNTc4NiAxOS4xNDIxIDAgMTUgMFoiIGZpbGw9IiNFRjQ0NDQiLz48cGF0aCBkPSJNMTUgNEMxMi41IDE1IDggMTcgMTUgMTFDMTIgOCAxMiA3IDE1IDRaIiBmaWxsPSJ3aGl0ZSIvPjxjaXJjbGUgY3g9IjE1IiBjeT0iNyIgcj0iMiIgZmlsbD0id2hpdGUiLz48L3N2Zz4=',
  iconSize: [30, 40],
  iconAnchor: [15, 40],
  popupAnchor: [0, -40],
});

// Component to recenter the map when position changes
function RecenterMap({ position }) {
  const map = useMap();
  useEffect(() => {
    map.setView(position, 15);
  }, [position, map]);
  return null;
}

// Haversine formula for distance in meters
function getDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(Δφ / 2) ** 2 +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Group markers within a given radius (meters)
function groupMarkersByRadius(markers, radius = 50) {
  const groups = [];
  markers.forEach((m) => {
    let added = false;
    for (const group of groups) {
      const [lat, lng] = group[0];
      if (getDistance(lat, lng, m.latitude, m.longitude) <= radius) {
        group.push([m.latitude, m.longitude, m.audio_url]);
        added = true;
        break;
      }
    }
    if (!added) {
      groups.push([[m.latitude, m.longitude, m.audio_url]]);
    }
  });
  return groups;
}

export default function MapView() {
  // Set to a fake location for testing (e.g., Times Square, NYC)
  const [position, setPosition] = useState([40.7228, -73.9921]);
  const [recording, setRecording] = useState(false);
  const [audioURL, setAudioURL] = useState(null);
  const [markers, setMarkers] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);

  // Track user location (DISABLED FOR TESTING)
  useEffect(() => {
    // Comment out geolocation for testing
    /*
    // First get current position immediately
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setPosition([pos.coords.latitude, pos.coords.longitude]);
          console.log("Initial position:", pos.coords.latitude, pos.coords.longitude);
        },
        (err) => {
          console.error("Error getting location:", err);
          alert("Please enable location services to use this app");
        },
        { 
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );

      // Then watch for position changes
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          setPosition([pos.coords.latitude, pos.coords.longitude]);
          console.log("Position updated:", pos.coords.latitude, pos.coords.longitude);
        },
        (err) => console.error("Watch position error:", err),
        { 
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      );
      
      return () => navigator.geolocation.clearWatch(watchId);
    } else {
      alert("Geolocation is not supported by your browser");
    }
    */
    console.log("Using fake location for testing:", position);
  }, []);

  // Load markers from Supabase
  useEffect(() => {
    const loadMarkers = async () => {
      try {
        const { data, error } = await supabase
          .from("audio_notes")
          .select("latitude, longitude, audio_url");

        if (error) {
          console.error("Error loading markers:", error);
          return;
        }
        if (!data || data.length === 0) {
          console.log("No markers found in database.");
          return;
        }

        const validMarkers = data.filter(
          (row) =>
            row.latitude !== null &&
            row.longitude !== null &&
            row.audio_url
        );

        setMarkers(validMarkers);
      } catch (err) {
        console.error("Unexpected error loading markers:", err);
      }
    };
    loadMarkers();
  }, []);

  // Timer for recording duration
  useEffect(() => {
    if (recording) {
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      setRecordingTime(0);
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [recording]);

  // Upload audio to Supabase Storage
  const uploadAudio = async (blob) => {
    setUploading(true);
    const fileName = `audio-${Date.now()}.mp3`;
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from("audio-notes")
      .upload(fileName, blob, { contentType: "audio/mpeg" });

    if (uploadError) {
      console.error("Supabase Storage upload error:", uploadError);
      setUploading(false);
      return null;
    }

    const { data: publicUrlData, error: urlError } = supabase.storage
      .from("audio-notes")
      .getPublicUrl(fileName);

    if (urlError) {
      console.error("Error getting public URL:", urlError);
      setUploading(false);
      return null;
    }

    setUploading(false);
    return publicUrlData.publicUrl;
  };

  // Save metadata in DB and update markers
  const saveAudioMetadata = async (url, lat, lng) => {
    const { data, error } = await supabase.from("audio_notes").insert([
      {
        audio_url: url,
        latitude: lat,
        longitude: lng,
        created_at: new Date().toISOString(),
      },
    ]);

    if (error) {
      console.error("Supabase DB insert error:", error);
    } else {
      console.log("Audio metadata saved:", data);
      setMarkers((prev) => [...prev, { audio_url: url, latitude: lat, longitude: lng }]);
    }
  };

  // Start recording
  const startRecording = async () => {
    try {
      setRecording(true);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (e) => audioChunksRef.current.push(e.data);

      mediaRecorderRef.current.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/mpeg" });
        const url = await uploadAudio(blob);
        if (url) {
          setAudioURL(url);
          saveAudioMetadata(url, position[0], position[1]);
        }
      };

      mediaRecorderRef.current.start();
    } catch (error) {
      console.error("Error starting recording:", error);
      setRecording(false);
    }
  };

  // Stop recording
  const stopRecording = () => {
    setRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  };

  // Format recording time
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // Group markers for display
  const groupedMarkers = groupMarkersByRadius(markers, 50);

  // Count markers within 100m radius of current position
  const nearbyCount = markers.filter((marker) => 
    getDistance(position[0], position[1], marker.latitude, marker.longitude) <= 100
  ).length;

  return (
    <div className="map-container">
      <MapContainer 
        center={position} 
        zoom={15} 
        style={{ height: "100vh", width: "100vw" }}
        zoomControl={true}
        touchZoom={true}
        dragging={true}
      >
        <TileLayer 
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        {/* Render grouped markers */}
        {groupedMarkers.map((group, idx) => {
          const [lat, lng] = group[0];
          const distance = getDistance(position[0], position[1], lat, lng);
          const isNearby = distance <= 50; // User must be within 50m to play
          
          return (
            <Marker key={idx} position={[lat, lng]} icon={audioIcon}>
              <Popup className="custom-popup">
                <div className="popup-content">
                  <h3 className="popup-title">
                    🎵 Audio Notes
                    <span className="popup-badge">{group.length}</span>
                  </h3>
                  {!isNearby && (
                    <div className="locked-message">
                      <span className="lock-icon">🔒</span>
                      <div className="lock-text">
                        <p className="lock-title">Location Locked</p>
                        <p className="lock-distance">Come within {Math.round(distance)}m to play</p>
                      </div>
                    </div>
                  )}
                  {isNearby && (
                    <div className="audio-list">
                      {group.map((item, i) => (
                        <div key={i} className="audio-item">
                          <audio controls src={item[2]} className="custom-audio"></audio>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Current user marker */}
        <Marker position={position} icon={userIcon}>
          <Popup className="custom-popup">
            <div className="popup-content">
              <h3 className="popup-title">📍 You are here</h3>
              <p className="popup-subtitle">Your current location</p>
            </div>
          </Popup>
        </Marker>

        <RecenterMap position={position} />
      </MapContainer>

      {/* Floating Recording Control Panel */}
      <div className="recording-panel">
        <div className="panel-content">
          {!recording && !uploading && (
            <>
              <button onClick={startRecording} className="record-btn start">
                <span className="btn-icon">🎙️</span>
                <span className="btn-text">Start Recording</span>
              </button>
              {audioURL && (
                <div className="success-message">
                  <span className="success-icon">✓</span>
                  <span>Audio saved successfully!</span>
                </div>
              )}
            </>
          )}

          {recording && (
            <div className="recording-active">
              <div className="recording-indicator">
                <span className="pulse-dot"></span>
                <span className="recording-text">Recording</span>
              </div>
              <div className="recording-timer">{formatTime(recordingTime)}</div>
              <button onClick={stopRecording} className="record-btn stop">
                <span className="btn-icon">⏹️</span>
                <span className="btn-text">Stop Recording</span>
              </button>
            </div>
          )}

          {uploading && (
            <div className="uploading-state">
              <div className="spinner"></div>
              <span>Uploading audio...</span>
            </div>
          )}
        </div>
      </div>

      {/* Info Badge - Shows nearby notes within 100m */}
      <div className="info-badge">
        <span className="badge-icon">🎵</span>
        <span className="badge-text">{nearbyCount} nearby</span>
        <span className="badge-radius">100m</span>
      </div>
    </div>
  );
}