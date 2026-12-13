-- ==============================================================================
-- Skema Database TelU Knowledge: Interaksi Artikel, Forum, Post Forum, dan Follow
-- Berkas: docs/db/003_interactions.sql
-- ==============================================================================

-- ==============================================================================
-- 1. Tabel Article Bookmarks (Save / Unsave Article)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.article_bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_article_bookmarks_article_user UNIQUE (article_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_article_bookmarks_article_id
    ON public.article_bookmarks(article_id);

CREATE INDEX IF NOT EXISTS idx_article_bookmarks_user_id
    ON public.article_bookmarks(user_id);

-- ==============================================================================
-- 2. Tabel Article Likes (Like / Unlike Article)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.article_likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_article_likes_article_user UNIQUE (article_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_article_likes_article_id
    ON public.article_likes(article_id);

CREATE INDEX IF NOT EXISTS idx_article_likes_user_id
    ON public.article_likes(user_id);

-- ==============================================================================
-- 3. Tabel Article Reposts (Repost / Unrepost Article)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.article_reposts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_article_reposts_article_user UNIQUE (article_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_article_reposts_article_id
    ON public.article_reposts(article_id);

CREATE INDEX IF NOT EXISTS idx_article_reposts_user_id
    ON public.article_reposts(user_id);

-- ==============================================================================
-- 4. Tabel Forum Post Likes (Like / Unlike Forum Post)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.forum_post_likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_forum_post_likes_post_user UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_forum_post_likes_post_id
    ON public.forum_post_likes(post_id);

CREATE INDEX IF NOT EXISTS idx_forum_post_likes_user_id
    ON public.forum_post_likes(user_id);

-- ==============================================================================
-- 5. Tabel Forum Post Reposts (Repost / Unrepost Forum Post)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.forum_post_reposts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.forum_posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_forum_post_reposts_post_user UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_forum_post_reposts_post_id
    ON public.forum_post_reposts(post_id);

CREATE INDEX IF NOT EXISTS idx_forum_post_reposts_user_id
    ON public.forum_post_reposts(user_id);

-- ==============================================================================
-- 6. Tabel Forum Members (Join / Unjoin Forum)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.forum_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    forum_id UUID NOT NULL REFERENCES public.forums(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'member',
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_forum_members_forum_user UNIQUE (forum_id, user_id),
    CONSTRAINT chk_forum_members_role CHECK (role IN ('owner', 'moderator', 'member'))
);

CREATE INDEX IF NOT EXISTS idx_forum_members_forum_id
    ON public.forum_members(forum_id);

CREATE INDEX IF NOT EXISTS idx_forum_members_user_id
    ON public.forum_members(user_id);

-- ==============================================================================
-- 7. Tabel Follows (Following / Unfollow People)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS public.follows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_follows_follower_following UNIQUE (follower_id, following_id),
    CONSTRAINT chk_follows_no_self CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS idx_follows_follower_id
    ON public.follows(follower_id);

CREATE INDEX IF NOT EXISTS idx_follows_following_id
    ON public.follows(following_id);

-- ==============================================================================
-- 8. Row Level Security (RLS) & Policies
-- ==============================================================================
ALTER TABLE public.article_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_reposts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_post_reposts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.forum_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

-- Article Bookmarks
DROP POLICY IF EXISTS "Users can view own article bookmarks" ON public.article_bookmarks;
CREATE POLICY "Users can view own article bookmarks"
    ON public.article_bookmarks FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own article bookmarks" ON public.article_bookmarks;
CREATE POLICY "Users can insert own article bookmarks"
    ON public.article_bookmarks FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own article bookmarks" ON public.article_bookmarks;
CREATE POLICY "Users can delete own article bookmarks"
    ON public.article_bookmarks FOR DELETE
    USING (auth.uid() = user_id);

-- Article Likes
DROP POLICY IF EXISTS "Article likes are viewable by everyone" ON public.article_likes;
CREATE POLICY "Article likes are viewable by everyone"
    ON public.article_likes FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can insert own article likes" ON public.article_likes;
CREATE POLICY "Users can insert own article likes"
    ON public.article_likes FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own article likes" ON public.article_likes;
CREATE POLICY "Users can delete own article likes"
    ON public.article_likes FOR DELETE
    USING (auth.uid() = user_id);

-- Article Reposts
DROP POLICY IF EXISTS "Article reposts are viewable by everyone" ON public.article_reposts;
CREATE POLICY "Article reposts are viewable by everyone"
    ON public.article_reposts FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can insert own article reposts" ON public.article_reposts;
CREATE POLICY "Users can insert own article reposts"
    ON public.article_reposts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own article reposts" ON public.article_reposts;
CREATE POLICY "Users can delete own article reposts"
    ON public.article_reposts FOR DELETE
    USING (auth.uid() = user_id);

-- Forum Post Likes
DROP POLICY IF EXISTS "Forum post likes are viewable by everyone" ON public.forum_post_likes;
CREATE POLICY "Forum post likes are viewable by everyone"
    ON public.forum_post_likes FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can insert own forum post likes" ON public.forum_post_likes;
CREATE POLICY "Users can insert own forum post likes"
    ON public.forum_post_likes FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own forum post likes" ON public.forum_post_likes;
CREATE POLICY "Users can delete own forum post likes"
    ON public.forum_post_likes FOR DELETE
    USING (auth.uid() = user_id);

-- Forum Post Reposts
DROP POLICY IF EXISTS "Forum post reposts are viewable by everyone" ON public.forum_post_reposts;
CREATE POLICY "Forum post reposts are viewable by everyone"
    ON public.forum_post_reposts FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can insert own forum post reposts" ON public.forum_post_reposts;
CREATE POLICY "Users can insert own forum post reposts"
    ON public.forum_post_reposts FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own forum post reposts" ON public.forum_post_reposts;
CREATE POLICY "Users can delete own forum post reposts"
    ON public.forum_post_reposts FOR DELETE
    USING (auth.uid() = user_id);

-- Forum Members
DROP POLICY IF EXISTS "Forum members are viewable by everyone" ON public.forum_members;
CREATE POLICY "Forum members are viewable by everyone"
    ON public.forum_members FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can join forums" ON public.forum_members;
CREATE POLICY "Users can join forums"
    ON public.forum_members FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can leave forums" ON public.forum_members;
CREATE POLICY "Users can leave forums"
    ON public.forum_members FOR DELETE
    USING (auth.uid() = user_id);

-- Follows
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
CREATE POLICY "Follows are viewable by everyone"
    ON public.follows FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can follow others" ON public.follows;
CREATE POLICY "Users can follow others"
    ON public.follows FOR INSERT
    WITH CHECK (auth.uid() = follower_id AND follower_id <> following_id);

DROP POLICY IF EXISTS "Users can unfollow others" ON public.follows;
CREATE POLICY "Users can unfollow others"
    ON public.follows FOR DELETE
    USING (auth.uid() = follower_id);

-- ==============================================================================
-- 9. Hak Akses (Permissions & Grants)
-- ==============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL ON TABLE public.article_bookmarks TO authenticated, service_role;

GRANT ALL ON TABLE public.article_likes TO authenticated, service_role;
GRANT SELECT ON TABLE public.article_likes TO anon;

GRANT ALL ON TABLE public.article_reposts TO authenticated, service_role;
GRANT SELECT ON TABLE public.article_reposts TO anon;

GRANT ALL ON TABLE public.forum_post_likes TO authenticated, service_role;
GRANT SELECT ON TABLE public.forum_post_likes TO anon;

GRANT ALL ON TABLE public.forum_post_reposts TO authenticated, service_role;
GRANT SELECT ON TABLE public.forum_post_reposts TO anon;

GRANT ALL ON TABLE public.forum_members TO authenticated, service_role;
GRANT SELECT ON TABLE public.forum_members TO anon;

GRANT ALL ON TABLE public.follows TO authenticated, service_role;
GRANT SELECT ON TABLE public.follows TO anon;
