import { CERT_SIZE, certificate } from "@/components/certificate";
import { SPECIMENS, getSpecimen } from "@/lib/specimens";

export const size = CERT_SIZE;
export const contentType = "image/png";
export const alt = "RepoNecromancer certificate of resurrection";

export function generateStaticParams() {
  return SPECIMENS.map((s) => ({ id: s.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = getSpecimen(id)!;
  const v = b.verify!;
  const t = (r: typeof v.before) => (r.install.ok ? `${r.tests.pass}/${r.tests.pass + r.tests.fail}` : "install fails");
  return certificate({
    title: b.meta.title,
    subtitle: `${b.meta.era} · † ${b.meta.dateOfDeath} · synthetic specimen`,
    pulseBefore: b.report.vitals.pulseBefore,
    pulseAfter: b.report.vitals.pulseAfter,
    testsBefore: t(v.before),
    testsAfter: t(v.after),
    footnote: `Verified on Node ${v.node.replace(/^v/, "")} · ${v.verifiedAt.slice(0, 10)}`,
  });
}
