
export interface ForumPostAuthorDto {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  avatarColor: string;
  username: string | null;
  faculty: string | null;
  major: string | null;
  generation: string | null;
}

export interface ForumPostDto {
  id: string;
  forumId: string;
  forumName: string | null;
  authorId: string;
  title: string;
  content: string;
  callout: string | null;
  coverImageUrl: string | null;
  imageCaption: string | null;
  flair: string | null;
  tags: string[];
  status: string;
  isHighlighted: boolean;
  score: number;
  likesCount: number;
  commentsCount: number;
  repostsCount: number;
  isReposted: boolean;
  isLiked: boolean;
  createdAt: string;
  updatedAt: string;
  author: ForumPostAuthorDto;
}

export interface ToggleForumPostRepostDto {
  isReposted: boolean;
  repostsCount: number;
}

export interface ToggleForumPostLikeDto {
  isLiked: boolean;
  likesCount: number;
  score: number;
}
