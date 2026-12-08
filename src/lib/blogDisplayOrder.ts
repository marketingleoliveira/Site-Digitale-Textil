import { supabase } from "@/integrations/supabase/client";

type Entry = { id: string; published_at: string | null };
export type OrderState = { ids: string[]; revision: string };

export function sortBlogEntries<T extends Entry>(posts: T[], ids: string[] = []): T[] {
  const positions = new Map(ids.map((id, index) => [id, index]));
  const time = (value: string | null) => (value ? Date.parse(value) || 0 : 0);
  return [...posts].sort((a, b) =>
    (positions.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (positions.get(b.id) ?? Number.MAX_SAFE_INTEGER) ||
    time(b.published_at) - time(a.published_at) || a.id.localeCompare(b.id)
  );
}

const endpoint = "/api/data/blog-display-order";
export async function readBlogOrder(): Promise<OrderState> {
  const result = await fetch(endpoint, {cache: "no-store", signal: AbortSignal.timeout(6000)});
  if (!result.ok) throw new Error("read_failed");
  const order = await result.json();
  if (!Array.isArray(order.ids) || order.ids.some((id: unknown) => typeof id !== "string") ||
      typeof order.revision !== "string") throw new Error("invalid_order");
  return order;
}
export async function writeBlogOrder(order: OrderState) {
  const {data: {session}} = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error("Sessão expirada. Entre novamente no painel.");
  const response = await fetch(endpoint, {
    method: "PUT", signal: AbortSignal.timeout(10000),
    headers: {"Content-Type": "application/json", Authorization: "Bearer " + session.access_token},
    body: JSON.stringify(order),
  });
  if (response.status === 409) throw new Error("As matérias ou a ordem mudaram. Feche e abra novamente para recarregar.");
  if (response.status === 401 || response.status === 403) throw new Error("Sua sessão não tem acesso para salvar a ordem.");
  if (!response.ok) throw new Error("Não foi possível salvar a ordem. Tente novamente.");
}
