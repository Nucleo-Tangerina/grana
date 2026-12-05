import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { ApiError, request } from '../api/client';

/**
 * Busca simples na API com refetch automático ao focar na tela.
 * Como o app é single-user e os dados são pequenos, não precisamos de
 * camada de cache — focar na aba sempre traz o estado fresco do banco.
 */
export function useApiQuery<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await request<T>(path));
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Sem conexão com a API.');
    } finally {
      setRefreshing(false);
    }
  }, [path]);

  // Dispara na montagem e toda vez que a tela ganha foco (voltar de um modal etc.)
  useFocusEffect(
    useCallback(() => {
      setRefreshing(true);
      void load();
    }, [load]),
  );

  const refetch = useCallback(() => {
    setRefreshing(true);
    return load();
  }, [load]);

  return { data, error, loading: data === null && error === null, refreshing, refetch, mutate: setData };
}
