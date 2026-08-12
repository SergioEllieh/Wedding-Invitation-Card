// One-off dev helper: seeds ceremony + reception rows into wedding_events if none exist yet.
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

const { data: existing, error } = await supabase.from("wedding_events").select("kind");
if (error) {
  console.error("Error querying wedding_events:", error.message);
  process.exit(1);
}
console.log(`Found ${existing.length} wedding_events row(s).`);

if (existing.length === 0) {
  const { data: created, error: insertError } = await supabase
    .from("wedding_events")
    .insert([
      {
        kind: "ceremony",
        name: "The Ceremony",
        starts_at: "2027-07-17T15:00:00Z", // 6:00 PM Beirut (UTC+3)
        venue_name: "Saint Maroun Church",
        address: "Aaklein, Debbieh",
        maps_url: "https://maps.app.goo.gl/NXESaiBk8pCbMvZG9",
      },
      {
        kind: "reception",
        name: "The Reception",
        starts_at: "2027-07-17T17:00:00Z", // 8:00 PM Beirut (UTC+3)
        venue_name: "Château de Mer",
        address: "Damour",
        maps_url: "https://maps.app.goo.gl/rsdvdkDLZaykHzVt7",
      },
    ])
    .select();

  if (insertError) {
    console.error("Error creating wedding_events:", insertError.message);
    process.exit(1);
  }
  console.log("Created wedding_events:", created);
} else {
  console.log("wedding_events already has rows — not inserting, edit them directly in Supabase instead.");
}
