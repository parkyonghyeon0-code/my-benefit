import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "내 조건 맞춤 정부 지원금 찾기 - 보조금24 실시간 조회",
  description:
    "거주 지역, 나이, 대상 조건에 맞는 정부 지원금과 보조금24 혜택을 간편하게 검색하세요.",
  openGraph: {
    title: "내 조건 맞춤 정부 지원금 찾기 - 보조금24 실시간 조회",
    description:
      "내 조건에 맞는 정부 지원금과 보조금24 혜택을 한눈에 찾아보세요.",
    locale: "ko_KR",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const adsenseId = process.env.NEXT_PUBLIC_ADSENSE_ID;

  return (
    <html
      lang="ko"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        {adsenseId && (
          <Script
            id="google-adsense"
            src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseId}`}
            strategy="beforeInteractive"
            crossOrigin="anonymous"
          />
        )}
      </body>
    </html>
  );
}
