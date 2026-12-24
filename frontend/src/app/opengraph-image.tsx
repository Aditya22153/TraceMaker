import { ImageResponse } from "next/og";

export const alt = "TraceMark. Trace a leaked PDF back to its buyer";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: "#000000", color: "#ffffff" }}>
        <div style={{ display: "flex", fontSize: 36, color: "#d4ff4f" }}>TraceMark</div>
        <div style={{ display: "flex", fontSize: 72, marginTop: 32 }}>Trace a leaked PDF</div>
        <div style={{ display: "flex", fontSize: 72 }}>back to its buyer</div>
      </div>
    ),
    size,
  );
}
