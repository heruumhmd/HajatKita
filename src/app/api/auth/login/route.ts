import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      success: false,
      message:
        "Login email tanpa verifikasi telah dinonaktifkan demi keamanan akun. Silakan masuk menggunakan Google.",
    },
    { status: 410 }
  );
}
