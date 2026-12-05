import { useCallback, useEffect, useState } from 'react';
import type { ChapterData, CourseManifest, RefEntry, SearchEntry } from '../types/ocw';

const BASE_PATH = '/courses/structural-estimation';

let manifestPromise: Promise<CourseManifest> | null = null;
let refsPromise: Promise<Record<string, RefEntry>> | null = null;
let searchPromise: Promise<SearchEntry[]> | null = null;
const chapterCache = new Map<string, Promise<ChapterData>>();

export function fetchManifest(): Promise<CourseManifest> {
  if (!manifestPromise) {
    manifestPromise = fetch(`${BASE_PATH}/manifest.json`).then((r) => {
      if (!r.ok) throw new Error('Failed to load course manifest');
      return r.json();
    });
  }
  return manifestPromise;
}

export function fetchRefs(): Promise<Record<string, RefEntry>> {
  if (!refsPromise) {
    refsPromise = fetch(`${BASE_PATH}/refs.json`).then((r) => {
      if (!r.ok) throw new Error('Failed to load cross-references');
      return r.json();
    });
  }
  return refsPromise;
}

export function fetchSearchIndex(): Promise<SearchEntry[]> {
  if (!searchPromise) {
    searchPromise = fetch(`${BASE_PATH}/search-index.json`).then((r) => {
      if (!r.ok) throw new Error('Failed to load search index');
      return r.json();
    });
  }
  return searchPromise;
}

export function fetchChapter(chapterId: string): Promise<ChapterData> {
  if (!chapterCache.has(chapterId)) {
    const p = fetch(`${BASE_PATH}/chapters/${chapterId}.json`).then((r) => {
      if (!r.ok) throw new Error(`Failed to load chapter ${chapterId}`);
      return r.json();
    });
    chapterCache.set(chapterId, p);
  }
  return chapterCache.get(chapterId)!;
}

export function useManifest() {
  const [manifest, setManifest] = useState<CourseManifest | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetchManifest()
      .then((m) => {
        if (alive) setManifest(m);
      })
      .catch((err) => {
        if (alive) setError(String(err));
      });
    return () => {
      alive = false;
    };
  }, []);

  return { manifest, error };
}

export function useProgress(courseId = 'structural-estimation') {
  const storageKey = `sencium.ocw.${courseId}.completed`;
  const [completed, setCompleted] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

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
