import { NextResponse } from "next/server";
import { getApp } from "@imbrahiam/next-electron-rsc/app";

export const dynamic = "force-dynamic";

export async function GET() {
  const app = getApp();
  return NextResponse.json({
    version: app.getVersion(),
    name: app.name,
  });
}
