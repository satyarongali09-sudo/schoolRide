/**
 * SchoolRide useNetworkStatus Hook
 * Monitors network reachability and cellular/wifi connectivity.
 */

import { useState, useEffect } from 'react';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

export const useNetworkStatus = () => {
  const [networkState, setNetworkState] = useState<NetInfoState>({
    type: 'unknown' as any,
    isConnected: true,
    isInternetReachable: true,
    details: null,
  });

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      setNetworkState(state);
    });

    NetInfo.fetch().then((state) => {
      setNetworkState(state);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  return {
    isConnected: networkState.isConnected ?? false,
    isInternetReachable: networkState.isInternetReachable ?? false,
    networkType: networkState.type,
  };
};
