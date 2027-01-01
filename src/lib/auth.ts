import type { Role } from "@prisma/client";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import {
  LOGIN_IP_MAX_ATTEMPTS,
  LOGIN_IP_WINDOW_MS,
  LOGIN_LOCK_MS,
  LOGIN_MAX_ATTEMPTS,
  SESSION_COOKIE_NAME,
  STAFF_SESSION_MAX_AGE_SECONDS,
  STAFF_SESSION_UPDATE_AGE_SECONDS,
} from "./constants";
import { getAuthSecret } from "./env";
import { prisma } from "./prisma";
import {
  consumeRateLimit,
  getClientIp,
  getUserAgent,
  resetRateLimit,
  sha256Hex,
  writeAuditLog,
} from "./security";

const isProd = process.env.NODE_ENV === "production";

const credentialsSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

// Precomputed valid cost-12 bcrypt hash used when user is missing/inactive to equalize timing.
const DUMMY_BCRYPT_HASH =
  "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

export const authOptions: NextAuthOptions = {
  secret: getAuthSecret(),
  session: {
    strategy: "jwt",
    maxAge: STAFF_SESSION_MAX_AGE_SECONDS,
    updateAge: STAFF_SESSION_UPDATE_AGE_SECONDS,
  },
  jwt: {
    maxAge: STAFF_SESSION_MAX_AGE_SECONDS,
  },
  cookies: {
    sessionToken: {
      name: SESSION_COOKIE_NAME,
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: isProd,
      },
    },
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Staff Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(rawCredentials, req) {
        const parsed = credentialsSchema.safeParse(rawCredentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const password = parsed.data.password;
        const ipAddress = getClientIp(req?.headers);
        const userAgent = getUserAgent(req?.headers);
        const ipKey = `login:ip:${sha256Hex(ipAddress)}`;

        const ipLimit = await consumeRateLimit({
          key: ipKey,
          maxAttempts: LOGIN_IP_MAX_ATTEMPTS,
          windowMs: LOGIN_IP_WINDOW_MS,
          lockMs: LOGIN_LOCK_MS,
        });

        if (!ipLimit.allowed) {
          if (ipLimit.justLocked) {
            await writeAuditLog({
              action: "LOGIN_IP_RATE_LIMITED",
              entityType: "Auth",
              entityId: sha256Hex(ipAddress).slice(0, 16),
              details: "IP exceeded staff login attempt limit; locked for 15 minutes",
              ipAddress,
              userAgent,
            });
          }
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            name: true,
            email: true,
            passwordHash: true,
            role: true,
            isActive: true,
            failedLoginCount: true,
            lockedUntil: true,
            passwordChangedAt: true,
          },
        });

        if (!user || !user.isActive) {
          await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
          await writeAuditLog({
            action: "LOGIN_FAILED",
            entityType: "Auth",
            entityId: sha256Hex(email).slice(0, 16),
            details: "Failed login for unknown or inactive staff account",
            ipAddress,
            userAgent,
          });
          return null;
        }

        const now = new Date();
        if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
          await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
          await writeAuditLog({
            userId: user.id,
            actorRole: user.role,
            action: "LOGIN_LOCKED_ATTEMPT",
            entityType: "User",
            entityId: user.id,
            details: "Attempted sign-in while account is temporarily locked",
            ipAddress,
            userAgent,
          });
          return null;
        }

        const validPassword = await bcrypt.compare(password, user.passwordHash);
        if (!validPassword) {
          const nextCount =
            user.lockedUntil && user.lockedUntil.getTime() <= now.getTime()
              ? 1
              : user.failedLoginCount + 1;
          const shouldLock = nextCount >= LOGIN_MAX_ATTEMPTS;

          await prisma.user.update({
            where: { id: user.id },
            data: {
              failedLoginCount: nextCount,
              lockedUntil: shouldLock ? new Date(now.getTime() + LOGIN_LOCK_MS) : null,
            },
          });

          await writeAuditLog({
            userId: user.id,
            actorRole: user.role,
            action: shouldLock ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
            entityType: "User",
            entityId: user.id,
            details: shouldLock
              ? `Account locked for 15 minutes after ${nextCount} failed attempts`
              : `Invalid password (attempt ${nextCount} of ${LOGIN_MAX_ATTEMPTS})`,
            ipAddress,
            userAgent,
          });
          return null;
        }

        await prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginCount: 0,
            lockedUntil: null,
            lastLoginAt: now,
          },
        });
        await resetRateLimit(ipKey);

        await writeAuditLog({
          userId: user.id,
          actorRole: user.role,
          action: "LOGIN_SUCCEEDED",
          entityType: "User",
          entityId: user.id,
          details: "Staff sign-in succeeded",
          ipAddress,
          userAgent,
        });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role as Role,
          pwdChangedAt: user.passwordChangedAt?.getTime() ?? 0,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.pwdChangedAt = user.pwdChangedAt;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id;
        session.user.role = token.role;
        session.user.pwdChangedAt = token.pwdChangedAt;
      }
      return session;
    },
  },
};
