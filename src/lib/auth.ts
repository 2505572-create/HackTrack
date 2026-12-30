import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "hacktrack_session";
const SESSION_TTL_DAYS = 14;

export type UserRole = "STUDENT" | "ORGANISER" | "ADMIN";

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  image: string | null;
  timezone: string;
  emailVerified: boolean;
  createdAt: Date;
  profile: {
    college: string | null;
    degree: string | null;
    year: string | null;
    city: string | null;
    state: string | null;
    country: string;
    interests: string[];
    preferredMode: string;
    bio: string | null;
    githubUrl: string | null;
    linkedinUrl: string | null;
    onboardingDone: boolean;
    notificationsEnabled: boolean;
    reminderInApp: boolean;
    reminderEmail: boolean;
    reminderPush: boolean;
    preferredNotifyTime: string;
    reminderDaysBefore: number[];
  } | null;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

function safeJsonArray<T>(raw: string | null | undefined, fallback: T[]): T[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

export function toSafeUser(user: {
  id: string;
  email: string;
  name: string;
  role: string;
  image: string | null;
  timezone: string;
  emailVerified: boolean;
  createdAt: Date;
  profile: {
    college: string | null;
    degree: string | null;
    year: string | null;
    city: string | null;
    state: string | null;
    country: string;
    interests: string;
    preferredMode: string;
    bio: string | null;
    githubUrl: string | null;
    linkedinUrl: string | null;
    onboardingDone: boolean;
    notificationsEnabled: boolean;
    reminderInApp: boolean;
    reminderEmail: boolean;
    reminderPush: boolean;
    preferredNotifyTime: string;
    reminderDaysBefore: string;
  } | null;
}): SafeUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: (user.role as UserRole) || "STUDENT",
    image: user.image,
    timezone: user.timezone,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
    profile: user.profile
      ? {
          college: user.profile.college,
          degree: user.profile.degree,
          year: user.profile.year,
          city: user.profile.city,
          state: user.profile.state,
          country: user.profile.country,
          interests: safeJsonArray<string>(user.profile.interests, []),
          preferredMode: user.profile.preferredMode,
          bio: user.profile.bio,
          githubUrl: user.profile.githubUrl,
          linkedinUrl: user.profile.linkedinUrl,
          onboardingDone: user.profile.onboardingDone,
          notificationsEnabled: user.profile.notificationsEnabled,
          reminderInApp: user.profile.reminderInApp,
          reminderEmail: user.profile.reminderEmail,
          reminderPush: user.profile.reminderPush,
          preferredNotifyTime: user.profile.preferredNotifyTime,
          reminderDaysBefore: safeJsonArray<number>(user.profile.reminderDaysBefore, [7, 3, 1, 0]),
        }
      : null,
  };
}

export async function createSession(
  userId: string,
  meta?: { userAgent?: string | null; ipAddress?: string | null }
): Promise<string> {
  const token = generateSecureToken(32);
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      tokenHash,
      userId,
      expiresAt,
      userAgent: meta?.userAgent ?? null,
      ipAddress: meta?.ipAddress ?? null,
    },
  });

  const isHttps =
    process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ||
    process.env.VERCEL === "1";

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    expires: expiresAt,
  });

  return token;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    const tokenHash = hashToken(token);
    await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const tokenHash = hashToken(token);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: { profile: true },
        },
      },
    });

    if (!session) return null;
    if (session.expiresAt.getTime() < Date.now()) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }

    return toSafeUser(session.user);
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<SafeUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  return user;
}

export async function requireRole(allowed: UserRole[]): Promise<SafeUser> {
  const user = await requireUser();
  if (!allowed.includes(user.role)) {
    throw new AuthError("Forbidden: insufficient permissions", 403);
  }
  return user;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}
