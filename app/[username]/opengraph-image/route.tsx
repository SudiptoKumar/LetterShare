import { postcardOg, truncateOgText } from "@/lib/og";
import { getProfileByPreviousUsername, getProfileByUsername } from "@/lib/store";
import { profileShareTitle } from "@/lib/share";
export const dynamic = "force-dynamic";
// Route handler (not the metadata file convention) so the layout's
// versioned og:image URL wins and crawlers refetch after identity edits.
export async function GET(_req: Request, { params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const wanted = username.toLowerCase();
  const profile = (await getProfileByUsername(wanted).catch(() => null))
    ?? (await getProfileByPreviousUsername(wanted).catch(() => null));
  if (!profile) {
    // 404 card: never present a nonexistent username as a real mailbox.
    return postcardOg({
      title: "এই ডাকবাক্সটি পাওয়া যায়নি",
      subtitle: "404",
      line: "দূরত্ব থাকুক, অনুভূতি নয়।",
      path: "lettershare.vercel.app",
    });
  }
  const name = truncateOgText(profileShareTitle(profile.displayName, profile.username), 42);
  const hasDisplayName = name !== `@${profile.username}`;
  return postcardOg({
    title: name,
    subtitle: hasDisplayName ? `@${profile.username}` : "Letter Share",
    // Invitation stays outside the card, in share text and metadata.
    line: "দূরত্ব থাকুক, অনুভূতি নয়।",
    path: `lettershare.vercel.app/${profile.username}`,
  });
}
