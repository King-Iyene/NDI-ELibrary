import { createClient } from "@supabase/supabase-js";
import bcrypt from "bcryptjs";

// Seeds the first super-admin account and the starter categories using the service-role key.
//
// Only run this against a brand-new, empty project. NEVER run it against the shared NDI
// production database: it would create (or overwrite the password of) the account named below.
//
// Usage (PowerShell example):
//   $env:ALLOW_SEED = "1"
//   $env:SEED_ADMIN_EMAIL = "you@example.com"
//   $env:SEED_ADMIN_PASSWORD = "a long password you choose (12+ characters)"
//   npm run seed
// The password is never printed.

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD;

function refuse(message: string): never {
  console.error(`Seed not run: ${message}`);
  process.exit(1);
}

if (process.env.ALLOW_SEED !== "1") {
  refuse("set ALLOW_SEED=1 to confirm you are seeding a new, empty project (never the shared production database).");
}
if (!supabaseUrl || !supabaseServiceKey) {
  refuse("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set.");
}
if (!adminEmail || !adminEmail.includes("@")) {
  refuse("set SEED_ADMIN_EMAIL to the email address for the super admin.");
}
if (!adminPassword || adminPassword.length < 12) {
  refuse("set SEED_ADMIN_PASSWORD to a password of at least 12 characters.");
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function seed() {
  console.log("Seeding database...");

  const password = await bcrypt.hash(adminPassword as string, 12);

  const { error: userError } = await supabase
    .from("elibrary_users")
    .upsert(
      { name: "Super Admin", email: adminEmail, password, role: "super_admin" },
      { onConflict: "email" }
    );

  if (userError) console.error("User seed error:", userError);
  else console.log(`Super admin created: ${adminEmail}`);

  const categories = [
    { name: "Science & Technology", description: "Books on science, engineering, and technology" },
    { name: "Arts & Humanities", description: "Literature, history, philosophy, and the arts" },
    { name: "Business & Economics", description: "Business management, finance, and economics" },
    { name: "Health & Medicine", description: "Medical sciences and healthcare" },
    { name: "Law", description: "Legal studies and jurisprudence" },
    { name: "Education", description: "Teaching methods and educational resources" },
    { name: "Social Sciences", description: "Psychology, sociology, and political science" },
    { name: "Mathematics", description: "Pure and applied mathematics" },
  ];

  for (const cat of categories) {
    const { error } = await supabase
      .from("categories")
      .upsert(cat, { onConflict: "name" });
    if (error) console.error(`Category seed error (${cat.name}):`, error);
  }

  console.log("Categories seeded");
  console.log("Done!");
}

seed().catch(console.error);
