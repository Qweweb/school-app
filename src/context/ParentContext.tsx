import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';
import type { EventRecord, NoticeRecord, ParentChild, ParentChildrenResponse } from '../types';

interface ParentContextValue {
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  guardian: ParentChildrenResponse['guardian'];
  childrenList: ParentChild[];
  selectedChild: ParentChild | null;
  selectChild: (id: string) => void;
  isPreview: boolean;
  notices: NoticeRecord[];
  events: EventRecord[];
  refresh: (isPull?: boolean) => Promise<void>;
}

const ParentContext = createContext<ParentContextValue | null>(null);

export const ParentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardian, setGuardian] = useState<ParentChildrenResponse['guardian']>(null);
  const [childrenList, setChildrenList] = useState<ParentChild[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isPreview, setIsPreview] = useState(false);
  const [notices, setNotices] = useState<NoticeRecord[]>([]);
  const [events, setEvents] = useState<EventRecord[]>([]);

  const load = useCallback(async (isPull = false) => {
    if (isPull) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [pRes, nRes, eRes] = await Promise.all([
        apiRequest<ParentChildrenResponse>('/api/v1/parent/children'),
        apiRequest<{ data: NoticeRecord[] }>('/api/v1/comms/notices').catch(() => ({ data: [] })),
        apiRequest<{ data: EventRecord[] }>('/api/v1/comms/events').catch(() => ({ data: [] })),
      ]);
      setGuardian(pRes.guardian);
      setIsPreview(Boolean(pRes.isPreview));
      const list = pRes.children ?? [];
      setChildrenList(list);
      setSelectedId((prev) => (prev && list.some((c) => c.id === prev) ? prev : list[0]?.id ?? null));
      setNotices(nRes.data ?? []);
      setEvents(eRes.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load children data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const selectedChild = useMemo(
    () => childrenList.find((c) => c.id === selectedId) ?? childrenList[0] ?? null,
    [childrenList, selectedId]
  );

  const value = useMemo<ParentContextValue>(
    () => ({
      loading,
      refreshing,
      error,
      guardian,
      childrenList,
      selectedChild,
      selectChild: setSelectedId,
      isPreview,
      notices,
      events,
      refresh: load,
    }),
    [loading, refreshing, error, guardian, childrenList, selectedChild, isPreview, notices, events, load]
  );

  return <ParentContext.Provider value={value}>{children}</ParentContext.Provider>;
};

export function useParentData(): ParentContextValue {
  const ctx = useContext(ParentContext);
  if (!ctx) throw new Error('useParentData must be used inside ParentProvider');
  return ctx;
}
