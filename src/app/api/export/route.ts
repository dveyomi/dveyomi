import { getServerI18n } from "@/i18n/server";
import { exportUserData } from "@/lib/data/account";
import { createClient, getClaims } from "@/lib/supabase/server";
import { getToday } from "@/lib/today";
import { zipOne } from "@/lib/zip";

const noStore = { "Cache-Control": "no-store" };

/**
 * "Download my data" (I3): every row the signed-in user has, from every table, as
 * pocket-data.zip holding pocket-data.json (I3d's toast names the file). Reads with the user's own client, so RLS is what limits it
 * to their rows; the service role is never used here.
 */
export async function GET(): Promise<Response> {
  const claims = await getClaims();
  if (!claims?.sub) return Response.json({ error: (await getServerI18n()).m.settings.signInToExport }, { status: 401, headers: noStore });
  try {
    const [tables, today] = await Promise.all([exportUserData(await createClient()), getToday()]);
    const body = JSON.stringify(
      {
        app: "Pocket",
        exportedOn: today,
        exportedAt: new Date().toISOString(),
        account: { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null },
        tables,
      },
      null,
      2,
    );
    return new Response(zipOne("pocket-data.json", body), {
      headers: {
        ...noStore,
        "Content-Type": "application/zip",
        "Content-Disposition": 'attachment; filename="pocket-data.zip"',
      },
    });
  } catch (e) {
    console.error("export failed", e);
    return Response.json({ error: (await getServerI18n()).m.settings.exportFailed }, { status: 500, headers: noStore });
  }
}
