import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { AppProviders } from "@/components/app-providers";

export default async function AppGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return <AppProviders session={session}>{children}</AppProviders>;
}
