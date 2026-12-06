import { useCallback, useEffect, useRef, useState } from 'react';

const emptySnapshot = { tasks: [], categories: [], meta: { total: 0 } };

export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState(emptySnapshot);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);
  const mountedRef = useRef(false);
  const mutationControllerRef = useRef(null);

  const q = filters.q ?? '';
  const completed = filters.completed ?? '';
  const priority = filters.priority ?? '';
  const categoryId = filters.categoryId ?? '';

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      mutationControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setStatus('loading');
    setError(null);

    async function load() {
      try {
        const result = await api.loadInitialData({ q, completed, priority, categoryId }, { signal: controller.signal });
        if (!active) return;
        setSnapshot(result);
        setStatus('ready');
      } catch (loadError) {
        if (!active || loadError?.name === 'AbortError') return;
        setError(loadError);
        setStatus('error');
      }
    }
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, q, completed, priority, categoryId, revision]);

  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  const mutate = useCallback(async (operation) => {
    if (!mountedRef.current || mutationControllerRef.current) return false;
    const controller = new AbortController();
    mutationControllerRef.current = controller;
    setPending(true);
    setMutationError(null);
    try {
      await operation({ signal: controller.signal });
      if (!mountedRef.current || controller.signal.aborted) return false;
      setRevision((value) => value + 1);
      return true;
    } catch (operationError) {
      if (mountedRef.current && operationError?.name !== 'AbortError') setMutationError(operationError);
      return false;
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
        if (mountedRef.current) setPending(false);
      }
    }
  }, []);

  const saveTask = useCallback((id, value) => mutate(({ signal }) => (
    id === null ? api.createTask(value, { signal }) : api.updateTask(id, value, { signal })
  )), [api, mutate]);
  const toggleTask = useCallback((task) => mutate(({ signal }) => (
    api.setTaskCompleted(task.id, !task.completed, { signal })
  )), [api, mutate]);
  const deleteTask = useCallback((id) => mutate(({ signal }) => api.deleteTask(id, { signal })), [api, mutate]);
  const resetData = useCallback(() => mutate(({ signal }) => api.resetDemoData({ signal })), [api, mutate]);

  const tasks = snapshot.tasks;
  const isLoading = status === 'loading';

  return { snapshot, tasks, isLoading, status, error, mutationError, pending, refresh, saveTask, toggleTask, deleteTask, resetData };
}
