import { NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { connectDB } from "../../../../lib/db";
import { User } from "../../../../lib/models/Users";
import {
  validateEmail,
  validatePassword,
  validateName,
} from "../../../../lib/auth/validate";

export async function POST(request) {
  try {
    const body = await request.json();
    const { name, email, password } = body;

    if (!name || !email || !password) {
      return NextResponse.json(
        { message: "Name, email and password are required" },
        { status: 400 }
      );
    }

    if (!validateName(name)) {
      return NextResponse.json(
        { message: "Name must be between 2 and 50 characters" },
        { status: 400 }
      );
    }

    if (!validateEmail(email)) {
      return NextResponse.json(
        { message: "Invalid email format" },
        { status: 400 }
      );
    }
    const { valid, message } = validatePassword(password);
    if(!valid){
      return NextResponse.json(
        { message: message},
        { status: 400 }
      )
    }

    await connectDB();

    const existing = await User.findOne({ email }).exec();
    if (existing) {
      return NextResponse.json(
        { message: "Email already registered" },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      name,
      email,
      password: hashedPassword,
    });

    return NextResponse.json(
      { message: "User created successfully" },
      { status: 201 }
    );
  } catch (err) {
    console.error("Signup error:", err);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}