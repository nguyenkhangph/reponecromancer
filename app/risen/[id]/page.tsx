import { notFound } from "next/navigation";
import { Footer, TopBar } from "@/components/bits";
import { Lab } from "@/components/Lab";
import { getRisen, listRisen, risenBundle } from "@/lib/risen";

export function generateStaticParams() {
  return listRisen().map((r) => ({ id: r.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = getRisen(id);
  return { title: r ? `${r.owner}/${r.repo} — risen — RepoNecromancer` : "RepoNecromancer" };
}

export default async function RisenLabPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = getRisen(id);
  if (!r) notFound();
  return (
    <>
      <TopBar />
      <main className="wrap">
        <Lab bundle={risenBundle(r)} />
      </main>
      <Footer />
    </>
  );
}
