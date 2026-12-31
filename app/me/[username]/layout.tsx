import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getProfileByPreviousUsername, getProfileByUsername } from "@/lib/store";
import { profileShareDescription, profileShareTitle } from "@/lib/share";

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const wanted = username.toLowerCase();
  const profile = (await getProfileByUsername(wanted).catch(() => null))
    ?? (await getProfileByPreviousUsername(wanted).catch(() => null));
  const canonical = profile?.username || wanted;
  const title = profileShareTitle(profile?.displayName, canonical);
  const description = profile?.bio?.trim() ? profile.bio.trim().slice(0, 160) : profileShareDescription();
  return { title, description, alternates: { canonical: `/me/${canonical}` }, openGraph: { title, description, type: "profile", url: `/me/${canonical}` }, twitter: { card: "summary", title, description } };
}
export default function Layout({ children }: { children: ReactNode }) { return children; }
