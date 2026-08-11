// One-off dev helper: lists existing guests, or creates a test one if none exist.
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    })
);

const supabase = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY
);

const { data: guests, error } = await supabase
  .from("guests")
  .select("invite_slug, display_name, invited_by");

if (error) {
  console.error("Error querying guests:", error.message);
  process.exit(1);
}

console.log(`Found ${guests.length} guest(s).`);
console.log(guests);

if (guests.length === 0) {
  const { data: created, error: insertError } = await supabase
    .from("guests")
    .insert({
      invite_slug: "test-guest",
      guest_name: "Test Guest",
      display_name: "Test Guest",
      invited_by: "groom",
      max_guests: 2,
      preferred_locale: "en",
    })
    .select();

  if (insertError) {
    console.error("Error creating test guest:", insertError.message);
    process.exit(1);
  }
  console.log("Created test guest:", created);
}

const { data: couple } = await supabase.from("couple_settings").select("id").limit(1);
if (!couple || couple.length === 0) {
  const { error: coupleError } = await supabase.from("couple_settings").insert({
    bride_name: "Thouraya",
    groom_name: "Nemer",
    wedding_date: "2027-07-17T18:00:00Z",
    closing_message: "We can't wait to celebrate with you!",
  });
  if (coupleError) {
    console.error("Error creating couple_settings:", coupleError.message);
    process.exit(1);
  }
  console.log("Created placeholder couple_settings — please update with real details.");
}
