import { redirect } from "next/navigation";

export default async function RepairEditRedirect({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const sp = await searchParams;
  redirect(sp?.id ? `/repair/form?id=${sp.id}` : "/repair/form");
}
