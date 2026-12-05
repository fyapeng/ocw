export type UnitKind = 'overview' | 'section' | 'code' | 'summary';

export interface SubsectionItem {
  id: string;
  number: string;
  title: string;
}

export interface UnitSummary {
  id: string;
  number: string;
  title: string;
  isAdvanced: boolean;
  kind: UnitKind;
}

export interface ChapterUnit extends UnitSummary {
  subsections: SubsectionItem[];
  html: string;
}

export interface LabFile {
  name: string;
  path: string;
  code: string;
}

export interface ChapterData {
  id: string;
  partId: string;
  partTitle: string;
  volume: string;
  numberLabel: string;
  shortLabel: string;
  title: string;
  fullTitle: string;
  pdfUrl: string;
  objectives: string[];
  prerequisitesHtml: string;
  readingGuideHtml: string;
  units: ChapterUnit[];
  labs: {
    python: LabFile[];
    julia?: LabFile[];
    certificates?: LabFile[];
  };
}

export interface ManifestChapter {
  id: string;
  partId: string;
  partTitle: string;
  volume: string;
  numberLabel: string;
  shortLabel: string;
  title: string;
  fullTitle: string;
  pdfUrl: string;
  hasLabs: boolean;
  units: UnitSummary[];
}

export interface ManifestPart {
  id: string;
  volume: string;
  title: string;
  chapters: string[];
}

export interface ReadingPathway {
  id: string;
  label: string;
  summary: string;
  chapters: string[];
}

export interface CourseManifest {
  courseId: string;
  title: string;
  subtitle: string;
  version: string;
  codeVersion: string;
  textbookPdfUrl: string;
  codeZipUrl: string;
  parts: ManifestPart[];
  chapters: ManifestChapter[];
  pathways: ReadingPathway[];
}

export interface RefEntry {
  label: string;
  kind: string;
  number: string;
  badge: string;
  title: string;
  chapterId?: string;
  chapterTitle: string;
  unitId?: string;
  anchorId?: string;
  href: string;
  previewHtml: string;
}

export interface SearchEntry {
  kind: 'chapter' | 'section' | 'theorem';
  badge: string;
  title: string;
  chapterId?: string;
  chapterTitle?: string;
  courseTitle?: string;
  href: string;
}
