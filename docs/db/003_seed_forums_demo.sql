-- ==============================================================================
-- Seed Demo: 6 Forum Awal
-- Berkas: docs/db/003_seed_forums_demo.sql
--
-- Tujuan: mengisi tabel `forums` dengan 6 forum yang ID dan slug-nya SAMA dengan
-- data komunitas mock frontend (mock/mock_data.seed.json). Dengan begitu halaman
-- komunitas yang sudah ada (/communities/gamedev-telu, dst.) bisa membuat dan
-- membaca postingan nyata lewat backend.
--
-- Catatan:
-- - `creator_id` diambil dari profil pertama yang ada di DB agar FK terpenuhi.
-- - `post_count` diset 0 karena tabel forum_posts memang kosong. Backend akan
--   menaikkan/menurunkan angka ini otomatis saat post dibuat/dihapus.
-- - `member_count` mengikuti angka demo seed mock supaya tampilan tidak nol.
-- - Idempoten: `ON CONFLICT DO NOTHING` membuat skrip aman dijalankan ulang.
--
-- Jalankan:
--   npx prisma db execute --file docs/db/003_seed_forums_demo.sql
-- ==============================================================================

WITH owner AS (
    SELECT id FROM public.profiles ORDER BY created_at LIMIT 1
)
INSERT INTO public.forums (
    id, creator_id, name, slug, description, category, visibility,
    avatar_url, avatar_color, banner_url, member_count, post_count,
    created_at, updated_at
)
SELECT
    v.id::uuid,
    owner.id,
    v.name,
    v.slug,
    v.description,
    v.category,
    v.visibility,
    NULL,
    v.avatar_color,
    v.banner_url,
    v.member_count,
    0,
    v.created_at::timestamptz,
    v.created_at::timestamptz
FROM owner,
    (VALUES
        (
            '40000000-0000-4000-8000-000000000001',
            'Game Dev +++',
            'gamedev-telu',
            'Wadah bertukar pikiran seputar game engine, mekanik gameplay, pixel art, dan proyek indie mahasiswa Telkom University.',
            'Teknologi',
            'publik',
            '#EA5753',
            '/images/persona-c4.jpg',
            128000,
            '2024-08-01T00:00:00Z'
        ),
        (
            '40000000-0000-4000-8000-000000000002',
            'Software Engineering Tel-U',
            'se-telu',
            'Ruang diskusi arsitektur perangkat lunak, clean code, agile sprint, design patterns, dan review tugas besar.',
            'Akademik',
            'publik',
            '#0A3AB5',
            '/images/repost-cover.png',
            95000,
            '2024-08-05T00:00:00Z'
        ),
        (
            '40000000-0000-4000-8000-000000000003',
            'Kuliner Telkom Bandung',
            'kuliner-telkom',
            'Rekomendasi tempat makan murah, enak, dan nyaman buat nongkrong atau nugas sekitaran Buah Batu & Dayeuhkolot.',
            'Kuliner',
            'publik',
            '#D97706',
            '/images/repost-cover.png',
            145000,
            '2024-08-10T00:00:00Z'
        ),
        (
            '40000000-0000-4000-8000-000000000004',
            'UI/UX & Product Design',
            'uiux-telu',
            'Bedah desain aplikasi, design system Figma, case study portofolio, dan uji usability antarmuka kampus.',
            'Desain',
            'publik',
            '#7C3AED',
            '/images/persona-c4.jpg',
            62000,
            '2024-08-15T00:00:00Z'
        ),
        (
            '40000000-0000-4000-8000-000000000005',
            'Wisata & Jelajah Bandung',
            'wisata-telkom',
            'Komunitas jalan-jalan, rekomendasi spot healing akhir pekan, dan fotografi lanskap sekitar Bandung Raya.',
            'Hobi',
            'publik',
            '#059669',
            '/images/repost-cover.png',
            38000,
            '2024-08-20T00:00:00Z'
        ),
        (
            '40000000-0000-4000-8000-000000000006',
            'Riset & Karya Ilmiah Informatika',
            'riset-informatika',
            'Kelompok diskusi privat pra-sidang, telaah paper konferensi IEEE/ACM, dan review instrumen pengujian skripsi.',
            'Akademik',
            'privat',
            '#E11D48',
            '/images/persona-c4.jpg',
            1500,
            '2024-08-25T00:00:00Z'
        )
    ) AS v(
        id, name, slug, description, category, visibility,
        avatar_color, banner_url, member_count, created_at
    )
ON CONFLICT DO NOTHING;
