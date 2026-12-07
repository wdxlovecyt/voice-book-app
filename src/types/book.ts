export type BookSource = {
  book_id: string;
  source: string;
  source_name: string;
  source_url: string;
};

export type BookDetail = {
  source: BookSource;
  title: string;
  author: string | null;
  cover: string | null;
  description: string | null;
  category: string | null;
  status: string | null;
  last_chapter: string | null;
  last_updated: string | null;
};

export type BookChapter = {
  chapter_id: number;
  title: string;
};

export type BookChapterDirectory = {
  source: BookSource;
  total: number;
  items: BookChapter[];
};

export type BookChapterContent = {
  source: BookSource;
  chapter_id: number;
  title: string;
  content: string;
  originSegments: Array<{
    content: string;
    duration: number;
  }>;
  total_chapters: number;
};
