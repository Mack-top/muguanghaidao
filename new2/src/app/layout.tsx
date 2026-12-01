import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "暮光海岛 (v2548-PROD) · 正式环境运营平台 & 权威协议网关",
  description:
    "《暮光海岛》(wx40672c6f884bb771) 全栈正式运营环境：包含 Cocos 750×1334 游戏终端、756 条 Protobuf 权威协议网关、正式服 GM 运营中台及 UI 美术返修/审计闭环验收中心。",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className="bg-[#0B160F] text-emerald-50 antialiased selection:bg-amber-400 selection:text-slate-950">
        {children}
      </body>
    </html>
  );
}
