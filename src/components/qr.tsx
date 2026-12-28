import QRCode from "qrcode";

export async function QrSvg({ value, size = 132 }: { value: string; size?: number }) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    margin: 1,
    width: size,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
  return (
    <div
      className="inline-block rounded-xl border border-slate-200 bg-white p-2"
      style={{ width: size + 16, height: size + 16 }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
