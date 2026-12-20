import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { ServiceWorker } from "@/components/common/service-worker";

export const metadata: Metadata = {
  title: { default: "อิ่ม IM — สั่งอาหาร ขายอาหาร ส่งอาหาร", template: "%s | อิ่ม IM" },
  description: "แพลตฟอร์มส่งอาหารที่แฟร์กับทุกฝ่าย คนสั่งอิ่ม คนขายอิ่ม คนวิ่งส่งอิ่ม",
  manifest: "/manifest.json",
  appleWebApp: { capable: true, title: "IM", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = { themeColor: "#FF5A00", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>
        <ToastProvider>{children}</ToastProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
