import { CERT_SIZE, certificate } from "@/components/certificate";
import { getRisen, listRisen } from "@/lib/risen";

export const size = CERT_SIZE;
export const contentType = "image/png";
export const alt = "RepoNecromancer certificate of resurrection";

export function generateStaticParams() {
  return listRisen().map((r) => ({ id: r.id }));
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = getRisen(id)!;
  const t = (x: typeof r.verify.before) => (x.install.ok ? `${x.tests.pass}/${x.tests.pass + x.tests.fail}` : "install fails");
  return certificate({
    title: `${r.owner}/${r.repo}`,
    subtitle: `real repository @${r.sha.slice(0, 7)} · verified in GitHub Actions`,
    pulseBefore: r.report.vitals.pulseBefore,
    pulseAfter: r.report.vitals.pulseAfter,
    testsBefore: t(r.verify.before),
    testsAfter: t(r.verify.after),
    footnote: `Node ${r.node.replace(/^v/, "")} · ${r.verifiedAt.slice(0, 10)}`,
  });
}
