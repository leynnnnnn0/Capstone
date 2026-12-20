import WorkJobsPage from "@/components/customer/work-jobs/WorkJobsPage";

export default async function CustomerWorkJobsRoute({ searchParams }: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const filter = status === "active" ? status : "";
  return <WorkJobsPage key={filter} status={filter} />;
}
