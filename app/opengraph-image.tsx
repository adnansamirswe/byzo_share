import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_CONFIG } from "@/lib/site-config";

export const alt = `${SITE_CONFIG.name} — Instant Browser-to-Browser P2P File Sharing`;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logoBuffer = await readFile(join(process.cwd(), "public/logo.png"));
  const logoDataUri = `data:image/png;base64,${logoBuffer.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#090c0c",
          backgroundImage:
            "radial-gradient(circle at 80% 45%, rgba(1,207,190,0.20), transparent 52%)",
          color: "#f3f7f7",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <img
            src={logoDataUri}
            alt={SITE_CONFIG.name}
            width={220}
            height={58}
            style={{ objectFit: "contain" }}
          />
          <span style={{ fontSize: "20px", color: "#93a4a6" }}>
            {SITE_CONFIG.domain}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              maxWidth: "700px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                color: "#01cfbe",
                fontSize: "18px",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                marginBottom: "16px",
              }}
            >
              No Signup · Direct WebRTC · Zero Server Storage
            </div>
            <div
              style={{
                fontSize: "58px",
                fontWeight: 700,
                lineHeight: 1.08,
                letterSpacing: "-0.02em",
              }}
            >
              Instant peer-to-peer file sharing in any browser.
            </div>
          </div>

          <div
            style={{
              width: "260px",
              height: "260px",
              borderRadius: "9999px",
              border: "2px dashed rgba(255,255,255,0.16)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: "170px",
                height: "170px",
                borderRadius: "9999px",
                border: "2px solid rgba(1,207,190,0.4)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <div
                style={{
                  width: "68px",
                  height: "68px",
                  borderRadius: "9999px",
                  backgroundColor: "#01cfbe",
                  color: "#041b19",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontWeight: 700,
                  fontSize: "20px",
                }}
              >
                P2P
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.1)",
            paddingTop: "20px",
            fontSize: "18px",
            color: "#93a4a6",
          }}
        >
          <span>Open-source project by byzo.cc · Developed by samir.byzo.cc</span>
          <span style={{ color: "#01cfbe" }}>64KB Stream · QR &amp; 6-Digit Rooms</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
