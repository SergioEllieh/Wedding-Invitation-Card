// One-off dev helper: updates the wedding_events address fields with real values.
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

const updates = [
  { kind: "ceremony", address: "Aaklein, Debbieh", venue_name: "Saint Maroun Church" },
  { kind: "reception", address: "Damour", venue_name: "Château de Mer" },
];

for (const { kind, address, venue_name } of updates) {
  const { data, error } = await supabase
    .from("wedding_events")
    .update({ address, venue_name })
    .eq("kind", kind)
    .select();

  if (error) {
    console.error(`Error updating ${kind} address:`, error.message);
    process.exit(1);
  }
  console.log(`Updated ${kind}:`, data);
}
