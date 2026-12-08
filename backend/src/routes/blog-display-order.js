import express from "express";

export function createBlogDisplayOrderRouter(db, requireAuth) {
  const router = express.Router();
  const key = "SELECT revision, ordered_ids FROM blog_display_order WHERE id = 1";
  const state = row => ({
    revision: String(row.revision),
    ids: Array.isArray(row.ordered_ids) ? row.ordered_ids : JSON.parse(row.ordered_ids)
  });
  const published = "SELECT id FROM blog_posts WHERE status = 'published'";
  router.get("/blog-display-order", async (_req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const [[row]] = await db.query(key);
      if (!row) return res.sendStatus(503);
      const current = state(row);
      const [rows] = await db.query(published);
      const visible = new Set(rows.map(item => String(item.id)));
      res.json({revision: current.revision, ids: current.ids.filter(id => visible.has(id))});
    } catch (err) {
      console.error("blog display order read failed", err.code || err.name);
      res.sendStatus(503);
    }
  });
  router.put("/blog-display-order", requireAuth, async (req, res) => {
    let conn;
    try {
      const [roles] = await db.execute(
        "SELECT 1 FROM system_users u JOIN user_roles r ON r.user_id = u.public_id WHERE u.id = ? AND u.public_id = ? AND u.active = 1 AND r.role IN ('admin', 'desenvolvedor') LIMIT 1",
        [req.user.systemId ?? null, req.user.id ?? null]);
      if (!roles.length) return res.sendStatus(403);
      const {ids, revision} = req.body ?? {};
      if (typeof revision !== "string" || !/^\d{1,20}$/.test(revision) || !Array.isArray(ids) ||
          ids.length > 10000 || ids.some(id => typeof id !== "string" || !id || id.length > 100) ||
          new Set(ids).size !== ids.length) return res.sendStatus(400);
      conn = await db.getConnection();
      await conn.beginTransaction();
      const [[row]] = await conn.query(key + " FOR UPDATE");
      const [rows] = await conn.query(published + " FOR UPDATE");
      const currentIds = new Set(rows.map(item => String(item.id)));
      if (!row || state(row).revision !== revision || ids.length !== currentIds.size ||
          ids.some(id => !currentIds.has(id))) {
        await conn.rollback();
        return res.status(409).json({error: "order_changed"});
      }
      await conn.execute("UPDATE blog_display_order SET ordered_ids = ?, revision = revision + 1 WHERE id = 1", [JSON.stringify(ids)]);
      await conn.commit();
      res.json({ids, revision: String(BigInt(revision) + 1n)});
    } catch (err) {
      if (conn) await conn.rollback().catch(() => {});
      console.error("blog display order write failed", err.code || err.name);
      res.sendStatus(503);
    } finally { conn?.release(); }
  });
  return router;
}
