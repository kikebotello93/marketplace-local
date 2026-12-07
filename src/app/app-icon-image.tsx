import { ImageResponse } from "next/og";

export function appIconImage(size: { width: number; height: number }) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#064e3b",
          borderRadius: size.width * 0.21,
          color: "#ffffff",
          fontSize: size.width * 0.38,
          fontWeight: 700,
        }}
      >
        ML
      </div>
    ),
    size,
  );
}
