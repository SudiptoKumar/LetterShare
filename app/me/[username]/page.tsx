"use client";
import { use } from "react";
import PublicProfilePage from "@/components/PublicProfilePage";

export default function ProfileRoute({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  return <PublicProfilePage username={username} />;
}
