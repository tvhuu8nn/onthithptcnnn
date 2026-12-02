import { SavedScoreboardSnapshot, StudentSubmission } from '../types/submission';
import { authService } from './authService';
import { calculateClassStats } from './submissionService';
import {
  subscribeRealtimeEvent,
  notifyLocalDomainChange,
} from './realtimeSyncService';

const SAVED_SCOREBOARDS_STORAGE_PREFIX = 'agritech_saved_scoreboards_db_';

function normalizeOwnerKey(raw?: string | null): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

function getCurrentOwnerKey(): string {
  return normalizeOwnerKey(authService.getCurrentUser()?.username);
}

function getScopedStorageKey(ownerKey: string): string {
  return `${SAVED_SCOREBOARDS_STORAGE_PREFIX}${normalizeOwnerKey(ownerKey)}`;
}

function filterSnapshotsForOwner(
  list: SavedScoreboardSnapshot[],
  ownerKey: string
): SavedScoreboardSnapshot[] {
  const norm = normalizeOwnerKey(ownerKey);
  if (!norm) return [];
  return (list || [])
    .filter((item) => item && item.id && normalizeOwnerKey(item.ownerUsername) === norm)
    .sort((a, b) => new Date(b.savedAt || 0).getTime() - new Date(a.savedAt || 0).getTime());
}

function writeScopedCache(ownerKey: string, list: SavedScoreboardSnapshot[]): void {
  if (typeof window === 'undefined' || !ownerKey) return;
  try {
    localStorage.setItem(getScopedStorageKey(ownerKey), JSON.stringify(list));
  } catch {
    // Fallback if quota exceeded: store without heavy examPaper payloads in local cache (full copy remains on server)
    try {
      const compact = list.map((snap) => ({
        ...snap,
        submissions: (snap.submissions || []).map(({ examPaper: _omit, ...rest }) => rest),
      }));
      localStorage.setItem(getScopedStorageKey(ownerKey), JSON.stringify(compact));
    } catch {}
  }
}

export function getLocalSavedScoreboards(): SavedScoreboardSnapshot[] {
  if (typeof window === 'undefined') return [];
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) return [];
  try {
    const raw = localStorage.getItem(getScopedStorageKey(ownerKey));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return filterSnapshotsForOwner(parsed, ownerKey);
  } catch {
    return [];
  }
}

export async function fetchSavedScoreboards(force = false): Promise<SavedScoreboardSnapshot[]> {
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) return [];

  try {
    const res = await fetch(
      `/api/saved-scoreboards?__storage_access_granted=1&_t=${Date.now()}${force ? '&force=1' : ''}`,
      {
        headers: authService.getAuthHeaders({ Accept: 'application/json' }),
        cache: 'no-store',
      }
    );
    if (res.ok) {
      const payload = await res.json().catch(() => null);
      if (payload?.success && Array.isArray(payload.data)) {
        const scoped = filterSnapshotsForOwner(payload.data, ownerKey);
        writeScopedCache(ownerKey, scoped);
        return scoped;
      }
    }
  } catch (err) {
    console.warn('Notice: Could not fetch saved scoreboards from server, using local cache:', err);
  }

  return getLocalSavedScoreboards();
}

