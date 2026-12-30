import { z } from "zod";

export const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  role: z.enum(["STUDENT", "ORGANISER"]).optional().default("STUDENT"),
  timezone: z.string().optional().default("Asia/Kolkata"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  timezone: z.string().min(2).max(64).optional(),
  college: z.string().trim().max(200).nullable().optional(),
  degree: z.string().trim().max(120).nullable().optional(),
  year: z.string().trim().max(40).nullable().optional(),
  city: z.string().trim().max(100).nullable().optional(),
  state: z.string().trim().max(100).nullable().optional(),
  country: z.string().trim().max(100).optional(),
  interests: z.array(z.string().max(60)).max(20).optional(),
  preferredMode: z.enum(["ONLINE", "OFFLINE", "BOTH"]).optional(),
  bio: z.string().trim().max(600).nullable().optional(),
  githubUrl: z.string().trim().url().or(z.literal("")).nullable().optional(),
  linkedinUrl: z.string().trim().url().or(z.literal("")).nullable().optional(),
  reminderInApp: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
  reminderEmail: z.boolean().optional(),
  reminderPush: z.boolean().optional(),
  preferredNotifyTime: z.string().regex(/^\d{2}:\d{2}$/, "Use HH:MM format").optional(),
  reminderDaysBefore: z.array(z.number().int().min(0).max(30)).max(6).optional(),
  onboardingDone: z.boolean().optional(),
});

export const trackingSchema = z.object({
  hackathonId: z.string().min(1),
  action: z.enum(["external_click", "update_status", "update_details"]),
  trackingStatus: z
    .enum(["SAVED", "PLANNING", "REGISTERED", "CONFIRMED", "COMPLETED", "CANCELLED", "MISSED"])
    .optional(),
  currentStage: z.string().trim().max(80).optional(),
  trackOnDashboard: z.boolean().optional(),
  confirmationCode: z.string().trim().max(120).nullable().optional(),
  teamName: z.string().trim().max(120).nullable().optional(),
  teamMembers: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(80),
        email: z.string().trim().max(160).optional(),
        role: z.string().trim().max(60).optional(),
      })
    )
    .max(10)
    .optional(),
  personalNotes: z.string().max(4000).nullable().optional(),
});

export const manualHackathonSchema = z.object({
  title: z.string().trim().min(3, "Title is required").max(200),
  organiserName: z.string().trim().min(2, "Organiser is required").max(160),
  description: z.string().trim().min(10, "Add a short description").max(5000),
  mode: z.enum(["ONLINE", "OFFLINE", "HYBRID"]).default("ONLINE"),
  location: z.string().trim().max(200).optional(),
  venue: z.string().trim().max(200).optional(),
  city: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional().default("India"),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  registrationDeadline: z.string().optional().nullable(),
  proposalDeadline: z.string().optional().nullable(),
  eventTiming: z.string().trim().max(120).optional().nullable(),
  trackOnDashboard: z.boolean().optional().default(true),
  personalNotes: z.string().max(4000).optional().nullable(),
  prizePoolText: z.string().trim().max(100).optional(),
  isFree: z.boolean().default(true),
  entryFee: z.string().trim().max(60).optional(),
  eligibility: z.string().trim().max(240).optional(),
  minTeamSize: z.number().int().min(1).max(20).optional().nullable(),
  maxTeamSize: z.number().int().min(1).max(20).optional().nullable(),
  themes: z.array(z.string().max(60)).max(10).optional().default([]),
  requiredSkills: z.array(z.string().max(60)).max(12).optional().default([]),
  difficulty: z.enum(["ALL", "BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional().default("ALL"),
  isCollegeEvent: z.boolean().optional().default(false),
  registrationUrl: z.string().trim().url("Enter a valid registration URL"),
  websiteUrl: z.string().trim().url().or(z.literal("")).optional().nullable(),
  detailsUrl: z.string().trim().optional().nullable(),
  logoUrl: z.string().trim().optional().nullable(),
  bannerUrl: z.string().trim().optional().nullable(),
});

export const reminderSchema = z.object({
  hackathonId: z.string().min(1),
  triggerType: z.enum([
    "DEADLINE_7D",
    "DEADLINE_3D",
    "DEADLINE_1D",
    "DEADLINE_TODAY",
    "REG_DEADLINE_7D",
    "REG_DEADLINE_1D",
    "REG_DEADLINE_TODAY",
    "EVENT_7D",
    "EVENT_1D",
    "CUSTOM",
  ]),
  deadlineType: z.enum(["REGISTRATION", "PROPOSAL", "EVENT"]).optional().default("REGISTRATION"),
  channel: z.enum(["IN_APP", "EMAIL", "PUSH"]).default("IN_APP"),
  scheduledFor: z.string().optional(),
  message: z.string().trim().max(400).optional(),
});

export const reportSchema = z.object({
  hackathonId: z.string().min(1),
  reason: z.enum([
    "INCORRECT_DATES",
    "BROKEN_LINK",
    "DUPLICATE",
    "SCAM_OR_SPAM",
    "WRONG_LOCATION",
    "OTHER",
  ]),
  details: z.string().trim().min(5, "Please describe the issue").max(1500),
});
