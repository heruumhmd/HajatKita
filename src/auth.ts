import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { getGoogleOAuthCredentials, isHttpsRuntime } from "@/lib/env";

if (process.env.NODE_ENV === "production" && !process.env.AUTH_SECRET) {
  throw new Error("AUTH_SECRET environment variable is required in production");
}

const googleCreds = getGoogleOAuthCredentials();
const useSecureCookies = isHttpsRuntime();

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      clientId: googleCreds.clientId,
      clientSecret: googleCreds.clientSecret,
    }),
  ],
  secret: process.env.AUTH_SECRET,
  trustHost: true,
  useSecureCookies,
  callbacks: {
    async session({ session, token }) {
      if (token?.sub && session.user) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
});
