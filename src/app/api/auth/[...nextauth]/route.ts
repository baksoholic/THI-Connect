import { NextRequest } from "next/server";
import NextAuth from "next-auth";
import { getAuthOptions } from "@/lib/auth";

async function handler(req: NextRequest, context: any) {
  const options = await getAuthOptions();
  return NextAuth(options)(req, context);
}

export { handler as GET, handler as POST };
