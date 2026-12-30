-- HackTrack — Supabase PostgreSQL Row-Level Security (RLS) Policies
-- Run after applying prisma/schema.postgresql.prisma migrations.

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "StudentProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SavedHackathon" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Registration" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "UserNote" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Reminder" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "EventSubmission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Report" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Hackathon" ENABLE ROW LEVEL SECURITY;

-- Public read access for published public hackathons
CREATE POLICY "public_read_hackathons"
  ON "Hackathon" FOR SELECT
  USING ("isPublic" = true);

-- Note: When connecting from Next.js API routes via Prisma service-role connection,
-- server-side authorization enforces userId & role scoping.
-- When exposing Supabase client directly with Supabase Auth JWT (auth.uid()):
CREATE POLICY "users_own_profile"
  ON "StudentProfile" FOR ALL
  USING ("userId" = auth.uid()::text);

CREATE POLICY "users_own_saved"
  ON "SavedHackathon" FOR ALL
  USING ("userId" = auth.uid()::text);

CREATE POLICY "users_own_registrations"
  ON "Registration" FOR ALL
  USING ("userId" = auth.uid()::text);

CREATE POLICY "users_own_notes"
  ON "UserNote" FOR ALL
  USING ("userId" = auth.uid()::text);

CREATE POLICY "users_own_reminders"
  ON "Reminder" FOR ALL
  USING ("userId" = auth.uid()::text);

CREATE POLICY "users_own_notifications"
  ON "Notification" FOR ALL
  USING ("userId" = auth.uid()::text);

CREATE POLICY "users_own_submissions"
  ON "EventSubmission" FOR SELECT
  USING ("submittedByUserId" = auth.uid()::text);

CREATE POLICY "users_create_submissions"
  ON "EventSubmission" FOR INSERT
  WITH CHECK ("submittedByUserId" = auth.uid()::text);

CREATE POLICY "users_create_reports"
  ON "Report" FOR INSERT
  WITH CHECK ("userId" = auth.uid()::text);
