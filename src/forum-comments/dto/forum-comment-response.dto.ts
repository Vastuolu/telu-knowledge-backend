export interface ForumCommentDto {
  id: string;
  postId: string;
  authorId: string;
  parentId: string | null;
  content: string;
  score: number;
  userVote: 1 | -1 | 0;
  createdAt: string;
  updatedAt: string;
  author: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    avatarColor: string;
    username: string | null;
  };
}