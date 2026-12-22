import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import { supabaseAdmin } from "@/lib/supabase";

// Admin sign-up only works when ADMIN_ACCESS_CODE is set in the environment.
// There is deliberately no built-in default: this repository is public, so any
// default written here would be known to everyone.
const MIN_ADMIN_CODE_LENGTH = 12;

function codeMatches(supplied: unknown, expected: string): boolean {
  if (typeof supplied !== "string") return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  try {
    const expectedCode = process.env.ADMIN_ACCESS_CODE;
    if (!expectedCode || expectedCode.length < MIN_ADMIN_CODE_LENGTH) {
      console.error(
        `admin-register: disabled because ADMIN_ACCESS_CODE is missing or shorter than ${MIN_ADMIN_CODE_LENGTH} characters`
      );
      return NextResponse.json(
        { error: "Admin registration is currently disabled" },
        { status: 503 }
      );
    }

    const { name, email, password, adminCode } = await req.json();

    if (!name || !email || !password || !adminCode) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    if (!codeMatches(adminCode, expectedCode)) {
      return NextResponse.json(
        { error: "Invalid admin access code" },
        { status: 403 }
      );
    }

    const { data: existing } = await supabaseAdmin
      .from("elibrary_users")
      .select("id")
      .eq("email", email.toLowerCase())
      .single();

    if (existing) {
      return NextResponse.json(
        { error: "Email already registered" },
        { status: 409 }
      );
    }

    const hashed = await bcrypt.hash(password, 12);
    const { data: user, error } = await supabaseAdmin
      .from("elibrary_users")
      .insert({
        name,
        email: email.toLowerCase(),
        password: hashed,
        role: "admin",
      })
      .select("id")
      .single();

    if (error) throw error;

    return NextResponse.json(
      { message: "Admin account created", userId: user.id },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Registration failed" },
      { status: 500 }
    );
  }
}
