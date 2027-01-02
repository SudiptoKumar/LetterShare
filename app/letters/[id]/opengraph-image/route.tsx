import { postcardOg } from "@/lib/og";
import { getLetterById, getProfileByUserId } from "@/lib/store";
export const dynamic = "force-dynamic";
// Route handler (not metadata file convention) so layout's versioned
// og:image URL wins and crawlers refetch after card redesigns.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const letter = await getLetterById(id).catch(() => null);
  const pub = letter && letter.visibility === "public" && letter.status === "published";
  if (!pub) {
    // Missing, private or unpublished: a plain 404 card that leaks nothing
    // about the letter, its subject or its sender.
    return postcardOg({
      title: "এই চিঠিটি পাওয়া যায়নি",
      subtitle: "404",
      line: "দূরত্ব থাকুক, অনুভূতি নয়।",
      path: "lettershare.vercel.app",
    });
  }
  const author = letter.identity === "visible" && letter.senderId
    ? await getProfileByUserId(letter.senderId).catch(() => null) : null;
  return postcardOg({
    title: letter.subject || "একটি চিঠি",
    subtitle: author ? (author.displayName && author.displayName !== author.username && author.displayName !== `@${author.username}` ? `${author.displayName} · @${author.username}` : `@${author.username}`) : "বেনামী প্রেরক",
    line: "দূরত্ব থাকুক, অনুভূতি নয়।",
    path: "lettershare.vercel.app",
  });
}