export async function saveScoreboardSnapshot(input: {
  title: string;
  note?: string;
  examCategory?: string;
  examGrade?: '10' | '11' | '12';
  className?: string;
  examCode?: string;
  submissions: StudentSubmission[];
}): Promise<{
  success: boolean;
  snapshot?: SavedScoreboardSnapshot;
  list: SavedScoreboardSnapshot[];
  message?: string;
}> {
  const currentUser = authService.getCurrentUser();
  const ownerKey = normalizeOwnerKey(currentUser?.username);
  if (!currentUser || !ownerKey) {
    return {
      success: false,
      list: [],
      message: 'Vui lòng đăng nhập tài khoản để lưu bảng điểm!',
    };
  }

  const cleanTitle = String(input.title || '').trim().slice(0, 160);
  if (!cleanTitle) {
    return {
      success: false,
      list: getLocalSavedScoreboards(),
      message: 'Vui lòng nhập tên bảng điểm cần lưu.',
    };
  }

  const cleanSubs = Array.isArray(input.submissions) ? input.submissions.slice(0, 500) : [];
  if (cleanSubs.length === 0) {
    return {
      success: false,
      list: getLocalSavedScoreboards(),
      message: 'Không có bài làm nào trong phạm vi đã chọn để lưu.',
    };
  }

  const stats = calculateClassStats(cleanSubs);
  const nowIso = new Date().toISOString();
  const optimisticSnapshot: SavedScoreboardSnapshot = {
    id: `sb_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    title: cleanTitle,
    note: input.note ? String(input.note).trim().slice(0, 500) : undefined,
    ownerUsername: currentUser.username,
    ownerFullName: currentUser.fullName,
    examCategory: input.examCategory || 'all',
    examGrade: input.examGrade,
    className: input.className,
    examCode: input.examCode,
    savedAt: nowIso,
    updatedAt: nowIso,
    totalStudents: stats.totalStudents,
    averageScore: stats.averageScore,
    highestScore: stats.highestScore,
    lowestScore: stats.lowestScore,
    passRate: stats.passRate,
    goodRate: stats.goodRate,
    submissions: cleanSubs,
  };

  try {
    const res = await fetch('/api/saved-scoreboards?__storage_access_granted=1', {
      method: 'POST',
      headers: authService.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(optimisticSnapshot),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.success) {
      return {
        success: false,
        list: getLocalSavedScoreboards(),
        message: payload?.message || 'Không thể lưu bảng điểm lên máy chủ. Vui lòng thử lại!',
      };
    }

    const savedSnap: SavedScoreboardSnapshot = payload.data || optimisticSnapshot;
    const nextList = Array.isArray(payload.list)
      ? filterSnapshotsForOwner(payload.list, ownerKey)
      : filterSnapshotsForOwner(
          [savedSnap, ...getLocalSavedScoreboards().filter((s) => s.id !== savedSnap.id)],
          ownerKey
        );

    writeScopedCache(ownerKey, nextList);
    notifyLocalDomainChange('saved_scores_updated', {
      action: 'saved',
      id: savedSnap.id,
      ownerUsername: ownerKey,
    });

    return {
      success: true,
      snapshot: savedSnap,
      list: nextList,
      message: payload.message || `Đã lưu bảng điểm "${savedSnap.title}" thành công!`,
    };
  } catch {
    return {
      success: false,
      list: getLocalSavedScoreboards(),
      message: 'Lỗi kết nối máy chủ khi lưu bảng điểm. Vui lòng kiểm tra mạng và thử lại!',
    };
  }
}

export async function updateSavedScoreboardMeta(
  id: string,
  updates: { title: string; note?: string }
): Promise<{
  success: boolean;
  snapshot?: SavedScoreboardSnapshot;
  list: SavedScoreboardSnapshot[];
  message?: string;
}> {
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) {
    return { success: false, list: [], message: 'Vui lòng đăng nhập tài khoản!' };
  }

  try {
    const res = await fetch(`/api/saved-scoreboards/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: authService.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        title: String(updates.title || '').trim().slice(0, 160),
        note: String(updates.note || '').trim().slice(0, 500),
      }),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.success) {
      return {
        success: false,
        list: getLocalSavedScoreboards(),
        message: payload?.message || 'Không thể cập nhật thông tin bảng điểm đã lưu.',
      };
    }
    const nextList = Array.isArray(payload.list)
      ? filterSnapshotsForOwner(payload.list, ownerKey)
      : getLocalSavedScoreboards().map((s) => (s.id === id && payload.data ? payload.data : s));
    writeScopedCache(ownerKey, nextList);
    notifyLocalDomainChange('saved_scores_updated', {
      action: 'updated',
      id,
      ownerUsername: ownerKey,
    });
    return {
      success: true,
      snapshot: payload.data,
      list: nextList,
      message: payload.message || 'Đã cập nhật thông tin bảng điểm đã lưu.',
    };
  } catch {
    return {
      success: false,
      list: getLocalSavedScoreboards(),
      message: 'Lỗi kết nối máy chủ khi cập nhật bảng điểm đã lưu.',
    };
  }
}

export async function deleteSavedScoreboard(id: string): Promise<{
  success: boolean;
  list: SavedScoreboardSnapshot[];
  message?: string;
}> {
  const ownerKey = getCurrentOwnerKey();
  if (!ownerKey) {
    return { success: false, list: [], message: 'Vui lòng đăng nhập tài khoản!' };
  }

  try {
    const res = await fetch(`/api/saved-scoreboards/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authService.getAuthHeaders(),
    });
    const payload = await res.json().catch(() => null);
    if (!res.ok || !payload?.success) {
      return {
        success: false,
        list: getLocalSavedScoreboards(),
        message: payload?.message || 'Không thể xóa bảng điểm đã lưu.',
      };
    }
    const nextList = Array.isArray(payload.list)
      ? filterSnapshotsForOwner(payload.list, ownerKey)
      : getLocalSavedScoreboards().filter((s) => s.id !== id);
    writeScopedCache(ownerKey, nextList);
    notifyLocalDomainChange('saved_scores_updated', {
      action: 'deleted',
      id,
      ownerUsername: ownerKey,
    });
    return {
      success: true,
      list: nextList,
      message: payload.message || 'Đã xóa bảng điểm khỏi kho lưu trữ.',
    };
  } catch {
    return {
      success: false,
      list: getLocalSavedScoreboards(),
      message: 'Lỗi kết nối máy chủ khi xóa bảng điểm đã lưu.',
    };
  }
}

export function subscribeSavedScoreboards(
  onSync: (list: SavedScoreboardSnapshot[]) => void
): () => void {
  let closed = false;
  const refresh = (force = false) => {
    fetchSavedScoreboards(force).then((list) => {
      if (!closed) onSync(list);
    });
  };

  refresh(true);

  const unsubSaved = subscribeRealtimeEvent('saved_scores_updated', (payload) => {
    if (closed) return;
    const ownerKey = getCurrentOwnerKey();
    if (!ownerKey) return;
    if (payload?.ownerUsername && normalizeOwnerKey(payload.ownerUsername) !== ownerKey) {
      return;
    }
    refresh(false);
  });

  const unsubAll = subscribeRealtimeEvent('sync_all_updated', () => {
    if (!closed) refresh(true);
  });

  return () => {
    closed = true;
    unsubSaved();
    unsubAll();
  };
}
