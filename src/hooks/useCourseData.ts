import { useCallback, useEffect, useState } from 'react';
import type { ChapterData, CourseManifest, RefEntry, SearchEntry } from '../types/ocw';

const COURSE_CATALOG = [
  { id: 'structural-estimation', title: '结构估计导论' },
  { id: 'optimal-transport', title: '最优运输理论' },
] as const;

const manifestCache = new Map<string, Promise<CourseManifest>>();
const refsCache = new Map<string, Promise<Record<string, RefEntry>>>();
const searchCache = new Map<string, Promise<SearchEntry[]>>();
const chapterCache = new Map<string, Promise<ChapterData>>();
let allSearchPromise: Promise<SearchEntry[]> | null = null;

export function fetchManifest(courseId = 'structural-estimation'): Promise<CourseManifest> {
  if (!manifestCache.has(courseId)) {
    const p = fetch(`/courses/${courseId}/manifest.json`).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${courseId} manifest`);
      return r.json();
    });
    manifestCache.set(courseId, p);
  }
  return manifestCache.get(courseId)!;
}

export function fetchRefs(courseId = 'structural-estimation'): Promise<Record<string, RefEntry>> {
  if (!refsCache.has(courseId)) {
    const p = fetch(`/courses/${courseId}/refs.json`).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${courseId} cross-references`);
      return r.json();
    });
    refsCache.set(courseId, p);
  }
  return refsCache.get(courseId)!;
}

export function fetchSearchIndex(courseId: string): Promise<SearchEntry[]> {
  if (!searchCache.has(courseId)) {
    const p = fetch(`/courses/${courseId}/search-index.json`).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${courseId} search index`);
      return r.json();
    });
    searchCache.set(courseId, p);
  }
  return searchCache.get(courseId)!;
}

export function fetchAllSearchIndexes(): Promise<SearchEntry[]> {
  if (!allSearchPromise) {
    allSearchPromise = Promise.all(
      COURSE_CATALOG.map(async ({ id, title }) => {
        try {
          const rows = await fetchSearchIndex(id);
          return rows.map((row) => ({ ...row, courseTitle: title }));
        } catch {
          return [];
        }
      })
    ).then((groups) => groups.flat());
  }
  return allSearchPromise;
}

export function fetchChapter(courseId: string, chapterId: string): Promise<ChapterData> {
  const key = `${courseId}/${chapterId}`;
  if (!chapterCache.has(key)) {
    const p = fetch(`/courses/${courseId}/chapters/${chapterId}.json`).then((r) => {
      if (!r.ok) throw new Error(`Failed to load chapter ${chapterId}`);
      return r.json();
    });
    chapterCache.set(key, p);
  }
  return chapterCache.get(key)!;
}

export function useManifest(courseId = 'structural-estimation') {
  const [manifest, setManifest] = useState<CourseManifest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setManifest(null);
    setError(null);
    fetchManifest(courseId)
      .then((m) => {
        if (alive) setManifest(m);
      })
      .catch((err) => {
        if (alive) setError(String(err));
      });
    return () => {
      alive = false;
    };
  }, [courseId]);

  return { manifest, error };
}

export function useProgress(courseId = 'structural-estimation') {
  const storageKey = `sencium.ocw.${courseId}.completed`;
  const [completed, setCompleted] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      setCompleted(raw ? JSON.parse(raw) : {});
    } catch {
      setCompleted({});
    }
  }, [storageKey]);

  const keyFor = (chapterId: string, unitId: string) => `${chapterId}/${unitId}`;

  const isDone = useCallback(
    (chapterId: string, unitId: string) => Boolean(completed[keyFor(chapterId, unitId)]),
    [completed]
  );

  const toggleDone = useCallback(
    (chapterId: string, unitId: string) => {
      const k = keyFor(chapterId, unitId);
      setCompleted((prev) => {
        const next = { ...prev, [k]: !prev[k] };
        if (!next[k]) delete next[k];
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [storageKey]
  );

  const markDone = useCallback(
    (chapterId: string, unitId: string) => {
      const k = keyFor(chapterId, unitId);
      setCompleted((prev) => {
        if (prev[k]) return prev;
        const next = { ...prev, [k]: true };
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    },
    [storageKey]
  );

  return { completed, isDone, toggleDone, markDone };
}
