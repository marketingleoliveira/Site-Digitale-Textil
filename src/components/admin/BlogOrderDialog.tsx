import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, ListOrdered } from "lucide-react";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { readBlogOrder, sortBlogEntries, writeBlogOrder } from "@/lib/blogDisplayOrder";
import { toast } from "sonner";

type Post = { id: string; title: string; published_at: string | null };
const date = new Intl.DateTimeFormat("pt-BR", {dateStyle: "short", timeZone: "America/Sao_Paulo"});

function OrderRow({post, position, count, move, locked}: {
  post: Post; position: number; count: number; move: (to: number) => void; locked: boolean;
}) {
  const {attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging} =
    useSortable({id: post.id, disabled: locked});
  return (
    <li ref={setNodeRef} style={{transform: CSS.Transform.toString(transform), transition}}
        className={"relative flex items-center gap-2 rounded-lg border bg-background px-2 py-2 sm:px-3 " + (isDragging ? "z-10 shadow-lg ring-1 ring-primary" : "")}>
      <Button ref={setActivatorNodeRef} size="icon" variant="ghost" type="button" className="shrink-0 touch-none cursor-grab"
        {...attributes} {...listeners} disabled={locked} aria-label={"Arrastar " + post.title}><GripVertical className="h-4 w-4" /></Button>
      <span className="min-w-6 text-center text-xs tabular-nums text-muted-foreground">{position + 1}</span>
      <div className="flex-1 min-w-0">
        <p className="break-words text-sm font-medium">{post.title}</p>
        <p className="text-xs text-muted-foreground">{post.published_at && Number.isFinite(Date.parse(post.published_at)) ? "Publicado em " + date.format(new Date(post.published_at)) : "Sem data de publicação"}</p>
      </div>
      <div className="flex shrink-0">
        <Button size="icon" variant="ghost" className="w-8 sm:w-10" type="button" disabled={locked || position === 0} onClick={() => move(position - 1)} aria-label={"Subir " + post.title}><ArrowUp className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" className="w-8 sm:w-10" type="button" disabled={locked || position === count - 1} onClick={() => move(position + 1)} aria-label={"Descer " + post.title}><ArrowDown className="h-4 w-4" /></Button>
      </div>
    </li>
  );
}

export function BlogOrderDialog() {
  const [open, setOpen] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [initial, setInitial] = useState("");
  const [revision, setRevision] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const generation = useRef(0);
  const savingRef = useRef(false);
  const sensors = useSensors(
    useSensor(PointerSensor, {activationConstraint: {distance: 5}}),
    useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}));
  const ids = posts.map(post => post.id);
  const dirty = JSON.stringify(ids) !== initial;

  async function load() {
    const current = ++generation.current;
    setPosts([]); setInitial(""); setRevision(""); setProblem(""); setLoading(true);
    try {
      const [order, published] = await Promise.all([
        readBlogOrder(),
        supabase.from("blog_posts").select("id, title, published_at").eq("status", "published"),
      ]);
      if (published.error) throw published.error;
      if (current !== generation.current) return;
      const ordered = sortBlogEntries((published.data || []) as Post[], order.ids);
      setPosts(ordered); setInitial(JSON.stringify(ordered.map(post => post.id))); setRevision(order.revision);
    } catch {
      if (current === generation.current) setProblem("Não foi possível carregar a ordem das matérias.");
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }
  async function save() {
    if (savingRef.current || !dirty || !revision) return;
    savingRef.current = true; setSaving(true); setProblem("");
    try {
      await writeBlogOrder({ids, revision});
      toast.success("Ordem das matérias salva.");
      setOpen(false);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "Não foi possível salvar a ordem.");
    } finally { savingRef.current = false; setSaving(false); }
  }

  return (
    <Dialog open={open} onOpenChange={next => {
      if (savingRef.current) return;
      setOpen(next);
      if (next) void load(); else generation.current++;
    }}>
      <DialogTrigger asChild><Button variant="outline"><ListOrdered className="mr-2 h-4 w-4" />Reordenar matérias</Button></DialogTrigger>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-2xl rounded-xl overflow-y-auto max-h-[90dvh] p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Reordenar matérias</DialogTitle>
          <DialogDescription>Arraste ou use as setas. A primeira da lista aparece primeiro no Blog. Datas e status não mudam.</DialogDescription>
        </DialogHeader>
        {problem && <div role="alert" className="rounded-lg border border-destructive/30 p-3 text-sm text-destructive">{problem}</div>}
        {loading ? <p role="status" className="text-sm text-muted-foreground">Carregando matérias publicadas…</p> :
          revision && posts.length ? <>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({active, over}) => {
              if (!over || active.id === over.id || savingRef.current) return;
              setPosts(items => {
                const from = items.findIndex(item => item.id === active.id);
                const to = items.findIndex(item => item.id === over.id);
                return from < 0 || to < 0 ? items : arrayMove(items, from, to);
              });
            }}>
              <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                <ol aria-label="Ordem das matérias" className="space-y-2 overflow-y-auto max-h-[52dvh] overscroll-contain px-1 py-1">
                  {posts.map((post, index) => <OrderRow key={post.id} post={post} position={index} count={posts.length} locked={saving} move={to => {
                    if (!savingRef.current && to >= 0 && to < posts.length) setPosts(items => arrayMove(items, index, to));
                  }} />)}
                </ol>
              </SortableContext>
            </DndContext>
            <p className="text-xs text-muted-foreground">Novas matérias entram ao fim da ordem personalizada.</p>
          </> : !problem && <p className="text-sm text-muted-foreground">Nenhuma matéria publicada.</p>}
        <DialogFooter className="gap-2">
          {!revision && problem && <Button type="button" variant="outline" onClick={() => void load()}>Tentar novamente</Button>}
          <Button type="button" variant="outline" disabled={saving} onClick={() => {generation.current++; setOpen(false);}}>Cancelar</Button>
          <Button type="button" disabled={!dirty || saving || loading || !revision || posts.length < 2} onClick={() => void save()}>{saving ? "Salvando…" : "Salvar ordem"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
