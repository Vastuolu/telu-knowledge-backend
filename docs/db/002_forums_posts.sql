-- ==============================================================================
-- Skema Database TelU Knowledge: Forum dan Postingan Forum
-- Berkas: docs/db/002_forums_posts.sql
-- ==============================================================================

-- ==============================================================================
-- 1. Tabel Forums (wadah postingan)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.forums (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'Umum',
    visibility TEXT NOT NULL DEFAULT 'publik',
    avatar_url TEXT,
    avatar_color TEXT NOT NULL DEFAULT '#EA5753',
    banner_url TEXT,
    member_count INT4 NOT NULL DEFAULT 0,
    post_count INT4 NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_forums_name_length CHECK (char_length(btrim(name)) BETWEEN 1 AND 100),
    CONSTRAINT chk_forums_visibility CHECK (visibility IN ('publik', 'terbatas', 'privat')),
    CONSTRAINT chk_forums_member_count CHECK (member_count >= 0),
    CONSTRAINT chk_forums_post_count CHECK (post_count >= 0),
    CONSTRAINT forums_slug_key UNIQUE (slug)
);

COMMENT ON TABLE public.forums IS 'Forum tempat anggota berbagi postingan.';
COMMENT ON COLUMN public.forums.visibility IS 'publik | terbatas | privat.';
COMMENT ON COLUMN public.forums.post_count IS 'Jumlah postingan aktif; disinkronkan saat create/delete post.';

-- ==============================================================================
-- 2. Tabel Forum Posts (postingan di dalam forum)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.forum_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    forum_id UUID NOT NULL REFERENCES public.forums(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    callout TEXT,
    cover_image_url TEXT,
    image_caption TEXT,
    flair TEXT,
    tags TEXT[] NOT NULL DEFAULT '{}',
    status TEXT NOT NULL DEFAULT 'aktif',
    is_highlighted BOOLEAN NOT NULL DEFAULT false,
    score INT4 NOT NULL DEFAULT 0,
    likes_count INT4 NOT NULL DEFAULT 0,
    comments_count INT4 NOT NULL DEFAULT 0,
    reposts_count INT4 NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_forum_posts_title CHECK (char_length(btrim(title)) BETWEEN 1 AND 300),
    CONSTRAINT chk_forum_posts_content CHECK (char_length(btrim(content)) > 0),
    CONSTRAINT chk_forum_posts_caption CHECK (image_caption IS NULL OR char_length(image_caption) <= 200),
    CONSTRAINT chk_forum_posts_tags CHECK (COALESCE(array_length(tags, 1), 0) <= 6),
    CONSTRAINT chk_forum_posts_status CHECK (status IN ('pin', 'aktif', 'terkunci')),
    CONSTRAINT chk_forum_posts_counters CHECK (
        score >= 0 AND likes_count >= 0 AND comments_count >= 0 AND reposts_count >= 0
    )
);

COMMENT ON TABLE public.forum_posts IS 'Postingan buatan anggota di dalam sebuah forum.';
COMMENT ON COLUMN public.forum_posts.forum_id IS 'FK ke forums.id, yaitu forum tempat postingan berada.';
COMMENT ON COLUMN public.forum_posts.status IS 'pin | aktif | terkunci.';
COMMENT ON COLUMN public.forum_posts.tags IS 'Maksimal 6 tag, elemen pertama biasanya dipakai sebagai flair.';

-- ==============================================================================
-- 3. Indeks Performa
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_forums_creator_id
    ON public.forums(creator_id);

CREATE INDEX IF NOT EXISTS idx_forums_created_at
    ON public.forums(created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_forum_posts_forum_created_at
    ON public.forum_posts(forum_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_forum_posts_author_id
    ON public.forum_posts(author_id);

CREATE INDEX IF NOT EXISTS idx_forum_posts_created_at
    ON public.forum_posts(created_at DESC, id DESC);

-- ==============================================================================
-- 4. Trigger Pembaruan Otomatis updated_at
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger AS $$
BEGIN
  new.updated_at = now();
  RETURN new;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_forums_updated_at ON public.forums;
CREATE TRIGGER trg_forums_updated_at
  BEFORE UPDATE ON public.forums
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_forum_posts_updated_at ON public.forum_posts;
CREATE TRIGGER trg_forum_posts_updated_at
  BEFORE UPDATE ON public.forum_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ==============================================================================
-- 5. Row Level Security (RLS) & Policies
-- ==============================================================================
ALTER TABLE public.forums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_posts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Forums are viewable by everyone" ON public.forums;
CREATE POLICY "Forums are viewable by everyone"
    ON public.forums FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can insert own forum" ON public.forums;
CREATE POLICY "Users can insert own forum"
    ON public.forums FOR INSERT
    WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creators can update own forum" ON public.forums;
CREATE POLICY "Creators can update own forum"
    ON public.forums FOR UPDATE
    USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creators can delete own forum" ON public.forums;
CREATE POLICY "Creators can delete own forum"
    ON public.forums FOR DELETE
    USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Forum posts are viewable by everyone" ON public.forum_posts;
CREATE POLICY "Forum posts are viewable by everyone"
    ON public.forum_posts FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Authors can insert own forum posts" ON public.forum_posts;
CREATE POLICY "Authors can insert own forum posts"
    ON public.forum_posts FOR INSERT
    WITH CHECK (auth.uid() = author_id);

DROP POLICY IF EXISTS "Authors can update own forum posts" ON public.forum_posts;
CREATE POLICY "Authors can update own forum posts"
    ON public.forum_posts FOR UPDATE
    USING (auth.uid() = author_id);

DROP POLICY IF EXISTS "Authors can delete own forum posts" ON public.forum_posts;
CREATE POLICY "Authors can delete own forum posts"
    ON public.forum_posts FOR DELETE
    USING (auth.uid() = author_id);

-- ==============================================================================
-- 6. Hak Akses (Permissions & Grants)
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON TABLE public.forums TO authenticated, service_role;
GRANT SELECT ON TABLE public.forums TO anon;

GRANT ALL ON TABLE public.forum_posts TO authenticated, service_role;
GRANT SELECT ON TABLE public.forum_posts TO anon;
