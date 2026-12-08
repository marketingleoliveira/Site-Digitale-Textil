import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { readBlogOrder, sortBlogEntries } from "@/lib/blogDisplayOrder";
import { SEO } from "@/components/SEO";
import { ImageIcon, ListFilter } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/contexts/LanguageContext";

interface Post {
  id: string;
  title: string;
  slug: string;
  featured_image: string | null;
  published_at: string | null;
  created_at: string;
}

const Blog = () => {
  const { t, language } = useLanguage();

  const [posts, setPosts] = useState<Post[]>([]);
  const [siteOrder, setSiteOrder] = useState<string[]>([]);
  const [sortMode, setSortMode] = useState<"site" | "recent">("site");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const labels = {
    pt: {
      published: "Publicado em",
      noDate: "Data de publicação não informada",
      error: "Não foi possível carregar as matérias.",
      retry: "Tentar novamente",
      sort: "Ordenar por", siteOrder: "Ordem do site", recent: "Mais recentes",
    },
    es: {
      published: "Publicado el",
      noDate: "Fecha de publicación no disponible",
      error: "No se pudieron cargar los artículos.",
      retry: "Intentar nuevamente",
      sort: "Ordenar por", siteOrder: "Orden del sitio", recent: "Más recientes",
    },
    en: {
      published: "Published on",
      noDate: "Publication date unavailable",
      error: "Unable to load articles.",
      retry: "Try again",
      sort: "Sort by", siteOrder: "Site order", recent: "Most recent",
    },
  };

  const copy = labels[language] || labels.pt;

  const fetchPosts = async () => {
    setLoading(true);
    setError(false);

    try {
      const orderRequest = readBlogOrder().catch(() => null);
      const { data, error: queryError } = await supabase
        .from("blog_posts")
        .select(
          "id, title, slug, featured_image, published_at, created_at"
        )
        .eq("status", "published")
        .order("published_at", { ascending: false });

      if (queryError) throw queryError;

      const order = await orderRequest;
      setSiteOrder(order?.ids ?? []);
      setPosts(data || []);
    } catch {
      setPosts([]);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPosts();
  }, []);

  const orderedPosts = sortBlogEntries(posts, sortMode === "site" ? siteOrder : []);

  const formatDate = (date: string) => {
    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "";

    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "America/Sao_Paulo",
    }).format(parsed);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <SEO
        title="Blog Digitale Têxtil – Saúde e Bem-Estar"
        description="Conteúdos da Digitale Têxtil sobre saúde, bem-estar, atividade física, hábitos saudáveis e qualidade de vida."
        keywords="bem-estar, saúde, qualidade de vida, atividade física, yoga, pilates, hábitos saudáveis, Digitale Têxtil"
      />

      <main>
        {/* Cabecalho da pagina */}
        <section className="pt-12 pb-8 md:pt-16 md:pb-10">
          <div className="container mx-auto px-4 md:px-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center"
            >
              <p className="text-muted-foreground text-base max-w-2xl mx-auto">
                {({
                pt: "Informação e inspiração para uma vida em movimento.",
                es: "Inspiración, consejos y contenidos sobre salud, bienestar y calidad de vida para transformar tu rutina.",
                en: "Inspiration, tips and insights on health, well-being and quality of life to transform your daily routine."
              }[language])}
              </p>
            </motion.div>
          </div>
        </section>

        {/* Listagem de materias */}
        <section className="pb-16 md:pb-20">
          <div className="container mx-auto px-4 md:px-6">

            {!loading && !error && posts.length > 1 && (
              <div className="mb-4 flex flex-wrap items-center justify-end gap-2.5 text-sm sm:mb-5">
                <label htmlFor="blog-sort" className="text-muted-foreground">{copy.sort}</label>
                <Select value={sortMode} onValueChange={(value) => {
                  if (value === "site" || value === "recent") setSortMode(value);
                }}>
                  <SelectTrigger id="blog-sort" className="h-9 w-auto min-w-40 gap-2 rounded-lg bg-background">
                    <ListFilter aria-hidden="true" className="h-4 w-4 text-accent" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent align="end">
                    <SelectItem value="site">{copy.siteOrder}</SelectItem>
                    <SelectItem value="recent">{copy.recent}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-x-6 gap-y-8">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <div key={i}>
                    <div className="border border-border rounded-lg overflow-hidden">
                      <Skeleton className="aspect-[16/10] w-full" />

                      <div className="p-5 space-y-3">
                        <Skeleton className="h-5 w-full" />
                        <Skeleton className="h-5 w-3/4" />
                      </div>
                    </div>

                    <Skeleton className="h-3 w-32 mt-3" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="text-center py-16">
                <p className="text-muted-foreground mb-4">
                  {copy.error}
                </p>

                <button
                  onClick={() => void fetchPosts()}
                  className="btn-primary"
                >
                  {copy.retry}
                </button>
              </div>
            ) : posts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-x-6 gap-y-8">

                {orderedPosts.map((post, index) => (
                  <motion.article
                    key={post.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      delay: Math.min(index * 0.04, 0.3)
                    }}
                    className="flex flex-col min-w-0"
                  >

                    {/* Card clicavel */}
                    <Link
                      to={`/blog/${post.slug}`}
                      className="group flex flex-col flex-1 bg-background border border-border rounded-lg overflow-hidden hover:border-accent/50 hover:shadow-md transition-all duration-300"
                    >

                      {/* Capa original */}
                      <div className="aspect-[16/10] overflow-hidden bg-muted">
                        {post.featured_image ? (
                          <img
                            src={post.featured_image}
                            alt={post.title}
                            loading={index < 3 ? "eager" : "lazy"}
                            decoding="async"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                            <ImageIcon className="h-10 w-10" />
                          </div>
                        )}
                      </div>

                      {/* Titulo dentro da borda */}
                      <div className="p-4 md:p-5 flex-1">
                        <h2 className="text-base md:text-lg font-semibold leading-snug text-foreground group-hover:text-accent transition-colors">
                          {post.title}
                        </h2>

                        <span className="inline-flex items-center gap-2 mt-4 text-sm font-semibold text-accent">
                          {t("blog.readMore")}
                          <svg
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M5 12h14" />
                            <path d="m12 5 7 7-7 7" />
                          </svg>
                        </span>
                      </div>

                    </Link>

                    {/* Data fora da borda do card */}
                    <div className="mt-2.5 px-0.5 text-xs text-muted-foreground">
                      {post.published_at && formatDate(post.published_at) ? (
                        <time dateTime={post.published_at}>
                          {copy.published}{" "}
                          {formatDate(post.published_at)}
                        </time>
                      ) : (
                        <span>{copy.noDate}</span>
                      )}
                    </div>

                  </motion.article>
                ))}

              </div>
            ) : (
              <div className="text-center py-16">
                <p className="text-muted-foreground">
                  {t("blog.noResults")}
                </p>
              </div>
            )}

          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Blog;
