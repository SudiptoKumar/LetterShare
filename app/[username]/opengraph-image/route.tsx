import { postcardOg, truncateOgText } from "@/lib/og";
import { getProfileByPreviousUsername, getProfileByUsername } from "@/lib/store";
import { presetAvatar } from "@/lib/avatars";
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
      line: "Letter Share · হৃদয়ের ডাকঘর",
      initial: "?",
    });
  }
  const name = truncateOgText(profileShareTitle(profile.displayName, profile.username), 42);
  const hasDisplayName = name !== `@${profile.username}`;
  return postcardOg({
    title: name,
    subtitle: hasDisplayName ? `@${profile.username}` : "Letter Share",
    line: "আমাকে বেনামী চিঠি লিখুন",
    initial: truncateOgText(name, 1).toUpperCase() || "চ",
    avatarSrc: profile.avatarUrl || presetAvatar(profile.avatarId)?.src || null,
    bio: profile.bio?.trim() || null,
  });
}
