import { postcardOg, OG_SIZE } from "@/lib/og";
import { getLetterById, getProfileByUserId } from "@/lib/store";
export const dynamic = "force-dynamic";
export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Letter Share public letter card";
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const letter = await getLetterById(id).catch(() => null);
  const pub = letter && letter.visibility === "public" && letter.status === "published";
  if (!pub) {
    // Missing, private or unpublished: a plain 404 card that leaks nothing
    // about the letter, its subject or its sender.
    return postcardOg({
      title: "এই চিঠিটি পাওয়া যায়নি",
      subtitle: "404",
      line: "Letter Share · হৃদয়ের ডাকঘর",
      initial: "?",
    });
  }
  const author = letter.identity === "visible" && letter.senderId
    ? await getProfileByUserId(letter.senderId).catch(() => null) : null;
  return postcardOg({
    title: letter.subject || "একটি চিঠি",
    subtitle: author ? (author.displayName && author.displayName !== author.username && author.displayName !== `@${author.username}` ? `${author.displayName} · @${author.username}` : `@${author.username}`) : "বেনামী প্রেরক",
    line: "Letter Share · হৃদয়ের ডাকঘর",
    initial: "চ",
  });
}
