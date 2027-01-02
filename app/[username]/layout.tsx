import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getProfileByPreviousUsername, getProfileByUsername } from "@/lib/store";
import { profileVersion } from "@/lib/profile";
import { profileShareDescription, profileShareTitle } from "@/lib/share";
import { OG_CARD_VERSION } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const wanted = username.toLowerCase();
  const profile = (await getProfileByUsername(wanted).catch(() => null))
    ?? (await getProfileByPreviousUsername(wanted).catch(() => null));
  const canonical = profile?.username || wanted;
  const title = profileShareTitle(profile?.displayName, canonical);
  const description = profile?.bio?.trim() ? profile.bio.trim().slice(0, 160) : profileShareDescription();
  const v = `${profileVersion(profile?.updatedAt)}-${OG_CARD_VERSION}`;
  return {
    title, description,
    alternates: { canonical: `/${canonical}` },
    openGraph: { title, description, type: "profile", url: `/${canonical}`, images: [`/${canonical}/opengraph-image?v=${v}`] },
    twitter: { card: "summary_large_image", title, description, images: [`/${canonical}/twitter-image?v=${v}`] },
  };
}
export default function Layout({ children }: { children: ReactNode }) { return children; }
