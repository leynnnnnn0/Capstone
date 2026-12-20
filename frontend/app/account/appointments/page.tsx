import AppointmentsPage from "@/components/customer/appointments/AppointmentsPage";

export default async function CustomerAppointmentsRoute({ searchParams }: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const filter = status === "active" || status === "pending" || status === "completed" ? status : "";
  return <AppointmentsPage key={filter} status={filter} />;
}
