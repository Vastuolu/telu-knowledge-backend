-- ==============================================================================
-- Skema Database TelU Knowledge: Komentar, repost, dan keanggotaan forum
-- Berkas: docs/db/004_comments_reposts_joined_forums.sql
-- ==============================================================================

-- ==============================================================================
-- 1. Komentar Artikel
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.article_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.article_comments(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_article_comments_content_length
        CHECK (char_length(btrim(content)) BETWEEN 1 AND 1000)
);

CREATE INDEX IF NOT EXISTS idx_article_comments_article_created_at
    ON public.article_comments(article_id, created_at);

CREATE INDEX IF NOT EXISTS idx_article_comments_parent_id
    ON public.article_comments(parent_id);

CREATE INDEX IF NOT EXISTS idx_article_comments_author_id
    ON public.article_comments(author_id);

ALTER TABLE public.article_comments ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 2. Repost Artikel
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.article_reposts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT article_reposts_article_user_key UNIQUE (article_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_article_reposts_user_created_at
    ON public.article_reposts(user_id, created_at DESC);

ALTER TABLE public.article_reposts ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 3. Keanggotaan Forum
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.forum_members (
    forum_id UUID NOT NULL REFERENCES public.forums(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT forum_members_pkey PRIMARY KEY (forum_id, user_id),
    CONSTRAINT chk_forum_members_role CHECK (role IN ('owner', 'moderator', 'member'))
);

CREATE INDEX IF NOT EXISTS idx_forum_members_user_joined_at
    ON public.forum_members(user_id, joined_at DESC);

ALTER TABLE public.forum_members ENABLE ROW LEVEL SECURITY;

-- The NestJS backend accesses these tables through its Supabase service-role client.
GRANT ALL ON TABLE public.article_comments TO service_role;
GRANT ALL ON TABLE public.article_reposts TO service_role;
GRANT ALL ON TABLE public.forum_members TO service_role;

NOTIFY pgrst, 'reload schema';
