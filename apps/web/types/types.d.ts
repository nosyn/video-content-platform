type VideoMeta = {
  id: string;
  originalName: string;
  filename: string;
  size: number;
  createdAt: string;
  thumbnailUrl?: string;
  status?: string;
  hlsPath?: string;
  views?: number;
};

type VideoItem = {
  id: string;
  originalName: string;
  thumbnailUrl?: string;
  status: string;
  owner?: User;
};

type User = {
  id: string;
  email: string;
  name: string;
};

type LoginResult = {
  token: string;
};

type CommentItem = {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; name: string | null; email: string };
};

type CommentItem = {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; name: string | null; email: string };
};
