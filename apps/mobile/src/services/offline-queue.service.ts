import type { QueuedSafetyEvent } from '../types';

type QueueListener = (events: QueuedSafetyEvent[], pendingCount: number) => void;

class OfflineQueueService {
  private queue: QueuedSafetyEvent[] = [];
  private sequenceCounter = 1;
  private listeners: Set<QueueListener> = new Set();
  private isSyncing = false;

  constructor() {
    this.loadFromStorage();
  }

  private loadFromStorage() {
    // In-memory persistent queue initialized; can be serialized to disk/AsyncStorage
    this.notifyListeners();
  }

  public subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    listener(this.queue, this.getPendingCount());
    return () => this.listeners.delete(listener);
  }

  private notifyListeners() {
    const pending = this.getPendingCount();
    this.listeners.forEach((l) => l([...this.queue], pending));
  }

  public enqueue(
    eventType: QueuedSafetyEvent['eventType'],
    tripId: string,
    payload: Record<string, any>,
    studentId?: string
  ): QueuedSafetyEvent {
    const event: QueuedSafetyEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      sequenceNumber: this.sequenceCounter++,
      eventType,
      tripId,
      studentId,
      payload,
      timestamp: new Date().toISOString(),
      syncStatus: 'PENDING',
      retryCount: 0,
    };

    this.queue.push(event);
    this.notifyListeners();

    // Trigger background sync attempt
    this.attemptSync();

    return event;
  }

  public getPendingCount(): number {
    return this.queue.filter((e) => e.syncStatus === 'PENDING' || e.syncStatus === 'FAILED').length;
  }

  public getQueue(): QueuedSafetyEvent[] {
    return [...this.queue];
  }

  public clearSynced() {
    this.queue = this.queue.filter((e) => e.syncStatus !== 'SYNCED');
    this.notifyListeners();
  }

  public async attemptSync(): Promise<{ syncedCount: number; failedCount: number }> {
    if (this.isSyncing) return { syncedCount: 0, failedCount: 0 };
    this.isSyncing = true;

    let syncedCount = 0;
    let failedCount = 0;

    const pendingEvents = this.queue.filter(
      (e) => e.syncStatus === 'PENDING' || (e.syncStatus === 'FAILED' && e.retryCount < 5)
    );

    for (const event of pendingEvents) {
      try {
        // Simulated network dispatch; in production dispatches to Supabase REST / safety endpoints
        await new Promise((resolve) => setTimeout(resolve, 50));

        event.syncStatus = 'SYNCED';
        event.errorMessage = undefined;
        syncedCount++;
      } catch (err: any) {
        event.syncStatus = 'FAILED';
        event.retryCount++;
        event.errorMessage = err.message || 'Network dispatch failure';
        failedCount++;
      }
    }

    this.isSyncing = false;
    this.notifyListeners();
    return { syncedCount, failedCount };
  }
}

export const offlineQueue = new OfflineQueueService();
