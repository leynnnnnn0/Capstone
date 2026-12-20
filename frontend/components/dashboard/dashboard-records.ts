type DashboardPage<T> = {
  data: T[];
  meta?: { last_page: number };
};

export async function dashboardRecords<T>(fetchPage: (page: string) => Promise<DashboardPage<T>>) {
  const first = await fetchPage("1");
  const records = [...first.data];
  for (let page = 2; page <= (first.meta?.last_page ?? 1); page++) {
    const response = await fetchPage(String(page));
    records.push(...response.data);
  }
  return records;
}
