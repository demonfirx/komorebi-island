"use client";
import dynamic from "next/dynamic";
const Island = dynamic(() => import("./Island"), { ssr: false });
export default function Home() {
  return <Island />;
}
