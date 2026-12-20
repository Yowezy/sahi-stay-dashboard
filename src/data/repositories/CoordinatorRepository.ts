import type { Coordinator, CoordinatorInput } from '../types';

export interface CoordinatorRepository {
  list(): Promise<Coordinator[]>;
  create(input: CoordinatorInput): Promise<Coordinator>;
  update(id: string, input: CoordinatorInput): Promise<Coordinator>;
  delete(id: string): Promise<void>;
}
