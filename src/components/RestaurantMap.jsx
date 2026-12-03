
import { useState } from "react";
import { MapPin, ExternalLink, Info } from "lucide-react";

function RestaurantMap({
  latitude = "",
  longitude = "",
  onLocationChange,
}) {
  const [mapReady] = useState(false);

  const hasCoordinates =
    latitude !== "" &&
    longitude !== "" &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude));

  const mapsUrl = hasCoordinates
    ? `https://www.google.com/maps?q=${latitude},${longitude}`
    : "https://www.google.com/maps";

  return (
    <div
      style={{
        width: "100%",
        border: "1px solid #e2e8f0",
        borderRadius: "12px",
        overflow: "hidden",
        background: "#f8fafc",
      }}
    >
      {/* MAP AREA */}

      <div
        style={{
          minHeight: "300px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: "12px",
          padding: "24px",
          textAlign: "center",
          background:
            "linear-gradient(135deg, #eaf2ff 0%, #f8fafc 100%)",
        }}
      >
        <div
          style={{
            width: "58px",
            height: "58px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#ffffff",
            borderRadius: "50%",
            color: "#2563eb",
            boxShadow: "0 4px 15px rgba(0,0,0,0.08)",
          }}
        >
          <MapPin size={30} />
        </div>

        <h3 style={{ margin: 0, color: "#1e293b" }}>
          {mapReady ? "Google Maps Ready" : "Google Maps Integration"}
        </h3>

        <p
          style={{
            maxWidth: "380px",
            margin: 0,
            color: "#64748b",
            lineHeight: 1.6,
          }}
        >
          {hasCoordinates
            ? `Restaurant coordinates: ${latitude}, ${longitude}`
            : "Your restaurant's map location will appear here once Google Maps is connected."}
        </p>

        <span
          style={{
            padding: "6px 12px",
            borderRadius: "20px",
            background: "#fff7ed",
            color: "#c2410c",
            fontSize: "12px",
            fontWeight: 600,
          }}
        >
          API KEY NOT CONFIGURED
        </span>
      </div>

      {/* MAP INFORMATION */}

      <div
        style={{
          padding: "16px",
          background: "#ffffff",
          borderTop: "1px solid #e2e8f0",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
            marginBottom: "14px",
          }}
        >
          <Info size={18} color="#64748b" />

          <p
            style={{
              margin: 0,
              color: "#64748b",
              fontSize: "13px",
              lineHeight: 1.5,
            }}
          >
            The interactive map and draggable location pin will be
            enabled after Google Maps API configuration.
          </p>
        </div>

        {hasCoordinates && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <div>
              <strong style={{ fontSize: "13px" }}>
                Saved Restaurant Location
              </strong>

              <p
                style={{
                  margin: "4px 0 0",
                  fontSize: "12px",
                  color: "#64748b",
                }}
              >
                {latitude}, {longitude}
              </p>
            </div>

            <a
              href={mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                color: "#2563eb",
                fontSize: "13px",
                fontWeight: 600,
                textDecoration: "none",
              }}
            >
              Open Google Maps
              <ExternalLink size={14} />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export default RestaurantMap;
