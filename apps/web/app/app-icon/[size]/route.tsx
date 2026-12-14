import { ImageResponse } from "next/og";
export const dynamic = "force-static";
export function generateStaticParams() {
  return ["192", "512"].map((size) => ({ size }));
}
export async function GET(
  _: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size } = await params;
  if (size !== "192" && size !== "512")
    return new Response(null, { status: 404 });
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#07090f",
        width: "100%",
        height: "100%",
      }}
    >
      <svg width={+size} height={+size} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="25" fill="#a46bff" />
        <ellipse
          cx="50"
          cy="50"
          rx="39"
          ry="12"
          fill="none"
          stroke="#5ee7ff"
          strokeWidth="5"
          transform="rotate(-30 50 50)"
        />
      </svg>
    </div>,
    { width: +size, height: +size },
  );
}
